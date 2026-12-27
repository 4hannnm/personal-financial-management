# System Design Pengelolaan Keuangan Pribadi

Desain untuk rilis pertama berdasarkan [PRD](prd.md) dan [prototipe laptop](https://www.figma.com/design/ZJovrgtNgvYBsoJCtTVnlh?node-id=2-321).

## Aplikasi lokal

Browser membuka alamat lokal dari aplikasi yang berjalan di laptop Windows. Proses aplikasi mendengarkan pada `127.0.0.1`, memuat aset antarmuka dari laptop, dan membaca serta menulis data ke SQLite. Alamat lokal langsung membuka ringkasan bulan berjalan. Satu proses aplikasi melayani satu profil Windows tanpa akun aplikasi.

SQLite dipilih karena volume data berasal dari satu pengguna dan aplikasi perlu berjalan secara mandiri di laptop. Usulan lokasi database adalah `%LOCALAPPDATA%\PersonalFinancialManagement\data\finance.sqlite3`. Proses aplikasi membuka file yang sama setiap kali dijalankan, terlepas dari direktori kerja. Cache browser berisi aset aplikasi. Data transaksi dan batas disimpan di SQLite.

Proses membuka database dan menjalankan migrasi sebelum menampilkan ringkasan. Jika lokasi data tidak dapat dibuka atau migrasi gagal, aplikasi menampilkan kegagalan dan mempertahankan file yang ada. Perubahan dilaporkan berhasil setelah operasi database selesai. Aplikasi memeriksa identitas host lokal dan asal permintaan browser sebelum menerima perubahan data.

## Model data

| Data | Kolom utama | Aturan |
| --- | --- | --- |
| `categories` | `id`, `name` | Nama unik. Dropdown menampilkan kategori bawaan dan opsi Lainnya untuk mengisi nama kategori secara manual. |
| `expenses` | `id`, `amount_idr`, `category_id`, `description`, `payment_method`, `expense_date` | Nominal berupa rupiah bulat positif. Kategori merujuk ke nama yang tersimpan. Keterangan bersifat opsional. Cara bayar berupa tunai, rekening, atau e-wallet. Tanggal disimpan sebagai tanggal kalender `YYYY-MM-DD`. |
| `monthly_budgets` | `month`, `limit_idr` | Bulan `YYYY-MM` adalah kunci unik. Batas berupa rupiah bulat positif. Bulan tanpa baris berarti batas belum diatur. |

`expenses.expense_date` diberi indeks untuk pencarian bulanan. Aplikasi memvalidasi tanggal kalender dan nilai input sebelum menyimpan. Database menegakkan referensi kategori, pilihan cara bayar, batas positif, dan keunikan bulan.

## Alur baca dan tulis

- **Buka ringkasan.** Aplikasi menentukan bulan hari ini menurut Asia/Makassar. Saat bulan dipilih, aplikasi mengambil pengeluaran dari hari pertama bulan tersebut sampai sebelum hari pertama bulan berikutnya. Riwayat, total, rincian per kategori dan cara bayar, serta batas dibaca dalam satu operasi baca yang konsisten.
- **Tambah pengeluaran.** Formulir mengisi tanggal hari ini menurut Asia/Makassar dan memberi pilihan untuk mengubahnya. Setelah proses lokal menyimpan pengeluaran, tampilan membuka ringkasan bulan transaksi dan menampilkan konfirmasi.
- **Ubah atau hapus pengeluaran.** Aplikasi mengambil transaksi berdasarkan ID. Ubah menyimpan kembali data pada ID yang sama. Hapus dijalankan setelah konfirmasi. Bila tanggal dipindahkan ke bulan lain, satu operasi tulis memperbarui tanggal. Ringkasan bulan asal dan tujuan dihitung dari data transaksi terkini saat masing-masing bulan dibuka. Setelah disimpan, aplikasi membuka bulan tujuan.
- **Atur batas bulanan.** Formulir terkait dengan bulan yang sedang dibuka. Penyimpanan membuat atau memperbarui satu baris batas untuk bulan itu. Ringkasan bulan yang sama dibuka kembali setelah penyimpanan.

## Perhitungan ringkasan

- Total bulanan adalah jumlah nominal transaksi pada bulan yang dipilih. Ringkasan yang kosong menampilkan Rp0, riwayat kosong, dan keterangan pengganti diagram.
- Diagram pai memakai jumlah per kategori dibagi total pengeluaran. Nominal rupiah ditampilkan bersama persentasenya. Pembulatan persen hanya berlaku untuk tampilan.
- Jika batas ada, aplikasi menghitung batas dikurangi total. Nilai positif berarti sisa anggaran. Nol menampilkan sisa Rp0 dengan status batas tercapai. Nilai negatif menampilkan besarnya pengeluaran yang melampaui batas.
- Jika batas belum diatur, ringkasan tetap menampilkan total dan tombol **Atur batas**.

## Verifikasi teknis

1. Jalankan aplikasi tanpa internet dan periksa bahwa alamat lokal langsung menampilkan ringkasan.
2. Simpan transaksi dan batas, hentikan aplikasi, lalu jalankan kembali. Ulangi setelah restart Windows dan setelah menghapus data situs di browser.
3. Pindahkan transaksi lintas bulan. Periksa riwayat, total, rincian, dan anggaran kedua bulan. Hapus transaksi dari bulan tujuan, lalu periksa kembali.
4. Uji bulan tanpa transaksi dan keempat keadaan anggaran, yaitu belum diatur, di bawah, tepat pada, dan melampaui batas.
5. Pastikan proses hanya mendengarkan pada `127.0.0.1` dan bahwa permintaan perubahan dari asal browser lain ditolak.
