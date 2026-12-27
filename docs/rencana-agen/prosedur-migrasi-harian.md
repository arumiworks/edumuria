# Prosedur migrasi harian PRE-02 sesuai kuota gratis Firestore

[Status pelaksanaan](status.md) · [Bukti PRE-02](bukti/PRE-02.md) · [Kartu PRE-02](sesi/PRE-02.md) · [Kontrak migrasi](migrasi-data.md)

Proyek Firebase `edumuriaapp` memakai paket gratis dengan batas 20.000 unit penulisan dokumen dan 50.000 unit pembacaan dokumen per hari. Kuota harian tersebut diatur ulang setiap hari pada pukul `00.00 America/Los_Angeles`, yaitu pukul `15.00 WIB` saat waktu standar Pasifik (`08.00 UTC`) atau pukul `14.00 WIB` saat waktu musim panas Pasifik (`07.00 UTC`).

Mesin migrasi pada [cloud-migrator.mjs](../../scripts/rekonsiliasi/cloud-migrator.mjs) membagi seluruh 132.383 dokumen sasaran ke dalam 511 batch deterministik dan menyimpan kemajuan secara permanen di `work/private/pre02-run/` yang diabaikan oleh Git. Anggaran harian bawaan dibatasi pada 19.250 penulisan dan 38.000 pembacaan per hari agar aplikasi produksi `edumuria.pages.dev` tetap memiliki cadangan kuota harian bagi pengguna sekolah yang aktif.

## Peta migrasi saat ini dan sisa pekerjaan

Pengukuran terverifikasi pada 27 Desember 2026 sesudah siklus hari pertama mencatat 56 batch selesai penuh (19.600 dokumen atau 14,81 persen) dan menyisakan 455 batch (112.783 dokumen atau 85,19 persen). Seluruh 18 koleksi operasional aktif sejumlah 18.513 dokumen sudah dicadangkan ke R2 privat `edumuria-assets` pada snapshot `pre02-20261226` dan lulus uji pemulihan terisolasi 100 persen.

| Koleksi tujuan privat | Total sasaran | Sudah tertulis | Sisa tulis | Total batch | Batch selesai | Batch tersisa | Status baca balik |
|---|---:|---:|---:|---:|---:|---:|---|
| `pre02_source_records` | 48.687 | 19.600 | 29.087 | 174 | 56 | 118 | Menunggu koleksi tuntas ditulis |
| `pre02_source_chunks` | 2.240 | 0 | 2.240 | 101 | 0 | 101 | Menunggu koleksi tuntas ditulis |
| `pre02_student_placements` | 9.248 | 0 | 9.248 | 27 | 0 | 27 | Menunggu koleksi tuntas ditulis |
| `pre02_daily_activity` | 69.231 | 0 | 69.231 | 198 | 0 | 198 | Menunggu koleksi tuntas ditulis |
| `pre02_deletion_history` | 2.478 | 0 | 2.478 | 8 | 0 | 8 | Menunggu koleksi tuntas ditulis |
| `pre02_review_queue` | 496 | 0 | 496 | 2 | 0 | 2 | Menunggu koleksi tuntas ditulis |
| `pre02_manifests` | 3 | 0 | 3 | 1 | 0 | 1 | Menunggu koleksi tuntas ditulis |
| **Total keseluruhan** | **132.383** | **19.600** | **112.783** | **511** | **56** | **455** | **0 / 132.383 (bertahap)** |

## Proyeksi jadwal penyelesaian per siklus harian

Tabel berikut memetakan enam siklus penulisan harian berikutnya pada anggaran aman 19.250 penulisan dokumen per hari ditambah satu siklus akhir khusus penyelesaian verifikasi baca balik 100 persen dalam anggaran 38.000 pembacaan dokumen per hari.

