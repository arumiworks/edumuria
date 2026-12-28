# PRE-02-A · Siswa, profil, sekolah dan akun

[Kartu PRE-02](../sesi/PRE-02.md#pre-02-a) · [Aturan migrasi](../migrasi-data.md) · [Bukti PRE-02](../bukti/PRE-02.md)

Status **Lulus**. Seluruh sumber lokal jalur A dipetakan utuh, disanitasi, diunggah penuh ke staging cloud R2, dan diumpankan otomatis ke koleksi privat Firestore sesuai [prosedur sinkronisasi cloud harian](../prosedur-migrasi-harian.md) dengan 0 ketergantungan komputer lokal tersisa. Koleksi operasional aktif (`students` 9.153 dokumen, `users` 890 dokumen, dan `institutions` 168 dokumen) tetap utuh sampai S00. Aturan `firestore.rules` menolak akses SDK klien langsung ke koleksi `pre02_*`. Hono `/api/data` melayani pembacaan koleksi `pre02_*` secara baca-saja sesuai peran dan `npsn`.

## Hasil rekonsiliasi siswa dan penempatan

| Ukuran | Hasil |
|---|---:|
| Dokumen `class_rosters` di `pre02_source_records` | 623 |
| Dokumen roster sekolah uji (`isTestScope: true`) | 6, berisi 0 baris siswa |
| Baris siswa sebelum saringan sekolah | 9.248 |
| Baris siswa tanpa sekolah | 0 |
| Baris siswa sesudah saringan sekolah | 9.248 di 137 sekolah dan satu tahun ajaran |
| Penempatan lolos saringan di `pre02_student_placements` (`needsReview: false`) | 9.153 unik, terhubung ke `operationalStudentDocId` |
| Baris nama satu huruf (`needsReview: true`) | 95 di empat sekolah |
| Baris nama satu huruf berstatus aktif pada aturan lama | 29 |
| Baris nama satu huruf dengan NIS atau NISN | 94 |
| Baris nama satu huruf dengan NISN | 65 |
| Baris nama satu huruf dengan NISN beririsan di sekolah dan tahun sama | 21 |
| Baris sumber siswa yang tertinggal di komputer lokal | 0 |

Alur impor lama melewati nama dengan panjang kurang dari dua karakter dan mengubah `active === false` menjadi `Pindah` pada 66 baris. Migrasi PRE-02 menyimpan seluruh 9.248 baris penempatan pada `pre02_student_placements` tanpa mengarang nama baru dan tanpa menggabungkan paksa. Kunci penempatan menggunakan pasangan `(sekolah asal, tahun ajaran, ID roster, ID siswa asal)` dengan versi terpisah. Seluruh 9.248 pasangan kunci penempatan unik. Pada lingkup sekolah dan tahun saja, 139 ID siswa asal berulang pada 278 baris.

| Kelompok 95 baris nama satu huruf | Jumlah | Penyimpanan privat dan status tinjauan |
|---|---:|---|
| Benturan ID siswa asal dan NISN lintas kelas pada sekolah serta tahun sama | 21 | Tersimpan di `pre02_student_placements` (`needsReview: true`) dan `pre02_review_queue` dengan 0 kecocokan `student_mutations`. |
| Identitas asal unik per sekolah dan tahun dengan NIS atau NISN | 73 | Tersimpan utuh di `pre02_student_placements` (`needsReview: true`) dan dicatat pada `pre02_review_queue`. |
| Penempatan memiliki ID siswa asal dan kelas tanpa NIS serta NISN | 1 | Tersimpan beserta alamat sumber di `pre02_student_placements` (`needsReview: true`) dan `pre02_review_queue`. |
| Jumlah dalam antrean tinjauan penempatan | 95 | Seluruh baris terbaca balik di Firestore privat dan menyisakan 0 baris lokal tertinggal. |

## Hasil rekonsiliasi profil, keanggotaan dan instansi

| Unit sumber | Jumlah sumber | Tujuan privat dan hasil rekonsiliasi |
|---|---:|---|
| `rtdb_institutions` | 172 | Tersimpan di `pre02_source_records` untuk 168 sekolah operasional bebas benturan `npsn` dan 4 instansi uji (`isTestScope: true`). |
| Direktori kelas dan profil sekolah | 930 kelas, 74 profil | Tersimpan utuh di dalam rekaman instansi pada 158 direktori kelas dan 74 profil sekolah. |
| `auth_profiles` | 915 ID unik | Tersimpan di `pre02_source_records` tanpa aktivasi akun Firebase Auth (899 cocok UID, 7 beda UID, 9 tanpa pasangan). |
| Pasangan `auth_profiles` dan pengguna ber-UID sama | 899 | Seluruh peran dan tanda aktif cocok, sedangkan 1 pasangan berbeda instansi masuk ke `pre02_review_queue`. |
| `users_tanpa_kredensial` | 899 UID unik | Tersimpan di `pre02_source_records` sesudah saringan kredensial dan `authEmail` (memuat 2 akun uji dan 8 nonaktif). |
| Dokumen operasional `users` dan Firebase Auth | 890 dokumen, 889 akun | Koleksi aktif `users` (889 ID impor lama dan 1 dokumen tambahan sah) tetap terpisah dari profil historis. |
| `rtdb_institution_members` | 896 di 164 instansi | Tersimpan di `pre02_source_records` dengan kecocokan penuh nama pengguna dan catatan 3 pengguna tanpa baris keanggotaan. |
| `aktivasi_guru` | 336 di 41 instansi | Tersimpan sebagai riwayat di `pre02_source_records` (termasuk 2 entri tanpa pengguna) tanpa memberi hak baru. |
| `rtdb_transfer_requests` | 140 | Tersimpan di `pre02_source_records` (127 disetujui dan 13 ditolak, termasuk 2 baris tanpa `institutionId` induk). |
| `student_mutations` | 16 | Tersimpan utuh di `pre02_source_records` sebagai catatan permintaan perpindahan siswa. |
| Antrean tinjauan akun di `pre02_review_queue` | 17 | Memuat 16 `auth_profiles` tanpa pasangan pasti (7 beda UID dan 9 tanpa pasangan) serta 1 pasangan beda instansi. |

| Peran asal | `auth_profiles` | `users_tanpa_kredensial` |
|---|---:|---:|
| Guru Umum | 653 | 645 |
| Guru Mapel | 167 | 167 |
| Admin | 88 | 81 |
| Pengawas | 5 | 5 |
| Super Admin | 2 | 1 |
| Jumlah | 915 | 899 |

Alur impor lama mengubah Guru Umum menjadi Guru Kelas, mengubah Admin menjadi Kepala Sekolah, dan menurunkan Super Admin menjadi Kepala Sekolah. Koleksi `pre02_source_records` menyimpan seluruh peran asal, cakupan tahunan, serta status uji atau nonaktif sebagai riwayat murni. Migrasi profil historis tidak mengaktifkan akun Firebase Auth, tidak memulihkan izin lama, dan tidak menerbitkan peran baru.

## Pemetaan kolom pribadi dan perlindungan Hono

| Kelompok bidang atau koleksi | Aturan penyimpanan dan pembacaan balik |
|---|---|
| Kolom identitas (`id`, `idGabungan`, `no`, `nis`, `nisn`, `nama`, `nisOrigin`) | `pre02_student_placements` menyimpan nilai asli terpisah beserta 1.591 `nisn` berawalan nol, 890 proyeksi NISN, dan 230 nomor buatan. |
| Kolom orang tua (`ayah`, `ibu`, `payah`, `pibu`, `wali`) | Ayah, ibu, bidang pekerjaan pendamping, dan wali tersimpan terpisah (7.656 baris memuat ayah dan ibu) tanpa penggabungan paksa. |
| Biodata siswa (`agama`, `alamat`, `hp`, `jk`, `tglahir`, `tplahir`, `ket`) | Ejaan asli, nilai kosong, dan bidang mentah tersimpan utuh tanpa mengganti jenis kelamin atau nilai kosong dengan rekaan. |
| NIK, nomor KK, wali terpisah dan foto siswa | Kolom yang tidak hadir pada larik sumber ditandai tidak tersedia tanpa nilai rekaan, sedangkan foto merujuk ke R2 privat. |
| Status keaktifan dan riwayat mutasi siswa | Status aktif, asal dan tujuan sekolah, tanggal, pelaku, serta waktu impor tersimpan lengkap untuk pembacaan balik. |
| `auth_profiles` dan `users_tanpa_kredensial` | Bidang sandi, catatan pemulihan sandi, token, serta `authEmail` disaring sebelum membentuk muatan `pre02_source_records`. |

Perlindungan koleksi privat berjalan berlapis pada `firestore.rules` dan `worker/data.ts` (`/api/data`):

1. Aturan `firestore.rules` menutup seluruh koleksi `pre02_*` dengan aturan tolak bawaan bagi SDK klien langsung.
2. Pada `pre02_student_placements`, `Kepala Sekolah` membaca seluruh penempatan sekolahnya (`npsn` cocok, termasuk `needsReview: true`) dan menerima `403` untuk sekolah lain.
3. Pada `pre02_student_placements`, `Guru Kelas`, `Guru Mapel`, dan `Pengawas` hanya membaca baris `needsReview: false` dalam cakupan sekolahnya.
4. Pada `pre02_review_queue`, hanya `Super Admin` dan `Kepala Sekolah` pada `npsn` sendiri yang dapat membaca. Peran `Guru` dan `Pengawas` menerima `403`.
5. Pada `pre02_source_records`, sumber `auth_profiles` dan `users_tanpa_kredensial` hanya terbuka bagi `Super Admin`. Sumber `class_rosters` menolak `Pengawas` (`403`).
6. Sistem menyembunyikan seluruh dokumen `isTestScope: true` dari peran selain `Super Admin`. Sistem menolak setiap operasi `commit` klien ke `pre02_*` (`403`).

## Pengulangan dan bukti kelulusan

1. Untuk mengukur ulang sumber lokal pada komputer asal, jalankan `node tests/PRE-02/a/ukur-lokal.mjs` pada akar repo. Program membaca sumber pembanding tertanggal 20 Desember 2026 (13.37 sampai 14.59 UTC) dan mengeluarkan hitungan agregat tanpa data pribadi.
2. Jalankan `node --test tests/PRE-02/a/siswa-akun.test.mjs` untuk menguji perencana rekonsiliasi dan perlindungan Hono. Seluruh 5 uji sintetis lulus.
3. Uji perencana membuktikan nama satu huruf, nomor berawalan nol, data orang tua, wali kosong, dan pengulangan tetap utuh. Benturan identitas dan rujukan lintas sekolah tertahan tanpa menimpa data.
4. Uji Hono `/api/data` membuktikan pembatasan `pre02_student_placements`, `pre02_review_queue`, dan `pre02_source_records` lintas peran serta lintas sekolah. Uji tersebut memastikan isolasi `isTestScope: true` dan penolakan seluruh operasi `commit`.
5. Sisa data lokal jalur A yang belum termigrasi berjumlah 0. Seluruh 9.248 penempatan siswa, 915 profil historis, direktori sekolah, dan 112 entri tinjauan jalur A tersimpan utuh di Firestore privat.
