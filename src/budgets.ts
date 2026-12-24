import type { Database } from "bun:sqlite";
import { isValidMonth } from "./calendar";
import { InvalidInput } from "./expenses";

export function loadBudget(db: Database, month: string): number | null {
  return db.query<{ limit_idr: number }, [string]>("SELECT limit_idr FROM monthly_budgets WHERE month = ?").get(month)?.limit_idr ?? null;
}

export function setMonthlyBudget(db: Database, month: string, limitIdr: number): void {
  if (!isValidMonth(month)) throw new InvalidInput({ form: "Pilih bulan yang valid." });
  if (!Number.isSafeInteger(limitIdr) || limitIdr < 1) {
    throw new InvalidInput({ limitIdr: "Masukkan batas dalam rupiah bulat di atas Rp0." });
  }
  db.run(
    "INSERT INTO monthly_budgets (month, limit_idr) VALUES (?, ?) ON CONFLICT (month) DO UPDATE SET limit_idr = excluded.limit_idr",
    [month, limitIdr],
  );
}
