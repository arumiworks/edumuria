# Interaksi yang perlu diuji

Setiap bagian memakai [kontrak rute, peran dan penolakan](rute.md). Nama berkas dan baris merujuk pada pembanding lokal. “Terlihat” berarti ada jejak statis. “Usulan” menentukan hasil yang perlu diuji tanpa bergantung pada pembanding. Uji di bawah belum dijalankan pada aplikasi. Gunakan [contoh](contoh.md), [aturan](aturan.md) dan [skenario](skenario.md) bersama tabel rute.

## Pintasan dan dialog

- Portal meneruskan jenis aplikasi dan penanda simulasi (`index.html` 6544–6574). Penanda `sa` memilih tampilan (4546–4552). Usulan S02 untuk A12 membatasi simulasi ke data rekaan. Parameter tidak memberi hak pusat.
- Saat guru membuka kekurangan dari progres, `administrasi.html` 5489–5506 membaca bagian, tanggal, mata pelajaran, jenis dan kegiatan. Usulan S32 untuk A15 dan K01 hanya membuka presensi atau jurnal dengan konteks yang sah. Jika tanggal tidak valid, minta pilihan baru. Jangan menyimpan saat berpindah.
- Escape menutup menu kepala sekolah (`index.html` 5353 dan `superadmin.html` 7332) atau menu paket (`bank-soal.html` 5153). Escape juga membatalkan pilihan jadwal dan penyuntingan jurnal. Tombol Kembali membatalkan penyuntingan jurnal (`administrasi.html` 12088, 16781, 16818). Usulan S03 untuk A63 menutup hanya lapisan aktif. Jika ada perubahan, tawarkan simpan draf atau batalkan. Kembalikan fokus ke pemicu.
- Menu layar kecil menahan fokus dan menutup saat pengguna memilih tindakan (`edunexa-pratinjau-hp.js` 316–386). Di panduan, Enter atau spasi memperbesar gambar dan Escape menutupnya (`tutorial.html` 864–868). Usulan S08 untuk A19 mempertahankan posisi baca.
- Dari catatan kejadian, tindakan bimbingan mengisi formulir (`administrasi.html` 17806). Usulan S22 untuk K32 menyalin konteks ke draf setelah Hono memastikan hak. Jika pengguna batal, jangan buat layanan bimbingan.

## F03

S12, K45, `/kelas/dokumen`. Terlihat di `administrasi.html` 56–57 dan `edunexa-pratinjau-hp.js` 3–20, 81–149, 156–210. Pada lebar sampai 760 piksel, panel menyesuaikan lebar, mendukung cubit, tombol dan Ctrl dengan roda tetikus. Bingkai pengesahan memerlukan tombol. Pemuatan pada setiap halaman lain belum terbukti.

Usulan untuk G dan K yang boleh membaca versi pilihan. Gunakan lebar asli A4 tegak 210 mm, mendatar 297 mm atau F4 tegak 215 mm. Pilih ukuran asli atau pas layar. Perbesar sampai empat kali dari skala pas, geser lalu kembali ke pas layar. Pastikan tepi tabel kembali terlihat, posisi mendatar kembali ke awal dan panel lain tidak berubah. Uji batas 760 dan 761 piksel serta perangkat sentuh. Bandingkan ukuran, urutan dan pemisahan halaman cetak sebelum dan sesudah pembesaran. Tolak akses dokumen jika hak dicabut.

## F04

S14, P05 dan A48, `/kelas/kurikulum`. Terlihat di `administrasi.html` 8515–8543 dan 8652. `shared-cocurricular-autofill.js` 83–173 memilih katalog dahulu, lalu kata kunci nama dan keterangan. Jika tidak cocok, fungsi memakai pola praktik umum yang perlu ditinjau. Baris 178–201 melengkapi kegiatan lama. Pasangan nama dan kode tema dapat berubah bila salah satunya kosong.

