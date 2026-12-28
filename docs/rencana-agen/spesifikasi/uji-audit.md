# Uji per tindakan dari audit awal

[Mulai PRE-01](README.md) · [Indeks pemilik](../indeks.md) · [Contoh](contoh.md) · [Aturan uji](skenario.md)

Setiap baris memperinci satu butir audit. Beberapa butir menguji aspek berbeda dari tindakan yang sama. Kolom hasil memuat usulan uji, bukan hasil menjalankan aplikasi. Ikuti juga kriteria khusus di [portal](../audit-portal.md), [kelas](../audit-kelas.md) dan [pembelajaran](../audit-pembelajaran.md).

Gunakan Aruna, 4A, IPA dan tahun aktif dari contoh. Tambahkan 4B, Matematika dan satu siswa rekaan bernomor 007 bila diperlukan. Setiap uji mulai dari keadaan baru. Huruf pelaku menunjukkan peran uji, tanpa memberi izin umum.

| Pelaku | Syarat tambahan |
|---|---|
| G | Guru dengan tugas aktif pada kelas dan mapel terkait |
| A | Admin sekolah dengan mandat khusus untuk tindakan pada baris itu |
| K | Kepala sekolah dengan izin meninjau atau mengesahkan sesuai tindakan |
| P | Admin pusat dengan izin fungsi pusat. Untuk operasi sekolah, tambahkan mandat yang terbatas pada Aruna |
| W | Pengawas yang hanya memiliki penugasan tepercaya untuk Aruna |

Untuk setiap akses data, ulangi dengan hak yang dicabut dan dengan satu rujukan Bayu. Hono harus menolak keduanya tanpa membuka isi atau mengubah data. Untuk penyimpanan, bandingkan versi sebelum dan sesudah. Ulangi permintaan yang sama sesudah koneksi putus. Harus ada paling banyak satu perubahan sah. Untuk tampilan lokal, bandingkan isi sumber sebelum dan sesudah interaksi.

Uji layanan dengan tiruan. Tandai kamera, lampu, suara, notifikasi perangkat dan keluaran fisik sebagai tertunda sampai ada bukti perangkat. Konfirmasikan kebijakan sekolah sebelum memakai contoh angka sebagai aturan nyata.

## S02

[Kartu S02](../sesi/S02.md)

| Audit | Pelaku | Pemicu | Hasil yang diharapkan | Kegagalan atau batas |
|---|---|---|---|---|
| A03 | P | Tetapkan pengelola | Admin terpilih mengelola satu sekolah | Perubahan peran dari klien ditolak |
| A05 | G | Ubah profil | Kontak privat hanya terbaca pemilik | Daftar publik tidak memuat kontak atau kunci |
| A12 | P | Pratinjau peran | Tampilan guru mengikuti batas guru | Pratinjau tidak mengizinkan simpan atau kirim |
| P48 | G | Akhiri sesi kunci | Tab ditutup menghilangkan kunci | Galat tidak menyimpan kunci di log |
| P50 | G | Buka dokumen sendiri | Hak aktif mengizinkan daftar dan baca | Sesudah pindah sekolah akses objek lama ditolak |

## S03

[Kartu S03](../sesi/S03.md)

| Audit | Pelaku | Pemicu | Hasil yang diharapkan | Kegagalan atau batas |
|---|---|---|---|---|
| A24 | P | Saring siaran | Hanya penerima dengan peran pilihan masuk daftar | Lingkup kosong tidak meluas ke semua |
| A25 | G | Ganti perangkat | Pendaftaran baru menggantikan tujuan usang | Keluar menghentikan kiriman ke sesi lama |
| A62 | G | Baca arsip pribadi | Daftar hanya memuat arsip yang diizinkan | Alamat objek langsung tidak melewati izin |
| A63 | G | Tinjau konten lama | Dialog menampilkan teks dan tautan aman | Skrip tertanam tidak berjalan |

## S05

[Kartu S05](../sesi/S05.md)

| Audit | Pelaku | Pemicu | Hasil yang diharapkan | Kegagalan atau batas |
|---|---|---|---|---|
| K21 | G | Pindai kartu kios | Satu kartu sah mencatat satu kedatangan | Pindaian ulang tidak menggandakan kehadiran |
| K22 | G | Buka kamera kios | Perangkat uji melepas kamera saat ditutup | Izin ditolak menawarkan masukan manual |
| K54 | G | Ambil gambar lembar | Galeri tiruan dan kamera membaca lembar sama | Lampu tidak tersedia tidak menghentikan koreksi |
| P38 | G | Cocokkan lembar | Identitas dan versi cocok mengizinkan koreksi | Kode asing tidak menautkan peserta |
| P39 | G | Beralih ke galeri | Kamera dilepas saat dialog ditutup | Izin ditolak tidak membuat hasil kosong |

