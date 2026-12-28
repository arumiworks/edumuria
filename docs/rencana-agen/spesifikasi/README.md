# Spesifikasi EduMuria untuk agen cloud

[Kartu PRE-01](../sesi/PRE-01.md) · [Bukti](../bukti/PRE-01.md) · [Status](../status.md) · [Kontrak cloud](../cloud.md)

Mulai dari kartu S pemilik. Untuk RPM, jalankan `npm run plan -- S19`. Untuk sesi lain, ganti S19 dengan kartu tujuan. Perintah ini hanya membaca repo. Penuhi prasyarat kartu sebelum mengubah kode. Semua lokasi lama di dokumen ini hanya menunjukkan asal bukti. Untuk menulis uji, gunakan isi repo dan layanan tiruan.

1. Cari tindakan di [peta rute](rute.md) dan [indeks 179 butir](../indeks.md). Baca kriteria penerimaan dan [uji per tindakan](uji-audit.md).
2. Untuk rincian di bawah, buka aturan atau interaksi lewat kode. Baca [varian sumber](varian-data.md) sebelum menafsirkan bidang lama.
3. Ambil kondisi awal dari kolom contoh. Jalankan setiap cabang uji pada salinan baru. Terapkan [aturan bersama](skenario.md) untuk konflik, pengulangan, cetak dan akses lintas sekolah.
4. Ikuti [arsitektur](../cloud.md) jika pembanding memakai akses langsung. React hanya mengirim permintaan data sekolah ke Hono. Pengujian memakai layanan tiruan dan data rekaan.

## Peta rincian

Sesi pertama bertanggung jawab atas rincian. Sesi lain memakai hasil atau menguji sambungannya. Hubungan ini tidak menambah prasyarat antarsesi. Pemilik setiap ID audit tetap mengikuti indeks. F01–F18 dan lima tambahan memperinci audit tanpa mengubah hitungan awal.

