# Keputusan arsitektur EduMuria

Ikuti [Aturan tetap](../../AGENTS.md#aturan-tetap) dan [status terkini](status.md) sebelum mulai. Baca [serah terima S00](bukti/S00.md) sebelum menjalankan perintah rilis. Keputusan berikut menggantikan arahan lama bila bertentangan.

## Keputusan pemilik

- Pindah ke Codex Cloud yang terhubung ke GitHub sebelum S01. Satu salinan cabang repo harus memuat semua kebutuhan dengan Node 24, npm, dan berkas pengunci tanpa ketergantungan pada komputer asal.
- Perlakukan repo sebagai privat dan jangan periksa ulang visibilitasnya.
- Gunakan React, TypeScript, dan Vite untuk antarmuka. Gunakan Firebase Auth untuk masuk dan FCM untuk notifikasi perangkat. Arahkan semua data sekolah melalui Hono di Cloudflare Workers dengan Firestore sebagai data utama dan R2 sebagai arsip serta aset.
- Pindahkan seluruh akses Firestore melalui Hono pada S00. Lindungi jalur Hono sebelum menutup akses langsung SDK klien. Uji otorisasi Hono karena Worker memakai akun layanan. Lihat [Firestore REST](https://firebase.google.com/docs/firestore/use-rest-api).
- Tahan kunci Gemini milik guru dalam memori tab selama sesi saja. Teruskan melalui Hono hanya saat diperlukan. Jangan simpan kunci ke profil, log, Git, penyimpanan peramban, atau laporan.
- Biarkan pengingat otomatis nonaktif sampai S35. Jadwalkan melalui [Workers Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/) pada S35 tanpa pengingat ganda.
- Terapkan alur tanpa staging. Integrator membuka PR dan menggabungkannya setelah seluruh uji wajib hijau. GitHub Actions merilis otomatis dari `main`, bukan dari PR.
- Pertahankan penghapusan Pages lama setelah Worker aktif. Gunakan versi Worker yang aman untuk pemulihan.

Selama [persiapan](README.md), PRE-01 dan PRE-02 masih membutuhkan sebagian sumber lokal. PRE-03 membuktikan kemandirian dari salinan GitHub bersih.

## Menyiapkan tugas cloud

Lihat [status](status.md) untuk cabang aktif dan revisi terbaru, serta [Aturan tetap](../../AGENTS.md#aturan-tetap) untuk aturan kerja. Jangan andalkan berkas lokal pengguna atau riwayat percakapan. Lihat [lingkungan Codex Cloud](https://learn.chatgpt.com/docs/environments/cloud-environments).

Jalankan `npm ci`, lalu `npm run verify` dari akar repo dengan konfigurasi rekaan dari `.env.example`. Jangan berikan akses produksi kepada subagen atau tes PR. Gunakan bukti tanpa identitas pada semua laporan. Untuk memuat satu kartu sesi setelah S00 selesai, jalankan `npm run plan -- S01`.

## Konfigurasi yang harus dicocokkan

| Lokasi | Nama | Peran dan tindakan |
|---|---|---|
| GitHub Actions | `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` | Sudah tercatat. Job deploy memverifikasi token dan akses baca Workers. Jangan masukkan token ke kode |
| GitHub Actions | `FIREBASE_SERVICE_ACCOUNT` | Sudah tercatat. Pasang pada Worker melalui mekanisme secret runtime terpisah. Jangan taruh di variabel Vite |
| GitHub Actions | `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_APP_ID`, `VITE_FIREBASE_MEASUREMENT_ID`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET` | Tujuh nama tercatat untuk build frontend. ID proyek juga dibutuhkan di Worker |
| GitHub Actions | `VITE_FIREBASE_DATABASE_ID` | Variabel bernilai `default`. Pertahankan ID basis data ini dan cocokkan dengan Worker. Jangan ganti menjadi `(default)` |
| Cloudflare Workers | `edumuria.spensada.web.id` | Domain produksi utama (`custom_domain = true` di `wrangler.toml`, `workers_dev = false`). Pastikan domain ini terdaftar di Firebase Auth Authorized Domains |
| Cloudflare Workers | `EDUMURIA_BUCKET` | Binding menuju bucket `edumuria-assets`. Frontend tidak membutuhkan kunci S3 |
| Cloudflare Workers | `NOTICE_LIMIT`, `RELEASE_SHA` | Pembatas permintaan push dan penanda revisi untuk pemeriksaan rilis |
| Notifikasi | `VITE_FIREBASE_VAPID_KEY` | Belum tercatat pada tingkat repo. Dibutuhkan untuk pendaftaran push web pada S35 |
| Penjadwal lama | `CRON_PUSH_SECRET`, `EDUMURIA_SITE_URL` | CI rilis menyinkronkan `CRON_PUSH_SECRET` pada Worker. Pengingat harian tetap nonaktif sampai S35. Jangan aktifkan `EDUMURIA_SITE_URL` untuk mengirim pengingat |

Keberadaan nama secret belum membuktikan izin atau nilainya. Alur rilis `main` menyinkronkan secret runtime Worker (`FIREBASE_SERVICE_ACCOUNT`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_DATABASE_ID`, dan `CRON_PUSH_SECRET`) serta memasang `RELEASE_SHA` lewat `--var`. Ikuti [panduan secret Workers](https://developers.cloudflare.com/workers/configuration/secrets/) dan lindungi nilai secret pada setiap langkah.
