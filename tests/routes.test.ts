import { expect, test } from "bun:test";
import { openDatabase } from "../src/db";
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

test("shows_makassar_month_and_rejects_invalid_months", async () => {
  using db = openDatabase(":memory:");
  const handle = createRequestHandler(db, origin, () => new Date("2026-11-30T16:01:00Z"));
  expect(await (await handle(request("/"))).text()).toContain("Desember 2026");
  expect((await handle(request("/?year=2026&monthNumber=10"))).headers.get("Location")).toBe("/?month=2026-10");
  expect((await handle(request("/?year=2026&monthNumber=13"))).status).toBe(400);
  expect((await handle(request("/?month=2026-13"))).status).toBe(400);
  expect((await handle(request("/expenses/333/edit"))).status).toBe(404);
});