| Kode | Pemilik dan pemakai | Audit terkait | Tindakan atau aturan | Kondisi awal | Penerimaan |
|---|---|---|---|---|---|
| [F01](aturan.md#f01) | [S02](../sesi/S02.md), [S09](../sesi/S09.md) | A03 A05 A31 | Pisahkan profil historis, akun dan izin sekolah | [Contoh](contoh.md#f01) | [Uji](skenario.md#f01) |
| [F02](aturan.md#f02) | [S10](../sesi/S10.md), [S11](../sesi/S11.md) | K03 K05 K07 K08 | Tinjau keanggotaan meragukan sebelum impor ulang | [Contoh](contoh.md#f02) | [Uji](skenario.md#f02) |
| [F03](interaksi.md#f03) | [S12](../sesi/S12.md) | K45 A18 | Ubah skala pratinjau tanpa mengubah cetakan | [Contoh](contoh.md#f03) | [Uji](skenario.md#f03) |
| [F04](interaksi.md#f04) | [S14](../sesi/S14.md) | P05 A48 | Isi hanya bagian kokurikuler yang kosong | [Contoh](contoh.md#f04) | [Uji](skenario.md#f04) |
| [F05](interaksi.md#f05) | [S15](../sesi/S15.md) | P10 | Impor dan ekspor master tanpa penerbitan | [Contoh](contoh.md#f05) | [Uji](skenario.md#f05) |
| [F06](aturan.md#f06) | [S15](../sesi/S15.md), [S14](../sesi/S14.md) | P04 P06 P10 | Pertahankan suntingan lokal saat master berubah | [Contoh](contoh.md#f06) | [Uji](skenario.md#f06) |
| [F07](aturan.md#f07) | [S16](../sesi/S16.md), [S17](../sesi/S17.md), [S21](../sesi/S21.md) | K16 P07 P08 P23 | Pisahkan rencana mingguan dari revisi terkunci | [Contoh](contoh.md#f07) | [Uji](skenario.md#f07) |
| [F08](aturan.md#f08) | [S18](../sesi/S18.md) | K17 K18 K19 K20 | Rekam urutan koreksi presensi | [Contoh](contoh.md#f08) | [Uji](skenario.md#f08) |
| [F09](interaksi.md#f09) | [S19](../sesi/S19.md) | P16 P17 | Selaraskan tanggal dan menit pertemuan RPM | [Contoh](contoh.md#f09) | [Uji](skenario.md#f09) |
| [F10](interaksi.md#f10) | [S19](../sesi/S19.md) | P17 | Pertahankan model belajar dan tahapnya | [Contoh](contoh.md#f10) | [Uji](skenario.md#f10) |
| [F11](aturan.md#f11) | [S20](../sesi/S20.md), [S03](../sesi/S03.md) | P20 P21 P36 | Cocokkan induk, indeks dan isi arsip | [Contoh](contoh.md#f11) | [Uji](skenario.md#f11) |
| [F12](interaksi.md#f12) | [S28](../sesi/S28.md), [S27](../sesi/S27.md) | P35 | Cegah hapus paket terkait jurnal | [Contoh](contoh.md#f12) | [Uji](skenario.md#f12) |
| [F13](interaksi.md#f13) | [S28](../sesi/S28.md), [S27](../sesi/S27.md) | P31 P34 | Cetak skor pada akhir setiap soal | [Contoh](contoh.md#f13) | [Uji](skenario.md#f13) |
| [F14](aturan.md#f14) | [S35](../sesi/S35.md), [S02](../sesi/S02.md), [S09](../sesi/S09.md) | A04 A31 A32 | Bedakan status permintaan admin dan kegagalan baca | [Contoh](contoh.md#f14) | [Uji](skenario.md#f14) |
| [F15](interaksi.md#f15) | [S37](../sesi/S37.md) | A58 | Bandingkan rekaman audit dalam lingkup sama | [Contoh](contoh.md#f15) | [Uji](skenario.md#f15) |
| [F16](aturan.md#f16) | [S37](../sesi/S37.md), [S34](../sesi/S34.md) | A36 A56 A57 | Pisahkan ringkasan dan rincian 45 tanggal aktif | [Contoh](contoh.md#f16) | [Uji](skenario.md#f16) |
| [F17](interaksi.md#f17) | [S37](../sesi/S37.md), [S12](../sesi/S12.md) | A59 K49 K50 | Tinjau dokumen dan pulihkan pilihan secara aman | [Contoh](contoh.md#f17) | [Uji](skenario.md#f17) |
| [F18](aturan.md#f18) | [S37](../sesi/S37.md), [S20](../sesi/S20.md) | A59 P20 P36 | Pisahkan penanda hapus dan isi yang bisa pulih | [Contoh](contoh.md#f18) | [Uji](skenario.md#f18) |
| [A-01](interaksi.md#a-01) | [S09](../sesi/S09.md) | A33 | Selaraskan indeks anggota | [Contoh](contoh.md#a-01) | [Uji](skenario.md#a-01) |
| [A-02](interaksi.md#a-02) | [S25](../sesi/S25.md) | K41 | Bagikan notulen dalam sekolah | [Contoh](contoh.md#a-02) | [Uji](skenario.md#a-02) |
| [A-03](interaksi.md#a-03) | [S28](../sesi/S28.md) | P35 | Pulihkan tautan paket aktif | [Contoh](contoh.md#a-03) | [Uji](skenario.md#a-03) |
| [A-04](interaksi.md#a-04) | [S29](../sesi/S29.md) | K56 | Tentukan semester analisis dan kunci lama | [Contoh](contoh.md#a-04) | [Uji](skenario.md#a-04) |
| [B-01](aturan.md#b-01) | [S37](../sesi/S37.md), [S34](../sesi/S34.md) | A36 A57 | Simulasikan retensi salinan aktivitas guru | [Contoh](contoh.md#b-01) | [Uji](skenario.md#b-01) |

## Acuan kurikulum di repo

Untuk S14, S15, S17 dan S19, baca [katalog](../../../public/data_kurikulum_dengan_cp.json) dan [alokasi](../../../public/struktur_alokasi_sd.json). Kedua berkas cocok dengan sumber statis setelah mengganti nama produk lama dengan EduMuria dan membandingkan isi JSON. Tidak perlu berkas komputer asal.

| Acuan | Hasil penelusuran | Uji usulan |
|---|---|---|
| P01, P06, P10 | 581 ID unik. Kelas 1 sampai 6 memiliki 90, 95, 94, 100, 103 dan 99 entri | Cari menurut kelas, semester, versi dan mapel. Tahan ID ganda. Jangan gabung hanya dari nama materi |
| P07, P12 | Versi `KM-SD-2026-R2` memuat 58 baris alokasi dan dua program kokurikuler bawaan | Bandingkan jumlah JP per semester dengan tahun. Gunakan 18 dan 18 minggu untuk kelas 1–5 serta 18 dan 14 untuk kelas 6 sebelum penyesuaian kalender |
| P15–P17 | Satu JP bernilai 35 menit. Acuan memakai fokus materi, jumlah pertemuan dan durasi otomatis | Uji dua JP menjadi 70 menit. Lindungi alokasi fokus dari perubahan manual pada versi ini. Pisahkan draf mandiri dari alur terstruktur |

## Batas keputusan

| ID dan pemilik | Bukti yang belum cukup | Alternatif yang dapat diuji sekarang |
|---|---|---|
| A35 S10 | Halaman pengawas dan persetujuan binaan | Batasi daftar pada penugasan tepercaya. Tahan aktivasi mandiri |
| A40 S36 | Paket berbayar dan tarif pengguna | Keluarkan penagihan pelanggan. Uji biaya layanan secara terpisah |
| A55 S33 | Label menu kepala sekolah pada `index.html` 5213–5271 dan kerangka 5339 | Gunakan matriks di bawah. Sembunyikan fungsi tanpa kontrak |
| K22 S05 | Perangkat, kondisi cahaya dan izin kamera nyata | Simulasikan penolakan dan pelepasan kamera. Catat uji perangkat terpisah |
| P36 S20 | Kelengkapan konten privat lama | Baca arsip tiruan dalam berbagai versi. Tahan pemulihan jika isi tidak tersedia |
| F17 S37 | Dua halaman tujuan tidak ditemukan | Uji rancangan pratinjau dan pemulihan terbatas. Jangan anggap rute lama aktif |

### Pilihan menu A55 untuk S33

Klasifikasi ini usulan integrasi. Label tidak membuktikan kewenangan atau isi halaman. Untuk tiap menu, uji pembukaan sebagai kepala sekolah Aruna lalu ulangi tanpa hak. Tolak tautan langsung ke Bayu.

| Kelompok | Sambungkan ke spesifikasi yang ada | Tahan sampai pemilik produk menentukan peran, bidang dan alur |
|---|---|---|
| Dasbor dan akademik | Tindak lanjut, notifikasi, pemantauan guru, kurikulum, pembelajaran, penilaian dan rekap hasil melalui A21, A36, A41, K63, P01 | Analisis tambahan di luar rekap |
| Pegawai dan supervisi | Direktori, program, jadwal, instrumen, hasil dan tindak lanjut melalui A43, A46, A47 | Kehadiran pegawai, beban kerja, kinerja dan pengembangan kompetensi |
| Kesiswaan | Siswa, kehadiran, prestasi dan mutasi melalui A44, K19, K33, K35 | Perilaku dan pendampingan di luar izin ringkasan. Jangan buka isi konseling |
| Manajemen | Program kerja, agenda, rapat, surat dan sarana melalui A45, A49, A52 | Disposisi, keuangan sekolah dan kemitraan |
| Kinerja kepala sekolah | Gunakan program kerja A49 hanya sebagai referensi | Rencana, pelaksanaan, bukti, refleksi dan penilaian kinerja kepala sekolah |
| Dokumen | Arsip, laporan yang tersedia dan unduhan melalui A54, A56 | Akreditasi dan jenis laporan baru |
| Administrasi | Profil sekolah, tahun ajaran, anggota dan pembacaan aktivitas sesuai A42, A43, A36 | Perubahan hak atau akses log lengkap di luar mandat |
