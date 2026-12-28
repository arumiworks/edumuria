# Rencana kerja EduMuria

Buka [status](status.md), [temuan audit](temuan.md) dan [arsitektur cloud](cloud.md). Kerjakan satu sesi per percakapan dengan tiga subagen paralel dan satu integrator. Ikuti sesi yang siap di status. S00 boleh mulai di cabang. PRE-03 tetap Lanjut sampai isi dan pemulihan lengkap.

| Kartu | Pekerjaan | Prasyarat | Lokasi dan hasil |
|---|---|---|---|
| [PRE-01](sesi/PRE-01.md) | Kelengkapan spesifikasi | Awal | LOKAL untuk pembanding. CLOUD untuk spesifikasi dan uji di repo |
| [PRE-02](sesi/PRE-02.md) | Rekonsiliasi data | PRE-01 | [Migrasi otomatis semua data](migrasi-data.md), termasuk data pribadi. Validasi, izin khusus, baca ulang dan pemulihan |
| [PRE-03](sesi/PRE-03.md) | Kemandirian cloud | PRE-02 | CLOUD saja. Pastikan pekerjaan dapat dilanjutkan tanpa komputer asal |
| [S00](bukti/S00.md) | Migrasi Workers dan Hono | PRE-03 | CLOUD. Selesaikan tes, CI, PR, penggabungan dan rilis sebelum S01 |

PRE-02 mencakup seluruh data aplikasi, termasuk sumber di luar audit awal. [Kontrak migrasi](migrasi-data.md) menetapkan bukti kelengkapan sampai tingkat bidang dan hubungan. PRE-03 menunggu hasil lengkap.

Ketiga sesi PRE menambahkan sembilan tugas paralel. Kartu S01–S38 tetap memiliki 114 tugas. Periksa selisih pada cabang kerja sebelum push. CI pada PR hanya menjalankan verify. Jangan rilis dari PR. PRE-03 masih Lanjut.

Buka [spesifikasi PRE-01](spesifikasi/README.md) untuk 18 rincian dan lima temuan tambahan. Gunakan [uji per tindakan](spesifikasi/uji-audit.md) bersama 179 butir audit awal.

## Perintah pembuka untuk PRE

Ambil `main` terbaru. Jika PR S00 masih terbuka, lanjutkan dari cabang PR itu. Ganti ID sesuai status. PRE-03 masih Lanjut. S00 boleh mulai di cabang. Jangan nyatakan S00 lulus. Jangan mulai S01–S38.

```text
Kerjakan EduMuria PRE-01 saja. Baca AGENTS.md, status, prosedur dan temuan di docs/rencana-agen. Jalankan npm run plan -- PRE-01. Pastikan prasyarat lulus. Sebagai integrator, bagi A, B, C ke tiga subagen paralel dengan konteks baru sesuai hak edit dan batas LOKAL atau CLOUD. Batasi total tim di bawah 400.000 token. Gunakan data rekaan untuk uji. Jangan memindahkan data nyata atas dasar kartu tugas. Catat bukti agregat, hambatan dan sisa ketergantungan lokal. Perbarui status, periksa dokumen dan simpan ke cabang kerja. Jangan membuka PR, menggabungkan, merilis atau menghapus sumber. Berhenti setelah satu sesi.
```

[Status sesi](status.md) · [Prosedur dan anggaran konteks](prosedur.md) · [Indeks per ID](indeks.md)

[Peta data](data.md) · [Fondasi teknis](fondasi.md) · [UI, tabel dan kamera](antarmuka.md)

## Perintah pembuka setelah S00 lulus

Buka tugas baru di Codex Cloud dengan repo EduMuria. Untuk memulai, gunakan teks berikut.

