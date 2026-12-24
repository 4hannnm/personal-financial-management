import type { Database } from "bun:sqlite";
import { isValidDate } from "./calendar";

export const paymentLabels = { cash: "Tunai", bank: "Rekening", ewallet: "E-wallet" } as const;
export type PaymentMethod = keyof typeof paymentLabels;
export type Category = { id: number; name: string };
export type ExpenseInput = { amountIdr: number; categoryId: number; paymentMethod: PaymentMethod; date: string };
export type Expense = ExpenseInput & { id: number };
export type FormErrors = Partial<Record<keyof ExpenseInput | "limitIdr" | "form", string>>;

export class InvalidInput extends Error {
  constructor(readonly errors: FormErrors) {
    super("Periksa kembali isian.");
  }
}

const fields = "id, amount_idr AS amountIdr, category_id AS categoryId, payment_method AS paymentMethod, expense_date AS date";

export function listCategories(db: Database): Category[] {
  return db.query<Category, []>("SELECT id, name FROM categories ORDER BY id").all();
}

export function findExpense(db: Database, id: number): Expense | null {
  return db.query<Expense, [number]>(`SELECT ${fields} FROM expenses WHERE id = ?`).get(id);
}

export function listExpenses(db: Database, start: string, next: string): Expense[] {
  return db.query<Expense, [string, string]>(
    `SELECT ${fields} FROM expenses WHERE expense_date >= ? AND expense_date < ? ORDER BY expense_date DESC, id DESC`,
  ).all(start, next);
}

function validate(db: Database, input: ExpenseInput): void {
  const errors: FormErrors = {};
  if (!Number.isSafeInteger(input.amountIdr) || input.amountIdr < 1) {
    errors.amountIdr = "Masukkan nominal dalam rupiah bulat di atas Rp0.";
  }
  if (!Number.isSafeInteger(input.categoryId) || !db.query("SELECT id FROM categories WHERE id = ?").get(input.categoryId)) {
    errors.categoryId = "Pilih kategori pengeluaran.";
  }
  if (!Object.hasOwn(paymentLabels, input.paymentMethod)) errors.paymentMethod = "Pilih cara bayar.";
  if (!isValidDate(input.date)) errors.date = "Masukkan tanggal yang valid.";
  if (Object.keys(errors).length) throw new InvalidInput(errors);
}

export function createExpense(db: Database, input: ExpenseInput): Expense {
  validate(db, input);
  return db.query<Expense, [number, number, PaymentMethod, string]>(
    `INSERT INTO expenses (amount_idr, category_id, payment_method, expense_date) VALUES (?, ?, ?, ?) RETURNING ${fields}`,
  ).get(input.amountIdr, input.categoryId, input.paymentMethod, input.date)!;
}

export function updateExpense(db: Database, id: number, input: ExpenseInput): Expense | null {
  validate(db, input);
  return db.query<Expense, [number, number, PaymentMethod, string, number]>(
    `UPDATE expenses SET amount_idr = ?, category_id = ?, payment_method = ?, expense_date = ? WHERE id = ? RETURNING ${fields}`,
  ).get(input.amountIdr, input.categoryId, input.paymentMethod, input.date, id);
}

export function deleteExpense(db: Database, id: number): Expense | null {
  return db.query<Expense, [number]>(`DELETE FROM expenses WHERE id = ? RETURNING ${fields}`).get(id);
}
