# PRE-01 · Kelengkapan spesifikasi

[Daftar sesi](../README.md) · [Temuan](../temuan.md) · [Prosedur](../prosedur.md) · [Status](../status.md)

**Prasyarat** Awal.

Gunakan [peta spesifikasi](../spesifikasi/README.md) dan [bukti integrasi](../bukti/PRE-01.md).

Tujuan sesi ini ialah menulis spesifikasi yang dapat digunakan agen tanpa salinan situs asal. Tunda implementasi fitur sampai sesi pemilik. Serahkan pemeriksaan rekaman privat kepada [PRE-02](PRE-02.md).

```sh
node docs/rencana-agen/periksa.mjs PRE-01
```

## Kontrak sebelum bekerja paralel

LOKAL memerlukan bahan asal di OPENCODE. CLOUD cukup memakai isi repo dan contoh rekaan. Label menandai kebutuhan sumber. Jalur CLOUD juga dapat bekerja dari salinan Git yang sama.

Integrator memilih revisi yang memuat ketiga kartu PRE. Berikan tabel di bawah dan [indeks fitur](../indeks.md) kepada ketiga subagen. Jalankan A, B dan C bersamaan. Gunakan batas konteks tim pada prosedur. Setiap agen menulis di jalurnya sendiri.

Gunakan kode F01–F18 sebagai rujukan dalam sesi ini. Kode tersebut memperinci temuan dan tidak menambah hitungan 179 butir secara otomatis. Jika menemukan perilaku tambahan, gunakan awalan A-, B- atau C- sesuai jalur. Integrator menyatukan usulan yang sama.

Untuk setiap butir, catat peran, sekolah, prasyarat, pemicu, masukan, keluaran, perubahan data, kegagalan, hak akses dan uji. Catat nama sumber dan lokasi bukti. Bedakan perilaku yang terlihat, kebutuhan usulan dan bagian yang belum terbukti. Jangan mengunggah salinan situs, kode pembanding, identitas, data mentah, kunci atau tangkapan layar privat.

### PRE-01-A

- **Hak edit** `docs/rencana-agen/spesifikasi/rute.md` dan `docs/rencana-agen/spesifikasi/interaksi.md`.
- [x] LOKAL. Baca kode tampilan di `edunexa-scrape` dan dokumentasi di `edunexa-clone-data`. Jangan jalankan situs, skrip pengumpulan atau pemeriksaan akun.
- [x] LOKAL. Petakan delapan halaman awal. Telusuri juga rute tujuan, dialog, menu tersembunyi, pintasan, cetak, ekspor, pemulihan dan penanganan kesalahan.
- [x] LOKAL. Mulai dari `index.html`, `administrasi.html`, `arsip-tahun-ajaran.html`, `bank-soal.html`, `rpm-generator.html`, `sandi.html`, `superadmin.html` dan `tutorial.html`. Hitung setiap halaman satu kali.
- [x] LOKAL. Telusuri pemanggil dan fungsi pendukung F03–F05, F09–F10, F12–F13, F15 dan F17. Cari juga tindakan tanpa tombol khusus.
- [x] CLOUD. Hubungkan setiap tindakan dengan rute React, layanan, izin Hono, ID audit, sesi pemilik dan batas bukti. Tandai fungsi yang hanya terlihat di antarmuka.
- [x] CLOUD. Catat halaman yang tidak ditemukan beserta bukti rujukan dan alternatif spesifikasi. Jangan menganggap halaman itu pernah tersedia di produksi.

### PRE-01-B

- **Hak edit** `docs/rencana-agen/spesifikasi/aturan.md` dan `docs/rencana-agen/spesifikasi/varian-data.md`.
- [x] LOKAL. Gunakan ringkasan skema, tutorial dan logika aplikasi. Jangan membuka dump akun, kata sandi atau baris siswa.
- [x] LOKAL. Cocokkan 30 koleksi sumber, sembilan kelompok RTDB dan variasi nama bidang dengan [peta data](../data.md). Tandai bahan kosong dan bagian yang tidak dapat dibaca.
- [x] LOKAL. Telusuri F01–F02, F06–F08, F11, F14, F16 dan F18. Catat aturan gabung, versi, perubahan status dan penyaringan yang dapat menghilangkan rincian.
- [x] CLOUD. Baca pemetaan dalam `scripts/migrate/import-firestore.mjs` dan `scripts/migrate/build-and-upload-school-bundles.mjs` tanpa menjalankannya. Bedakan sumber, hasil agregasi, arsip dan data aktif.
- [x] CLOUD. Untuk setiap selisih, tetapkan uji rekaan, risiko salah tafsir dan pertanyaan untuk PRE-02. Pisahkan sumber kosong dari nilai yang hilang saat pemindahan.
- [x] CLOUD. Tentukan tindakan ketika hak akses berubah, terjadi konflik versi atau arsip tidak tersedia. Jangan menganggap akses lama masih berlaku.

