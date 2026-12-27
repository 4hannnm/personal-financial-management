import type { Database } from "bun:sqlite";
import { loadBudget } from "./budgets";
import { monthRange } from "./calendar";
import { listCategories, listExpenses, paymentLabels, type Expense } from "./expenses";

type Breakdown = { label: string; totalIdr: bigint };
export type BudgetStatus = "unset" | "under" | "at" | "over";
export type MonthlySummary = {
  month: string;
  totalIdr: bigint;
  expenses: Expense[];
  byCategory: Breakdown[];
  byPayment: Breakdown[];
  limitIdr: number | null;
  balanceIdr: bigint | null;
  budgetStatus: BudgetStatus;
};

export function loadMonthlySummary(db: Database, month: string): MonthlySummary {
  const { start, next } = monthRange(month);
  return db.transaction(() => {
    const expenses = listExpenses(db, start, next);
    const categories = listCategories(db);
    const byCategoryId = new Map<number, bigint>();
    const byPaymentMethod = new Map<Expense["paymentMethod"], bigint>();
    let totalIdr = 0n;
    for (const expense of expenses) {
      const amount = BigInt(expense.amountIdr);
      totalIdr += amount;
      byCategoryId.set(expense.categoryId, (byCategoryId.get(expense.categoryId) ?? 0n) + amount);
      byPaymentMethod.set(expense.paymentMethod, (byPaymentMethod.get(expense.paymentMethod) ?? 0n) + amount);
    }
    const byCategory = categories.flatMap(({ id, name }) => {
      const total = byCategoryId.get(id);
      return total === undefined ? [] : [{ label: name, totalIdr: total }];
    });
    const byPayment = Object.entries(paymentLabels).flatMap(([key, label]) => {
      const total = byPaymentMethod.get(key as Expense["paymentMethod"]);
      return total === undefined ? [] : [{ label, totalIdr: total }];
    });
    const limitIdr = loadBudget(db, month);
    const balanceIdr = limitIdr === null ? null : BigInt(limitIdr) - totalIdr;
    let budgetStatus: BudgetStatus = "unset";
    if (balanceIdr !== null) budgetStatus = balanceIdr > 0n ? "under" : balanceIdr === 0n ? "at" : "over";
    return { month, totalIdr, expenses, byCategory, byPayment, limitIdr, balanceIdr, budgetStatus };
  })();
}
