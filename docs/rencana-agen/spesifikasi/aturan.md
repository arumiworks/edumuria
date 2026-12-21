# Aturan data dan uji penerimaan

Gunakan aturan ini bersama [varian data](varian-data.md), [indeks audit](../indeks.md) dan [kontrak cloud](../cloud.md). Sesi pertama di setiap bagian memegang aturan. Pemilik tiap butir audit tetap mengikuti indeks.

## Cara membaca dan menguji

**Terlihat** berarti kode tampilan atau skrip memuat logika tersebut. Nomor baris mengacu pada berkas asal. Angka audit berasal dari [temuan](../temuan.md) dan kartu [PRE-02](../sesi/PRE-02.md). Kode tidak membuktikan hasil layanan lama atau isi yang dapat dipulihkan.

**Usul** menetapkan perilaku untuk uji rekaan. **Terbuka** memuat batas bukti dan pertanyaan agregat bagi integrator PRE-02. Jangan jalankan skrip pemindahan. Gunakan pengganti layanan dalam uji.

Gunakan sekolah rekaan Aruna dan Bayu. Gunakan tahun aktif 2026/2027 dan arsip 2025/2026. Keduanya memiliki kelas dan nomor lokal yang sama. Versi awal ialah v1. Perubahan sah berikutnya menghasilkan v2. Identitas dokumen induk mengikat sekolah, tahun, kelas dan pemilik.

Untuk setiap uji berhasil, ulangi permintaan dengan kunci operasi yang sama. Hasilnya harus sama tanpa salinan baru. Jika masukan berubah dengan kunci sama, tolak. Jika perangkat kedua menyimpan v2 lebih dahulu, tampilkan konflik kepada pengirim v1. Minta pengguna memuat ulang sebelum mengubah data lagi.

Untuk setiap uji, Hono memastikan akun aktif, sekolah, penugasan, periode, peran dan hak tindakan. Ulangi setelah mencabut hak Aruna dan dengan sasaran Bayu tanpa izin. Tolak juga pembacaan arsip dan unduhan langsung. Jangan ungkap isi atau ubah data, indeks, berkas maupun status. Hak admin pusat untuk satu tindakan tidak memberi akses umum ke sekolah.

## F01

S02 bersama S09. Acuan A03, A05, A31–A33.

**Terlihat.** `SKEMA-DATA.md` baris 53, 106 dan 173 membedakan pengguna, anggota sekolah dan 915 profil lama. `superadmin.html` baris 9111–9118, 9251–9282, 9692 dan 9788 memperbarui profil saat penempatan atau status akun berubah. Peran lama bisa tertinggal.

**Usul dan uji.** Saat guru masuk atau berpindah sekolah, cocokkan identitas Firebase Auth dengan akun aktif dan penugasan Aruna. Bila ketiganya cocok, tampilkan hanya kelas yang menjadi tugasnya. Saat admin pusat berizin menonaktifkan akun, cabut akses pada permintaan berikutnya, termasuk dari tab lama. Pertahankan riwayat penempatan.

Jika ada profil tanpa akun, dua akun yang mengaku identitas sama, atau profil lama dengan hak lebih luas, tahan kecocokan yang meragukan. Tampilkan alasan kepada admin yang menangani akun. Jangan buat akun, pulihkan sandi atau salin peran dari profil.

**Terbuka untuk PRE-02-A.** Berapa profil cocok, ganda, nonaktif, tanpa pasangan dan berbeda peran? Apa sebab selisih 889 ID pengguna acuan dan 890 di tujuan? Jumlah dokumen tidak menentukan jumlah akun aktif.

## F02

S10 bersama S11. Acuan A08–A11, K03–K08.

**Terlihat.** `SKEMA-DATA.md` baris 154 dan `administrasi.html` baris 18302–18304, 18559–18641 memisahkan daftar siswa, penugasan dan saldo saat naik kelas. Kedua skrip membuang nama yang panjangnya kurang dari dua setelah memangkas spasi. Kunci siswa hasilnya tidak memuat tahun. Lihat [peta bidang](varian-data.md).

