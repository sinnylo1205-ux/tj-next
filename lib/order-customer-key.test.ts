import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ORDER_CUSTOMER_KEY_SELECT,
  customerKeyForOrder,
  orderIdsMatchingCustomerKey,
  type OrderCustomerKeyRow,
} from "./order-customer-key.ts";

const MEMBER = "11111111-1111-1111-1111-111111111111";
const ADMIN = new Set(["aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"]);

function row(partial: Partial<OrderCustomerKeyRow> & Pick<OrderCustomerKeyRow, "id">): OrderCustomerKeyRow {
  return {
    is_manual_order: false,
    is_from_quotation: false,
    user_id: MEMBER,
    who_receive: "小明",
    orderer_name: null,
    ...partial,
  };
}

describe("order customer key", () => {
  it("reads is_from_quotation so quotation orders are not treated as member orders", () => {
    assert.match(ORDER_CUSTOMER_KEY_SELECT, /is_from_quotation/);
  });

  it("keeps a normal member order on the user key", () => {
    const order = row({ id: "member-order" });
    assert.equal(customerKeyForOrder(order, ADMIN), `user:${MEMBER}`);
    assert.deepEqual(orderIdsMatchingCustomerKey([order], `user:${MEMBER}`, ADMIN), ["member-order"]);
  });

  it("does not let a member contact update include that member's quotation order", () => {
    const quotation = row({
      id: "quote-order",
      is_from_quotation: true,
      who_receive: "甜點公司",
    });
    assert.equal(customerKeyForOrder(quotation, ADMIN), "name:甜點公司");
    assert.deepEqual(orderIdsMatchingCustomerKey([quotation], `user:${MEMBER}`, ADMIN), []);
    assert.deepEqual(orderIdsMatchingCustomerKey([quotation], "name:甜點公司", ADMIN), ["quote-order"]);
  });

  it("keeps a same-name checkout order off the recipient-name customer", () => {
    const checkout = row({ id: "checkout-order", who_receive: "甜點公司" });
    assert.deepEqual(orderIdsMatchingCustomerKey([checkout], "name:甜點公司", ADMIN), []);
    assert.deepEqual(orderIdsMatchingCustomerKey([checkout], `user:${MEMBER}`, ADMIN), ["checkout-order"]);
  });
});
