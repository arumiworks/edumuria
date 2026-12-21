# Kondisi awal untuk F01–F18

[PRE-01](../sesi/PRE-01.md) · [Hasil yang diharapkan](skenario.md) · [Batas layanan](../prosedur.md)

Seluruh contoh ini rekaan. Angka, label, hak dan ukuran di sini hanya masukan uji. Kode F merujuk ke baris sumber pada daftar minimum PRE-01. Gunakan kode yang sama pada kedua berkas. Setiap cabang uji mulai dari salinan baru.

## Lingkup bersama

Gunakan layanan tiruan proyek `demo-edumuria`. Buat sekolah Aruna dan Bayu. Buat kelas 4A, mata pelajaran IPA dan Seni di tiap sekolah. Gunakan tahun aktif 2026/2027 dan tahun arsip 2025/2026. Tanggal awal masing-masing ialah 20 Juli 2026 dan 21 Juli 2025. Gunakan jam sekolah yang sama pada kedua perangkat.

ID adalah penanda rekaman. Ulangi ID singkat di kedua sekolah dan kedua tahun. Sertakan penanda isi `A26`, `A25`, `B26` atau `B25` untuk membedakannya. Kecuali jika uji menyebut lingkup lain, gunakan Aruna, tahun aktif, 4A dan IPA. Untuk dokumen bersama sekolah, abaikan kelas atau mata pelajaran yang tidak berlaku. Untuk master pusat, pisahkan sumber pusat dari salinan sekolah.

| Pelaku rekaan | Hak aktif untuk kasus berhasil |
|---|---|
| Guru | Mengelola draf dan data kelas sesuai tugas di Aruna. Membaca dokumen kelas yang sah |
| Admin sekolah | Mengelola keanggotaan Aruna. Hanya F18 memberi mandat khusus pemulihan dalam simulasi |
| Kepala sekolah | Meninjau laporan dan pengesahan di Aruna. Menyediakan rencana F04. Tidak otomatis boleh memulihkan data |
| Admin pusat | Mengelola master pusat dengan izin khusus. Untuk F14, F15, F17 dan A-01, siapkan mandat terpisah sesuai tindakan di Aruna |

Tidak ada pelaku di atas yang memiliki hak di Bayu. Untuk uji pencabutan, siapkan perubahan hak setelah perangkat pertama membuka formulir. Untuk uji konflik, beri perangkat kedua izin tulis yang sama pada dokumen uji. Versi `v1` adalah versi awal. Versi `v2` berisi perubahan. Gunakan kunci operasi `ulang-1` untuk satu tindakan dan `baru-2` untuk tindakan lain. Kunci ini menandai permintaan yang sama saat jaringan terputus.

## F01

Profil historis `P` belum memiliki akun aktif. Guru memiliki akun aktif dengan satu ikatan yang sah ke Aruna. Profil lama juga menyebut Bayu tanpa penugasan aktif. Pada salinan lain, dua akun mengaku terhubung ke profil `P`. Siapkan pula guru yang kehilangan hak setelah masuk.

## F02

Daftar impor memuat `R1` dengan nama rekaan satu huruf `Z` dan status aktif. Baris `R2` bernama `Contoh Dua` dengan status keluar. Baris `R3` memiliki dua calon identitas. Bayu memiliki `R1` dengan nama berbeda. Siapkan hasil tinjauan yang menguatkan identitas `R1` Aruna saja.

## F03

Dokumen `D` memiliki sampul, nama sekolah panjang `Sekolah Aruna Cabang Pesisir Utara Éka` dan tabel. Gunakan layar uji selebar 360, 760 dan 761 piksel. Siapkan A4 tegak 210 × 297 mm dan contoh F4 tegak 215 × 330 mm. Untuk uji mendatar, tukar kedua ukuran sisi.

