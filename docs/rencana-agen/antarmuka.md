# Daftar, alur kerja dan kamera

[Buka sesi](README.md). Acuan kode `752fd05`. Rekomendasi ini berasal dari pemeriksaan kode. Tampilan dan perangkat fisik belum diuji. Target EduMuria mencakup komputer guru, ponsel dan tablet kios.

## T07. Urut, saring, cari dan ekspor

`AdministrasiModule.tsx:160–241` menyediakan pencarian nama, NIS, kelas, wali serta filter kelas dan status. `students.ts:74–85` membatasi bacaan sekolah pada 1.500 dokumen sebelum pengurutan lokal. `booksStore.ts:57,112,203` dan `muriaStore.ts:126–137` juga membatasi hasil tanpa urutan eksplisit pada jalur sekolah. Data lama kemudian digabung. Pengguna bisa kehilangan hasil walau daftar tampak lengkap.

| Layar | Urutan awal yang diusulkan | Pilihan penyaring dan tindakan |
|---|---|---|
| Siswa | Tingkat, rombel, nama, ID stabil | Kelas, status, cari nama atau NIS. Batasi pencarian wali sesuai hak. Ekspor hasil pilihan |
| Jadwal | Hari sekolah, jam numerik, kelas | Periode, guru, kelas, mapel, ruang, benturan, jadwal sementara |
| Presensi | Tanggal lokal terbaru, kelas, nama | Hari atau rentang, status, metode, belum dicatat, koreksi |
| Jurnal dan buku | Tanggal kegiatan terbaru, jam, ID | Jenis, kelas, mapel, siswa, terlaksana, tindak lanjut. Sembunyikan nominal dan BK dari pihak lain |
| RPM dan soal | Tahun aktif, tanggal, versi | Mapel, fase, TP, jenis, kesiapan, draf, disahkan, arsip |
| Penilaian | Rombel, nama, target | Semester, mapel, paket, belum dinilai, kurang dari KKTP, remedial. Urutkan angka sebagai angka |
| Sekolah dan pengguna | Wilayah, sekolah, nama | Kabupaten, kecamatan, sekolah, peran, status, binaan. Ganti batas 80 di `SuperAdminModule.tsx:1066` dengan navigasi halaman |
| Arsip dan supervisi | Periode terbaru, tenggat, status | Tahun, kelas, pemilik, jenis, belum ditanggapi, ketersediaan isi |
| Kurikulum | Fase, tingkat, urutan tujuan | Mapel, versi, bab, sumber, pencarian CP/TP. Sediakan akses setelah hasil ke-40 |

### Kontrak daftar

