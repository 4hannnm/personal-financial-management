import type { Database } from "bun:sqlite";
import { isValidDate } from "./calendar";

export const paymentLabels = { cash: "Tunai", bank: "Rekening", ewallet: "E-wallet" } as const;
export const otherCategory = "other";
export const defaultDescriptionExample = "Detail pengeluaran";
export const builtInCategories: ReadonlyMap<number, { descriptionExample?: string }> = new Map([
  [1, { descriptionExample: "Nasi goreng, kopi, makan siang" }],
  [2, { descriptionExample: "Bensin, parkir, ojek online" }],
  [3, { descriptionExample: "Sabun, listrik, air" }],
]);
export const categoryNameMaxLength = 60;
export const descriptionMaxLength = 200;
export type PaymentMethod = keyof typeof paymentLabels;
export type Category = { id: number; name: string };
export type ExpenseInput = {
  amountIdr: number;
  categoryId: number | typeof otherCategory;
  categoryName?: string;
  description?: string | null;
  paymentMethod: PaymentMethod;
  date: string;
};
export type Expense = Omit<ExpenseInput, "categoryId" | "categoryName" | "description"> & {
  id: number;
  categoryId: number;
  description: string | null;
};
export type FormErrors = Partial<Record<keyof ExpenseInput | "limitIdr" | "form", string>>;

export class InvalidInput extends Error {
  constructor(readonly errors: FormErrors) {
    super("Periksa kembali isian.");
  }
}

const fields = "id, amount_idr AS amountIdr, category_id AS categoryId, description, payment_method AS paymentMethod, expense_date AS date";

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

function validate(db: Database, input: ExpenseInput) {
  const errors: FormErrors = {};
  const categoryName = input.categoryName?.trim() ?? "";
  const description = input.description === undefined ? null : (input.description ?? "").trim();
  if (!Number.isSafeInteger(input.amountIdr) || input.amountIdr < 1) {
    errors.amountIdr = "Masukkan nominal dalam rupiah bulat di atas Rp0.";
  }
  if (input.categoryId === otherCategory) {
    if (!categoryName) errors.categoryName = "Masukkan nama kategori.";
    else if (categoryName.length > categoryNameMaxLength) errors.categoryName = `Nama kategori maksimal ${categoryNameMaxLength} karakter.`;
    else {
      const existing = db.query<{ id: number }, [string]>("SELECT id FROM categories WHERE name = ?").get(categoryName);
      if (existing && builtInCategories.has(existing.id)) errors.categoryName = "Pilih kategori ini dari daftar.";
    }
  } else if (!Number.isSafeInteger(input.categoryId) || !db.query("SELECT id FROM categories WHERE id = ?").get(input.categoryId)) {
    errors.categoryId = "Pilih kategori pengeluaran.";
  }
  if (description !== null && description.length > descriptionMaxLength) {
    errors.description = `Keterangan maksimal ${descriptionMaxLength} karakter.`;
  }
  if (!Object.hasOwn(paymentLabels, input.paymentMethod)) errors.paymentMethod = "Pilih cara bayar.";
  if (!isValidDate(input.date)) errors.date = "Masukkan tanggal yang valid.";
  if (Object.keys(errors).length) throw new InvalidInput(errors);
  return { categoryName, description };
}

function resolveCategoryId(db: Database, categoryId: ExpenseInput["categoryId"], categoryName: string): number {
  if (categoryId !== otherCategory) return categoryId;
  db.run("INSERT INTO categories (name) VALUES (?) ON CONFLICT(name) DO NOTHING", [categoryName]);
  return db.query<{ id: number }, [string]>("SELECT id FROM categories WHERE name = ?").get(categoryName)!.id;
}

export function createExpense(db: Database, input: ExpenseInput): Expense {
  return db.transaction(() => {
    const { categoryName, description } = validate(db, input);
    const categoryId = resolveCategoryId(db, input.categoryId, categoryName);
    return db.query<Expense, [number, number, string | null, PaymentMethod, string]>(
      `INSERT INTO expenses (amount_idr, category_id, description, payment_method, expense_date)
       VALUES (?, ?, NULLIF(?, ''), ?, ?) RETURNING ${fields}`,
    ).get(input.amountIdr, categoryId, description, input.paymentMethod, input.date)!;
  }).immediate();
}

export function updateExpense(db: Database, id: number, input: ExpenseInput): Expense | null {
  return db.transaction(() => {
    const { categoryName, description } = validate(db, input);
    if (input.categoryId === otherCategory && !findExpense(db, id)) return null;
    const categoryId = resolveCategoryId(db, input.categoryId, categoryName);
    return db.query<Expense, [number, number, string | null, PaymentMethod, string, number]>(
      `UPDATE expenses SET amount_idr = ?, category_id = ?, description = NULLIF(COALESCE(?, description), ''),
       payment_method = ?, expense_date = ? WHERE id = ? RETURNING ${fields}`,
    ).get(input.amountIdr, categoryId, description, input.paymentMethod, input.date, id);
  }).immediate();
}

export function deleteExpense(db: Database, id: number): Expense | null {
  return db.query<Expense, [number]>(`DELETE FROM expenses WHERE id = ? RETURNING ${fields}`).get(id);
}