## S06

[Kartu S06](../sesi/S06.md)

| Audit | Pelaku | Pemicu | Hasil yang diharapkan | Kegagalan atau batas |
|---|---|---|---|---|
| A60 | G | Gabung dua draf | Perubahan bidang berbeda dapat ditinjau bersama | Bidang sama memerlukan pilihan |
| P49 | G | Coba ulang simpan | Draf utuh tersimpan sekali setelah pulih | Konflik versi tidak menimpa revisi baru |

## S07

[Kartu S07](../sesi/S07.md)

| Audit | Pelaku | Pemicu | Hasil yang diharapkan | Kegagalan atau batas |
|---|---|---|---|---|
| A61 | G | Segarkan daftar | Satu perubahan memperbarui baris terkait | Permintaan basi tidak mengembalikan hak lama |

## S08

[Kartu S08](../sesi/S08.md)

| Audit | Pelaku | Pemicu | Hasil yang diharapkan | Kegagalan atau batas |
|---|---|---|---|---|
| A06 | G | Lengkapi profil bertahap | Tahun dan kelas tersimpan saat kembali | Profil belum lengkap menahan langkah terkait |
| A13 | G | Buka kartu portal | Kartu aktif menuju kelas pilihan | Tautan langsung ke kartu terlarang ditolak |
| A17 | G | Pilih tema dan bunyi | Kontras dan pilihan senyap bertahan saat muat ulang | Izin audio ditolak tidak menggagalkan simpan |
| A19 | G | Telusuri bantuan | Cari presensi membuka bab terkait | Pencarian kosong memberi jalan kembali |
| A20 | G | Tampilkan sapaan | Tanggal rekaan cocok memicu sapaan pribadi | Profil tanpa tanggal tidak memicu sapaan |

## S09

[Kartu S09](../sesi/S09.md)

| Audit | Pelaku | Pemicu | Hasil yang diharapkan | Kegagalan atau batas |
|---|---|---|---|---|
| A01 | G | Masuk lalu keluar | Sesi berakhir dan data privat tab bersih | Sesi kedaluwarsa menolak muat ulang |
| A02 | A | Ajukan akun guru | Persetujuan sah memberi keanggotaan Aruna | Permohonan tertunda belum membuka sekolah |
| A04 | G | Ganti sandi awal | Masuk ulang dengan sandi baru berhasil | Tautan pemulihan bekas ditolak |
| A07 | G | Cari rombel paralel | Kelas 4A dan 4B dapat dibedakan | Nama sekolah sama tidak memilih otomatis |
| A31 | P | Buat akun terkelola | Identitas unik dapat ditautkan ke sekolah | Duplikat tidak membuat akun kedua |
| A32 | P | Nonaktifkan lalu aktifkan | Hanya izin yang masih sah berlaku lagi | Penghapusan tanpa persetujuan ditahan |
| A33 | P | Buka pohon sekolah | Filter wilayah mempersempit daftar anggota | Wilayah senama tidak tercampur |

## S10

[Kartu S10](../sesi/S10.md)

| Audit | Pelaku | Pemicu | Hasil yang diharapkan | Kegagalan atau batas |
|---|---|---|---|---|
| A08 | A | Tugaskan guru mapel | Matematika 4A muncul pada guru terpilih | 4B tidak memberi akses tulis |
| A09 | A | Setujui pindah | Keanggotaan baru aktif setelah persetujuan | Penolakan menjaga kelas asal |
| A10 | G | Beralih kelas | Dua tugas sah menghasilkan dua tampilan terpisah | Respons lama tidak menimpa kelas baru |
| A11 | A | Gabung rombel | Dua permintaan sama menghasilkan satu keanggotaan | Benturan identitas meminta peninjauan |
| A34 | W | Lihat binaan | Agregat berisi sekolah dalam penugasan | Pengecualian juga berlaku saat ekspor |
| A35 | W | Tinjau portal pengawas | Daftar binaan terotorisasi tetap tersedia | Tanpa keputusan produk tidak ada aktivasi mandiri |
| K08 | G | Pilih tugas mapel | Guru melihat kelas pada jadwal tugasnya | Penghapusan tugas menutup akses nilai |
| P03 | A | Tetapkan pengampu | Guru terpilih melihat mapel tugas | Penugasan lampau tidak membuka tahun baru |

## S11

[Kartu S11](../sesi/S11.md)

