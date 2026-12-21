# PRE-02-C · Aktivitas, presensi dan kurikulum

**Status Terbuka.** Ekstrak lokal memuat rincian kegiatan lama dan jejak koreksi presensi. Audit ini membuktikan jumlah sumber dan proyeksi pembuat paket. Kelulusan masih menunggu pembacaan balik tujuan dan pemulihan terisolasi.

## LOKAL · Sumber dan cara mengulang

Pakai ekstrak `../edunexa-clone-data/data` yang tercatat sebagai hasil pengambilan 20 Desember 2026. Pemetaan paket memakai `../institution-npsn-map.json`. Dasar kode pembuat paket adalah revisi `c424e7f`.

Dari akar repo, jalankan pemeriksa [snapshot lokal](../../../tests/PRE-02/c/snapshot-audit.mjs).

```sh
node tests/PRE-02/c/snapshot-audit.mjs
```

Jika lokasi induk salinan kerja berbeda, tambahkan path induk yang memuat ekstrak dan peta sekolah. Pemeriksa hanya membaca berkas yang disebut dalam kode. Keluaran berupa hitungan agregat. Jika masukan gagal terbaca, pemeriksa berhenti dengan pesan tetap.

## Aktivitas dan batas paket

| Satuan | Hasil pemeriksaan |
|---|---:|
| Instansi asal yang memiliki berkas `daily_activity` | 151 |
| Peristiwa dan kunci tanggal dari seluruh instansi asal | 69.231 peristiwa dan 22.998 kunci tanggal |
| Instansi uji yang dikeluarkan dari proyeksi paket | 1 instansi, 1 tanggal dan 1 peristiwa |
| Peristiwa dan tanggal dari sekolah yang dipetakan | 69.230 peristiwa dan 22.997 tanggal sekolah pada 150 sekolah |
| Rincian dalam proyeksi paket | 8.260 peristiwa pada 5.321 tanggal sekolah |
| Peristiwa di luar jendela rincian | 60.970 pada 107 sekolah |
| Tanggal kosong pada sekolah yang dipetakan | 0 |
| Berkas salinan per guru `daily_activity_by_teacher.json` dalam direktori instansi | 0 |

Pemeriksa menghitung satu objek guru per sekolah dan tanggal. Pemeriksa mengurutkan tanggal dari terbaru, lalu memilih maksimal 45 tanggal yang memiliki peristiwa per sekolah. Beberapa guru dalam satu tanggal menambah jumlah peristiwa. `totalDays` paket menghitung semua kunci tanggal. Tanggal kosong tetap masuk hitungan. Tiap instansi aktivitas memiliki sekolah tujuan yang berbeda pada peta ini.

Pembuat paket menghitung 69.230 peristiwa dalam ringkasan. `recentDays` memuat bidang terpilih dan menyesuaikan tipe beberapa nilai. Karena itu, 8.260 adalah jumlah rincian proyeksi. Kesamaan semua nilai asli masih perlu diperiksa. Ekstrak menyediakan 60.970 rincian di luar jendela itu. Simpan seluruh bidang dan nilai mentah, termasuk bidang yang absen, kosong, nol, atau bernilai `false`.

Tetapkan periode dari konteks sumber dan kalender sekolah yang sah. Jika tanggal beririsan atau periode belum jelas, tahan pemetaan. Simpan satu peristiwa uji dalam lingkup privat uji yang terpisah. Jangan masukkan peristiwa tersebut ke laporan sekolah.

