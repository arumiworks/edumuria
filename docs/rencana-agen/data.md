# Jejak sumber dan peta data

[Daftar sesi](README.md) · [Akses, kueri dan penyimpanan](fondasi.md)

## Apa yang diperiksa

Jalankan seluruh pekerjaan dari satu salinan GitHub. Tiga audit di repo menyimpan kebutuhan, bukti awal dan uji penerimaan. Nama berkas situs terdahulu hanya menunjukkan asal pengamatan. Jangan meminta akses ke sumber lama atau menyalin data, kode dan identitas dari pembanding.

| Bahan di repo | Penggunaan |
|---|---|
| [Portal](audit-portal.md), [kelas](audit-kelas.md), [pembelajaran](audit-pembelajaran.md) | Spesifikasi fungsional yang bisa dibaca mandiri |
| [Indeks sesi](indeks.md) dan tabel koleksi di bawah | Cakupan, hubungan data, batas bukti dan urutan pekerjaan |
| `src/`, `functions/`, `public/`, `firestore.rules`, `firestore.indexes.json` | Bedakan tampilan, aksi, persistensi, akses dan keluaran |
| `scripts/migrate/build-and-upload-school-bundles.mjs`, `scripts/migrate/import-firestore.mjs` | Baca pemetaan dalam kode. Keberadaan skrip tidak membuktikan migrasi berhasil |
| `wrangler.toml`, `firebase.json`, `.github/workflows/` | Bandingkan target runtime, alur rilis dan penjadwal |

Audit awal bersifat statis. Lihat [audit lanjutan](temuan.md) untuk perbandingan agregat dengan layanan aktif dan pengecualian lokal selama PRE. Jangan memuat direktori data mentah ke konteks agen. Jangan memperlakukan salinan situs dan folder scrape sebagai dua produk. Alur yang hanya ada di server atau rute yang tidak tercakup memerlukan verifikasi tersendiri.

## Tiga puluh koleksi sumber

Nama di kiri adalah nama historis. Kolom tengah menjelaskan pemetaan dalam kode atau celah yang perlu diuji. Tujuan sesi berupa model logis. Nama koleksi akhir mengikuti keputusan implementasi setelah membuktikan ID dan edisi Firestore.

| Koleksi acuan | Jejak kode dan risiko hilangnya makna | Pemilik |
|---|---|---|
| `kelas_admin` | Pembuat paket bagian 4 memecah jadwal, piket dan nilai. Pertahankan konteks guru serta tahun | S16, S22, S28 |
| `kelas_admin_sections` | Bagian 5 memecah kegiatan, presensi, jurnal, keuangan dan buku. Rekonsiliasi terhadap induk | S18, S21–S23 |
| `kelas_admin_index` | Bagian 13 membangun indeks modul dari konten. Kesetaraan daftar lama perlu diuji per revisi | S20, S37 |
| `modul_konten` | Metadata, isi langsung dan objek gzip R2. Bedakan objek tak tersedia dari modul kosong | S03, S20 |
| `class_rosters` | Bagian 2 memetakan siswa. Pisahkan keanggotaan, delegasi mapel dan saldo awal | S10, S11, S23 |
| `attendance_history` | Bagian 6 mengisi hari yang hilang. Bedakan catatan cadangan dan riwayat koreksi | S18 |
| `class_inventory` | Bagian 7 menjadi buku inventaris. Cek hubungan barang dengan lokasi | S26 |
| `institution_kaldik`, `kaldik_calon` | Bagian 8 menggabungkan kalender. Bedakan usulan guru dan keputusan sekolah | S16 |
| `school_assets` | Daftar aset di arsip. Hubungkan aset ke alokasi sekolah dan kelas | S26 |
| `school_cocurricular_plans` | Arsip sekolah bagian 10. Jadikan rencana terpilih sumber kegiatan dan JP | S14, S19 |
| `promotion_plans`, `student_mutations` | Bagian 7 memuat data historis. Pisahkan jejak peristiwa, draf dan penetapan | S24 |
| `buku_tamu_sekolah`, `institution_notulen` | Catatan buku historis. Pertahankan relasi tamu, rapat dan penanggung jawab | S25 |
| `institution_jadwal_mapel` | Bagian 3 dan jadwal kelas bagian 4 bisa beririsan. Tetapkan sumber aktif dan masa berlaku | S16 |
| `pengesahan_dokumen` | Status persetujuan lama tersedia di arsip. Simpan identitas isi dan revisi untuk dokumen baru | S12 |
| `principal_records` | Data beragam menurut jenis. Pisahkan dokumen final, draf, tahun dan hak baca | S33 |
| `supervision_programs`, `supervision_assessments` | Program serta hasil di arsip. Pertahankan tautan jadwal dan status dibagikan | S34 |
| `principal_notifications` | Bagian 9 membuat pengumuman. Pertahankan penerima, tindakan dan status baca | S35 |
| `principal_supervisions`, `principal_tasks` | Nol dokumen menurut ringkasan. Jangan menyimpulkan struktur dari nama saja | S34 |
| `auth_profiles` | Bedakan identitas Firebase Auth, pengguna aktif dan profil historis. Jangan mengimpor ulang kredensial | S02, S09 |
| `academic_curriculum_versions`, `academic_curriculum_audit` | Ada pada paket global pembuat arsip. Pisahkan data terbit dan jejak audit administratif | S14, S15 |
| `academic_reference_scopes`, `academic_reference_versions`, `academic_reference_audit` | Paket global membawa cakupan, versi dan catatan. Pertahankan bukti halaman, peran dan pemulihan | S15 |
| `app_config` | Konfigurasi model lama masuk paket global. Validasi pilihan per fitur dan pisahkan kunci | S13 |

