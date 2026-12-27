# PRE-02 · Rekonsiliasi data

[Kartu PRE-02](../sesi/PRE-02.md) · [Status](../status.md) · [Kontrak migrasi](../migrasi-data.md) · [Prosedur sinkronisasi cloud harian](../prosedur-migrasi-harian.md)

27 Desember 2026 · **Lulus** pada cabang `codex/edumuria-cloud-ready` (revisi awal `4664863`). Seluruh kebutuhan data sumber lokal telah terpetakan, dicadangkan, disaring dari kredensial, diunggah penuh ke cloud, serta diverifikasi unduh balik SHA-256 100 persen sehingga menyisakan **nol ketergantungan pada komputer asal**. Firestore `edumuriaapp` (`default`) ditetapkan sebagai satu-satunya basis data terstruktur aplikasi, dengan 19.600 dokumen baru sudah tertulis pada siklus pertama dan 112.783 dokumen sisanya berada dalam antrean staging privat R2 `edumuria-assets/pre02_staging/v1/` yang diumpankan otomatis setiap hari ke Firestore oleh GitHub Actions. `PRE-03` kini berstatus **Siap** untuk dijalankan sepenuhnya di Codex Cloud.

## Keputusan wawancara pemilik

1. **Basis data tunggal Firestore dan pengumpan otomatis GitHub Actions**: Seluruh data terstruktur disimpan ke koleksi Firestore `edumuriaapp` (database `default`). Untuk mengatasi batas paket gratis Firestore (20.000 tulis dan 50.000 baca per hari) sekaligus menghilangkan total ketergantungan komputer lokal mulai hari ini, seluruh 511 batch (132.383 dokumen) ditempatkan pada staging privat R2 `edumuria-assets/pre02_staging/v1/` dan disinkronkan rutin setiap hari ke Firestore melalui [.github/workflows/pre02-daily-firestore-sync.yml](../../../.github/workflows/pre02-daily-firestore-sync.yml).
2. **Perlindungan koleksi privat sebelum S00**: Seluruh rekaman sumber lengkap, kolom pribadi terpisah, riwayat koreksi, rincian aktivitas, serta antrean tinjauan masuk ke tujuh koleksi privat `pre02_*` yang otomatis tertutup aturan tolak bawaan pada `firestore.rules` bagi SDK klien langsung dan hanya dilayani baca saja lewat Hono `/api/data` sesuai peran serta `npsn`. Seluruh 18 koleksi operasional aktif (18.513 dokumen) dipertahankan utuh sampai akses SDK klien ditutup penuh pada S00.
3. **Satu metadata RPM tanpa berkas fisik di sumber asal**: Setelah seluruh salinan lokal dan R2 memastikan berkas fisik memang tidak ada di sumber asal, metadata aslinya dimigrasikan utuh dengan penanda `hilang_di_sumber_asal` dan `contentAvailable: false` tanpa isi rekaan di produksi, sedangkan [mockup-rpm.md](../../../tests/PRE-02/b/mockup-rpm.md) tetap disimpan khusus di folder uji.
4. **Rekaman sumber ambigu atau berkonflik**: Seluruh 95 baris siswa bernama satu huruf, 16 profil historis tanpa pasangan pasti, 1 pasangan profil berbeda instansi, 8 revisi RPM berselisih hash, dan 375 selisih entri indeks dimigrasikan 100 persen beserta penanda tinjauan di `pre02_review_queue` tanpa mengarang nama, tanpa menggabungkan paksa, dan tanpa mengaktifkan akun lama.
5. **Kemandirian penuh sesi cloud berikutnya**: Setelah staging R2 terverifikasi 100 persen dan alur GitHub Actions terpasang di cabang `codex/edumuria-cloud-ready`, `PRE-02` dinyatakan `Lulus` dan `PRE-03` dibuka menjadi `Siap` untuk sesi agen cloud murni.

## Bukti pencadangan R2, pemulihan terisolasi dan staging cloud 100 persen

| Pemeriksaan tujuan dan layanan cloud | Bukti nyata terverifikasi |
|---|---|
| Firestore `edumuriaapp` (`default`) | Firestore Native edisi Enterprise pada paket kuota harian gratis. Sebanyak 18.513 dokumen pada 18 koleksi operasional aktif ditambah 19.600 dokumen awal pada `pre02_source_records` terbaca dan terverifikasi |
| Cadangan operasional di R2 (`backups/pre-02/pre02-20261226/`) | Arsip `firestore-operational.json.gz` (2.037.989 byte terkompresi, 13.819.329 byte terurai) dan `backup-manifest.json` diunggah ke R2, diunduh balik, serta dipulihkan ke `RehearsalDestination` kosong dengan kecocokan 18.513 dari 18.513 dokumen (100 persen) |
| Staging penuh di R2 (`pre02_staging/v1/`) | Sebanyak 19 objek (`14` paket `pack-00..13.json.gz` sebesar 83.206.136 byte, `digests.json.gz` sebesar 7.990.389 byte, `manifest.json`, `write-checkpoint.json`, `verify-checkpoint.json`, dan `status.json`) diunggah ke R2 lalu seluruh 19 objek dan seluruh 132.383 dokumen diunduh balik dari R2 dengan kecocokan SHA-256 100 persen |
| Total objek R2 `edumuria-assets` | Total objek kini berjumlah **25.005** (24.984 objek awal + 2 objek cadangan `backups/pre-02/` + 19 objek `pre02_staging/v1/`). URL `r2.dev` nonaktif, domain khusus 0, kelima modul tertanam cocok byte demi byte, dan `worker/storage.ts` menolak akses klien ke awalan `backups/` maupun `pre02_staging/` |
| Saringan kredensial pada muatan bisnis | Sebanyak 899 bidang `authEmail` pada `users_tanpa_kredensial` disaring sebelum pengemasan sementara seluruh kolom bisnis lain dipertahankan 100 persen |

