# Varian data dan batas bukti

Gunakan [aturan dan uji](aturan.md) untuk hak akses, perubahan versi dan hasil tiap tindakan. Peta ini memperinci [peta data](../data.md) pada revisi `42d68fc`. Angka merupakan hasil audit terdahulu. PRE-01-B hanya menelaah kode dan dokumentasi.

## Jejak bukti

S mengacu pada nomor baris `edunexa-clone-data/docs/SKEMA-DATA.md`. I mengacu pada [import-firestore.mjs](../../../scripts/migrate/import-firestore.mjs). B mengacu pada [build-and-upload-school-bundles.mjs](../../../scripts/migrate/build-and-upload-school-bundles.mjs). Angka setelah huruf merupakan nomor baris atau rentang baris. Tanda B dengan tanda hubung mengacu pada temuan tambahan.

I membentuk dokumen tujuan. B membentuk paket utama, arsip sekolah, indeks isi dan paket global. Paket utama menggabungkan dan menyaring data. Arsip juga dapat mengubah bentuk atau teks. Tidak ada jaminan bahwa arsip menyimpan seluruh bidang sumber.

**Terlihat.** [Temuan audit](../temuan.md) mencatat 47.114 dokumen pada 30 koleksi asal. Dua salinan lokal tidak menambah jumlah sumber. Audit menemukan 18.511 dokumen tujuan untuk 18.510 ID acuan pada 17 koleksi. Empat sasaran `attendance`, `pengesahan_dokumen`, `rpm_modules` dan `question_bank` memerlukan pemisahan dari paket atau arsip. I562–589 bahkan membentuk rincian presensi kosong. Jangan menyimpulkan bahwa isi tersedia dari jumlah ID.

**Usul.** Untuk setiap baris, gunakan Firestore melalui Hono bagi data aktif yang sudah cocok. Baca arsip lama dari R2 privat melalui Hono. Jika operasi memerlukan versi lama, pilih sekolah, tahun, pemilik dan versi secara tegas. Jangan menjumlahkan salinan. Jika dua sumber mengaku aktif dengan isi berbeda, tahan perubahan sampai ada keputusan. Jika hanya arsip yang tersedia, buka sebagai riwayat dengan hak baca yang masih berlaku.

## Tiga puluh koleksi Firestore asal

