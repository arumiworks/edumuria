# Prosedur sinkronisasi harian cloud R2 ke Firestore (tanpa komputer lokal)

[Status pelaksanaan](status.md) · [Bukti PRE-02](bukti/PRE-02.md) · [Kartu PRE-02](sesi/PRE-02.md) · [Kontrak migrasi](migrasi-data.md)

Seluruh data aplikasi tetap menggunakan Firestore `edumuriaapp` (database `default`) sebagai satu-satunya basis data terstruktur operasional dan riwayat. Karena paket gratis Firestore membatasi 20.000 unit penulisan dokumen dan 50.000 unit pembacaan dokumen per hari (reset pukul `00.00 America/Los_Angeles` atau `15.00 WIB` / `08.00 UTC`), seluruh 132.383 dokumen sasaran dalam 511 batch telah dikemas, disaring dari kredensial, diunggah, dan diverifikasi unduh balik SHA-256 100 persen di dalam penyimpanan staging privat Cloudflare R2 `edumuria-assets/pre02_staging/v1/`.

Mulai titik ini, komputer asal tidak diperlukan lagi sama sekali. Pengiriman batch harian dari R2 ke Firestore serta verifikasi baca balik SHA-256 dijalankan murni antarlayanan cloud oleh GitHub Actions melalui [.github/workflows/pre02-daily-firestore-sync.yml](../../.github/workflows/pre02-daily-firestore-sync.yml) dan pekerja [cloud-r2-to-firestore.mjs](../../scripts/rekonsiliasi/cloud-r2-to-firestore.mjs).

## Isi staging privat di Cloudflare R2

Seluruh 19 objek staging berada pada awalan privat `edumuria-assets/pre02_staging/v1/` yang tertutup dari publik (`r2.dev` nonaktif, domain khusus 0) dan ditolak oleh `worker/storage.ts` terhadap seluruh permintaan klien:

| Objek R2 di `pre02_staging/v1/` | Jumlah objek | Ukuran terkompresi | Fungsi dalam alur cloud |
|---|---:|---:|---|
| `packs/pack-00.json.gz` sampai `pack-13.json.gz` | 14 | 83.206.136 byte | Memuat seluruh 511 batch (132.383 dokumen yang sudah disanitasi beserta sidik kanonik SHA-256 tiap dokumen) |
| `digests.json.gz` | 1 | 7.990.389 byte | Indeks ringkas 132.383 pasangan `[koleksi, id, sha256]` untuk verifikasi baca balik Firestore di cloud |
| `manifest.json` | 1 | ~140 KB | Peta katalog batch ke paket, ringkasan akuntansi tanpa data pribadi, dan rujukan cadangan `pre02-20261226` |
| `write-checkpoint.json` | 1 | ~4 KB | Daftar hash batch yang sudah tertulis utuh di Firestore (awal: 56 batch atau 19.600 dokumen) |
| `verify-checkpoint.json` | 1 | ~2 KB | Kursor halaman dan daftar dokumen yang sudah lolos verifikasi baca balik Firestore |
| `status.json` | 1 | ~2 KB | Ringkasan kemajuan harian terbaru dan penanda `fullyCompleted` |

## Peta sisa penulisan dari R2 ke Firestore

| Koleksi tujuan Firestore | Total sasaran | Sudah di Firestore | Sisa di antrean R2 | Total batch | Batch selesai | Batch tersisa |
|---|---:|---:|---:|---:|---:|---:|
| `pre02_source_records` | 48.687 | 19.600 | 29.087 | 174 | 56 | 118 |
| `pre02_source_chunks` | 2.240 | 0 | 2.240 | 101 | 0 | 101 |
| `pre02_student_placements` | 9.248 | 0 | 9.248 | 27 | 0 | 27 |
| `pre02_daily_activity` | 69.231 | 0 | 69.231 | 198 | 0 | 198 |
| `pre02_deletion_history` | 2.478 | 0 | 2.478 | 8 | 0 | 8 |
| `pre02_review_queue` | 496 | 0 | 496 | 2 | 0 | 2 |
| `pre02_manifests` | 3 | 0 | 3 | 1 | 0 | 1 |
| **Total keseluruhan** | **132.383** | **19.600** | **112.783** | **511** | **56** | **455** |

## Cara kerja otomatis di GitHub Actions

Alur [.github/workflows/pre02-daily-firestore-sync.yml](../../.github/workflows/pre02-daily-firestore-sync.yml) menggunakan rahasia repo yang sudah terdaftar di GitHub (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `FIREBASE_SERVICE_ACCOUNT`, dan variabel `VITE_FIREBASE_DATABASE_ID` bernilai `default`):

1. **Jadwal harian otomatis (`cron: '15 8 * * *'`)**: Berjalan otomatis setiap hari pukul `08.15 UTC` (`15.15 WIB`, lima belas menit sesudah kuota harian gratis Firestore diatur ulang) begitu cabang `codex/edumuria-cloud-ready` digabung ke `main` pada tahap `S00`.
2. **Pemicu manual di cloud (`workflow_dispatch`)**: Sebelum `S00` digabung ke `main`, Anda atau agen cloud dapat menjalankannya kapan saja dari halaman GitHub tab `Actions`, pilih `Sinkronisasi Harian PRE-02 R2 ke Firestore`, klik `Run workflow`, lalu pilih cabang `codex/edumuria-cloud-ready` tanpa memerlukan komputer lokal.
3. **Anggaran aman dan penyimpanan checkpoint ke R2**: Setiap eksekusi mengunduh hanya satu atau dua berkas `pack-XX.json.gz` yang dibutuhkan hari itu, menulis hingga 19.250 dokumen (menyisakan ruang kuota tulis harian bagi pengguna sekolah aktif), menyimpan pembaruan `write-checkpoint.json` langsung ke R2 setiap selesai satu batch, dan menangkap `HTTP 429` secara aman bila kuota harian tercapai lebih awal.
4. **Verifikasi baca balik bertahap sampai 100 persen**: Pada eksekusi yang sama, pekerja memakai anggaran baca terpisah (38.000 bacaan dari kuota 50.000 per hari) untuk memverifikasi sidik SHA-256 setiap koleksi yang tulisannya sudah 100 persen selesai, menyatukan ulang seluruh pecahan `pre02_source_chunks`, serta memeriksa keutuhan 18 koleksi operasional (18.513 dokumen).
5. **Berhenti otomatis sesudah tuntas**: Begitu seluruh 132.383 dokumen tertulis dan terverifikasi 100 persen, pekerja menerbitkan `pre02_staging/v1/verification-report.json` dengan status `COMPLETE_ALL_FIRESTORE_VERIFIED` dan mengubah `fullyCompleted` pada `status.json` menjadi `true`. Sejak titik tersebut, jadwal harian berikutnya langsung keluar dalam hitungan detik tanpa memakan kuota Firestore.

## Memantau kemajuan dari sesi cloud mana pun

Dari lingkungan cloud yang memiliki akses baca R2 (atau lewat log ringkasan di tab GitHub Actions), jalankan perintah berikut tanpa memerlukan berkas lokal apa pun:

```sh
npm run pre02:status
```

Keluaran perintah tersebut hanya menampilkan angka agregat dari `edumuria-assets/pre02_staging/v1/status.json` tanpa pernah mencetak data pribadi maupun nilai rahasia.
