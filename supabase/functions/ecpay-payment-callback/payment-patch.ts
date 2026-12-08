/** 綠界確認收款後寫回訂單的欄位。已付款訂單必須回到可作業清單。 */
export function cardPaymentAcceptedPatch(verifiedAt: string) {
  return {
    payment_step: "verified",
    order_status: "processing",
    payment_method: "credit_card",
    admin_verified_at: verifiedAt,
    is_hide: false,
  };
}
