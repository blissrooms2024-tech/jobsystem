// Net pay on a payslip — one formula for every screen (phone cards, the
// computer table, payslip page and PDF should all use this).
export type PayslipAmounts = {
  jobsPay: string | number | null;
  baseSalary: string | number | null;
  allowance: string | number | null;
  deduction: string | number | null;
};

export function payslipNet(p: PayslipAmounts): number {
  const n = (v: string | number | null) => Number(v) || 0;
  return n(p.jobsPay) + n(p.baseSalary) + n(p.allowance) - n(p.deduction);
}
