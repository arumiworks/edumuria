# PRE-02-B · Modul, soal, pengesahan dan riwayat hapus

[Kartu PRE-02](../sesi/PRE-02.md) · [Kontrak migrasi](../migrasi-data.md) · [Bukti PRE-01](../bukti/PRE-01.md)

**Status Terblokir.** Satu RPM belum memiliki isi dari revisi sumber. Delapan RPM yang dapat dibuka masih memiliki selisih. Perlu keputusan per indeks dan bukti pembacaan ulang dari tujuan.

## LOKAL · Cara mengulang

Jalankan dari akar repo dengan Node.js 24 atau lebih baru. Jika folder pembanding berada di lokasi lain, ganti kedua argumen folder. Gunakan salinan sumber hanya baca.

```sh
node tests/PRE-02/b/audit-local.mjs ../edunexa-clone-data/data ../edunexa-scrape/data
node --test tests/PRE-02/b/modul-soal.test.mjs
```

Pemeriksa membaca salinan koleksi dan berkas tanpa sambungan jaringan. Keluaran berisi jumlah dan label skema. Nilai pemeriksa isi serta rincian rekaman tetap di sumber lokal. Kecocokan berkas menguji identitas, format, ukuran dan nilai pemeriksa isi dari metadata lama. Identitas isi mencakup jenis dan ID item. Jika isi mencantumkan sekolah atau tahun, pemeriksa juga mencocokkan kedua bidang itu.

Jika ada cadangan lokal yang diizinkan, tambahkan folder data cadangan sebagai argumen ketiga. Gunakan folder yang memuat hierarki `modul_konten/` asli. Pemeriksa mencari alamat yang belum ada dalam salinan utama. Jika cadangan cocok, pastikan asal, induk dan revisinya sebelum memutuskan pemulihan.

## LOKAL · Bukti dari salinan

Audit 21 Desember 2026 memakai salinan Firestore dan berkas modul di `edunexa-clone-data/data`. Salinan pembanding berasal dari `edunexa-scrape/data`. Waktu berkas dari empat ekspor utama berada pada 20 Desember 2026 sekitar 13.39–13.52 UTC. Waktu itu menunjukkan salinan lokal dan belum menetapkan waktu pembanding Firestore atau R2.

| Sumber dan satuan | Hasil lokal | Pemenuhan |
|---|---|---|
| 24.480 metadata, seluruh ID unik | 24.475 alamat unik, lima isi tertanam. Ada 24.474 berkas fisik dan semuanya dirujuk. Semua berkas fisik serta isi tertanam dapat dibuka | 23.303 RPM dan 1.168 soal lolos seluruh pembanding lokal. Delapan RPM berbeda dan satu RPM hilang. Seluruh 24.480 masih menunggu bukti tujuan |
| Lima isi tertanam | Kelima isi bisa dibuka dan cocok saat dibandingkan dengan metadata asal | Uji ulang hasil terbit di R2, termasuk rujukan Firestore |
| Satu alamat RPM tidak tersedia | Dua berkas pembanding yang dapat dibuka memuat ID item lain. Tidak ada isi lain dengan ID itu pada payload utama atau isi tertanam. Lima ekspor JSON identik pada kedua salinan | Satu rekaman belum selesai. Pertahankan metadata dan tahan penerbitan sampai revisi asli dapat dibuktikan |
| 1.308 pecahan, 16.433 entri indeks | 16.058 cocok berdasarkan induk, jenis dan ID item. Seluruhnya cocok menurut sekolah dan tahun. Jumlah entri per pecahan cocok. Ada 375 entri terbuka | 16.433 menunggu pembacaan balik. Dari 24.480 metadata, 8.422 berada di luar pasangan indeks ini. Telusuri sumber aktif dan historis per versi |
| 2.396 penanda hapus modul dan 82 penanda hapus soal | Seluruhnya unik dalam kunci induk, jenis dan ID item, dengan waktu serta pelaku hapus. Tidak ada versi isi yang tercantum pada penanda. Dua penanda memiliki metadata dalam lingkup yang sama. Tidak ada pasangan indeks dalam lingkup yang sama | Pertahankan semua 2.478 riwayat. Untuk dua pasangan metadata, tentukan urutan versi dan keadaan aktif dengan bukti terpisah |
| 9.721 pengesahan | Seluruh ID cocok dengan `docKey` dan punya nomor versi yang sah. Sebanyak 835 memiliki versi di atas 1. Ada 8.427 disahkan, 1.119 diajukan, 109 ditandatangani dan 66 ditarik | Semua 8.427 yang disahkan memiliki nilai pemeriksa isi dan ID pengajuan yang sama dengan pengajuan terkait dalam salinan. Seluruh 9.721 masih menunggu bukti tujuan dan pasangan versi dokumen. Ekspor tidak memuat alamat berkas final langsung |

