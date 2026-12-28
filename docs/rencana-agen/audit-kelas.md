# Audit administrasi kelas, arsip dan penilaian

**Untuk Codex Cloud.** Gunakan perilaku, bukti EduMuria dan syarat penerimaan di tabel ini. Berkas pembanding tidak diperlukan. Jika bukti belum jelas, catat pertanyaan produk. Semua akses data sekolah melalui Hono.

Basis perbandingan adalah kode EduMuria `752fd05`, `FITUR-DAN-FUNGSI.md` §3, §6 dan §9, serta `tutorial-teks-lengkap.txt` baris 264–462 dan 565–644 dalam folder dokumen yang sama. Nama sumber hanya menandai asal hasil audit. Perbandingan dilakukan secara statis. Data sekolah, layanan aktif dan peramban tidak dipakai untuk membuktikan perilaku.

**Cara membaca bukti.** Pada kolom acuan, A berarti `administrasi.html`, S berarti `sandi.html`, T berarti bab tutorial. Nama berkas JS lain menandai komponen pembanding. Kolom EduMuria memakai nama modul relatif terhadap `src/components/modules/` dan nomor baris atau simbol. Gunakan singkatan berikut saat membuka kode.

| Singkatan | Berkas |
|---|---|
| Adm, Buku, Kal | `AdministrasiModule.tsx`, `ClassroomBooksPanel.tsx`, `KalenderModule.tsx` |
| Kios, LJK, Nilai, Arsip | `AbsensiKiosModule.tsx`, `ScannerLjkModule.tsx`, `PenilaianModule.tsx`, `ArsipSekolahModule.tsx` |
| MS, BS, Ekspor | `src/services/muriaStore.ts`, `src/services/booksStore.ts`, `src/utils/exportDocuments.ts` |
| App, Hub | `src/App.tsx`, `src/components/PortalHub.tsx` |

**Tersedia** berarti alur dasar tampak di kode. **Parsial** menunjukkan selisih perilaku atau cakupan. **Belum ditemukan** berarti belum ada implementasi setara yang terlihat di jalur yang diperiksa. **Perlu verifikasi** menuntut uji perilaku. Kolom uji adalah syarat usulan untuk agen berikutnya. Gunakan data rekaan pada emulator dan dua sekolah berbeda.

**Pemetaan menu.** Dua puluh tab acuan terdiri dari dasbor, kurikulum, kalender dan 17 buku. EduMuria memiliki 17 kunci di `src/types/books.ts:1–21`, portal, kalender dan kurikulum terpisah. Hitung kesetaraan dari alur yang dapat diselesaikan guru. Rincian materi CP, TP, ATP, Prota, Promes dan RPM berada di audit akademik. Kontrak antarmodul muncul pada K08–K16, K23–K27 dan K52–K56.

## Perbaikan lintas buku sebelum menambah formulir

1. **Batasi peran dan kelas.** Aturan `firestore.rules:418–469` membuka koleksi inti untuk akun disetujui tanpa pemeriksaan sekolah di setiap blok tersebut. Realisasikan pemeriksaan sekolah, penugasan, periode dan operasi pada dokumen lama serta baru. Uji tolak baca, kueri, tulis dan pindah lintas sekolah. Jalankan ulang untuk guru bukan pengampu, termasuk BK, tabungan dan data wajah.
2. **Pastikan penyimpanan berhasil.** Buku:377 mengirim `nominal` atau `jumlah` bernilai `undefined`. BS:151 meneruskan objek ke Firestore. `src/lib/firebase.ts:46–47` memakai `getFirestore`. Hilangkan atribut opsional yang kosong sebelum menulis. Uji tiap jenis buku dengan skema minimal, tolak data tidak sah, pertahankan angka nol yang sah dan baca ulang hasilnya.
3. **Kembalikan hasil operasi ke komponen.** App:990–1163 dapat menangkap galat tanpa meneruskannya. Contoh, Adm:321 mengosongkan draf setelah callback selesai dan LJK:432 menampilkan sukses. Beberapa aksi hapus juga menelan galat setelah `markLegacyDeleted`. Simulasikan kegagalan tulis dan hapus. Pertahankan draf, batalkan perubahan tampilan sementara, cegah sukses semu dan sediakan coba ulang tanpa duplikasi.
4. **Pisahkan daftar dari laporan lengkap.** BS:201–204 dan MS:123–138 membatasi hasil kueri. App:583–680 juga menggabungkan data R2. Pastikan paginasi, rekonsiliasi identitas, kebijakan versi dan penanda hapus sudah diuji sebelum menghitung jumlah atau mencetak seluruh periode. Gunakan jumlah data di atas batas pengambilan dan satu catatan yang muncul di kedua sumber.

