# PRE-03-C · Konfigurasi, dependensi dan jalur agen

28 Desember 2026. Revisi kontrak `f5ccd4717c8847240245b20cdbe22cc230c9b654`. Cabang tugas `cursor/pre03-c-6e36`. Status Lanjut. CLOUD. Subagen C hanya mengubah berkas ini dan `tests/PRE-03/c/`. Tidak ada PR.

SHA (penanda revisi Git) `main` adalah `01fe7f2d49f47207291c9f14d700cfa4fa437fe6`. SHA cabang `codex/edumuria-cloud-ready` adalah `30724b319f89d376231ec85113b35efe8fe3472e`. Commit kontrak menggabungkan kedua induk itu.

Saat S00, pertahankan tiga hasil dari `main`. Berkas `.agents/environment.json` identik dengan `main` dan tidak ada di cabang kerja lama. Fungsi `trimEnv` pada `src/lib/firebase.ts` berasal dari `main`. Jalur Hono tanpa Firestore klien berasal dari cabang kerja. Berkas `.github/workflows/deploy-cloudflare.yml` identik dengan `main` dan merilis Worker.

Dua commit `main` pada audit awal menyentuh berkas lingkungan agen. Commit `e4d16d9` menambah berkas itu. Commit gabungan `dc93ab2` membawa berkas yang sama. Isi SHA kontrak sama dengan `main`.

## Dependensi

`package.json` dan `package-lock.json` tidak memuat paket `file:`.

Kunci mengunduh 504 paket dari `registry.npmjs.org`.

Vite dan Wrangler memakai jalur di dalam repo.

Skrip `build`, `test` dan `verify` tidak memanggil `scripts/migrate/`.

## Rujukan historis

Rujukan historis tetap ada di dokumen rencana, tes PRE-02 lokal, dan skrip migrasi.

Jika `CI` terisi atau akar lama bukan jalur absolut, `scripts/migrate/legacy-input.mjs` menolak jalan.

Alur rilis `main` masih memanggil `scripts/migrate/deploy-firestore-rules.mjs` untuk aturan Firestore. Itu bukan langkah build atau tes.

## Nama konfigurasi

Daftar secret GitHub tidak terbaca dari sesi ini. Pencocokan memakai nama pada [cloud.md](../cloud.md) dan berkas alur. Nilai tidak dibaca.

Acuan awal memuat 10 secret dan dua variabel. Tujuh nama itu adalah konfigurasi publik Vite. Nama lain adalah akun layanan Firebase, token Cloudflare, dan ID akun Cloudflare. Variabel `VITE_FIREBASE_DATABASE_ID` bernilai nama basis data `default`.

Pada proses mesin ini, nama `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, dan `FIREBASE_SERVICE_ACCOUNT` tidak ada. Nama `VITE_FIREBASE_PROJECT_ID` dan `VITE_FIREBASE_DATABASE_ID` ada.

## Worker, Pages, pengingat dan Gemini

Desain Worker memakai binding `EDUMURIA_BUCKET` dan `NOTICE_LIMIT`. Kode membaca `RELEASE_SHA`. `wrangler.toml` tidak memasang nama itu. Setelah merge PR 4, CI rilis memasang `RELEASE_SHA` lewat `--var`. Health produksi mengembalikan revisi `7049645`.

`CLOUDFLARE_PAGES_PROJECT` masih menjadi cadangan nama Worker. Folder `functions/api/` masih ada.

Alur pengingat harian di `main` tidak punya jadwal. Job itu hanya menulis bahwa pengingat nonaktif sampai S35. Kiriman terakhir yang terjadwal, run `52195894184` pada 28 Desember 2026 pukul 07:34 WIB, melewati kiriman karena `SITE_URL` dan `CRON_SECRET` kosong. Itu catatan historis. Jangan mengaktifkan `EDUMURIA_SITE_URL` untuk mengirim pengingat. Tahan pengingat sampai S35. Jadwalkan `VITE_FIREBASE_VAPID_KEY` pada S35.

Kunci Gemini tinggal di memori tab. Keluar akun menghapus kunci. Profil selalu mengosongkan `geminiApiKey`. Tidak ada kunci bersama di Worker.

Alur PRE-02 harian ada di `main` setelah PR 4. GitHub Actions mencatat 0 run alur itu pada 28 Desember 2026 sekitar 14:15 WIB.

C1 membandingkan SHA `main`, cabang kerja, dan kontrak. Hasil Lulus. S00 harus menjaga tiga hasil `main`.

C2 mencari jalur absolut, paket `file:`, dan muatan di luar repo. Hasil Lulus. Skrip migrasi dan tes PRE-02 lokal masih merujuk sumber lama.

C3 memisahkan rujukan historis dari dependensi aktif. Hasil Lulus. Rilis aturan Firestore masih memakai `scripts/migrate/`.

C4 mencocokkan nama konfigurasi tanpa membaca nilai. Hasil Tertunda. Daftar secret GitHub ditolak dengan HTTP 403.

C5 menguji pemindai dengan `node --test tests/PRE-03/c/*.test.mjs`. Hasil Lulus. Pemindai menandai jalur wajib. Pemindai mengabaikan kutipan historis.

Lingkungan memakai Node pada mesin cloud ini. Tes memakai data rekaan. Tidak ada unggah, rilis, atau pembacaan nilai rahasia.

Untuk membatalkan, hapus `docs/rencana-agen/bukti/PRE-03-C.md` dan folder `tests/PRE-03/c/`. Jangan ubah pekerjaan pengguna lain.

Syarat rilis S00 belum terpenuhi. Tidak ada perubahan jarak jauh dari subagen C.

PRE-03-C CLOUD. Sumber GitHub pada SHA kontrak. Ketergantungan lokal yang tersisa adalah skrip migrasi lama dan tes PRE-02 lokal. Build dan tes produk tidak membutuhkannya. Ulangi dengan perintah tes C5.

Percakapan baru: `node --test tests/PRE-03/c/*.test.mjs`.
