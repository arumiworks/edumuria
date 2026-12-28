# S00 · Uji login produksi hanya baca

**S00 tetap Lanjut. Jangan nyatakan S00 lulus. Jangan mulai S01.**

Tanggal 28 Desember 2026. Uji berjalan pada revisi produksi `1be9b2f7df294b4cae23aaed9884b0e52f229d35`. Cabang kemudian dipindahkan ke `main` `0ec1231b35b8dfb1b50c957dda0bcbaa8ce5749d`. Cabang `cursor/s00-login-produksi-eaef`.

Nama secret `username_uji` dan `password_uji` ada di lingkungan. Nilai tidak dicatat. Nama secret Worker: `FIREBASE_SERVICE_ACCOUNT`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_DATABASE_ID`, dan `CRON_PUSH_SECRET`. Nilai tidak dicatat.

## Hasil uji

Pemeriksaan sekitar 16:09 WIB. `GET /api/health` HTTP 200. Revisi produksi `1be9b2f7df294b4cae23aaed9884b0e52f229d35`. `GET /` HTTP 200. `POST /api/data` tanpa sesi HTTP 401.

Formulir login tampil. Firebase Auth menerima kredensial. Permintaan Auth HTTP 200. `POST /api/data` dengan sesi HTTP 503. Pesan: `Layanan belum dapat memproses permintaan.`

Aplikasi menampilkan layar lengkapi pendaftaran karena profil tidak terbaca. Tombol aktivasi pengelola utama tidak tampil. Formulir pendaftaran tidak dikirim. Keluar mengembalikan layar login.

Tidak ada permintaan tulis data. Identitas siswa tidak dibaca. Tangkapan layar tidak dibuat.

Hanya satu akun uji tersedia. Ganti akun tidak dijalankan. Peran akun tidak terbaca karena `/api/data` gagal. Uji lintas sekolah tetap terbuka.

Login produksi hanya baca: Firebase Auth lulus. Dasbor tidak terbuka. Sisa risiko: `/api/data` HTTP 503.

Ganti akun: tertunda. Hanya satu akun uji.

Baca lintas sekolah: tertunda. Peran akun tidak terbaca.

Akses klien Firestore tidak ditutup. Proyek Pages `edumuria` tidak ada. Pemilik menghapusnya lewat web. Agen tidak menghapus Pages. Data sekolah tidak ditulis. `pre02:daily` tidak dijalankan.

S00 tetap Lanjut. Jangan nyatakan S00 lulus. Jangan mulai S01.