| Audit | Pelaku | Pemicu | Hasil yang diharapkan | Kegagalan atau batas |
|---|---|---|---|---|
| K03 | G | Tambah siswa | Nomor berawalan nol tetap utuh | Identitas ganda menahan simpan |
| K04 | G | Buka detail siswa | Profil terpilih sesuai keanggotaan | Guru kelas lain tidak melihat rincian |
| K05 | G | Impor daftar | Ulangan berkas sama tidak menambah anggota | Kolom wajib hilang menahan penerapan |
| K06 | G | Kenali kolom Dapodik | Judul bergeser tetap dipetakan lewat pratinjau | Dua kandidat judul perlu pilihan |
| K07 | A | Satukan identitas siswa | Riwayat dua rujukan menuju identitas terkonfirmasi | Nama sama tanpa bukti tidak cukup |

## S12

[Kartu S12](../sesi/S12.md)

| Audit | Pelaku | Pemicu | Hasil yang diharapkan | Kegagalan atau batas |
|---|---|---|---|---|
| A16 | G | Unduh paket periode | Arsip memuat dua dokumen periode pilihan | Satu gagal tidak menghasilkan klaim lengkap |
| A18 | G | Atur kertas | Ganti A4 ke F4 mengubah ukuran keluaran | Pilihan asing meminta ukuran sah |
| K45 | G | Siapkan sampul | Identitas dan tanggal tanda tangan sesuai periode | Data wajib kurang menahan pengesahan |
| K46 | G | Saring keluaran | Tanggal awal dan akhir ikut hasil cetak | Rentang terbalik ditolak |
| K47 | G | Ajukan lalu tarik | Penarikan sah mengakhiri permintaan terbuka | Versi disahkan tidak bisa ditarik sepihak |
| K48 | K | Sahkan dokumen | Cetak mengikuti versi terkunci | Perubahan sesudah sah memerlukan revisi |

## S13

[Kartu S13](../sesi/S13.md)

| Audit | Pelaku | Pemicu | Hasil yang diharapkan | Kegagalan atau batas |
|---|---|---|---|---|
| P44 | G | Uji model tiruan | Model terpilih menghasilkan respons contoh | Kuota habis tidak menampilkan kunci |
| P45 | P | Atur model per fitur | Model cadangan hanya dipakai jika diizinkan | Model nonaktif tidak bisa dipilih |
| P46 | G | Batalkan pembuatan | Pengguna dapat melanjutkan dari draf | Respons terlambat tidak menimpa suntingan |
| P47 | G | Tinjau saran otomatis | Hanya bagian yang diterima masuk modul | Masukan pribadi tidak diteruskan |

## S14

[Kartu S14](../sesi/S14.md)

| Audit | Pelaku | Pemicu | Hasil yang diharapkan | Kegagalan atau batas |
|---|---|---|---|---|
| A48 | K | Rencanakan kegiatan | Kelas sasaran menerima program terpilih | Draf belum terbit tidak mengganti program aktif |
| P01 | G | Pilih kurikulum | Kelas dan semester menampilkan tujuan terkait | Kelas tanpa data tidak memakai kelas tetangga |
| P02 | G | Urutkan alur tujuan | Dua tujuan tampil menurut urutan ajar | Urutan ganda perlu tinjauan |
| P04 | G | Sesuaikan materi | Ubah lokal mempertahankan master | Konflik master baru menahan penimpaan |
| P05 | K | Terbitkan kokurikuler | Kelas sasaran melihat rencana sah | Isian manual tidak terganti saran |
| P06 | G | Pilih versi mapel | Satu mapel pindah ke v2 | Mapel lain tetap v1 |

## S15

[Kartu S15](../sesi/S15.md)

| Audit | Pelaku | Pemicu | Hasil yang diharapkan | Kegagalan atau batas |
|---|---|---|---|---|
| P10 | P | Siapkan master | Kandidat hasil baca PDF bisa ditinjau | Impor tidak menerbitkan kandidat otomatis |
| P11 | P | Tautkan referensi | Nomor halaman membuka bukti yang tepat | Halaman di luar buku ditandai |
| P12 | P | Audit alokasi | Koreksi tampil pada riwayat dan jumlah baru | Keputusan lama tidak mengubah versi terkunci |

## S16

[Kartu S16](../sesi/S16.md)