## Siswa, konteks kelas dan beranda

| ID | Acuan dan perilaku | Status | Bukti EduMuria | Pekerjaan dan bukti lulus |
|---|---|---|---|---|
| K01 | T E, A `renderDashboard`, `dashboardScheduleRow` | Parsial | Hub:176–205 merangkum jumlah, Adm:81 menampilkan kelompok buku | Tampilkan jadwal, presensi, penyelesaian administrasi, saldo dan aktivitas untuk kelas serta tanggal aktif. Klik Buat modul atau Isi jurnal membawa mapel dan sesi yang benar. Hari kegiatan menampilkan alasan pembelajaran digeser. |
| K02 | A `renderDashboardFollowUps` | Belum ditemukan | Hub `kpis`, Adm `countForBook` memberi hitungan umum | Sediakan daftar profil belum lengkap, barang rusak, pembayaran kurang dan aktivitas terbaru sesuai hak. Setiap angka membuka filter yang menghasilkan jumlah sama. |
| K03 | T E, buku induk dan operasi siswa | Tersedia | Adm:206, 525–562, 597–659, `src/services/students.ts:94–147` | Pertahankan tambah, ubah, hapus terkonfirmasi, cari, filter kelas/status serta PDF, Excel dan CSV yang mengikuti filter. Uji status pindah dan dua nama sama. |
| K04 | T E, lihat detail dan identitas | Parsial | Adm:597–659 menampilkan kontak langsung dan aksi ubah/hapus. `src/types/student.ts` hanya punya `nis` | Tambahkan detail baca saja, pisahkan NIS dari NISN bila ada bukti sumber, lindungi kontak dan urutkan nama/kelas/status stabil. NISN berawalan nol utuh. Identitas lama ambigu masuk tinjauan. |
| K05 | T E, A `susunRencanaImporSiswa`, `sinkronkanImporSiswaAtomik` | Parsial | Ekspor:173–220 melewatkan baris tanpa nama atau nomor dan memberi nilai bawaan. App:952–974 membuat rekaman per baris | Sediakan templat kosong, pratinjau tambah/ubah/lewati/konflik, alasan per baris dan pembatalan sebelum tulis. Berkas diulang tidak menggandakan siswa. Kelas dan jenis kelamin kosong harus ditinjau. |
| K06 | `edunexa-dapodik-siswa.js` deteksi dan pemetaan rombel | Belum ditemukan | Ekspor `importStudentsFromExcel` menganggap lembar pertama langsung tabel biasa | Deteksi tajuk bergeser, pilih rombel dan petakan hanya kolom yang dibutuhkan secara lokal. Uji dua rombel, nama ganda, tanggal Excel dan pembatalan tanpa unggahan dokumen mentah atau akses Dapodik. |
| K07 | `edunexa-siswa-gabung.js` `cocokkan`, `gabungUntukGuru`, A `studentActiveOn` | Parsial | App `mergeById`, Adm:243 memakai status saat ini, `StudentInput` belum memiliki interval keanggotaan | Tinjau konflik sumber sekolah/guru dengan identitas tetap dan asal perubahan. Simpan keanggotaan bertanggal. Sebelum masuk dan sejak keluar siswa tidak dihitung, riwayat sebelumnya tetap dapat dibaca. |
| K08 | T D, A `ensureSubjectAssignments`, S `mapelLihatSaja` | Parsial | `PengaturanModule.tsx:269` menyimpan `kelasAmpuan` berupa teks. Adm:161–167 memiliki filter terpisah | Buat konteks sekolah, tahun, semester, rombel dan mapel sesuai penugasan. Urutan kelas 2A, 2B, 10A. Pindah kelas memperbarui jadwal, jurnal dan nilai bersama. Guru lain hanya melihat ringkasan yang diizinkan. |

## Kalender dan jadwal

