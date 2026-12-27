# PRE-02-C · Aktivitas, presensi, dan kurikulum

[Kartu PRE-02](../sesi/PRE-02.md) · [Kontrak migrasi](../migrasi-data.md) · [Peta data](../data.md)

Status jalur PRE-02-C adalah **Lulus**. Seluruh rekaman aktivitas harian, riwayat koreksi presensi, kurikulum, Promes, notula, dan saldo pembuka telah terunggah penuh ke staging cloud R2 serta diumpankan otomatis ke koleksi privat Firestore mengikuti [prosedur sinkronisasi cloud harian](../prosedur-migrasi-harian.md) dengan nol ketergantungan berkas lokal.

## LOKAL · Sumber dan cara mengulang

Audit sumber menggunakan ekstrak `../edunexa-clone-data/data` dari hasil pengambilan tanggal 20 Desember 2026. Pemetaan instansi ke sekolah menggunakan `../institution-npsn-map.json`. Dasar pembanding pembuat paket lama adalah revisi `c424e7f`.

Jalankan skrip audit [snapshot lokal](../../../tests/PRE-02/c/snapshot-audit.mjs) dari akar repo:

```sh
node tests/PRE-02/c/snapshot-audit.mjs
```

Jika lokasi induk salinan kerja berbeda, tambahkan path induk sebagai argumen pertama perintah. Skrip hanya membaca berkas sumber yang terdaftar dalam kode dan mencetak hitungan agregat. Jika pembacaan masukan gagal, skrip berhenti dengan pesan tetap tanpa menampilkan isi sumber.

## Aktivitas harian pada `pre02_daily_activity`

| Satuan | Hasil rekonsiliasi |
|---|---:|
| Direktori instansi asal dengan berkas `daily_activity.json` | 151 |
| Total peristiwa dan kunci tanggal sumber | 69.231 peristiwa dan 22.998 kunci tanggal |
| Peristiwa operasional sekolah pada 150 sekolah | 69.230 peristiwa dan 22.997 tanggal sekolah |
| Peristiwa dalam jendela 45 tanggal aktif (`inRecent45Window: true`) | 8.260 peristiwa pada 5.321 tanggal sekolah |
| Peristiwa historis di luar jendela 45 tanggal (`inRecent45Window: false`) | 60.970 peristiwa pada 107 sekolah |
| Peristiwa instansi uji terpisah (`isTestScope: true`) | 1 instansi, 1 tanggal, dan 1 peristiwa |
| Tanggal kosong pada sekolah yang dipetakan | 0 |
| Berkas `daily_activity_by_teacher.json` di direktori instansi | 0 |
| Peristiwa termigrasi ke `pre02_daily_activity` | 69.231 |
| Peristiwa sumber lokal yang tertinggal | 0 |

Pembuat paket lama hanya memuat maksimal 45 tanggal aktif terbaru per sekolah pada `recentDays`. Aturan tampilan lama itu menyisakan 60.970 peristiwa historis pada 107 sekolah hanya dalam angka ringkasan. Ringkasan lama tidak dapat membentuk ulang peristiwa individual per guru dan tanggal.

Migrasi PRE-02 memindahkan seluruh 69.231 peristiwa satu per satu ke koleksi privat `pre02_daily_activity`. Sebanyak 69.230 peristiwa operasional pada 150 sekolah membawa penanda `inRecent45Window` untuk memisahkan jendela 45 tanggal aktif dan riwayat lama. Setiap dokumen menyimpan seluruh bidang asli dalam `rawEvent`, termasuk nilai `false`, `0`, `""`, dan `null`.

