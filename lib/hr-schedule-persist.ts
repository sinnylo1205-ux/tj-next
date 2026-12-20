export type HrScheduleKeyRow = {
  employee_id: string;
  scheduled_date: string;
  slot: number | string;
};

export type HrScheduleExistingRow = HrScheduleKeyRow & {
  id: number | string;
};

/** Stable key for a half-hour schedule cell. numeric slots may arrive as strings. */
export function hrScheduleSlotKey(row: HrScheduleKeyRow): string {
  return `${row.employee_id}|${row.scheduled_date}|${Number(row.slot)}`;
}

/**
 * Rows present in DB for the month but absent from the next saved snapshot.
 * Used after upsert so a failed write cannot wipe the month first.
 */
export function obsoleteHrScheduleIds(
  existing: HrScheduleExistingRow[],
  nextRows: HrScheduleKeyRow[],
): Array<number | string> {
  const keep = new Set(nextRows.map(hrScheduleSlotKey));
  return existing.filter((row) => !keep.has(hrScheduleSlotKey(row))).map((row) => row.id);
}