```text
Kerjakan EduMuria S01 saja. Baca docs/rencana-agen/prosedur.md, status.md dan sesi/S01.md dalam folder yang sama. Gunakan skill simple-indonesia di repo. Bertindak sebagai integrator. Setelah kontrak disepakati, jalankan tiga subagen paralel A, B, C dengan konteks baru dan hak edit sesuai kartu. Gunakan emulator dalam lingkungan cloud dan data rekaan. React memakai Firebase Auth. Semua data sekolah melalui Hono di Cloudflare Workers. Jaga total konteks tim di bawah 400.000 token. Uji, integrasikan, catat bukti dan status. Jalankan npm run verify dan npm run check:worker. Buat PR dan gabungkan ke main hanya jika semua tes lulus. Pantau rilis GitHub Actions dan periksa Worker tanpa mengubah data produksi. Tidak ada staging. Berhenti setelah laporan S01.
```

Untuk percakapan selanjutnya, ganti semua kemunculan S01 dengan ID yang siap di [status](status.md). Jika sesi belum tuntas, gunakan ID yang sama dan baca laporan terakhir.

Untuk menampilkan satu kartu beserta bukti dan uji terkait, jalankan perintah berikut dari akar repo. Perintah ini hanya membaca dokumen.

```sh
node docs/rencana-agen/periksa.mjs S01
```

## Hasil audit awal

Acuan berupa kode EduMuria pada `752fd05` dan hasil audit yang tersimpan dalam repo. [Peta data](data.md) menjelaskan batas pemeriksaan. Temuan statis tidak membuktikan kondisi layanan yang terpasang.

| Rincian bukti dan uji | Tersedia | Parsial | Belum ditemukan | Perlu verifikasi | Total |
|---|---:|---:|---:|---:|---:|
| [A · Portal dan peran](audit-portal.md) | 4 | 39 | 17 | 3 | 63 |
| [K · Kelas, buku dan nilai](audit-kelas.md) | 3 | 41 | 21 | 1 | 66 |
| [P · Pembelajaran dan pemindai](audit-pembelajaran.md) | 4 | 25 | 20 | 1 | 50 |
| **Total butir** | **11** | **105** | **58** | **5** | **179** |

Ada **163 butir parsial atau belum ditemukan**. Satu butir mewakili perilaku atau risiko yang dapat diuji. Beberapa butir memeriksa alur yang sama dari sudut berbeda. Jumlah ini tidak menyatakan persentase kelengkapan produk.

- **Tersedia** berarti jalur dasar terlihat di kode. Pertahankan dan uji regresinya.
- **Parsial** berarti ada bagian yang perlu dilengkapi, dihubungkan atau diamankan.
- **Belum ditemukan** berarti penelusuran kode belum menemukan alur yang setara. Verifikasi ulang sebelum menulis kode.
- **Perlu verifikasi** meliputi portal pengawas A35, langganan A40, kerangka menu kepala sekolah A55, kamera fisik K22 dan isi arsip P36. Batasi implementasi pada bukti yang cukup.
- **T01–T10** adalah rekomendasi teknis lintas sesi. Hitung terpisah dari 179 butir. T01–T06 ada di [fondasi](fondasi.md). T07–T10 ada di [antarmuka](antarmuka.md).

## Persiapan S00

S00 boleh mulai di cabang sebelum PRE-03 lulus. Jangan nyatakan S00 lulus sebelum PRE-03 lulus. Lanjutkan migrasi ke Cloudflare Workers dan Hono pada S00. React menangani Firebase Auth dan notifikasi FCM. Data sekolah mengalir melalui `src/lib/schoolApi.ts` → `/api/data` → Firestore. Arsip R2 dan Gemini memakai rute Hono tersendiri. Guru memasukkan kunci Gemini untuk sesi tab aktif. Setelah verifikasi, hapus Pages lama. Workers Cron tetap mati sampai S35.

S00 berada di luar 38 kartu. Periksa revisi, hasil CI dan rilis aktual sebelum meneruskan. Kartu S01–S04 memperluas uji dan memperkuat implementasi tersebut. PRE-03 harus membuktikan semua kebutuhan eksekusi tersedia dari repo dan lingkungan cloud. Jadikan [prosedur](prosedur.md) dan [kontrak cloud](cloud.md) sebagai acuan jika dokumen audit mencerminkan rancangan lama.

