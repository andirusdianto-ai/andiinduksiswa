import type {
  ActivityCategory,
  ActivityPriority,
  Jurusan,
  KeteranganStatus,
  Rombel,
  Tingkat,
} from '../types/induk';

export const ADMIN_EMAIL = 'andi.rusdianto12@guru.smk.belajar.id';

export const JURUSAN_OPTIONS: {
  code: Jurusan;
  name: string;
  shortDesc: string;
  defaultKompetensi: string;
  badgeTextClass: string;
  accentBg: string;
  chartColor: string;
}[] = [
  {
    code: 'DKV',
    name: 'Desain Komunikasi Visual',
    shortDesc: 'Desain grafis, foto & multimedia',
    defaultKompetensi: '111',
    badgeTextClass: 'text-violet-800',
    accentBg: 'bg-violet-50',
    chartColor: '#6D28D9',
  },
  {
    code: 'KPR',
    name: 'Keperawatan',
    shortDesc: 'Asisten layanan kesehatan',
    defaultKompetensi: '069',
    badgeTextClass: 'text-teal-800',
    accentBg: 'bg-teal-50',
    chartColor: '#0F766E',
  },
  {
    code: 'TSM',
    name: 'Teknik Sepeda Motor',
    shortDesc: 'Otomotif & perawatan mesin',
    defaultKompetensi: '017',
    badgeTextClass: 'text-blue-800',
    accentBg: 'bg-blue-50',
    chartColor: '#1E40AF',
  },
];

export const TINGKAT_OPTIONS: {
  value: Tingkat;
  roman: 'X' | 'XI' | 'XII';
  label: string;
  shortLabel: string;
}[] = [
  { value: 1, roman: 'X', label: 'Kelas 1 (X)', shortLabel: 'Kelas 1 · X' },
  { value: 2, roman: 'XI', label: 'Kelas 2 (XI)', shortLabel: 'Kelas 2 · XI' },
  { value: 3, roman: 'XII', label: 'Kelas 3 (XII)', shortLabel: 'Kelas 3 · XII' },
];

export const ROMBEL_OPTIONS: Rombel[] = ['I', 'II', 'III'];

export const STATUS_OPTIONS: {
  value: KeteranganStatus;
  label: string;
  shortLabel: string;
  description: string;
  cellClass: string;
  softClass: string;
  chartColor: string;
  importantOnSet: boolean;
}[] = [
  {
    value: 'SMK',
    label: 'SMK',
    shortLabel: 'SMK',
    description: 'Siswa aktif reguler SMK',
    cellClass: 'bg-[#00A651] text-white font-semibold',
    softClass: 'text-[#047857] bg-emerald-50 border-emerald-200',
    chartColor: '#00A651',
    importantOnSet: true,
  },
  {
    value: 'SANTRI',
    label: 'SANTRI',
    shortLabel: 'SANTRI',
    description: 'Siswa mukim / santri pondok pesantren',
    cellClass: 'bg-[#0F766E] text-white font-semibold',
    softClass: 'text-teal-800 bg-teal-50 border-teal-200',
    chartColor: '#0F766E',
    importantOnSet: true,
  },
  {
    value: 'PINDAH SEKOLAH',
    label: 'PINDAH SEKOLAH',
    shortLabel: 'PINDAH',
    description: 'Mutasi keluar / pindah ke sekolah lain',
    cellClass: 'bg-[#D97706] text-white font-semibold',
    softClass: 'text-amber-800 bg-amber-50 border-amber-200',
    chartColor: '#D97706',
    importantOnSet: true,
  },
  {
    value: 'DITERIMA SEKOLAH',
    label: 'DITERIMA SEKOLAH',
    shortLabel: 'DITERIMA',
    description: 'Mutasi masuk / diterima di sekolah',
    cellClass: 'bg-[#2563EB] text-white font-semibold',
    softClass: 'text-blue-800 bg-blue-50 border-blue-200',
    chartColor: '#2563EB',
    importantOnSet: true,
  },
  {
    value: '0',
    label: '0 (Belum)',
    shortLabel: '0',
    description: 'Status belum ditetapkan',
    cellClass: 'bg-[#C4C7CE] text-slate-800 font-semibold',
    softClass: 'text-slate-600 bg-slate-100 border-slate-200',
    chartColor: '#94A3B8',
    importantOnSet: false,
  },
];

export const ACTIVITY_CATEGORIES: ActivityCategory[] = [
  'Presensi',
  'Perizinan',
  'Santri & Asrama',
  'Akademik & PKL',
  'Perubahan Status',
  'Mutasi & Penerimaan',
  'Kedisiplinan',
];

