import type { SupabaseClient } from "@supabase/supabase-js";
import { isAdminLineUserId } from "@/lib/admin-line-ids";
import {
  ORDER_CUSTOMER_KEY_SELECT,
  customerKeyForOrder,
  orderIdsMatchingCustomerKey,
  parseCustomerKey,
  type OrderCustomerKeyRow,
} from "@/lib/order-customer-key";

export { customerKeyForOrder, parseCustomerKey };

export type OrderCustomerContactPatch = {
  email?: string;
  phone?: string;
  line_user_id?: string;
};

async function fetchAdminUserIds(supabase: SupabaseClient): Promise<Set<string>> {
  const { data: roleRows } = await supabase.from("user_roles").select("user_id").eq("role", "admin");
  const ids = new Set((roleRows ?? []).map((r) => r.user_id as string).filter(Boolean));
  return ids;
}

/** 取得該客戶 rollup 鍵底下所有訂單 id（含非有效狀態，確保聯絡資訊一致） */
export async function fetchOrderIdsForCustomerKey(
  supabase: SupabaseClient,
  customerKey: string,
): Promise<string[]> {
  const parsed = parseCustomerKey(customerKey);
  if (!parsed) return [];

  const adminUserIds = await fetchAdminUserIds(supabase);

  if (parsed.type === "user") {
    const { data, error } = await supabase
      .from("orders")
      .select(ORDER_CUSTOMER_KEY_SELECT)
      .eq("user_id", parsed.value);
    if (error) throw error;
    return orderIdsMatchingCustomerKey((data ?? []) as OrderCustomerKeyRow[], customerKey, adminUserIds);
  }

  const name = parsed.value;
  const [byReceiveRes, byOrdererRes] = await Promise.all([
    supabase.from("orders").select(ORDER_CUSTOMER_KEY_SELECT).eq("who_receive", name),
    name
      ? supabase.from("orders").select(ORDER_CUSTOMER_KEY_SELECT).eq("orderer_name", name)
      : Promise.resolve({ data: [] as OrderCustomerKeyRow[], error: null }),
  ]);
  if (byReceiveRes.error) throw byReceiveRes.error;
  if (byOrdererRes.error) throw byOrdererRes.error;

  const merged = new Map<string, OrderCustomerKeyRow>();
  [...((byReceiveRes.data as OrderCustomerKeyRow[]) ?? []), ...((byOrdererRes.data as OrderCustomerKeyRow[]) ?? [])].forEach(
    (row) => merged.set(row.id, row),
  );

  return orderIdsMatchingCustomerKey(Array.from(merged.values()), customerKey, adminUserIds);
}

function normalizePatch(patch: OrderCustomerContactPatch): Record<string, string | null> {
  const out: Record<string, string | null> = {};
  if (patch.email !== undefined) {
    const v = patch.email.trim();
    out.Email = v || null;
  }
  if (patch.phone !== undefined) {
    const v = patch.phone.trim();
    out.phone = v || null;
  }
  if (patch.line_user_id !== undefined) {
    const v = patch.line_user_id.trim();
    if (v && isAdminLineUserId(v)) {
      throw new Error("不可寫入管理員 LINE user_id");
    }
    out.line_user_id = v || null;
  }
  return out;
}

/** 批次寫入 orders 聯絡欄位（Email / phone / line_user_id） */
export async function updateOrdersContactForCustomer(
  supabase: SupabaseClient,
  customerKey: string,
  patch: OrderCustomerContactPatch,
): Promise<{ updatedCount: number }> {
  const dbPatch = normalizePatch(patch);
  if (Object.keys(dbPatch).length === 0) {
    throw new Error("請至少填寫一項聯絡資訊");
  }

  const orderIds = await fetchOrderIdsForCustomerKey(supabase, customerKey);
  if (orderIds.length === 0) {
    throw new Error("找不到此客戶的訂單");
  }

  const { error } = await supabase.from("orders").update(dbPatch).in("id", orderIds);
  if (error) throw error;

  return { updatedCount: orderIds.length };
}

export type OrderCustomerMetaPatch = {
  admin_note?: string | null;
  customer_type?: string | null;
};

/** 批次寫入該客戶所有訂單的管理員備注／客戶類型 */
export async function updateOrdersMetaForCustomer(
  supabase: SupabaseClient,
  customerKey: string,
  patch: OrderCustomerMetaPatch,
): Promise<{ updatedCount: number }> {
  const dbPatch: Record<string, string | null> = {};
  if (patch.admin_note !== undefined) {
    const v = (patch.admin_note ?? "").trim();
    dbPatch.admin_note = v || null;
  }
  if (patch.customer_type !== undefined) {
    const v = (patch.customer_type ?? "").trim();
    dbPatch.customer_type = v || null;
  }
  if (Object.keys(dbPatch).length === 0) {
    throw new Error("沒有可更新的欄位");
  }

  const orderIds = await fetchOrderIdsForCustomerKey(supabase, customerKey);
  if (orderIds.length === 0) {
    throw new Error("找不到此客戶的訂單");
  }

  const { error } = await supabase.from("orders").update(dbPatch).in("id", orderIds);
  if (error) throw error;

  return { updatedCount: orderIds.length };
}

/**
 * 寫入訂單客戶總覽的手寫公司名稱（order_customer_crm）。
 * 不會改動 orders.TAX_title／訂單管理。
 */
export async function upsertCustomerCompanyName(
  supabase: SupabaseClient,
  customerKey: string,
  companyName: string | null,
): Promise<void> {
  if (!parseCustomerKey(customerKey)) {
    throw new Error("無效的客戶鍵");
  }

  const trimmed = (companyName ?? "").trim();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!trimmed) {
    const { error } = await supabase.from("order_customer_crm").delete().eq("customer_key", customerKey);
    if (error) throw error;
    return;
  }

  const { error } = await supabase.from("order_customer_crm").upsert(
    {
      customer_key: customerKey,
      company_name: trimmed,
      updated_at: new Date().toISOString(),
      updated_by: user?.id ?? null,
    },
    { onConflict: "customer_key" },
  );
  if (error) throw error;
}