| Audit | Pelaku | Pemicu | Hasil yang diharapkan | Kegagalan atau batas |
|---|---|---|---|---|
| K09 | G | Buka kalender | Acara semester pilihan tampil berurutan | Ganti tahun membuang hasil lama dari layar |
| K10 | G | Pilih tanggal libur | Libur nasional dan lokal terlihat pada tanggal sama | Klik ulang tidak menduplikasi acara |
| K11 | G | Sesuaikan libur | Pratinjau menunjukkan jurnal yang berbenturan | Jurnal final tidak dipindah diam-diam |
| K12 | G | Susun jadwal manual | Dua sesi berurutan diterima | Akhir sebelum awal ditolak |
| K13 | G | Hitung jam pelajaran | Tiga sesi dua JP memberi enam JP | Kelebihan alokasi memicu peringatan |
| K14 | G | Susun jadwal otomatis | Usulan memenuhi ketersediaan guru | Dua kelas bersamaan menampilkan konflik |
| K15 | G | Pakai jadwal sementara | Tanggal dalam masa berlaku memakai pengganti | Di luar rentang kembali ke versi asal |
| K16 | G | Kunci jadwal | Jurnal tetap menunjuk sesi asal | Penghapusan sesi terkait perlu penyelesaian |

## S17

[Kartu S17](../sesi/S17.md)

| Audit | Pelaku | Pemicu | Hasil yang diharapkan | Kegagalan atau batas |
|---|---|---|---|---|
| P07 | G | Bagi program tahunan | Dua semester menjumlah ke alokasi tahunan | Selisih satu JP ditandai |
| P08 | G | Rencanakan ulang | Libur menggeser sesi bebas | Sesi terkunci tidak berubah |
| P09 | G | Cetak program | Tujuan dan waktu mengikuti revisi terpilih | Ekspor gagal tidak mengubah status persetujuan |

## S18

[Kartu S18](../sesi/S18.md)

| Audit | Pelaku | Pemicu | Hasil yang diharapkan | Kegagalan atau batas |
|---|---|---|---|---|
| K17 | G | Isi presensi kelas | Hari dan kelas sama memuat ulang status terakhir | Siswa belum dinilai tidak dianggap hadir |
| K18 | G | Isi presensi mapel | Hanya peserta mapel masuk daftar | Penyimpanan tidak menimpa presensi kelas |
| K19 | G | Rekap presensi | Dua bulan terpilih sesuai rekap semester | Hari tanpa data tidak menambah alpa |
| K20 | G | Koreksi presensi | Perubahan menyimpan riwayat sebelum dan sesudah | Kiriman kosong tidak menghapus daftar |

## S19

[Kartu S19](../sesi/S19.md)

| Audit | Pelaku | Pemicu | Hasil yang diharapkan | Kegagalan atau batas |
|---|---|---|---|---|
| P13 | G | Kirim topik | RPM dan bank soal menerima tujuan pilihan | Tujuan versi asing ditolak |
| P14 | G | Buat modul mandiri | Modul tersimpan tanpa memajukan alur tujuan | Modul terstruktur tanpa tujuan ditahan |
| P15 | G | Hitung sisa fokus | Alokasi enam JP terpakai dua menyisakan empat | Usulan lima JP memicu peringatan |
| P16 | G | Bagi pertemuan | Dua JP masing-masing 35 menit memberi 70 menit | Nomor berulang membatalkan pembagian |
| P17 | G | Ganti model belajar | Tahap baru mengikuti model pilihan | Jumlah menit salah menahan finalisasi |
| P18 | G | Sunting lampiran | Rubrik dan evaluasi bertahan saat buka ulang | Kunci guru tidak masuk cetak siswa |
| P19 | G | Susun modul tahunan | Rekap program mengikuti kegiatan terpilih | Kegiatan tanpa kelas tidak terbit |

## S20

[Kartu S20](../sesi/S20.md)

| Audit | Pelaku | Pemicu | Hasil yang diharapkan | Kegagalan atau batas |
|---|---|---|---|---|
| P20 | G | Revisi modul | Versi baru dapat dibandingkan dengan asal | Gagal simpan tidak menghapus versi sebelumnya |
| P21 | G | Cetak beberapa modul | Urutan pada Word dan PDF mengikuti pilihan | Versi tidak sah tidak mendapat penanda sah |
| P36 | G | Buka soal lama | Tahun dan isi cocok dalam mode baca | Indeks tanpa isi tidak dianggap soal kosong |

## S21

[Kartu S21](../sesi/S21.md)

