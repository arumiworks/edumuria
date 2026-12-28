# Keputusan arsitektur EduMuria

**S00 boleh mulai di cabang. PRE-03 tetap Lanjut sampai isi dan pemulihan lengkap.** Baca [serah terima dan pekerjaan tersisa](bukti/S00.md) sebelum menjalankan perintah rilis. Keputusan wawancara berikut menggantikan arahan lama bila bertentangan.

## Keputusan pemilik

- Pindah ke Codex Cloud yang terhubung ke GitHub sebelum S01. Satu salinan cabang repo harus memuat semua kebutuhan. Gunakan Node 24, npm dan berkas pengunci. Tidak ada ketergantungan pada komputer asal.
- Repo diperlakukan sebagai privat. Pemilik meminta agar agen tidak memeriksa ulang visibilitasnya.
- React, TypeScript dan Vite untuk antarmuka. Firebase Auth untuk masuk dan FCM untuk notifikasi perangkat. Semua data sekolah harus melalui Hono di Cloudflare Workers. Firestore menyimpan data utama. R2 menyimpan arsip dan aset.
- Pengguna meminta perpindahan seluruh akses Firestore pada S00. Lindungi jalur Hono sebelum menutup akses langsung SDK klien. Worker menggunakan akun layanan sehingga otorisasi Hono wajib diuji. Lihat [Firestore REST](https://firebase.google.com/docs/firestore/use-rest-api).
- Guru menyediakan kunci Gemini masing-masing. Tahan dalam memori tab selama sesi. Teruskan melalui Hono hanya saat diperlukan. Jangan simpan ke profil, log, Git, penyimpanan peramban atau laporan.
- Pengingat otomatis tetap nonaktif sampai S35. Jadwalkan melalui [Workers Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/) pada S35. Jangan membuat pengingat ganda.
- Tanpa staging. Integrator membuat PR dan menggabungkannya setelah semua tes wajib hijau pada revisi terakhir. GitHub Actions merilis otomatis dari main. Periksa hasil, termasuk alamat produksi. Jangan menjalankan rilis dari PR.
- Keputusan terakhir pemilik adalah **hapus Pages lama** setelah Worker lulus verifikasi. Batalkan rencana mempertahankan Pages sebagai cadangan. Jangan hapus R2, Firestore, Firebase Auth atau data sekolah. Gunakan versi Worker yang aman untuk pemulihan.

Selama [persiapan](README.md), PRE-01 dan PRE-02 masih membutuhkan sebagian sumber lokal. PRE-03 harus membuktikan kemandirian dari salinan GitHub bersih. Merge PR 4 merilis Worker `7049645` sebelum S00 lulus. S00 boleh mulai di cabang. Jangan nyatakan S00 lulus sebelum PRE-03 lulus.

## Menyiapkan tugas cloud

Pilih repo dan `main` terbaru. Jika PR S00 masih terbuka, lanjutkan dari cabang PR itu. PR [11](https://github.com/arumiworks/edumuria/pull/11) masuk `main` pada revisi `2ee2a760e6bdb595834d2ea66747fefe2f651af3`. Cabang S00 saat ini adalah `cursor/s00-uji-login-baca-0d71`. PR 4 masuk `main` pada revisi `7049645`. PR 9 masuk `main` pada revisi `72ac6da`. PR 10 masuk `main` pada revisi `3207770`. Jangan mengandalkan berkas pengguna atau riwayat percakapan. Lihat [lingkungan Codex Cloud](https://learn.chatgpt.com/docs/environments/cloud-environments). PRE-03 masih Lanjut. S00 boleh mulai di cabang. Setelah pekerjaan PR selesai dan CI hijau, gabungkan PR ke `main`. Jangan gabungkan jika CI belum hijau. Jangan nyatakan S00 lulus hanya karena merge.

Jalankan `npm ci`, lalu `npm run verify` dari akar repo dengan konfigurasi rekaan. Periksa berkas `.env.example`. Jangan berikan akses produksi ke subagen atau tes PR. Semua laporan memakai bukti tanpa identitas. Untuk memuat satu kartu saja, gunakan `npm run plan -- S01` setelah S00 selesai.

## Konfigurasi yang harus dicocokkan

| Lokasi | Nama | Peran dan tindakan |
|---|---|---|
| GitHub Actions | `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` | Sudah tercatat. Job deploy meninjau izin menurut nama. Daftar metadata token dapat ditolak. Jangan memasukkan token ke kode |
| GitHub Actions | `FIREBASE_SERVICE_ACCOUNT` | Sudah tercatat. Pasang pada Worker melalui mekanisme rahasia runtime terpisah. Jangan taruh di variabel Vite |
| GitHub Actions | `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_APP_ID`, `VITE_FIREBASE_MEASUREMENT_ID`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET` | Tujuh nama sudah tercatat untuk pembangunan frontend. ID proyek juga diperlukan di Worker |
| GitHub Actions | `VITE_FIREBASE_DATABASE_ID` | Variabel bernilai `default`. Pertahankan ID basis data bernama ini dan cocokkan dengan Worker. Jangan mengganti otomatis menjadi `(default)` |
| Cloudflare Workers | `EDUMURIA_BUCKET` | Binding menuju bucket yang ada, `edumuria-assets`. Tidak perlu kunci S3 pada frontend |
| Cloudflare Workers | `NOTICE_LIMIT`, `RELEASE_SHA` | Pembatas permintaan push dan penanda revisi untuk pemeriksaan rilis |
| Notifikasi | `VITE_FIREBASE_VAPID_KEY` | Belum tercatat pada tingkat repo. Diperlukan untuk pendaftaran push web. Verifikasi pada S35 |
| Pages dan penjadwal lama | `CLOUDFLARE_PAGES_PROJECT`, `CRON_PUSH_SECRET`, `EDUMURIA_SITE_URL` | Jangan jadikan syarat Worker. `CLOUDFLARE_PAGES_PROJECT` masih cadangan nama Worker. CI rilis memasang `CRON_PUSH_SECRET` pada Worker. Pengingat harian tetap nonaktif sampai S35. Jangan mengaktifkan `EDUMURIA_SITE_URL` untuk mengirim pengingat |

Keberadaan nama belum membuktikan izin atau nilai. Setelah merge PR 4, alur rilis `main` memasang secret runtime Worker `FIREBASE_SERVICE_ACCOUNT`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_DATABASE_ID`, dan `CRON_PUSH_SECRET`. CI juga memasang `RELEASE_SHA` lewat `--var`. Health produksi mengembalikan revisi `7049645`. Ikuti [panduan secret Workers](https://developers.cloudflare.com/workers/configuration/secrets/). Lindungi nilai pada setiap langkah. Jangan memuat kunci dari folder di luar repo. Jangan menampilkan nilai secret.