**Usul dan uji.** Ketika admin sekolah mengimpor daftar Aruna, cocokkan ID sumber, nomor siswa, tahun dan riwayat kelas. Kaitkan satu siswa dengan keanggotaan terpisah per tahun. Pertahankan status asli dan tanggal berlaku. Guru yang hanya mendapat hak baca melihat daftar kelasnya tanpa hak impor.

Impor nama rekaan satu huruf dengan nomor lengkap. Simpan sebagai calon untuk tinjauan privat tanpa mengganti nama. Setelah admin memastikan identitas, terima sekali. Jika nomor itu juga muncul di Bayu, jangan gabungkan sekolah. Jika dua identitas Aruna bertentangan, tahan keduanya. Jika status tidak ada, jangan aktifkan siswa. Jika status nonaktif, jangan simpulkan alasan pindah.

**Terbuka untuk PRE-02-A.** Dari 9.248 baris, 9.153 lolos dan 95 terlewat di empat sekolah. Aturan lama menganggap 29 aktif. Sebanyak 94 punya NIS atau NISN, 65 punya NISN dan 21 berbagi NISN dengan kelompok yang lolos. Kelompok ini beririsan. Berapa nama pendek sah, perpindahan dan duplikat setelah memeriksa bukti tiap tahun?

## F06

S15 bersama S14. Acuan P01–P06, P10–P12.

**Terlihat.** `administrasi.html` baris 8172–8185, 8848–8853, 8876–8886 dan 9209–9211 membedakan ID tetap dan nama lama. `curriculumOverrides` menyimpan perubahan setempat. `value` mengubah bidang tertentu dan `deleted` menyembunyikan baris. `__plans` dan `__settings` bukan baris pelajaran. Versi terbit dari layanan tidak menerima perubahan guru. `superadmin.html` baris 5649 dan 5718 membaca penyesuaian alokasi jam.

**Usul dan uji.** Guru Aruna mengubah alokasi satu baris yang dapat disunting di sumber acuan v1. Simpan selisih beserta ID tetap, versi dasar dan pemilik. Saat admin pusat menerbitkan acuan v2, gabungkan hanya bidang yang tetap cocok dan tidak berkonflik. Uji perubahan judul pada acuan dan perubahan jam pada guru. Hasil lokal memuat keduanya. Acuan dan tampilan Bayu tetap mengikuti terbitan v2.

Jika kedua pihak mengubah jam, tampilkan perbedaan dan tahan penggabungan. Jika hanya nama lama yang cocok, simpan perubahan lama sebagai arsip. Jika guru memilih versi terbit yang terkunci, tampilkan persis versi itu. Tolak suntingan langsung. Jangan hidupkan baris tersembunyi saat membaca kembali versi yang sama.

**Terbuka untuk PRE-02-C.** Dari 423 dokumen dengan bidang itu, 172 memiliki isi. Berapa yang memuat perubahan baris, konfigurasi saja, versi lama atau penghapusan? Apakah bukti revisi cukup untuk memutar ulang perubahan?

## F07

S16 bersama S17. Acuan K09–K16, P07–P09 dan P23 untuk jurnal.

**Terlihat.** `tutorial-teks-lengkap.txt` baris 307–308 dan 717 mengaitkan program semester dengan kalender dan jadwal. `administrasi.html` baris 9384–9416 membentuk identitas dari induk, mata pelajaran, versi dan semester. Saat aplikasi menyusun rencana yang siap, transaksi mempertahankan salinan pertama. `planSnapshot` menyimpan rencana, `weekly` menyimpan minggu dan `lockedAt` mencatat waktu kunci. Kunci tidak membuktikan pengesahan kepala sekolah.