Usulan untuk G setelah K menyediakan rencana. Tampilkan sumber saran. Batasi mata pelajaran sesuai kelas. Tawarkan tema, jenis, dimensi, mata pelajaran terkait dan hasil proyek atau fokus serta bentuk pembiasaan. Jika nama kosong, jangan mengisi. Jika hanya kode tema yang kosong, pertahankan nama manual dan minta pengguna memastikan pasangan. Uji satu kecocokan katalog, kecocokan kata kunci dan tanpa kecocokan. Simpan hanya bagian kosong yang disetujui. Jika G menolak, pertahankan seluruh isian.

## F05

S15, P10, `/pusat/master`. Terlihat di `superadmin.html` 5942–5943, 5958. Pembaca menerima versi lokal tunggal atau kumpulan versi, melewati entri tanpa ID, pemetaan atau lingkup dan mengganti ID ganda. Ekspor kandidat terpisah dari penerbitan. Bukti ini terbatas pada penyimpanan lokal.

Usulan untuk P dengan mandat master. Tinjau format JSON, lingkup, versi dan setiap pemetaan sebelum menyimpan. Uji ekspor dan impor kembali v1 serta kumpulan v1 dan v2. Jika ID v1 ada, tampilkan benturan dan tawarkan salinan ber-ID baru dengan rujukan asal. Batalkan tanpa perubahan bila pengguna menolak. Laporkan alasan tiap entri cacat. Ekspor kandidat tidak mengaktifkan versi atau mengubah rujukan sekolah. Hono menolak G yang mencoba menerbitkan.

## F09

S19, P16 dan P17, `/rpm`. Terlihat di `rpm-generator.html` 2901 dan 4214 saat penyesuaian dan cetak. `edunexa-tambal-tanggal.js` 105–126 mencocokkan nomor pertemuan, halaman identitas, tanggal, menit dan sampul. Fungsi menolak susunan yang tidak dapat dicocokkan.

Usulan untuk G pemilik modul. Tinjau jadwal baru sebelum menyimpan revisi. Saat durasi berubah, bagi menit bulat sesuai bobot lama dengan sedikitnya satu menit tiap tahap. Uji perubahan 10, 20, 10 menjadi 15, 30, 15 untuk 60 menit. Pastikan tanggal, jumlah menit tahap, identitas dan sampul konsisten. Isi kegiatan tidak berubah. Jika nomor ganda, halaman kurang atau menit tidak cukup, tolak seluruh perubahan. Pratinjau cetak tidak menyimpan.

## F10

S19, P17, `/rpm`. Tutorial bagian model dan `tutorial.html` 624 memuat contoh. `rpm-generator.html` 801, 5002–5092 dan 5350–5389 memuat pilihan, saran dan lima urutan. Nomor baris tutorial berbeda dari jejak awal kartu.

| Pilihan | Tahap menurut urutan tampilan |
|---|---|
| PjBL | Pertanyaan dasar, rancangan proyek, jadwal, pemantauan, presentasi hasil, evaluasi pengalaman |
| Inkuiri dan Discovery | Stimulasi, rumusan masalah, pengumpulan data, pengolahan, pembuktian, simpulan |
| Problem Solving | Orientasi, rumusan masalah, informasi, pilihan solusi, penerapan, evaluasi |
| Game Based Learning | Tujuan, aturan, permainan, umpan balik, pembahasan, refleksi |
| Diskusi kelompok dan eksplorasi | Orientasi, kelompok dan peran, eksplorasi, diskusi, presentasi, refleksi |

Usulan untuk G. Pilih satu model per pertemuan. Simpan lalu buka ulang setiap pilihan. Pastikan urutan dan menit sesuai pilihan manual meskipun saran berubah. Jika model lama asing, tampilkan nama asal. Minta pilihan sebelum mengganti. Jika G batal, pertahankan v1.

## F12

