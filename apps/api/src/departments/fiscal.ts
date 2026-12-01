/**
 * Fiscal year = calendar year (1 January to 31 December). The annual budget of a department repeats every year,
 * unless a row of `department_budgets` sets a different amount for one year.
 */
export const currentFiscalYear = (): number => new Date().getFullYear();

const year = (y: number): number => {
  const n = Math.trunc(Number(y));
  if (!Number.isFinite(n) || n < 2000 || n > 2100) throw new Error('invalid fiscal year');
  return n;
};

/** Budget of a department for a fiscal year (SQL expression; the department table is aliased `d`). */
export const yearBudgetSql = (y: number): string => `coalesce((select b.amount from department_budgets b where b.department_id = d.id and b.fiscal_year = ${year(y)}), d.budget)`;

/**
 * Amount of the year that is taken by approved projects (SQL expression, department aliased `d`).
 * A running project keeps its allocation (or what it really spent, if that is more); a completed or cancelled
 * project releases what it did not spend.
 */
export const yearCommittedSql = (y: number): string => {
  const spent = `coalesce((select sum(e.amount) from project_expenses e where e.request_id = r.id and extract(year from e.spent_on) = ${year(y)}), 0)`;
  return `coalesce((select sum(case when r.execution_status in ('completed','cancelled') then ${spent} else greatest(a.amount, ${spent}) end)
    from request_allocations a join project_requests r on r.id = a.request_id
    where r.department_id = d.id and r.status = 'approved' and a.fiscal_year = ${year(y)}), 0)`;
};

/** What the projects of a department really spent in a fiscal year (SQL expression, department aliased `d`). */
export const yearSpentSql = (y: number): string =>
  `coalesce((select sum(e.amount) from project_expenses e join project_requests r on r.id = e.request_id where r.department_id = d.id and extract(year from e.spent_on) = ${year(y)}), 0)`;

/** Split a total over `years` fiscal years, in whole cents; the remainder goes to the first years. */
export function splitAmount(total: number, years: number): number[] {
  const cents = Math.round(total * 100);
  const base = Math.floor(cents / years);
  let extra = cents - base * years;
  return Array.from({ length: years }, () => (base + (extra-- > 0 ? 1 : 0)) / 100);
}