**Usul dan uji.** Guru Aruna membuka program semester dengan kalender, kegiatan dan jadwal lengkap. Jika rencana siap dan memiliki bab serta minggu, simpan salinan terkunci sekali. Dua pembuka serentak membaca hasil yang sama. Jika jadwal v2 berubah, sajikan perbedaan sebagai calon revisi. Pertahankan versi v1 yang terkunci, termasuk rujukan pengesahan. Kepala sekolah hanya mengesahkan versi yang ia tinjau.

Jika data belum lengkap, tampilkan draf tanpa kunci. Jika pemilik, semester atau versi berbeda, jangan gunakan salinan itu. Uji batas lama 700.000 byte dan satu byte lebih besar. Pada batas, izinkan rencana sah. Jika melebihi batas, tolak tanpa menimpa rencana.

`administrasi.html` baris 5942–5946 dan 6173–6192 serta `index.html` baris 7357 menggabungkan jurnal `learning` dan `learning2`. Uji 31 Desember dan 1 Januari dalam tahun ajaran yang sama. Tampilkan keduanya sekali dengan urutan tanggal. Simpan perubahan pada bagian semesternya. Jika bagian kedua gagal terbaca, tahan penulisan. Bedakan kegagalan itu dari pembacaan berhasil tanpa dokumen.

**Terbuka untuk PRE-02-C.** Apakah 68 dokumen `promes1004` dengan 242 entri mingguan masih memiliki urutan, induk dan kunci yang sesuai? Apakah satu `learning2` sudah menyumbang jurnal pada hasil gabungan? Dua nama varian ini tidak membuktikan 69 dokumen hilang.

## F08

S18. Acuan K17–K20.

**Terlihat.** `edunexa-attendance-protection.mjs` baris 2–35 memakai tanggal dan mata pelajaran sebagai kunci. `administrasi.html` baris 6028–6048 menyimpan rincian, ringkasan dan riwayat dalam satu transaksi. `save` mencatat simpan, `delete` mencatat hapus dan `save-month` membawa daftar perubahan. Kode menyaring nilai kosong sebelum dan sesudah secara terpisah. Posisi baris dalam dua daftar bisa berbeda.

**Usul dan uji.** Guru Aruna mengoreksi presensi satu kelas pada tanggal yang sama dari hadir ke sakit, lalu dari sakit ke izin. Cocokkan bagian, tanggal, mata pelajaran, siswa dan isi sebelumnya. Simpan dua peristiwa berurutan dengan pelaku, waktu, versi dan keadaan sebelum serta sesudah. Hasil aktif dan ringkasan hanya menghitung izin. Presensi harian tanpa mata pelajaran tetap terpisah.

Untuk simpan bulanan, uji satu penambahan dan satu penghapusan. Pasangkan berdasarkan kunci, bukan posisi. Jika satu baris ganda atau berbeda dari versi terakhir, batalkan seluruh kelompok. Jika awal riwayat tidak lengkap, tandai batas rekonstruksi. Jangan mengarang status awal. Jika ada penghapusan sah, jangan isi ulang dari cadangan lama.

**Terbuka untuk PRE-02-C.** Dari 4.447 peristiwa, 725 memiliki keadaan awal dan 3.762 memiliki tanggal serta data sesudah perubahan. Berapa irisannya setelah membuka kelompok bulanan secara terpisah? Berapa urutan cocok dengan 31.453 catatan paket tanpa mencampur hari, mata pelajaran dan revisi?

## F11

S20 bersama S03. Acuan P20–P21, P36 dan A58.

**Terlihat.** `edunexa-module-index.js` baris 41–67, 80–113 dan 193–204 memakai daftar lokasi dan revisi pecahan indeks. Satu pecahan memuat sebagian daftar. Bacaan tersimpan bergantung pada revisi. Pembuat paket membuat indeks baru dari metadata isi, sehingga daftar lama dan baru bisa berbeda.