Gunakan batas isi 15 mm dari tiap sisi. Sisakan 12 mm di akhir halaman isi untuk baris 8 mm dan blok tanda tangan 20 mm. Siapkan juga tabel kosong dan salinan tanpa berkas isi. Gunakan ketentuan posisi [uji cetak](skenario.md#cetak).

## F04

Kepala sekolah menyediakan rencana aktif Aruna. Katalog memuat kata `kebun`, tema `Kebun sekolah`, kegiatan `Menanam` dan dimensi `Kolaborasi`. Batas uji ialah dua jam pelajaran (JP) per minggu. Draf guru memuat kegiatan manual `Merawat pot` dan dua JP. Tema dan dimensi masih kosong. Coba pilihan katalog langsung dan pencarian dengan kata kunci. Gunakan juga nama kosong, kata tanpa pasangan `komet` serta draf tiga JP.

## F05

Master ialah acuan bersama. Untuk impor tunggal, siapkan master pusat `M` versi v1 terbit dan berkas draf v2. Untuk uji benturan, impor kembali v1. Untuk impor jamak, gunakan ruang kosong dan berkas berisi dua versi berbeda itu. Beri v1 judul `Air` dan v2 judul `Siklus air`. Untuk uji ganda, sisipkan v2 kedua dengan judul `Hujan` pada ID versi yang sama. Sediakan salinan sekolah Bayu dengan ID `M`.

## F06

Master `M` v1 memuat topik `Air` dan dua JP. Perubahan lokal guru pada `curriculumOverrides` hanya mengganti topik dengan `Hujan`. Master v2 menaikkan alokasi ke tiga JP. Siapkan pula v2 tanpa elemen terkait dan kelas lain tanpa perubahan lokal. Simpan satu jurnal lama yang merujuk v1. Dalam percobaan terpisah, guru mengganti dua JP menjadi empat JP sebelum master menetapkan tiga JP.

## F07

Gunakan dua bagian terpisah, `promes1004` dan `learning2`. Catat jenis asli pada keduanya. Siapkan kalender dengan pertemuan 20 dan 27 Juli 2026. Versi v1 memuat salinan rencana `planSnapshot` dan rincian mingguan `weekly` dengan dua JP tiap tanggal. Waktu kunci `lockedAt` ialah 18 Juli 2026 pukul 09.00. Pertemuan pertama sudah terlaksana. Kalender baru menandai 27 Juli libur dan 3 Agustus sebagai slot pengganti. Siapkan juga rencana lengkap sebelum penguncian dengan bab `Air` serta salinan lain tanpa `weekly`.

## F08

Presensi kelas 4A tanggal 20 Juli memuat `R1` hadir dan `R2` sakit. Siapkan dua koreksi berurutan untuk `R1`, dari hadir ke sakit lalu ke izin. Siapkan salinan lain tanpa status awal `R1`. Pada tanggal sama, presensi IPA pertemuan pertama mencatat `R1` izin dan Seni mencatat `R1` hadir.

## F09

Rencana pembelajaran (RPM) v1 berjudul `Air`. Gunakan satu JP sepanjang 35 menit. Pertemuan 1 pada 20 Juli berdurasi dua JP dengan tahap 10, 50 dan 10 menit. Kegiatan inti berbunyi `Amati hujan`. Pertemuan 2 pada 22 Juli berdurasi tiga JP dengan tahap 10, 85 dan 10 menit. Pindahkan pertemuan 1 ke 21 Juli dengan tiga JP. Siapkan uji pembagian menit terpisah dari 10, 20 dan 10 menit menjadi total 60 menit. Siapkan varian dengan dua nomor 1 dan varian manual dengan tahap 10, 86 dan 10 menit.

## F10

Gunakan draf RPM F09. Beri setiap pilihan satu catatan tahap pembeda. Pasangkan PjBL dengan `Buat proyek`, Inkuiri/Discovery dengan `Selidiki`, Problem Solving dengan `Cari solusi` dan Game Based Learning dengan `Mainkan`. Untuk Diskusi kelompok & eksplorasi, gunakan `Bahas`. Catatan ini masukan guru. Siapkan salinan arsip dengan kode model `lama-X` dan catatan `Jaga teks`.

## F11

Indeks ialah daftar penunjuk isi. Dalam arsip 2025/2026, induk `I` memuat modul `M1` dan soal `M1` dengan isi berbeda. Induk `J` juga memiliki modul `M1`. Pada salinan rusak, tambahkan penunjuk `M2` tanpa isi dan isi `M3` tanpa penunjuk. Gandakan penunjuk `I/modul/M1`. Untuk `M4`, sediakan metadata dan alamat objek R2 tanpa berkas. Buat pula salinan tanpa izin baca arsip.

## F12

Paket `P` v1 memiliki satu rujukan program dan satu objek khusus di R2. Program pertama belum memiliki jurnal pelaksanaan atau jawaban. Salinan kedua memiliki satu jurnal pelaksanaan tanpa jawaban. Buat varian dengan status tidak terlaksana saja. Salinan ketiga memiliki satu jawaban. Siapkan kegagalan saat melepas rujukan dan kegagalan terpisah saat membersihkan objek.

## F13

Gunakan paket terbit `P` v1. Soal pilihan ganda bernilai 1, isian 2 dan uraian 5. Draf v2 mengganti skor uraian menjadi 7. Buat uraian panjang dengan penanda akhir `Selesai`. Sisakan 6 mm untuk baris akhir setinggi 6 mm dan skor setinggi 6 mm. Gunakan kedua ukuran F03. Siapkan salinan v1 tanpa skor uraian dan berkas guru berisi penanda kunci `khusus-guru`.

## F14

Gunakan daftar permintaan administrasi tiruan yang kosong. Admin pusat memiliki mandat tindakan akun uji Aruna. Gunakan permintaan `T` untuk simulasi pengaturan ulang sandi pada layanan tiruan. Siapkan hasil langsung, tertunda dan gagal tanpa sandi atau akun nyata. Guru dan admin sekolah tidak memiliki mandat. Siapkan pula sumber yang menolak akses dan sumber yang tidak menjawab. Contoh ini tidak membuktikan isi `admin_action_requests`.

## F15

Beri admin pusat mandat audit Aruna. Buat dua rekaman audit JSON, yaitu berkas data terstruktur. Rekaman v1 mencakup 20–22 Juli 2026 dan mata pelajaran IPA serta Seni. IPA memiliki presensi pada 20 dan 21 Juli. Seni memiliki satu catatan pada 20 Juli. Tanggal 22 Juli kosong sejak awal. Pada v2 lengkap, hilangkan presensi IPA tanggal 21 dan seluruh bagian Seni. Buat varian v2 dengan halaman kedua gagal terbaca, periode berbeda atau pilihan IPA saja.

## F16

Buat 44, 45 lalu 46 tanggal berisi aktivitas. Hitung mundur dari 31 Mei 2026 di tahun arsip. Untuk setiap tanggal, gunakan satu kegiatan dari satu guru. Pada salinan 46 tanggal, tambahkan kegiatan guru kedua di tanggal terbaru. Sediakan arsip terpisah untuk tanggal tertua dan salinan tanpa arsip tersebut. Buat juga satu tanggal kosong yang lebih baru, 1 Juni 2026.

## F17

Arsip 2025/2026 milik Aruna berisi presensi dan satu catatan kelas 4A. Salinan aktif periode itu belum memuat keduanya. Guru dapat meninjau berkas miliknya secara lokal. Admin pusat memiliki mandat pantauan dan pemulihan catatan Aruna. Siapkan sesi kedaluwarsa. Setelah pratinjau, perangkat lain dapat mengisi catatan versi v2. Sediakan salinan dengan berkas rusak serta salinan dengan tahun yang tidak sesuai.

## F18

Riwayat `riwayatModulTerhapus` menunjuk modul `M` v1. Riwayat `riwayatSoalTerhapus` menunjuk soal `Q` v1. Sediakan isi tepercaya untuk keduanya, lalu buat salinan terpisah tanpa isi masing-masing. Siapkan salinan lain dengan pengganti aktif v2 untuk ID yang sama. Beri admin sekolah mandat pemulihan Aruna dalam simulasi saja. Siapkan 501 penanda hapus per jenis dalam percobaan terpisah.

## A-01

Indeks anggota Aruna memuat guru lama dan melewatkan guru baru. Sumber penugasan mencatat guru lama nonaktif dan guru baru aktif. Tambahkan satu tautan tanpa akun dan satu guru aktif dengan kelas keliru. Siapkan admin pusat dengan izin khusus menyelaraskan indeks Aruna. Siapkan satu pembacaan sumber yang putus setelah halaman pertama.

## A-02

Guru penulis memiliki notulen rapat `N` di Aruna. Agenda pertama `Jadwal` dan agenda kedua `Piket`. Siapkan guru penerima aktif di Aruna, mantan guru Aruna dan guru Bayu. Sediakan revisi v2 yang belum dibagikan dan kegagalan pada tahap kedua.

## A-03

Program `U` belum memiliki tautan paket. Paket aktif `P` v1 berisi tiga soal dengan urutan dan skor F13. Tanggal ujian, sasaran dan semester program cocok dengan paket resmi. Program belum memiliki kunci, jawaban atau jurnal pelaksanaan. Siapkan salinan dengan dua calon paket dan salinan lain dengan satu jawaban sebelum penyimpanan.

## A-04

Analisis lama `L` dan kunci lama `K` tidak memiliki penanda semester. Terdapat dua butir dengan skor maksimum 1 dan 2. Baris rekaan pertama mendapat 1 dan 2. Baris kedua mendapat 0 dan 2. Tahun arsip memiliki semester ganjil dan genap. Siapkan pilihan semester kosong, ganjil, serta salinan dengan tujuan ganda.

## B-01

Siapkan salinan aktivitas satu guru per sekolah. Gunakan jam uji tetap menurut UTC dan tiga rekaman berusia 729, 730 dan 731 hari. Bulan uji belum memiliki penanda keberhasilan. Siapkan simulasi gagal sebelum selesai, serta percobaan kedua pada bulan yang sama. Sediakan sumber harian tiruan dengan tanggal sama, lalu salinan berbeda revisi dan satu kegagalan baca.