| ID | Acuan dan perilaku | Status | Bukti EduMuria | Pekerjaan dan bukti lulus |
|---|---|---|---|---|
| K09 | T E, A `kaldikDaftar` | Tersedia | Kal:82–128, 185–211, 350–446 | Pertahankan agenda resmi, kegiatan lokal, jenis agenda, navigasi bulan, tambah/hapus dan ekspor. Uji rentang lintas bulan serta hari tanpa kegiatan. |
| K10 | A `kaldikTanggalTerpilih`, `kaldikNasionalTA`, `rujukanDariKS` | Parsial | Kal:56, 70–109, 305 memuat tahun bawaan dan seluruh agenda khusus, tanpa penyaringan tahun di `combinedAgenda` | Ikuti tahun sekolah, pilih hari langsung, ubah acara, tinjau kalender usulan dan acuan kepala sekolah. Potong rentang ke tahun aktif. Jangan tampilkan kegagalan memuat sebagai kalender kosong. |
| K11 | A `kaldikJurnalBentrok`, `kaldikSesuaikanModulATP` | Belum ditemukan | Kal `handleSubmit`, `getEventsForIso` mengatur agenda | Satukan perhitungan hari efektif dengan target, pertemuan, ATP dan jurnal. Pratinjau benturan sebelum menyimpan. Hari libur baru menggeser sesi mendatang sekali saja dan menjaga jurnal selesai. |
| K12 | T E, jadwal manual dan pengaturan waktu | Parsial | Adm:124, 170, 298, 811–857 menambah, menghapus dan mencetak daftar | Sediakan pilihan 5/6 hari, jam masuk, durasi JP, pembiasaan, istirahat, sunting sel dan cetak matriks. Urutkan berdasarkan hari dan waktu numerik. Uji Sabtu nonaktif dan dua jam bertumpuk. |
| K13 | A `renderJadwalJpSummary`, `jadwalPeringatanKokurikuler` | Belum ditemukan | `src/types/books.ts` `ClassScheduleInput` dan Adm `filteredSchedules` | Cocokkan JP target per mapel dan kokurikuler dengan realisasi. Tandai kurang/lebih. Slot istirahat tidak dihitung dan mapel tanpa penugasan tidak ditawarkan. |
| K14 | A `jadwalOtomatisMasukan`, `jadwalBentrokDenganLain` | Belum ditemukan | Adm `handleSubmitSchedule` menyimpan satu entri | Susun jadwal otomatis dengan batas guru lintas kelas, ruang dan slot tetap. Tampilkan rancangan dan JP tak tertampung. Menolak rancangan menjaga jadwal aktif. |
| K15 | `edunexa-jadwal-sementara.js` `pilihUntukGuruMapel`, A `jadwalSementaraWarisiBilaPerlu` | Belum ditemukan | BS `createSchedule`, Adm `scheduleForm` | Sediakan jadwal sementara per guru, masa berlaku dan pengalihan ke jadwal resmi. Uji pergantian jadwal tanpa menduplikasi pertemuan. |
| K16 | A `jadwalTerkunci`, `jadwalJurnalYatim`, `jadwalBarisRiwayat` | Belum ditemukan | App:990–1007, Adm:857 menghapus satu entri | Versikan jadwal, kunci periode, catat alasan perubahan dan tunjukkan jurnal terdampak. Uji revisi tanggal efektif di tengah semester tanpa menghapus bukti lama. |

## Presensi dan perangkat

| ID | Acuan dan perilaku | Status | Bukti EduMuria | Pekerjaan dan bukti lulus |
|---|---|---|---|---|
| K17 | T F, presensi harian | Tersedia | Adm:243–282, 313–325, 914–931, MS:353–376 | Pertahankan hadir sebagai draf awal dan pilihan sakit, izin, alpa. Mengganti tanggal tidak membawa draf lama. Rekaman yang sudah disimpan tampil kembali dan status belum dicatat dibedakan dari hadir. |
| K18 | A `absensiModeMapel`, `studentsForMapel`, `absensiSatuanPertemuan` | Belum ditemukan | MS:361–363 menggunakan sekolah, tanggal dan label kelas. Adm:251 mencari tanggal/kelas | Pisahkan presensi kelas dari presensi mapel dan pertemuan. Filter peserta berdasarkan penugasan dan kelompok belajar yang sah, termasuk mapel agama. Dua mapel pada hari sama tidak saling menimpa. |
| K19 | A `abModelBulan`, `abModelSemester`, `abExportExcel` | Parsial | Adm:259–277 menghitung semua data kelas yang dimuat. Adm:959 mengekspor seluruh `attendance` | Sediakan matriks bulanan, rekap semester, persentase, hari efektif, mutasi dan hari libur. File Excel dan cetak harus mengikuti kelas, mapel dan periode yang dipilih. Uji pembagi nol. |
| K20 | `edunexa-attendance-protection.mjs` `applyMutations`, `missingOnly`, riwayat | Belum ditemukan | MS:353–414 menulis dengan `merge`. App:1009 menangkap kegagalan | Gunakan revisi, perubahan per siswa, riwayat koreksi dan pemulihan bagian hilang. Simulasikan dua guru dan kios menulis bersamaan. Tolak perubahan usang pada siswa sama, simpan draf dan tampilkan perbedaan. |
| K21 | Tambahan EduMuria, kartu dan kios QR | Parsial | `KartuSiswaModule.tsx:17`, Kios:200–269 mencocokkan ID atau NIS tanpa mencocokkan bagian sekolah pada QR | Pertahankan pencetakan kartu dan pemindaian manual. Cocokkan sekolah, kelas aktif dan identitas. Tolak kode ambigu, siswa keluar dan QR sekolah lain dengan NIS sama. Uji pemindaian berulang dan coba ulang saat jaringan gagal. |
| K22 | Tambahan EduMuria, izin kamera dan wajah | Perlu verifikasi | Kios `stopAllCameras`, `startQrCamera`, `startFaceCamera`, `handleSaveEnrolledFace` | Uji perangkat HTTPS dengan izin diterima, ditolak, dicabut, kamera sibuk, pergantian lensa dan keluar layar. Semua trek berhenti. Sediakan presensi manual. Pisahkan persetujuan biometrik, pencabutan dan penghapusan. Uji dengan data sintetis. |