ID RPM yang hilang muncul pada inventaris CSV dan sebagai rujukan teks dalam satu induk dan satu dokumen bagian kelas. Larik lama dan indeks pecahan tidak memiliki item dengan ID tersebut. Satu contoh HTML lepas juga tidak memuat ID tersebut. Salinan pendukung yang ditelusuri belum memberikan isi dari revisi yang hilang.

Delapan berkas RPM yang berbeda memiliki format yang dapat dibuka, jenis dan ID yang sama, serta isi yang tersedia. Tidak ada konflik sekolah atau tahun pada pemeriksaan itu. Nilai pemeriksa isi berbeda pada kedelapannya. Panjang teks berbeda pada tiga berkas dan ukuran objek berbeda pada tujuh. Angka itu saling beririsan. Tahan keputusan per versi sampai metadata yang sesuai dengan isi dapat dibuktikan.

[Mockup RPM Siklus Air](../../../tests/PRE-02/b/mockup-rpm.md) tersedia untuk demo dan uji rekaan. Mockup memakai sekolah dan ID rekaan. Rekaman sumber yang hilang tetap terbuka sampai ada salinan sah untuk revisi aslinya.

### Selisih indeks

| Kelompok dari 375 entri | Jumlah | Keputusan lokal |
|---|---:|---|
| ID tidak ditemukan pada metadata | 322 | Keempat kecocokan dengan riwayat hapus hanya berdasarkan ID. Tidak ada kecocokan setelah induk, jenis, sekolah dan tahun diuji. Biarkan 322 entri terbuka |
| ID ada pada metadata dengan induk lain | 53 | Jenis, sekolah dan tahun sama. Perlu bukti pemindahan kelas atau hubungan induk. Tahan perubahan induk |

Tidak ada pengulangan kunci lengkap pada indeks atau metadata. Tidak ada tanda draf eksplisit pada 375 selisih. Sebanyak 16.387 entri memiliki induk dengan lingkup yang sama dan lokasi pecahan yang cocok. Sebanyak 46 entri tidak memiliki induk dalam salinan `kelas_admin`. Untuk 16.058 pasangan metadata, waktu pembaruan indeks lebih baru pada 7.822 dan lebih lama pada 8.236. Gunakan rekaman revisi dan isi untuk membuktikan perubahan versi.

## Pemetaan ke tujuan

Pecahan indeks adalah dokumen yang menyimpan sebagian daftar kelas. Penanda hapus adalah catatan tindakan hapus. Gunakan kunci tujuan yang memuat sekolah, tahun, induk, jenis, ID item dan versi.

