# Prosedur satu sesi

[Daftar sesi](README.md) · [Status](status.md) · [Laporan](bukti/README.md)

## Aturan khusus PRE dan S00

Ikuti [status](status.md) dan [temuan awal](temuan.md). Ambil `main` terbaru. Jika PR S00 masih terbuka, lanjutkan dari cabang PR itu. PR 4 masuk `main`. PRE-03 masih Lanjut. S00 boleh mulai di cabang. Jangan nyatakan S00 lulus sebelum PRE-03 lulus. Perintah memulai dari main dan langkah PR rutin di bawah berlaku untuk S01–S38. Jangan mulai S01–S38.

1. Jalankan `npm run plan` dengan ID yang dipilih. Jika prasyarat belum lulus, kembali ke prasyarat paling awal yang terbuka. Pengecualian: S00 boleh tetap Lanjut saat PRE-03 masih Lanjut. Jika perlu membuka kembali sesi, ubah status sesi yang bergantung padanya menjadi Terblokir. Pertahankan laporan terdahulu.
2. Pisahkan jalur LOKAL dan CLOUD sesuai kartu. Untuk PRE-01, A dan B hanya membaca kode atau dokumentasi yang diizinkan. Untuk PRE-02, integrator mengikuti [kontrak migrasi seluruh data](migrasi-data.md). Pisahkan inventaris, simulasi dan penerapan nyata berizin khusus. Subagen menerima hasil agregat dan contoh rekaan. Berikan permintaan pengukuran ke integrator tanpa membuka rekaman individual. PRE-03 berjalan sepenuhnya di Codex Cloud.
3. Gunakan pembagian dan anggaran di bawah. Saat memberi instruksi, sesuaikan akar kerja dan ID pada contoh. Jalankan tiga jalur bersamaan setelah menetapkan kontrak. Integrator sendiri memegang akses layanan nyata yang diizinkan. Jangan memberi kredensial produksi kepada subagen atau CI pengujian.
4. Jalankan uji yang tercantum di kartu. Periksa bukti, tautan, ruang edit dan status dengan `npm run plan`, perintah kartu dan `git diff --check`. Jalankan juga pengujian baru dalam subfolder secara eksplisit. Perintah tes bawaan hanya memuat `tests/*.test.mjs`.
5. Simpan laporan sesuai [templat](bukti/README.md). Tandai sesi berikutnya Siap hanya jika prasyarat lulus. Gunakan Lanjut untuk S00 yang telah dimulai. Tinjau daftar berkas sebelum commit. Dorong hanya perubahan yang diizinkan ke cabang kerja. Cocokkan revisi lokal dan jarak jauh. Berhenti sebelum sesi berikutnya.

Selama PRE-03 masih Lanjut, jangan nyatakan PRE-03 lulus. S00 boleh membuka PR cabang. Setelah pekerjaan PR selesai dan CI hijau, gabungkan PR ke `main`. Jangan gabungkan jika CI belum hijau. Jangan nyatakan S00 lulus hanya karena merge. Jangan jalankan rilis dari PR. Jangan menghapus sumber, mengubah izin produksi atau menjalankan skrip migrasi lama. Untuk setiap perubahan data nyata, ikuti batas izin pada [PRE-02](sesi/PRE-02.md). Setelah validasi dan izin, integrator menjalankan migrasi otomatis seluruh data yang kurang. Gunakan alat baru di luar CI. Jika masih ada data yang belum selesai, tahan PRE-03. Kartu PRE tidak memerlukan pengiriman notifikasi maupun pemakaian kunci guru.

## Sebelum membuka berkas

1. Buka repo EduMuria di Codex Cloud. Ambil `main` terbaru. Jika PR S00 masih terbuka, lanjutkan dari cabang PR itu. Baca [kontrak cloud](cloud.md) dari akar Git. Jalankan `git status --short --branch`, `git rev-parse --short HEAD` dan `node docs/rencana-agen/periksa.mjs`. Pertahankan perubahan pengguna.
2. Baca satu kartu, status dan ringkasan prasyarat langsung. Jika prasyarat belum lulus, lanjutkan prasyarat pertama yang belum selesai dalam sesi tersendiri. Pengecualian: S00 boleh dikerjakan di cabang saat PRE-03 masih Lanjut. Jangan menandainya selesai berdasarkan asumsi.
3. Jika status Lanjut, baca bukti ID itu. Pilih pekerjaan tersisa. Jangan mengulang pekerjaan yang memiliki bukti sah.
4. Baca hanya baris audit yang dipilih perintah pada kartu. Cari simbol kode terlebih dahulu. Muat potongan pendek di sekitarnya. Gunakan [peta data](data.md) jika menyentuh arsip.
5. Gunakan `simple-indonesia` untuk laporan dan teks antarmuka. Saat memasang pustaka atau mengubah layanan, baca panduan produk yang relevan.
6. Tetapkan kontrak masukan, keluaran, peran, jenis kegagalan dan contoh rekaan. Catat keputusan singkat di laporan sesi. Beri tahu semua pemilik sebelum mulai.