## Jurnal dan kegiatan kelas

| ID | Acuan dan perilaku | Status | Bukti EduMuria | Pekerjaan dan bukti lulus |
|---|---|---|---|---|
| K23 | T F, jurnal manual | Parsial | Adm:229, 328, 1180–1232 mendukung tambah, cari, hapus, PDF dan Excel | Tambahkan sunting, filter tanggal/mapel dan pemeriksaan rentang. Perubahan satu sesi tidak mengubah sesi lain. Ekspor mencakup seluruh hasil filter. |
| K24 | A `jurnalJadwalRowsHarian`, `muatJurnalPreviewRPM`, `jurnalMateriPertemuan` | Belum ditemukan | Adm `journalForm` meminta materi manual | Isi satu baris per sesi sesuai jadwal, RPM, kegiatan dan kokurikuler. Abaikan istirahat. Tampilkan sumber, pertahankan koreksi guru saat memuat ulang. |
| K25 | A `simpanStatusJurnalCepat`, `jurnalBelumTerisiRentang`, `terapkanStatusJurnalKeModulRPM` | Belum ditemukan | Adm `handleSubmitJournal` dan App `handleCreateJournal` | Tandai terlaksana per sesi, hari atau rentang dengan pratinjau. Sinkronkan status pertemuan dan progres. Klik ulang tidak membuat duplikat dan sesi tanpa materi diberi alasan. |
| K26 | A `jurnalUntukAktivitas`, `bersihkanJurnalKembar`, `kaldikKonfirmasiJurnal` | Belum ditemukan | Adm:328–348 memasukkan kelas, tanggal, mapel dan materi | Catat kegiatan pengganti dengan waktu dan dampak jadwal. Deteksi duplikasi dan sesi tumpang tindih, tinjau sebelum menyatukan. Uji dua jam mapel sama dan satu pembatalan. |
| K27 | T F, A `refleksiSusunBatch`, `refleksiDrafRentang` | Parsial | Buku:48 dan `handleSubmitStandard` memberi formulir manual | Guru memilih minggu, bulan atau semester lalu menekan Susun. Gunakan hanya jurnal terlaksana yang bermateri. Sediakan draf yang dapat disunting, bantuan AI tanpa identitas siswa dan mode manual. Uji kegagalan sebagian serta jalankan ulang. |
| K28 | A `piketBagiOtomatis`, `piketMatrix` | Parsial | Buku:62 berupa daftar nama bebas dan kategori hari | Pilih peserta berdasarkan ID aktif, bagi otomatis secara merata pada hari sekolah, lalu izinkan koreksi. Uji jumlah siswa ganjil, nama sama dan siswa pindah. |

## Keuangan dan perkembangan

