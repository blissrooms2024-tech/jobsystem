import { sql } from "drizzle-orm";
import { payroll } from "@/db/schema";

// Net pay on a payslip — the ONE place the formula lives:
//   net = job pay + base salary + allowance − deduction
// Every screen (payroll list, payslip page, PDF, email, batch table, "my
// payslips") uses payslipNet(); database totals (dashboard, monthly paid)
// use payslipNetSql. Change the formula here and everything follows.

export type PayslipAmounts = {
  jobsPay: string | number | null;
  baseSalary: string | number | null;
  allowance: string | number | null;
  deduction: string | number | null;
};

export function payslipNet(p: PayslipAmounts): number {
  return payslipGross(p) - (Number(p.deduction) || 0);
}

/** Earnings before deduction (payslip "Total earnings"). */
export function payslipGross(p: Omit<PayslipAmounts, "deduction">): number {
  const n = (v: string | number | null) => Number(v) || 0;
  return n(p.jobsPay) + n(p.baseSalary) + n(p.allowance);
}

/** The same formula for one payroll row inside a query, e.g. sum(${payslipNetSql}). */
export const payslipNetSql = sql`(${payroll.jobsPay} + ${payroll.baseSalary} + ${payroll.allowance} - ${payroll.deduction})`;