| Audit | Pelaku | Pemicu | Hasil yang diharapkan | Kegagalan atau batas |
|---|---|---|---|---|
| K23 | G | Catat jurnal manual | Tanggal dan kegiatan terbaca saat dibuka ulang | Kegiatan kosong menahan simpan |
| K24 | G | Isi dari jadwal | Dua sesi mapel sama tetap terpisah | Impor ulang tidak memberi jurnal ganda |
| K25 | G | Tandai pelaksanaan | Satu baris berubah tanpa menyentuh sesi lain | Kegagalan massal menunjukkan baris tertunda |
| K26 | G | Kaitkan kegiatan | Kegiatan sekolah menghasilkan entri terkait | Pembersihan tidak menghapus jurnal manual |
| K27 | G | Susun refleksi | Jurnal dalam pekan terpilih menjadi bahan | Kegagalan bantuan otomatis menjaga tulisan guru |
| P22 | G | Cari jurnal | Hasil Excel sama dengan rentang pencarian | Rentang kosong tidak mengekspor seluruh tahun |
| P23 | G | Ambil kegiatan | Dua sesi sah menghasilkan dua rujukan | Pengulangan tidak menggandakan jurnal |
| P24 | G | Tandai massal | Hanya baris terpilih berubah | Baris terkunci melaporkan penolakan |
| P25 | G | Buat refleksi pekanan | Catatan pilihan saja menjadi masukan | Respons gagal tidak menghapus draf |
| P26 | G | Cetak refleksi | Pemisahan pekan menjaga pasangan jurnal dan refleksi | Tanpa data tampil keterangan kosong |

## S22

[Kartu S22](../sesi/S22.md)

| Audit | Pelaku | Pemicu | Hasil yang diharapkan | Kegagalan atau batas |
|---|---|---|---|---|
| K28 | G | Bagi piket | Enam anggota dibagi tiga hari secara merata | Anggota nonaktif tidak masuk jadwal |
| K31 | G | Catat anekdot | Cetak hanya memuat siswa dan tanggal pilihan | Tanpa siswa tidak ada surat |
| K32 | G | Catat konseling | Petugas berizin membaca tindak lanjut | Daftar umum tidak menampilkan isi privat |
| K33 | G | Catat prestasi | Prestasi masuk periode terpilih | Tanggal tidak sah ditolak |
| K34 | G | Isi asesmen awal | Perubahan rincian memperbarui ringkasan | Entri kosong tidak mendapat predikat |

## S23

[Kartu S23](../sesi/S23.md)

| Audit | Pelaku | Pemicu | Hasil yang diharapkan | Kegagalan atau batas |
|---|---|---|---|---|
| K29 | G | Hitung tabungan | Saldo 20 ditambah 5 dikurangi 3 menjadi 22 | Saldo awal kosong tidak menggantikan nilai lama |
| K30 | G | Rekap iuran | Dua pembayaran 4 dari tagihan 10 menyisakan 2 | Pengulangan bukti sama tidak mengurangi lagi |

## S24

[Kartu S24](../sesi/S24.md)

| Audit | Pelaku | Pemicu | Hasil yang diharapkan | Kegagalan atau batas |
|---|---|---|---|---|
| A44 | K | Lihat klaper | Mutasi antarkelas tidak menggandakan siswa | Siswa senama tidak digabung |
| A51 | K | Tinjau kenaikan | Keputusan terkunci cocok dengan daftar kelas | Perubahan jadwal tidak membuka keputusan |
| A53 | K | Siapkan kelulusan | Hanya keputusan final masuk daftar cetak | Keputusan tertunda tidak menghasilkan dokumen final |
| K35 | G | Pindahkan siswa | Satu peristiwa memindah keanggotaan bertanggal | Pengulangan menjaga saldo dan nilai |
| K36 | G | Hitung mutasi | Awal 10 masuk 2 keluar 1 menyisakan 11 | Pindah internal tidak menambah total sekolah |
| K37 | G | Usulkan kenaikan | Keputusan per siswa muncul pada tinjauan | Kelas akhir tidak naik ke kelas fiktif |
| K38 | K | Tetapkan keputusan | Saldo pindah sekali setelah konfirmasi | Proses terputus tidak menandai kelas selesai |

## S25

[Kartu S25](../sesi/S25.md)

| Audit | Pelaku | Pemicu | Hasil yang diharapkan | Kegagalan atau batas |
|---|---|---|---|---|
| A52 | K | Catat rapat dan surat | Agenda terkait satu notulen dan periode | Nomor ganda perlu tinjauan |
| K39 | G | Catat tamu | Pendaftaran QR muncul pada buku hari itu | Halaman publik tidak mengungkap daftar tamu |
| K40 | G | Tautkan humas | Kunjungan terpilih muncul sekali di kegiatan | Melepas tautan menjaga catatan asal |
| K41 | G | Bagikan notulen | Peserta berizin membuka versi rapat | Penerima tanpa hak sunting gagal mengubah |

## S26

