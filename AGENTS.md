# EduMuria

Baca [status](docs/rencana-agen/status.md), [temuan audit](docs/rencana-agen/temuan.md), [prosedur](docs/rencana-agen/prosedur.md) dan [keputusan cloud](docs/rencana-agen/cloud.md). Urutannya PRE-01 → PRE-02 → PRE-03 → [S00](docs/rencana-agen/bukti/S00.md) → S01–S38. Jalankan `npm run plan -- PRE-01` dengan ID yang siap.

Mulai dari `main` terbaru. PR [4](https://github.com/arumiworks/edumuria/pull/4) masuk `main` pada revisi `7049645`. Jangan memakai cabang `codex/edumuria-cloud-ready`. Jangan menjalankan alur Pages lama. PRE-03 masih Lanjut. S00 masih Terblokir. Jangan mulai S01–S38.

Kerjakan satu sesi per percakapan. Gunakan tiga subagen paralel dengan hak edit terpisah dan satu integrator. Gunakan [simple-indonesia](.agents/skills/simple-indonesia/SKILL.md). Batasi konteks gabungan di bawah 400.000 token. Simpan hasil dan pekerjaan tersisa di repo.

Hanya pekerjaan LOKAL pada PRE-01 dan PRE-02 yang memerlukan sumber pembanding asal. Gunakan hasil agregat tanpa identitas. Sejak PRE-03, gunakan salinan GitHub bersih dan layanan yang diizinkan. Jangan melihat ulang visibilitas GitHub, menyalin data siswa ke repo, menampilkan nilai secret atau menjalankan skrip migrasi lama. Kartu tugas tidak memberi izin mengubah data produksi.
