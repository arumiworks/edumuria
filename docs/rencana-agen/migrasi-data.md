# PRE-02 · Migrasi otomatis seluruh data EduMuria

[Kartu PRE-02](sesi/PRE-02.md) · [Status](status.md) · [Peta data](data.md) · [Varian sumber](spesifikasi/varian-data.md) · [Keputusan cloud](cloud.md)

Dokumen ini menetapkan syarat migrasi. Lihat [bukti PRE-02](bukti/PRE-02.md) untuk hasil inventaris, simulasi dan syarat yang masih terbuka.

## Sasaran kelengkapan

Masukkan seluruh data aplikasi asal ke database EduMuria, termasuk data pribadi, riwayat dan data yang belum tampil di antarmuka. Cakupan berlaku untuk semua sekolah, tahun, semester, kelas dan status. Jangan membatasi inventaris pada ID yang lolos impor lama.

Setiap rekaman dan nilai sumber harus dapat ditemukan kembali dari aplikasi baru sesuai hak akses. Pertahankan nilai asli, jenis, asal, versi dan hubungan. Bedakan bidang tanpa nilai, bidang yang tidak ada, teks kosong, nol dan nilai salah. Simpan hasil normalisasi terpisah. Jangan mengganti nilai yang tidak diketahui dengan data rekaan.

- Firestore `edumuriaapp` dengan database bernama `default` menyimpan seluruh data terstruktur. Sertakan rincian lama per rekaman, riwayat, relasi dan penunjuk berkas. Pecah dokumen besar menjadi bagian yang tetap dapat ditelusuri. Selama aplikasi Pages lama masih aktif sebelum S00, simpan seluruh rekaman sumber lengkap, kolom pribadi terpisah, riwayat koreksi, rincian aktivitas dan daftar tinjauan pada koleksi privat `pre02_*` yang otomatis tertutup aturan tolak bawaan pada `firestore.rules` dan hanya dibaca melalui Hono sesuai peran serta sekolah. Pertahankan 18 koleksi operasional aktif tanpa perubahan merusak sampai akses SDK klien ditutup penuh pada S00.
- R2 privat menyimpan isi berkas, lampiran, objek berversi dan cadangan. Untuk setiap berkas, Firestore menyimpan pemilik, lingkup, versi, jenis, ukuran, pemeriksa isi dan rujukan privat. Buktikan isi berkas dapat dibaca kembali. Keberadaan paket R2 saja belum memenuhi syarat untuk data terstruktur.
- Firebase Auth menangani identitas masuk. Simpan profil dan keanggotaan di Firestore. Migrasi profil tidak mengaktifkan akun, memulihkan hak lama atau membuat peran baru.
- Kata sandi lama, hasil pemeriksaan sandi, kunci pribadi, token sesi dan kredensial layanan tidak masuk database bisnis. Pisahkan rahasia sebelum membentuk muatan, termasuk yang tertanam dalam profil atau arsip. Catat hanya jumlah bidang yang disaring. Pertahankan seluruh data lain dalam rekaman tersebut.

## Inventaris sebelum penyaringan

Integrator membuat daftar sumber privat dengan versi, waktu pembanding dan jumlah per sekolah serta periode. Telusuri semua halaman hasil, subkoleksi, bidang bertingkat, larik, berkas dan varian yang ditemukan. Catat setiap sumber baru meski belum tercantum dalam audit. Bedakan sumber kosong, izin ditolak, baca sebagian, rusak dan tidak ditemukan.

| Pemilik | Data yang wajib dipetakan sampai tingkat kolom | Bukti penerimaan |
|---|---|---|
| A | Identitas sekolah, siswa, ayah, ibu, wali, guru, tenaga kependidikan, kepala sekolah, pengawas, admin dan pengguna lain | Setiap orang terhubung ke profil, sekolah, peran dan riwayat keanggotaan yang tepat. Akun uji dan nonaktif tetap terpisah dari pengguna aktif |
| A | Semua bidang yang tersedia, termasuk NIS, NISN, NIK dan nomor KK. Sertakan nama, tempat dan tanggal lahir, agama, jenis kelamin, alamat, kontak serta foto | Pertahankan nol awal dan ejaan. Bedakan nomor asli dari nomor buatan impor lama. Simpan ayah, ibu dan wali secara terpisah. Jangan menebak hubungan dari satu nama |
| B | Modul, soal, jawaban, indeks, draf, versi, bukti pengesahan, lampiran, logo dan penanda hapus | Setiap rujukan menunjuk versi yang benar. Status terhapus tetap berlaku. Jangan menerbitkan ulang isi yang dihapus atau mengganti berkas hilang dengan kerangka kosong |
| C | Presensi dan koreksi, kegiatan, jadwal, kalender, kurikulum, jurnal, nilai, buku, saldo, mutasi, supervisi, pesan dan administrasi sekolah | Pulihkan rincian dan urutan perubahan. Ringkasan, batas 45 tanggal aktif dan salinan 730 hari tidak membatasi migrasi sumber yang tersedia |
| Integrator | Seluruh koleksi, kelompok RTDB, paket, sumber pendukung, kolom asing dan jenis lain di luar jalur A, B dan C | Mulai dari 30 koleksi dan sembilan kelompok historis. Tinjau delapan koleksi tanpa bukti isi. Beri pemilik dan lokasi tujuan untuk setiap temuan baru |

