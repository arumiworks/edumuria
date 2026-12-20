import { Command } from 'cmdk'
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect } from 'react'
import type { MuriaModule } from '../types/muria'
import { Icon, type IconName } from './ui/Icon'

interface CommandPaletteProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  isSuperAdmin: boolean
  theme: 'light' | 'dark'
  onSelectModule: (mod: MuriaModule) => void
  onAddStudent: () => void
  onToggleTheme: () => void
  onExportStudentsExcel: () => void
  onExportStudentsPdf: () => void
  onExportGradesExcel: () => void
}

const MODULE_COMMANDS: Array<{
  id: MuriaModule
  label: string
  keywords: string
  icon: IconName
  adminOnly?: boolean
}> = [
  { id: 'beranda', label: 'Beranda & Analitik', keywords: 'beranda ringkasan grafik', icon: 'home' },
  {
    id: 'administrasi',
    label: 'Administrasi Kelas (17 Buku)',
    keywords: 'siswa jadwal absensi jurnal refleksi piket keuangan anekdot bk prestasi mutasi kenaikan humas notulen inventaris',
    icon: 'folder',
  },
  {
    id: 'arsip-sekolah',
    label: 'Arsip, Pengesahan & Supervisi Sekolah',
    keywords: 'arsip pengesahan digital supervisi akademik kepsek rkt ksp kokurikuler aktivitas guru mutasi pesan admin',
    icon: 'archive',
  },
  {
    id: 'absensi-kios',
    label: 'Absensi Kios (Scan QR & Wajah Asli)',
    keywords: 'absensi kios qr kamera wajah biometrik hadir pintu kelas',
    icon: 'face',
  },
  {
    id: 'kartu-siswa',
    label: 'Generator Kartu Siswa QR (CR80)',
    keywords: 'kartu pelajar siswa qr ktp cr80 pdf cetak',
    icon: 'idCard',
  },
  {
    id: 'scanner-ljk',
    label: 'Scanner Lembar Jawab (LJK)',
    keywords: 'scanner ljk omr koreksi ujian lembar jawab pabrikan',
    icon: 'ljk',
  },
  {
    id: 'kurikulum',
    label: 'Kurikulum CP / TP / ATP & Prota Promes',
    keywords: 'kurikulum cp tp atp prota promes jp merdeka',
    icon: 'layers',
  },
  {
    id: 'kalender',
    label: 'Kalender Pendidikan',
    keywords: 'kaldik kalender libur skb agenda',
    icon: 'calendar',
  },
  { id: 'rpm', label: 'Generator Modul Ajar (RPM)', keywords: 'rpm modul ajar ai gemini', icon: 'sparkles' },
  { id: 'bank-soal', label: 'Bank Soal & Kunci Jawaban', keywords: 'soal ujian pg uraian', icon: 'book' },
  {
    id: 'penilaian',
    label: 'Penilaian Formatif, Sumatif & e-Rapor',
    keywords: 'nilai formatif sumatif kktp remedial pengayaan rapor sandi',
    icon: 'clipboard',
  },
  {
    id: 'pemberitahuan',
    label: 'Pemberitahuan & Quote Harian',
    keywords: 'pengumuman pesan quote notifikasi',
    icon: 'bell',
  },
  {
    id: 'peta-fitur',
    label: 'Peta & Pelacak Fitur EduMuria',
    keywords: 'fitur peta tracker status modul versi',
    icon: 'checklist',
  },
  {
    id: 'superadmin',
    label: 'Pengelolaan Super Admin',
    keywords: 'persetujuan pendaftaran pengguna sekolah kudus notif dummy changelog',
    icon: 'shield',
    adminOnly: true,
  },
  {
    id: 'pengaturan',
    label: 'Pengaturan Profil, AI & Notifikasi',
    keywords: 'profil nip npsn tema ai gemini notifikasi',
    icon: 'settings',
  },
  { id: 'panduan', label: 'Panduan Pengguna', keywords: 'tutorial bantuan panduan', icon: 'file' },
]