[Kartu S26](../sesi/S26.md)

| Audit | Pelaku | Pemicu | Hasil yang diharapkan | Kegagalan atau batas |
|---|---|---|---|---|
| A45 | K | Rekap sarana | Aset tertaut dihitung sekali | Barang tanpa pasangan ditandai |
| K42 | A | Catat inventaris | Kode dan lokasi tampil pada rekap | Kode ganda perlu keputusan |
| K43 | A | Baca daftar aset | Tabel PDF terbaca masuk pratinjau | Halaman tak terbaca ditandai |
| K44 | A | Tautkan barang | Satu pasangan pasti dapat dikonfirmasi | Dua kandidat tidak digabung otomatis |

## S27

[Kartu S27](../sesi/S27.md)

| Audit | Pelaku | Pemicu | Hasil yang diharapkan | Kegagalan atau batas |
|---|---|---|---|---|
| P27 | G | Buat butir | Tipe dan tingkat kesulitan terbaca ulang | Pilihan tanpa kunci menahan terbit |
| P28 | G | Pilih target ujian | Tujuan sesuai mapel dan periode | Target lintas kelas ditolak |
| P29 | G | Geser tanggal ujian | Agenda mengikuti tanggal baru | Jurnal terlaksana menahan perubahan |
| P30 | G | Susun bentuk soal | Pasangan dan pilihan jamak mempertahankan kunci | Rujukan pilihan hilang menahan terbit |
| P31 | G | Hitung skor paket | Bobot 2 dan 3 menghasilkan total 5 | Bobot negatif ditolak |
| P32 | G | Buat paket bertahap | Tahap kedua menjaga bahasa dan butir awal | Butir duplikat ditandai |
| P33 | G | Sunting paket kedua | Perubahan hanya terlihat di paket tujuan | Versi terbit tidak tertimpa |
| P34 | G | Cetak naskah | Skor akhir tiap butir cocok dengan kisi-kisi | Kunci tidak ikut naskah siswa |

## S28

[Kartu S28](../sesi/S28.md)

| Audit | Pelaku | Pemicu | Hasil yang diharapkan | Kegagalan atau batas |
|---|---|---|---|---|
| K51 | G | Isi formatif | Angka nol tersimpan terpisah dari kosong | Nilai di atas 100 ditolak |
| K52 | G | Susun program penilaian | Target terpilih menghasilkan satu agenda | Target belum lengkap menahan terbit |
| K53 | G | Ambil paket soal | Kunci dan skor sesuai versi terbit | Paket kelas lain ditolak |
| K57 | G | Impor nilai | Nomor 007 tetap cocok dan nilai nol terbaca | Baris ambigu ditahan |
| K58 | G | Hitung KKTP | Ambang 70 dan 81 menghasilkan 76 | Ambang hilang menahan klasifikasi |
| P35 | G | Hubungkan penilaian | Program dan pemindai memakai versi paket sama | Jurnal pelaksanaan menahan hapus |

## S29

[Kartu S29](../sesi/S29.md)

| Audit | Pelaku | Pemicu | Hasil yang diharapkan | Kegagalan atau batas |
|---|---|---|---|---|
| K55 | G | Koreksi isian | Skor manual bertahan setelah buka ulang | Skor melebihi bobot ditolak |
| K56 | G | Teruskan analisis | Hasil peserta terpilih masuk sekali | Kunci berbeda memblokir pemindahan |
| P37 | G | Cetak lembar jawaban | Kode dan penanda kalibrasi utuh pada PDF | Perubahan skala memberi peringatan |
| P40 | G | Tinjau jawaban | Pilihan meragukan masuk tinjauan visual | Kunci belum lengkap menahan hasil |
| P41 | G | Beri skor isian | Total mengikuti bobot dan tinjauan guru | Isian tertunda tidak dianggap salah otomatis |
| P42 | G | Lanjutkan koreksi | Daftar membedakan belum mulai dan draf | Dua tab berselisih memicu konflik |
| P43 | G | Kirim hasil sumatif | Ambang dan versi masuk analisis yang sesuai | Pengulangan tidak menambah nilai |

## S30

[Kartu S30](../sesi/S30.md)

