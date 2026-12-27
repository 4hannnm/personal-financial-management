import { expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDatabase, resolveDatabasePath } from "../src/db";
import { findExpense } from "../src/expenses";

test("database_survives_reopen", () => {
  const directory = mkdtempSync(join(tmpdir(), "finance-db-"));
  const path = resolveDatabasePath(directory);
  try {
    using original = openDatabase(path);
    original.run(
      "INSERT INTO expenses (amount_idr, category_id, payment_method, expense_date) VALUES (45000, 1, 'cash', '2026-12-23')",
    );
    original.close();
    using reopened = openDatabase(path);
    expect(reopened.query("SELECT amount_idr FROM expenses").all()).toEqual([{ amount_idr: 45000 }]);
    expect(reopened.query("SELECT id FROM categories").all()).toHaveLength(3);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("adds_optional_description_to_existing_expenses", () => {
  const directory = mkdtempSync(join(tmpdir(), "finance-migration-"));
  const path = resolveDatabasePath(directory);
  try {
    using original = openDatabase(path);
    original.exec(`
      ALTER TABLE expenses DROP COLUMN description;
      PRAGMA user_version = 1;
      INSERT INTO expenses (amount_idr, category_id, payment_method, expense_date) VALUES (45000, 1, 'cash', '2026-12-23');
    `);
    original.close();
    using migrated = openDatabase(path);
    expect(findExpense(migrated, 1)).toEqual({
      id: 1, amountIdr: 45000, categoryId: 1, paymentMethod: "cash", date: "2026-12-23", description: null,
    });
    expect(migrated.query("PRAGMA user_version").get()).toEqual({ user_version: 2 });
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