Batas 45 tanggal adalah aturan tampilan paket. Batas 730 hari berlaku pada salinan per guru menurut [B-01](../spesifikasi/aturan.md#b-01). Ekstrak ini belum membuktikan cakupan salinan per guru. Pertahankan riwayat sumber. Tetapkan masa simpan arsip dan cadangan lewat keputusan terpisah.

## Presensi dan koreksi

| Satuan | Hasil pemeriksaan |
|---|---:|
| Dokumen `attendance_history` | 4.447 |
| Keadaan `before` terisi | 725, terdiri dari 576 objek dan 149 larik berisi 401 catatan tanggal |
| Keadaan `after` berbentuk objek bertanggal dan berisi `data` | 3.762 |
| Riwayat dengan `before` terisi dan `after` berbentuk objek bertanggal | 566 |
| Keadaan `after` berbentuk larik | 675 larik berisi 5.812 catatan tanggal |
| Keadaan `after` bernilai `null` | 10 |
| Presensi mentah pada 674 bagian aktif | 32.963 catatan bertanggal |
| Kunci presensi paket sebelum cadangan koreksi | 31.295 |
| Objek `after` yang kuncinya tercakup | 3.604 |
| Kunci tambahan melalui cadangan koreksi | 158 |
| Presensi utama, hitungan ulang menurut kunci paket | 31.453 |

Paket menggabungkan sekolah, tanggal dan label kelas. Cadangan koreksi hanya memakai objek `after` dengan data presensi dan kunci yang belum ada. Hitungan 31.453 terpisah dari jejak perubahan. Simpan lingkup tahun, kelas dan mata pelajaran. Simpan pemilik, pelaku, tindakan asli dan revisi.

Pemeriksa mengelompokkan 226 rangkaian berdasarkan instansi, tahun, induk dan bagian. Urutan memakai `createdAt` lalu `revision`. Semua waktu dapat dibaca. Waktu dan nomor revisi naik antarperistiwa dalam tiap rangkaian. Pembandingan catatan memakai tanggal dan mata pelajaran. Jika ID asli tersedia, sertakan ID tersebut.

Sebanyak 620 pasangan `after` lalu `before` cocok pada semua bidang. Ada 359 posisi tanpa pasangan yang dapat dibandingkan, termasuk keadaan awal tanpa peristiwa pendahulu. Pertahankan keadaan yang belum diketahui. Tahan penetapan transisi yang tidak terbukti. Gunakan tindakan asli saat membaca `null`. Simpan urutan larik asli.

Pada bagian aktif yang sesuai lingkup, 8.826 keadaan terakhir cocok pada bidang `data`. Satu rangkaian historis tidak memiliki bagian aktif yang dapat dibandingkan. Seluruh 132 rekaman yang mengacu bagian lama itu dirujuk oleh `edxClassCorrection`.

Semua `sourceHistoryId` dan `sourceParent` pada koreksi itu cocok dalam sekolah dan periode yang sama. Simpan hubungan asal dan `backupId`. Pastikan tujuan privat dapat membaca jejak tanpa membuat ulang kelas lama.

## Kurikulum, notulen dan saldo

| Sumber | Hasil pemeriksaan |
|---|---|
| `kelas_admin.curriculumOverrides` | Dari 1.077 induk, 654 tidak memiliki bidang, 251 memiliki objek kosong, dan 172 memiliki isi. Ada 1.693 entri perubahan di luar kunci khusus. Sebanyak 162 induk memiliki `__plans`. Tidak ada `__settings` |
| `academic_curriculum_versions` dan `academic_curriculum_audit` | Enam dokumen versi dan 15 dokumen audit. Cocokkan cakupan, ID versi dan isi sebelum menautkan perubahan kelas |
| `kelas_admin_sections`, jenis `promes1004` | 68 dokumen memiliki `planSnapshot`, `weekly` dan `lockedAt` numerik. Ada 242 entri mingguan. Semua induk cocok menurut instansi, tahun dan kelas |
| `kelas_admin_sections`, jenis `learning2` | Satu dokumen membawa satu entri jurnal. Bidang `weekly`, `planSnapshot` dan `lockedAt` absen |
| `notulen` kelas | Dari 298 bagian buku, 276 memiliki larik kosong dan 22 tidak memiliki bidang. Bidang ini juga absen dari semua 1.077 dokumen induk kelas |
| `class_rosters.openingBalances` | Dari 623 dokumen, 18 memiliki objek kosong dan 605 tidak memiliki bidang |
| `institution_notulen` | 59 dokumen memiliki objek `data`. Salin isi dan pelaku asli. Simpan sebagai catatan instansi |

Bedakan versi master terbit dan perubahan setempat. Simpan nilai pengganti, penanda `deleted` dan isi `__plans` sesuai cakupannya. Pertahankan identitas rencana yang memuat induk, mata pelajaran, versi dan semester.

Simpan `weekly` dalam urutan asal serta `lockedAt` dengan tipe sumber. Kunci mengikat salinan rencana. Pengesahan tetap membutuhkan bukti sendiri. Jika kalender berubah, simpan usulan baru sebagai revisi terpisah sesuai [F07](../spesifikasi/aturan.md#f07).

Simpan bidang kosong dengan jenis wadahnya. Nilai nol yang tersedia harus tetap nol dengan tipe asal. Notulen instansi memiliki cakupan sendiri. Simpan notulen kelas dengan lingkup dan isi asal.

## Tujuan, akses dan pembacaan balik

Nama tujuan di tabel adalah model logis Firestore. Gunakan R2 privat untuk lampiran atau cadangan yang memiliki rujukan terverifikasi. Pertahankan rekaman sumber berversi beserta bidang yang belum dikenali. Gunakan tanggal acuan, peran dan lingkup yang sama pada dua pembacaan.

| Jalur | Tujuan dan akses | Bukti yang menutup jalur |
|---|---|---|
| S37 · Aktivitas | Koleksi peristiwa privat per sekolah, guru, tanggal dan periode. Ringkasan terhitung menjadi tampilan. Guru membaca lingkup tugasnya. Kepala sekolah membaca laporan sekolah sesuai mandat | Baca balik 69.230 rincian sekolah dan verifikasi satu data uji terpisah. Cocokkan tanggal, isi dan total per jenis. Uji umur 729, 730 dan 731 hari pada salinan sintetis per guru sesuai B-01 |
| S18 · Presensi | Bagian presensi aktif dan riwayat koreksi privat per kelas serta periode. Hono memeriksa izin kelas dan hak meninjau riwayat | Baca balik catatan aktif, 4.447 rekaman asal, hubungan cadangan, revisi serta isi sebelum dan sesudah. Buktikan jejak historis tanpa tujuan aktif |
| S14–S16 · Kurikulum dan Promes | Master terbit dan audit terpusat. Perubahan kelas, versi kalender, rencana terkunci dan jurnal dibatasi oleh tugas serta sekolah | Cocokkan relasi induk, sumber versi, nilai, urutan minggu, waktu kunci dan versi terpilih. Uji rujukan kalender sekolah lain dan ubahan terhadap revisi terkunci |
| S23 · Saldo | Saldo pembuka terkait siswa pada roster dan periode yang tepat. Mutasi saldo tetap terpisah. Akses hanya dengan tugas keuangan yang sah | Cocokkan satuan, tipe, wadah kosong dan nol eksplisit. Bukti saldo mencakup kaitannya dengan mutasi tanpa menghitung saldo pembuka dua kali |
| S25 · Notulen | Pisahkan catatan kelas dan sekolah. Batasi pembacaan menurut tugas serta lingkup catatan | Cocokkan pelaku, waktu, isi, daftar peserta dan status versi. Jika tersedia, cocokkan rujukan lampiran |

## CLOUD · Uji dan gerbang

Jalankan [uji sintetis jalur C](../../../tests/PRE-02/c/aktivitas-kurikulum.test.mjs) dari akar repo.

```sh
node --test tests/PRE-02/c/aktivitas-kurikulum.test.mjs
```

Empat uji lulus pada data rekaan Aruna dan Bayu. Uji mencakup jendela tanggal aktif, dua koreksi berturut-turut, pemulihan ke penyimpanan kosong dalam memori, konflik revisi, rujukan lintas sekolah dan tipe nilai. Pengulangan rencana pada keadaan yang sama menghasilkan nol pembuatan. Uji ini memakai perencana migrasi. Akses Hono, pencabutan hak dan masa simpan salinan per guru masih memerlukan uji pada lingkungan terisolasi.

Seluruh kelompok sumber di atas masih menunggu hasil akhir per rekaman. Untuk menutup jalur C, cocokkan rincian dengan tujuan Firestore yang diizinkan. Selesaikan hubungan historis dan periode yang belum terbukti. Setelah izin khusus, cadangan dan uji pemulihan siap, terapkan perubahan yang lolos. Baca ulang 100% isi, jenis nilai, urutan, status dan hubungan. Ulangi simulasi hingga tidak ada perubahan tersisa. Gunakan [kontrak migrasi](../migrasi-data.md#uji-dan-syarat-kelulusan).

Pemeriksaan ini membaca sumber lokal dan menjalankan simulasi dalam memori. Pekerjaan ini belum mencakup akses layanan, pemindahan data atau pemulihan nyata.