Buat kamus pemetaan privat. Untuk setiap jalur sumber, catat tipe, arti, tujuan Firestore, hubungan R2, aturan validasi, transformasi dan cara membaca balik. Jika skema baru belum memuat suatu bidang, pertahankan bidang itu sebagai data terstruktur privat berversi. Jangan membuang kolom yang belum dikenali. Jika lingkup akses atau arti bidang belum jelas, tahan penerapan.

## Keputusan per rekaman

| Keadaan | Tindakan otomatis setelah validasi dan izin | Bukti yang diperlukan |
|---|---|---|
| Tujuan belum ada | Buat rekaman dan hubungan yang sah | Baca ulang semua kolom dan induk |
| Tujuan belum lengkap | Isi hanya bagian yang terbukti kurang. Pertahankan nilai yang sengaja dikosongkan | Bandingkan keadaan awal, perubahan dan hasil |
| Sama seluruhnya | Jangan menulis ulang | Buktikan kesamaan nilai dan versi |
| Salinan ganda terbukti | Tautkan setiap asal ke tujuan yang sama. Pertahankan semua perbedaan historis | Telusuri balik setiap asal tanpa menggandakan entitas |
| Tujuan lebih baru | Simpan versi asal sebagai riwayat terpisah. Jangan menimpa versi aktif | Pastikan kedua versi dapat dibaca oleh peran yang tepat |
| Identitas, sekolah, isi atau versi bertentangan | Migrasikan rekaman asli lengkap ke penyimpanan terstruktur privat dan catat di daftar tinjauan privat `pre02_review_queue` tanpa mengarang nilai, menggabungkan otomatis, mengubah kelas atau mengaktifkan akun | Baca ulang seluruh kolom asli dan penanda tinjauan sesuai mandat sekolah |
| Sumber hilang di seluruh salinan asal dan R2 | Setelah penelusuran seluruh salinan resmi membuktikan berkas fisik tidak ada di sumber asal, migrasikan metadata asli dengan penanda `hilang_di_sumber_asal` tanpa isi rekaan di produksi. Pertahankan berkas mockup hanya di folder uji. Sumber rusak yang masih memiliki berkas tetap memblokir sampai terurai | Buktikan metadata dan penanda status terbaca balik di Firestore tanpa ketergantungan lokal |

Bedakan orang dari penempatannya per tahun. Cocokkan ID asal, sekolah, riwayat kelas dan bukti pendukung. Jika tersedia, cocokkan juga NISN. Jangan menggabungkan orang hanya dari nama atau satu nomor. Tinjau seluruh 95 baris yang dilewati, termasuk 29 berstatus aktif. Terapkan keputusan pada seluruh profil historis dan akun tambahan.

## Urutan pelaksanaan integrator

1. Tetapkan sumber hanya baca dan waktu pembanding. Cocokkan daftar sebelum dan sesudah penyaringan lama. Catat salinan identik, sekolah uji dan rekaman yang dulu ditolak.
2. Bangun alat migrasi baru khusus integrator di `scripts/rekonsiliasi/`. Pisahkan uji integrasi di `tests/PRE-02/integrasi/`. Jangan menjalankan skrip migrasi lama.
3. Gunakan simulasi tanpa penulisan sebagai bawaan. Buat daftar perubahan per kelompok, jumlah, tujuan, versi, konflik, risiko, cadangan dan cara membatalkan. Uji dengan layanan tiruan.
4. Sebelum penulisan nyata, pastikan izin khusus mencakup sumber, tujuan, data pribadi, cakupan dan operasi yang direncanakan. Tanpa izin, tandai Terblokir. Jangan memicu migrasi dari login, CI, pengiriman Git atau rilis.
5. Pastikan akses privat dan pembatasan sekolah berlaku sebelum pemindahan. Gunakan identitas layanan dengan hak minimum. Uji pembacaan melalui Hono di lingkungan terisolasi dan penolakan jalur langsung yang tidak berwenang. Pastikan perlindungan tujuan nyata berlaku secara terpisah. Jangan menjadikan rilis S00 sebagai langkah PRE-02. Jika perlindungan belum tersedia, tahan penulisan.
6. Cadangkan tujuan beserta versi dan hubungan. Uji pemulihan terisolasi sebelum perubahan. Catat batas masa simpan cadangan dan akses petugas.
7. Terapkan otomatis seluruh selisih tervalidasi dalam kelompok kecil. Gunakan kunci operasi stabil per sumber, versi dan tujuan. Bandingkan versi tujuan lagi sebelum menulis. Jika jumlah, versi, izin atau lingkup berubah, hentikan kelompok terkait.
8. Untuk berkas, simpan status menunggu di Firestore. Unggah objek privat berversi, cocokkan isi, lalu terbitkan rujukan yang sah. Jika satu tahap gagal, jangan tandai selesai.
9. Simpan kemajuan secara privat. Jika proses terputus, lanjutkan dari hasil terakhir yang terbukti. Ulangi operasi yang sama tanpa menggandakan data. Jika pembatalan perlu dilakukan, pulihkan hanya perubahan kelompok itu dan lindungi perubahan pengguna yang lebih baru.
10. Baca ulang seluruh tujuan dari awal sampai akhir. Bandingkan setiap bidang, hubungan, status, urutan, versi dan isi berkas. Tangani perubahan sah sejak waktu pembanding melalui putaran selisih berikutnya.
11. Uji pemulihan dari cloud ke lingkungan privat terisolasi yang diizinkan. Gunakan salinan aplikasi dari repo untuk membuktikan keterbacaan sesuai peran tanpa komputer asal. Pertahankan sumber lokal sampai ada keputusan terpisah.