S28, P35 dengan S27, `/soal/paket`. Terlihat di `bank-soal.html` 3266 dan 5291 yang memanggil 1518–1530. `edunexa-module-index.js` 284–299 memastikan revisi, rujukan paket, kunci terpilih, nilai, analisis dan jurnal. `annual-planner.js` 551–559 menilai kunci akibat nilai atau analisis. Jurnal diperiksa terpisah untuk rujukan resmi. Pembersihan isi terjadi sesudah transaksi. Peringatan dan percobaan ulang oleh pengguna belum terbukti.

Usulan untuk G pemilik naskah. Tinjau rujukan dan pastikan lagi saat menyimpan. Jika jurnal pelaksanaan cocok menurut mata pelajaran dan sasaran semester atau tanggal ujian, tolak meski jawaban kosong. Status tidak terlaksana saja tidak mengunci. Uji kunci terpilih, hasil tercatat, rujukan berubah atau pembacaan gagal. Semua membatalkan penghapusan. Jika aman, hapus dari daftar dan lepaskan semua rujukan terkait dalam satu transaksi. Pertahankan paket lain. Jika pembersihan isi gagal, tampilkan tertunda dan ulangi pembersihan saja.

## F13

S28, P31 dan P34 dengan S27, `/soal`. Terlihat di `tutorial.html` 639–641 dan `bank-soal.html` 4615–4657, 5316–5332. Skor mengikuti bentuk soal atau perubahan manual. Baris 3808 dan 4553 menempatkan skor setelah teks pertanyaan. Kesesuaian semua hasil cetak belum terbukti.

Usulan untuk G. Gunakan skor paket terbit berdasarkan nomor setelah pengurutan. Uji pilihan ganda bernilai 1, isian 2 dan uraian manual 5. Pastikan total 8. Tempatkan skor sekali di ujung pertanyaan sebelum pilihan. Jika perlu halaman baru, pertahankan baris terakhir dan skor bersama. Cocokkan naskah, kartu, kisi-kisi, Word, PDF dan penilaian. Jika skor hilang atau versi tidak cocok, hentikan ekspor final. Jangan menebak nilai.

## F15

S37, A58, `/pusat/arsip`. Terlihat di `superadmin.html` 4685, `edunexa-integrity-ui.mjs` 11–33 dan `edunexa-integrity-audit.mjs` 19–24, 43–44, 59–62. Dialog memuat pembanding JSON dan mengekspor laporan. Fungsi memastikan format, proyek dan lingkup semua data, instansi atau dokumen. Fungsi membedakan jumlah turun, nilai tidak pasti dan kunci presensi hilang. Pemeriksaan khusus kesamaan periode dan mata pelajaran belum terbukti.

Usulan untuk P dengan mandat audit. Ekspor dua rekaman tanpa identitas siswa. Bandingkan v1 dengan v2 untuk sekolah, periode, mata pelajaran dan cakupan yang sama. Jika satu pasangan tanggal dan mata pelajaran hilang dari pembacaan lengkap, tandai untuk ditinjau. Jika pembacaan tidak lengkap, beri status belum pasti. Jangan nyatakan dokumen hilang. Tolak laporan Bayu sebagai pembanding Aruna. Audit tidak memulihkan atau menulis data sekolah.

## F17

S37, A59 dan K50 dengan S12, `/arsip/lihat` dan `/pusat/arsip/pulihkan`. Terlihat di `administrasi.html` 5443–5444, `arsip-tahun-ajaran.html` 220 dan `edunexa-monitor-instansi.js` 1075. Ada rujukan pemulihan, penanda sesi lokal dan rujukan dokumen pantauan. Dialog pusat juga memuat `edunexa-recovery-ui-884.mjs` melalui `superadmin.html` 4676. Perilaku dua halaman tujuan dan ketersediaannya di produksi tidak terbukti.