Kolom tengah menunjukkan bukti statis. Kolom kanan menetapkan uji rekaan dan pertanyaan bagi PRE-02. Gunakan Aruna 2026/2027 untuk hasil sah. Ulangi dengan Bayu tanpa hak dan Aruna 2025/2026 hanya baca sesuai [aturan umum](aturan.md#cara-membaca-dan-menguji). Sesi pemilik mengikuti [peta data](../data.md).

| Koleksi dan jumlah dokumen | Terlihat dan risiko | Usul uji dan pertanyaan terbuka |
|---|---|---|
| `kelas_admin` 1.077 | S150, B461–679. Jadwal, piket, nilai dan mutasi terpisah dari induk. | Guru membuka dua tahun. Pertahankan revisi dan pemilik masing-masing. Adakah perubahan lokal tanpa induk? [F06](aturan.md#f06) |
| `kelas_admin_sections` 2.294 | S151, B680–1028. B membaca daftar menurut nama bidang. Nama bagian tidak menentukan kelengkapan. | Guru membuka jurnal dan rencana. Uji enam bagian di bawah. Bagian mana memiliki isi yang tidak masuk paket? [F07](aturan.md#f07) |
| `kelas_admin_index` 1.308 | S152. Ada 1.041 indeks modul dan 267 indeks soal. B1588–1632 membangun daftar dari sumber lain. | Guru mencari dua jenis dengan ID sama. Berapa pecahan atau revisi tidak cocok? [F11](aturan.md#f11) |
| `modul_konten` 24.480 | S153, I470–561, B1588–1632. I bisa membuat isi contoh. B melewati objek tanpa jalur atau berkas yang diketahui hilang. | Buka satu isi langsung dan satu berkas. Tahan yang hilang. Adakah salinan sah untuk satu modul yang hilang? [F11](aturan.md#f11) |
| `class_rosters` 623 | S154, I137–194, B365–421. Daftar siswa tidak mewakili semua penugasan dan saldo. | Admin sekolah mengimpor ulang tanpa menggandakan siswa. Berapa keanggotaan atau penugasan berbeda? [F02](aturan.md#f02) |
| `attendance_history` 4.447 | S155, I562–589, B1029–1066. Ringkasan hari bisa mengabaikan koreksi. | Guru membuka dua revisi. Adakah bagian riwayat tanpa rincian aktif? [F08](aturan.md#f08) |
| `class_inventory` 198 | S156, I268–354, B1069–1098. Kunci kelas tidak memuat tahun. | Guru membaca barang di dua lokasi. Jangan satukan berdasarkan nama. Apakah riwayat lokasi tersedia? |
| `institution_kaldik` 100 | S157, I234–267, B1261–1293. Kalender sekolah masuk daftar kegiatan. | Admin sekolah menetapkan tanggal. Guru membaca keputusan yang berlaku. Berapa tanggal tumpang tindih dengan usulan? |
| `kaldik_calon` 356 | S158, B1294–1324. Usul guru masuk daftar yang sama. | Guru mengusulkan tanggal berbeda. Pertahankan kalender aktif sampai ada keputusan. Apakah status usulan tersedia? |
| `school_assets` 5 | S159, I398–436, B1099–1130. Satu aset dapat muncul pada arsip dan buku. | Admin sekolah mengalokasikan satu aset ke kelas. Hitung sekali. Adakah alokasi tanpa aset induk? |
| `school_cocurricular_plans` 108 | S160, I398–436, B1465–1480. Arsip membawa rencana per kelas. | Guru memilih satu revisi dan jumlah jamnya. Jangan timpa pilihan saat sumber berubah. Adakah bukti revisi pilihan? |
| `promotion_plans` 1 | S161, B1193–1229. Draf menjadi entri buku. | Admin sekolah membaca draf tanpa memindahkan siswa. Adakah bukti penetapan terpisah? |
| `student_mutations` 16 | S162, I268–354, B654–679 dan B1161–1192. Mutasi juga bisa muncul pada induk. | Admin sekolah mencocokkan satu perpindahan di dua buku. Hitung sekali bila ID dan tanggal berlaku cocok. Adakah konflik? |
| `buku_tamu_sekolah` 391 | S163, I268–354, B1131–1160. B975–1000 juga memuat tamu kelas. | Admin sekolah membuka kunjungan. Pertahankan dua kunjungan berbeda pada hari sama. Apakah konteks kelas masih tersedia? |
| `pengesahan_dokumen` 9.721 | S164, I398–436, B1378–1403. Arsip membawa catatan pengesahan. | Kepala sekolah membuka v1 yang sah. Jangan wariskan pengesahan ke v2. Berapa catatan cocok dengan isi final? |
| `institution_notulen` 59 | S165, I398–436, B1230–1260. B membaca `data` dan bisa memakai waktu pembuatan sebagai tanggal. | Admin sekolah membaca rapat. Jangan mengganti tanggal rapat yang tidak diketahui. Berapa tanggal asli masih tersedia? |
| `institution_jadwal_mapel` 78 | S166, I195–233, B422–508. Dua sumber jadwal memakai satu kunci penyaring. | Admin sekolah membandingkan dua guru pada jam sama. Tampilkan konflik. Adakah jadwal berbeda yang tersaring? |
| `principal_records` 396 | S167, I398–436, B1404–1419. Jenis mencakup salinan final. | Kepala sekolah membuka draf dan hasil final terpisah. Berapa jenis tanpa tahun atau versi? |
| `supervision_programs` 14 | S168, I398–436, B1420–1439. Program terpisah dari penilaian. | Kepala sekolah memilih jadwal Aruna. Tolak jadwal tahun lain untuk penilaian aktif. Berapa jadwal tanpa induk? |
| `supervision_assessments` 85 | S169, I398–436, B1440–1464. Identitas mencakup jadwal dan jenis instrumen. | Kepala sekolah membaca dua instrumen pada jadwal sama. Pertahankan keduanya. Adakah versi bertabrakan? |
| `principal_notifications` 408 | S170, I355–397, B1356–1377. Bentuk pengumuman bisa mengaburkan penerima. | Kepala sekolah membaca satu pesan. Guru lain tidak melihatnya. Adakah status baca atau tindakan yang terlewat? |
| `principal_supervisions` 0 | S171. Sumber kosong saat pengambilan. | Kepala sekolah membaca daftar kosong tanpa membuat supervisi. Adakah sumber alternatif yang sah? |
| `principal_tasks` 0 | S172. Sumber kosong saat pengambilan. | Kepala sekolah membaca daftar tugas kosong. Jangan membuat tugas dari pesan. Adakah bukti relasi tugas? |
| `auth_profiles` 915 | S173. Profil historis terpisah dari akun masuk. | Admin pusat meninjau akun ganda. Berapa pasangan masih sah? [F01](aturan.md#f01) |
| `academic_curriculum_versions` 6 | S174, B1753–1769. Paket global memuat versi. | Admin pusat menerbitkan v2. Pertahankan v1 untuk arsip. Versi mana yang berlaku? |
| `academic_curriculum_audit` 15 | S175, B1753–1769. Jejak terbit dan pembatalan tidak sama dengan isi. | Admin pusat menelusuri pembatalan tanpa mengubah riwayat. Adakah peristiwa tanpa versi? |
| `academic_reference_scopes` 2 | S176, B1753–1769. Cakupan menurut kelas dan mata pelajaran. | Guru membuka referensi untuk dua kelas. Jangan campurkan cakupan. Apakah setiap cakupan memiliki versi? |
| `academic_reference_versions` 5 | S177, B1753–1769. Bukti buku bergantung pada versi. | Guru membaca halaman v1 setelah terbit v2. Adakah halaman bukti yang tidak tersedia? |
| `academic_reference_audit` 5 | S178, B1753–1769. Jejak pemulihan terpisah dari versi buku. | Admin pusat menelusuri penerbitan ulang. Hindari dua versi aktif untuk satu cakupan. Berapa tindakan memiliki pelaku sah? |
| `app_config` 1 | S179, B1753–1769. Konfigurasi model bersifat global. | Admin pusat menetapkan model per fitur. Tolak pilihan di luar daftar. Fitur mana yang tidak memiliki pilihan berlaku? Jangan salin kunci. |

## Sembilan kelompok Realtime Database

Realtime Database (RTDB) ialah sumber historis. Jangan menggunakannya untuk operasi baru. Kelompok tambahan yang hanya muncul dalam kode tidak mengubah hitungan sembilan.

| Kelompok | Terlihat dan risiko | Usul uji dan pertanyaan terbuka |
|---|---|---|
| `users` | S53, B313. B membaca pengguna tanpa kredensial. | Admin pusat meninjau pengguna tanpa profil. Berapa identitas berbeda dari akun aktif? [F01](aturan.md#f01) |
| `institutions` | S83, I74–136, B229–245 dan B322–364. Kode dapat memakai ID lama saat pemetaan tidak ada. | Admin pusat membuka dua sekolah bernama sama. Pisahkan ID dan tahan sekolah tanpa pasangan. Apakah peta 168 sekolah bebas benturan? |
| `institution_members` | S106, B322–364. Daftar anggota lama tidak memberi akses baru. | Guru pindah sekolah. Tolak hak lama. Berapa penugasan berbeda dari status akun? |
| `settings` | S110, I355–397, B1325–1355. Siaran global masuk pengumuman. | Admin pusat menerbitkan satu siaran. Tampilkan sekali per penerima. Adakah siaran ganda dengan pesan sekolah? |
| `system_stats` | S113, B1753. Statistik global merupakan ringkasan. | Admin pusat membaca total. Jangan tambahkan total itu ke catatan harian. Periode mana yang sama? |
| `admin_messages` | S116, I437–469, B1498–1516. Pesan masuk arsip sekolah. | Guru membaca balasan sendiri. Tolak penerima lain. Adakah pesan tanpa pemilik atau sekolah? |
| `transfer_requests` | S119, I437–469, B1481–1497. Permintaan tidak membuktikan perpindahan. | Admin sekolah membaca permintaan tertunda. Pertahankan penugasan sampai persetujuan sah. Berapa hasil belum jelas? |
| `daily_activity` | S130, B1537–1583. Ringkasan mencakup lebih banyak tanggal daripada rincian. | Kepala sekolah membaca 46 tanggal aktif. Periode mana belum lengkap? [F16](aturan.md#f16) dan [B-01](aturan.md#b-01) |
| `aktivasi_guru` | S134, B1531–1536. Arsip menyimpan aktivasi per sekolah. | Admin sekolah meninjau aktivasi lama setelah pencabutan. Tolak pemakaian ulang. Adakah benturan dengan penugasan aktif? |

## Aturan gabung untuk bidang yang berbeda

Tabel ini memperinci kode I dan B. Uji setiap baris dengan dua nilai yang sama, lalu dengan dua nilai yang bertentangan. Jika dua nilai setara, simpan satu hasil dengan asal keduanya. Jika berbeda makna atau tidak cukup bukti, pertahankan keduanya untuk tinjauan. Minta PRE-02 menghitung tiap kelompok secara terpisah.

| Bidang dan bukti | Perilaku terlihat | Usul uji untuk mencegah salah tafsir |
|---|---|---|
| Siswa, I137–194 dan B365–421 | Kode memilih `nis` lalu `nisn` atau nomor buatan. Kunci memakai sekolah, kelas dan `id` atau nomor. Hanya `active === false` menjadi pindah. | Bedakan nomor sekolah dan nomor nasional. Jangan gunakan nomor buatan sebagai bukti identitas. Uji ID sama pada dua tahun dan status kosong. |
| Jadwal, B422–508 | Sekolah memakai `classes[kunciKelas].slots` menurut kunci kelas dengan `d/s/e/m/k` untuk hari, awal, akhir, pelajaran dan guru. Kelas memakai `hari` dan `jam` atau `waktu`. Kunci gabungan mengabaikan guru dan tahun. | Samakan format waktu. Pisahkan perubahan guru, tahun dan masa berlaku. Jika jadwal kelas bertentangan dengan keputusan sekolah, tampilkan keduanya untuk peninjauan. |
| Nilai, B540–545 | Jika `nilaiSemesters` berisi kunci, kode memilihnya. Jika tidak, kode menempatkan `nilai` pada semester pertama. | Uji nilai nol, semester kedua saja dan nilai lama tanpa semester. Jangan mengarang semester atau menghapus nilai nol. |
| Presensi, B214–221, B692–718 dan B1029–1066 | Tampilan mengenal `tgl`, `tanggal` dan `date`. B memakai `tgl` atau `date` pada bagian, tetapi hanya `after.tgl` pada riwayat. B melewati hari yang sudah ada untuk kelas itu. | Uji `tanggal` saja dan dua mata pelajaran. Cocokkan H, S, I dan A dengan hadir, sakit, izin dan alpa. Bedakan kode asing dari kosong. Uji `ALPHA` sebagai ejaan lama. |
| Jurnal dan rencana, S151 dan B722–784 | Ada 674 `attendance`, 378 `finance`, 875 `learning`, 298 `books`, 68 `promes1004` dan satu `learning2`. B membaca `jurnal` bila ada tanpa memilih semester dari nama bagian. | Cocokkan seluruh 2.294 bagian dengan induknya. Pisahkan jurnal semester kedua dari rencana mingguan. Uji pembacaan gagal sebelum menulis. |
| Saldo dan notulen, S154–165 dan B1230–1260 | Audit mencatat 276 daftar `notulen` kelas kosong serta 18 bidang `openingBalances` kosong. Sebanyak 59 dokumen `institution_notulen` berasal dari sekolah. | Uji tiga keadaan untuk setiap bidang. Bedakan bidang tidak ada, wadah kosong dan isi sah. Saldo nol eksplisit tetap bernilai nol. Rapat sekolah tidak mengisi daftar kelas. Berapa yang berisi nilai sebelum pemindahan? |
| Kalender, B1001–1028 dan B1261–1324 | Kegiatan memakai `date` dan kalender memakai `d`. B menyatukan keputusan dan calon pada daftar kalender. | Uji dua kegiatan pada tanggal sama. Jangan naikkan status usulan karena tanggalnya cocok. |
| Notifikasi, B1356–1377 | Kode memilih `title` atau `notificationType` serta `message`, `body` atau `attentionLabel`. | Uji pesan tanpa isi. Jangan samakan judul pengganti dengan isi pesan atau bukti sudah dibaca. |
| Isi, S153 dan B1588–1632 | Ada 24.475 rujukan `storagePath` dengan 24.474 berkas serta lima isi langsung `data`. B dapat menebak jenis dari ID. | Uji satu jenis yang bertentangan dengan ID. Jangan memilih jenis diam-diam. Bandingkan 23.311 modul dan 1.168 soal dalam indeks hasil secara terpisah dari daftar lama. |

## Bahan kosong dan bukti yang tidak tersedia

Dua koleksi kepala sekolah bernilai nol saat pengambilan. Delapan nama lain di [batas sumber](../data.md) tidak memiliki bukti isi yang memadai. Jangan memasukkannya ke hitungan 30. Untuk setiap kelompok, uji bacaan sah tanpa hasil, bacaan terlarang dan sumber yang tidak menjawab.

| Bahan | Sesi dan keputusan sementara |
|---|---|
| `edx_teaching_assignments`, `paket`, `kelas_admin_legacy` | S10, S11 dan S26–S28 menguji penugasan, paket dan administrasi dari perilaku tampilan. Jangan mengarang struktur sumber. |
| `school_inventory`, `school_profile_organization`, `school_profile_vision_mission`, `school_programs`, `student_data_completion` | S11, S26–S28 dan S33 memisahkan inventaris, profil, program dan kelengkapan siswa. Jangan mengisi data sekolah dari nama koleksi. |
| `admin_action_requests` dan bagian lain pada keanggotaan, S137–139 | S35 dan S02 membedakan hasil kosong, ditolak dan tidak tersedia. Lihat [F14](aturan.md#f14). Hak baca akar RTDB tidak terbukti. |
| `daily_activity_by_teacher` | S37 menilai batas salinan menurut [B-01](aturan.md#b-01). Kode tampilan tidak membuktikan tersedianya arsip salinan tersebut. |

Untuk PRE-02, catat jumlah sumber, diterima, ganda, ditolak dan tertunda per sekolah, periode serta jenis. Pisahkan hasil yang memang kosong dari bidang yang tersaring, sumber tidak terbaca dan objek yang terbukti hilang. Minta keputusan pemilik bila bukti pemulihan tidak cukup. Hanya laporkan angka agregat tanpa identitas.
