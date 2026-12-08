import assert from "node:assert/strict";
import { test } from "node:test";
import { VISIBLE_ORDER_OR_FILTER } from "../lib/order-list-visibility.ts";
import { cardPaymentAcceptedPatch } from "../supabase/functions/ecpay-payment-callback/payment-patch.ts";

test("accepted card payment unhides the order and marks it processing", () => {
  const patch = cardPaymentAcceptedPatch("2026-12-08T12:00:00.000Z");
  assert.deepEqual(patch, {
    payment_step: "verified",
    order_status: "processing",
    payment_method: "credit_card",
    admin_verified_at: "2026-12-08T12:00:00.000Z",
    is_hide: false,
  });
});

test("member order list keeps legacy rows whose hide flag is null", () => {
  assert.equal(VISIBLE_ORDER_OR_FILTER, "is_hide.is.null,is_hide.eq.false");
});
