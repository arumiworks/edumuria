# PRE-02 · Rekonsiliasi data

[Kartu PRE-02](../sesi/PRE-02.md) · [Status](../status.md) · [Kontrak migrasi](../migrasi-data.md)

21 Desember 2026 · Terblokir. Revisi awal `c424e7f`. Hasil disimpan pada `codex/edumuria-cloud-ready`. PRE-01 lulus pada lingkup spesifikasi. PRE-03 tetap menunggu.

Tiga subagen bekerja paralel. A memeriksa siswa dan akun. B memeriksa modul, soal dan berkas. C memeriksa aktivitas, presensi dan kurikulum. Integrator memadukan bukti, melakukan pembacaan tujuan dan menguji alat simulasi. Lingkup pelaksanaan memakai ekstrak lokal yang tersedia dan pembacaan tujuan pada 21 Desember 2026.

## Inventaris sumber

Pemeriksa lokal membaca 47.114 dokumen dalam 30 koleksi Firestore, tujuh kelompok RTDB pusat dan 192 berkas RTDB di 151 direktori instansi. Salinan pembanding cocok byte demi byte untuk 30 berkas Firestore dan 192 berkas RTDB per instansi. Hitung keduanya sebagai salinan sumber yang sama. Inventaris membaca profil pengguna dari salinan yang menyaring kredensial.

Pemeriksa menelusuri 14.566.629 simpul nilai dalam JSON Firestore, termasuk wadah dan 172.711 nilai `null`. Pemeriksa menemukan 24.474 berkas fisik di direktori modul. Satuan berkas, dokumen, baris roster, entri indeks dan peristiwa berbeda. Jangan jumlahkan satuan itu.

