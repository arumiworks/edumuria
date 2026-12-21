# Rute dan tindakan EduMuria

PRE-01-A memetakan delapan halaman awal dan 179 butir [indeks](../indeks.md). Satu halaman dapat membuka banyak tampilan React. Setiap ID audit muncul sekali dalam tabel tindakan. ID menunjukkan baris bukti dan uji di audit terkait. Sesi pada baris memegang tanggung jawab utama. [Interaksi](interaksi.md) memperinci sembilan temuan F dan empat tambahan tanpa mengubah jumlah audit.

## Batas bukti

Pemeriksaan statis memakai berkas tampilan dalam `edunexa-scrape`. Bagian 2 `edunexa-clone-data/README.md` mencantumkan delapan nama yang sama. Nomor baris mengacu pada salinan tampilan. Tidak ada uji masuk, klik, jaringan, perangkat atau perubahan data. Tampilan, komentar dan pemeriksaan di peramban tidak membuktikan hak di server. Nama rute React, layanan, izin dan hasil uji pada tabel tindakan merupakan usulan EduMuria.

| Halaman yang terlihat | Tujuan React | Jalur yang terlihat dan lokasi |
|---|---|---|
| `index.html` | `/portal` | Kartu membuka administrasi, RPM, bank soal dan penilaian dalam bingkai (6544–6574). Jenis lama `worksheet` menuju bank soal. Menu membuka arsip (2159) dan panduan (6508). Peran pusat memilih portal atau pusat kendali (4546–4564). |
| `administrasi.html` | `/kelas` | Pintasan progres memilih presensi atau jurnal (5489–5506). Dasbor membawa tanggal dan mata pelajaran ke RPM (10335–10341). Tautan pemulihan (5443–5444) membuka tab lain. |
| `arsip-tahun-ajaran.html` | `/arsip` | Paket kembali ke portal dengan penanda sesi (209–210 dan portal 7398–7400). Pratinjau memakai penanda sesi lain (220). |
| `bank-soal.html` | `/soal` | Menu paket (5153–5163), editor (5313–5332) dan hubungan penilaian (4642–4657). Penyebutan SANDI menjelaskan format kunci. Itu belum membuktikan perpindahan halaman. |
| `rpm-generator.html` | `/rpm` | RPM berarti rencana pembelajaran mendalam. Pilih modul terstruktur atau mandiri (`rpm-hub.js` 17–30), sesuaikan jadwal (2901) dan tinjau cetak (4214). |
| `sandi.html` | `/nilai` | SANDI membuka penilaian. Tombol bersyarat memilih semester (927, 2633–2648). Kamera dan galeri mengisi analisis (3454–3519). |
| `superadmin.html` | `/pusat` | Pilih akun, sekolah atau alat pusat. Dialog pemulihan dan audit memuat modul saat perlu (4676–4685). Pintasan modul guru muncul juga di sini (8344–8347). |
| `tutorial.html` | `/panduan` | Kembali ke portal (749–787), buka daftar isi, ganti tema, lihat kemajuan baca dan perbesar gambar (801–868). |

