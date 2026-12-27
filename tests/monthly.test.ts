import { expect, test } from "bun:test";
import { openDatabase } from "../src/db";
import { setMonthlyBudget } from "../src/budgets";
import { monthRange, todayInMakassar } from "../src/calendar";
import { createExpense, updateExpense } from "../src/expenses";
import { loadMonthlySummary } from "../src/monthly";

test("uses_makassar_month_boundary", () => {
  expect(todayInMakassar(new Date("2026-11-30T16:01:00Z"))).toBe("2026-12-01");
  expect(monthRange("2026-12")).toEqual({ start: "2026-12-01", next: "2027-01-01" });
});

test("updates_both_months_after_move", () => {
  using db = openDatabase(":memory:");
  const moving = createExpense(db, { amountIdr: 45000, categoryId: 1, paymentMethod: "cash", date: "2026-12-23" });
  createExpense(db, { amountIdr: 1225000, categoryId: 2, paymentMethod: "bank", date: "2026-12-01" });
  setMonthlyBudget(db, "2026-12", 2000000);
  setMonthlyBudget(db, "2026-11", 500000);
  expect(loadMonthlySummary(db, "2026-12").totalIdr).toBe(1270000n);
  expect(loadMonthlySummary(db, "2026-11").totalIdr).toBe(0n);
  updateExpense(db, moving.id, { ...moving, date: "2026-11-23" });
  expect(loadMonthlySummary(db, "2026-12")).toMatchObject({ totalIdr: 1225000n, balanceIdr: 775000n });
  expect(loadMonthlySummary(db, "2026-11")).toMatchObject({ totalIdr: 45000n, balanceIdr: 455000n });
});

test("distinguishes_all_budget_states", () => {
  using db = openDatabase(":memory:");
  createExpense(db, { amountIdr: 1270000, categoryId: 1, paymentMethod: "cash", date: "2026-12-23" });
  expect(loadMonthlySummary(db, "2026-12")).toMatchObject({ budgetStatus: "unset", balanceIdr: null });
  for (const [limit, budgetStatus, balanceIdr] of [
    [1500000, "under", 230000n],
    [1270000, "at", 0n],
    [1000000, "over", -270000n],
  ] as const) {
    setMonthlyBudget(db, "2026-12", limit);
    expect(loadMonthlySummary(db, "2026-12")).toMatchObject({ budgetStatus, balanceIdr });
  }
  expect(loadMonthlySummary(db, "2026-10")).toMatchObject({ totalIdr: 0n, expenses: [], byCategory: [], byPayment: [] });
});

test("keeps combined totals exact above the safe integer limit", () => {
  using db = openDatabase(":memory:");
  const expense = { categoryId: 1, paymentMethod: "cash", date: "2026-12-23" } as const;
  createExpense(db, { ...expense, amountIdr: Number.MAX_SAFE_INTEGER });
  createExpense(db, { ...expense, amountIdr: 2 });
  expect(loadMonthlySummary(db, "2026-12").totalIdr).toBe(9007199254740993n);
});
