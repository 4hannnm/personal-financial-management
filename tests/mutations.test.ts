import { expect, test } from "bun:test";
import { openDatabase } from "../src/db";
import { createExpense, deleteExpense, updateExpense, type ExpenseInput } from "../src/expenses";
import { setMonthlyBudget } from "../src/budgets";

const input: ExpenseInput = { amountIdr: 45000, categoryId: 1, paymentMethod: "cash", date: "2026-12-23" };

test("rejects_impossible_dates_and_other_invalid_fields", () => {
  using db = openDatabase(":memory:");
  for (const invalid of [
    { date: "2026-02-30" },
    { amountIdr: 0 },
    { amountIdr: 1.25 },
    { amountIdr: Number.MAX_SAFE_INTEGER + 1 },
    { categoryId: 99 },
    { paymentMethod: "card" as ExpenseInput["paymentMethod"] },
  ]) {
    expect(() => createExpense(db, { ...input, ...invalid })).toThrow();
  }
  expect(db.query("SELECT * FROM expenses").all()).toHaveLength(0);
});

test("keeps_identity_after_moving_expense", () => {
  using db = openDatabase(":memory:");
  const saved = createExpense(db, input);
  const moved = updateExpense(db, saved.id, { ...input, date: "2026-11-23" });
  expect(moved).toEqual({ ...saved, date: "2026-11-23" });
  expect(deleteExpense(db, saved.id)).toEqual(moved);
  expect(deleteExpense(db, saved.id)).toBeNull();
  expect(createExpense(db, input).id).not.toBe(saved.id);
});

test("upserts_one_budget_per_month", () => {
  using db = openDatabase(":memory:");
  setMonthlyBudget(db, "2026-12", 500000);
  setMonthlyBudget(db, "2026-12", 600000);
  expect(() => setMonthlyBudget(db, "2026-13", 500000)).toThrow();
  expect(db.query("SELECT * FROM monthly_budgets").all()).toEqual([{ month: "2026-12", limit_idr: 600000 }]);
});