Pencarian nama halaman mencakup tujuan dari HTML dan modul tampilan pendukung. Tidak ada berkas tujuan `pemulihan-data.html` atau `lihat-dokumen.html`. [F17](interaksi.md#f17) memberi alternatif. Nama `worksheet-generator.html` hanya muncul di komentar Bank Soal 1626 dan RPM 1025. `patched.html` pada RPM 4214 ialah properti hasil perbaikan. Contoh dokumen `sample_modul.html` di subfolder tidak termasuk halaman awal. Menu kepala sekolah berada di portal. Tombol, bingkai dan tautan balik tidak menambah hitungan.

## Cara membaca kontrak

Gunakan contoh rekaan [dua sekolah](contoh.md). Sekolah Aruna dan Bayu memiliki kelas bernama sama. Tahun aktif Aruna ialah 2026/2027. Tahun 2025/2026 menjadi arsip untuk uji. v1 ialah versi yang dibuka. v2 ialah perubahan yang lebih baru. Gunakan semester, kelas, mata pelajaran dan tanggal sesuai sasaran. Satu ID mewakili satu tindakan atau risiko untuk hitungan. Uji setiap kata kerja pada barisnya. Nama setelah rute menunjukkan layanan yang diminta.

G berarti guru dengan penugasan aktif. A berarti admin sekolah. K berarti kepala sekolah. P berarti admin pusat. Tanda tambah memisahkan pilihan peran sesuai tugas masing-masing. Wali kelas mendapat hak kelas. Guru mata pelajaran hanya mendapat bagian tugasnya. Untuk setiap layanan data, Hono memastikan identitas, hak tindakan, keanggotaan aktif dan sekolah pemilik objek pada setiap permintaan. Hak pusat memerlukan mandat yang sesuai. Hak tersebut tidak otomatis membuka berkas guru. Untuk konfigurasi pusat, Hono memastikan mandat pengelola fitur. Tindakan lokal seperti menutup panel tidak memanggil layanan data.

Untuk tiap baris, uji peran yang berhak di Aruna dengan data valid. Pastikan bacaan, unduhan atau perubahan sesuai kolom hasil. Baca, pratinjau, saring, batal dan cetak tidak mengubah sumber. Jika pengguna menyetujui perubahan, simpan satu revisi dalam lingkup tujuan. Ulangi permintaan dengan identitas objek Bayu, hak dicabut, periode keliru dan versi usang. Jika guru hanya berhak di Aruna, tolak akses Bayu termasuk lewat tautan langsung dan unduhan. Jika v2 mendahului penyimpanan v1, tampilkan konflik dan pertahankan draf. Jangan timpa v2 atau arsip. Jika Hono menolak, jangan kirim isi, buat berkas, kirim pesan atau ubah data. Bersihkan tampilan lama saat hak atau konteks berubah. Uji kasus khusus di [skenario](skenario.md).

## Portal, sekolah dan pusat

Lihat [bukti per ID portal](../audit-portal.md) untuk nama fungsi dan batas kode awal. Rute anak portal juga dapat dibuka dari menu sesuai peran.

| ID | Pemilik | Rute dan layanan | Izin, tindakan dan hasil yang diuji |
|---|---|---|---|
| A01 A02 A04 | S09 | `/masuk` akun | Tamu mendaftar atau masuk lewat Firebase Auth. Tautkan akun setelah pembuktian. A atau P memutus permohonan sesuai mandat. Pengguna mengganti sandi awal atau rutin dan keluar. Pengelola memulai pemulihan tanpa melihat sandi. |
| A03 A05 A12 | S02 | `/portal/profil` akses | P menetapkan pengelola dan melihat simulasi peran tanpa hak tulis guru. Pengguna mengubah profil sendiri. Kunci AI hanya di memori tab. |
| A06 A13 A17 A20 | S08 | `/portal` tampilan | G memilih tahun, mengikuti atau melewati panduan, membuka kartu dan info. Tampilkan kutipan dan sapaan ulang tahun. Ubah tema, kontras dan nada. Uji izin bunyi ditolak. |
| A07 | S09 | `/masuk/sekolah` direktori | Pendaftar mencari sekolah dan memilih kelas paralel atau isian lain. Batasi hasil pada informasi pendaftaran. |
| A08 A09 A10 A11 | S10 | `/portal/kelas` penugasan | G memilih beberapa kelas dan mata pelajaran, berganti lewat kepala halaman, bergabung atau meminta pindah. A meninjau koreksi dan menerima atau menolak. Pertahankan kelas lama sampai persetujuan. |
| A14 A15 | S32 | `/portal/progres` progres | G melihat target, tersedia dan kurang per rentang. Buka rincian lalu formulir tepat untuk kekurangan terpilih. |
| A16 A18 | S12 | `/portal/cetak` dokumen | G memilih kertas A4 atau F4, periode dan isi paket ZIP. Laporkan setiap berkas yang gagal. |
| A19 | S08 | `/panduan` bantuan | Pembaca membuka topik, pertanyaan umum dan solusi, lalu kembali ke konteks asal. Jangan tampilkan data sekolah dalam contoh. |
| A21 A22 A23 | S35 | `/portal/pesan` kotak masuk | G membuka pemberitahuan, menandai baca, meninjau pengingat dan meminta tindak lanjut. A atau P membalas pesan pribadi. Saring atau hapus pesan sendiri sesuai hak. Pengingat otomatis menunggu S35. |
| A24 A25 | S03 | `/pusat/siaran` pesan | P memilih peran, sekolah atau sasaran global untuk siaran dan kutipan. Pengguna memberi atau mencabut izin perangkat. Hentikan kiriman pada perangkat yang dilepas. |
| A26 A27 A30 | S35 | `/portal` sesi | Pengguna memasang aplikasi, menerima pemberitahuan, bangun dari jeda dan menyegarkan versi. Pastikan hak dan draf sebelum memuat ulang. |
| A28 A29 | S36 | `/portal/diskusi` komunitas | G mengirim, menyukai dan melaporkan tulisan. Moderator berwenang menyematkan atau menindak laporan. Tolak moderasi oleh anggota biasa. |
| A31 A32 A33 | S09 | `/pusat/akun` direktori | P membuka pohon wilayah, mencari dan menyunting penempatan, membuat, menonaktifkan atau mengaktifkan akun. Tinjau dampak sebelum menghapus. Uji akun tanpa sekolah dan sinkronisasi indeks. |
| A34 A35 | S10 | `/portal/binaan` penugasan | A atau P menetapkan binaan sesuai mandat. Portal pengawas mandiri belum terbukti. Tanpa mandat pengawas, tolak akses dan aktivasi mandiri. |
| A36 A37 | S34 | `/pusat/pantau` pemantauan | P memilih sekolah, kelas, guru, periode dan indikator. K membaca ringkasan sekolah sendiri. Tinjau rincian, unduh pilihan dan kirim tugas ke K. K menjawab untuk sekolah sendiri. |
| A38 A39 A40 | S36 | `/pusat/layanan` konfigurasi | P mengubah konfigurasi portal dan memuat statistik pemakaian serta biaya. Langganan berbayar belum terbukti. Jangan tampilkan pembelian atau buat tagihan. |
| A41 A42 A43 | S33 | `/portal/sekolah` sekolah | K membuka dasbor guru dan tindak lanjut. A atau K mengelola profil, logo, visi, organisasi dan direktori pegawai sesuai mandat. Tinjau kelengkapan serta akses anggota. |
| A44 A51 A53 | S24 | `/portal/sekolah/angkatan` siswa | A atau K membuka daftar induk lintas kelas, mutasi, kalender dan jadwal. K meninjau keputusan kenaikan dan dokumen kelulusan sesuai angkatan. |
| A45 | S26 | `/portal/sekolah/sarana` aset | A atau K merinci rekap sekolah hingga ruang. Pastikan jumlah sesuai inventaris. |
| A46 A47 | S34 | `/portal/sekolah/supervisi` supervisi | K menyusun program, menjadwalkan, mengisi instrumen dan memberi penilaian. G menanggapi hasil sendiri dan mencatat tindak lanjut. |
| A48 | S14 | `/portal/sekolah/kegiatan` kurikulum | K menyusun rencana kokurikuler dan ekstrakurikuler. G memilih rencana yang berlaku. |
| A49 A50 A54 | S33 | `/portal/sekolah/dokumen` program | K menyusun program sekolah, kerja kepala sekolah, kebiasaan dan bimbingan. Tinjau rencana tahunan, struktur dan kurikulum final. Cetak atau ekspor versi pilihan. |
| A52 | S25 | `/portal/sekolah/surat` persuratan | A atau K mencatat agenda, keputusan, surat dan rapat sekolah. Pisahkan rapat kelas. |
| A55 | S33 | `/portal/sekolah` menu | K membuka fungsi yang tersedia. Kerangka menu tidak membuktikan operasi. Gunakan rincian di bawah. |
| A56 A57 A58 A59 | S37 | `/arsip`, `/pusat/arsip` arsip | G membuka periode milik sendiri. P meninjau retensi per tahun, audit dan simulasi pemulihan. Tahan penghapusan sampai kebijakan dan izin terpisah berlaku. |
| A60 | S06 | `/portal` draf | Pengguna meninjau cadangan setelah gagal simpan. Bandingkan versi antarsesi sebelum mencoba lagi. |
| A61 | S07 | `/portal` pembacaan | Pengguna menyegarkan data dan melihat penggunaan. Hindari baca ganda. Jangan gunakan salinan sementara lintas sekolah. |
| A62 A63 | S03 | `/arsip` pembaca | Pemilik membuka dialog dan isi lama dalam mode baca. Saring konten aktif. Tolak berkas berbahaya. |

Untuk A55, `index.html` 5213–5271 dan 5316–5341 menunjukkan struktur menu. Usulan S33 memakai ulang buku prestasi, bimbingan, analisis belajar, kemitraan dan direktori akses sesuai hak. Catatan perilaku tetap memerlukan pembatasan pembaca. Presensi, beban, kinerja dan kompetensi pegawai perlu spesifikasi tersendiri. Disposisi, keuangan sekolah, penilaian kinerja kepala sekolah beserta rencana, bukti dan refleksi juga perlu spesifikasi. Hal yang sama berlaku untuk akreditasi, laporan dan log. Sembunyikan menu yang belum memiliki operasi. Jangan mengganti buku sekolah dengan data kelas.

## Kelas, dokumen dan nilai

Gunakan [bukti per ID kelas](../audit-kelas.md). Pada rute kelas, guru perlu hak khusus untuk keuangan, bimbingan dan data pribadi. Admin sekolah hanya mengelola bagian yang ditugaskan.

| ID | Pemilik | Rute dan layanan | Izin, tindakan dan hasil yang diuji |
|---|---|---|---|
| K01 K02 | S32 | `/kelas` dasbor | G memilih tanggal, membuka jadwal, presensi, saldo, aktivitas dan daftar masalah. Angka membuka daftar tersaring. Kegiatan pengganti menjelaskan pergeseran. |
| K03 K04 K05 K06 K07 | S11 | `/kelas/siswa` peserta | G atau A mencari, menyaring, melihat, menambah, mengubah atau menghapus setelah persetujuan. Unduh templat, petakan tajuk impor dan rombel. Tinjau tambah, ubah, lewati dan konflik sumber. |
| K08 | S10 | `/kelas` konteks | G memilih sekolah, tahun, semester, rombel dan mata pelajaran sesuai penugasan. Kosongkan pilihan lama yang tidak cocok. |
| K09 K10 K11 | S16 | `/kelas/kalender` agenda | G atau A berpindah bulan, memilih tanggal, mengisi libur nasional dan menyunting kegiatan lokal. Tinjau dampak pada hari efektif, pertemuan dan jurnal. |
| K12 K13 K14 K15 K16 | S16 | `/kelas/jadwal` jadwal | G menyusun manual atau otomatis, memilih lima atau enam hari, jam, jeda dan alokasi. Tinjau benturan, rapikan, kosongkan sel atau buat jadwal sementara. A mengunci atau membuka revisi dengan alasan. |
| K17 K18 K19 K20 | S18 | `/kelas/presensi` kehadiran | G membedakan kelas dan pertemuan, menyimpan hadir, sakit, izin atau alpa. Lihat matriks dan rekap per bulan atau semester. Koreksi, hapus atau pulihkan bagian terpilih dengan riwayat. |
| K21 K22 | S05 | `/kelas/presensi` pemindai | G mencetak kartu, memindai atau mengisi manual. Jika kamera sibuk atau izin dicabut, hentikan kamera dan pertahankan draf. |
| K23 K24 K25 K26 K27 | S21 | `/kelas/jurnal` pelaksanaan | G memilih sesi, rentang, mata pelajaran atau kegiatan pengganti. Isi dari jadwal, ubah waktu, batalkan atau hapus per baris atau hari. Tinjau status massal dan susun refleksi dari pelaksanaan. |
| K28 K31 K32 K33 K34 | S22 | `/kelas/buku` pendampingan | G memilih peserta piket dan membagi tugas. Catat kejadian, cetak teguran atau teruskan catatan ke formulir bimbingan. Simpan tindak lanjut, prestasi dengan peringkat opsional dan asesmen awal. |
| K29 K30 | S23 | `/kelas/keuangan` keuangan | G membuka rekening, mencatat setoran, penarikan dan koreksi. Kelola jenis iuran, cicilan dan sisa. Cetak atau ekspor rincian per siswa. Lindungi riwayat saat jenis dihapus. |
| K35 K36 K37 K38 | S24 | `/kelas/mutasi` keanggotaan | G mencatat masuk, keluar dan pindah internal. Tinjau saldo bulanan dan cetak semua bulan. Siapkan kenaikan massal, kelas akhir, tujuan dan perlakuan tabungan. K mengesahkan satu keputusan. |
| K39 K40 K41 | S25 | `/kelas/buku` kunjungan | G membuat, menyalin, mengunduh atau mencetak kode QR. Tamu hanya mengirim formulir ke tujuan aktif. G meninjau, menyaring atau menghapus entri, menyusun kemitraan dan mengelola agenda serta notulen. |
| K42 K43 K44 | S26 | `/kelas/inventaris` aset | A meninjau impor PDF aset daerah. G menyaring, mengubah kondisi dan stok, menautkan atau melepas aset ruang. Jika cocok ganda, minta pilihan. |
| K45 K46 K47 K48 | S12 | `/kelas/dokumen` pengesahan | G meninjau sampul, kop, tanggal dan kertas, mengajukan satu atau beberapa versi, menarik permintaan dan mengunduh paket. K mengesahkan atau meminta revisi. Kode verifikasi mengikuti versi. |
| K49 K50 | S37 | `/arsip` pembaca | G memilih tahun dan kelas, mengunduh arsip JSON lalu membuka salinan lokal dalam mode baca. Pastikan versi, pemilik dan kelengkapan sebelum membuat paket tanpa jaringan. |
| K51 K52 K53 K57 K58 | S28 | `/nilai/program` nilai | G memilih tugas, tujuan dan tanggal, menyusun program, mengimpor atau mengubah nilai asli. Bedakan nol dari kosong. Gunakan kunci paket resmi dan batas ketuntasan per tujuan. Cetak atau ekspor pilihan. |
| K54 | S05 | `/nilai/pindai` kamera | G mengatur kalibrasi, kamera, lampu dan galeri. Hentikan perangkat saat menutup dialog. |
| K55 K56 | S29 | `/nilai/analisis` koreksi | G memastikan kunci lengkap, memilih peserta baru tiap foto dan meninjau hasil per nomor. Simpan, segarkan, cetak atau ekspor matriks dan ketuntasan. Tolak penghapusan semester ambigu. |
| K59 K60 K61 K62 K63 K64 | S30 | `/nilai/rekap` rapor | G memilih remedial atau pengayaan, tiga kesempatan dan hasil terbaik. Tinjau konversi, pengecualian, bobot, deskripsi, peringkat jika berizin dan daya serap. Cetak atau ekspor tanpa menimpa nilai asli. |
| K65 K66 | S31 | `/nilai/erapor` pertukaran | G meninjau, mengubah atau mengembalikan tujuan per fase. Petakan peserta dan kolom templat e-Rapor, tinjau sel lalu unduh salinan. Pertahankan berkas asal. |

## Pembelajaran dan layanan bersama

Lihat [bukti per ID pembelajaran](../audit-pembelajaran.md). JP berarti jam pelajaran. TP berarti tujuan pembelajaran. ATP berarti alur tujuan pembelajaran. STS dan SAS ialah penilaian tengah dan akhir semester.

| ID | Pemilik | Rute dan layanan | Izin, tindakan dan hasil yang diuji |
|---|---|---|---|
| P01 P02 P04 P05 P06 | S14 | `/kelas/kurikulum` kurikulum | G menyaring katalog dan membuka halaman lanjut. Tambah muatan lokal, pilih versi per mata pelajaran, ubah atau pulihkan capaian, TP dan materi. Tinjau saran kegiatan tanpa menimpa master. |
| P03 | S10 | `/kelas/kurikulum` pengampu | A membagi pengampu. G memilih tugasnya. Jika direktori gagal, tawarkan muat ulang tanpa mengganti pengampu. |
| P07 P08 P09 | S17 | `/kelas/rencana` program | G membagi JP untuk program tahunan dan semester. Tinjau pergeseran akibat libur atau ujian. Cetak TP, ATP dan kedua program sesuai versi. |
| P10 P11 P12 | S15 | `/pusat/master` master | P mengolah PDF, meninjau halaman dan pemetaan, mengubah, menyetujui atau membuang draf. Impor, ekspor, terbitkan atau pulihkan versi. Audit JP modul dan tinjau penyesuaian ATP sebelum penerapan. |
| P13 P14 P15 P16 P17 P18 P19 | S19 | `/rpm` penyusunan | G memilih topik dari kurikulum atau memasukkan materi mandiri. Tinjau fokus, sisa JP, pertemuan, metode, tanggal dan durasi. Sertakan lembar kerja, rubrik, evaluasi, kunci dan media. Pantau kegiatan tahunan. Kirim topik ke soal. |
| P20 P21 P36 | S20 | `/rpm/bank`, `/soal/lama` koleksi | G mencari, meninjau, membuat ulang, merevisi atau menghapus modul sesuai status. Pilih urutan, pengesahan dan unduhan Word atau PDF. Ekspor cadangan dan tinjau pemulihan modul atau soal lama sebagai revisi. |
| P22 P23 P24 P25 P26 | S21 | `/kelas/jurnal` jurnal | G mencari, mengisi manual atau memakai ringkasan RPM. Tandai terlaksana atau batal, selaraskan ke modul, susun ulang dan pastikan refleksi. Cetak mingguan atau ekspor Excel dan PDF. |
| P27 P28 P29 P30 P31 P32 P33 P34 | S27 | `/soal` penyusunan | G memilih TP, STS atau SAS, tanggal, bahasa, kesulitan, bentuk, stimulus, jumlah dan skor. Buat, hentikan, lanjutkan atau buang draf. Ubah butir, kunci, pembahasan dan varian. Tinjau lalu terbitkan. Cetak naskah, kisi-kisi, kunci, kartu atau paket lengkap. Ekspor Word. |
| P35 | S28 | `/soal/paket` penilaian | G memilih paket untuk program, kunci pindai dan analisis. Kunci data turunan saat dipakai. Tinjau permintaan hapus dan perbaikan tautan. |
| P37 P40 P41 P42 P43 | S29 | `/nilai/pindai` pemeriksaan | G mencetak templat PDF berkode, menyesuaikan ambang dan memperbaiki bacaan. Tinjau isian, beri skor, simpan sementara, ulangi atau hapus rekaman. Teruskan ke analisis dengan batas tujuan. |
| P38 P39 | S05 | `/nilai/pindai` identifikasi | G membuka kamera atau foto. Pastikan lembar dan siswa cocok. Minta peninjauan sebelum mengizinkan lembar lama. |
| P44 P45 P46 P47 | S13 | `/portal/ai` bantuan AI | G menguji kunci sendiri dan memilih model tersedia. P mengelola model aktif serta cadangan. Tampilkan progres, batal dan coba ulang untuk modul, soal, jurnal atau master sesuai izin. |
| P48 P50 | S02 | `/portal/ai` akses | Hono membatasi dokumen ke sekolah dan penugasan pemohon. Teruskan kunci Gemini hanya saat perlu. Jangan simpan di profil, peramban, laporan atau log. |
| P49 | S06 | `/rpm`, `/soal` draf | G membuka ulang draf utuh jika simpan gagal. Pastikan versi sebelum mengirim ulang. |
