# Keputusan teknis dan risiko EduMuria

[Buka daftar sesi](README.md). Bukti mengacu ke `752fd05`. Nomor baris mengikuti salinan ini. Cari nama fungsi jika baris berubah. Gunakan temuan historis untuk merancang uji regresi.

**Keputusan terbaru** mengikuti [arsitektur cloud](cloud.md). S00 menetapkan jalur Hono untuk seluruh baca dan tulis data sekolah. Uji otorisasi Hono dan penolakan SDK klien secara terpisah. Rujukan langganan Firestore di bawah menjelaskan kondisi awal.

## T01. Akses Firestore dan identitas

**Dahulukan pembatasan per sekolah.** Tinjau `worker/auth.ts` dan `worker/data.ts`. Uji API bagi pemilik, pengguna salah sekolah dan akun tanpa penugasan. Pada audit awal di `firestore.rules:383–470`, banyak operasi hanya mensyaratkan akun disetujui. Pembaruan profil sendiri mempertahankan peran dan status, tetapi belum mengunci semua atribut penugasan. `canAccessSchoolScopedDoc` hanya dipakai sebagian koleksi. Bandingkan dengan `src/services/schoolScope.ts` dan `src/App.tsx:552–566`. Lingkup kosong bisa menjadi kueri tanpa batas sekolah.

