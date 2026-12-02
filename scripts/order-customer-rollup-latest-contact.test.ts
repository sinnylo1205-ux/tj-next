import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const migration = readFileSync(
  new URL(
    "../supabase/migrations/20261202120000_order_customer_rollup_latest_contact.sql",
    import.meta.url,
  ),
  "utf8",
);

describe("order_customer_rollup latest contact", () => {
  it("does not pick email, phone, or LINE by string maximum", () => {
    assert.doesNotMatch(migration, /MAX\(k\.row_email\)/);
    assert.doesNotMatch(migration, /MAX\(k\.row_phone\)/);
    assert.doesNotMatch(migration, /MAX\(k\.effective_line_id\)/);
  });

  it("uses the newest non-null email, phone, and LINE id", () => {
    for (const column of ["k.row_email", "k.row_phone", "k.effective_line_id"]) {
      const pattern = new RegExp(
        `ARRAY_AGG\\(${column} ORDER BY k\\.created_at DESC NULLS LAST\\)\\s+FILTER \\(WHERE ${column} IS NOT NULL\\)\\)\\[1\\]`,
      );
      assert.match(migration, pattern);
    }
  });
});