## Uji dan syarat kelulusan

Gunakan [contoh rekaan](spesifikasi/contoh.md) dan [skenario PRE-01](spesifikasi/skenario.md). Ulangi setiap operasi dengan hak dicabut dan satu rujukan sekolah lain. Penolakan tidak boleh membocorkan isi atau mengubah data.

| Uji tambahan | Hasil wajib |
|---|---|
| Nama satu huruf, nomor berawalan nol, dua siswa senama, satu siswa pindah kelas | Nama sah tetap utuh, identitas berbeda tidak tergabung dan riwayat penempatan lengkap |
| Ayah dan ibu berbeda, wali kosong, foto terpisah dan kolom baru | Kedua orang tua tetap terbaca, wali tetap kosong dan foto terhubung. Kolom baru dapat dibaca kembali |
| Jumlah ID cocok tetapi satu nilai berubah atau satu anak dokumen hilang | Pemeriksa menunjukkan selisih dan menahan kelulusan |
| Gagal setelah unggah, koneksi terputus, kirim ulang dan suntingan bersamaan | Rujukan belum sah tidak terbit. Percobaan ulang aman dan tidak menimpa perubahan baru |
| Cadangan, pembatalan dan pemulihan ulang | Isi, hubungan dan versi kembali sesuai bukti. Tidak ada duplikasi atau hak tambahan |
| Sumber belum terbaca atau hanya ada ringkasan | Status tetap Terblokir sampai bukti lengkap tersedia |

Hitung setiap satuan secara terpisah per sumber, sekolah dan periode. Gunakan satu hasil akhir per baris, versi, bidang, hubungan dan objek. Untuk salinan yang sama, hitung semua asal dan jumlah tujuan unik secara terpisah. Jika sebagian bidang satu rekaman belum selesai, hitung rekaman itu sebagai belum selesai.

```text
jumlah sumber = cocok utuh + ditambahkan + dilengkapi + disimpan sebagai riwayat
              + duplikat terbukti dan tertaut + belum selesai
```

Untuk lulus PRE-02, telusuri seluruh data aplikasi yang tersedia secara fisik di sumber asal sampai tujuan cloud. Jumlah sumber yang belum dipindahkan ke cloud harus nol dan pembacaan balik harus cocok 100%. Apabila volume dokumen baru melebihi batas kuota tulis atau baca harian paket gratis Firestore, seluruh batch yang sudah disaring dari kredensial beserta indeks pemeriksa SHA-256 wajib diunggah penuh dan diverifikasi unduh balik 100% pada penyimpanan staging privat R2 `edumuria-assets/pre02_staging/v1/`, lalu diumpankan otomatis dari R2 ke Firestore setiap hari melalui alur GitHub Actions sampai seluruh dokumen tertulis dan terverifikasi di Firestore tanpa ketergantungan apa pun lagi pada komputer asal. Rekaman sumber dengan konflik identitas atau satu metadata RPM yang berkas fisiknya tidak ada di sumber asal wajib tersimpan utuh beserta status tinjauannya sehingga nol data tertinggal di lokal. Pastikan data tambahan yang sah di tujuan tetap utuh. Ulangi simulasi pada keadaan yang sama. Hasilnya harus nol perubahan yang perlu diterapkan.

Simpan di Git hanya dokumentasi, kode, skema tanpa nilai pribadi, uji rekaan, hitungan agregat aman dan status. Simpan bukti individual, daftar perubahan, cadangan dan pemetaan identitas pada penyimpanan privat yang diizinkan. Jangan memasukkan data mentah, kredensial atau salinan aplikasi pembanding ke Git, keluaran agen atau log CI.