## Sumber lain dan rekonsiliasi

- **RTDB lama.** Petakan users, institutions dan institution_members ke identitas, direktori serta penugasan S02 dan S09–S10. Aktivasi guru dan transfer_requests masuk S10. Settings dan system_stats masuk S32 serta S36. Daily_activity menjadi masukan ringkasan S32–S34. Admin_messages masuk S35. Jangan menambah RTDB sebagai basis data operasional.
- **Kurikulum.** Cocokkan data CP dan struktur alokasi dengan `public/data_kurikulum_dengan_cp.json` serta `public/struktur_alokasi_sd.json`. Jumlah entri saja tidak membuktikan kesamaan versi dan isi.
- **Konten.** Ringkasan sumber mencatat 24.480 metadata, 24.474 berkas, lima isi langsung dan satu berkas sumber hilang. Angka tersebut hanya acuan rekonsiliasi. Berkas hilang menghalangi kelulusan PRE-02. Jangan membuat konten pengganti diam-diam.
- **Batas sumber.** Ringkasan mencatat delapan koleksi tanpa bukti isi yang memadai. Kelompok penugasan, paket dan administrasi lama meliputi `edx_teaching_assignments`, `paket`, `kelas_admin_legacy`. Kelompok sekolah meliputi `school_inventory`, `school_profile_organization`, `school_profile_vision_mission`, `school_programs`, `student_data_completion`. Uji perilaku yang terlihat melalui S10, S11, S26–S28 dan S33. Jangan menebak skema atau meminta akses sumber tambahan dari skrip lama.

## Tujuan migrasi PRE-02

[Kontrak migrasi](migrasi-data.md) berlaku untuk seluruh sumber. Simpan seluruh rincian terstruktur di Firestore, termasuk riwayat yang kini hanya ada dalam paket. Simpan isi berkas di R2 privat dengan rujukan dan bukti isi di Firestore. Buktikan hubungan keduanya dari aplikasi baru.

Gunakan Firebase Auth untuk identitas, Firestore untuk data aktif, riwayat dan metadata. Gunakan R2 privat untuk berkas dan arsip. Hono memeriksa seluruh akses data sekolah, termasuk berkas dan notifikasi. Setelah migrasi, tolak akses langsung klien ke Firestore dan Storage. Lihat [kontrak cloud](cloud.md).

1. Tentukan hubungan ID sekolah internal dan NPSN terverifikasi. Untuk sekolah manual, jangan memakai nama sebagai kunci. Tandai konflik dan sekolah tanpa pasangan.
2. Pisahkan siswa dari keanggotaan per tahun. Hubungkan jadwal, pertemuan, jurnal, paket, hasil dan pengesahan memakai ID stabil. Pertahankan ejaan asli sebagai nilai sumber.
3. Simpan revisi, waktu server, peran pelaku, sumber dan kunci operasi. Hindari menaruh riwayat tanpa batas di satu dokumen. Jangan menyimpan kunci pribadi di data bersama.
4. Untuk operasi Firestore dan R2, buat status menunggu, unggah objek berversi, validasi, lalu terbitkan rujukan aktif. Jika satu tahap gagal, lanjutkan dari status terakhir. Jangan menganggap kedua layanan memiliki satu transaksi bersama.
5. Uji dua sekolah rekaan, dua tahun, objek hilang, baris ganda, data tanpa sekolah dan koreksi dari perangkat lain. Bandingkan jumlah sumber, diterima, ditolak, ganda dan tertunda secara terpisah.
6. Pertahankan arsip asli hanya baca. Uji pemulihan ke ruang demo kosong, bandingkan hasil dan dokumentasikan cara kembali. Uji agen memakai data rekaan. Hanya integrator dengan izin khusus boleh menerapkan migrasi nyata setelah validasi. Pisahkan penghapusan sumber dan perubahan retensi dari migrasi.