## Anggaran konteks tim

Anggaran berikut adalah target operasi. Hitung masukan, keluaran, riwayat yang diwariskan, instruksi dan hasil alat tiap agen. Gunakan angka yang lebih kecil bila kapasitas model lebih rendah.

| Pemakai | Batas kerja usulan |
|---|---:|
| Integrator termasuk tinjauan awal | 90.000 token |
| Subagen A, B dan C | 60.000 token per agen |
| Cadangan integrasi akhir | 40.000 token |
| Total rencana | 310.000 token |

Jangan sengaja menggunakan seluruh jatah. Sisa 90.000 memberi ruang untuk biaya konteks yang sulit diprediksi. Gunakan konteks baru untuk tiap subagen, misalnya `fork_turns="none"` jika tersedia. Kirim batas privasi dan ruang kerja secara eksplisit karena riwayat tidak ikut. Hindari salinan percakapan induk.

- Catat pemakaian di awal, setelah kontrak, saat subagen kembali dan sesudah integrasi. Jangan menjumlahkan ulang penghitung yang sudah mencakup seluruh tim.
- Jika angka tidak tersedia, laporkan sebagai estimasi. Batasi setiap bacaan sekitar 120 baris dan setiap keluaran alat 2.000 token. Tinjau ulang tiap 10 panggilan. Ringkas log dan hindari muatan JSON besar.
- Ketika satu agen mencapai 80% jatah, minta ringkasan dan hentikan perluasan pekerjaan. Saat tim mendekati 300.000, hentikan penambahan tugas. Pada 310.000, tutup sesi dengan bukti yang ada. Jangan menunggu 400.000.
- Bila sisa konteks tidak cukup untuk integrasi, simpan status Lanjut dengan kode seperti S05 lanjutan 2. Gunakan percakapan baru dengan ID sama. Jangan mengandalkan pemadatan konteks otomatis.
- Batas tersebut merupakan prosedur kerja. Dokumen ini tidak mengubah pengaturan model atau memasang pembatas token otomatis.

## Pembagian kerja

Integrator memegang `src/App.tsx`, berkas bersama, dependensi dan berkas pengunci. Ini mencakup tipe umum, indeks, konfigurasi, aturan dan alur CI kecuali kartu menyerahkannya secara eksplisit. Jika subagen memerlukan berkas di luar batasnya, minta integrator menerapkan perubahan tersebut. Hindari menyunting satu berkas dari dua agen.

Jika perubahan memerlukan aturan, indeks atau kontrak baru, integrator menyelesaikannya dalam sesi terkait beserta uji izin. Pertahankan perilaku pembatasan S02. Pendaftaran fitur baru tidak boleh menyisakan kueri yang selalu ditolak.

Berikan perintah berikut kepada masing-masing subagen. Ganti isi dalam kurung siku dengan tugas aktual.

```text
Akar kerja hasil git rev-parse --show-toplevel dalam tugas Codex Cloud. Kerjakan hanya [Sxx-A/B/C] pada [path kartu]. Baca bagian tugas, bukti [ID relevan] dan kontrak berikut [ringkasan]. Tulis hanya pada [hak edit], termasuk tes milikmu. Agen lain bekerja paralel. Jangan membatalkan perubahan mereka. Jangan membuat agen lanjutan. Gunakan contoh sintetis, emulator demo dan layanan tiruan. Jangan membuka isi kredensial, akun, dump, data pribadi atau memanggil layanan nyata. Jangan mengunggah, merilis, menjalankan migrasi, commit atau push. Batasi konteks 60.000 token. Pada 48.000, laporkan sisa pekerjaan. Jalankan tes bagianmu. Kembalikan maksimal 500 kata berisi berkas, ID, bukti hasil, hambatan, sisa konteks dan sambungan yang dibutuhkan.
```

Jika subagen tidak tersedia dalam satu tugas cloud, gunakan tiga tugas cloud pada revisi kontrak yang sama. Berikan cabang terpisah dan gabungkan hasil ke cabang integrasi sesi. Hindari penggabungan langsung ke main.

Jalankan A, B dan C paralel setelah kontrak siap. Gunakan tiruan antarmuka agar satu jalur tidak menunggu jalur lain. Jika agen berbagi sistem berkas, pisahkan juga keluaran uji dan port. Integrator melakukan pembangunan penuh setelah ketiganya berhenti menyunting. Integrator meninjau perubahan baru dan berkas yang belum dilacak.

## Batas layanan

