import { adjacentMonth } from "./calendar";
import {
  builtInCategories, categoryNameMaxLength, defaultDescriptionExample, descriptionMaxLength,
  otherCategory, paymentLabels, type Category, type Expense, type FormErrors,
} from "./expenses";
import type { MonthlySummary } from "./monthly";

export type ExpenseFields = Record<"amountIdr" | "categoryId" | "paymentMethod" | "date", string> & {
  categoryName?: string;
  description?: string;
};

const monthFormat = new Intl.DateTimeFormat("id-ID", { timeZone: "UTC", month: "long", year: "numeric" });
const monthName = new Intl.DateTimeFormat("id-ID", { timeZone: "UTC", month: "long" });
const fullDate = new Intl.DateTimeFormat("id-ID", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" });
const shortDate = new Intl.DateTimeFormat("id-ID", { timeZone: "UTC", day: "numeric", month: "short" });
const numberFormat = new Intl.NumberFormat("id-ID");
const shareFormat = new Intl.NumberFormat("id-ID", { style: "percent", maximumFractionDigits: 1 });
const colors = ["#254c3c", "#59917f", "#c99440"];
const statusLabels = new Map([
  ["added", "Pengeluaran tersimpan."],
  ["updated", "Perubahan disimpan."],
  ["moved", "Pengeluaran dipindahkan ke bulan ini."],
  ["deleted", "Pengeluaran dihapus."],
  ["budget", "Batas bulanan disimpan."],
]);

function escape(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
}

function rupiah(value: number | bigint): string {
  return `Rp${numberFormat.format(value)}`;
}

function period(month: string): string {
  return monthFormat.format(new Date(`${month}-01`));
}

function layout(title: string, main: string): string {
  return `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escape(title)} · Keuangan Pribadi</title>
  <link rel="stylesheet" href="/assets/app.css">
  <script type="module" src="/assets/app.js"></script>
</head>
<body>
  <header class="masthead"><div class="wrap"><a href="/">Keuangan Pribadi</a></div></header>
  ${main}
</body>
</html>`;
}

function monthMenu(month: string): string {
  const months = [adjacentMonth(month, -1), month, adjacentMonth(month, 1)];
  const options = Array.from({ length: 12 }, (_, index) => {
    const value = String(index + 1).padStart(2, "0");
    const label = monthName.format(new Date(`2026-${value}-01`));
    return `<option value="${value}" ${value === month.slice(5) ? "selected" : ""}>${label}</option>`;
  }).join("");
  return `<nav class="months" aria-label="Bulan ringkasan">
    ${months.map((target) => target ? `<a class="button ${target === month ? "primary" : ""}" href="/?month=${target}" ${target === month ? 'aria-current="page"' : ""}>${period(target)}</a>` : "").join("")}
    <details class="month-picker">
      <summary class="button">Pilih bulan</summary>
      <form action="/" method="get">
        <div><label for="month-number">Bulan</label><select name="monthNumber" id="month-number" required>${options}</select></div>
        <div><label for="month-year">Tahun</label><input type="text" name="year" id="month-year" inputmode="numeric" pattern="[0-9]{4}" value="${month.slice(0, 4)}" required></div>
        <button class="button primary" type="submit">Buka bulan</button>
      </form>
    </details>
  </nav>`;
}

function budget(summary: MonthlySummary): string {
  const { totalIdr, limitIdr, balanceIdr, budgetStatus, month } = summary;
  const exceeded = budgetStatus === "over";
  const difference = balanceIdr !== null && balanceIdr < 0n ? -balanceIdr : balanceIdr;
  const meter = limitIdr === null ? "" : `<progress aria-label="Pemakaian batas pengeluaran" value="${Number(totalIdr < BigInt(limitIdr) ? totalIdr : BigInt(limitIdr))}" max="${limitIdr}"></progress>`;
  return `<section class="budget ${exceeded ? "over" : ""}" aria-label="Total dan anggaran">
    <div class="figures">
      <div><p>Total pengeluaran</p><strong id="monthly-total">${rupiah(totalIdr)}</strong></div>
      <div><p>${limitIdr === null ? "Batas pengeluaran" : exceeded ? "Melebihi batas" : "Sisa anggaran"}</p>
      <strong id="budget-balance">${difference === null ? "Belum diatur" : rupiah(difference)}</strong>
      ${budgetStatus === "at" ? '<span class="budget-state">Batas tercapai</span>' : ""}</div>
    </div>
    ${meter}
    <div class="budget-foot"><span>${limitIdr === null ? "Tetapkan batas untuk memantau pengeluaran." : `Batas bulan ini ${rupiah(limitIdr)}`}</span>
      <a class="button" href="/budgets/${month}/edit">${limitIdr === null ? "Atur batas" : "Ubah batas"}</a></div>
  </section>`;
}

function transactions(summary: MonthlySummary, categories: Category[]): string {
  const labels = new Map(categories.map(({ id, name }) => [id, name]));
  return `<section class="panel transactions" aria-labelledby="history-title">
    <h2 id="history-title">Riwayat pengeluaran</h2>
    ${summary.expenses.length === 0 ? '<p class="muted">Belum ada pengeluaran bulan ini.</p>' : `
    <ul class="expenses">
      ${summary.expenses.map((expense) => {
        const label = escape(labels.get(expense.categoryId) ?? "");
        const date = shortDate.format(new Date(expense.date));
        const amount = rupiah(expense.amountIdr);
        const payment = paymentLabels[expense.paymentMethod];
        const description = `${label}, ${amount}, ${payment} pada ${date}`;
        return `<li>
          <div class="expense-name"><strong>${label}</strong>
          ${expense.description ? `<span>${escape(expense.description)}</span>` : ""}
          <span>${date} · ${payment}</span></div>
          <strong class="expense-amount">${amount}</strong>
          <div class="expense-actions"><a class="button small" href="/expenses/${expense.id}/edit" aria-label="Ubah ${description}">Ubah</a>
          <a class="button small" href="/expenses/${expense.id}/delete" aria-label="Hapus ${description}">Hapus</a></div>
        </li>`;
      }).join("")}
    </ul>`}
  </section>`;
}

function breakdown(summary: MonthlySummary): string {
  if (summary.totalIdr === 0n) {
    return `<section class="panel"><h2>Rincian pengeluaran</h2><p class="muted">Rincian akan muncul setelah pengeluaran dicatat.</p></section>`;
  }
  return `<section class="panel details" aria-labelledby="category-title">
    <div class="section-head"><h2 id="category-title">Per kategori</h2><p class="muted">Pilih kategori untuk melihat rincian</p></div>
    <div class="chart-layout">
      <canvas id="expense-chart" width="280" height="280" aria-hidden="true" data-total="${rupiah(summary.totalIdr)}" data-period="${period(summary.month)}"></canvas>
      <ul class="legend">
      ${summary.byCategory.map(({ label, totalIdr }, index) => {
        const share = Number(totalIdr) / Number(summary.totalIdr);
        return `<li><button type="button" class="legend-button" aria-haspopup="dialog" data-share="${share}" data-color="${colors[index % colors.length]}">
          <span class="swatch" data-tone="${index % colors.length}" aria-hidden="true"></span>
          <span class="category-name">${escape(label)}</span>
          <span class="category-share">${shareFormat.format(share)}</span>
          <strong class="category-amount">${rupiah(totalIdr)}</strong>
          <span class="chevron" aria-hidden="true">›</span></button></li>`;
      }).join("")}
      </ul>
    </div>
    <h2 class="payment-title">Per cara bayar</h2>
    <dl class="payments">${summary.byPayment.map(({ label, totalIdr }) => `<div><dt>${label}</dt><dd>${rupiah(totalIdr)}</dd></div>`).join("")}</dl>
    <dialog id="category-detail" aria-labelledby="category-detail-title">
      <p class="muted dialog-period"></p>
      <h2 id="category-detail-title"></h2>
      <strong class="dialog-amount"></strong>
      <p class="muted dialog-share"></p>
      <form method="dialog" class="dialog-actions"><button type="submit" class="button">Tutup</button></form>
    </dialog>
  </section>`;
}

export function overviewPage(summary: MonthlySummary, categories: Category[], status: string | null): string {
  const notice = statusLabels.get(status ?? "");
  return layout("Ringkasan bulanan", `<main class="wrap dashboard">
    <div class="dashboard-top">
      <div><h1>Ringkasan bulanan</h1>${monthMenu(summary.month)}</div>
      <a class="button primary" href="/expenses/new?month=${summary.month}">Tambah pengeluaran</a>
    </div>
    ${notice ? `<p class="notice" role="status">${notice}</p>` : ""}
    <div class="dashboard-grid">
      <div class="summary-stack">${budget(summary)}${breakdown(summary)}</div>
      ${transactions(summary, categories)}
    </div>
  </main>`);
}

function fieldError(name: string, errors: FormErrors): string {
  const message = errors[name as keyof FormErrors];
  return message ? `<p class="error" id="${name}-error">${escape(message)}</p>` : "";
}

function attributes(name: keyof FormErrors, errors: FormErrors): string {
  return errors[name] ? `aria-invalid="true" aria-describedby="${name}-error"` : "";
}

export function expensePage(id: number | null, values: ExpenseFields, categories: Category[], month: string, errors: FormErrors = {}): string {
  const title = id === null ? "Tambah pengeluaran" : "Ubah pengeluaran";
  const action = id === null ? `/expenses?month=${month}` : `/expenses/${id}`;
  const customCategory = values.categoryId === otherCategory;
  const descriptionExample = builtInCategories.get(Number(values.categoryId))?.descriptionExample ?? defaultDescriptionExample;
  const categoryOptions = categories.flatMap(({ id, name }) => {
    const builtIn = builtInCategories.get(id);
    if (!builtIn) return [];
    return `<option value="${id}" data-description-example="${escape(builtIn.descriptionExample ?? defaultDescriptionExample)}" ${values.categoryId === String(id) ? "selected" : ""}>${escape(name)}</option>`;
  }).join("");
  return layout(title, `<main class="form-layout"><section class="panel form-card">
    <h1>${title}</h1>
    ${errors.form ? `<p class="error" role="alert">${escape(errors.form)}</p>` : ""}
    <form action="${action}" method="post">
      <div class="field"><label for="amountIdr">Nominal (Rp)</label>
      <input type="text" inputmode="numeric" pattern="[0-9]{1,16}" required name="amountIdr" id="amountIdr" value="${escape(values.amountIdr)}" ${attributes("amountIdr", errors)}>
      ${fieldError("amountIdr", errors)}</div>
      <div class="field"><label for="categoryId">Kategori</label>
      <select name="categoryId" id="categoryId" data-other-category="${otherCategory}" required ${attributes("categoryId", errors)}>
        <option value="">Pilih kategori</option>
        ${categoryOptions}
        <option value="${otherCategory}" ${customCategory ? "selected" : ""}>Lainnya</option>
      </select>${fieldError("categoryId", errors)}</div>
      <div class="field" id="category-name-field" ${customCategory ? "" : "hidden"}><label for="categoryName">Nama kategori</label>
      <input type="text" name="categoryName" id="categoryName" maxlength="${categoryNameMaxLength}" pattern=".*\\S.*" value="${escape(values.categoryName ?? "")}" ${customCategory ? "required" : "disabled"} ${attributes("categoryName", errors)}>
      ${fieldError("categoryName", errors)}</div>
      <div class="field"><label for="description">Keterangan (opsional)</label>
      <input type="text" name="description" id="description" maxlength="${descriptionMaxLength}" placeholder="${escape(descriptionExample)}" data-default-example="${escape(defaultDescriptionExample)}" value="${escape(values.description ?? "")}" ${attributes("description", errors)}>
      ${fieldError("description", errors)}</div>
      <div class="field"><label for="date">Tanggal</label>
      <input type="date" name="date" id="date" min="0001-01-01" max="9999-12-31" required value="${escape(values.date)}" ${attributes("date", errors)}>
      ${fieldError("date", errors)}</div>
      <fieldset class="field"><legend>Cara bayar</legend>
        <div class="payment-options">${Object.entries(paymentLabels).map(([value, label]) => `<label><input type="radio" name="paymentMethod" value="${value}" ${values.paymentMethod === value ? "checked" : ""} required ${attributes("paymentMethod", errors)}><span>${label}</span></label>`).join("")}</div>
        ${fieldError("paymentMethod", errors)}
      </fieldset>
      <div class="form-actions"><button class="button primary" type="submit">${id === null ? "Simpan pengeluaran" : "Simpan perubahan"}</button>
      <a class="button" href="/?month=${month}">Batal</a></div>
    </form>
  </section></main>`);
}

export function budgetPage(month: string, value: string, exists: boolean, errors: FormErrors = {}): string {
  const title = exists ? "Ubah batas bulanan" : "Atur batas bulanan";
  return layout(title, `<main class="form-layout"><section class="panel form-card">
    <h1>${title}</h1><p class="muted form-period">${period(month)}</p>
    <form action="/budgets/${month}" method="post">
      <div class="field"><label for="limitIdr">Batas pengeluaran (Rp)</label>
      <input type="text" inputmode="numeric" pattern="[0-9]{1,16}" required name="limitIdr" id="limitIdr" value="${escape(value)}" ${attributes("limitIdr", errors)}>
      ${fieldError("limitIdr", errors)}</div>
      <div class="form-actions"><button class="button primary" type="submit">Simpan batas</button><a class="button" href="/?month=${month}">Batal</a></div>
    </form>
  </section></main>`);
}

export function deletePage(expense: Expense, category: string): string {
  return layout("Hapus pengeluaran", `<main class="form-layout"><section class="panel form-card">
    <h1>Hapus pengeluaran?</h1>
    <p class="delete-amount"><strong>${escape(category)} · ${rupiah(expense.amountIdr)}</strong></p>
    <p class="muted">${fullDate.format(new Date(expense.date))} · ${paymentLabels[expense.paymentMethod]}</p>
    <form class="form-actions delete-actions" action="/expenses/${expense.id}/delete" method="post">
      <a class="button" href="/?month=${expense.date.slice(0, 7)}">Batal</a>
      <button class="button danger" type="submit">Hapus pengeluaran</button>
    </form>
  </section></main>`);
}

export function errorPage(title: string, description: string): string {
  return layout(title, `<main class="form-layout"><section class="panel form-card"><h1>${escape(title)}</h1>
    <p>${escape(description)}</p><a href="/" class="button">Ringkasan bulanan</a></section></main>`);
}