| Siklus harian | Waktu jalankan | Target tulis hari itu | Rincian koleksi yang ditulis | Kegiatan verifikasi baca balik otomatis |
|---|---|---:|---|---|
| Hari 0 (selesai) | 27 Des 2026 | 19.600 | `pre02_source_records` (19.600, 56 batch) | Sinkronisasi SHA-256 atas 56 batch selesai |
| Siklus H+1 | Setelah reset `15.00 WIB` | 19.191 | `pre02_source_records` (19.191, 88 batch) | Menunggu `pre02_source_records` dan `pre02_source_chunks` penuh |
| Siklus H+2 | Setelah reset `15.00 WIB` | 19.136 | `pre02_source_records` tuntas (+9.896), `pre02_source_chunks` tuntas (+2.240), `pre02_student_placements` (+7.000) | Mulai baca balik `pre02_source_chunks` (2.240) dan sebagian `pre02_source_records` (~33.500) beserta penyatuan ulang pecahan |
| Siklus H+3 | Setelah reset `15.00 WIB` | 19.048 | `pre02_student_placements` tuntas (+2.248), `pre02_daily_activity` (+16.800) | Tuntaskan baca balik sisa `pre02_source_records` (~15.187) dan seluruh `pre02_student_placements` (9.248) |
| Siklus H+4 | Setelah reset `15.00 WIB` | 19.250 | `pre02_daily_activity` (+19.250, kumulatif 36.050) | Menunggu `pre02_daily_activity` selesai ditulis |
| Siklus H+5 | Setelah reset `15.00 WIB` | 19.250 | `pre02_daily_activity` (+19.250, kumulatif 55.300) | Menunggu `pre02_daily_activity` selesai ditulis |
| Siklus H+6 | Setelah reset `15.00 WIB` | 16.908 | `pre02_daily_activity` tuntas (+13.931), `pre02_deletion_history` tuntas (+2.478), `pre02_review_queue` tuntas (+496), `pre02_manifests` tuntas (+3) | Mulai baca balik `pre02_daily_activity` bagian pertama (~38.000 dokumen) |
| Siklus H+7 | Setelah reset `15.00 WIB` | 0 | Seluruh 132.383 dokumen selesai ditulis | Tuntaskan baca balik sisa `pre02_daily_activity` (31.231), `pre02_deletion_history` (2.478), `pre02_review_queue` (496), `pre02_manifests` (3) |
| Siklus H+8 | Setelah reset `15.00 WIB` | 0 | Nol penulisan tersisa (uji idempoten) | Verifikasi keutuhan akhir 18 koleksi operasional (18.513 dokumen) dan terbitkan `COMPLETE_READY_FOR_LULUS` |

Jika pada hari tertentu pengguna aktif sekolah memakai sebagian kuota tulis harian sehingga batas 20.000 tercapai lebih awal, perintah harian akan menangkap kode `HTTP 429 RESOURCE_EXHAUSTED` secara aman, menyimpan batch terakhir yang utuh ke checkpoint, dan memindahkan sisa batch ke siklus berikutnya tanpa kehilangan maupun menggandakan data.

## Prasyarat di komputer asal

Sebelum menjalankan perintah harian, pastikan empat berkas lokal berikut tetap berada pada posisinya dan jangan pernah dihapus selama status `PRE-02` masih `Lanjut`:

1. Folder ekstrak sumber `../edunexa-clone-data/data` di samping folder repo `datasiswa`.
2. Berkas pemetaan sekolah `../institution-npsn-map.json` di samping folder repo `datasiswa`.
3. Berkas kunci layanan `../edumuriaapp-firebase-adminsdk-fbsvc-c4fce34174.json` di samping folder repo `datasiswa`.
4. Direktori checkpoint privat `work/private/pre02-run/` di dalam `datasiswa` yang memuat `latest-backup-manifest.json`, `pre02-write-checkpoint.json`, `pre02-verify-checkpoint.json`, dan `modul-payload-check-cache.json`.

## Langkah operasional harian (satu perintah per hari)