**Usul dan uji.** Saat guru Aruna membuka modul atau soal, cocokkan `parentDocumentId`, `kind` dan `items[].id` dengan `itemId` pada metadata. Pastikan sekolah, tahun, pemilik dan revisi cocok. Jika objek tersedia dan utuh, tampilkan isi satu kali. Uji ID sama pada dua induk dan dua jenis. Tampilkan hanya kecocokan lengkap. Saat revisi berubah, baca ulang pecahan.

Jika pecahan gagal, tandai daftar belum lengkap. Jika indeks tanpa metadata, tampilkan rujukan bermasalah. Jika metadata tanpa indeks, tahan untuk peninjauan. Jika objek hilang, nyatakan isi tidak tersedia. Jika satu kunci memuat dua versi yang bertentangan, tahan pemilihan. Jangan membuat isi contoh atau penanda hapus.

**Terbuka untuk PRE-02-B.** Dari 16.433 entri, 16.058 cocok dan 375 berbeda. Berapa yang berubah induk, masih draf, ganda atau berbeda revisi? Dari 322 ID unik tanpa metadata, empat cocok dengan penanda hapus berdasarkan ID saja. Berapa yang cocok setelah menambahkan konteks lengkap?

## F14

S35 bersama S02. Acuan A04, A31–A32.

**Terlihat.** `superadmin.html` baris 9859–9900 dan `index.html` baris 8416–8457 memanggil tindakan admin untuk mengatur ulang sandi. Klien mengirim tindakan dan ID permintaan. Klien membaca `admin_action_requests` paling banyak 20 kali dengan jeda 1,5 detik. Setelah menemukan hasil, klien mencoba menghapusnya dan membaca `ok` atau `error`. Galat baca bisa berakhir sebagai batas waktu. `SKEMA-DATA.md` baris 137–139 tidak membuktikan isi maupun aturan server.

**Usul dan uji.** Admin pusat dengan izin khusus Aruna mengajukan tindakan rekaan terhadap akun uji. Hono mencatat satu ID, sasaran, pelaku dan status menunggu. Layanan tiruan menjawab berhasil atau gagal. Baca hasil berulang tanpa menghapus status. Jika jawaban terlambat, tampilkan hasil belum diketahui dan cari lagi dengan ID yang sama. Jangan mengulang tindakan.

Uji daftar kosong dengan hak baca, akses ditolak, layanan tidak tersedia dan tindakan gagal. Tampilkan empat keadaan berbeda. Jika hak dicabut sebelum eksekusi, jangan teruskan tindakan. Guru dan admin sekolah tanpa mandat tidak boleh membaca hasil atau mengajukan tindakan itu. Jangan simpan rahasia pada riwayat.

**Terbuka untuk PRE-02-A.** Apakah ada bukti agregat yang sudah diizinkan untuk membedakan hasil sesaat, sumber kosong dan sumber tak terbaca? Tanpa bukti, catat status tidak diketahui. Jangan menguji akun lama.

## F16

S37 bersama S34. Acuan A36, A56–A57.

**Terlihat.** `index.html` baris 3151–3152 mengirim aktivitas menurut sekolah, tanggal dan guru. Pembuat paket baris 1537–1583 menghitung seluruh peristiwa sah serta menyimpan rincian 45 tanggal terbaru yang berisi aktivitas. Hari kosong bisa masuk hitungan kunci tanggal tanpa mengambil tempat rincian.

**Usul dan uji.** Kepala sekolah membuka laporan Aruna. Beri satu peristiwa per tanggal aktif dan selipkan satu hari kosong. Untuk 44, 45 dan 46 tanggal aktif, tampilkan total 44, 45 dan 46 dengan rincian paket 44, 45 dan 45. Tambahkan guru kedua pada tanggal terbaru. Total peristiwa dan rincian naik satu tanpa menambah hari aktif.

