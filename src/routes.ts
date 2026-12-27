import type { Database } from "bun:sqlite";
import { loadBudget, setMonthlyBudget } from "./budgets";
import { isValidMonth, todayInMakassar } from "./calendar";
import {
  builtInCategories, createExpense, deleteExpense, findExpense, InvalidInput, listCategories, otherCategory, updateExpense,
  type Category, type Expense, type ExpenseInput,
} from "./expenses";
import { loadMonthlySummary } from "./monthly";
import { budgetPage, deletePage, errorPage, expensePage, overviewPage, type ExpenseFields } from "./views";

const assets = new Map([
  ["/assets/app.css", Bun.file(new URL("../public/app.css", import.meta.url))],
  ["/assets/app.js", Bun.file(new URL("../public/assets/app.js", import.meta.url))],
]);

const responseHeaders = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy": "default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'",
};

function html(markup: string, status = 200): Response {
  return new Response(markup, { status, headers: responseHeaders });
}

function redirect(month: string, status: string): Response {
  return new Response(null, { status: 303, headers: { Location: `/?month=${month}&status=${status}` } });
}

function fieldsFrom(form: FormData): ExpenseFields {
  return {
    amountIdr: String(form.get("amountIdr") ?? ""),
    categoryId: String(form.get("categoryId") ?? ""),
    categoryName: String(form.get("categoryName") ?? ""),
    description: form.has("description") ? String(form.get("description")) : undefined,
    paymentMethod: String(form.get("paymentMethod") ?? ""),
    date: String(form.get("date") ?? ""),
  };
}

function integer(value: string): number {
  return /^\d{1,16}$/.test(value) ? Number(value) : NaN;
}

function inputFrom(fields: ExpenseFields): ExpenseInput {
  let categoryId: ExpenseInput["categoryId"] = integer(fields.categoryId);
  if (fields.categoryId === otherCategory) categoryId = otherCategory;
  else if (!builtInCategories.has(categoryId)) categoryId = NaN;
  return {
    ...fields,
    amountIdr: integer(fields.amountIdr),
    categoryId,
    paymentMethod: fields.paymentMethod as ExpenseInput["paymentMethod"],
  };
}

function existingFields(expense: Expense, categories: Category[]): ExpenseFields {
  const isCustom = !builtInCategories.has(expense.categoryId);
  return {
    date: expense.date,
    paymentMethod: expense.paymentMethod,
    amountIdr: String(expense.amountIdr),
    categoryId: isCustom ? otherCategory : String(expense.categoryId),
    categoryName: isCustom ? categories.find(({ id }) => id === expense.categoryId)?.name : undefined,
    description: expense.description ?? "",
  };
}

async function formData(request: Request): Promise<FormData> {
  if (request.headers.get("Content-Type")?.split(";")[0] !== "application/x-www-form-urlencoded") {
    throw new InvalidInput({ form: "Format formulir tidak valid." });
  }
  try {
    return await request.formData();
  } catch {
    throw new InvalidInput({ form: "Formulir tidak dapat dibaca." });
  }
}

const missing = () => html(errorPage("Halaman tidak ditemukan.", "Kembali ke ringkasan untuk memilih bulan atau pengeluaran."), 404);
const invalidMonth = () => html(errorPage("Bulan tidak valid.", "Pilih kembali bulan dari ringkasan."), 400);