## Urutan prioritas

1. **S01–S07** melindungi data sekolah dan mencegah hasil keliru. Dahulukan akses Firestore, profil privat, arsip global R2, otorisasi push, kamera dan kegagalan simpan.
2. **S08–S21** menata alur guru. Hubungkan akun, kelas, kalender, RPM, jurnal dan cetak melalui kontrak yang sama.
3. **S22–S31** menyelesaikan buku, perpindahan siswa, paket soal, koreksi dan nilai. Rumus sekolah dan templat harus dikonfirmasi sebelum penerapan nyata.
4. **S32–S38** menghubungkan dasbor, supervisi, pengingat dan pemulihan. S38 menghasilkan laporan kesiapan. Periksa hasil rilis setiap sesi, termasuk regresi menyeluruh di S38.

Urutan nomor adalah jalur bawaan. Kolom prasyarat menunjukkan ketergantungan langsung. Paralelisme berlaku **di dalam satu sesi**. Jangan menjalankan beberapa sesi sekaligus pada salinan ini. Beberapa sesi bisa memerlukan percakapan lanjutan.

## Fondasi, privasi dan antarmuka

| Kartu | Hasil yang dituju | Prasyarat | Butir |
|---|---|---|---|
| [S01](sesi/S01.md) | Uji cloud dan batas rilis | S00 | T03 · T04 |
| [S02](sesi/S02.md) | Akses sekolah dan profil privat | S01 | A03 · A05 · A12 · P48 · P50 · T01 |
| [S03](sesi/S03.md) | Otorisasi R2 dan push | S02 | A24 · A25 · A62 · A63 · T02 · T06 |
| [S04](sesi/S04.md) | Worker dan aset statis | S03 | T03 · T04 |
| [S05](sesi/S05.md) | Kamera kios dan identitas lembar | S04 | K21 · K22 · K54 · P38 · P39 · T09 |
| [S06](sesi/S06.md) | Draf, konflik dan arsip campuran | S02, S03, S05 | P49 · A60 · T05 |
| [S07](sesi/S07.md) | Kueri terukur dan daftar bersama | S04, S06 | A61 · T04 · T07 · T10 |
| [S08](sesi/S08.md) | Navigasi dan kesiapan profil | S07 | A06 · A13 · A17 · A19 · A20 · T08 |

## Akun, kelas dan layanan bersama

| Kartu | Hasil yang dituju | Prasyarat | Butir |
|---|---|---|---|
| [S09](sesi/S09.md) | Siklus akun dan direktori | S02, S07, S08 | A01 · A02 · A04 · A07 · A31 · A32 · A33 |
| [S10](sesi/S10.md) | Penugasan dan perpindahan | S09 | A08 · A09 · A10 · A11 · A34 · A35 · K08 · P03 |
| [S11](sesi/S11.md) | Siswa, rombel dan impor | S07, S10 | K03-K07 |
| [S12](sesi/S12.md) | Pencetakan dan pengesahan | S03, S06, S08 | A16 · A18 · K45-K48 |
| [S13](sesi/S13.md) | Model AI dan perlindungan masukan | S02, S06, S08 | P44-P47 |

## Pembelajaran dan kegiatan harian

| Kartu | Hasil yang dituju | Prasyarat | Butir |
|---|---|---|---|
| [S14](sesi/S14.md) | Kurikulum dan kegiatan sekolah | S07, S10 | P01 · P02 · P04-P06 · A48 |
| [S15](sesi/S15.md) | Master, referensi dan audit JP | S13, S14 | P10-P12 |
| [S16](sesi/S16.md) | Kalender dan jadwal sekolah | S10, S14 | K09-K16 |
| [S17](sesi/S17.md) | Program tahunan dan semester | S12, S14, S16 | P07-P09 |
| [S18](sesi/S18.md) | Presensi kelas dan mata pelajaran | S05, S11, S16 | K17-K20 |
| [S19](sesi/S19.md) | RPM terstruktur dan mandiri | S13, S17 | P13-P19 |
| [S20](sesi/S20.md) | Bank modul dan arsip soal | S12, S19 | P20 · P21 · P36 |
| [S21](sesi/S21.md) | Jurnal dan refleksi | S18, S20 | K23-K27 · P22-P26 |

