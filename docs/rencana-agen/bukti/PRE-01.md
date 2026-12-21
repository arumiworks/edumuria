# PRE-01 · Kelengkapan spesifikasi

[Spesifikasi](../spesifikasi/README.md) · [Status](../status.md)

21 Desember 2026 · Lulus untuk spesifikasi. Revisi awal `42d68fc`. Cabang akhir `codex/edumuria-cloud-ready`. Cari revisi hasil dengan `git log -1 -- docs/rencana-agen/bukti/PRE-01.md` pada cabang ini.

Tiga subagen bekerja paralel dengan konteks baru. Integrator menggabungkan enam berkas, [peta spesifikasi](../spesifikasi/README.md), [uji audit](../spesifikasi/uji-audit.md), pemeriksa dan 35 kartu pemilik. Ketentuan baru memakai Hono, izin aktif, Aruna dan Bayu, dua tahun dan dua revisi. Penolakan harus menjaga semua data. Tidak ada perubahan izin atau implementasi fitur.

## Hasil dan cara mengulang

| Jalur dan bukti | Cakupan dan hasil | Batas dan pemilik |
|---|---|---|
| A LOKAL dan CLOUD · [rute](../spesifikasi/rute.md) dan [interaksi](../spesifikasi/interaksi.md) | Delapan halaman unik. Salinan kedua cocok untuk delapan HTML dan 52 berkas pendukung yang dibandingkan. 62 kelompok memuat 179 butir, tanpa ID ganda atau pemilik berbeda | S37 memiliki F17. Dua halaman tujuan tidak ditemukan. Uji panel pengganti sebelum persetujuan produk |
| B LOKAL dan CLOUD · [aturan](../spesifikasi/aturan.md) dan [varian](../spesifikasi/varian-data.md) | 30 nama koleksi cocok dengan peta awal. Total historis 47.114 dokumen dan sembilan kelompok RTDB. Pisahkan 276 daftar notulen kelas kosong, 18 saldo awal kosong dan 59 notulen sekolah | Pembacaan statis. Nama 68 bagian rencana dan satu bagian lain tidak membuktikan kehilangan 69 dokumen |
| Integrator LOKAL · [kurikulum](../spesifikasi/README.md#acuan-kurikulum-di-repo) | Dua JSON cocok setelah penyamaan nama produk. 581 ID unik dan 58 alokasi | S14, S15, S17 dan S19 menguji kebijakan versi terpilih |
| C CLOUD · [contoh](../spesifikasi/contoh.md) dan [skenario](../spesifikasi/skenario.md) | F01–F18, A-01–A-04 dan B-01 memiliki 69 kasus utama. C menjelaskan ulang seluruh 23 alur hanya dari repo. Mandat F14, F15 dan F17 diselaraskan dengan aturan | Skenario tertulis. Belum ada uji perilaku baru, perangkat fisik atau layanan produksi |
| Integrator · `npm run plan`, `npm run plan -- PRE-01`, `node docs/rencana-agen/periksa.mjs` | Lulus. 179 pasangan audit dan uji. Pada salinan sementara, pemeriksa menolak ID ganda, kasus lintas sekolah hilang, pasangan salah, jumlah sumber salah dan pemilik uji salah | Pemeriksaan struktur tidak membuktikan aplikasi bekerja |
| Integrator · `npm run verify` dan `npm run check:worker` | Lulus dari salinan indeks Git, Node 26.8.1, dependensi lokal dan konfigurasi rekaan. 26 tes bawaan lulus. Build dan simulasi kemasan selesai tanpa unggah | Peringatan lint lama di `worker/data.ts` dan `src/App.tsx`, ukuran bundel dan saran CLI. Lingkungan cloud Node 24 belum diuji |
| Integrator · `git diff --check` dan `git diff --cached --check` | Lulus. Tinjauan berkas baru dan penelusuran pola identitas, kredensial serta kode mentah pada tambahan | Perubahan hanya di `docs/rencana-agen` |

## Keputusan dan sisa pekerjaan

Seluruh 179 butir memiliki pemilik dan uji. Tidak ada rincian tambahan ganda. Satu fungsi di luar implementasi ialah penagihan pelanggan A40. Lima butir awal tetap perlu verifikasi, termasuk A40. Lihat [batas keputusan](../spesifikasi/README.md#batas-keputusan) untuk A35, A40, A55, K22, P36 dan dua tujuan F17. Kategori ini saling beririsan. Tahan fungsi tanpa bukti atau persetujuan. Tidak ada kebutuhan spesifikasi terbuka yang masih memerlukan komputer asal.

Data privat tetap lokal. [Temuan awal](../temuan.md) dan pertanyaan pada aturan menjadi masukan untuk sesi terpisah.

- PRE-02-A menangani 95 baris meragukan, 915 profil, keanggotaan dan batas bukti permintaan admin.
- PRE-02-B menangani satu berkas RPM, 375 entri berbeda, 322 ID tanpa metadata serta 2.396 dan 82 penanda hapus.
- PRE-02-C menangani 60.970 aktivitas tanpa rincian paket, 4.447 riwayat presensi, 172 perubahan kurikulum dan 68 rencana mingguan.

Estimasi konteks tim dalam ribuan token mencakup instruksi dan hasil alat. Awal 16, setelah kontrak sekitar 40, saat ketiga jalur kembali sekitar 235. Setelah integrasi sekitar 264, terdiri dari integrator 100, A 48, B 59 dan C 57. Tidak ada penghitung tim langsung.

Perubahan jarak jauh terbatas pada cabang kerja. Tanpa PR, penggabungan, rilis, pemindahan data atau penghapusan sumber. Jika perlu membatalkan, tinjau selisih lalu gunakan `git revert` pada commit PRE-01 saja. S00 tetap terblokir. [PRE-02](../sesi/PRE-02.md) siap untuk percakapan baru dengan `npm run plan -- PRE-02`. Sesi itu belum dimulai.