export function createRequestHandler(db: Database, localOrigin: string, clock = () => new Date()): (request: Request) => Promise<Response> {
  const expectedHost = new URL(localOrigin).host;
  return async (request) => {
    if (request.headers.get("Host") !== expectedHost ||
        (request.method === "POST" && request.headers.get("Origin") !== localOrigin)) {
      return html(errorPage("Akses dibatasi.", "Buka aplikasi dari alamat lokal di laptop ini."), 403);
    }

    try {
      const url = new URL(request.url);
      const path = url.pathname;
      const today = todayInMakassar(clock());
      if (request.method === "GET" && path === "/" && (url.searchParams.has("year") || url.searchParams.has("monthNumber"))) {
        const picked = `${url.searchParams.get("year") ?? ""}-${url.searchParams.get("monthNumber") ?? ""}`;
        if (!isValidMonth(picked)) return invalidMonth();
        return new Response(null, { status: 302, headers: { Location: `/?month=${picked}` } });
      }
      const month = url.searchParams.get("month") ?? today.slice(0, 7);
      if (!isValidMonth(month)) return invalidMonth();

      if (request.method === "GET") {
        const asset = assets.get(path);
        if (asset && await asset.exists()) {
          return new Response(asset, { headers: { "X-Content-Type-Options": "nosniff" } });
        }
        if (path === "/") {
          return html(overviewPage(loadMonthlySummary(db, month), listCategories(db), url.searchParams.get("status")));
        }
        if (path === "/expenses/new") {
          return html(expensePage(null, { amountIdr: "", categoryId: "", paymentMethod: "", date: today }, listCategories(db), month));
        }
      }

      if (request.method === "POST" && path === "/expenses") {
        const values = fieldsFrom(await formData(request));
        try {
          const saved = createExpense(db, inputFrom(values));
          return redirect(saved.date.slice(0, 7), "added");
        } catch (error) {
          if (!(error instanceof InvalidInput)) throw error;
          return html(expensePage(null, values, listCategories(db), month, error.errors), 422);
        }
      }

      const expenseMatch = /^\/expenses\/([1-9][0-9]*)(?:\/(edit|delete))?$/.exec(path);
      if (expenseMatch) {
        const id = Number(expenseMatch[1]);
        if (!Number.isSafeInteger(id)) return missing();
        const expense = findExpense(db, id);
        if (!expense) return missing();
        if (request.method === "GET" && expenseMatch[2] === "edit") {
          const categories = listCategories(db);
          return html(expensePage(expense.id, existingFields(expense, categories), categories, expense.date.slice(0, 7)));
        }
        if (request.method === "GET" && expenseMatch[2] === "delete") {
          return html(deletePage(expense, listCategories(db).find((category) => category.id === expense.categoryId)!.name));
        }
        if (request.method === "POST" && expenseMatch[2] === "delete") {
          const removed = deleteExpense(db, id);
          return removed ? redirect(removed.date.slice(0, 7), "deleted") : missing();
        }
        if (request.method === "POST" && !expenseMatch[2]) {
          const values = fieldsFrom(await formData(request));
          try {
            const saved = updateExpense(db, id, inputFrom(values));
            if (!saved) return missing();
            const destination = saved.date.slice(0, 7);
            return redirect(destination, destination === expense.date.slice(0, 7) ? "updated" : "moved");
          } catch (error) {
            if (!(error instanceof InvalidInput)) throw error;
            return html(expensePage(id, values, listCategories(db), expense.date.slice(0, 7), error.errors), 422);
          }
        }
      }

      const budgetMatch = /^\/budgets\/(\d{4}-\d{2})(\/edit)?$/.exec(path);
      if (budgetMatch) {
        const targetMonth = budgetMatch[1];
        if (!isValidMonth(targetMonth)) return invalidMonth();
        const previous = loadBudget(db, targetMonth);
        if (request.method === "GET" && budgetMatch[2]) {
          return html(budgetPage(targetMonth, String(previous ?? ""), previous !== null));
        }
        if (request.method === "POST" && !budgetMatch[2]) {
          const value = String((await formData(request)).get("limitIdr") ?? "");
          try {
            setMonthlyBudget(db, targetMonth, integer(value));
            return redirect(targetMonth, "budget");
          } catch (error) {
            if (!(error instanceof InvalidInput)) throw error;
            return html(budgetPage(targetMonth, value, previous !== null, error.errors), 422);
          }
        }
      }
      return missing();
    } catch (error) {
      if (error instanceof InvalidInput) {
        return html(errorPage(error.message, error.errors.form ?? "Buka kembali formulir dan coba lagi."), 422);
      }
      console.error("Permintaan lokal gagal:", error);
      return html(errorPage("Terjadi kesalahan lokal.", "Kembali ke ringkasan sebelum mencoba lagi."), 500);
    }
  };
}
