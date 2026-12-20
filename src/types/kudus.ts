export interface KudusDesa {
  kode: string
  desa: string
  kecamatan: string
  kode_pos: string
}

export interface KudusWilayahDataset {
  kabupaten: string
  provinsi: string
  kode_kabupaten: string
  kecamatan: string[]
  desa: KudusDesa[]
}

export interface KudusSchool {
  npsn: string
  nama: string
  bentuk: string
  status: 'Negeri' | 'Swasta'
  kabupaten?: string
  kecamatan: string
  desa: string
  kode_pos: string
  alamat: string
  sourceId?: string
}

export type KaldikJenis = 'holiday' | 'pts' | 'sas' | 'other'

export interface KaldikAgendaItem {
  awal: string
  akhir: string
  judul: string
  jenis: KaldikJenis
}

export interface KaldikTahunAjaran {
  nama: string
  semester_1: { mulai: string; selesai: string; minggu_efektif: number }
  semester_2: { mulai: string; selesai: string; minggu_efektif: number }
  agenda: KaldikAgendaItem[]
}

export interface KalenderPendidikanDataset {
  versi: string
  jenis: Record<KaldikJenis, { label: string; simbol: string }>
  tahun_ajaran: KaldikTahunAjaran[]
}
