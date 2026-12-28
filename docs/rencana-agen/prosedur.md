# Prosedur satu sesi

[Daftar sesi](README.md) · [Status](status.md) · [Laporan](bukti/README.md) · [Aturan tetap](../../AGENTS.md#aturan-tetap)

## Aturan khusus PRE dan S00

Ikuti [Aturan tetap](../../AGENTS.md#aturan-tetap), [status](status.md), dan [temuan awal](temuan.md). Prosedur PR rutin di bawah berlaku penuh untuk S01–S38.

1. Jalankan `npm run plan` dengan ID sesi yang dipilih. Jika prasyarat belum lulus, kembali ke prasyarat paling awal yang masih terbuka. Pengecualian berlaku untuk S00 yang boleh berjalan saat PRE-03 masih Lanjut. Jika sesi perlu dibuka ulang, ubah status sesi yang bergantung padanya menjadi Terblokir dan pertahankan laporan lama.
2. Pisahkan jalur LOKAL dan CLOUD sesuai kartu. Untuk PRE-01, subagen A dan B hanya membaca kode atau dokumentasi yang diizinkan. Untuk PRE-02, integrator mengikuti [kontrak migrasi seluruh data](migrasi-data.md) dan hanya memberi hasil agregat serta contoh rekaan kepada subagen. PRE-03 berjalan penuh di Codex Cloud.
3. Jalankan pembagian kerja dan anggaran konteks di bawah. Hanya integrator yang memegang akses layanan nyata yang diizinkan. Jangan berikan kredensial produksi kepada subagen atau CI pengujian.
4. Jalankan uji yang tercantum di kartu. Pastikan bukti, tautan, ruang edit, dan status lulus lewat `npm run plan`, perintah kartu, dan `git diff --check`. Jalankan juga uji dalam subfolder secara eksplisit karena `npm test` hanya memuat `tests/*.test.mjs`.
5. Simpan laporan sesuai [templat](bukti/README.md). Tandai sesi berikutnya Siap hanya jika prasyarat lulus. Tinjau daftar berkas sebelum commit, dorong hanya perubahan yang diizinkan, dan berhenti sebelum sesi berikutnya.

Untuk perubahan data nyata pada PRE-02, ikuti batas izin pada [PRE-02](sesi/PRE-02.md). Gunakan alat baru di luar CI. Jika masih ada data yang belum selesai, tahan status PRE-03. Kartu PRE tidak memerlukan pengiriman notifikasi maupun pemakaian kunci guru.

## Sebelum membuka berkas

1. Buka repo EduMuria di Codex Cloud. Ambil `main` terbaru atau cabang PR aktif sesuai [status](status.md). Baca [kontrak cloud](cloud.md) dari akar Git. Jalankan `git status --short --branch`, `git rev-parse --short HEAD`, dan `node docs/rencana-agen/periksa.mjs`. Pertahankan perubahan pengguna.
2. Baca satu kartu, status, dan ringkasan prasyarat langsung. Jika prasyarat belum lulus, lanjutkan prasyarat pertama yang belum selesai dalam sesi tersendiri, kecuali S00 saat PRE-03 masih Lanjut. Jangan menandai sesi selesai berdasarkan asumsi.
3. Jika status sesi adalah Lanjut, baca berkas bukti ID itu dan kerjakan bagian yang tersisa. Jangan ulangi pekerjaan yang memiliki bukti sah.
4. Baca hanya baris audit yang dipilih perintah pada kartu. Cari simbol kode terlebih dahulu dan muat potongan pendek di sekitarnya. Gunakan [peta data](data.md) jika Anda menyentuh arsip.
5. Gunakan [simple-indonesia](../../.agents/skills/simple-indonesia/SKILL.md) untuk laporan dan teks antarmuka. Saat memasang pustaka atau mengubah layanan, baca panduan produk yang relevan.
6. Tetapkan kontrak masukan, keluaran, peran, jenis kegagalan, dan contoh rekaan. Catat keputusan singkat di laporan sesi dan beri tahu semua pemilik sebelum mulai.

## Anggaran konteks tim

Anggaran berikut adalah target operasi untuk seluruh masukan, keluaran, riwayat, instruksi, dan hasil alat tiap agen. Gunakan angka lebih kecil bila kapasitas model lebih rendah.

| Pemakai | Batas kerja usulan |
|---|---:|
| Integrator termasuk tinjauan awal | 90.000 token |
| Subagen A, B dan C | 60.000 token per agen |
| Cadangan integrasi akhir | 40.000 token |
| Total rencana | 310.000 token |

Jangan sengaja menghabiskan seluruh jatah. Sisa 90.000 memberi ruang untuk biaya konteks yang sulit diprediksi. Gunakan konteks baru untuk tiap subagen dan kirim batas privasi serta ruang kerja secara eksplisit.

- Catat pemakaian di awal, setelah kontrak, saat subagen kembali, dan sesudah integrasi. Jangan jumlahkan ulang penghitung yang mencakup seluruh tim.
- Jika angka tidak tersedia, laporkan sebagai estimasi. Batasi tiap bacaan sekitar 120 baris dan tiap keluaran alat 2.000 token. Ringkas log dan hindari muatan JSON besar.
- Ketika satu agen mencapai 80% jatah, minta ringkasan dan hentikan perluasan pekerjaan. Saat tim mendekati 300.000, hentikan penambahan tugas. Pada 310.000, tutup sesi dengan bukti yang ada.
- Jika sisa konteks tidak cukup untuk integrasi, simpan status Lanjut dengan kode seperti S05 lanjutan 2. Gunakan percakapan baru dengan ID sama.
- Batas ini adalah prosedur kerja dan tidak memasang pembatas token otomatis pada model.

## Pembagian kerja

Pembagian tiga subagen paralel plus satu integrator wajib dipakai untuk sesi bernomor (PRE-01 sampai S38). Untuk tugas pemeliharaan kecil pada satu area di bawah 10 berkas, subagen paralel bersifat opsional.

Integrator memegang `src/App.tsx`, berkas bersama, dependensi, berkas pengunci, tipe umum, indeks, konfigurasi, aturan, dan alur CI kecuali kartu menyerahkannya secara eksplisit. Jika subagen memerlukan perubahan di luar batasnya, minta integrator menerapkannya. Hindari menyunting satu berkas dari dua agen.

Jika perubahan memerlukan aturan, indeks, atau kontrak baru, integrator menyelesaikannya dalam sesi terkait beserta uji izin. Pertahankan pembatasan S02 dan pastikan fitur baru tidak menyisakan kueri yang selalu ditolak.

Berikan perintah berikut kepada masing-masing subagen. Ganti isi dalam kurung siku dengan tugas aktual.

```text
Akar kerja hasil git rev-parse --show-toplevel dalam tugas Codex Cloud. Kerjakan hanya [Sxx-A/B/C] pada [path kartu]. Baca bagian tugas, bukti [ID relevan] dan kontrak berikut [ringkasan]. Tulis hanya pada [hak edit], termasuk tes milikmu. Agen lain bekerja paralel. Jangan membatalkan perubahan mereka. Jangan membuat agen lanjutan. Gunakan contoh sintetis, emulator demo dan layanan tiruan. Jangan membuka isi kredensial, akun, dump, data pribadi atau memanggil layanan nyata. Jangan mengunggah, merilis, menjalankan migrasi, commit atau push. Batasi konteks 60.000 token. Pada 48.000, laporkan sisa pekerjaan. Jalankan tes bagianmu. Kembalikan maksimal 500 kata berisi berkas, ID, bukti hasil, hambatan, sisa konteks dan sambungan yang dibutuhkan.
```

Jika subagen tidak tersedia dalam satu tugas cloud, gunakan tiga tugas cloud pada revisi kontrak yang sama dengan cabang terpisah, lalu gabungkan ke cabang integrasi sesi.

Jalankan A, B, dan C secara paralel setelah kontrak siap. Gunakan tiruan antarmuka agar satu jalur tidak menunggu jalur lain. Integrator menjalankan build penuh setelah ketiganya selesai dan meninjau seluruh perubahan serta berkas baru.

## Batas layanan

Gunakan Firebase Auth tiruan atau emulator, Firestore Emulator, Worker, serta R2 simulasi di Codex Cloud atau GitHub Actions. Gunakan proyek berawalan `demo-` dan konfigurasi uji terpisah. Hentikan proses jika target nyata terdeteksi. Matikan pengiriman FCM, Gemini, pesan eksternal, dan penjadwal. Jangan jalankan skrip impor lama, migrasi akun, unggah, atau pemeriksaan kata sandi. Hindari membaca `.env.local` dan kunci layanan. Jangan salin data privat ke repo.

Sejak S00, semua akses data sekolah dari React masuk melalui `src/lib/schoolApi.ts` dan `/api/data`. Uji rute Hono dengan identitas rekaan, Firestore tiruan atau emulator, dan API R2 terisolasi. Gunakan kunci Gemini tiruan dalam memori tab saja. Workers Cron tetap nonaktif hingga S35.

## Pemeriksaan akhir

1. Jalankan `npm ci` dari akar repo bila lingkungan belum disiapkan. Untuk setiap ID, uji alur berhasil, gagal, dan akses lintas peran. Jalankan juga uji tambahan yang diwajibkan kartu.
2. Jalankan `npm run verify` untuk memeriksa rencana, lint, tes, dan pembangunan aplikasi. Jalankan juga `npm run check:worker`. Simpan hasil nyata dan penyebab kegagalan. Gunakan simulasi kemasan Worker tanpa unggah.
3. Bandingkan tabel dan ekspor. Untuk penyimpanan, uji kegagalan, pengulangan, dan dua perangkat. Bedakan uji kamera simulasi dan perangkat fisik, lalu tandai bagian yang belum terbukti.
4. Jalankan `git diff --check` dan `git status --short`. Pastikan perubahan bebas secret, data pribadi, dan hasil build.
5. Isi laporan serta status ID. Jangan tutup ID yang belum teruji. Perbarui kesiapan prasyarat dan jalankan ulang `npm run plan` setelah menyunting bukti.

## Alur PR dan rilis

1. Hanya integrator yang membuat commit, mendorong cabang, dan membuka PR per sesi ke `main`. Cantumkan ID, keputusan, hasil uji, dan cara memulihkan versi aman. CI pada PR berjalan tanpa staging, akses produksi, atau rilis pratinjau.
2. Tunggu seluruh pemeriksaan otomatis pada revisi terbaru. Jika tes gagal, perbaiki di cabang yang sama lalu ulangi verifikasi. Jika pekerjaan tersisa, tandai Lanjut dan pertahankan PR sebagai draf.
3. Setelah semua tes lulus dan syarat kartu terpenuhi, integrator menggabungkan PR sesuai aturan cabang. GitHub Actions menjalankan rilis otomatis dari `main`. Hindari rilis manual ganda.
4. Pantau pekerjaan rilis pada revisi gabungan. Cocokkan URL aplikasi, aset, dan respons API publik dengan [kontrak cloud](cloud.md) tanpa akun nyata atau perubahan data sekolah. Catat revisi, tautan pekerjaan, dan hasil pemeriksaan pada PR dan laporan percakapan tanpa commit tambahan.
5. Jika integrator tidak berwenang menggabungkan atau memeriksa rilis, laporkan batas akses dan PR terkait. Jika rilis gagal, tahan sesi berikutnya, identifikasi penyebab, dan ajukan koreksi lewat PR teruji. Akhiri percakapan setelah laporan satu kartu.

## Jika integrasi gagal

Pertahankan pekerjaan yang benar. Isolasi perubahan bermasalah dengan sakelar fitur yang tertutup secara bawaan. Pulihkan hanya bagian yang dikerjakan sendiri setelah memeriksa perubahan pengguna. Jangan reset seluruh repo. Jangan pulihkan aturan yang membuka data. Catat penghambat beserta langkah uji minimal untuk percakapan berikutnya.

## Pemulihan rilis

Jika uji smoke produksi gagal setelah penggabungan ke `main`, kembalikan Worker ke versi sebelumnya terlebih dahulu.

1. Jalankan `npx wrangler rollback` pada akun produksi untuk mengaktifkan versi Worker stabil sebelumnya.
2. Pastikan `/api/health` dan halaman utama kembali menjawab normal.
3. Perbaiki akar masalah pada cabang baru, jalankan verifikasi lengkap, lalu ajukan PR perbaikan baru ke `main`.
