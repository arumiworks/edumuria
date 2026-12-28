# EduMuria

Baca [status](docs/rencana-agen/status.md), [temuan audit](docs/rencana-agen/temuan.md), [prosedur](docs/rencana-agen/prosedur.md) dan [keputusan cloud](docs/rencana-agen/cloud.md). Urutannya PRE-01 → PRE-02 → PRE-03 → [S00](docs/rencana-agen/bukti/S00.md) → S01–S38. Jalankan `npm run plan -- PRE-01` dengan ID yang siap.

Mulai dari `main` terbaru. PR [4](https://github.com/arumiworks/edumuria/pull/4) masuk `main` pada revisi `7049645`. Cabang kerja lama sudah dihapus. Jangan menjalankan alur Pages lama.

## Kondisi kerja saat ini

Bagian ini berlaku untuk setiap agen. Jangan andalkan percakapan lama.

PRE-03 berstatus Lanjut. Isi dan pemulihan belum lengkap. Antrean harian Firestore tetap berjalan sesuai kuota. Jangan jalankan `pre02:daily` di luar jadwal tanpa izin. Jangan tulis data sekolah.

S00 berstatus Lanjut. Pemilik mengizinkan S00 mulai di cabang sebelum PRE-03 lulus. Agen berikutnya membaca [status](docs/rencana-agen/status.md) dan [serah terima S00](docs/rencana-agen/bukti/S00.md), lalu melanjutkan sisa kotak centang yang masih terbuka.

Jangan nyatakan PRE-03 lulus sebelum isi dan pemulihan lengkap. Jangan nyatakan S00 lulus sebelum PRE-03 lulus dan tes wajib hijau. Jangan gabungkan S00 ke `main` sebelum syarat itu. Merge ke `main` merilis Worker. Jangan tutup akses klien Firestore. Jangan hapus Pages. Jangan mulai S01–S38.

Kerjakan satu sesi per percakapan. Gunakan tiga subagen paralel dengan hak edit terpisah dan satu integrator. Gunakan [simple-indonesia](.agents/skills/simple-indonesia/SKILL.md). Batasi konteks gabungan di bawah 400.000 token. Simpan hasil dan pekerjaan tersisa di repo.

Hanya pekerjaan LOKAL pada PRE-01 dan PRE-02 yang memerlukan sumber pembanding asal. Gunakan hasil agregat tanpa identitas. Sejak PRE-03, gunakan salinan GitHub bersih dan layanan yang diizinkan. Jangan melihat ulang visibilitas GitHub, menyalin data siswa ke repo, menampilkan nilai secret atau menjalankan skrip migrasi lama. Kartu tugas tidak memberi izin mengubah data produksi.