export const PRIORITY_META: Record<
  ActivityPriority,
  { label: string; textClass: string; rowBorder: string }
> = {
  biasa: {
    label: 'Biasa',
    textClass: 'text-slate-600',
    rowBorder: '',
  },
  penting: {
    label: 'Penting',
    textClass: 'text-amber-700 font-semibold',
    rowBorder: 'bg-amber-50/40',
  },
  darurat: {
    label: 'Darurat',
    textClass: 'text-red-700 font-semibold',
    rowBorder: 'bg-red-50/40',
  },
};

export function getStatusMeta(status: KeteranganStatus) {
  return STATUS_OPTIONS.find((s) => s.value === status) ?? STATUS_OPTIONS[4];
}

export function getJurusanMeta(jurusan: Jurusan) {
  return JURUSAN_OPTIONS.find((j) => j.code === jurusan) ?? JURUSAN_OPTIONS[0];
}

export function getRomanByTingkat(tingkat: Tingkat): 'X' | 'XI' | 'XII' {
  if (tingkat === 1) return 'X';
  if (tingkat === 2) return 'XI';
  return 'XII';
}

export function formatKelasCode(jurusan: Jurusan, tingkat: Tingkat, rombel: Rombel): string {
  return `${jurusan}_${getRomanByTingkat(tingkat)}_${rombel}`;
}

export function makeTingkatJurusanKey(tingkat: Tingkat, jurusan: Jurusan): string {
  return `${tingkat}_${jurusan}`;
}

export function formatKelasTingkatJurusanLabel(tingkat: Tingkat, jurusan: Jurusan): string {
  return `Kelas ${tingkat} ${jurusan}`;
}

export const KELAS_JURUSAN_GROUPS: {
  key: string;
  tingkat: Tingkat;
  jurusan: Jurusan;
  label: string;
}[] = ([1, 2, 3] as Tingkat[]).flatMap((tingkat) =>
  (['DKV', 'KPR', 'TSM'] as Jurusan[]).map((jurusan) => ({
    key: makeTingkatJurusanKey(tingkat, jurusan),
    tingkat,
    jurusan,
    label: formatKelasTingkatJurusanLabel(tingkat, jurusan),
  }))
);

export function formatNisin(
  noUrutSiswa: string,
  kodeJurusan: string,
  kompetensiDasar: string
): string {
  const cleanUrut = noUrutSiswa.trim() || '0';
  const cleanKode = kodeJurusan.trim() || '0';
  const cleanKD = kompetensiDasar.trim() || '0';
  return `${cleanUrut}/${cleanKode}.${cleanKD}`;
}

export const SCHOOL_NAME = 'SMK Sabilillah';

export function formatYearLabel(code: string): string {
  const num = parseInt(code, 10);
  if (Number.isNaN(num)) return code;
  return `${num - 1}/${num}`;
}

export function formatIndukHeading(code: string): string {
  if (code === '2026') {
    return `Induk Siswa ${SCHOOL_NAME}`;
  }
  return `Induk Siswa ${SCHOOL_NAME} · ${formatYearLabel(code)}`;
}

/**
 * Normalizes recorder names on history views & exports so entries recorded
 * under "Andi Rusdianto" (or blank) are labeled as the school name ("SMK Sabilillah").
 */
export function formatRecorderName(
  raw: string | undefined | null,
  schoolName = SCHOOL_NAME
): string {
  const cleaned = (raw ?? '').trim();
  if (!cleaned) return schoolName;
  if (/andi[\s._-]*rusdianto/i.test(cleaned)) return schoolName;
  return cleaned;
}

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function formatDateTimeID(value: unknown): string {
  if (!value) return 'Baru saja';
  let date: Date | null = null;
  if (value instanceof Date) {
    date = value;
  } else if (
    typeof value === 'object' &&
    value !== null &&
    'toDate' in value &&
    typeof (value as { toDate: () => Date }).toDate === 'function'
  ) {
    date = (value as { toDate: () => Date }).toDate();
  }
  if (!date || Number.isNaN(date.getTime())) return 'Baru saja';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatShortDateID(value: unknown): string {
  if (!value) return '-';
  let date: Date | null = null;
  if (value instanceof Date) {
    date = value;
  } else if (
    typeof value === 'object' &&
    value !== null &&
    'toDate' in value &&
    typeof (value as { toDate: () => Date }).toDate === 'function'
  ) {
    date = (value as { toDate: () => Date }).toDate();
  }
  if (!date || Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}
