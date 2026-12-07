// Job codes (J20260707-8919) are handed out by src/lib/job-codes.ts, which
// makes sure they never repeat.

/**
 * SL0001 style sequential code. `nextSeq` is the next free integer sequence
 * value. Uses "SL" (Salary), not "P" — a "P"-prefixed code reads too much
 * like a Posting Agent staff ID (PA0xx), which is confusing side by side.
 */
export function generatePayrollCode(nextSeq: number) {
  return `SL${String(nextSeq).padStart(4, "0")}`;
}

/** L0001 style sequential code for leave requests. */
export function generateLeaveCode(nextSeq: number) {
  return `L${String(nextSeq).padStart(4, "0")}`;
}