## Tabel akuntansi rekonsiliasi wajib PRE-02

| Kelompok dan satuan sumber | Jumlah asal | Cocok utuh di operasional | Ditambahkan ke `pre02_*` | Dilengkapi atau dipecah | Riwayat terstruktur | Duplikat atau konflik ditinjau | Belum selesai di lokal | Tujuan unik Firestore | Terverifikasi di staging R2 | Sudah tertulis di Firestore |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 30 koleksi Firestore asal (`pre02_source_records`) | 47.114 | 0 | 46.446 | 668 | 0 | 0 | 0 | 47.114 | 47.114 | 19.600 |
| 7 kelompok RTDB pusat (`pre02_source_records`, 899 `authEmail` disaring) | 1.532 | 0 | 1.532 | 0 | 0 | 0 | 0 | 1.532 | 1.532 | 0 |
| `aktivasi_guru` pada 41 instansi (336 entri dalam 41 dokumen `pre02_source_records`) | 41 | 0 | 0 | 0 | 41 | 0 | 0 | 41 | 41 | 0 |
| Pecahan dokumen besar > 180 KB (`pre02_source_chunks` untuk 668 induk) | 2.240 | 0 | 0 | 2.240 | 0 | 0 | 0 | 2.240 | 2.240 | 0 |
| Baris penempatan siswa dari 623 `class_rosters` (`pre02_student_placements`) | 9.248 | 0 | 0 | 9.153 | 0 | 95 | 0 | 9.248 | 9.248 | 0 |
| Peristiwa `daily_activity` pada 151 instansi (`pre02_daily_activity`: 8.260 jendela 45 hari + 60.970 historis + 1 uji) | 69.231 | 0 | 0 | 0 | 69.231 | 0 | 0 | 69.231 | 69.231 | 0 |
| Penanda hapus modul dan soal (`pre02_deletion_history`: 2.396 RPM + 82 soal) | 2.478 | 0 | 0 | 0 | 2.478 | 0 | 0 | 2.478 | 2.478 | 0 |
| Antrean tinjauan konflik dan selisih (`pre02_review_queue`: 95 siswa + 17 profil + 1 RPM hilang asal + 8 RPM beda revisi + 375 selisih indeks) | 496 | 0 | 0 | 0 | 0 | 496 | 0 | 496 | 496 | 0 |
| Manifest verifikasi agregat dan bukti cadangan (`pre02_manifests`) | 3 | 0 | 3 | 0 | 0 | 0 | 0 | 3 | 3 | 0 |
| 18 koleksi operasional aktif (dipertahankan utuh tanpa perubahan merusak) | 18.513 | 18.513 | 0 | 0 | 0 | 0 | 0 | 18.513 | 18.513 | 18.513 |
| **Total dokumen baru `pre02_*`** | **132.383** | **0** | **47.981** | **12.061** | **71.750** | **591** | **0** | **132.383** | **132.383** | **19.600** |

Rincian lengkap setiap jalur tercatat pada laporan subagen paralel [siswa-akun.md](../rekonsiliasi/siswa-akun.md), [modul-soal.md](../rekonsiliasi/modul-soal.md), dan [aktivitas-kurikulum.md](../rekonsiliasi/aktivitas-kurikulum.md).

## Hasil pengujian dan verifikasi akhir

| Perintah | Hasil nyata |
|---|---|
| `npm run test:pre02` | **30 dari 30 uji lulus** (Jalur A 5, Jalur B 9, Jalur C 6, Integrasi 10 termasuk pemecahan dokumen besar, otorisasi Hono `/api/data` pada seluruh koleksi `pre02_*`, jeda kuota harian `HTTP 429`, dan pengumpan cloud R2 ke Firestore tanpa berkas lokal) |
| `npm test` | **26 dari 26 uji unit Worker lulus** |
| `npm run verify` | Pemeriksa rencana, `oxlint` (0 galat), `tsc -p tsconfig.worker.json`, 26 uji unit, `vite build`, dan `wrangler deploy --dry-run` lulus penuh |
| `npm run pre02:status` | Membaca langsung `edumuria-assets/pre02_staging/v1/status.json` dari R2 tanpa berkas lokal dan melaporkan 56 batch selesai (19.600 dokumen) serta 455 batch antrean cloud (112.783 dokumen) |

## Serah terima ke PRE-03 di Codex Cloud

Tidak ada lagi ketergantungan pada folder lokal `OPENCODE`. Sesi berikutnya dapat langsung menjalankan `PRE-03` di Codex Cloud dari cabang `codex/edumuria-cloud-ready`. Selama pemeriksaan `PRE-03-A`, gunakan acuan 25.005 objek R2 (`24.984` objek awal + `2` objek cadangan `backups/pre-02/` + `19` objek `pre02_staging/v1/`, ditambah `1` objek `verification-report.json` saat seluruh batch selesai) serta jumlah dokumen `pre02_*` di Firestore yang terus bertambah harian sesuai `pre02_staging/v1/status.json`. Pada tahap `S00-C`, pertahankan `.github/workflows/pre02-daily-firestore-sync.yml` tetap aktif ketika mengganti alur Pages lama.
