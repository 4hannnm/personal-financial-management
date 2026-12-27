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
    await page.getByLabel("Keterangan (opsional)").fill("Kopi");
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
    await expect(page.getByRole("region", { name: "Riwayat pengeluaran" }).getByText("Kopi", { exact: true })).toBeVisible();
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

test("shows category examples and requires a manual category only for Lainnya", async ({ page }) => {
  const database = testDatabase();
  const app = await startTestApp(database.path);
  try {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${app.origin}/expenses/new?month=2026-12`);
    const category = page.getByLabel("Kategori", { exact: true });
    const name = page.getByLabel("Nama kategori", { exact: true });
    const description = page.getByLabel("Keterangan (opsional)");
    await expect(name).toBeHidden();
    await category.selectOption({ label: "Makan & minum" });
    await expect(description).toHaveAttribute("placeholder", "Nasi goreng, kopi, makan siang");
    await category.selectOption({ label: "Transportasi" });
    await expect(description).toHaveAttribute("placeholder", "Bensin, parkir, ojek online");
    await category.selectOption({ label: "Kebutuhan rumah" });
    await expect(description).toHaveAttribute("placeholder", "Sabun, listrik, air");
    await category.selectOption({ label: "Lainnya" });
    await expect(description).toHaveAttribute("placeholder", "Detail pengeluaran");
    await expect(name).toBeVisible();
    expect(await name.evaluate((input: HTMLInputElement) => input.validity.valueMissing)).toBe(true);
    await name.fill("  ");
    expect(await name.evaluate((input: HTMLInputElement) => input.validity.patternMismatch)).toBe(true);
    await name.fill("Hobi");
    await category.selectOption({ label: "Transportasi" });
    await expect(name).toBeHidden();
    await expect(name).toBeDisabled();
    await category.selectOption({ label: "Lainnya" });
    await expect(name).toHaveValue("Hobi");

    await page.getByLabel("Nominal (Rp)").fill("50000");
    await page.getByLabel("Tanggal").fill("2026-12-23");
    await page.getByRole("radio", { name: "Tunai" }).check();
    await description.fill("Buku gambar");
    await page.getByRole("button", { name: "Simpan pengeluaran" }).click();
    const history = page.getByRole("region", { name: "Riwayat pengeluaran" });
    await expect(history.getByText("Hobi", { exact: true })).toBeVisible();
    await expect(history.getByText("Buku gambar", { exact: true })).toBeVisible();

    await history.getByRole("link", { name: /Ubah Hobi/ }).click();
    await expect(category).toHaveValue("other");
    await expect(name).toHaveValue("Hobi");
    await expect(description).toHaveValue("Buku gambar");
    await page.getByRole("link", { name: "Batal" }).click();
    await page.getByRole("link", { name: "Tambah pengeluaran" }).click();
    await expect(category.locator("option")).toHaveText(["Pilih kategori", "Makan & minum", "Transportasi", "Kebutuhan rumah", "Lainnya"]);
  } finally {
    await app.stop();
    database.remove();
  }
});