Saat membuka tahun sebelumnya, ambil rincian lama dari arsip berizin jika tersedia. Gabungkan per sekolah, tanggal, guru dan revisi tanpa menambahkan ringkasan ke rincian. Jika arsip tidak tersedia, tampilkan cakupan ringkasan dan tanggal yang tidak memiliki rincian. Jangan buat peristiwa dari total.

**Terbuka untuk PRE-02-C.** Setelah memisahkan satu peristiwa uji dari 69.231, ada 69.230 peristiwa. Sebanyak 8.260 memiliki rincian paket. Sebanyak 60.970 di 107 sekolah hanya tercakup dalam ringkasan. Periode mana yang masih dapat dipulihkan dan mana yang memerlukan keputusan masa simpan?

## F18

S37 bersama S20. Acuan A58–A59 dan P20–P21, P36.

**Terlihat.** `edunexa-module-index.js` baris 31–36, 62, 185–187 dan 327–336 membaca penanda hapus sebagai ID atau objek. Kode mempertahankan penanda soal saat menghapus. Untuk modul, kode membatasi daftar pada 500 penanda terakhir dan dapat melepas penanda saat menulis ulang. Ketiadaan penanda tidak membuktikan bahwa dokumen masih aktif.

**Usul dan uji.** Admin sekolah dengan mandat pemulihan Aruna memilih satu modul dari pratinjau arsip. Pastikan pemilik, jenis, periode, versi dan isi tersedia. Tampilkan dampak. Setelah konfirmasi, simpan revisi baru beserta asal dan jejak tindakan. Pertahankan arsip, riwayat hapus dan soal yang tidak dipilih. Uji pula pemulihan satu soal.

Jika hanya ada penanda atau arsip gagal terbaca, tampilkan alasan dan tahan pemulihan. Jika sudah ada pengganti v2, jangan timpa dengan v1. Jika guru mengirim salinan lama setelah penghapusan, tolak. Simulasikan 501 penghapusan per jenis. Pertahankan jejak lengkap meski daftar modul lama hanya menampilkan 500.

**Terbuka untuk PRE-02-B.** Dari 2.396 catatan `riwayatModulTerhapus` dan 82 `riwayatSoalTerhapus`, berapa memiliki konteks lengkap, isi sah serta hak pemulihan? Berapa hanya memiliki bukti penghapusan?

## B-01

S37 bersama S34. Rincian A36 dan A57 terkait [F16](#f16).

**Terlihat.** `index.html` baris 3099–3114, 3151–3160 memelihara `daily_activity_by_teacher`, salinan aktivitas per guru. Setelah pembaruan, kode mencoba membuang tanggal sebelum batas 730 hari dari salinan guru itu saja. Perangkat mencatat bulan setelah berhasil. `edunexa-progres.js` baris 320–346 membaca salinan dan mencari rentang yang belum lengkap pada sumber harian.

**Usul dan uji.** Saat guru membuka progres Aruna, gunakan satu hasil per tanggal dan guru. Jika dua sumber berbeda revisi, tampilkan konflik. Jika rentang kosong akibat gagal baca, tandai belum lengkap. Jangan membuat kelompok RTDB aktif baru.

Dalam simulasi masa simpan, tetapkan tanggal acuan yang sama menurut UTC. Beri umur 729, 730 dan 731 hari pada tiga entri. Hanya entri 731 hari menjadi calon penghapusan pada salinan. Ulangi pada bulan yang sama setelah berhasil dan setelah gagal. Hanya kegagalan membuka kesempatan mencoba lagi. Jangan ubah sumber harian, arsip atau salinan guru lain. Simulasi tidak memberi izin menghapus.

**Terbuka untuk PRE-02-C.** Apakah bahan yang tersedia membuktikan cakupan salinan per guru? Jika tidak, catat batasnya. Jangan menghitung salinan sebagai peristiwa tambahan atau menganggap batas 730 hari berlaku pada arsip.