Delapan koleksi yang tercatat tanpa bukti isi masih terbuka. Ekstrak ini juga belum membuktikan kelengkapan subkoleksi, media lain atau semua ekspor yang pernah dibuat. [Peta data](../data.md#sumber-lain-dan-rekonsiliasi)

## Hasil per jalur

| Kelompok | Hasil yang terbukti | Syarat yang masih terbuka |
|---|---|---|
| A · 9.248 baris roster | Firestore memuat 9.153 ID dari aturan impor lama. Semua 137.295 nilai hasil pemetaan yang dipilih cocok pada 15 bidang per siswa. Ada 95 baris sumber di luar saringan lama, termasuk 29 berstatus aktif menurut aturan itu | Buktikan penempatan dan hubungan identitas untuk 95 baris. Cocokkan bidang asli lengkap. Putuskan 21 benturan lintas kelas, 73 calon penempatan dan satu baris tanpa NIS atau NISN. [Bukti A](../rekonsiliasi/siswa-akun.md) |
| A · 915 profil historis | Firestore memuat 889 dokumen dengan ID dan empat bidang inti yang cocok. Satu dokumen tambahan dipertahankan. Firebase Auth utama memuat 889 akun. Sebanyak 888 UID cocok dengan ID dari aturan impor lama dan satu akun memiliki UID di luar himpunan itu | Selesaikan 16 profil tanpa pasangan yang terbukti dan satu perbedaan instansi. Telusuri satu calon ID tanpa pasangan di Auth tanpa mengaktifkan akun. Buktikan seluruh bidang, riwayat peran dan hubungan. [Bukti A](../rekonsiliasi/siswa-akun.md) |
| B · 24.480 metadata modul dan soal | Dari 24.479 isi yang dapat dibaca, 24.471 lolos pemeriksaan gabungan terhadap metadata lokal. Delapan RPM memiliki selisih versi atau isi. Satu RPM belum memiliki isi asal | Pulihkan isi asli untuk RPM yang hilang dan putuskan delapan versi. Mockup memakai data rekaan. Rekaman asli yang hilang tetap terbuka. [Bukti B](../rekonsiliasi/modul-soal.md) · [Mockup RPM](../../../tests/PRE-02/b/mockup-rpm.md) |
| B · 16.433 entri indeks dan 9.721 pengesahan | 16.058 entri cocok dengan metadata menurut aturan pembanding. Ada 375 selisih. Jumlah pengesahan sumber terverifikasi | Selesaikan selisih berdasarkan induk, jenis, tahun dan versi. Pertahankan 2.396 penanda hapus modul dan 82 penanda hapus soal. Buktikan berkas final dan hubungan persetujuan. [Bukti B](../rekonsiliasi/modul-soal.md) |
| C · 69.231 peristiwa aktivitas | Ekstrak memuat 69.230 peristiwa sekolah dan satu peristiwa uji. Aturan lama menempatkan 8.260 rincian di paket dan menyisakan 60.970 rincian di luar batas 45 tanggal aktif pada 107 sekolah | Baca kembali seluruh rincian di tujuan Firestore. Pastikan satu peristiwa uji tetap terpisah. [Bukti C](../rekonsiliasi/aktivitas-kurikulum.md) |
| C · Presensi, kurikulum dan administrasi | Audit membaca 4.447 riwayat presensi, 172 dokumen perubahan kurikulum terisi dan 68 Promes terkunci. Audit menemukan 132 riwayat tanpa bagian aktif yang memiliki tautan balik dari koreksi | Buktikan isi, urutan, hubungan dan versi melalui pembacaan ulang. Buktikan akses riwayat dan pemulihan periode. [Bukti C](../rekonsiliasi/aktivitas-kurikulum.md) |

Tidak ada penulisan data nyata pada PRE-02. Total penambahan, pelengkapan, penyimpanan riwayat baru dan penautan duplikat yang diterapkan adalah nol. Pembacaan 15 bidang siswa dan empat bidang profil belum memenuhi kecocokan utuh. Jumlah akhir rekaman cocok utuh dan rekaman tersisa untuk seluruh sumber belum terbukti.

## Pembacaan tujuan dan batas penerapan

| Pemeriksaan | Bukti | Batas |
|---|---|---|
| Firestore `edumuriaapp`, `default` | Enterprise, Firestore Native. Pembacaan pada 06.57 UTC menemukan 18.513 dokumen pada 18 koleksi tingkat atas. Jumlah `students` 9.153, `users` 890 dan `institutions` 168 | Hitungan tingkat atas berlaku untuk waktu pembanding. Pembandingan nilai siswa dan pengguna menyusul pada 07.00 UTC dengan daftar bidang terbatas |
| R2 `edumuria-assets` | Daftar 25 halaman selesai. Ada 24.984 objek, terdiri dari 24.479 isi modul atau soal, 113 indeks, 337 objek data sekolah dan 55 logo. URL `r2.dev` nonaktif. Daftar domain khusus kosong | 113 indeks terbuka. Seluruh 23.311 rujukan RPM dan 1.168 rujukan soal unik serta memiliki objek. Pemeriksaan isi setiap objek dan kesetaraan terhadap sumber masih terbuka |
| Paket sekolah R2 | Seluruh 168 paket utama, 168 arsip dan satu ringkasan global dapat dibuka. Paket utama memuat 9.153 siswa dan 31.453 catatan presensi. Arsip memuat 9.721 pengesahan dan ringkasan dari 69.230 peristiwa | Hanya 8.260 peristiwa tersedia sebagai rincian. Sebanyak 60.970 peristiwa pada 107 sekolah masih hanya terwakili dalam ringkasan. Bukti isi tingkat bidang, versi pengesahan dan relasi tujuan masih terbuka |
| Firebase Auth utama | Pembacaan memakai proyeksi UID dan status nonaktif. Tidak ada akun yang berstatus dinonaktifkan pada 889 hasil yang dibaca | Identitas Firebase Auth terpisah dari profil dan keputusan izin sekolah |
| Aturan Firestore aktif | Isi aturan aktif cocok dengan `firestore.rules`. Aturan `students` masih memberi akses langsung kepada akun yang disetujui tanpa syarat kecocokan sekolah pada aturan koleksi itu | Kontrak meminta akses melalui Hono dengan pembatasan sekolah dan peran. Hono pada revisi ini belum melayani seluruh jenis riwayat PRE-02 |

Belum ada bukti cadangan tujuan yang dapat dipulihkan ke lingkungan privat terisolasi. Perlindungan tujuan dan keputusan sumber juga belum memenuhi kontrak. Jika keduanya siap, minta izin khusus sesuai cakupan sumber dan tujuan sebelum menjalankan penulisan nyata. [Urutan integrator](../migrasi-data.md#urutan-pelaksanaan-integrator)

## Cara mengulang

```sh
node scripts/rekonsiliasi/inventory.mjs ../edunexa-clone-data/data
npm run test:pre02
npm run plan -- PRE-02
```

Perintah pertama membaca sumber lokal dan menampilkan hitungan agregat. Tiga laporan jalur mencatat perintah sumber yang lebih rinci. Gunakan Firestore REST dengan daftar koleksi, agregasi `count` dan pembacaan dokumen berhalaman pada waktu pembanding tetap. Gunakan daftar objek R2 dengan kursor sampai habis dan periksa domain pada konfigurasi bucket.

Untuk siswa, proyeksi membandingkan `nis`, `nisn`, `nama`, `kelas`, `jenisKelamin`, `tanggalLahir`, `tempatLahir`, `agama`, `namaWali`, `telepon`, `alamat`, `npsn`, `namaSekolah`, `academicYear` dan `status`. Untuk pengguna, proyeksi membandingkan `uid`, `legacyUsername`, `npsn` dan `approvalStatus`. Gunakan pemetaan impor lama untuk membentuk nilai pembanding tanpa menjalankan impor.

| Perintah | Hasil uji |
|---|---|
| `npm run test:pre02` | 19 uji lulus. A 3, B 6, C 4 dan integrasi 6 |
| `npm run verify` | Pemeriksa rencana, lint, typecheck Worker, 26 uji bawaan, build dan kemasan Wrangler lulus di salinan indeks Git. Uji memakai konfigurasi rekaan dan Node.js 26.8.1. Ada peringatan lint lama dan ukuran bundel |
| `git diff --cached --check` | Lulus. Tinjauan penambahan memeriksa pola kredensial, identitas dan alamat objek privat |

`scripts/rekonsiliasi/plan.mjs` membandingkan versi rekaman dari daftar yang sudah dipetakan. Perencana menahan konflik, induk hilang, rujukan lintas sekolah dan bidang kredensial yang dikenali. `rehearsal.mjs` memakai tujuan dalam memori. Simulasi menjadi perilaku baku. Dengan data rekaan, uji memeriksa rujukan setelah unggah, pemeriksaan isi, pengulangan dan pemulihan ke tujuan kosong.

Alat ini belum memiliki pemetaan privat lengkap atau penulis untuk Firestore dan R2. Ia belum menerapkan skema aktif, pemecahan dokumen besar, cadangan tujuan nyata atau penerapan ulang setelah proses terputus. Uji penolakan Hono memakai layanan tiruan.

Untuk membatalkan perubahan repo, tinjau commit PRE-02 dan gunakan `git revert` pada commit itu. Data asli dan layanan tetap tersedia untuk rekonsiliasi lanjutan. Pekerjaan lanjutan memakai ID PRE-02 sampai bukti seluruh sumber lengkap.
