import { expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDatabase, resolveDatabasePath } from "../src/db";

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