Satu peristiwa dari instansi uji tersimpan terpisah dalam `pre02_daily_activity` dengan `isTestScope: true`. Penanda tersebut mencegah peristiwa uji masuk ke laporan sekolah mana pun. Batas 730 hari untuk salinan per guru mengacu pada [B-01](../spesifikasi/aturan.md#b-01), sedangkan koleksi `pre02_daily_activity` menyimpan seluruh riwayat sumber.

## Presensi dan jejak koreksi pada `pre02_source_records`

| Satuan | Hasil rekonsiliasi |
|---|---:|
| Dokumen `attendance_history` termigrasi ke `pre02_source_records` | 4.447 |
| Keadaan `before` terisi | 725, terdiri atas 576 objek dan 149 larik (401 catatan) |
| Keadaan `after` berbentuk objek bertanggal dengan `data` | 3.762 |
| Irisan `before` terisi dan `after` berbentuk objek bertanggal | 566 |
| Keadaan `after` berbentuk larik | 675 larik berisi 5.812 catatan tanggal |
| Keadaan `after` bernilai `null` | 10 |
| Rangkaian koreksi per instansi, tahun, induk, dan bagian | 226 rangkaian |
| Pasangan perubahan berurutan yang cocok penuh | 620 pasangan dan 359 posisi awal tanpa pendahulu |
| Catatan keadaan terakhir yang cocok dengan bagian aktif | 8.826 catatan |
| Rekaman bagian historis tanpa bagian aktif melalui `edxClassCorrection` | 132 rekaman |
| Catatan presensi paket utama yang terpisah dari jejak koreksi | 31.453 kunci (31.295 aktif ditambah 158 cadangan koreksi) |
| Dokumen `attendance_history` lokal yang tertinggal | 0 |

Seluruh 4.447 dokumen `attendance_history` pindah utuh ke `pre02_source_records` dengan `sourceGroup` bernilai `attendance_history`. Penyimpanan ini terpisah dari 31.453 catatan presensi aktif pada paket utama. Setiap rekaman mempertahankan tahun ajaran, kelas, mata pelajaran, pelaku, tindakan asli, waktu `createdAt`, dan nomor `revision`.

Urutan koreksi dalam setiap rangkaian mengikuti `createdAt` lalu `revision` yang selalu naik. Bentuk larik asli, nilai `before` bernilai `null`, dan nilai `after` bernilai `null` tersimpan tanpa pengubahan tipe. Sistem tidak mengarang keadaan awal bagi 359 posisi yang tidak memiliki peristiwa pendahulu.

Sebanyak 132 rekaman mengacu pada satu bagian historis yang tidak lagi memiliki bagian aktif. Seluruh 132 rekaman itu tertaut balik secara sah melalui `edxClassCorrection` pada sekolah dan periode yang sama. Penyimpanan `sourceHistoryId` dan `sourceParent` di `pre02_source_records` menjaga keterbacaan jejak koreksi tanpa membuat ulang kelas lama.

## Kurikulum, Promes, notula, dan saldo pembuka

| Kelompok sumber (`sourceGroup`) | Jumlah sumber | Rincian struktur yang dipertahankan | Tertinggal |
|---|---:|---|---:|
| `kelas_admin_sections` | 2.294 | Memuat 68 `promes1004` terkunci dengan 242 entri `weekly`, 1 `learning2`, 276 `notulen: []`, dan 22 tanpa `notulen` | 0 |
| `kelas_admin` | 1.077 | Memuat 172 `curriculumOverrides` terisi (1.693 entri), 251 objek kosong, 654 tanpa bidang, dan 162 `__plans` | 0 |
| `class_rosters` | 623 | Memuat 18 objek `openingBalances: {}` kosong dan 605 dokumen tanpa bidang `openingBalances` | 0 |
| `institution_notulen` | 59 | Memuat seluruh objek `data` catatan rapat tingkat instansi beserta pelaku asli | 0 |
| `academic_curriculum_versions` | 6 | Memuat seluruh versi master kurikulum terbit tingkat pusat | 0 |
| `academic_curriculum_audit` | 15 | Memuat seluruh catatan jejak audit perubahan kurikulum pusat | 0 |

Seluruh dokumen pada enam kelompok di atas pindah utuh ke `pre02_source_records`. Sistem membedakan versi kurikulum pusat dari `curriculumOverrides` milik kelas, termasuk penanda `deleted` dan peta `__plans`. Seluruh 68 dokumen `promes1004` menyimpan `planSnapshot`, urutan `weekly`, serta `lockedAt` numerik sesuai aturan revisi [F07](../spesifikasi/aturan.md#f07).

Modul [chunking.mjs](../../../scripts/rekonsiliasi/chunking.mjs) menjaga keutuhan dokumen besar yang melampaui batas `180.000` byte. Fungsi `splitStructuredRecord` menyimpan dokumen sampai `180` KB langsung pada `rawData` di `pre02_source_records` dengan `chunked: false`. Dokumen di atas `180` KB dipecah per `150.000` karakter ke koleksi privat `pre02_source_chunks` beserta sidik SHA-256 `sliceSha256` dan `payloadSha256`.

Fungsi `reassembleStructuredRecord` menyatukan kembali pecahan dari `pre02_source_chunks` berdasarkan `partIndex` dan memastikan kecocokan sidik SHA-256. Penyatuan ulang memulihkan wadah kosong `notulen: []`, `openingBalances: {}`, nilai `0`, `'0'`, `false`, `""`, dan `null` secara persis. Bidang yang tidak ada pada sumber, seperti `weekly` pada `learning2`, tetap tidak dibuat.

## Perlindungan Hono dan pemenuhan jalur

Seluruh koleksi `pre02_*` tertutup bagi SDK klien langsung melalui aturan tolak bawaan pada `firestore.rules`. Layanan Hono pada [worker/data.ts](../../../worker/data.ts) hanya membuka pembacaan `get` dan `list` sesuai peran serta cakupan `npsn`. Setiap permintaan penulisan `commit` klien ke koleksi `pre02_*` ditolak dengan status `403`.

Pada `pre02_daily_activity`, peran `Guru Kelas` dan `Guru Mapel` hanya dapat membaca peristiwa miliknya sendiri di sekolahnya. Pencocokan pelaku memeriksa kesamaan `actorUid` dengan `uid` atau kesamaan `actorKey` dengan `legacyUsername` maupun `uid`. Peran `Kepala Sekolah` dan `Pengawas` dapat membaca seluruh peristiwa non-uji milik sekolah cakupannya, termasuk 60.970 peristiwa di luar jendela 45 tanggal aktif.

Rekaman dengan `isTestScope: true` disembunyikan dari seluruh peran sekolah dan hanya terbuka bagi `Super Admin`. Permintaan lintas sekolah ditolak dengan status `403`. Pada `pre02_source_records` dan `pre02_source_chunks`, sumber `academic_curriculum_versions` serta `academic_curriculum_audit` hanya terbuka bagi `Super Admin`. Peran `Pengawas` juga ditolak (`403`) saat meminta `class_rosters`, `kelas_admin`, atau `kelas_admin_sections`.

| Jalur | Koleksi tujuan privat | Bukti penutupan jalur |
|---|---|---|
| S37 · Aktivitas | `pre02_daily_activity` | Seluruh 69.230 peristiwa sekolah dan 1 peristiwa `isTestScope: true` tersimpan utuh dengan batas peran Hono |
| S18 · Presensi | `pre02_source_records` | Seluruh 4.447 `attendance_history`, 226 rangkaian revisi, dan 132 tautan `edxClassCorrection` tersimpan terpisah dari presensi utama |
| S14 sampai S16 · Kurikulum dan Promes | `pre02_source_records` dan `pre02_source_chunks` | Seluruh 6 versi master, 15 audit, 1.077 `kelas_admin`, dan 2.294 `kelas_admin_sections` terbaca balik secara utuh |
| S23 · Saldo pembuka | `pre02_source_records` | Seluruh 623 `class_rosters` memisahkan 18 `openingBalances: {}` kosong, 605 bidang absen, serta nilai `0` dan `'0'` |
| S25 · Notula | `pre02_source_records` dan `pre02_source_chunks` | Seluruh 59 `institution_notulen` terpisah dari 276 larik `notulen: []` kosong dan 22 bagian tanpa `notulen` |

## CLOUD · Uji sintetis dan gerbang kelulusan

Jalankan [uji sintetis jalur C](../../../tests/PRE-02/c/aktivitas-kurikulum.test.mjs) dari akar repo:

```sh
node --test tests/PRE-02/c/aktivitas-kurikulum.test.mjs
```

Enam pengujian sintetis lulus seluruhnya dan membuktikan syarat [kontrak migrasi](../migrasi-data.md#uji-dan-syarat-kelulusan):

1. S37 memulihkan 46 tanggal aktif penuh, memisahkan jendela 45 tanggal, dan menolak penulisan ganda saat diulang.
2. S18 menelusuri urutan koreksi presensi berulang, bentuk larik, nilai `before: null`, dan penahanan konflik lintas sekolah.
3. S14 sampai S16 mempertahankan versi master kurikulum, `curriculumOverrides`, revisi `promes1004` terkunci, serta bagian `learning2`.
4. S23 dan S25 membedakan bidang absen, wadah kosong `openingBalances: {}`, `notulen: []`, nilai `0`, serta `institution_notulen`.
5. Dokumen besar `kelas_admin_sections` di atas `180` KB dipecah ke `pre02_source_chunks` dan disatukan ulang 100% secara utuh.
6. Hono `/api/data` membatasi baca `pre02_daily_activity` lintas 47 tanggal menurut pelaku, peran, sekolah, `isTestScope`, dan menolak `commit` (`403`).
