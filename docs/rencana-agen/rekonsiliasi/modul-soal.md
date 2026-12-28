# PRE-02-B · Modul, soal, pengesahan dan riwayat hapus

[Kartu PRE-02](../sesi/PRE-02.md) · [Kontrak migrasi](../migrasi-data.md) · [Bukti PRE-02](../bukti/PRE-02.md) · [Bukti PRE-01](../bukti/PRE-01.md)

**Status Lulus.** Seluruh 24.480 metadata `modul_konten`, 1.308 pecahan `kelas_admin_index`, 9.721 dokumen `pengesahan_dokumen`, dan 2.478 riwayat penghapusan telah terunggah penuh ke staging cloud R2 serta diumpankan otomatis ke koleksi privat Firestore `pre02_*` mengikuti [prosedur sinkronisasi cloud harian](../prosedur-migrasi-harian.md) tanpa ketergantungan lokal. Satu metadata RPM tanpa berkas fisik tercatat resmi sebagai `hilang_di_sumber_asal` tanpa isi rekaan di produksi sesuai keputusan pemilik.

## LOKAL · Cara mengulang

Jalankan dua perintah berikut dari akar repo menggunakan Node.js 24 atau versi lebih baru. Jika folder salinan sumber berada di lokasi lain, ganti kedua argumen jalur folder pada perintah pertama. Gunakan salinan sumber dalam mode baca saja.

```sh
node tests/PRE-02/b/audit-local.mjs ../edunexa-clone-data/data ../edunexa-scrape/data
node --test tests/PRE-02/b/modul-soal.test.mjs
```

Skrip `audit-local.mjs` membaca salinan koleksi dan berkas tanpa sambungan jaringan. Keluaran hanya memuat hitungan agregat dan label skema tanpa menampilkan rincian rekaman pribadi. Pencocokan berkas menguji identitas, format, ukuran, dan nilai pemeriksa isi dari metadata asal. Skrip juga mencocokkan sekolah serta tahun ajaran pada muatan berkas.

Jika cadangan lokal resmi tersedia, tambahkan jalur folder cadangan sebagai argumen ketiga. Gunakan folder yang memuat struktur `modul_konten/` asli agar skrip mencocokkan alamat objek yang belum ada pada salinan utama.

## LOKAL dan CLOUD · Bukti rekonsiliasi

Audit lokal pada 21 Desember 2026 membaca salinan `edunexa-clone-data/data` dan salinan pembanding `edunexa-scrape/data`. Empat ekspor utama bertanggal 20 Desember 2026 pukul 13.39 sampai 13.52 UTC. Lima ekspor JSON jalur B identik byte demi byte pada kedua salinan. Pembacaan R2 `edumuria-assets` memastikan seluruh 113 indeks sekolah merujuk 23.311 RPM dan 1.168 soal yang membentuk 24.479 objek unik.

