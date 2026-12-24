import { expect, test } from "@playwright/test";
import { startTestApp, testDatabase } from "./app";

test("opens_category_from_chart_and_legend and restores_focus_after_escape", async ({ page }) => {
  const database = testDatabase();
  const app = await startTestApp(database.path);
  try {
    for (const [category, amount, payment] of [["1", "520000", "Tunai"], ["2", "750000", "Rekening"]]) {
      await page.goto(`${app.origin}/expenses/new?month=2026-12`);
      const date = page.getByLabel("Tanggal");
      await expect(date).toHaveValue(/^\d{4}-\d{2}-\d{2}$/);
      await date.fill("2026-12-23");
      await page.getByLabel("Nominal (Rp)").fill(amount);
      await page.getByLabel("Kategori", { exact: true }).selectOption(category);
      await page.getByRole("radio", { name: payment }).check();
      await page.getByRole("button", { name: "Simpan pengeluaran" }).click();
      await expect(page.getByRole("status")).toHaveText("Pengeluaran tersimpan.");
    }
    const legend = page.getByRole("button", { name: /Makan & minum/ });
    await legend.click();
    const dialog = page.getByRole("dialog", { name: "Makan & minum" });
    await expect(dialog).toContainText("Rp520.000");
    await expect(dialog).toContainText("40,9% dari total Rp1.270.000");
    await page.keyboard.press("Escape");
    await expect(dialog).not.toBeVisible();
    await expect(legend).toBeFocused();
    const chart = page.locator("#expense-chart");
    const bounds = await chart.boundingBox();
    expect(bounds).not.toBeNull();
    await chart.click({ position: { x: bounds!.width * 0.74, y: bounds!.height * 0.46 } });
    await expect(dialog).toBeVisible();
    await page.getByRole("button", { name: "Tutup" }).click();
    await expect(legend).toBeFocused();
    await page.getByText("Pilih bulan", { exact: true }).click();
    await page.getByLabel("Bulan", { exact: true }).selectOption({ label: "Oktober" });
    await page.getByRole("button", { name: "Buka bulan" }).click();
    await expect(page.locator("#expense-chart")).toHaveCount(0);
    await expect(page.locator("#monthly-total")).toHaveText("Rp0");
  } finally {
    await app.stop();
    database.remove();
  }
});