### PRE-01-C

- **Hak edit** `docs/rencana-agen/spesifikasi/skenario.md` dan `docs/rencana-agen/spesifikasi/contoh.md`.
- [x] CLOUD. Gunakan F01–F18 dan audit di repo sejak awal. Jangan menunggu hasil A atau B.
- [x] CLOUD. Tulis contoh rekaan dengan dua sekolah, dua tahun ajaran, beberapa peran dan dua versi dokumen. Pisahkan kondisi awal dari hasil yang diharapkan.
- [x] CLOUD. Tulis satu kasus berhasil dan satu kasus gagal per butir. Tambahkan penolakan lintas sekolah untuk operasi data. Pastikan operasi yang ditolak tidak mengubah data.
- [x] CLOUD. Untuk cetak, tetapkan ukuran, posisi, pemisahan halaman dan hasil ekspor. Untuk sinkronisasi, tetapkan bagian yang boleh berubah saat percobaan ulang.
- [x] CLOUD. Beri tanda pada uji yang memerlukan perangkat fisik atau keputusan produk. Jangan menyatakan pengujian aplikasi telah lulus hanya karena skenarionya tertulis.

## Daftar minimum untuk tiga jalur

Lokasi berkas lama mengacu pada audit sebelumnya. Nomor baris membantu penelusuran lokal. Kolom terakhir memuat usulan uji untuk sesi pelaksana. Sesi pertama di kolom tengah memegang tanggung jawab utama.

| Kode dan jejak awal | Pemilik dan kaitan | Perilaku serta uji penerimaan |
|---|---|---|
| F01 · `auth_profiles`, 915 profil historis | [S02](S02.md), S09 | Bedakan profil, akun aktif dan akses sekolah. Uji profil tanpa akun, akun ganda dan hak lama yang dicabut. Jangan memulihkan sandi atau peran otomatis. |
| F02 · `class_rosters`, 95 nama satu huruf | [S10](S10.md), S11 | Pertahankan status keanggotaan dan identitas. Arahkan baris meragukan ke peninjauan. Uji nama satu huruf, identitas sama lintas sekolah dan pengulangan impor tanpa duplikasi. |
| F03 · `edunexa-pratinjau-hp.js` 5–20, 119–210 | [S12](S12.md), K45 | Tampilkan lebar asli atau pas layar. Uji cubit hingga 4×, geser dan kembali ke ukuran awal. Pastikan cetakan tidak ikut berubah. |
| F04 · `administrasi.html` 8543, 8652 dan `shared-cocurricular-autofill.js` 142–201 | [S14](S14.md), P05, A48 | Sarankan kokurikuler dari katalog dan kata kunci. Isi hanya kolom kosong. Uji data setengah terisi, tanpa kecocokan dan pilihan manual. |
| F05 · `superadmin.html` 5942–5943, 5958 | [S15](S15.md), P10 | Impor dan ekspor satu atau beberapa versi master. Uji ID ganda, versi lama yang tetap utuh dan ekspor kandidat publikasi tanpa menerbitkannya. |
| F06 · `kelas_admin.curriculumOverrides` | [S15](S15.md), S14 | Pisahkan perubahan pengguna dari master. Uji pembaruan master dengan perubahan lokal yang masih berlaku. Telusuri 172 dokumen berisi perubahan dari 423 yang memiliki bidang itu. |
| F07 · `SKEMA-DATA.md` 151 dan `kelas_admin_sections` | [S16](S16.md), S17 | Petakan `promes1004` (68) serta `learning2` (1). Uji kalender, `planSnapshot`, `weekly`, `lockedAt` dan versi terkunci. Pastikan perubahan jadwal tidak menimpa versi yang disahkan. |
| F08 · `attendance_history`, pembuat paket 1029–1066 | [S18](S18.md), K17–K20 | Pisahkan presensi aktif dari riwayat koreksi. Uji dua koreksi pada kelas dan tanggal sama, kondisi sebelum dan sesudah, serta data awal yang tidak lengkap. |
| F09 · `edunexa-tambal-tanggal.js` 105–126 | [S19](S19.md), P16–P17 | Selaraskan tanggal sampul, durasi dan menit tiap tahap. Pertahankan isi kegiatan. Tolak nomor pertemuan ganda tanpa menyimpan perubahan sebagian. |
| F10 · tutorial 488 | [S19](S19.md), P17 | Bedakan PjBL, Inkuiri/Discovery, Problem Solving dan Game Based Learning. Uji pilihan setiap model, penyimpanan ulang serta model lama yang tidak dikenal. |
| F11 · `kelas_admin_index` dan `modul_konten` | [S20](S20.md), P20–P21, P36 | Cocokkan dokumen induk, jenis dan ID item. Uji indeks tanpa isi, isi tanpa indeks, ID berulang dan satu objek hilang. Jangan menandai selisih sebagai penghapusan otomatis. |
| F12 · `bank-soal.html` 1518–1530 dan `edunexa-module-index.js` 284–297 | [S28](S28.md), S27, P35 | Tolak penghapusan jika jurnal pelaksanaan ada meski belum ada jawaban. Uji pelepasan referensi dalam satu transaksi. Jika pembersihan objek tertunda, tampilkan peringatan dan sediakan percobaan ulang. |
| F13 · tutorial 535–536 | [S28](S28.md), S27, P31, P34 | Tempatkan skor pada akhir setiap soal. Uji soal panjang, pergantian halaman dan kesesuaian skor cetak dengan paket terbit. |
| F14 · `SKEMA-DATA.md` 137–138 | [S35](S35.md), S02 | Petakan `admin_action_requests` jika dapat dibuktikan. Bedakan daftar kosong, akses ditolak dan sumber tidak tersedia. Uji pengajuan, status, tindakan berulang dan hak administrator. |
| F15 · `edunexa-integrity-ui.mjs` 31–33 dan `edunexa-integrity-audit.mjs` 59–62 | [S37](S37.md), A58 | Ekspor dan bandingkan dua rekaman audit JSON. Pastikan lingkup sekolah, periode dan mapel sama. Bedakan tanggal atau mapel hilang dari pembacaan parsial. |
| F16 · pembuat paket 1537–1583 | [S37](S37.md), S34 | Bedakan ringkasan dari rincian aktivitas. Uji 44, 45 dan 46 hari, pengarsipan periode lama serta pembacaan ulang. Jangan menghitung rincian dua kali. |
| F17 · `administrasi.html` 5443–5444, `arsip-tahun-ajaran.html` 220 dan `edunexa-monitor-instansi.js` 1075 | [S37](S37.md), S12 | Rujukan ke `pemulihan-data.html` dan `lihat-dokumen.html` terlihat. Kedua halaman belum ditemukan. Tetapkan usulan untuk pratinjau, pemulihan selektif, konflik versi dan akses ditolak. |
| F18 · `riwayatModulTerhapus` dan `riwayatSoalTerhapus` | [S37](S37.md), S20 | Bedakan 2.396 catatan penghapusan modul dan 82 catatan soal dari isi yang dapat dipulihkan. Uji pemulihan selektif, isi hilang dan dokumen pengganti yang lebih baru. |