| ID | Acuan dan perilaku | Status | Bukti EduMuria | Pekerjaan dan bukti lulus |
|---|---|---|---|---|
| K29 | A `studentBalance`, `terapkanSaldoAwalDariRoster` | Parsial | Buku `keuanganSummary` menjumlahkan semua entri tabungan tanpa mengikuti pencarian | Pisahkan rekening siswa, saldo awal, mutasi, saldo akhir, koreksi tercatat dan kas kelas. Uji dua siswa senama, dua kelas, penarikan bersamaan dan rekonsiliasi per periode. |
| K30 | A `daftarPembayaranKeuanganLain`, `dashboardUnpaidStudents` | Parsial | Buku `BOOK_SCHEMAS.keuangan` berisi empat kategori tetap | Buat jenis iuran, nominal target, cicilan, pelunasan, sisa dan cetak rekap per siswa. Filter belum lunas harus cocok dengan angka di dasbor. |
| K31 | T G, surat anekdot | Parsial | Buku `BOOK_SCHEMAS.anekdot`, Ekspor:321 tabel umum | Cetak surat per kejadian dari detail siswa terkait. Pratinjau tanggal, penerima, isi, tindak lanjut dan tanda tangan. Tidak ada catatan siswa lain dalam surat. |
| K32 | T G, bimbingan dan konseling | Parsial | Buku `BOOK_SCHEMAS.bimbingan` menggabungkan masalah dan penanganan dalam uraian | Pisahkan masalah, layanan, tindakan, hasil dan tindak lanjut bertanggal. Uji riwayat berurutan, sunting terbatas dan penolakan akses lintas penugasan. |
| K33 | T G, prestasi siswa | Parsial | Buku `BOOK_SCHEMAS.prestasi` mencatat bidang dan tingkat | Tambah peringkat terstruktur, pilihan tanpa peringkat serta filter bidang dan tingkat. Urutkan angka 2 sebelum 10. Rekap tetap terkait siswa setelah pindah kelas. |
| K34 | T G, A `asesmenAwalSelaraskanRingkasan` | Parsial | Buku `BOOK_SCHEMAS.asesmen_awal` memakai subjek teks dan ringkasan kelas | Catat literasi, numerasi, nonkognitif, aspek lain dan tindak lanjut per siswa. Agregasikan kelas, termasuk gaya belajar jika tersedia. Nilai kosong dipisahkan dari nol. |

## Mutasi dan penetapan akhir tahun

| ID | Acuan dan perilaku | Status | Bukti EduMuria | Pekerjaan dan bukti lulus |
|---|---|---|---|---|
| K35 | T G, A `saveMutationRecord` | Parsial | Buku `BOOK_SCHEMAS.mutasi` memberi pilihan masuk atau keluar berupa catatan | Terapkan peristiwa masuk, keluar dan pindah rombel bertanggal bersama perubahan keanggotaan K07. Ulangi permintaan sama tanpa menambah peristiwa. Nilai, tabungan dan absensi lama tetap terkait. |
| K36 | `edunexa-buku-mutasi.js` `hitung`, `tabelRekap`, `excelRows` | Belum ditemukan | Buku `bookEntries` dan Ekspor:297–354 menampilkan baris generik | Hitung saldo awal + masuk − keluar = akhir per bulan dan jenis kelamin, sertakan rincian serta baris nihil. Pindah internal mengubah dua rombel dengan total sekolah tetap. |
| K37 | T G, A `promotionStatusChoices`, `ensurePromotion` | Parsial | Buku:299–301, 405–436 menangani naik, tinggal atau lulus satu per satu | Draf satu angkatan, tandai semua naik, bedakan kelas akhir, tambah pindah dan validasi tujuan tahun berikutnya. Draf dapat dilanjutkan serta tidak mengubah roster aktif. |
| K38 | A `isPromotionLocked`, `simpanBawaanKelasDanSaldo` | Parsial | BS:171–190 memperbarui siswa lalu menambah log secara terpisah | Pratinjau saldo diteruskan/dicairkan, keputusan dan kelas tujuan, lalu konfirmasi serta kunci. Buat penetapan atomik per unit yang dapat dicoba ulang dengan status proses kelas. Simulasikan interupsi. Tidak ada pencairan ganda, riwayat hilang atau status selesai sebelum semua berhasil. |

## Buku tamu, hubungan masyarakat, notulen dan aset

| ID | Acuan dan perilaku | Status | Bukti EduMuria | Pekerjaan dan bukti lulus |
|---|---|---|---|---|
| K39 | T H, A `tamuQrPanelHtml`, `tamuFilterLolos` | Parsial | Buku `BOOK_SCHEMAS.buku_tamu` menyediakan pencatatan manual | Tambahkan QR umum/khusus, cetak, formulir tamu untuk satu tujuan dan antrean verifikasi. Worker membatasi laju dan memvalidasi kode aktif. Tamu tidak dapat membaca daftar. Uji pengiriman ulang, kode dicabut dan filter bulan/jenis. |
| K40 | A `humasDariTamu`, `humasTamuTerkait` | Parsial | Buku `BOOK_SCHEMAS.humas` menyimpan kegiatan mandiri | Catat mitra, bentuk kegiatan, hasil dan tindak lanjut. Buat draf dari kunjungan terpilih dan tautkan kembali. Pengulangan membuka catatan lama tanpa duplikasi. |
| K41 | A `notulenBolehUbah`, `notulenAcaraDariForm`, `notulenCetakSemua` | Parsial | Buku `BOOK_SCHEMAS.notulen` memakai teks umum | Tambah waktu, tempat, notulis, agenda berurutan, pembahasan, keputusan dan tanda tangan. Bedakan rapat kelas/sekolah. Tinjau serta cetak satu rapat atau pilihan. Uji hak baca rekan dan hak ubah penulis/admin. |
| K42 | T H, A `normalizeInventoryRecord`, `inventoryOptionsMatching` | Parsial | Buku `BOOK_SCHEMAS.inventaris` dan `inventarisTotal` | Sunting stok, lokasi dan kondisi dengan riwayat serta kategori baku. Hitung total sesuai kelas/filter. Pindah ruang dan perubahan kondisi tidak menggandakan jumlah unit. |
| K43 | `edunexa-aset-bmd.js` `bacaPdf`, `uraiItems`, `perbarui` | Belum ditemukan | `firestore.rules:551` mengenal `school_assets`. Buku:377 hanya membuat catatan kelas | Buat alur operator untuk membaca PDF Barang Milik Daerah secara lokal, tinjau kode, urutan, unit dan jumlah nilai perolehan terhadap total. Blokir simpan saat selisih. Pada impor ulang tandai barang hilang untuk ditinjau. |
| K44 | A `ivAsetTautOtomatis`, `edunexa-aset-bmd.js` `tautkan`, `lepas` | Belum ditemukan | Buku `inventarisTotal`, `src/types/books.ts` `ClassBookEntryInput` | Cocokkan aset sekolah dengan inventaris ruang, tampilkan kandidat ambigu, tinjau tautan dan izinkan lepas. Uji pembagian unit dua ruang, cegah alokasi melebihi stok dan pertahankan barang manual. |