| Sumber dan sesi | Simpan dan hubungkan | Aturan keputusan |
|---|---|---|
| `modul_konten`, berkas gzip dan isi tertanam · [S20](../sesi/S20.md) | Firestore menyimpan metadata, versi, status, asal, relasi induk dan bukti isi. R2 privat menyimpan berkas per revisi. Pertahankan data `record`, `viewHtml` dan hubungan lampiran | Baca isi dengan format asal. Pertahankan nilai dan bidang yang belum dikenal. Jika ada bagian terpisah, pastikan urutan dan jumlah bagian. Jika bytes berubah akibat pengemasan, buktikan isi hasil pembukaan dan catat kedua ukuran |
| `kelas_admin_index.items`, `moduleIndex` dan daftar lama di `kelas_admin` · [S20](../sesi/S20.md) | Pertahankan pecahan, kunci lokasi, revisi, entri serta hubungan induk. Bentuk indeks baru dari versi yang terbukti dapat dibaca | Cocokkan `parentDocumentId`, `kind` dan `items[].id` dengan `itemId`. Pastikan sekolah, tahun, kelas dan pemilik. Simpan bukti per entri sebelum menyatukan ringkasan lama dengan pecahan |
| `pengesahan_dokumen` · [S12](../sesi/S12.md) | Simpan versi, status, identitas pengajuan, waktu, penanda tangan, riwayat revisi dan nilai pemeriksa isi. Tautkan versi dokumen serta berkas final yang terbukti cocok | Cocokkan `docKey`, sekolah, tahun dan `versi`. Cocokkan `pengajuanIdDisahkan` serta `hashDisahkan` dengan pengajuan dan isi sesuai format sumber. Simpan bukti persetujuan walau berkas final masih terbuka |
| Paket soal dan jurnal · [S28](../sesi/S28.md) | Hubungkan paket, percobaan, jurnal pelaksanaan dan jawaban ke revisi paket | Tolak hapus jika jurnal masih merujuk paket, termasuk saat daftar jawaban kosong. Periksa dan lepaskan hubungan yang sah dalam satu transaksi Firestore. Catat pekerjaan R2 tertunda sampai selesai |
| `riwayatModulTerhapus` dan `riwayatSoalTerhapus` · [S37](../sesi/S37.md) | Simpan semua penanda dan waktu hapus sebagai riwayat. Tautkan ke isi lama hanya jika sekolah, tahun, induk, jenis dan revisi terbukti | Jangan mengaktifkan kembali isi dari penanda hapus. Jika isi masih tersedia, simpan versi sebagai arsip privat. Jika lebih dari satu versi masuk akal, tahan hubungan sampai ada bukti |

Bagian 13 pembuat paket lama mengubah lima isi tertanam menjadi objek. Skrip itu melewati satu alamat RPM yang hilang dengan aturan eksplisit. Paket lama juga menyalin sejumlah bidang pengesahan tanpa seluruh metadata asal. Gunakan koleksi sumber untuk melengkapi arsip. Perlakukan indeks paket, arsip dan dokumen ringkasan sebagai sumber pembanding.

## CLOUD · Bukti yang masih diperlukan

1. Cocokkan setiap entri dari 113 indeks R2 dengan sekolah, metadata dan versi sumber. Gunakan angka awal 23.311 RPM dan 1.168 soal sebagai pembanding.
2. Baca setiap objek privat. Cocokkan alamat, ukuran dan nilai pemeriksa isi. Catat secara terpisah objek tambahan, objek rusak dan rujukan putus.
3. Cocokkan 9.721 ID pengesahan dari arsip sekolah dengan Firestore. Uji hubungan ke versi, hasil cetak dan isi berkas final. Pertahankan penanda tangan dan urutan revisi.
4. Uji pembacaan dari aplikasi melalui Hono dengan data rekaan. Ulangi dengan hak yang dicabut, sekolah Bayu dan sasaran tahun arsip.
5. Ulangi alur penghapusan, pemulihan dan terbit dengan layanan tiruan. Pastikan suntingan lebih baru tetap utuh, serta rujukan privat terbit setelah isi lolos pemeriksaan.

Uji rekaan memakai pemeriksa lokal dan perencana migrasi. Uji mencakup isi tertanam, berkas rusak, cadangan, ID yang sama di sekolah atau tahun lain, persetujuan pada versi yang tepat, penanda hapus dan penggantian soal yang masih memiliki jurnal. Uji perencana hanya menjalankan simulasi. S12, S20, S28 dan S37 masih memerlukan uji perilaku aplikasi sesuai kartu masing-masing.