1. Buat satu spesifikasi bertipe untuk lingkup, penyaring, urutan, arah, ukuran dan kursor halaman. Tolak nama kolom di luar daftar izin.
2. Terapkan lingkup berizin dahulu. Saat profil, sekolah, tahun atau kelas berubah, batalkan permintaan lama. Kosongkan pilihan baris dan kursor.
3. Jika semua data berizin termuat, pakai pengurutan lokal stabil. Gunakan `Intl.Collator('id', { numeric: true, sensitivity: 'base' })` untuk nama dan rombel. Urutkan tingkat Romawi melalui nilai tingkat. Simpan NIS sebagai teks.
4. Jika data bertahap, terapkan saringan dan urutan di kueri. Gunakan kunci normalisasi yang tersimpan dan pembeda ID. Jangan menjanjikan urutan lokal identik dengan urutan Firestore. Uji data beraksen.
5. Di Hono, gunakan `limit(n + 1)` dan [kursor setelah dokumen terakhir yang ditampilkan](https://firebase.google.com/docs/firestore/query-data/query-cursors). Simpan tumpukan kursor untuk Kembali. Mulai dengan n = 25. Tandai bila data berubah saat menelusuri.
6. [Pengurutan Firestore](https://firebase.google.com/docs/firestore/query-data/order-limit-data) melewatkan dokumen tanpa kolom urut. Ukur kelengkapan pada data rekaan lama. Rancang pengisian kolom melalui simulasi terpisah.
7. Untuk arsip campuran, sediakan tab Aktif dan Arsip. Jika daftar harus menyatu, buat indeks baca tunggal berizin dengan versi sumber dan penanda hapus. Jangan mengurutkan ulang satu halaman gabungan.
8. Pencarian lokal boleh memuat potongan kata jika himpunan lengkap. Untuk server, jelaskan batas pencarian awalan atau NIS tepat. Tunda pencarian sekitar 300 ms. Abaikan jawaban yang kedaluwarsa.
9. Tampilkan saringan aktif, jumlah yang benar-benar termuat, Hapus filter dan pilihan kolom. Simpan preferensi tampilan per pengguna. Hindari nama, NIS dan pencarian sensitif di URL atau log.
10. Bedakan ekspor halaman, baris pilihan dan seluruh hasil. Pakai spesifikasi yang sama. Periksa ulang izin saat ekspor. Jika terputus, jangan beri label lengkap.

**Uji acuan** menggunakan 1.501 siswa, 81 sekolah dan 41 topik rekaan. Sertakan nama ganda, NIS 0012, kelas 2 dan 10, nilai 0, nilai kosong dan dua zona waktu. Bandingkan seluruh ID hasil dengan daftar acuan independen. Uji perubahan filter di halaman kedua, kembali, pemuatan ulang dan ekspor. Pastikan tidak ada baris ganda atau hilang saat data tetap.

## T08. UI dan pengalaman pengguna

- Tampilkan sekolah, tahun, semester, kelas dan peran aktif di kepala halaman. Tampilkan label khusus untuk pratinjau atau arsip. Jika draf berubah, tawarkan simpan atau batalkan sebelum pindah.
- Prioritaskan pekerjaan hari ini dan tindakan berikutnya. Hubungkan angka kekurangan ke daftar tersaring. Tampilkan penjelasan alasan target tidak berlaku saat libur.
- Kelompokkan 17 kunci di `src/types/books.ts` sesuai pekerjaan. Pertahankan akses langsung ke kalender dan kurikulum. Dua puluh tab acuan dan 17 kunci internal tidak bisa langsung dikurangkan.
- Gunakan tabel semantik, tombol urut pada judul, `aria-sort`, fokus tampak, label formulir, petunjuk kesalahan dan ringkasan perubahan. Sertakan teks untuk warna status.
- Bedakan memuat, kosong, tidak cocok, ditolak, gagal dan luring. Simpan tindakan utama dekat formulir. Umumkan hasil simpan melalui `aria-live`. Cegah klik ganda.
- `DeleteConfirmModal` dan `StudentFormModal` memiliki peran dialog. Uji fokus awal, Tab, Shift+Tab, Escape dan pengembalian fokus. Dahulukan aksi aman untuk penghapusan.
- Uji layar 360, 768 dan 1366 piksel, pembesaran 200%, tema terang/gelap, navigasi papan ketik dan gerak terbatas. Gunakan data rekaan pada semua tangkapan layar.
- `App.tsx` memiliki 1.958 baris dan impor langsung untuk banyak modul. Pisahkan sesi, kebijakan akses, pemuatan data, navigasi dan tindakan. Pecah `AdministrasiModule`, `SuperAdminModule`, `PenilaianModule` dan `ScannerLjkModule` per alur saat menyentuhnya. Pertahankan perilaku lewat uji.
- `vite.config.ts` memisahkan beberapa paket. Ukur permintaan jaringan aktual. Muat grafik, ekspor dan pemindai saat dibutuhkan. Jangan memuat model wajah saat login. Tetapkan anggaran setelah mengukur kondisi awal.

### Acuan ukuran awal

Pembangunan lokal dengan variabel rekaan menghasilkan empat potongan JavaScript di atas 500 kB. Angka Vite sebelum kompresi mencakup mesin wajah 1.557 kB, dokumen 870 kB, aplikasi utama 838 kB dan Firebase 624 kB. Ini ukuran berkas hasil kompilasi. S08 perlu mengukur berkas yang benar-benar diminta saat masuk dan membuka modul pertama.

## T09. Izin kamera dan identitas

**Temuan utama** ada pada `public/_headers:5`. Kebijakan `camera=()` melarang kamera untuk dokumen yang menerima header tersebut. [MDN menjelaskan kesalahan NotAllowedError](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Permissions-Policy/camera). [Cloudflare membedakan respons aset dan respons Worker](https://developers.cloudflare.com/workers/static-assets/headers/). Verifikasi header HTML yang benar-benar terkirim, termasuk saat SPA dimuat ulang.

1. Izinkan kamera untuk asal aplikasi sendiri dengan `Permissions-Policy: camera=(self), microphone=(), geolocation=()`. Pertahankan pembatasan bingkai. Jika ada dua pembuat header, selaraskan keduanya.
2. Saat pengguna menekan Aktifkan kamera, jelaskan tujuan fitur dan alternatif manual. Periksa konteks aman dan dukungan [getUserMedia](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia). Gunakan `audio: false`. Jangan meminta akses saat halaman dibuka.
3. Pertahankan `qr-scanner` sebagai pengelola aliran QR. Untuk wajah, gunakan satu aliran aktif. Hindari membuka kamera dua kali. Pilih kamera setelah izin tersedia. Jika preferensi gagal, coba batasan video yang lebih umum.
4. Modelkan status diam, meminta, aktif, dihentikan dan gagal. Jika pengguna mengabaikan dialog, tampilkan Batalkan. Buang hasil permintaan lama yang selesai setelah pembatalan.
5. `AbsensiKiosModule.tsx:270–395` sudah membersihkan saat keluar. Tambahkan pembersihan saat model gagal, kamera berubah, tab tersembunyi, akun berganti atau akses dicabut. Hentikan pemindai, pewaktu dan [seluruh trek](https://developer.mozilla.org/en-US/docs/Web/API/MediaStreamTrack/stop). Kosongkan `srcObject`. Cegah dua deteksi serentak.
6. Model wajah dimuat dari CDN di baris 119. Evaluasi versi model yang dipatok, izin distribusi, kegagalan unduh dan dukungan perangkat. Jangan simpan foto mentah atau vektor dalam log. Nonaktifkan fitur wajah sampai kebijakan sekolah, persetujuan, masa simpan dan penghapusan disepakati. Sediakan QR dan input manual.
7. `resolveQrPayload` mencari ID lalu NIS. Cocokkan sekolah, kelas, siswa aktif dan versi kartu. Tolak NIS ambigu. Jangan tampilkan isi mentah QR. Penundaan 12 detik di satu perangkat belum menjamin pencatatan tunggal.
8. `ScannerLjkModule.tsx:343–374,558–573` menggunakan masukan berkas dengan [atribut capture](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/capture). Pisahkan Ambil foto dan Pilih berkas. Gunakan aliran langsung hanya jika pengguna memilihnya. Kosongkan identitas dan hasil lama pada awal berkas baru. Minta konfirmasi siswa, paket dan target sebelum menyimpan.

| Kondisi | Tanggapan yang diuji |
|---|---|
| Izin ditolak atau kebijakan melarang | Jelaskan pengaturan situs, tindakan coba lagi dan jalur manual. Hindari permintaan berulang |
| Tidak ada kamera atau kamera sibuk | Tawarkan pilihan perangkat lain, tutup aplikasi lain atau pilih berkas |
| Batasan perangkat gagal | Longgarkan preferensi sekali. Pertahankan mode manual |
| Model gagal atau koneksi putus | Lampu kamera padam. Draf tetap tersedia. Pengguna bisa mencoba lagi |
| Kamera depan dan belakang berganti cepat | Satu aliran tersisa. Hasil lama tidak mengubah siswa |
| QR tidak cocok atau dua siswa bernomor sama | Tidak ada penulisan otomatis. Guru memilih dan mengonfirmasi identitas |
| Foto A valid disusul foto B tanpa QR | Siswa A tidak terpilih untuk B. Simpan dinonaktifkan sampai identitas jelas |
| Dua kios serentak, satu luring | Uji revisi dan pencatatan ganda. Jangan menimpa izin atau sakit tanpa tinjauan |

Pisahkan hasil simulasi Playwright dari pengujian Chrome Android, Safari iOS, PWA dan komputer berkamera. Tanpa perangkat, tandai uji fisik tertunda. Gunakan pola uji atau citra sintetis.

## T10. Pustaka JavaScript dan alat uji

Buat purwarupa kecil per kebutuhan. Bandingkan ukuran terkompresi, waktu muat, dukungan peramban, lisensi, pemeliharaan dan biaya penggantian. Catat keputusan sebelum menambah dependensi. Pisahkan paket peramban dari kode Worker.

| Kebutuhan | Kandidat | Batas penerapan |
|---|---|---|
| Tabel seragam | [TanStack Table](https://tanstack.com/table/v8/docs/guide/sorting) | Gunakan mode manual untuk kueri Hono. Tambahkan TanStack Virtual hanya jika pengukuran menuntutnya |
| Validasi impor dan API | Zod dan React Hook Form | Skema untuk masukan tidak tepercaya serta formulir panjang. Pertahankan formulir kecil yang memadai |
| Tanggal | Intl dan fungsi tanggal sekolah, lalu date-fns bila perlu | Simpan tanggal kegiatan sebagai tanggal lokal. Simpan waktu audit sebagai instan. Hindari `toISOString().slice(0,10)` untuk hari sekolah |
| Kueri dan cache | TanStack Query, React dan AbortController | Ambil data hanya melalui Hono. Sertakan identitas sesi dan sekolah pada kunci cache. Bersihkan saat keluar |
| Laporan | jsPDF, AutoTable, pustaka XLSX yang ada, calon docx dan fflate | Uji Unicode, F4, pergantian halaman, rumus, sel terkunci dan arsip besar. Tinjau dukungan versi XLSX sebelum memperluas impor |
| Kamera dan koreksi | qr-scanner, qrcode, Human dan Canvas | Pindahkan analisis piksel ke Web Worker peramban bila lambat. Ukur manfaat sebelum memakai OpenCV.js |
| Worker | Fetch API, binding R2, pustaka verifikasi token kompatibel Workers, misalnya jose | Gunakan Hono untuk semua rute API. Jangan bawa SDK DOM ke Worker |
| Jaminan mutu | Vitest, Testing Library, Playwright, axe-core, rules-unit-testing dan integrasi Workers Vitest | Uji aturan, interaksi, aksesibilitas, cetak dan integrasi lokal. Pisahkan perintah dari rilis |

Tidak ada pustaka aplikasi yang dipasang dalam tahap perencanaan ini.
