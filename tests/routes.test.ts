import { expect, test } from "bun:test";
import { openDatabase } from "../src/db";
import { findExpense, listCategories } from "../src/expenses";
import { createRequestHandler } from "../src/routes";

const origin = "http://127.0.0.1:3000";
const valid = { amountIdr: "45000", categoryId: "1", date: "2026-12-23", paymentMethod: "cash" };

function request(path: string, values?: Record<string, string>, source = origin, host = "127.0.0.1:3000") {
  return new Request(new URL(path, origin), {
    method: values ? "POST" : "GET",
    headers: { Host: host, Origin: source },
    body: values && new URLSearchParams(values),
  });
}

test("redirects_after_write_without_resubmitting", async () => {
  using db = openDatabase(":memory:");
  const handle = createRequestHandler(db, origin);
  const saved = await handle(request("/expenses", valid));
  expect(saved.status).toBe(303);
  const target = saved.headers.get("Location")!;
  expect(target).toBe("/?month=2026-12&status=added");
  expect((await handle(request(target))).status).toBe(200);
  expect((await handle(request(target))).status).toBe(200);
  expect(db.query("SELECT id FROM expenses").all()).toHaveLength(1);
});

test("rejects_foreign_origins_and_hosts", async () => {
  using db = openDatabase(":memory:");
  const handle = createRequestHandler(db, origin);
  expect((await handle(request("/expenses", valid, "https://example.invalid"))).status).toBe(403);
  expect((await handle(request("/expenses", valid, origin, "example.invalid"))).status).toBe(403);
  expect(db.query("SELECT id FROM expenses").all()).toHaveLength(0);
});

test("preserves_form_values_on_error", async () => {
  using db = openDatabase(":memory:");
  const handle = createRequestHandler(db, origin);
  const response = await handle(request("/expenses", { ...valid, categoryId: "99" }));
  expect(response.status).toBe(422);
  const body = await response.text();
  expect(body).toContain('value="45000"');
  expect(body).toContain('value="2026-12-23"');
  expect(body).toContain("Pilih kategori pengeluaran.");
});

test("validates custom categories and optional descriptions on the server", async () => {
  using db = openDatabase(":memory:");
  const handle = createRequestHandler(db, origin);
  const blank = await handle(request("/expenses", { ...valid, categoryId: "other", categoryName: "  ", description: "detail" }));
  expect(blank.status).toBe(422);
  const body = await blank.text();
  expect(body).toContain("Masukkan nama kategori.");
  expect(body).toContain('value="other" selected');
  expect(body).toContain('value="detail"');

  const long = await handle(request("/expenses", { ...valid, categoryId: "other", categoryName: "a".repeat(61), description: "b".repeat(201) }));
  expect(long.status).toBe(422);
  const messages = await long.text();
  expect(messages).toContain("Nama kategori maksimal 60 karakter.");
  expect(messages).toContain("Keterangan maksimal 200 karakter.");
  const builtIn = await handle(request("/expenses", { ...valid, categoryId: "other", categoryName: "Transportasi" }));
  expect(builtIn.status).toBe(422);
  expect(await builtIn.text()).toContain("Pilih kategori ini dari daftar.");
  expect(listCategories(db)).toHaveLength(3);
  expect(findExpense(db, 1)).toBeNull();
});

test("persists and safely shows custom category and description in history", async () => {
  using db = openDatabase(":memory:");
  const handle = createRequestHandler(db, origin);
  const custom = { ...valid, categoryId: "other", categoryName: "  Hobi & koleksi  ", description: "  Buku <edisi lama>  " };
  const saved = await handle(request("/expenses", custom));
  expect(saved.status).toBe(303);
  expect(findExpense(db, 1)?.description).toBe("Buku <edisi lama>");
  const history = await (await handle(request(saved.headers.get("Location")!))).text();
  expect(history).toContain("<strong>Hobi &amp; koleksi</strong>");
  expect(history).toContain("<span>Buku &lt;edisi lama&gt;</span>");

  expect((await handle(request("/expenses", { ...custom, description: "" }))).status).toBe(303);
  expect(findExpense(db, 2)?.categoryId).toBe(findExpense(db, 1)?.categoryId);
  expect(findExpense(db, 2)?.description).toBeNull();
  expect(listCategories(db)).toHaveLength(4);

  const edit = await (await handle(request("/expenses/1/edit"))).text();
  expect(edit).toContain('value="other" selected');
  expect(edit).toContain('value="Hobi &amp; koleksi"');
  expect(edit).toContain('value="Buku &lt;edisi lama&gt;"');
  expect((await handle(request("/expenses", { ...valid, categoryId: String(findExpense(db, 1)!.categoryId) }))).status).toBe(422);
  expect((await handle(request("/expenses/1", { ...valid, categoryId: "other", categoryName: custom.categoryName }))).status).toBe(303);
  expect(findExpense(db, 1)?.description).toBe("Buku <edisi lama>");
  expect((await handle(request("/expenses/1", { ...custom, description: " " }))).status).toBe(303);
  expect(findExpense(db, 1)?.description).toBeNull();
});

test("shows_makassar_month_and_rejects_invalid_months", async () => {
  using db = openDatabase(":memory:");
  const handle = createRequestHandler(db, origin, () => new Date("2026-11-30T16:01:00Z"));
  expect(await (await handle(request("/"))).text()).toContain("Desember 2026");
  expect((await handle(request("/?year=2026&monthNumber=10"))).headers.get("Location")).toBe("/?month=2026-10");
  expect((await handle(request("/?year=2026&monthNumber=13"))).status).toBe(400);
  expect((await handle(request("/?month=2026-13"))).status).toBe(400);
  expect((await handle(request("/expenses/333/edit"))).status).toBe(404);
});