## Buku dan administrasi sekolah

| Kartu | Hasil yang dituju | Prasyarat | Butir |
|---|---|---|---|
| [S22](sesi/S22.md) | Buku siswa dan piket | S11, S12 | K28 · K31-K34 |
| [S23](sesi/S23.md) | Tabungan dan iuran | S11, S12 | K29 · K30 |
| [S24](sesi/S24.md) | Mutasi, kenaikan dan kelulusan | S18, S22, S23 | K35-K38 · A44 · A51 · A53 |
| [S25](sesi/S25.md) | Tamu, humas dan persuratan | S03, S12 | K39-K41 · A52 |
| [S26](sesi/S26.md) | Inventaris dan aset BMD | S12, S15 | K42-K44 · A45 |

## Penilaian dan e-Rapor

| Kartu | Hasil yang dituju | Prasyarat | Butir |
|---|---|---|---|
| [S27](sesi/S27.md) | Bank soal dan komposisi paket | S13, S17, S20 | P27-P34 |
| [S28](sesi/S28.md) | Program penilaian dan nilai mentah | S11, S27 | P35 · K51-K53 · K57 · K58 |
| [S29](sesi/S29.md) | Koreksi LJK dan analisis | S05, S28 | K55 · K56 · P37 · P40-P43 |
| [S30](sesi/S30.md) | Remedial, konversi dan rekap | S29 | K59-K64 |
| [S31](sesi/S31.md) | Templat e-Rapor | S12, S30 | K65 · K66 |

## Portal, pengawasan dan pemulihan

| Kartu | Hasil yang dituju | Prasyarat | Butir |
|---|---|---|---|
| [S32](sesi/S32.md) | Dasbor dan progres guru | S18, S21, S23, S31 | K01 · K02 · A14 · A15 |
| [S33](sesi/S33.md) | Kepala sekolah dan program tahunan | S24, S25, S26, S32 | A41-A43 · A49 · A50 · A54 · A55 |
| [S34](sesi/S34.md) | Supervisi dan pemantauan instansi | S10, S33 | A36 · A37 · A46 · A47 |
| [S35](sesi/S35.md) | Pesan, pengingat dan PWA | S03, S32, S34 | A21-A23 · A26 · A27 · A30 |
| [S36](sesi/S36.md) | Komunitas dan kendali portal | S08, S35 | A28 · A29 · A38-A40 |
| [S37](sesi/S37.md) | Arsip tahunan dan pemulihan | S20, S24, S31, S36 | A56-A59 · K49 · K50 |
| [S38](sesi/S38.md) | Regresi dan kesiapan rilis | S37 | T01-T10 |

## Pemeliharaan

Jalankan `node docs/rencana-agen/periksa.mjs` dari akar repo. Pemeriksa membaca Markdown di repo. Program memeriksa ID, pemilik sesi, pembagian berkas, prasyarat, tabel status dan tautan. Simpan audit awal sebagai acuan. Catat perubahan nyata di laporan sesi.

[Simple Indonesia 1.6.6](../../.agents/skills/simple-indonesia/SKILL.md) terpasang khusus repo dari [revisi GitHub](https://github.com/barkahss/simple-indonesia/commit/a4167a14915b13fbe576367e85d4e3e725c285c1). Lisensi MIT disertakan. Penyesuaian lokal menetapkan CommonJS di folder skill dan menghilangkan parameter tangkapan yang tidak dipakai. Isi SKILL.md tetap sama. Pemasangan ini tidak mengaktifkan kait otomatis global.