Usulan pengganti berupa panel React. G membuka arsip miliknya secara lokal tanpa jaringan. P membuka dokumen pantauan hanya setelah Hono memastikan mandat. Jika sesi kedaluwarsa atau arsip rusak, hentikan pratinjau dan tawarkan pilih ulang. Jangan menggunakan data aktif sebagai pengganti. Untuk P berizin pemulihan, tampilkan selisih sumber dan tujuan. Batasi pilihan awal pada tambahan presensi, catatan, bimbingan, prestasi dan asesmen awal. Uji satu tambahan terpilih, satu dilewati dan pengulangan tanpa duplikasi. Jika versi berubah ke v2 atau hak dicabut, batalkan seluruh penyimpanan. S37 menentukan persetujuan produk sebelum mengaktifkan pemulihan.

## A-01

S09, A33, `/pusat/akun`. Terlihat di `index.html` 8136–8166. Dialog meminta persetujuan untuk menyelaraskan daftar anggota dengan akun. Fungsi mencari anggota tanpa akun dan entri hilang atau keliru. Cakupan aman per sekolah belum terbukti.

Usulan untuk P berizin direktori. Bandingkan akun aktif dan penempatan sah di Aruna dengan indeks anggota. Tinjau satu entri hilang, satu tidak sesuai dan satu tanpa akun. Setelah persetujuan, buat atau perbaiki indeks dan keluarkan hanya tautan usang. Jangan mengubah akun atau memberi hak baru. Jika pembacaan parsial, v2 muncul atau cakupan memuat Bayu tanpa mandat, tolak semua perubahan. Ulangi hasil sukses tanpa duplikasi.

## A-02

S25, K41, `/kelas/buku`. Terlihat di `administrasi.html` 17553 dan 17794–17805. Penulis memilih bagikan. Setelah persetujuan, fungsi menulis notulen sekolah lalu mencoba melepas entri kelas. Keutuhan dua langkah saat gagal belum terbukti.

Usulan untuk G penulis dengan izin berbagi. Tinjau penerima dan versi. Jika G menyetujui, tampilkan satu notulen kepada guru aktif Aruna dan pertahankan asal kelas. Uji pengulangan tanpa salinan ganda. Tolak perubahan oleh pembaca dan akses guru Bayu. Jika tahap kedua gagal, pertahankan sumber dan jangan terbitkan salinan sebagian.

## A-03

S28, P35, `/soal/paket`. Terlihat di `bank-soal.html` 4823–4845. Dialog menawarkan naskah lama atau gagal kirim. Fungsi memastikan isi, pemilik, semester, sasaran, status aktif dan ketiadaan rujukan sebelum menulis kembali tautan.

Usulan untuk G pemilik. Pilih satu naskah resmi aktif tanpa tautan. Tinjau tanggal dan sasaran. Setelah persetujuan, pulihkan tautan ke penilaian sekali tanpa membuat naskah baru. Jika varian, benturan tanggal, nilai, analisis, penanda hapus atau rujukan v2 ditemukan, tolak. Jangan menimpa kunci yang ada.

## A-04

S29, K56, `/nilai/analisis`. Terlihat di `sandi.html` 927, 2593–2598, 2633–2648 dan `annual-planner.js` 561–570. Jika semester tidak dapat ditentukan dari penanda atau tanggal pelaksanaan, tombol muncul. Dialog meminta semester untuk analisis dan kunci lama secara terpisah.

Usulan untuk G pengampu. Pilih semester satu atau dua dalam tahun sasaran. Simpan hanya penanda pada rekaman yang disetujui. Uji satu analisis dikonfirmasi dan satu kunci dilewati. Jangan memakai waktu sunting sebagai semester. Jika ada dua rekaman berbeda pada tujuan sama atau v2 muncul, pertahankan keduanya dan minta peninjauan. Jika sinkronisasi gagal, tandai draf lokal dan jangan nyatakan tersimpan.
