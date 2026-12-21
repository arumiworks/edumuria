# PRE-02-A · Siswa, profil, sekolah dan akun

[Kartu PRE-02](../sesi/PRE-02.md#pre-02-a) · [Aturan migrasi](../migrasi-data.md)

Status **Terblokir**. Pembacaan lokal memberi keputusan sementara untuk seluruh 95 baris yang dilewati. Tujuan dan pembacaan baliknya masih perlu bukti. Bukti uji Hono dan simulasi memakai data rekaan.

## LOKAL · Siswa sebelum dan sesudah saringan

| Ukuran | Hasil |
|---|---:|
| Dokumen `class_rosters` | 623 |
| Dokumen roster sekolah uji | 6, berisi 0 baris siswa |
| Baris siswa sebelum saringan sekolah | 9.248 |
| Baris tanpa sekolah | 0 |
| Baris siswa sesudah saringan sekolah | 9.248 di 137 sekolah dan satu tahun ajaran |
| Calon ID dokumen dari aturan lama yang lolos saringan nama | 9.153 unik, 0 benturan |
| Baris yang dilewati karena nama satu huruf | 95 di empat sekolah |
| Baris yang dilewati dengan status aktif menurut aturan lama | 29 |
| Baris yang dilewati dengan NIS atau NISN | 94 |
| Baris yang dilewati dengan NISN | 65 |
| Baris yang dilewati dengan NISN yang juga lolos saringan | 21 |

Kedua alur lama melewati nama yang panjangnya kurang dari dua setelah perapian. Keduanya menghitung `active === false` sebagai `Pindah`. Sebanyak 66 dari 95 baris masuk kategori itu. `Pindah` hasil alur lama memerlukan bukti mutasi sebelum dipakai sebagai riwayat perpindahan.

| Keputusan sementara per baris yang dilewati | Jumlah | Bukti dan tindak lanjut |
|---|---:|---|
| Tahan karena ID siswa asal berulang dalam satu sekolah dan tahun | 21 | ID siswa asal dan NISN sama dengan baris di kelas lain dalam sekolah dan tahun yang sama. Nol kecocokan dengan `student_mutations` menurut sekolah, tahun dan ID siswa. Periksa versi roster dan bukti perpindahan. |
| Siapkan penempatan dengan identitas asal yang berbeda | 73 | Satu ID siswa per lingkup sekolah dan tahun untuk baris tersebut. Ada NIS atau NISN. Tahan penerapan sampai nama asli, hubungan kelas dan tujuan terbukti. |
| Tahan penetapan identitas orang sampai sekolah memberi bukti | 1 | ID siswa asal dan penempatan tersedia. NIS dan NISN kosong. Simpan baris dengan alamat sumbernya. |
| **Jumlah belum selesai** | **95** | Seluruh baris memerlukan bukti tujuan. Belum ada penambahan, penggabungan atau perpindahan. |

Hitungan NIS, NISN dan status aktif saling beririsan. Dari 21 kecocokan NISN, nol mempunyai kecocokan dengan siswa yang lolos pada sekolah lain atau tahun lain dalam snapshot ini. Cakupan snapshot hanya satu tahun ajaran.

Seluruh 9.248 kombinasi sekolah, tahun, kelas dan ID siswa asal unik. Pada lingkup sekolah dan tahun saja, 139 ID berulang pada 278 baris. Simpan penempatan dengan identitas roster, ID siswa asal dan versi. Simpan hubungan antarpenempatan setelah ada bukti orang yang sama. NISN tambahan membantu tinjauan. Perbedaan kelas, sekolah, versi atau nomor identitas tetap membutuhkan keputusan.

## LOKAL · Profil, keanggotaan dan instansi

| Unit | Hasil pembacaan lokal | Selisih atau tindakan |
|---|---:|---|
| Direktori instansi | 172 | Empat instansi uji. Pertahankan di lingkup uji terpisah. |
| Peta instansi ke sekolah | 168 | Semua instansi selain uji punya tujuan di peta. Nol NPSN kosong, benturan NPSN atau benturan ID paket setelah penyesuaian karakter. Nol roster operasional di luar peta. |
| Direktori kelas dan profil sekolah | 930 entri kelas di 158 instansi, 74 profil sekolah | Baca balik induk sekolah, kelas per tahun dan riwayat pemeriksaan profil. |
| `auth_profiles` | 915 ID unik | 899 cocok pada UID dan nama pengguna, 7 cocok pada nama pengguna dengan UID berbeda, 9 tanpa pasangan. Tahan 16 profil tanpa pasangan yang terbukti. |
| Pasangan dengan UID dan nama pengguna sama | 899 | Satu pasangan memiliki instansi berbeda. Nol selisih peran atau tanda aktif pada pasangan ini. Tinjau kedua versi instansi sebelum memilih keanggotaan. |
| Pengguna tanpa kredensial | 899 dengan UID unik | Setiap pengguna memiliki pasangan UID dan nama pengguna. Dua pengguna sekolah uji dan delapan pengguna nonaktif setelah saringan uji. Dua baris pengguna berada di luar peta instansi operasional. |
| Profil otorisasi yang uji atau nonaktif | 2 profil uji dan 8 profil nonaktif | Dua profil berada di luar peta instansi operasional. Hitungan ini tidak menambah unit pada 915 profil. |
| Calon dokumen `users` menurut saringan lama | 889 ID unik | Seluruhnya membawa UID asal. Riwayat kelayakan impor tidak membuktikan status Firebase Auth atau hak Hono saat ini. |
| `institution_members` | 896 di 164 instansi | Semua mempunyai pasangan nama pengguna dengan instansi, peran dan tanda aktif yang sama. Tiga pengguna tanpa baris keanggotaan di sekolah asalnya. |
| `aktivasi_guru` | 336 entri di 41 instansi | Dua entri tanpa pengguna dalam snapshot. Pertahankan riwayat aktivasi dan tahan pemberian hak. |
| `transfer_requests` | 140 | 127 disetujui, 13 ditolak. Dua baris tanpa `institutionId` induk menjelaskan 138 calon hasil impor lama. Tinjau asal dan tujuan pada cabang `dari` serta `ke`. |
| `student_mutations` | 16 | Simpan permintaan perpindahan siswa dan kaitkan masing-masing ke penempatan setelah bukti hubungan lengkap. |

| Peran asal | `auth_profiles` | Pengguna tanpa kredensial |
|---|---:|---:|
| Guru Umum | 653 | 645 |
| Guru Mapel | 167 | 167 |
| Admin | 88 | 81 |
| Pengawas | 5 | 5 |
| Super Admin | 2 | 1 |
| **Jumlah** | **915** | **899** |

Alur lama memetakan Guru Umum ke Guru Kelas dan Admin ke Kepala Sekolah. Alur itu menurunkan Super Admin menjadi Kepala Sekolah. Simpan peran asal dan versi masing-masing sebagai riwayat. Saat memberi hak baru, gunakan status dan mandat terkini. Tahan profil lama yang peran, lingkup sekolah atau pasangannya belum jelas. Simpan status uji dan nonaktif pada sumber masing-masing.

## Pemetaan dan bukti pembacaan balik

| Bidang dan hubungan sumber | Tujuan dan aturan |
|---|---|
| `class_rosters.students[]` dengan `id`, `idGabungan`, `no`, `nis`, `nisn`, `nama` | Simpan nilai asli pada rekaman identitas dan penempatan yang hanya dapat diakses sesuai mandat. Simpan NIS, NISN dan ID sebagai nilai terpisah. Ada 1.591 NISN yang berawalan nol pada sumber. Pada proyeksi lama, 890 nomor NIS berasal dari NISN dan 230 nomor NIS dibuat oleh alur impor. Tandai kedua asal proyeksi itu. |
| `agama`, `alamat`, `hp`, `jk`, `tglahir`, `tplahir`, `ket` | Pertahankan ejaan, tipe dan status kosong. Simpan tampilan hasil perapian pada bidang terpisah. Alur lama memberi jenis kelamin bawaan dan mengurangi sebagian rincian dalam paket. |
| `ayah`, `ibu`, `payah`, `pibu` | Simpan ayah dan ibu secara terpisah dengan bidang pendampingnya. Ada 7.656 baris dengan nama ayah dan ibu terisi. Tinjau arti dan tipe bidang pendamping pada kamus privat. Alur lama mengambil ayah atau ibu sebagai `namaWali`. Jika ada bukti nama wali, simpan sebagai hubungan terpisah. |
| NIK, nomor KK, wali dan foto siswa | Kolom terpisah untuk bidang ini tidak terlihat pada larik siswa dalam snapshot yang diukur. Cari sumber sah tambahan dan hubungkan ke identitas dengan bukti. Pertahankan status tidak tersedia sampai ada bukti. Simpan isi foto di R2 privat dengan rujukan pada Firestore. |
| `active`, `status`, `enrollmentStatus`, `originSchool`, `destinationSchool`, `entryDate`, `exitDate`, `inactiveAt`, `inactiveReason`, `ksAt`, `ksBy`, `importedAt` | Simpan status asal dan riwayat penempatan, termasuk waktu dan pelaku. Hubungkan mutasi melalui bukti asal, tujuan dan tahun. |
| Induk `class_rosters`, sekolah dan kelas | Pertahankan ID roster, tahun dan kelas. Simpan pemilik, wali kelas, guru sumber, penugasan dan delegasi yang tersedia. Koordinasikan jadwal dan saldo dengan jalur C. Simpan isi bertingkat beserta versi sumber. |
| `auth_profiles`, `users_tanpa_kredensial`, `profile`, `principalProfile` | Pisahkan UID, profil historis dan otorisasi aktif. Simpan identitas, nomor pegawai, NUPTK, kontak dan alamat. Pertahankan jabatan, peran dan sekolah beserta kelas, mapel dan binaan per tahun. Simpan label dan waktu asli. Untuk arsip berkas, periksa tautan logo dan foto pribadi bersama jalur B. Simpan bidang bisnis baru sampai arti dan lingkupnya terbukti. Saring kredensial dan metadata pemulihan sandi dari muatan bisnis. |
| `institutions.classes`, `institutions.schoolProfile`, `institution_members`, `aktivasi_guru`, `transfer_requests` | Simpan direktori, profil sekolah dan ringkasan di Firestore privat. Simpan keputusan, periode, penugasan lama dan riwayat perpindahan sebagai rekaman terstruktur. Catat tiga pengguna tanpa keanggotaan, dua aktivasi tanpa pengguna dan dua pengajuan tanpa induk untuk tinjauan. |

Bangun kunci penempatan dari tuple `(sekolah asal, tahun ajaran, ID roster, ID siswa asal)` dan simpan versi secara terpisah. Gunakan NPSN terverifikasi untuk lingkup akses, serta pertahankan sekolah asal untuk penelusuran balik. Jika tuple berulang pada satu versi, tahan seluruh pasangan. Jika versi tujuan lebih baru, pertahankan versi itu dan rencanakan sumber lama sebagai riwayat. Uji ulang sampai tidak ada perubahan tersisa.

Hitung setiap asal sekali sebelum mencocokkan salinan. Pada audit awal ada 9.153 ID `students`, 889 ID asal `users` dan 890 dokumen `users`. Hitungan asal saja tidak menyelesaikan satu pun selisih nilai. Periksa dokumen tambahan secara privat. Jika dokumen tambahan sah, pertahankan. Cocokkan isi siswa di Firestore dan paket R2 per sekolah. Baca kembali setiap bidang, hubungan dan versi dari tujuan Firestore.

## Pengulangan dan batas bukti

1. Buka akar repo pada komputer asal. Letakkan sumber pembanding dan `institution-npsn-map.json` pada lokasi asal di samping repo.
2. Jalankan `node tests/PRE-02/a/ukur-lokal.mjs`. Program memakai daftar sekolah uji dari teks migrasi lama dan membaca sumber yang tercantum pada kode. Program membaca terpisah `aktivasi_guru.json` di direktori RTDB per instansi. Keluaran hanya berisi hitungan dan waktu berkas. Tanggal ubah berkas pembanding berkisar 20 Desember 2026 pukul 13.37 hingga 14.59 UTC. Waktu itu menggambarkan berkas lokal.
3. Jalankan `node --test tests/PRE-02/a/siswa-akun.test.mjs`. Hasil **3 lulus**. Simulasi mempertahankan nama satu huruf, nol di depan nomor dan dua penempatan. Ayah, ibu, wali kosong dan bidang tambahan tetap utuh. Simulasi menahan benturan ID, hubungan lintas sekolah dan nilai berbeda pada versi yang sama. Pengulangan dengan daftar yang sama menghasilkan nol penambahan.
4. Uji Hono memakai Firebase Auth dan Firestore tiruan. Permintaan tanpa sesi ditolak. Akses siswa akun tertunda, dinonaktifkan dan ditolak tetap tertahan. Pengawas dengan dua sekolah dapat membaca keduanya. Setelah peran berubah, token yang sama hanya dapat membaca sekolahnya. Upaya menaikkan peran sendiri ditolak.

**LOKAL tersisa** · Buktikan nama dan hubungan untuk 95 baris. Tinjau 16 profil tanpa pasangan tepercaya, satu pasangan beda instansi dan seluruh rujukan yang belum lengkap. Periksa sumber keluarga dan berkas yang belum terlihat. Simpan bukti per rekaman di lokasi privat yang diizinkan.

**CLOUD tersisa** · Uji Firebase Auth, Firestore dan R2 pada lingkungan yang diizinkan. Periksa status akun dan lingkup setiap peran serta nilai seluruh tujuan. Setelah izin khusus, uji perubahan, pemulihan terisolasi dan pembacaan balik sampai jumlah yang belum selesai nol. Uji tiruan belum membuktikan akses atau migrasi produksi.