## Cetak, pengesahan dan arsip tahunan

| ID | Acuan dan perilaku | Status | Bukti EduMuria | Pekerjaan dan bukti lulus |
|---|---|---|---|---|
| K45 | `edunexa-cover.js`, A `tanggalTtdAkhirPeriode`, `lengkapiTabelKosongNihil` | Parsial | Ekspor:50–123 menetapkan A4 dan kop bawaan wilayah, Adm:811, 966 memanggil cetak browser | Satukan sampul, kop sekolah terverifikasi, kota, tanggal sesuai periode, orientasi, A4/F4, nomor halaman, baris nihil dan pratinjau. Uji nama panjang, sekolah luar Kudus, halaman kosong serta tanda tangan berikut tabel. |
| K46 | A `edxNativeFilterRange`, S `nilaiPaketDokumen`, `edunexa-progres.js` | Parsial | Ekspor:124–531 menghasilkan berkas terpisah, Hub menerima aksi unduh | Paket ZIP PDF/Excel per rentang dan kelas. Tampilkan dokumen berhasil, nihil dan gagal. Ulangi yang gagal saja. Nama berkas unik, isi sama dengan filter dan tidak memuat data kelas lain. |
| K47 | `edunexa-pengesahan.js` `ajukan`, `tarik`, `klikAjukanGrup` | Parsial | Arsip:77–92, 261–334 menampilkan riwayat. `firestore.rules:611` memuat koleksi | Terapkan pengajuan tunggal/kelompok, tarik saat menunggu, permintaan revisi, ajukan ulang dan sahkan via Worker. Pisahkan pemohon dan pemberi persetujuan. Uji revisi bersamaan dan audit status setiap dokumen. |
| K48 | `edunexa-pengesahan.js` `kunciDokumen`, `urlVerifikasi`, A `jurnalDataPengesahanMingguan` | Parsial | Arsip:301–317 menampilkan kode/status. Ekspor `appendSignatureFooter` membuat blok cetak | Ikat persetujuan ke versi isi, periode dan penandatangan. Cetak QR verifikasi dengan respons minimum tanpa data siswa. Uji jurnal/refleksi lintas bulan, isi berubah, kode tidak dikenal dan persetujuan lama. |
| K49 | `arsip-tahun-ajaran.html:109–168`, `downloadYear` | Parsial | Arsip:47–77 mengambil arsip sekolah R2. App:583 memuat data lama | Daftar tahun dan kelas milik guru, unduh JSON berversi berisi administrasi, inventaris, modul dan soal. Tandai lengkap hanya setelah semua isi tersedia dan hasil tervalidasi. Tampilkan peringatan retensi. Usia dua tahun dari acuan perlu keputusan tersendiri sebelum kebijakan diterapkan. |
| K50 | `arsip-tahun-ajaran.html:172–210`, `edunexa-arsip-handoff.js` | Belum ditemukan | `src/components/R2ArchivePanel.tsx:18–90` membaca dokumen jarak jauh | Buka berkas lokal dalam mode baca saja, validasi tipe, ukuran, versi, pemilik dan isi. Tinjau modul/soal dan hasilkan paket K46 tanpa permintaan jaringan dari data arsip. Tolak versi asing, berkas rusak dan konten berbahaya. |

## Formatif, program penilaian, koreksi dan analisis

