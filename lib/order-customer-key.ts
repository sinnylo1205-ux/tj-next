/**
 * 與 order_customer_rollup 的 customer_key 相同：
 * 手動單與報價單轉訂單歸到「name:收件人」，其餘非管理員會員單歸到「user:user_id」。
 */

export type OrderCustomerKeyRow = {
  id: string;
  is_manual_order: boolean | null;
  is_from_quotation?: boolean | null;
  user_id: string | null;
  who_receive: string | null;
  orderer_name: string | null;
};

/** 歸戶時必須讀到 is_from_quotation，否則報價單會被當成會員單。 */
export const ORDER_CUSTOMER_KEY_SELECT =
  "id, is_manual_order, is_from_quotation, user_id, who_receive, orderer_name";

function isSpecialOrderRow(row: Pick<OrderCustomerKeyRow, "is_manual_order" | "is_from_quotation">): boolean {
  return Boolean(row.is_manual_order || row.is_from_quotation);
}

function coalesceReceiveName(row: Pick<OrderCustomerKeyRow, "who_receive" | "orderer_name">): string {
  const who = row.who_receive?.trim();
  if (who) return who;
  return row.orderer_name?.trim() ?? "";
}

/** 與 order_customer_rollup view 相同的 customer_key 邏輯 */
export function customerKeyForOrder(
  row: Pick<OrderCustomerKeyRow, "is_manual_order" | "is_from_quotation" | "user_id" | "who_receive" | "orderer_name">,
  adminUserIds: Set<string>,
): string {
  if (isSpecialOrderRow(row)) {
    return `name:${coalesceReceiveName(row)}`;
  }
  if (row.user_id && !adminUserIds.has(row.user_id)) {
    return `user:${row.user_id}`;
  }
  return `name:${coalesceReceiveName(row)}`;
}

export function parseCustomerKey(customerKey: string): { type: "user" | "name"; value: string } | null {
  if (customerKey.startsWith("user:")) {
    const value = customerKey.slice(5).trim();
    return value ? { type: "user", value } : null;
  }
  if (customerKey.startsWith("name:")) {
    return { type: "name", value: customerKey.slice(5) };
  }
  return null;
}

export function orderIdsMatchingCustomerKey(
  rows: readonly OrderCustomerKeyRow[],
  customerKey: string,
  adminUserIds: Set<string>,
): string[] {
  return rows
    .filter((row) => customerKeyForOrder(row, adminUserIds) === customerKey)
    .map((row) => row.id);
}