export function CommandPalette({
  open,
  onOpenChange,
  isSuperAdmin,
  theme,
  onSelectModule,
  onAddStudent,
  onToggleTheme,
  onExportStudentsExcel,
  onExportStudentsPdf,
  onExportGradesExcel,
}: CommandPaletteProps) {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        onOpenChange(!open)
      } else if (event.key === 'Escape' && open) {
        onOpenChange(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onOpenChange])

  function runAndClose(action: () => void) {
    action()
    onOpenChange(false)
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="no-print fixed inset-0 z-50 flex items-start justify-center bg-black/55 px-4 pt-[12vh] backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) onOpenChange(false)
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-[var(--color-line-strong)] bg-[var(--color-surface)] shadow-2xl"
          >
            <Command label="Pencarian Cepat EduMuria">
              <div className="flex items-center gap-2.5 border-b border-[var(--color-line)] px-4 py-3">
                <Icon name="search" size={16} className="text-[var(--color-ink-subtle)]" />
                <Command.Input
                  autoFocus
                  placeholder="Cari menu, 17 buku kelas, ekspor Excel/PDF, atau aksi cepat..."
                  className="w-full bg-transparent text-sm text-[var(--color-ink)] outline-none placeholder:text-[var(--color-ink-subtle)]"
                />
                <kbd className="font-mono-num hidden rounded border border-[var(--color-line)] bg-[var(--color-canvas)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--color-ink-subtle)] sm:inline-block">
                  ESC
                </kbd>
              </div>

              <Command.List className="max-h-[60vh] overflow-y-auto p-2">
                <Command.Empty className="py-8 text-center text-xs text-[var(--color-ink-subtle)]">
                  Tidak ditemukan perintah yang cocok.
                </Command.Empty>

                <Command.Group heading="Navigasi Modul">
                  {MODULE_COMMANDS.filter((m) => !m.adminOnly || isSuperAdmin).map((item) => (
                    <Command.Item
                      key={item.id}
                      value={`${item.label} ${item.keywords}`}
                      onSelect={() => runAndClose(() => onSelectModule(item.id))}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon name={item.icon} size={15} />
                        <span>{item.label}</span>
                      </span>
                      <Icon name="arrowRight" size={13} className="opacity-50" />
                    </Command.Item>
                  ))}
                </Command.Group>

                <Command.Group heading="Aksi Cepat & Ekspor Dokumen">
                  <Command.Item
                    value="tambah siswa baru peserta didik"
                    onSelect={() => runAndClose(onAddStudent)}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon name="plus" size={15} />
                      <span>Tambah Siswa Baru</span>
                    </span>
                    <span className="text-[11px] text-[var(--color-ink-subtle)]">Data Siswa</span>
                  </Command.Item>
                  <Command.Item
                    value="ekspor excel xlsx data siswa"
                    onSelect={() => runAndClose(onExportStudentsExcel)}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon name="download" size={15} />
                      <span>Unduh Data Siswa (.xlsx Excel)</span>
                    </span>
                    <span className="font-mono-num text-[10px] text-[var(--color-ink-subtle)]">XLSX</span>
                  </Command.Item>
                  <Command.Item
                    value="ekspor pdf cetak data siswa resmi"
                    onSelect={() => runAndClose(onExportStudentsPdf)}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon name="printer" size={15} />
                      <span>Unduh Daftar Induk Siswa (.pdf)</span>
                    </span>
                    <span className="font-mono-num text-[10px] text-[var(--color-ink-subtle)]">PDF</span>
                  </Command.Item>
                  <Command.Item
                    value="ekspor excel nilai leger rapor sumatif formatif"
                    onSelect={() => runAndClose(onExportGradesExcel)}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon name="clipboard" size={15} />
                      <span>Unduh Rekap Penilaian (.xlsx Excel)</span>
                    </span>
                    <span className="font-mono-num text-[10px] text-[var(--color-ink-subtle)]">XLSX</span>
                  </Command.Item>
                  <Command.Item
                    value="ganti tema gelap terang dark light mode"
                    onSelect={() => runAndClose(onToggleTheme)}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={15} />
                      <span>
                        Beralih ke Mode {theme === 'dark' ? 'Terang' : 'Gelap'}
                      </span>
                    </span>
                    <span className="text-[11px] text-[var(--color-ink-subtle)]">Tampilan</span>
                  </Command.Item>
                </Command.Group>
              </Command.List>
            </Command>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