Gunakan Firebase Auth tiruan atau emulator, Firestore Emulator, Worker serta R2 simulasi di lingkungan Codex Cloud atau GitHub Actions. Gunakan proyek berawalan `demo-` dan konfigurasi uji terpisah. Hentikan proses jika target nyata terdeteksi. Matikan pengiriman FCM, Gemini, pesan eksternal dan penjadwal. Jangan menjalankan skrip impor lama, migrasi akun, unggah atau pemeriksaan kata sandi. Hindari membaca `.env.local` dan kunci layanan. Jangan menyalin data privat ke repo.

Sejak S00, semua akses data sekolah dari React masuk melalui `src/lib/schoolApi.ts` dan `/api/data`. Uji rute Hono dengan identitas rekaan, Firestore tiruan atau emulator dan API R2 terisolasi. Gunakan kunci Gemini tiruan yang hanya ada dalam memori tab. Workers Cron tetap mati hingga S35. Jangan membuat ulang proyek Pages. Gunakan berkas repo dan layanan pengujian cloud saja.

## Pemeriksaan akhir

1. Jalankan `npm ci` dari akar repo bila lingkungan belum disiapkan. Untuk setiap ID, uji alur berhasil, gagal dan akses lintas peran. Periksa setiap perubahan bersama ketiga jalur. Jalankan uji tambahan yang diwajibkan kartu.
2. Jalankan `npm run verify` untuk pemeriksaan rencana, lint, tes dan pembangunan aplikasi. Jalankan juga `npm run check:worker`. Simpan hasil nyata dan penyebab setiap kegagalan. Gunakan simulasi kemasan Worker tanpa unggah.
3. Bandingkan tabel dan ekspor. Untuk simpan, coba kegagalan, pengulangan dan dua perangkat. Bedakan uji kamera simulasi dan perangkat fisik. Beri tanda pada pengujian yang belum dapat dibuktikan.
4. Jalankan `git diff --check` dan `git status --short`. Tinjau juga berkas baru. Pastikan perubahan bebas rahasia, data pribadi dan hasil pembangunan.
5. Isi laporan serta status ID. Status Lulus dalam PR mengacu pada penerimaan kode dan uji kartu. Jangan menutup ID yang belum teruji. Perbarui kesiapan prasyarat dan jalankan ulang pemeriksaan setelah menyunting bukti.

## Alur PR dan rilis

1. Hanya integrator yang membuat commit, mengirim cabang dan membuka PR per sesi ke `main`. Cantumkan ID, keputusan, hasil uji dan cara memulihkan versi aman. CI pada PR berjalan tanpa staging, akses produksi atau rilis pratinjau.
2. Tunggu semua pemeriksaan otomatis pada revisi terbaru. Bila tes gagal, perbaiki di cabang yang sama lalu ulangi verifikasi. Bila pekerjaan tersisa, tandai Lanjut dan pertahankan PR sebagai draf. Jangan menggabungkan jika tes terlewat, tertunda atau gagal.
3. Setelah semua tes lulus dan syarat kartu terpenuhi, integrator menggabungkan PR sesuai aturan cabang. GitHub Actions menjalankan rilis otomatis dari `main`. Hindari rilis manual ganda dan jangan mengaktifkan kembali layanan Pages lama.
4. Pantau pekerjaan rilis pada revisi gabungan. Cocokkan URL aplikasi, aset dan respons API publik dengan [kontrak cloud](cloud.md). Gunakan pemeriksaan baca aman tanpa akun nyata atau perubahan data sekolah. Catat revisi, tautan pekerjaan dan hasil pemeriksaan di PR serta laporan percakapan. Hindari commit tambahan hanya untuk mencatat hasil penerbitan.
5. Jika integrator tidak berwenang menggabungkan atau memeriksa rilis, laporkan batas akses dan PR terkait. Jika rilis gagal, tahan sesi berikutnya, identifikasi penyebab dan ajukan koreksi lewat PR teruji. Jangan menganggap penggabungan sebagai bukti rilis. Akhiri percakapan setelah laporan satu kartu.

## Jika integrasi gagal

Pertahankan pekerjaan yang benar. Isolasi perubahan bermasalah dengan sakelar fitur yang tertutup secara bawaan. Pulihkan hanya bagian yang dikerjakan sendiri setelah memeriksa perubahan pengguna. Jangan mereset seluruh repo. Jangan memulihkan aturan yang membuka data. Catat penghambat beserta langkah uji minimal untuk percakapan berikutnya.

## Pemulihan rilis

Jika uji smoke produksi gagal setelah penggabungan ke `main`, kembalikan Worker ke versi sebelumnya terlebih dahulu.

1. Jalankan `npx wrangler rollback` pada akun produksi untuk mengaktifkan versi Worker stabil sebelumnya.
2. Pastikan `/api/health` dan halaman utama kembali menjawab normal.
3. Perbaiki akar masalah pada cabang baru, jalankan verifikasi lengkap, lalu ajukan PR perbaikan baru ke `main`.
