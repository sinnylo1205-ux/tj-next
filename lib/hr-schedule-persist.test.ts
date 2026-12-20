import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { hrScheduleSlotKey, obsoleteHrScheduleIds } from "./hr-schedule-persist.ts";

describe("hrScheduleSlotKey", () => {
  it("treats numeric and string half-hour slots as the same cell", () => {
    assert.equal(
      hrScheduleSlotKey({ employee_id: "xinyi", scheduled_date: "2026-09-01", slot: 14.5 }),
      hrScheduleSlotKey({ employee_id: "xinyi", scheduled_date: "2026-09-01", slot: "14.5" }),
    );
  });
});

describe("obsoleteHrScheduleIds", () => {
  const existing = [
    { id: 1, employee_id: "betty", scheduled_date: "2026-09-02", slot: 9 },
    { id: 2, employee_id: "betty", scheduled_date: "2026-09-02", slot: "9.5" },
    { id: 3, employee_id: "xinyi", scheduled_date: "2026-09-02", slot: 14 },
  ];

  it("keeps rows that remain in the next snapshot", () => {
    const obsolete = obsoleteHrScheduleIds(existing, [
      { employee_id: "betty", scheduled_date: "2026-09-02", slot: 9 },
      { employee_id: "betty", scheduled_date: "2026-09-02", slot: 9.5 },
      { employee_id: "xinyi", scheduled_date: "2026-09-02", slot: 14 },
    ]);
    assert.deepEqual(obsolete, []);
  });

  it("returns only cells removed from the next snapshot", () => {
    const obsolete = obsoleteHrScheduleIds(existing, [
      { employee_id: "betty", scheduled_date: "2026-09-02", slot: 9 },
      { employee_id: "xinyi", scheduled_date: "2026-09-02", slot: 14 },
    ]);
    assert.deepEqual(obsolete, [2]);
  });

  it("marks every existing row obsolete when the month is cleared", () => {
    assert.deepEqual(obsoleteHrScheduleIds(existing, []), [1, 2, 3]);
  });
});