## Integrasi dan syarat selesai

- [x] LOKAL. Pastikan sumber yang masih diperlukan telah ditelaah. Jika ada sumber yang masih dapat ditelusuri hanya di komputer asal, pertahankan status Lanjut.
- [x] LOKAL. Catat lingkup penelusuran dan batas bukti. Jangan menyimpulkan 69 dokumen hilang dari nama varian saja. Hasil awal menunjukkan 276 daftar notulen kelas dan 18 bidang saldo awal kosong. Bedakan keduanya dari 59 notulen sekolah.
- [x] CLOUD. Gabungkan enam keluaran. Pasangkan setiap tindakan dengan aturan, contoh dan uji. Catat jumlah tindakan terpetakan, ganda, di luar cakupan dan belum terbukti.
- [x] CLOUD. Jika sumber tidak tersedia, tulis batas bukti, keputusan yang diperlukan, alternatif dan pemilik. Jangan mengarang perilaku. Simpan keputusan yang masih menghambat spesifikasi dengan status Terblokir.
- [x] CLOUD. Integrator memperbarui kartu S terkait. Tambahkan tautan ke rincian, prasyarat, kasus uji dan pemilik. Pertahankan satu pemilik untuk setiap ID audit.
- [x] CLOUD. Jika perlu ID audit baru, selaraskan tabel, indeks, jumlah, kartu dan pemeriksa. Bedakan hitungan awal dari hasil terbaru.
- [x] CLOUD. Minta agen C menjelaskan ulang alur dari repo saja setelah integrasi. Pastikan seluruh F01–F18 dan temuan tambahan memiliki hasil yang dapat diuji.
- [x] CLOUD. Jalankan `node docs/rencana-agen/periksa.mjs`, perintah kartu ini dan `git diff --check`. Tinjau pula berkas baru.
- [x] CLOUD. Simpan revisi, cakupan, pengecualian, uji dan sisa pekerjaan di `docs/rencana-agen/bukti/PRE-01.md`. Perbarui [status](../status.md). Jangan menyertakan bahan privat.

PRE-01 lulus jika semua kebutuhan yang masih memerlukan sumber spesifikasi lokal sudah ditangani. Pastikan agen dapat menulis uji dari repo saja. Cantumkan kebutuhan data lokal yang masih terbuka untuk PRE-02. Hentikan sesi setelah serah terima. Jangan hapus sumber atau lanjutkan migrasi.
