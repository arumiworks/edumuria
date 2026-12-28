# Laporan akhir sesi

Salin bagian berikut ke `PRE-xx.md` atau `Sxx.md` dalam folder ini. Isi hanya pekerjaan nyata. Batasi ringkasan pada 500 kata di luar tabel uji. Untuk sesi lanjutan, tambahkan catatan bertanggal tanpa menghapus bukti sebelumnya.

```markdown
# Sxx · Nama pekerjaan

Tanggal, revisi awal, revisi akhir atau cabang tugas, status.
Ringkasan hasil dan sisa pekerjaan.
Kontrak data, perubahan izin, keputusan sekolah dan asumsi.
Subagen A, B, C beserta hak edit aktual dan hasil integrasi.

| ID | Perilaku yang diuji | Perintah atau tautan hasil CI | Hasil | Sisa risiko |
|---|---|---|---|---|
| ... | ... | ... | Lulus / Gagal / Tertunda | ... |

Lingkungan rekaan dan perangkat yang benar-benar diuji.
Pengukuran sebelum dan sesudah jika relevan.
Konteks integrator, A, B, C dan jumlah tim. Nyatakan estimasi bila perlu.
Cara membatalkan perubahan sendiri tanpa mengubah pekerjaan pengguna.
Syarat rilis yang belum terpenuhi. Catat apakah ada perubahan jarak jauh.
Untuk PRE, catat per temuan lokasi LOKAL atau CLOUD, jumlah sumber, kecocokan, selisih, keputusan, pemilik dan metode uji ulang. Catat ketergantungan lokal yang tersisa dan alasan lulus atau terblokir. Pisahkan batas uji dari kewenangan mengubah layanan. Tidak ada PR selama PRE.
ID yang dilanjutkan dan perintah singkat untuk percakapan baru.
```

Gunakan ID rekaan. Jangan sertakan log mentah, token, isi akun, wajah, identitas siswa atau tangkapan layar produksi. Kembali ke [status sesi](../status.md).

## Bukti wajib PRE-02

Ikuti [kontrak migrasi](../migrasi-data.md). Catat hasil nyata per sumber dan kelompok. Pisahkan simulasi, penulisan berizin, pembacaan ulang dan uji pemulihan. Selama perencanaan, jangan membuat laporan kelulusan.

| Kelompok dan satuan | Jumlah asal | Cocok utuh | Ditambahkan | Dilengkapi | Riwayat | Duplikat tertaut | Belum selesai | Tujuan unik |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Gunakan satu baris per satuan | | | | | | | | |

Sertakan cakupan bidang, rekaman, hubungan, versi, objek, kecocokan isi dan hasil pengulangan. Catat sumber yang tidak terbaca secara terpisah. Sumber tak terbaca tidak boleh dihitung sebagai kosong. Simpan angka agregat yang aman saja. Catat keputusan lanjut atau blokir PRE-03 beserta alasannya.
