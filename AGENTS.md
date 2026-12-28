# EduMuria

Baca [status](docs/rencana-agen/status.md), [temuan audit](docs/rencana-agen/temuan.md), [prosedur](docs/rencana-agen/prosedur.md), dan [keputusan cloud](docs/rencana-agen/cloud.md) sebelum mulai. Jangan andalkan percakapan lama.

Urutan sesi adalah PRE-01 -> PRE-02 -> PRE-03 -> [S00](docs/rencana-agen/bukti/S00.md) -> S01–S38. Jalankan `npm run plan` dengan ID sesi yang dikerjakan. Catatan cabang aktif, nomor PR, dan revisi `main` terbaru hanya ada di [status](docs/rencana-agen/status.md).

## Aturan tetap

- Ambil `main` terbaru. Jika PR S00 masih terbuka, lanjutkan dari cabang PR tersebut.
- Kerjakan satu sesi per percakapan dan simpan hasil serta pekerjaan tersisa di repo.
- Gunakan tiga subagen paralel dengan hak edit terpisah dan satu integrator untuk sesi bernomor (PRE-01 sampai S38). Untuk tugas pemeliharaan kecil pada satu area di bawah 10 berkas, subagen paralel bersifat opsional.
- Batasi konteks gabungan di bawah 400.000 token.
- Gunakan [simple-indonesia](.agents/skills/simple-indonesia/SKILL.md) untuk dokumentasi dan teks antarmuka. Jika Anda membangun atau merapikan antarmuka, gunakan [deslop-ui](.agents/skills/deslop-ui/SKILL.md).
- Jangan jalankan `npm run pre02:daily` di luar jadwal tanpa izin.
- Jangan tulis data sekolah atau ubah data produksi. Kartu tugas tidak memberi izin mengubah data produksi.
- Jangan nyatakan PRE-03 lulus sebelum isi dan pemulihan lengkap.
- Jangan nyatakan S00 lulus hanya karena penggabungan atau sebelum syarat pada [serah terima S00](docs/rencana-agen/bukti/S00.md) dan PRE-03 terpenuhi.
- Jangan gabungkan PR jika CI belum hijau. Penggabungan ke `main` merilis Worker secara otomatis.
- Jangan tutup akses klien Firestore.
- Jangan buat ulang Cloudflare Pages dan jangan jalankan alur Pages lama. Proyek Pages `edumuria` dihapus pemilik lewat web.
- Jangan hapus Worker, R2, Firestore, atau Firebase Auth.
- Jangan mulai S01–S38 sebelum PRE-03 dan S00 lulus.
- Jangan buat tangkapan layar, video, pratinjau layar, preview deploy, atau preview desain. Agen tetap boleh merapikan tampilan di kode.
- Gunakan salinan GitHub bersih dan layanan yang diizinkan sejak PRE-03. Hanya pekerjaan LOKAL pada PRE-01 dan PRE-02 yang membutuhkan sumber pembanding asal dengan hasil agregat tanpa identitas.
- Jangan periksa ulang visibilitas GitHub, salin data siswa ke repo, tampilkan nilai secret, atau jalankan skrip migrasi lama.
