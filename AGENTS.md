# EduMuria

Baca [status](docs/rencana-agen/status.md), [temuan audit](docs/rencana-agen/temuan.md), [prosedur](docs/rencana-agen/prosedur.md) dan [keputusan cloud](docs/rencana-agen/cloud.md). Urutannya PRE-01 → PRE-02 → PRE-03 → [S00](docs/rencana-agen/bukti/S00.md) → S01–S38. Jalankan `npm run plan` dengan ID sesi yang sedang dikerjakan.

Ambil `main` terbaru. Jika PR S00 masih terbuka, lanjutkan dari cabang PR itu. Jangan mulai S00 dari `main` saja jika cabang S00 sudah ada. PR [4](https://github.com/arumiworks/edumuria/pull/4) masuk `main` pada revisi `7049645`. Jangan menjalankan alur Pages lama.

## Kondisi kerja saat ini

Bagian ini berlaku untuk setiap agen. Jangan andalkan percakapan lama.

PRE-03 berstatus Lanjut. Isi dan pemulihan belum lengkap. Antrean harian Firestore tetap berjalan sesuai kuota. Jangan jalankan `pre02:daily` di luar jadwal tanpa izin. Jangan tulis data sekolah.

S00 berstatus Lanjut. Pemilik mengizinkan S00 mulai di cabang sebelum PRE-03 lulus. PR [13](https://github.com/arumiworks/edumuria/pull/13) masuk `main` pada revisi `0ec1231b35b8dfb1b50c957dda0bcbaa8ce5749d`. Cabang kerja saat ini adalah `cursor/s00-login-produksi-eaef`. Ambil `main` terbaru. Jika PR S00 masih terbuka, agen berikutnya membaca berkas pada cabang PR itu. Lanjutkan sisa kotak centang pada [serah terima S00](docs/rencana-agen/bukti/S00.md). Hasil login produksi ada di [uji login](docs/rencana-agen/bukti/S00-login.md).

Jangan nyatakan PRE-03 lulus sebelum isi dan pemulihan lengkap. Jangan nyatakan S00 lulus hanya karena merge. Jangan nyatakan S00 lulus sebelum syarat di S00.md terpenuhi. Setelah pekerjaan PR selesai dan CI hijau, gabungkan PR ke `main`. Jangan gabungkan jika CI belum hijau. Merge ke `main` merilis Worker. Jangan tutup akses klien Firestore. Proyek Pages `edumuria` tidak ada. Pemilik menghapusnya lewat web. Jangan buat ulang Pages. Jangan hapus Worker. Jangan mulai S01–S38.

Kerjakan satu sesi per percakapan. Gunakan tiga subagen paralel dengan hak edit terpisah dan satu integrator. Gunakan [simple-indonesia](.agents/skills/simple-indonesia/SKILL.md). Jika Anda membangun atau merapikan antarmuka, gunakan [deslop-ui](.agents/skills/deslop-ui/SKILL.md). Batasi konteks gabungan di bawah 400.000 token. Simpan hasil dan pekerjaan tersisa di repo.

Jangan buat tangkapan layar atau video pada pekerjaan apa pun di repo ini. Jangan buat pratinjau layar, preview deploy, atau preview desain. Agen tetap boleh merapikan tampilan di kode.

Hanya pekerjaan LOKAL pada PRE-01 dan PRE-02 yang memerlukan sumber pembanding asal. Gunakan hasil agregat tanpa identitas. Sejak PRE-03, gunakan salinan GitHub bersih dan layanan yang diizinkan. Jangan melihat ulang visibilitas GitHub, menyalin data siswa ke repo, menampilkan nilai secret atau menjalankan skrip migrasi lama. Kartu tugas tidak memberi izin mengubah data produksi.