| ID | Acuan dan perilaku | Status | Bukti EduMuria | Pekerjaan dan bukti lulus |
|---|---|---|---|---|
| K51 | T K, S `saveBatchNilaiFormatif`, `updateFormatifNomorUrut` | Parsial | Nilai:42, 148–170, BS `saveFormativeGrade` membentuk kunci siswa, mapel, semester dan target | Tambah tanggal, tahun ajaran, jenis tugas/PR/praktik, nomor, TP terpilih dan input satu kelas. Uji dua latihan pada TP sama, dua tahun berbeda, edit/hapus terpilih, rekap dan cetak tanpa menimpa latihan terdahulu. |
| K52 | S `programSusunItem`, `renderProgramPenilaian`, `simpanProgramPenilaian` | Belum ditemukan | Nilai:28 hanya mendefinisikan lima tab | Buat program per TP, STS dan SAS berisi tanggal, indikator dari kurikulum, jenis dan jumlah soal. Dukung input manual jika belum ada paket. Cetak dan Excel harus mengikuti versi program. |
| K53 | T J, S `terapkanPaketBankSoal`, `bsPaketKonteks` | Belum ditemukan | LJK:257–264 memakai kunci dan target manual, Nilai:172–192 menerima nilai agregat | Ambil tanggal, bentuk, kunci dan skor dari paket berversi. Kunci data turunan di penilaian. Setelah ada jawaban, revisi bank melalui versi baru. Uji paket lama tetap dapat dilihat. |
| K54 | S `ljMulaiKamera`, `ljLampu`, `ljProsesBingkai`, `ljUnggah` | Parsial | LJK:104, 340, 438, 560–570 menyediakan kanvas, unggah berkas, petunjuk kamera dan cetak | Pertahankan kalibrasi, koreksi manual, QR dan galeri. Tambah aliran kamera, panduan posisi, lampu bila ada dan peringatan lembar miring. Uji izin ditolak, pencahayaan kurang dan koreksi perspektif. |
| K55 | S `ljSimpanRekam`, `ljSetSkorIsian`, `ljTerapkan` | Parsial | LJK:293–306 melengkapi kunci kosong dengan A. LJK:340–375 mempertahankan pilihan lama bila QR tidak terbaca. LJK:418–432 menyimpan formatif dengan KKTP 75 | Wajibkan kunci valid lengkap. Reset peserta saat foto berganti. Sediakan tinjauan PG kompleks, pernyataan, isian, uraian dan item ambigu. Simpan jawaban ke target sumatif yang tepat bila dipilih. Uji foto kedua tanpa QR, kunci kurang dan kegagalan tulis. |
| K56 | S `analisisHitungSemua`, `terapkanAnalisisKeNilai`, `unduhExcelAnalisis` | Belum ditemukan | LJK `summary` memberi skor satu lembar. Nilai `handleSubmitSumatif` tidak menerima butir | Bentuk matriks siswa × butir dengan skor maksimum per nomor, ketuntasan dan statistik kelas. Terima hasil pindai atau input manual. Simpan, koreksi, ekspor dan terapkan satu kali ke nilai mentah. |

## Sumatif, tindak lanjut, rekap dan e-Rapor

