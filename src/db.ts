import { Database } from "bun:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, isAbsolute, join } from "node:path";

export function resolveDatabasePath(localAppData: string): string {
  if (!isAbsolute(localAppData)) throw new Error("Lokasi LOCALAPPDATA tidak tersedia.");
  return join(localAppData, "PersonalFinancialManagement", "data", "finance.sqlite3");
}

export function openDatabase(path: string): Database {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path, { strict: true });
  try {
    db.exec("PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
    db.transaction(() => {
      const version = db.query<{ user_version: number }, []>("PRAGMA user_version").get()!.user_version;
      if (version === 2) return;
      if (version !== 0 && version !== 1) throw new Error("Versi database tidak didukung oleh aplikasi ini.");

      if (version === 0) db.exec(`
        CREATE TABLE categories (
          id INTEGER PRIMARY KEY,
          name TEXT NOT NULL UNIQUE
        ) STRICT;
        CREATE TABLE expenses (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          amount_idr INTEGER NOT NULL CHECK (amount_idr BETWEEN 1 AND 9007199254740991),
          category_id INTEGER NOT NULL REFERENCES categories(id),
          payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'bank', 'ewallet')),
          expense_date TEXT NOT NULL CHECK (
            expense_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
            AND date(expense_date, '+0 days') IS expense_date
          )
        ) STRICT;
        CREATE INDEX expenses_by_date ON expenses (expense_date, id);
        CREATE TABLE monthly_budgets (
          month TEXT PRIMARY KEY CHECK (month GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]'
            AND substr(month, 6, 2) BETWEEN '01' AND '12'),
          limit_idr INTEGER NOT NULL CHECK (limit_idr BETWEEN 1 AND 9007199254740991)
        ) STRICT;
        INSERT INTO categories (id, name) VALUES
          (1, 'Makan & minum'), (2, 'Transportasi'), (3, 'Kebutuhan rumah');
      `);
      db.exec("ALTER TABLE expenses ADD COLUMN description TEXT; PRAGMA user_version = 2;");
    }).immediate();
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}