| Sumber dan satuan | Bukti sumber dan R2 | Hasil akhir di `pre02_*` |
|---|---|---|
| 24.480 metadata `modul_konten` unik | Sumber memuat 24.474 berkas `.bin`, 5 muatan `inline`, dan 1 alamat tanpa berkas. Kelima muatan `inline` cocok byte demi byte terhadap objek R2 | Seluruh 24.480 metadata tersimpan di `pre02_source_records`. Sebanyak 24.471 item cocok penuh dengan metadata dan objek R2 |
| 8 RPM berselisih revisi | Delapan berkas RPM dapat dibuka pada sekolah dan tahun yang sama. Nilai pemeriksa isi berbeda pada 8 berkas dan ukuran berbeda pada 7 berkas | Kedelapan metadata dan rujukan R2 tersimpan di `pre02_source_records`. Kedelapan item tercatat di `pre02_review_queue` sebagai `rpm_selisih_versi_atau_hash` |
| 1 RPM tanpa berkas fisik | Berkas fisik tidak ada di kedua ekstrak lokal maupun R2. ID hanya muncul sebagai teks pada CSV inventaris, satu induk, dan satu bagian kelas | Metadata asli tersimpan di `pre02_source_records` dan `pre02_review_queue` dengan `contentStatus` serta `statusIsi` bernilai `'hilang_di_sumber_asal'` dan `contentAvailable: false` |
| 1.308 pecahan `kelas_admin_index` (16.433 entri) | Sebanyak 16.058 entri cocok menurut induk, jenis, ID item, sekolah, dan tahun. Sebanyak 375 entri memiliki selisih dan 8.422 metadata berada di luar indeks ini | Seluruh 1.308 pecahan tersimpan di `pre02_source_records` dan `pre02_source_chunks`. Seluruh 375 selisih tercatat utuh di `pre02_review_queue` |
| 9.721 `pengesahan_dokumen` | Seluruh ID cocok dengan `docKey` dan memiliki nomor versi sah, termasuk 835 berversi di atas 1. Rincian memuat 8.427 disahkan, 1.119 diajukan, 109 ditandatangani, dan 66 ditarik | Seluruh 9.721 rekaman tersimpan utuh di `pre02_source_records` beserta penanda tangan, urutan revisi, ID pengajuan, dan nilai pemeriksa isi |
| 2.396 `riwayatModulTerhapus` dan 82 `riwayatSoalTerhapus` | Seluruh 2.478 catatan unik menurut induk, jenis, dan ID item beserta pelaku dan waktu hapus. Dua catatan memiliki metadata pada lingkup sama tanpa indeks aktif | Seluruh 2.478 catatan tersimpan di `pre02_deletion_history` dengan `deleted: true` dan `reactivateAllowed: false` untuk mencegah pemulihan otomatis |

Berkas [Mockup RPM Siklus Air](../../../tests/PRE-02/b/mockup-rpm.md) tetap disimpan khusus di folder uji `tests/PRE-02/b/` dengan sekolah dan ID rekaan. Sesuai keputusan wawancara pemilik, sistem produksi tidak memuat isi rekaan untuk satu RPM yang hilang di sumber asal.

### Selisih indeks dan pemecahan dokumen besar

| Kelompok dari 375 entri | Jumlah | Penyimpanan dan tindak lanjut |
|---|---:|---|
| Entri tanpa metadata `modul_konten` | 322 | Empat ID muncul pada riwayat hapus hanya menurut ID tanpa kecocokan induk dan tahun. Seluruh 322 entri tercatat di `pre02_review_queue` |
| Entri berbeda `parentDocumentId` | 53 | Metadata ditemukan pada jenis, sekolah, dan tahun yang sama dengan induk berbeda. Seluruh 53 entri tercatat di `pre02_review_queue` tanpa ubah induk otomatis |

Pada 16.433 entri indeks, sebanyak 16.387 entri memiliki induk `kelas_admin` pada lingkup yang sama dan 46 entri tidak memiliki induk. Pada 16.058 pasangan yang cocok, stempel waktu indeks lebih baru pada 7.822 entri dan lebih lama pada 8.236 entri. Tidak ada kunci ganda penuh atau penanda draf eksplisit pada 375 selisih tersebut.

Dokumen pecahan `kelas_admin_index` yang melampaui 180 KB (`DEFAULT_MAX_INLINE_BYTES`) dipecah oleh `splitStructuredRecord` pada `scripts/rekonsiliasi/chunking.mjs`. Kepala dokumen beserta nilai `payloadSha256` tersimpan di `pre02_source_records` dan setiap potongan berurutan tersimpan di `pre02_source_chunks`. Fungsi `reassembleStructuredRecord` memastikan kecocokan `sliceSha256` serta `payloadSha256` sebelum menyatukan kembali JSON utuh.

## Pemetaan ke tujuan dan otorisasi Hono

Koleksi `pre02_*` tertutup aturan tolak bawaan pada `firestore.rules` selama masa berdampingan sebelum S00. Aplikasi hanya melayani pembacaan koleksi tersebut melalui Hono `/api/data` pada `worker/data.ts` sesuai peran dan `npsn`.

