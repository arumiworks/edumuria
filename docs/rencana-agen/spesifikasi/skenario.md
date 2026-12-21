# Uji penerimaan F01–F18 dan temuan tambahan

[Contoh rekaan](contoh.md) · [Sumber F01–F18](../sesi/PRE-01.md) · [Pemilik audit](../indeks.md) · [Temuan awal](../temuan.md)

Ini spesifikasi uji untuk sesi pelaksana. Belum ada hasil uji aplikasi di sini. Setiap kode memakai [kondisi awal](contoh.md) dengan kode yang sama. Baris sumber PRE-01 memuat lokasi jejak F01–F18. Untuk tambahan A, lihat [interaksi](interaksi.md). Gunakan [aturan](aturan.md) dan [varian data](varian-data.md) untuk menafsirkan masukan. Jaga batas [layanan tiruan](../prosedur.md).

## Cara menguji setiap kode

1. Salin kondisi awal untuk tiap percobaan. Catat isi dan versi dokumen, objek R2, indeks, riwayat, antrean dan jumlah panggilan.
2. Uji keberhasilan dari antarmuka. Untuk data layanan, cocokkan hasil melalui Hono sesuai [kontrak cloud](../cloud.md). Uji pratinjau lokal F17 tanpa jaringan.
3. Ulangi kasus gagal secara terpisah. Jika operasi hanya membaca atau ditolak, pastikan semua data awal tetap sama.
4. Uji setiap tindakan data melalui Hono dengan peran tanpa izin, lalu dengan hak yang dicabut setelah pratinjau.
5. Untuk uji lintas sekolah, arahkan permintaan ke Bayu. Ulangi dengan lingkup Aruna dan satu rujukan Bayu dalam permintaan.
6. Bandingkan kedua sekolah dan kedua tahun. Pastikan tidak ada perubahan di luar hasil yang disebutkan.

Hono memastikan identitas, hak aktif, sekolah dan izin tindakan pada tiap permintaan, termasuk percobaan ulang. Sesuaikan juga pemilik, kelas, tahun, jenis dan versi objek. Peran dari formulir tidak memberi hak. Perubahan hak untuk menyiapkan uji terjadi sebelum pengukuran penolakan.

Pada setiap penolakan, Hono tidak membuka isi privat, mengirim berkas atau memulai tindakan lanjutan. Tidak ada perubahan data, versi, indeks, objek, riwayat data sekolah atau antrean. Respons terlambat dari lingkup lama tidak boleh muncul di layar baru. Uji gerakan layar secara lokal. Uji hak ketika memuat sumber, menyimpan atau meminta ekspor.

## Sinkronisasi

Gunakan [S06](../sesi/S06.md) untuk setiap operasi simpan. Jalankan dua perangkat dari versi awal sama. Uji juga dua klik serentak. Bedakan transaksi, yaitu perubahan yang harus berhasil bersama, dari pekerjaan lanjutan seperti pembersihan objek.

| Gangguan | Yang boleh berubah | Yang harus tetap |
|---|---|---|
| Jaringan putus sebelum transaksi | Draf dan status gagal pada perangkat berizin. Setelah tersambung, coba lagi dengan kunci sama | Sebelum berhasil, semua data bersama tetap seperti semula |
| Respons hilang setelah transaksi berhasil | Percobaan ulang hanya menyelaraskan status dan salinan layar dengan hasil pertama | Satu hasil, satu perubahan versi dan satu rangkaian riwayat. Tanpa salinan, penanda waktu atau pemberitahuan tambahan |
| Kunci sama dengan isi berbeda | Sistem menampilkan kesalahan | Hasil transaksi pertama tetap utuh |
| Perangkat kedua menyimpan v2 lebih dahulu | Perangkat pertama menampilkan perbedaan dan mempertahankan draf berizin | Penulisan usang pada bagian sama tidak mengubah v2 atau bagian lain |
| Hak hilang sebelum percobaan ulang | Sistem menutup tampilan privat dan menghentikan pengiriman | Hono menolak sebelum mengembalikan hasil lama. Tidak ada perubahan tambahan |
| Pembersihan F12 tertunda setelah transaksi | Hanya pekerjaan tertunda, objek khusus yang tidak lagi dirujuk dan status pembersihan | Percobaan ulang tidak menghapus ulang paket, melepas rujukan lain atau membuat transaksi baru untuk paket |