| Audit | Pelaku | Pemicu | Hasil yang diharapkan | Kegagalan atau batas |
|---|---|---|---|---|
| K59 | G | Kelompokkan tindak lanjut | Ambang 75 memisahkan 74 dari 75 dan 89 | Remedial keempat tidak menimpa tiga hasil |
| K60 | G | Pratinjau konversi | Kasus acuan di bawah menjaga urutan | Tanpa kebijakan sah nilai asli tetap |
| K61 | G | Hitung rapor | Bobot 50 25 25 pada 80 60 100 memberi 80 | Bobot total 90 menahan penetapan |
| K62 | G | Susun deskripsi | Tujuan tertinggi dan terendah sesuai skor | Tanpa tujuan tidak ada deskripsi rekaan |
| K63 | G | Rekap kelas | Matriks ekspor sama dengan urutan layar | Peringkat nonaktif tidak muncul |
| K64 | G | Ukur serapan | Target 90 dengan nilai 60 dan 80 memberi 63 | Kelas kosong tidak bernilai nol |

## S31

[Kartu S31](../sesi/S31.md)

| Audit | Pelaku | Pemicu | Hasil yang diharapkan | Kegagalan atau batas |
|---|---|---|---|---|
| K65 | G | Isi templat tujuan | Urutan tujuan dan rumus di luar isian terjaga | Versi asing ditolak tanpa mengubah sumber |
| K66 | G | Isi templat nilai | Nomor 007 cocok meski nama kembar | Dua identitas sama menahan baris ambigu |

## S32

[Kartu S32](../sesi/S32.md)

| Audit | Pelaku | Pemicu | Hasil yang diharapkan | Kegagalan atau batas |
|---|---|---|---|---|
| A14 | G | Hitung progres | Dua dari tiga dokumen sah menyisakan satu | Salinan versi lama tidak menambah progres |
| A15 | G | Buka rincian progres | Klik kekurangan menuju dokumen yang benar | Tugas dicabut menutup rincian |
| K01 | G | Buka jadwal hari ini | Dua sesi tampil sesuai urutan waktu | Hari libur tidak menampilkan kewajiban palsu |
| K02 | G | Buka tindak lanjut | Jurnal kosong menuju sesi terkait | Sesi selesai tidak ditagih ulang |

## S33

[Kartu S33](../sesi/S33.md)

| Audit | Pelaku | Pemicu | Hasil yang diharapkan | Kegagalan atau batas |
|---|---|---|---|---|
| A41 | K | Buka dasbor sekolah | Ringkasan dan rincian guru cocok | Guru pindah tidak membuka catatan sekolah baru |
| A42 | K | Perbarui identitas sekolah | Dokumen baru memakai logo terpilih | Dokumen sah lama tetap utuh |
| A43 | A | Kelola direktori pegawai | Kelengkapan mengikuti anggota aktif | Anggota keluar kehilangan akses |
| A49 | K | Susun program kerja | Kegiatan bertanggal muncul di tahun sesuai | Periode tidak sah ditolak |
| A50 | K | Revisi rencana tahunan | Struktur dan dokumen mengikuti revisi terpilih | Revisi lama tidak menimpa pengesahan |
| A54 | K | Ekspor dokumen sekolah | Kolom lebar terbaca pada pratinjau dan hasil | Pustaka gagal memberi opsi cetak ulang |
| A55 | K | Tinjau menu kepala sekolah | Modul siap membuka fungsi yang sesuai | Kerangka tanpa kontrak tidak membuka layar kosong |

## S34

[Kartu S34](../sesi/S34.md)

| Audit | Pelaku | Pemicu | Hasil yang diharapkan | Kegagalan atau batas |
|---|---|---|---|---|
| A36 | P | Pantau instansi | Filter kelas membatasi guru dan ringkasan | Pencabutan hak menutup unduhan |
| A37 | K | Tindak lanjuti tugas | Jawaban terkait tugas dan periode asal | Pengiriman ulang tidak menggandakan jawaban |
| A46 | K | Jadwalkan supervisi | Guru melihat jadwal miliknya | Benturan waktu ditahan |
| A47 | K | Nilai supervisi | Tanggapan guru terikat versi instrumen | Guru tidak dapat mengganti skor penilai |

## S35

[Kartu S35](../sesi/S35.md)

| Audit | Pelaku | Pemicu | Hasil yang diharapkan | Kegagalan atau batas |
|---|---|---|---|---|
| A21 | G | Baca pengumuman | Konfirmasi dua kali mengurangi angka sekali | Gagal simpan mempertahankan status belum dibaca |
| A22 | A | Simulasikan pengingat | Simulasi kekurangan mengantre satu pesan | Dokumen lengkap atau jadwal mati tidak mengirim |
| A23 | G | Balas pesan privat | Hanya dua pihak melihat percakapan | Guru lain tidak dapat membuka utas |
| A26 | G | Pasang aplikasi | Notifikasi tiruan membuka konteks yang sah | Izin ditolak tetap memungkinkan akses biasa |
| A27 | G | Muat versi baru | Setelah sinkronisasi pengguna bisa memuat ulang | Draf kotor menunda pemuatan paksa |
| A30 | G | Bangunkan tab | Perubahan terbaru masuk sekali | Koneksi putus menjaga draf |