| Sumber dan sesi | Lokasi tujuan | Aturan penyimpanan dan keputusan |
|---|---|---|
| `modul_konten`, berkas `.bin`, dan muatan `inline` · [S20](../sesi/S20.md) | `pre02_source_records`, `pre02_review_queue`, dan R2 `edumuria-assets` | Simpan seluruh 24.480 metadata utuh. Tandai 1 RPM tanpa berkas fisik dengan `'hilang_di_sumber_asal'` dan `contentAvailable: false`, lalu catat 8 selisih revisi di antrean tinjauan |
| `kelas_admin_index` · [S20](../sesi/S20.md) | `pre02_source_records`, `pre02_source_chunks`, dan `pre02_review_queue` | Simpan seluruh 1.308 pecahan dan pecah muatan di atas 180 KB ke `pre02_source_chunks`. Catat 322 entri tanpa metadata dan 53 perbedaan `parentDocumentId` di antrean tinjauan |
| `pengesahan_dokumen` · [S12](../sesi/S12.md) | `pre02_source_records` | Simpan seluruh 9.721 bukti pengesahan beserta `docKey`, `versi`, `pengajuanIdDisahkan`, dan `hashDisahkan` pada revisi yang disahkan |
| Paket soal dan jurnal pelaksanaan · [S28](../sesi/S28.md) | `pre02_source_records` dan koleksi sekolah terkait | Pertahankan ikatan paket soal terhadap jurnal pelaksanaan. Tolak penggantian atau penghapusan paket soal yang masih dirujuk jurnal saat daftar jawaban kosong |
| `riwayatModulTerhapus` dan `riwayatSoalTerhapus` · [S37](../sesi/S37.md) | `pre02_deletion_history` | Simpan seluruh 2.478 riwayat hapus dengan `deleted: true` dan `reactivateAllowed: false`. Jangan mengaktifkan ulang konten dari penanda hapus |

Hono `/api/data` menegakkan empat aturan akses baca saja pada data rekonsiliasi jalur B:
1. Pada `pre02_deletion_history`, `Kepala Sekolah` membaca seluruh riwayat hapus pada sekolahnya sendiri, sedangkan `Guru Kelas` dan `Guru Mapel` hanya membaca riwayat yang nilai `deletedBy` miliknya cocok pada `npsn` yang sama.
2. Pada `pre02_deletion_history`, `Pengawas` dan setiap permintaan lintas sekolah menerima penolakan `403`.
3. Pada `pre02_review_queue`, hanya `Kepala Sekolah` pada `npsn` sendiri dan `Super Admin` yang memiliki akses baca.
4. Hono menolak pembacaan `pre02_review_queue` oleh peran lain maupun lintas sekolah serta menolak seluruh `commit` klien ke `pre02_*` dengan status `403`.

## Bukti pengujian sintetis

Berkas uji `tests/PRE-02/b/modul-soal.test.mjs` memastikan seluruh kontrak jalur B berjalan tanpa layanan nyata:
1. Pemeriksaan muatan `inline` S20 membedakan isi sah, berkas rusak, revisi berbeda, dan benturan sekolah serta menolak substitusi `mockup-rpm.md`.
2. Pemeriksaan cadangan resmi S20 hanya membaca jalur objek asli, menolak lintas sekolah serta lintas tahun, dan memelihara pemisahan revisi pengesahan S12.
3. Pengujian S37 dan S28 menjaga riwayat penghapusan tetap nonaktif serta memblokir penggantian paket soal yang masih memiliki jurnal pelaksanaan tanpa jawaban.
4. Pengujian `splitStructuredRecord` dan `reassembleStructuredRecord` memecah serta menyatukan kembali pecahan besar `kelas_admin_index` di atas 180 KB dan memelihara metadata `hilang_di_sumber_asal` tanpa muatan palsu.
5. Pengujian Hono `/api/data` memastikan isolasi lintas peran dan lintas sekolah (`aruna` vs `bayu`) pada `pre02_deletion_history` serta `pre02_review_queue`. Pengujian yang sama memastikan sistem menolak seluruh operasi `commit` klien dengan status `403`.
