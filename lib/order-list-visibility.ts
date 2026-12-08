/**
 * 會員訂單列表的 PostgREST 條件。
 * `is_hide` 為 NULL 的舊列與 false 都要顯示；`.eq("is_hide", false)` 會把 NULL 整批排除。
 */
export const VISIBLE_ORDER_OR_FILTER = "is_hide.is.null,is_hide.eq.false";
