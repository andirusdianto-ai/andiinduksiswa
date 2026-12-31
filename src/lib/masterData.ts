import type { Jurusan, JurusanConfigItem, MasterData, MasterDataInput } from '../types/induk';
import { SCHOOL_NAME } from './constants';

const MASTER_CACHE_KEY = 'smk_master_data_v1';

export const DEFAULT_JURUSAN_CONFIG: Record<Jurusan, JurusanConfigItem> = {
  DKV: {
    nama: 'Desain Komunikasi Visual',
    kodeKompetensi: '111',
    kuotaPerTahun: 36,
    rencanaRombel: 1,
  },
  KPR: {
    nama: 'Keperawatan',
    kodeKompetensi: '069',
    kuotaPerTahun: 36,
    rencanaRombel: 1,
  },
  TSM: {
    nama: 'Teknik Sepeda Motor',
    kodeKompetensi: '017',
    kuotaPerTahun: 36,
    rencanaRombel: 1,
  },
};

export const DEFAULT_MASTER_DATA: MasterDataInput = {
  namaSekolah: SCHOOL_NAME,
  npsn: '',
  namaYayasan: '',
  alamatSekolah: '',
  kotaSekolah: '',
  namaKepalaSekolah: '',
  nipKepalaSekolah: '',
  maxSiswaPerRombel: 36,
  jurusanConfig: {
    DKV: { ...DEFAULT_JURUSAN_CONFIG.DKV },
    KPR: { ...DEFAULT_JURUSAN_CONFIG.KPR },
    TSM: { ...DEFAULT_JURUSAN_CONFIG.TSM },
  },
};

function sanitizeInt(val: unknown, fallback: number, min: number, max: number): number {
  const num = typeof val === 'number' ? val : parseInt(String(val ?? ''), 10);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function sanitizeDigits(val: unknown, fallback: string, maxLen: number): string {
  const d = String(val ?? '')
    .replace(/[^0-9]/g, '')
    .slice(0, maxLen);
  return d || fallback;
}

export function normalizeMasterData(raw?: Partial<MasterData | MasterDataInput> | null): MasterDataInput {
  const jurRaw = (raw?.jurusanConfig ?? {}) as Partial<Record<Jurusan, Partial<JurusanConfigItem>>>;
  const pickJur = (code: Jurusan): JurusanConfigItem => {
    const def = DEFAULT_JURUSAN_CONFIG[code];
    const item = jurRaw[code];
    const cleanName = String(item?.nama ?? '').trim().slice(0, 80);
    return {
      nama: cleanName.length >= 2 ? cleanName : def.nama,
      kodeKompetensi: sanitizeDigits(item?.kodeKompetensi, def.kodeKompetensi, 12),
      kuotaPerTahun: sanitizeInt(item?.kuotaPerTahun, def.kuotaPerTahun, 0, 9999),
      rencanaRombel: sanitizeInt(item?.rencanaRombel, def.rencanaRombel, 0, 20),
    };
  };

  const namaSekolahClean = String(raw?.namaSekolah ?? '').trim().slice(0, 120);
  return {
    namaSekolah: namaSekolahClean.length >= 2 ? namaSekolahClean : DEFAULT_MASTER_DATA.namaSekolah,
    npsn: String(raw?.npsn ?? '').trim().slice(0, 20),
    namaYayasan: String(raw?.namaYayasan ?? '').trim().slice(0, 160),
    alamatSekolah: String(raw?.alamatSekolah ?? '').trim().slice(0, 250),
    kotaSekolah: String(raw?.kotaSekolah ?? '').trim().slice(0, 80),
    namaKepalaSekolah: String(raw?.namaKepalaSekolah ?? '').trim().slice(0, 120),
    nipKepalaSekolah: String(raw?.nipKepalaSekolah ?? '').trim().slice(0, 60),
    maxSiswaPerRombel: sanitizeInt(raw?.maxSiswaPerRombel, 36, 1, 60),
    jurusanConfig: {
      DKV: pickJur('DKV'),
      KPR: pickJur('KPR'),
      TSM: pickJur('TSM'),
    },
  };
}

export function loadCachedMasterData(): MasterDataInput {
  try {
    const raw = window.localStorage.getItem(MASTER_CACHE_KEY);
    if (!raw) return normalizeMasterData(null);
    return normalizeMasterData(JSON.parse(raw) as Partial<MasterDataInput>);
  } catch {
    return normalizeMasterData(null);
  }
}

export function cacheMasterData(data: MasterDataInput): void {
  try {
    window.localStorage.setItem(MASTER_CACHE_KEY, JSON.stringify(normalizeMasterData(data)));
  } catch {
    // Ignore storage errors
  }
}

export function getMasterDisplayJurusanName(master: MasterDataInput, code: Jurusan): string {
  return master.jurusanConfig[code]?.nama || DEFAULT_JURUSAN_CONFIG[code].nama;
}

export function getMasterTotalKuota(master: MasterDataInput): number {
  return (
    (master.jurusanConfig.DKV?.kuotaPerTahun ?? 0) +
    (master.jurusanConfig.KPR?.kuotaPerTahun ?? 0) +
    (master.jurusanConfig.TSM?.kuotaPerTahun ?? 0)
  );
}
