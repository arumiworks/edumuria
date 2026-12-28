# EduMuria — Portal Pendidikan Terpadu

Ruang kerja pendidikan terpadu untuk guru, kepala sekolah, pengawas, dan Super Admin di berbagai satuan pendidikan lintas kabupaten/kota.

[Mulai persiapan lokal dan cloud](docs/rencana-agen/README.md) · [Temuan audit](docs/rencana-agen/temuan.md) · [S00 menunggu PRE-03](docs/rencana-agen/bukti/S00.md)

[Rencana kerja agen](docs/rencana-agen/README.md) · [Status sesi](docs/rencana-agen/status.md) · [Peta kesenjangan fitur](docs/rencana-agen/indeks.md)

## Fitur Utama

- **Isolasi Multi-Sekolah Lintas Wilayah**: Mendukung seluruh satuan pendidikan (terdaftar maupun input manual berdasarkan NPSN/ID sekolah); Pengawas memantau sekolah binaan; Super Admin memantau semua sekolah.
- **Absensi Kios Pintu Kelas (QR & Pengenalan Wajah Asli)**: Mode kios di HP/tablet guru dengan pindai QR kartu pelajar dan pengenalan wajah langsung di perangkat.
- **Generator Kartu Siswa QR (CR80)**: Kartu ukuran KTP depan-belakang lengkap foto siswa, logo sekolah, QR absensi, dan cetak PDF A4 (8 kartu/halaman).
- **Scanner Lembar Jawab (LJK)**: Cetak LJK resmi EduMuria (QR + penanda sudut) maupun kalibrasi LJK pabrikan, koreksi visual, dan simpan nilai langsung ke Penilaian.
- **17 Buku Administrasi Kelas, Kurikulum CP/TP/ATP (581 Topik), Kalender Pendidikan, Generator RPM (Gemini Free Tier BYOK), Bank Soal, & Penilaian e-Rapor**.
- **Notifikasi HP**: Pengumuman langsung Super Admin, pemberitahuan pendaftar baru, dan status ACC akun melalui Worker. Pengingat harian tetap nonaktif sampai S35.
- **Peta Fitur & Catatan Perubahan**: Pemantauan fitur aktif dan riwayat pembaruan langsung dari panel Super Admin.

## Deploy

Aplikasi di-deploy sebagai Cloudflare Worker dengan aset statis Vite. Workflow GitHub Actions memakai `wrangler deploy` hanya untuk produksi di `main`, lalu Worker tersedia di `https://<nama-worker>.<subdomain-akun>.workers.dev`. Pull request hanya menjalankan lint dan build, tanpa Worker preview.

Worker yang sama menjalankan rute `/api/health`, `/api/data`, `/api/storage/*`, `/api/push`, dan `/api/ai/gemini`. Health produksi pada revisi `7049645` mengembalikan `revision` yang sama. Alur `.github/workflows/daily-reminder.yml` tidak punya jadwal dan tidak mengirim pesan sampai S35. Jangan mengandalkan variabel `EDUMURIA_SITE_URL` untuk pengingat harian.
