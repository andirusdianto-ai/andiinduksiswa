import type { Jurusan, PerkembanganCellOverride, Rombel, Student, Tingkat } from '../types/induk';
import { formatYearLabel, getJurusanMeta, ROMBEL_OPTIONS } from './constants';

/** Fixed major order requested for Perkembangan Data Siswa: DKV, KPR, TSM */
export const PERKEMBANGAN_JURUSAN_ORDER: Jurusan[] = ['DKV', 'KPR', 'TSM'];

const OVERRIDES_CACHE_KEY = 'induk_perkembangan_overrides_v1';

export function makePerkembanganOverrideKey(
  tingkat: Tingkat,
  jurusan: Jurusan,
  rombel: Rombel,
  tahunCode: string
): string {
  return `t${tingkat}_${jurusan}_${rombel}_${tahunCode}`;
}

export function loadCachedPerkembanganOverrides(): Record<string, PerkembanganCellOverride> {
  try {
    const raw = window.localStorage.getItem(OVERRIDES_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, PerkembanganCellOverride> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (!/^t[123]_(DKV|KPR|TSM)_(I|II|III)_\d{4}$/.test(k) || !v || typeof v !== 'object') {
        continue;
      }
      const item = v as Record<string, unknown>;
      const t = item.tingkat;
      const j = item.jurusan;
      const r = item.rombel;
      const y = item.tahunCode;
      const rc = item.rombelCount;
      const lc = item.lCount;
      const pc = item.pCount;
      if (
        (t === 1 || t === 2 || t === 3) &&
        (j === 'DKV' || j === 'KPR' || j === 'TSM') &&
        (r === 'I' || r === 'II' || r === 'III') &&
        typeof y === 'string' &&
        /^\d{4}$/.test(y) &&
        typeof rc === 'number' &&
        Number.isFinite(rc) &&
        typeof lc === 'number' &&
        Number.isFinite(lc) &&
        typeof pc === 'number' &&
        Number.isFinite(pc)
      ) {
        out[k] = {
          tingkat: t,
          jurusan: j,
          rombel: r,
          tahunCode: y,
          rombelCount: Math.max(0, Math.min(50, Math.round(rc))),
          lCount: Math.max(0, Math.min(5000, Math.round(lc))),
          pCount: Math.max(0, Math.min(5000, Math.round(pc))),
        };
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function cachePerkembanganOverrides(
  map: Record<string, PerkembanganCellOverride>
): void {
  try {
    window.localStorage.setItem(OVERRIDES_CACHE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

export interface RombelYearCell {
  tahunCode: string;
  rombelCount: number;
  lCount: number;
  pCount: number;
  total: number;
  isManual?: boolean;
  overrideKey?: string;
}

export interface PerkembanganRow {
  key: string;
  kind: 'rombel' | 'subtotal' | 'total';
  jurusan?: Jurusan;
  rombel?: Rombel;
  label: string;
  sublabel?: string;
  cells: RombelYearCell[];
}

export interface PerkembanganTingkatData {
  tingkat: Tingkat;
  title: string;
  subtitle: string;
  yearCodes: string[];
  yearLabels: string[];
  rows: PerkembanganRow[];
  totals: RombelYearCell[];
  hasManualOverrides: boolean;
}

export type Kelas1Mode = 'all_k1' | 'diterima_only';

function sumCells(list: RombelYearCell[][], yearCount: number, yearCodes: string[]): RombelYearCell[] {
  return Array.from({ length: yearCount }, (_, idx) => {
    let rombelCount = 0;
    let lCount = 0;
    let pCount = 0;
    let total = 0;
    let isManual = false;
    for (const rowCells of list) {
      const c = rowCells[idx];
      if (!c) continue;
      rombelCount += c.rombelCount;
      lCount += c.lCount;
      pCount += c.pCount;
      total += c.total;
      if (c.isManual) isManual = true;
    }
    return {
      tahunCode: yearCodes[idx],
      rombelCount,
      lCount,
      pCount,
      total,
      isManual,
    };
  });
}

function buildTingkatTable(params: {
  students: Student[];
  yearCodes: string[];
  tingkat: Tingkat;
  kelas1Mode: Kelas1Mode;
  jurusanFilter: Jurusan | 'ALL';
  overrides?: Record<string, PerkembanganCellOverride>;
}): PerkembanganTingkatData {
  const { students, yearCodes, tingkat, kelas1Mode, jurusanFilter, overrides } = params;
  const yearLabels = yearCodes.map((c) => formatYearLabel(c));
  const majors =
    jurusanFilter === 'ALL' ? PERKEMBANGAN_JURUSAN_ORDER : [jurusanFilter];

  const rows: PerkembanganRow[] = [];
  const majorSubtotals: RombelYearCell[][] = [];
  let hasManualOverrides = false;

  for (const jurusan of majors) {
    const meta = getJurusanMeta(jurusan);
    const activeRombels: Rombel[] = [];

    // Find all rombels with at least 1 student or manual override across the 3 years for this major & tingkat
    for (const rombel of ROMBEL_OPTIONS) {
      const hasStudent = students.some(
        (s) =>
          yearCodes.includes(s.tahunCode) &&
          s.tingkat === tingkat &&
          s.jurusan === jurusan &&
          s.rombel === rombel &&
          (tingkat !== 1 || kelas1Mode === 'all_k1' || s.keteranganAwal === 'DITERIMA SEKOLAH')
      );
      const hasOverride = Boolean(
        overrides &&
          yearCodes.some(
            (code) => overrides[makePerkembanganOverrideKey(tingkat, jurusan, rombel, code)] !== undefined
          )
      );
      if (hasStudent || hasOverride) activeRombels.push(rombel);
    }

    // Always render at least one placeholder rombel row per major so DKV, KPR, TSM are clearly listed
    const rombelsToRender: Rombel[] = activeRombels.length > 0 ? activeRombels : ['I'];
    const rombelCellSets: RombelYearCell[][] = [];

    for (const rombel of rombelsToRender) {
      const cells: RombelYearCell[] = yearCodes.map((code) => {
        const overrideKey = makePerkembanganOverrideKey(tingkat, jurusan, rombel, code);
        const ovr = overrides?.[overrideKey];
        if (ovr) {
          hasManualOverrides = true;
          return {
            tahunCode: code,
            rombelCount: ovr.rombelCount,
            lCount: ovr.lCount,
            pCount: ovr.pCount,
            total: ovr.lCount + ovr.pCount,
            isManual: true,
            overrideKey,
          };
        }

        const matched = students.filter(
          (s) =>
            s.tahunCode === code &&
            s.tingkat === tingkat &&
            s.jurusan === jurusan &&
            s.rombel === rombel &&
            (tingkat !== 1 || kelas1Mode === 'all_k1' || s.keteranganAwal === 'DITERIMA SEKOLAH')
        );
        const lCount = matched.filter((s) => s.jk === 'L').length;
        const pCount = matched.filter((s) => s.jk === 'P').length;
        const total = lCount + pCount;
        return {
          tahunCode: code,
          rombelCount: total > 0 ? 1 : 0,
          lCount,
          pCount,
          total,
          isManual: false,
          overrideKey,
        };
      });
      rombelCellSets.push(cells);

      const kelasRoman = tingkat === 1 ? 'X' : tingkat === 2 ? 'XI' : 'XII';
      rows.push({
        key: `t${tingkat}_${jurusan}_${rombel}`,
        kind: 'rombel',
        jurusan,
        rombel,
        label: `${jurusan}`,
        sublabel: activeRombels.length > 0 ? `Rombel ${rombel} (${jurusan}_${kelasRoman}_${rombel})` : 'Belum ada rombel',
        cells,
      });
    }

    const subtotalCells = sumCells(rombelCellSets, yearCodes.length, yearCodes);
    majorSubtotals.push(subtotalCells);

    if (rombelsToRender.length >= 2) {
      rows.push({
        key: `t${tingkat}_${jurusan}_sub`,
        kind: 'subtotal',
        jurusan,
        label: `Subtotal ${jurusan}`,
        sublabel: meta.name,
        cells: subtotalCells,
      });
    }
  }

  const totals = sumCells(majorSubtotals, yearCodes.length, yearCodes);
  const title =
    tingkat === 1
      ? 'Kelas 1 (X) — Penerimaan Siswa Baru'
      : tingkat === 2
        ? 'Kelas 2 (XI)'
        : 'Kelas 3 (XII)';
  const subtitle =
    tingkat === 1
      ? kelas1Mode === 'diterima_only'
        ? 'Menghitung siswa Kelas 1 berstatus awal DITERIMA SEKOLAH per jurusan (DKV, KPR, TSM) & rombel'
        : 'Seluruh siswa baru Kelas 1 (X) per jurusan (DKV, KPR, TSM), jumlah rombel, dan jenis kelamin (L/P)'
      : tingkat === 2
        ? 'Perkembangan siswa Kelas 2 (XI) per jurusan (DKV, KPR, TSM), jumlah rombel, dan jenis kelamin (L/P)'
        : 'Perkembangan siswa Kelas 3 (XII) per jurusan (DKV, KPR, TSM), jumlah rombel, dan jenis kelamin (L/P)';

  const totalLabel =
    tingkat === 1
      ? 'TOTAL KELAS 1 (SISWA BARU)'
      : tingkat === 2
        ? 'TOTAL KELAS 2'
        : 'TOTAL KELAS 3';

  rows.push({
    key: `t${tingkat}_total`,
    kind: 'total',
    label: totalLabel,
    sublabel: 'Total Rombel · L · P · Jumlah Keseluruhan',
    cells: totals,
  });

  return {
    tingkat,
    title,
    subtitle,
    yearCodes,
    yearLabels,
    rows,
    totals,
    hasManualOverrides,
  };
}

export function buildPerkembanganData(params: {
  students: Student[];
  yearCodes: string[];
  kelas1Mode: Kelas1Mode;
  jurusanFilter: Jurusan | 'ALL';
  overrides?: Record<string, PerkembanganCellOverride>;
}): {
  kelas1: PerkembanganTingkatData;
  kelas2: PerkembanganTingkatData;
  kelas3: PerkembanganTingkatData;
  grandTotals: RombelYearCell[];
} {
  const { students, yearCodes, kelas1Mode, jurusanFilter, overrides } = params;
  const kelas1 = buildTingkatTable({ students, yearCodes, tingkat: 1, kelas1Mode, jurusanFilter, overrides });
  const kelas2 = buildTingkatTable({ students, yearCodes, tingkat: 2, kelas1Mode, jurusanFilter, overrides });
  const kelas3 = buildTingkatTable({ students, yearCodes, tingkat: 3, kelas1Mode, jurusanFilter, overrides });
  const grandTotals = sumCells([kelas1.totals, kelas2.totals, kelas3.totals], yearCodes.length, yearCodes);

  return { kelas1, kelas2, kelas3, grandTotals };
}
