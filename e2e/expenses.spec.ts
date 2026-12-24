import { expect, test } from "@playwright/test";
import { startTestApp, testDatabase } from "./app";

test("persists_after_restart_and_fresh_browser, moves and deletes an expense", async ({ browser }) => {
  const database = testDatabase();
  let app = await startTestApp(database.path);
  let context = await browser.newContext();
  try {
    let page = await context.newPage();
    await page.goto(app.origin);
    await expect(page.getByRole("heading", { name: "Ringkasan bulanan" })).toBeVisible();
    await page.getByRole("link", { name: "Tambah pengeluaran" }).click();
    await page.getByLabel("Nominal (Rp)").fill("10000000000000000");
    await expect(page.getByLabel("Nominal (Rp)")).toHaveValue("10000000000000000");
    expect(await page.getByLabel("Nominal (Rp)").evaluate((input: HTMLInputElement) => input.validity.valid)).toBe(false);
    await page.getByLabel("Nominal (Rp)").fill("45000");
    await page.getByLabel("Kategori", { exact: true }).selectOption("1");
    await page.getByLabel("Tanggal").fill("2026-12-23");
    await page.getByRole("radio", { name: "E-wallet" }).check();
    await page.getByRole("button", { name: "Simpan pengeluaran" }).click();
    await expect(page.locator("#monthly-total")).toHaveText("Rp45.000");
    await page.getByRole("link", { name: "Atur batas" }).click();
    await page.getByLabel("Batas pengeluaran (Rp)").fill("45000");
    await page.getByRole("button", { name: "Simpan batas" }).click();
    await expect(page.getByText("Batas tercapai", { exact: true })).toBeVisible();

    await context.close();
    await app.stop();
    app = await startTestApp(database.path);
    context = await browser.newContext();
    await context.route("**/*", (route) => new URL(route.request().url()).origin === app.origin ? route.continue() : route.abort());
    page = await context.newPage();
    await page.goto(`${app.origin}/?month=2026-12`);
    await expect(page.locator("#monthly-total")).toHaveText("Rp45.000");
    await expect(page.getByText("Batas bulan ini Rp45.000")).toBeVisible();
    await page.getByRole("link", { name: "Ubah batas" }).click();
    await page.getByLabel("Batas pengeluaran (Rp)").fill("30000");
    await page.getByRole("button", { name: "Simpan batas" }).click();
    await expect(page.getByText("Melebihi batas", { exact: true })).toBeVisible();
    await expect(page.locator("#budget-balance")).toHaveText("Rp15.000");

    await page.getByRole("link", { name: /Ubah Makan & minum/ }).click();
    await page.getByLabel("Tanggal").fill("2026-11-23");
    await page.getByRole("button", { name: "Simpan perubahan" }).click();
    await expect(page.getByRole("status")).toHaveText("Pengeluaran dipindahkan ke bulan ini.");
    await expect(page.locator("#monthly-total")).toHaveText("Rp45.000");
    await page.getByRole("link", { name: "Desember 2026" }).click();
    await expect(page.locator("#monthly-total")).toHaveText("Rp0");
    await expect(page.locator("#budget-balance")).toHaveText("Rp30.000");
    await page.getByRole("link", { name: "November 2026" }).click();
    await page.getByRole("link", { name: /Hapus Makan & minum/ }).click();
    await page.getByRole("link", { name: "Batal" }).click();
    await expect(page.locator("#monthly-total")).toHaveText("Rp45.000");
    await page.getByRole("link", { name: /Hapus Makan & minum/ }).click();
    await page.getByRole("button", { name: "Hapus pengeluaran" }).click();
    await expect(page.getByRole("status")).toHaveText("Pengeluaran dihapus.");
    await expect(page.getByText("Belum ada pengeluaran bulan ini.")).toBeVisible();
  } finally {
    await context.close();
    await app.stop();
    database.remove();
  }
});