Jalankan langkah berikut satu kali setiap hari sesudah pukul `15.05 WIB`:

1. Buka PowerShell pada folder `c:\Users\cenda\Desktop\OPENCODE\datasiswa`.
2. Pastikan status dan jadwal reset kuota terkini dengan perintah berikut:

```powershell
npm run pre02:status
```

3. Jalankan siklus penulisan dan verifikasi baca balik harian dengan perintah berikut:

```powershell
npm run pre02:daily
```

4. Tunggu sekitar satu hingga tiga menit sampai keluaran JSON muncul. Perhatikan nilai `writtenDocsToday`, `totalWrittenDocs`, `totalVerifiedDocs`, `writeStopReason`, dan `fullyCompleted`.
5. Selama `fullyCompleted` masih bernilai `false`, tidak perlu mengubah dokumen repo atau melakukan commit harian karena seluruh kemajuan tersimpan aman di `work/private/pre02-run/`.

## Otomatisasi penjadwalan harian di Windows (opsional)

Jika Anda ingin komputer menjalankan `npm run pre02:daily` secara otomatis setiap hari pukul `15.15 WIB` saat komputer menyala, jalankan pendaftaran penjadwal Windows berikut satu kali dari PowerShell pada folder `datasiswa`:

```powershell
$action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument "-NoProfile -WindowStyle Hidden -Command `"Set-Location 'c:\Users\cenda\Desktop\OPENCODE\datasiswa'; npm run pre02:daily >> 'work\private\pre02-run\daily.log' 2>&1`""
$trigger = New-ScheduledTaskTrigger -Daily -At "15:15"
Register-ScheduledTask -TaskName "EduMuria-PRE02-DailyMigration" -Action $action -Trigger $trigger -Description "Siklus migrasi harian PRE-02 sesuai kuota gratis Firestore"
```

Untuk memantau riwayat otomatis tersebut kapan saja, jalankan `npm run pre02:status`. Setelah `fullyCompleted` mencapai `true`, hapus jadwal otomatis itu dengan perintah berikut:

```powershell
Unregister-ScheduledTask -TaskName "EduMuria-PRE02-DailyMigration" -Confirm:$false
```

## Pemulihan jika sesi terputus mendadak

Jika listrik padam atau koneksi jaringan putus di tengah eksekusi harian sebelum checkpoint sempat tersimpan, jalankan perintah penyelarasan berikut sesudah kuota baca tersedia:

```powershell
node scripts/rekonsiliasi/cloud-migrator.mjs sync-checkpoint
```

Perintah tersebut memeriksa dokumen pertama dan terakhir setiap batch yang belum tercatat, memverifikasi sidik SHA-256 penuh pada batch yang utuh, lalu mengunci batch tersebut ke `pre02-write-checkpoint.json` agar kuota tulis hari berikutnya tidak terpakai ulang.

## Langkah penutupan saat seluruh migrasi selesai penuh

Ketika keluaran `npm run pre02:daily` menampilkan `"fullyCompleted": true` dan berkas `work/private/pre02-run/pre02-verification-report.json` memuat `"status": "COMPLETE_READY_FOR_LULUS"`:

1. Jalankan `npm run pre02:daily` sekali lagi untuk memastikan pengulangan menghasilkan `"writtenDocsToday": 0` dan `"readyForLulus": true` pada `npm run pre02:status`.
2. Perbarui status `PRE-02` dari `Lanjut` menjadi `Lulus` serta ubah `PRE-03` dari `Menunggu` menjadi `Siap` pada [status.md](status.md) dan catat angka verifikasi akhir tanpa identitas pribadi pada [bukti/PRE-02.md](bukti/PRE-02.md).
3. Jalankan `npm run verify`, `npm run test:pre02`, dan `git diff --check`.
4. Buat commit dan push ke cabang `codex/edumuria-cloud-ready`, lalu mulai `PRE-03` di Codex Cloud tanpa bergantung lagi pada komputer asal.