1. Bedakan identitas masuk, profil tampilan, keanggotaan terverifikasi, dan penugasan tahun ajaran. Tolak lingkup kosong. Karantina data lama tanpa pemetaan.
2. Kunci perubahan NPSN, peran, binaan, pengecualian, kelas dan status pada alur persetujuan. Tinjau pembuatan admin pertama secara terpisah.
3. Definisikan izin per operasi baca tunggal, daftar, buat, ubah dan hapus. Validasi lingkup data lama dan baru. Cegah pemindahan melalui edit biasa.
4. Cocokkan batas kueri dengan hak akses. Firestore menilai seluruh kemungkinan hasil. Lihat [aturan kueri](https://firebase.google.com/docs/firestore/security/rules-query).
5. Pisahkan profil privat dari direktori minimal. Pada audit awal, `muriaStore.ts` memuat `geminiApiKey` dalam profil. Bacaan dokumen mencakup semua kolom. Lihat [pemisahan data privat](https://firebase.google.com/docs/firestore/security/rules-fields).
6. Uji kunci Gemini per guru di memori tab. Pastikan kunci tidak masuk direktori, penyimpanan browser, Firestore, log atau jejak galat. Uji `worker/gemini.ts` dengan Google tiruan. Susun penanganan kunci lama secara terpisah bersama pemilik. Jangan tampilkan nilainya.
7. Uji semua pasangan peran dan tindakan memakai [emulator aturan](https://firebase.google.com/docs/firestore/security/test-rules-emulator). Pastikan pengujian gagal jika berkas aturan tidak dimuat.

| Pengguna rekaan | Akses yang diusulkan | Kasus yang wajib ditolak |
|---|---|---|
| Tamu, tertunda, ditolak | Pendaftaran dan status sendiri sesuai kebutuhan | Daftar sekolah privat, arsip, biometrik |
| Guru kelas | Kelas yang ditugaskan dan periode aktif | Sekolah lain, kelas lain, ganti penugasan sendiri |
| Guru mapel | Kelas serta mapel yang disetujui | Akses BK, keuangan atau nilai mapel lain tanpa tugas |
| Kepala sekolah | Administrasi sekolah, supervisi dan persetujuan sesuai mandat | Sekolah lain, draf privat di luar mandat |
| Pengawas | Ringkasan sekolah binaan yang masih berlaku | Sekolah pengecualian, data wajah, rincian siswa tanpa mandat |
| Super Admin | Operasi khusus tercatat dan ringkasan global | Kunci pribadi, perubahan dari mode pratinjau, perubahan tanpa jejak |

Tabel ini usulan akses minimum. Konfirmasikan wewenang yang belum pasti sebelum membuka akses. Mode pratinjau harus hanya baca. Catat pelaku asli dan peran tampilan.

## T02. Worker, R2 dan arsip

Uji `worker/storage.ts` beserta klien `src/services/r2Storage.ts`. Pada audit awal, `functions/api/storage/[[path]].ts` memeriksa awalan dan token pada GET privat serta PUT. Kode ini belum mencocokkan sekolah objek dengan penugasan pemanggil. `App.tsx:569–598` meminta ringkasan global untuk pengguna disetujui. `scripts/migrate/build-and-upload-school-bundles.mjs:1799–1831` menyertakan pesan dan permintaan pindah di dalam paket itu.

- Pusatkan [verifikasi token Firebase](https://firebase.google.com/docs/auth/admin/verify-id-tokens) untuk penyimpanan dan push. Periksa status aktif dari sumber tepercaya. Jangan terima peran dari tubuh permintaan.
- Peta objek harus menghubungkan ID objek, pemilik, sekolah, kelas, tahun, jenis dan versi. Untuk jalur lama, gunakan indeks tepercaya. Jika pemilik tidak dikenal, tolak.
- Publikasikan hanya logo yang lolos validasi serta kutipan/siaran yang memang umum. Buat proyeksi ringkasan tersendiri. Hentikan unduhan paket global utuh ke guru.
- Bagi arsip sekolah per peran dan periode. Pisahkan pesan, akun, BK dan data nilai. Blokir penulisan paket historis lewat klien biasa. Simpan metadata aktif di Firestore.
- Tetapkan batas ukuran sebelum dan selama membaca aliran. Batasi ukuran hasil ekstraksi. Cocokkan format isi, ekstensi dan tipe media. Pertahankan batas 5 MiB untuk jalur unggah yang ada sampai dievaluasi.
- Untuk data privat, gunakan `Cache-Control: private, no-store`. Pertahankan pengecualian `/api/` pada `public/sw.js:49`. Kosongkan memori saat keluar, berganti sekolah atau kehilangan tugas.
- `sanitizeRebrandHtml` di `r2Storage.ts` menghapus tag skrip dengan ekspresi reguler. `R2ArchivePanel.tsx:197` menyusun `srcDoc`. Utamakan tampilan dari data terstruktur. Untuk HTML lama, gunakan daftar elemen yang diizinkan, DOMPurify dan bingkai terisolasi tanpa akses jaringan. Uji cetak dan kebijakan konten. Lihat [panduan OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html).

**Uji dalam lingkungan cloud terisolasi** mencakup sesi kedaluwarsa, akun tertunda, izin dicabut, guru A membaca kelas B, logo, berkas rusak dan pengunggahan bersamaan. Untuk penolakan, pastikan fungsi penyimpanan tidak dipanggil. Bedakan akses ditolak, objek hilang dan gangguan jaringan.

## T03. Cloudflare Workers dan Hono

S00 memindahkan aplikasi utama ke Worker Hono. Pulihkan gangguan lewat versi Worker yang aman. Baca [kontrak cloud](cloud.md) dan [alur PR](prosedur.md). Gunakan [panduan migrasi aset](https://developers.cloudflare.com/workers/static-assets/migration-guides/migrate-from-pages/) saat meninjau kompatibilitas.

1. Uji `worker/index.ts` sebagai titik masuk, aset SPA dari `dist` dan binding `EDUMURIA_BUCKET`. Pastikan [rute API masuk ke Worker dahulu](https://developers.cloudflare.com/workers/static-assets/routing/worker-script/). Uji tautan SPA, cache, PWA, aset hilang dan respons JSON 404/405 untuk API.
2. Uji Firebase Auth dan hak tindakan melalui `worker/auth.ts` sebelum akses privat. Uji `worker/data.ts` dengan `worker/firestore.ts`, `worker/storage.ts` untuk R2, `worker/push.ts` untuk FCM dan `worker/gemini.ts` untuk permintaan Gemini. Tolak akun yang tak berwenang sebelum menghubungi layanan tujuan.
3. Pisahkan konfigurasi publik Vite dari rahasia runtime. Periksa nama binding dan target tanpa mencetak nilai. Uji pemberhentian operasi saat konfigurasi wajib hilang.
4. Jalankan `npm run verify` dan `npm run check:worker` untuk setiap PR. Simulasikan kegagalan tes, kemasan dan rute tanpa staging. GitHub Actions merilis otomatis sesudah integrator menggabungkan PR yang lulus ke `main`.
5. Catat status, durasi dan ukuran respons tanpa token, tubuh permintaan atau data pribadi. Uji pemulihan versi Worker yang aman. Jangan memulihkan izin lama yang longgar.

## T04. Firestore, indeks dan biaya baca

React menggunakan Firebase Auth serta FCM. Akses data sekolah mengikuti `src/lib/schoolApi.ts` → `/api/data` → `worker/data.ts` → `worker/firestore.ts`. Uji larangan akses langsung melalui SDK klien dan otorisasi per operasi di Worker secara terpisah. Cocokkan ID basis data, proyek dan konfigurasi pengujian. Bedakan `default` dengan `(default)` tanpa menebak target.

Petakan [kebutuhan indeks](https://firebase.google.com/docs/firestore/query-data/indexing) berdasarkan kueri server. Uji kondisi indeks belum siap dan hindari pengunduhan seluruh koleksi sebagai pengganti. Hasil emulator tidak membuktikan kesiapan indeks produksi.

Audit awal `App.tsx:601–643` menemukan 15 langganan sekaligus. Ukur ulang permintaan API, interval penyegaran, jumlah baca, byte dan waktu muat setelah S00. Batasi penyegaran pada layar aktif dan hentikan saat akun berganti. Muat data wajah hanya saat fitur berizin digunakan.

| Alur | Rancangan kueri setelah validasi skema | Kasus penerimaan |
|---|---|---|
| Siswa | NPSN, kelas dan status sesuai filter, lalu kunci nama dan ID | Dua nama sama, NIS berawalan nol, siswa pindah |
| Absensi | NPSN, kelas, rentang tanggal, tanggal turun dan ID | Dua bulan, pergantian tahun, dua kios bersamaan |
| Buku | NPSN, jenis buku, kelas, tanggal dan ID | Urutan tanggal kegiatan berbeda dari waktu input |
| Nilai | NPSN, tahun, semester, kelas, mapel, ID asesmen | Dua tahun dengan TP sama tetap terpisah |
| Modul dan soal | NPSN, pemilik yang diizinkan, tahun, mapel, tanggal dan ID | Filter target kosong, arsip hanya baca, versi baru |
| Supervisi | Sekolah binaan yang disahkan, periode dan status | Pengecualian berlaku sebelum kueri dan ekspor |

Indeks ini kandidat per bentuk kueri, bukan daftar indeks siap pasang. Hindari membuat semua kombinasi. Simpan bukti kueri dan kebutuhan indeks tiap modul. Lihat [kontrak daftar](antarmuka.md).

## T05. Ketahanan simpan

- `App.tsx:990–1195` menangkap kesalahan di sejumlah fungsi simpan. Kembalikan hasil bertipe atau lempar ulang. Hanya satu lapisan menampilkan pesan. Pertahankan draf saat gagal.
- `booksStore.ts:157,254` menyalin masukan. Saring nilai `undefined` sesuai skema sebelum menulis. Bedakan nol, kosong dan penghapusan eksplisit.
- `muriaStore.ts` dan `booksStore.ts:251` membentuk ID nilai tanpa tahun ajaran. Pisahkan identitas asesmen, percobaan dan rekap. Simpan versi rumus, pembulatan dan asal data. Jangan hitung ulang hasil lama secara diam-diam.
- Untuk operasi majemuk, pakai [transaksi atau penulisan atomik](https://firebase.google.com/docs/firestore/manage-data/transactions) sesuai kebutuhan baca. Saat luring, tampilkan draf. Uji benturan perubahan. Jangan mengirim notifikasi dari fungsi transaksi yang bisa diulang.
- `App.tsx:226–258,359` memakai penanda hapus lokal dan gabungan berdasarkan ID. Gunakan identitas gabungan sekolah, jenis dan ID sumber. Catat koreksi atau penanda hapus tersinkron dengan revisi, pelaku dan waktu. Pertahankan sumber R2.
- `r2Storage.ts` mengubah beberapa kegagalan menjadi `null`. Pisahkan kosong, gagal, kedaluwarsa dan tidak diizinkan. Cegah respons sekolah lama mengisi layar baru. Uji muat ulang dari dua perangkat.

## T06. Notifikasi dan tugas terjadwal

Perluas pengujian `worker/push.ts`. Pada audit awal, `functions/api/push.ts:188,227–286` meminta 300 dokumen dan menyaring penerima. Mulai dari himpunan kosong. Tolak mode tidak dikenal dan sasaran tidak lengkap. Batasi pengingat ke penjadwal tepercaya. Verifikasi peristiwa pendaftaran dan persetujuan. Batasi pengulangan serta tujuan tautan. Baca seluruh halaman penerima dengan pembatasan per tugas. Uji 301 penerima rekaan dan pengiriman ulang tanpa duplikasi.

Pertahankan Workers Cron nonaktif sampai S35. Hindari penjadwal ganda dari GitHub Actions. Di S35, uji tanggal sekolah, jadwal lima atau enam hari, waktu lokal, libur, pilihan pengguna dan pemberhentian saat akun nonaktif. Uji pemanggilan berulang dengan FCM tiruan sebelum aktivasi.
