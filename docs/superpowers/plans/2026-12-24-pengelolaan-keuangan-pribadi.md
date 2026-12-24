# Pengelolaan Keuangan Pribadi Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Tujuan** — Membuat aplikasi pengeluaran pribadi yang bisa dibuka di browser laptop Windows dan tetap menyimpan data setelah aplikasi dihentikan.

**Arsitektur** — Satu proses lokal membaca dan menulis SQLite, merender HTML, dan menyajikan CSS serta JavaScript dari laptop. Formulir mengirim POST ke proses lokal dan membuka ulang ringkasan setelah penulisan berhasil. JavaScript menangani interaksi diagram dan dialog.

**Stack** — Bun 1.4.2 dengan TypeScript, `Bun.serve`, `bun:sqlite`, HTML dan CSS, `bun:test`, serta Playwright untuk pengujian browser. Server, database, dan antarmuka berada di satu proyek. [Dokumentasi server Bun](https://bun.com/docs/runtime/http/server) · [Dokumentasi SQLite Bun](https://bun.com/docs/runtime/sqlite) · [Dokumentasi pengujian Bun](https://bun.com/docs/test)

**Acuan** — [PRD](../../prd.md) · [System Design](../../system-design.md) · [Figma laptop](https://www.figma.com/design/ZJovrgtNgvYBsoJCtTVnlh?node-id=2-321)

## Ketentuan proyek

- Alamat pemakaian `http://127.0.0.1:3000`. Pembukaan pertama langsung menuju ringkasan bulan berjalan tanpa login.
- File data pengguna berada di `%LOCALAPPDATA%\PersonalFinancialManagement\data\finance.sqlite3`. Pengujian memakai database sementara yang terpisah dari file pengguna.
- Antarmuka berbahasa Indonesia. Nominal disimpan sebagai bilangan bulat rupiah positif dan ditampilkan menurut lokal `id-ID`.
- Tanggal pengeluaran berupa tanggal kalender `YYYY-MM-DD`. Tanggal hari ini dan bulan aktif mengikuti Asia/Makassar.
- Database baru memuat kategori awal **Makan & minum**, **Transportasi**, dan **Kebutuhan rumah** sesuai contoh Figma. Cara bayar memakai kode `cash`, `bank`, dan `ewallet` dengan label **Tunai**, **Rekening**, dan **E-wallet**.
- Halaman dan aset tersedia secara lokal. Data contoh hanya digunakan dalam pengujian dan prototipe.

Perintah proyek yang akan dibuat adalah `bun run build` untuk membundel `src/client.ts` ke `public/assets/app.js`, `bun run start` untuk menjalankan `src/server.ts`, `bun run check` untuk menjalankan `tsc --noEmit`, dan `bun run test:e2e` untuk menjalankan `playwright test`. Direktori hasil build dan laporan pengujian masuk `.gitignore`.

## Struktur berkas

| Berkas | Tanggung jawab |
| --- | --- |
| `package.json`, `bun.lock`, `tsconfig.json`, `.gitignore` | Perintah proyek, dependensi pengembangan, tipe, dan pengecualian hasil build serta data uji |
| `src/db.ts` | Lokasi database, migrasi, kategori awal, dan pembukaan koneksi |
| `src/expenses.ts`, `src/budgets.ts` | Validasi input dan operasi transaksi serta batas |
| `src/calendar.ts`, `src/monthly.ts` | Tanggal Asia/Makassar, interval bulan, ringkasan, dan status anggaran |
| `src/server.ts`, `src/routes.ts` | Startup, host dan origin lokal, rute, kode status, dan pengalihan |
| `src/views.ts`, `src/client.ts`, `public/app.css` | HTML halaman, interaksi diagram, dan gaya dari Figma |
| `tests/`, `e2e/`, `playwright.config.ts` | Pengujian unit, integrasi, dan alur browser |
| `README.md` | Instalasi awal, cara menjalankan aplikasi di Windows, lokasi data, dan verifikasi lokal |

## Kontrak rute

| Metode dan rute | Perilaku |
| --- | --- |
| `GET /` | Buka ringkasan bulan sekarang |
| `GET /?month=YYYY-MM` | Buka ringkasan dan riwayat bulan yang dipilih |
| `GET /expenses/new?month=YYYY-MM`, `POST /expenses` | Tampilkan formulir bertanggal hari ini dan simpan pengeluaran |
| `GET /expenses/:id/edit`, `POST /expenses/:id` | Tampilkan formulir terisi dan simpan perubahan pada ID yang sama |
| `GET /expenses/:id/delete`, `POST /expenses/:id/delete` | Tampilkan konfirmasi lalu hapus transaksi |
| `GET /budgets/:month/edit`, `POST /budgets/:month` | Tampilkan formulir dan simpan satu batas untuk bulan itu |

POST sukses mengembalikan `303` ke ringkasan bulan terkait. Setelah pemindahan tanggal, bulan terkait adalah bulan tujuan. Formulir yang tidak valid kembali dengan `422`, pesan pada kolom terkait, dan input sebelumnya. ID yang tidak tersedia mengembalikan `404`. Permintaan tulis memerlukan host `127.0.0.1:<port>` dan origin yang cocok dengan alamat server lokal.

## Fokus review

- Menjalankan migrasi kedua kali menjaga transaksi yang telah disimpan. Dibuktikan di FIN-01.
- Nilai tanggal yang tampak benar tetapi bukan hari kalender, seperti `2026-02-30`, ditolak tanpa mengubah data. Dibuktikan di FIN-02.
- Tepat setelah tengah malam di Makassar, ringkasan berpindah ke bulan yang benar meskipun tanggal UTC masih bulan sebelumnya. Dibuktikan di FIN-03.
- Pengiriman ulang halaman hasil simpan dan permintaan tulis dari origin lain tidak membuat transaksi baru. Dibuktikan di FIN-04.
- Pengguna dapat menutup rincian diagram dengan Escape dan fokus kembali ke pemicu. Dibuktikan di FIN-05.

## Epic 1 — Data dan ringkasan

### FIN-01 — Startup dan database persisten

**Berkas** — Buat `package.json`, `tsconfig.json`, `.gitignore`, `src/db.ts`, `src/server.ts`, dan `tests/db.test.ts`.

**Antarmuka** — `resolveDatabasePath(localAppData: string): string` dan `openDatabase(path: string): Database`. `openDatabase` membuka file, mengaktifkan kunci asing, dan menjalankan migrasi sebelum mengembalikan koneksi.

- [ ] Tambahkan tes `database_survives_reopen`. Buat database sementara, simpan satu transaksi Rp45.000, tutup koneksi, buka ulang, dan periksa bahwa jumlah transaksi tetap satu dan nominal tetap 45000.
- [ ] Jalankan `bun test tests/db.test.ts` dan pastikan tes gagal karena modul belum tersedia.
- [ ] Implementasikan skema dan migrasi versi awal dalam transaksi, batasan kolom, indeks tanggal, kategori bawaan, dan startup lokal. Saat startup gagal, beri pesan kesalahan dan pertahankan file yang ada.
- [ ] Jalankan ulang `bun test tests/db.test.ts`. Uji proses membuka aplikasi dari direktori kerja berbeda dengan profil data sementara yang sama.
- [ ] Simpan perubahan FIN-01 dalam commit khusus tugas ini.

### FIN-02 — Tulis dan koreksi transaksi serta batas

**Berkas** — Buat `src/expenses.ts`, `src/budgets.ts`, `src/calendar.ts`, dan `tests/mutations.test.ts`.

**Antarmuka** — `ExpenseInput = { amountIdr: number, categoryId: number, paymentMethod: "cash" | "bank" | "ewallet", date: string }`. `Expense` berisi `ExpenseInput` dan `id: number`. `createExpense(db, input: ExpenseInput): Expense`, `updateExpense(db, id: number, input: ExpenseInput): Expense | null`, `deleteExpense(db, id: number): Expense | null`, dan `setMonthlyBudget(db, month: string, limitIdr: number): void`. Semua parameter `db` bertipe `Database`. Ekspor `isValidDate(date: string): boolean` dan `isValidMonth(month: string): boolean` dari `src/calendar.ts`.

- [ ] Tambahkan tes `rejects_impossible_dates`, `keeps_identity_after_moving_expense`, dan `upserts_one_budget_per_month`. Tolak `2026-02-30`, nol, pecahan, nominal di luar bilangan bulat aman, kategori asing, serta kode bayar asing. Ubah tanggal `2026-12-23` menjadi `2026-11-23` dan periksa ID tetap sama. Simpan dua batas untuk bulan yang sama dan periksa hanya nilai terbaru yang tersimpan. Periksa hapus dengan ID valid dan ID yang sudah tidak ada.
- [ ] Jalankan `bun test tests/mutations.test.ts` dan pastikan tes gagal sebelum operasi tersedia.
- [ ] Implementasikan validasi tanggal kalender, kueri berparameter, satu UPDATE untuk perpindahan bulan, dan UPSERT berdasarkan kunci bulan.
- [ ] Jalankan `bun test tests/mutations.test.ts` hingga semua kasus lulus.
- [ ] Simpan perubahan FIN-02 dalam commit khusus tugas ini.

### FIN-03 — Ringkasan bulanan dan perhitungan anggaran

**Berkas** — Ubah `src/calendar.ts`. Buat `src/monthly.ts` dan `tests/monthly.test.ts`.

**Antarmuka** — `todayInMakassar(now: Date): string`, `monthRange(month: string): { start: string, next: string }`, dan `loadMonthlySummary(db: Database, month: string): MonthlySummary`. `MonthlySummary` memuat `month`, `totalIdr`, `expenses: Expense[]`, rincian kategori dan cara bayar dengan `label` serta `totalIdr`, `limitIdr: number | null`, dan `budgetStatus: "unset" | "under" | "at" | "over"`. Selisih anggaran tersimpan pada `balanceIdr: number | null` dengan tanda asli.

- [ ] Tambahkan tes `uses_makassar_month_boundary`, `updates_both_months_after_move`, dan `distinguishes_all_budget_states`. `2026-11-30T16:01:00Z` menghasilkan tanggal `2026-12-01`. Memindahkan Rp45.000 menurunkan total Desember dari Rp1.270.000 ke Rp1.225.000 dan menaikkan total November dari Rp0 ke Rp45.000. Untuk total Rp1.270.000, batas Rp1.500.000, Rp1.270.000, dan Rp1.000.000 masing-masing menghasilkan Rp230.000, Rp0, dan minus Rp270.000. Bulan kosong mempunyai total Rp0 dan rincian kosong.
- [ ] Jalankan `bun test tests/monthly.test.ts` dan pastikan tes gagal sebelum fungsi ringkasan tersedia.
- [ ] Implementasikan satu pembacaan konsisten dengan interval `start <= expense_date < next`. Urutkan transaksi berdasarkan tanggal dan ID terbaru, dan hitung semua rincian dari hasil yang sama.
- [ ] Jalankan `bun test tests/monthly.test.ts` hingga semua kasus lulus.
- [ ] Simpan perubahan FIN-03 dalam commit khusus tugas ini.

## Epic 2 — Antarmuka dan alur pemakaian

### FIN-04 — Halaman laptop dan formulir lokal

**Berkas** — Buat `src/routes.ts`, `src/views.ts`, `public/app.css`, dan `tests/routes.test.ts`. Ubah `src/server.ts`.

**Antarmuka** — `createRequestHandler(db: Database, localOrigin: string, clock?: () => Date): (request: Request) => Promise<Response>`. Rute memakai kontrak di atas dan fungsi data FIN-01 sampai FIN-03.

- [ ] Tambahkan tes `redirects_after_write_without_resubmitting`, `rejects_foreign_origins`, dan `preserves_form_values_on_error`. Setelah POST valid, ulangi GET hasil pengalihan dan periksa hanya satu transaksi tersimpan. Periksa bahwa host atau origin asing ditolak tanpa perubahan data. Saat input tidak valid, periksa status `422` serta nominal dan tanggal yang tetap terisi.
- [ ] Jalankan `bun test tests/routes.test.ts` dan pastikan tes gagal sebelum penangan rute tersedia.
- [ ] Bangun ringkasan, pemilih bulan, riwayat, formulir tambah dan ubah, konfirmasi hapus, formulir batas, dan status kosong sesuai Figma. Render dengan HTML lokal, gunakan label formulir nyata, dan lakukan escaping pada nilai yang dirender.
- [ ] Jalankan `bun test tests/routes.test.ts`. Buka aplikasi pada browser laptop dan cek alur tambah, ubah, hapus, pilih bulan, dan atur batas dari tampilan normal.
- [ ] Simpan perubahan FIN-04 dalam commit khusus tugas ini.

### FIN-05 — Diagram pai dan rincian kategori

**Berkas** — Buat `src/client.ts`, `playwright.config.ts`, dan `e2e/chart.spec.ts`. Ubah `src/views.ts`, `public/app.css`, dan `package.json`.

**Antarmuka** — HTML ringkasan merender daftar kategori dan nilai asli dari `MonthlySummary`. Setiap baris legenda adalah tombol. Diagram dan tombol membuka dialog kategori yang sama.

- [ ] Tambahkan tes browser `opens_category_from_chart_and_legend` dan `restores_focus_after_escape`. Pada contoh total Rp1.270.000, kategori Rp520.000 menampilkan 40,9% serta nominal. Periksa hasil dari klik irisan dan tombol legenda. Periksa Escape, fokus, dan bulan Rp0 tanpa diagram kosong.
- [ ] Jalankan `bun run test:e2e e2e/chart.spec.ts` dan pastikan tes gagal sebelum interaksi tersedia.
- [ ] Render pai dengan CSS dan gunakan posisi klik untuk memilih irisan berdasarkan sudut. Gunakan tombol legenda untuk keyboard. Dialog menampilkan kategori, nominal, persentase, dan periode. Hubungkan hasil build browser lokal melalui rute aset.
- [ ] Jalankan tes Playwright dan cocokkan hierarki, label, warna, serta penempatan dengan Figma pada lebar laptop.
- [ ] Simpan perubahan FIN-05 dalam commit khusus tugas ini.

## Epic 3 — Verifikasi dan rilis lokal

### FIN-06 — Pengujian menyeluruh dan petunjuk Windows

**Berkas** — Buat `e2e/expenses.spec.ts`. Ubah `README.md`, `package.json`, dan `.gitignore` sesuai kebutuhan verifikasi.

- [ ] Tambahkan tes browser `persists_after_restart_and_fresh_browser` dengan database sementara berbasis file. Simpan transaksi dan batas, hentikan proses, jalankan ulang dengan file yang sama, buka konteks browser baru, dan periksa kedua nilai tetap tersedia.
- [ ] Jalankan `bun run check`, `bun test tests`, dan `bun run test:e2e`. Pastikan uji browser mencakup ubah tanggal lintas bulan, konfirmasi dan batal hapus, bulan kosong, dan status anggaran setelah simpan.
- [ ] Tulis petunjuk pemasangan awal, perintah `bun install`, `bun run build`, dan `bun run start`, alamat browser, serta lokasi database. Jelaskan bagaimana menjalankan aplikasi lagi setelah Windows direstart.
- [ ] Verifikasi di laptop dengan internet terputus setelah pemasangan. Uji penutupan browser, penghentian aplikasi, penghapusan data situs, dan restart Windows. Periksa alamat dengar lokal.
- [ ] Catat hasil pengujian dan simpan perubahan FIN-06 dalam commit khusus tugas ini. Rilis versi pertama dengan menjalankan aplikasi pada laptop.