| ID | Acuan dan perilaku | Status | Bukti EduMuria | Pekerjaan dan bukti lulus |
|---|---|---|---|---|
| K57 | T K, S `saveBatchNilai`, `prosesImportSemua` | Parsial | Nilai:84–91, 172–192, MS:733–748 menyimpan satu dokumen per siswa, mapel dan semester | Simpan nilai asli per target, tanggal dan tahun. Sediakan templat impor Excel satu/semua target, pratinjau pemetaan, edit dan hapus terpilih. Uji nilai nol, kosong, siswa senama, target ganda dan pergantian tahun. |
| K58 | S:5255–5264 `getKKTPSumatif` | Parsial | Nilai:79 menyimpan KKTP formatif, LJK:428 menetapkan 75 | Atur KKTP per TP dan hitung rata-rata dibulatkan untuk STS/SAS. Tampilkan sumber dan kelengkapan. Uji 70 serta 81 menghasilkan 76. Tanpa KKTP, minta guru melengkapi sebelum klasifikasi. |
| K59 | S `getRemedialView`, `getPengayaanView`, `simpanTindakLanjut` | Parsial | Nilai:131–139 memakai nilai formatif di bawah KKTP dan pengayaan mulai 90. `src/types/books.ts` hanya satu `remedialNilai` | Tambahkan alur sumatif per target dengan tanggal, R1–R3, hasil terbaik dan pengayaan untuk semua yang tuntas. KKTP 75 harus menempatkan 74 di remedial dan 75 serta 89 di pengayaan. Rekap bisa dicetak. |
| K60 | S mulai baris 6574 `hitungKonversiNilai`, `simpanKonversiMassal` | Parsial | Nilai:141–146, 831–910 sebatas kalkulator rentang | Sediakan kebijakan konversi berversi, pratinjau per kelas, pengecualian, koreksi manual beralasan dan penetapan terpisah. Acuan memakai dasar 60% awal + 40% remedial terbaik, lalu zona dinamis hingga KKTP + 5, dibatasi 100, dengan perlindungan siswa tuntas. Uji nilai sama, tanpa remedial, KKTP tinggi dan urutan hasil. |
| K61 | T K, S:7257–7271 `hitungNilaiAkhirMapel` | Parsial | MS:108–115 memberi masing-masing 25% pada formatif, sumatif, STS dan SAS | Sediakan versi kebijakan yang memisahkan formatif dari rapor, bobot rerata TP, STS, SAS total 100%. Uji contoh di bawah. Tampilkan komponen kurang dan bedakan pratinjau dari nilai final. |
| K62 | S `statusTRErapor`, `validasiTRErapor` | Parsial | Nilai:44–56 menyusun deskripsi dari predikat dan mapel | Gunakan TP tertinggi dan terendah serta teks kompetensi terpilih. Uji nilai seri, TP tunggal dan tujuan kosong. Validasi kesesuaian deskripsi dengan tingkat capaian sebelum ekspor. |
| K63 | S `renderRekapSemuaMapel`, `buatBarisStatistikRekapSemua` | Parsial | Nilai:913–1043 menyajikan distribusi predikat dan daftar per mapel. Ekspor:355–433 membuat lembar nilai dan PDF | Tambah matriks lintas mapel, rata-rata, peringkat jika diizinkan, statistik dan penanda nilai kurang. Tetapkan kebijakan seri. Uji filter kelas, semester dan urutan hasil ekspor identik dengan tampilan. |
| K64 | S:4348–4362 `tarafData` | Belum ditemukan | Nilai:28, 918 memberi distribusi predikat | Daya serap dari rerata mentah STS atau SAS, taraf serap = target kurikulum × daya serap ÷ 100. Target 90 dan nilai 60, 80 menghasilkan 63. Kelas tanpa nilai ditandai kosong. Cetak dan unduh per periode. |
| K65 | S `tpEraporUbahTeks`, `tpEraporIsiTemplateZip`, `isiTemplateTpErapor` | Belum ditemukan | Ekspor `exportGradesExcel` membuat lembar nilai | Siapkan daftar TP per fase dan kelas, perbaiki serta kembalikan teks, periksa kesiapan dan isi salinan templat TP secara lokal. Uji urutan tujuan, versi tidak didukung dan sel di luar area isian tetap utuh. |
| K66 | T K, S `nilaiEraporCocokkanSiswa`, `nilaiEraporTulisTemplate` | Parsial | Nilai:194–231, 976–997 dan Ekspor:355–433 menawarkan CSV, Excel serta PDF generik | Baca templat `f_nilai`, petakan peserta dan kolom, tinjau sel T/R serta nilai, tahan baris ambigu, lalu unduh salinan. Uji nama ganda, nomor berawalan nol, gaya sel, rumus, berkas asal tetap dan buka ulang hasil. |

## Keputusan dan pengecekan sebelum integrasi

- **Kebijakan nilai.** Acuan adalah perilaku pembanding. Jangan menghitung ulang rapor lama tanpa keputusan sekolah. Untuk uji K61, gunakan bobot contoh 50/20/30, rerata TP 80, STS 70, SAS 90. Nilai akhir yang diharapkan 81 meskipun angka formatif diubah. Catat versi kebijakan yang berlaku beserta tahun dan semester.
- **Satu implementasi per alur.** Cocokkan [audit pembelajaran](audit-pembelajaran.md) untuk perhitungan tanggal K11–K16, hubungan jurnal K23–K27 dengan P22–P26, dan pemindaian K53–K56. Tim pembelajaran menangani sumber materi, paket soal dan pembacaan lembar. Tim kelas menangani keanggotaan, pencatatan, persetujuan guru dan penyimpanan nilai. Integrator menetapkan satu pemilik berkas per sesi.
- **Uji lintas semester.** Gunakan sekolah rekaan dengan kelas bernama sama, dua siswa senama, satu perpindahan rombel dan dua semester ganjil berbeda tahun. Ulangi impor, presensi, hasil koreksi, penetapan kenaikan dan ekspor. Tidak boleh ada pencatatan ganda, perubahan riwayat lama, atau pembacaan sekolah lain.