## S36

[Kartu S36](../sesi/S36.md)

| Audit | Pelaku | Pemicu | Hasil yang diharapkan | Kegagalan atau batas |
|---|---|---|---|---|
| A28 | G | Kirim diskusi | Balasan muncul pada utas asal | Teks aktif ditampilkan aman |
| A29 | P | Moderasi diskusi | Moderator menyembunyikan kiriman dengan alasan | Penulis biasa gagal memoderasi orang lain |
| A38 | P | Atur portal | Perubahan versi aktif terlihat di sekolah tujuan | Konflik versi mempertahankan konfigurasi terbaru |
| A39 | P | Pantau biaya | Ringkasan mencantumkan periode dan satuan | Metrik tidak tersedia tidak tampil sebagai nol |
| A40 | P | Batasi cakupan tagihan | Biaya layanan tetap terpisah dari pengguna | Tanpa kebijakan tidak ada penagihan atau blokir |

## S37

[Kartu S37](../sesi/S37.md)

| Audit | Pelaku | Pemicu | Hasil yang diharapkan | Kegagalan atau batas |
|---|---|---|---|---|
| A56 | G | Arsipkan periode | Baca ulang mengembalikan kelas dan tahun asal | Tahun berbeda tidak tertimpa |
| A57 | P | Simulasikan retensi | Daftar dampak terpisah per periode | Tanpa otorisasi tidak ada penghapusan |
| A58 | P | Bandingkan integritas | Dua salinan lengkap menandai selisih satu tanggal | Bacaan parsial tidak memicu pemulihan |
| A59 | P | Pulihkan selektif | Satu tambahan muncul sekali setelah ulangan | Konflik membatalkan seluruh pilihan |
| K49 | G | Unduh arsip tahun | Berkas pilihan dapat dibuka ulang | Bagian hilang menandai hasil parsial |
| K50 | G | Buka tahun lampau | Tampilan baca mempertahankan konteks asal | Kembali ke tahun aktif tidak membawa perubahan lama |

## Kasus acuan K60

Sumber statis berupa perhitungan di `sandi.html` baris 6516–6520 dan 6574–6715. S30 menguji kesetaraan hanya untuk kebijakan yang dipilih sekolah. Pisahkan hasil konversi dari nilai mentah. Tahan nilai kosong atau di luar rentang 0 sampai 100 sebelum konversi.

1. Pisahkan peserta yang dikecualikan. Pertahankan nilai awalnya setelah pembulatan. Kelompokkan sisanya menurut nilai awal di bawah ambang atau tuntas.
2. Untuk kelompok remedial, ambil 60% nilai awal dan 40% remedial terbaik. Tanpa remedial, gunakan nilai awal sebagai dasar.
3. Hitung selisih nilai awal tertinggi dan terendah kelompok remedial. Bagi tujuh dan bulatkan ke atas. Batasi rentang sampai lima poin dan ruang tersisa menuju 100. Jika ada peserta tuntas, sisakan dua poin tanpa membuat rentang negatif.
4. Urutkan nilai dasar unik dengan enam desimal. Petakan secara linier dari nilai dasar terendah hingga tertinggi ke rentang tadi. Bulatkan ke poin terdekat. Jika semua sama, gunakan nol.
5. Jika jumlah nilai unik tidak melebihi rentang ditambah satu, gunakan minimal nomor urut dari nol sebagai tambahan. Batasi tambahan pada rentang. Tambahkan ke ambang tanpa menurunkan nilai awal yang dibulatkan.
6. Tanpa kelompok remedial, pertahankan nilai tuntas yang dibulatkan. Jika ada remedial, mulai batas bawah dua poin di atas hasil remedial tertinggi. Batasi pada 100.
7. Urutkan nilai tuntas yang dibulatkan. Ambil nilai terbesar antara nilai asal dan batas bawah. Naikkan batas menjadi hasil itu ditambah satu untuk nilai berbeda berikutnya. Nilai sama mendapat hasil sama. Hasil maksimal 100.

Pada ambang 75, uji nilai awal 50, 64, 75, 76 dan 90. Berikan remedial 80 dan 84 untuk dua peserta pertama. Dasar keduanya menjadi 62 dan 72. Rentang dua poin memberi hasil akhir 75, 77, 79, 80 dan 90. Ulangi dengan urutan peserta terbalik. Hasil tiap peserta harus tetap sama.
