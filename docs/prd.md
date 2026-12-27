# PRD Pengelolaan Keuangan Pribadi

## Tujuan

Membantu pengguna mencatat pengeluaran sehari-hari, memahami ke mana uangnya keluar, dan mengetahui sisa batas pengeluaran bulan berjalan.

Versi pertama digunakan sendiri oleh pemilik proyek melalui browser di laptop yang menjalankan aplikasi. Pengguna langsung membuka ringkasan bulanan tanpa login. Aplikasi dapat digunakan tanpa koneksi internet setelah disiapkan. Data disimpan di laptop dan tetap tersedia setelah browser atau aplikasi ditutup.

## Alur penggunaan

1. Pengguna membuka aplikasi lokal dari browser laptop dan langsung melihat ringkasan bulan berjalan.
2. Setelah membayar, pengguna mencatat nominal, kategori, dan cara bayar. Aplikasi mengisi tanggal hari ini dan pengguna dapat mengoreksinya.
3. Pengguna membuka ringkasan bulan yang dipilih untuk melihat total, rincian, dan riwayat. Pengguna dapat mengubah atau menghapus transaksi dari riwayat.
4. Pengguna menetapkan batas pengeluaran untuk bulan yang dipilih. Ringkasan menampilkan sisa anggaran atau jumlah yang melampaui batas.

## Kebutuhan rilis pertama

| Kebutuhan | Kriteria penerimaan |
| --- | --- |
| Akses lokal | Aplikasi hanya dapat diakses dari laptop yang menjalankannya. Saat alamat lokal dibuka di browser, ringkasan bulan berjalan langsung tampil tanpa login. |
| Pencatatan pengeluaran | Pengguna dapat menyimpan nominal dalam rupiah, kategori, cara bayar, dan tanggal. Cara bayar yang tersedia adalah tunai, rekening, dan e-wallet. Tanggal terisi hari ini dan dapat diubah. |
| Koreksi pengeluaran | Pengguna dapat mengubah atau menghapus transaksi. Ringkasan dan status anggaran mencerminkan perubahan. Jika tanggal transaksi pindah bulan, ringkasan dan status anggaran kedua bulan ikut diperbarui. |
| Ringkasan dan riwayat bulanan | Pengguna dapat memilih bulan dan melihat total pengeluaran, rincian per kategori, rincian per cara bayar, serta riwayat transaksi. Bulan tanpa transaksi menampilkan total Rp0 dan riwayat kosong. |
| Batas pengeluaran bulanan | Pengguna dapat menetapkan dan mengubah satu batas untuk tiap bulan. Jika total di bawah batas, tampil sisa anggaran. Jika total sama dengan batas, tampil sisa Rp0. Jika total melampaui batas, tampil jumlah yang terlampaui. Jika batas belum diatur, total pengeluaran tetap terlihat. |
| Penyimpanan lokal | Pengeluaran dan batas anggaran yang sudah disimpan dapat dibuka kembali setelah browser ditutup, aplikasi dijalankan ulang, atau laptop direstart. Menghapus data situs di browser tidak menghapus pengeluaran dan anggaran yang tersimpan di laptop. |

## Cakupan dan asumsi

- Semua pengeluaran dicatat secara manual. Impor transaksi dan integrasi bank atau e-wallet berada di luar cakupan versi pertama.
- Akses dari HP, sinkronisasi antarperangkat, hosting publik, serta pembuatan dan pengelolaan akun berada di luar cakupan versi pertama.
- Usulan dari brainstorming adalah antarmuka berbahasa Indonesia, nominal dalam rupiah, dan zona waktu Asia/Makassar untuk menentukan tanggal hari ini.
- [Wireframe laptop di Figma](https://www.figma.com/design/ZJovrgtNgvYBsoJCtTVnlh?node-id=2-321) menjadi acuan untuk layar ringkasan dan alur tambah pengeluaran.
- Lokasi penyimpanan data akan ditentukan pada tahap System Design.

## Verifikasi rilis

Dengan koneksi internet terputus, buka alamat lokal dan pastikan ringkasan bulan berjalan langsung tampil. Masukkan satu pengeluaran dan tetapkan batas bulanan dari browser laptop. Tutup browser dan hentikan aplikasi, lalu jalankan kembali dan periksa transaksi, batas, dan hasil perhitungannya. Ulangi pemeriksaan setelah laptop direstart dan setelah data situs di browser dihapus. Uji perhitungan anggaran untuk kondisi di bawah batas, tepat di batas, melampaui batas, dan sebelum batas ditetapkan. Saat aplikasi berjalan, pastikan layanan hanya menerima koneksi dari laptop itu sendiri.
