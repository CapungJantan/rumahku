# Optimasi Rumahku
- [x] Kartu dompet geser ke samping di Beranda/Keuangan dan hapus dengan konfirmasi; 9 tes lulus, akun uji memverifikasi batal/tutup konfirmasi, hapus dompet berisi pemasukan/transfer, saldo dan daftar setelah muat ulang, serta layar 320/390/625/1280 piksel tanpa overflow; belum dipublikasikan.
- [x] Hapus jarak bawah ganda di semua halaman menu; akun uji pada layar 390, 625, dan 1280 piksel menunjukkan jarak akhir 8–8,5 piksel pada halaman panjang, tanpa guliran pada halaman yang muat di layar dan tanpa konten tertutup menu.
- [x] Satukan logo dalam kotak sambutan Beranda dengan lingkaran pemisah, tempatkan profil di kanan atas, dan pindahkan notifikasi ke profil; diuji dengan akun uji pada layar 390, 625, dan 1280 piksel.
- [x] Hentikan polling data berat dan batasi cache tidak aktif.
- [x] Pisahkan data halaman keluarga/kalender/goals dari ledger keuangan.
- [x] Ringkas keuangan dari ledger lengkap, muat riwayat bertahap sesuai filter.
- [x] Hentikan timer kalender saat tersembunyi dan perbaiki galat preview yang ada.
- [x] Uji perhitungan serta sesi masuk, navigasi, dan transaksi pada layar ponsel/desktop.

## Verifikasi akhir — 7 Desember 2026
- Seluruh 21 tes lulus: kalkulasi saldo, ringkasan ledger lengkap, umur cache, invalidasi setelah penyimpanan, dan timer tab terlihat.
- Akun uji terpisah: buat keluarga secara eksplisit, tambah dompet, simpan 21 transaksi, buka halaman riwayat kedua, cari catatan/nama dompet, dan filter tanggal historis.
- Transfer Rp50.000 dengan biaya Rp1.000 dan tanggal 6 Desember tersimpan serta terbaca kembali; saldo sumber Rp159.000, tujuan Rp50.000, total Rp209.000 dari pemasukan Rp210.000.
- Keuangan tidak mengirim ulang permintaan data selama 65 detik tanpa interaksi.
- Beranda, Keuangan, Kalender, Keluarga, dan Goals diverifikasi pada 390 × 844 serta 1280 × 1800; URL dan judul sesuai, tanpa galat runtime atau overflow horizontal.
- Belum dipublikasikan ulang; pengujian ini bukan pengukuran penggunaan berjam-jam atau pada perangkat fisik.

## Filter dan ekspor riwayat
- [ ] Ganti tanggal tunggal dengan periode, tipe, dan kategori.
- [ ] Ekspor seluruh hasil filter sebagai PDF dan Excel tanpa memuat pustaka saat membuka halaman.
- [ ] Uji rentang tanggal, kelengkapan ekspor, dan unduhan melalui akun uji.

## Pemulihan laman Keuangan
- [x] Selaraskan data dompet, tanggal, grafik, dan formulir agar Keuangan bisa dibuka; 18 tes lulus, akun uji memverifikasi simpan transaksi Rp12.000, muat ulang, pembukaan Transfer, dan filter tanggal tanpa galat. Belum dipublikasikan.