## Cetak

Gunakan ukuran dan batas isi [F03](contoh.md#f03) pada skala cetak 100%. Posisikan kop di atas, mulai 15 mm dari kiri dan atas. Letakkan nomor halaman di tengah kaki halaman, 10 mm dari tepi bawah. Untuk sampul, mulai isi pada halaman berikutnya. Ulangi judul kolom saat tabel berlanjut. Jaga baris terakhir dan tanda tangan pada halaman yang sama. Untuk F13, jaga ujung soal dan skor pada halaman yang sama.

Bandingkan ukuran, urutan, posisi dan pergantian halaman antara pratinjau cetak dan PDF. Buka ekspor Word dengan pembaca uji yang sama. Pastikan tidak ada teks terpotong, halaman tambahan kosong atau kunci jawaban pada keluaran siswa. Bandingkan juga jumlah entri dan versi dengan sumber. Uji cetak F03, F09, F11, F13, F17 dan A-02 jika keluaran terkait tersedia.

Tanda **Perangkat** memerlukan bukti sentuhan atau hasil kertas pada perangkat fisik. Simulasi dapat menguji berkas dan gerakan, tanpa membuktikan hasil fisik. Tanda **Keputusan** menandai usulan uji yang memerlukan pilihan pemilik produk. Angka tata letak di atas merupakan contoh. S12 perlu menetapkan ukuran F4, batas isi dan toleransi cetak final.

## F01

S02 dan S09 menguji profil historis `auth_profiles`.

- Berhasil. Guru masuk dengan akun aktif. Hono membuka hanya profil dan penugasan Aruna yang sah.
- Gagal. Coba profil tanpa akun, ikatan ganda dan hak lama setelah pencabutan. Tolak akses. Tampilkan kebutuhan tinjauan tanpa membuat akun, memulihkan sandi atau memberikan peran.
- Lintas sekolah. Gunakan riwayat Bayu untuk meminta profil Bayu. Tolak baca dan perubahan peran.

## F02

S10 dan S11 menguji keanggotaan `class_rosters`.

- Berhasil. Admin sekolah meninjau `R1` dan menerima identitas yang cocok. Simpan satu keanggotaan aktif dengan nama `Z`. Pertahankan status keluar `R2`. Impor ulang tidak menambah anggota.
- Gagal. Sebelum tinjauan, tahan `R1`. Tolak penggabungan otomatis `R3`. Tampilkan alasan per baris tanpa mengubah keanggotaan yang meragukan.
- Lintas sekolah. Tolak impor Aruna yang menunjuk identitas Bayu meski ID sama.

## F03

S12 menguji [K45](../audit-kelas.md). **Perangkat** untuk cubit, geser dan hasil kertas. **Keputusan** untuk ukuran cetak final.

- Berhasil. Guru dan kepala sekolah menguji tiap lebar layar. Beralihlah dari lebar asli ke pas layar. Cubit sampai 4×, geser ke sudut lalu kembali ke ukuran awal. Pastikan tampilan awal pulih. Bandingkan PDF sebelum dan sesudah. Baris terakhir dan tanda tangan pindah bersama. Tabel kosong menampilkan nihil.
- Gagal. Coba perbesaran di atas 4×. Batasi pada 4×. Jika isi tidak tersedia, tampilkan kesalahan tanpa mencetak halaman kosong.
- Lintas sekolah. Tolak pratinjau dan unduhan `D` milik Bayu.

## F04

S14 menguji [P05](../audit-pembelajaran.md) dan [A48](../audit-portal.md).

- Berhasil. Guru meninjau sumber saran `kebun` melalui katalog dan kata kunci. Guru menyetujui pengisian. Isi tema dan dimensi dari katalog. Pertahankan `Merawat pot` dan dua JP. Setelah guru menyimpan, baca kembali satu kegiatan. Pengulangan tidak menambah kegiatan.
- Gagal. Jika nama kosong atau guru menolak saran, jangan isi apa pun. Untuk `komet`, biarkan draf utuh dan sediakan pilihan manual. Tolak simpan tiga JP. Pertahankan rencana aktif.
- Lintas sekolah. Tolak pengambilan katalog privat atau penyimpanan kegiatan dari rencana Bayu.

## F05

S15 menguji [P10](../audit-pembelajaran.md).

- Berhasil. Admin pusat mengimpor v2 saja, lalu kedua versi dalam percobaan terpisah. Ekspor satu kandidat dan kedua versi. Cocokkan ID, judul dan jumlah 1 serta 2. Ekspor tidak menerbitkan kandidat atau mengganti v1.
- Gagal. Tolak berkas dengan ID versi ganda. Jangan menyimpan sebagian. Jika v1 sudah ada, tawarkan salinan ber-ID baru dengan asalnya. Pembatalan tidak mengubah apa pun. Tolak penerbitan oleh guru atau admin sekolah.
- Lintas sekolah. Tolak penyisipan salinan privat Bayu dalam impor atau ekspor pusat. Hak master tidak memberi hak atas sekolah.

## F06

S15 dan S14 menguji perubahan lokal pada `kelas_admin`.

- Berhasil. Guru meninjau pembaruan v2. Hasil kelas menampilkan `Hujan` dan tiga JP. Kelas tanpa perubahan menampilkan `Air` dan tiga JP. Master, perubahan lokal dan jurnal lama tetap utuh.
- Gagal. Jika guru memilih empat JP dan pusat menetapkan tiga JP, tahan penggabungan dan tunjukkan selisih. Jika elemen asal hilang, tampilkan konflik. Jangan menghapus perubahan lokal atau memasangkannya ke elemen lain.
- Lintas sekolah. Tolak pembacaan atau penerapan perubahan Bayu ke kelas Aruna.

## F07

S16 dan S17 menguji `kelas_admin_sections` dan [P08](../audit-pembelajaran.md).

- Berhasil. Dua pembuka rencana lengkap menghasilkan satu salinan terkunci yang sama. Guru membandingkan kalender dan rencana pada kedua varian. Untuk rencana dengan rincian mingguan, simulasikan perpindahan dua JP ke 3 Agustus. Simpan usulan v2 terpisah. Pertahankan 20 Juli, isi v1 dan waktu kunci. Pengulangan memberi jadwal sama.
- Gagal. Tolak penimpaan v1 terkunci. Jika rincian tidak lengkap atau jenis belum jelas, tampilkan batas baca. Jangan membuat minggu kosong atau menyamakan jenis dari namanya.
- Lintas sekolah. Tolak penyisipan kalender Bayu atau perubahan rencana Bayu.

## F08

S18 menguji [K17–K20](../audit-kelas.md) dan `attendance_history`.

- Berhasil. Guru menerapkan kedua koreksi. Baca kembali status kelas izin serta dua jejak berurutan, hadir ke sakit dan sakit ke izin. Ringkasan menghitung satu izin untuk `R1`. Pertahankan `R2`, IPA dan Seni. Percobaan ulang koreksi kedua tidak menambah jejak.
- Gagal. Tolak koreksi usang dari perangkat kedua pada siswa sama. Jika keadaan awal hilang, tandai tidak diketahui. Jangan menganggap hadir atau menulis ulang riwayat.
- Lintas sekolah. Tolak pembacaan riwayat dan koreksi pada siswa Bayu dengan kelas dan tanggal sama.

## F09

S19 menguji [P16–P17](../audit-pembelajaran.md).

- Berhasil. Guru menyimpan perubahan pertemuan 1. Tanggal pertama pada sampul dan isi menjadi 21 Juli. Dengan bobot lama, durasi 105 menit sama dengan 15 + 75 + 15. Uji terpisah menghasilkan 15 + 30 + 15 menit. Pertemuan 2 dan teks kegiatan tetap. Cocokkan hasil cetak.
- Gagal. Tolak nomor pertemuan ganda. Tolak pula 106 menit untuk tiga JP, halaman hilang atau durasi dua menit untuk tiga tahap. Sampul dan isi tetap v1.
- Lintas sekolah. Tolak pembaruan RPM Bayu meski nomor dan judul sama.

## F10

S19 menguji [P17](../audit-pembelajaran.md). **Keputusan** untuk pemetaan kode lama.

- Berhasil. Guru memilih kelima model satu per satu pada salinan terpisah. Simpan, buka ulang lalu simpan ulang tanpa perubahan. Cocokkan model dan catatan tahap tiap pertemuan dengan contoh.
- Gagal. Buka `lama-X` sebagai model tidak dikenal. Pertahankan kode dan catatan. Tolak penggantian otomatis. Mintalah pilihan eksplisit sebelum mengubah model.
- Lintas sekolah. Tolak pemuatan draf dan penyimpanan pilihan untuk RPM Bayu.

## F11

S20 menguji [P20–P21 dan P36](../audit-pembelajaran.md).

- Berhasil. Guru membuka arsip berdasarkan induk, jenis dan ID. Cocokkan tiga isi berbeda untuk `M1`. Pratinjau dan unduh pilihan yang lengkap tanpa menulis ulang arsip.
- Gagal. Laporkan terpisah penunjuk tanpa isi, isi tanpa penunjuk, penunjuk ganda dan objek hilang. Jangan menganggapnya sebagai penghapusan. Jangan mengganti bagian hilang dengan contoh. Jika izin ditolak, jangan tampilkan daftar kosong.
- Lintas sekolah. Tolak rujukan objek Bayu meski indeks berasal dari Aruna.

## F12

S28 dan S27 menguji [P35](../audit-pembelajaran.md).

- Berhasil. Guru menghapus paket tanpa jurnal pelaksanaan atau jawaban. Status tidak terlaksana saja tidak mengunci. Lepas rujukan dan hapus paket dalam satu transaksi. Jika pembersihan R2 gagal, tampilkan peringatan dan coba ulang hanya pembersihan.
- Gagal. Tolak penghapusan jika ada jurnal saja atau satu jawaban. Tolak juga bila kunci terpilih, rujukan berubah atau pembacaan gagal. Jika pelepasan rujukan gagal, batalkan transaksi. Paket, rujukan dan objek tetap utuh.
- Lintas sekolah. Tolak rujukan program atau objek Bayu, termasuk saat mencoba ulang pembersihan.

## F13

S28 dan S27 menguji [P31 dan P34](../audit-pembelajaran.md). **Perangkat** untuk hasil kertas.

- Berhasil. Guru mencetak naskah siswa dari v1. Letakkan skor sekali di ujung pertanyaan sebelum pilihan. Cocokkan dengan kartu, kisi-kisi dan penilaian. Pindahkan `Selesai` dan skor 5 bersama ke halaman berikutnya. PDF dan Word memuat urutan 1, 2, 5 dengan total 8. Pastikan isi dan metadata siswa bebas kunci. Bandingkan dengan keluaran guru.
- Gagal. Jika skor terbit hilang, hentikan ekspor. Jangan mengambil skor 7 dari draf atau mengubah paket.
- Lintas sekolah. Tolak pengambilan naskah, skor dan kunci Bayu.

## F14

S35, S02 dan S09 menguji usulan `admin_action_requests`. **Keputusan** untuk mandat dan status hasil.

- Berhasil. Admin pusat dengan mandat Aruna membaca daftar kosong lalu mengajukan `T`. Hono mencatat satu ID, sasaran, pelaku dan status menunggu. Jika hasil tertunda, tampilkan hasil belum diketahui. Baca ulang ID yang sama hingga layanan tiruan melaporkan berhasil. Pengulangan tidak menghapus hasil atau menjalankan tindakan kedua.
- Gagal. Bedakan tindakan gagal, layanan tidak tersedia, akses ditolak dan daftar kosong. Tolak pengajuan dan pembacaan oleh guru atau admin sekolah tanpa mandat. Jika hak hilang sebelum pelaksanaan, jangan teruskan tindakan. Riwayat tidak memuat rahasia.
- Lintas sekolah. Tolak daftar Bayu, tindakan terhadap akun uji Bayu dan pembacaan hasil Bayu.

## F15

S37 menguji [A58](../audit-portal.md).

- Berhasil. Admin pusat dengan mandat audit Aruna mengekspor v1 dan v2 lalu membandingkan keduanya. Tandai satu tanggal IPA dan satu bagian Seni yang tidak muncul pada v2 untuk tinjauan. Jangan simpulkan dokumen hilang. Bedakan tanggal 22 yang memang kosong. JSON hanya berisi lingkup, kode dan hitungan tanpa identitas.
- Gagal. Tolak perbandingan beda periode atau pilihan mata pelajaran. Jika pembacaan parsial, tandai tidak lengkap. Jangan melaporkan kehilangan dari halaman yang gagal.
- Lintas sekolah. Tolak ekspor Bayu dan perbandingan Aruna dengan Bayu.

## F16

S37 dan S34 menguji `dailyActivity`. Pembuat paket lama baris 1537–1583 membatasi rincian menurut tanggal berisi aktivitas. **Keputusan** untuk penyediaan rincian lama.

- Berhasil. Kepala sekolah membuka ringkasan. Untuk 44, 45 dan 46 tanggal, jumlah kegiatan masing-masing 44, 45 dan 46. Rincian terbaru mencakup 44, 45 dan 45 tanggal. Guru kedua menaikkan jumlah kegiatan ke 47 dan rincian terbaru ke 46 entri. Tanggal kosong tidak memakai jatah rincian. Baca ulang arsip tanggal tertua dua kali. Hasil lengkap tetap 47 kegiatan.
- Gagal. Jika arsip lama hilang, laporkan satu rincian tidak tersedia. Pertahankan jumlah ringkasan. Jangan mengarang isi.
- Lintas sekolah. Tolak pembacaan ringkasan atau rincian Bayu.

## F17

S37 dan S12 menguji [A56 dan A59](../audit-portal.md). **Keputusan** untuk alur pengganti dua halaman yang belum ditemukan.

- Berhasil. Guru membuka pratinjau miliknya tanpa jaringan. Hono memastikan mandat pantauan admin pusat Aruna sebelum membuka dokumen pantauan. Setelah Hono memastikan mandat pemulihan, admin pusat meninjau selisih lalu memulihkan hanya catatan ke periode asal. Baca ulang satu catatan, tanpa presensi tambahan. Ulangi tanpa duplikasi. Arsip dan tahun aktif tetap.
- Gagal. Jika sesi kedaluwarsa, hentikan pratinjau dan tawarkan pilihan ulang tanpa mengganti sumber. Jika perangkat lain menyimpan v2, batalkan pemulihan. Tolak pula arsip rusak atau salah tahun. Pembatalan saat pratinjau tidak membuat perubahan.
- Lintas sekolah. Tolak tampilan berkas dan pemulihan arsip Bayu.

## F18

S37 dan S20 menguji [P36](../audit-pembelajaran.md). **Keputusan** untuk izin dan cakupan pemulihan modul serta soal di luar tahap awal A59.

- Berhasil. Dalam simulasi berizin, admin sekolah Aruna meninjau dampak dan memilih hanya `M`. Setelah persetujuan, buat satu revisi baru dari isi tepercaya beserta asal dan jejak tindakan. Pertahankan riwayat hapus dan biarkan `Q` tetap terhapus. Ulangi secara terpisah untuk `Q`. Percobaan ulang tidak menambah revisi.
- Gagal. Jika hanya ada jejak hapus, tampilkan bahwa isi tidak tersedia. Jika v2 aktif, tolak penggantian. Tolak kiriman lama guru. Jangan membuat kerangka. Pertahankan 501 jejak per jenis meski daftar lama hanya menampilkan 500 penanda modul.
- Lintas sekolah. Tolak pemakaian jejak atau isi Bayu sebagai sumber pemulihan.

## A-01

S09 menguji [A33](../audit-portal.md).

- Berhasil. Admin pusat dengan izin khusus Aruna menyelaraskan indeks anggota. Setelah persetujuan, tampilkan guru aktif satu kali, koreksi kelas dan lepaskan tautan usang saja. Pengulangan tidak mengubah akun atau penugasan.
- Gagal. Jika pembacaan putus atau muncul v2, pertahankan indeks lama. Jangan menghapus anggota dari hasil sebagian.
- Lintas sekolah. Tolak penyelarasan Bayu dengan izin Aruna.

## A-02

S25 menguji [K41](../audit-kelas.md).

- Berhasil. Guru penulis meninjau penerima lalu menyetujui pembagian `N` v1. Pertahankan asal kelas. Guru penerima dapat membaca agenda sesuai urutan tanpa hak ubah. Pengulangan tidak menggandakan pembagian.
- Gagal. Jika tahap kedua gagal, pertahankan sumber tanpa menerbitkan salinan sebagian. Tolak perubahan oleh penerima dan akses mantan guru. Jangan membuka draf v2.
- Lintas sekolah. Tolak pembagian kepada guru Bayu termasuk dalam daftar campuran.

## A-03

S28 menguji [P35](../audit-pembelajaran.md).

- Berhasil. Guru meninjau kecocokan lalu menghubungkan kembali `U` ke `P` v1. Baca satu tautan dengan urutan, skor dan kunci sesuai versi terbit. Pengulangan tidak menggandakan program.
- Gagal. Jika calon ganda, varian, tanggal bentrok, nilai, analisis, penanda hapus atau rujukan v2 muncul, tahan penyimpanan. Jangan timpa kunci lama. Jika jawaban masuk lebih dahulu, tolak perubahan tautan.
- Lintas sekolah. Tolak penggunaan paket Bayu pada program Aruna.

## A-04

S29 menguji [K56](../audit-kelas.md).

- Berhasil. Guru memilih semester ganjil, menyetujui analisis dan melewati kunci lama. Simpan hanya penanda semester pada analisis. Baca ulang hasil pada tujuan yang sama. Kunci tetap tanpa penanda. Total baris 3 dan 2. Semester genap dan nilai mentah tetap.
- Gagal. Jika tujuan kosong, ganda atau berubah ke v2, tahan penyimpanan. Jika sinkronisasi gagal, tandai draf lokal. Jangan menebak semester dari tanggal hari ini.
- Lintas sekolah. Tolak analisis dan kunci Bayu sebagai sumber.

## B-01

S37 dan S34 menguji salinan aktivitas per guru. **Keputusan** untuk retensi. Batas lama ini berbeda dari 45 tanggal pada F16.

- Berhasil. Guru membuka progres Aruna. Hitung satu hasil per tanggal dan guru meski ada dua sumber. Simulasikan pemangkasan bulanan salinan guru tersebut saja. Hanya usia 731 hari masuk daftar calon. Simulasikan keberhasilan lalu ulangi pada bulan sama. Tidak ada pekerjaan kedua. Pertahankan usia 729 dan 730 hari. Sumber harian dan arsip tetap. Jangan hapus data nyata.
- Gagal. Bedakan konflik revisi dari rentang yang gagal terbaca. Simulasikan kegagalan sebelum selesai. Jangan tandai bulan berhasil. Percobaan ulang memilih calon yang sama.
- Lintas sekolah. Tolak pemrosesan salinan guru Bayu dengan izin Aruna.
