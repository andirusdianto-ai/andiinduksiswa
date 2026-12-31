import * as XLSX from 'xlsx';
import type { Jurusan } from '../types/induk';
import { formatYearLabel, SCHOOL_NAME } from './constants';
import { PERKEMBANGAN_JURUSAN_ORDER } from './perkembanganSiswa';

export interface RekapPerTahunExportRow {
  tahunCode: string;
  tahunLabel: string;
  sourceLabel: string;
  pendaftar: number;
  pendaftarSource: 'Manual' | 'Otomatis';
  k1: number;
  rasioTerima: string;
  k2: number;
  k3: number;
  total: number;
  totalRombel: number;
  rataPerRombel: string;
  lCount: number;
  pCount: number;
  dkv: number;
  kpr: number;
  tsm: number;
  smk: number;
  santri: number;
  pindah: number;
  diterima: number;
  belum: number;
  yoyLabel: string;
}

export interface PerJurusanExportRow {
  jurusan: string;
  kodeJurusan?: string;
  name: string;
  totalPendaftar: number;
  cells: {
    tahunCode: string;
    pendaftar: number;
    jumSiswa: number;
    jumRombel: number;
  }[];
}

export interface TingkatExportRow {
  tingkatLabel: string;
  kodeJurusan?: string;
  label: string;
  sublabel?: string;
  pendaftarDisplay: string;
  cells: {
    tahunCode: string;
    total: number;
    rombelCount: number;
    lCount: number;
    pCount: number;
  }[];
}

export interface PendaftarImportResult {
  entries: Record<string, number>;
  parsedCount: number;
  warnings: string[];
}

function normalizeHeader(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

function parseTahunCode(raw: unknown): string | null {
  const s = String(raw ?? '').trim();
  if (/^\d{4}$/.test(s)) return s;
  const slashMatch = s.match(/(\d{4})\s*[/\-]\s*(\d{4})/);
  if (slashMatch) return slashMatch[2];
  const fourDigit = s.match(/(\d{4})/);
  if (fourDigit) return fourDigit[1];
  return null;
}

function parseJurusan(raw: unknown): Jurusan | null {
  const s = String(raw ?? '')
    .trim()
    .toUpperCase();
  if (s === 'DKV' || s.startsWith('DKV') || s.includes('DESAIN KOMUNIKASI')) return 'DKV';
  if (s === 'KPR' || s.startsWith('KPR') || s.includes('KEPERAWATAN') || s.includes('LAYANAN KESEHATAN')) return 'KPR';
  if (s === 'TSM' || s.startsWith('TSM') || s.includes('SEPEDA MOTOR') || s.includes('OTOMOTIF')) return 'TSM';
  return null;
}

function parseNonNegativeInt(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const rounded = Math.round(raw);
    return rounded >= 0 ? Math.min(99999, rounded) : null;
  }
  const str = String(raw ?? '').trim();
  if (!str) return null;
  const digits = str.replace(/[^0-9]/g, '');
  if (!digits) return null;
  const parsed = parseInt(digits, 10);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return Math.min(99999, parsed);
}

/**
 * Download an Excel template prefilled with the 3 target years x 3 majors
 * so the user can fill/edit Jumlah Pendaftar in Excel and re-import directly.
 */
export function downloadTemplatePendaftar3Tahun(
  yearCodes: string[],
  existingMap: Record<string, number>,
  autoFallbackMap: Record<string, number>
): void {
  const rows: Record<string, string | number>[] = [];
  for (const code of yearCodes) {
    const label = formatYearLabel(code);
    for (const jur of PERKEMBANGAN_JURUSAN_ORDER) {
      const key = `${code}_${jur}`;
      const val = existingMap[key] ?? autoFallbackMap[key] ?? 0;
      rows.push({
        'Tahun Kode': code,
        'Tahun Pelajaran': label,
        Jurusan: jur,
        'Jumlah Pendaftar': val,
        Keterangan: 'Edit kolom Jumlah Pendaftar lalu simpan dan impor kembali',
      });
    }
  }

  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 13 },
    { wch: 17 },
    { wch: 10 },
    { wch: 19 },
    { wch: 52 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Input_Pendaftar');
  XLSX.writeFile(wb, `Template_Pendaftar_3_Tahun_${yearCodes[yearCodes.length - 1] ?? '2027'}.xlsx`);
}

/**
 * Export full multi-sheet Dashboard 3 Tahun workbook (.xlsx):
 * Rekap_Per_Tahun, Per_Jurusan, Input_Pendaftar (import-ready), and Kelas_1_2_3.
 */
export function exportDashboard3TahunExcel(params: {
  yearCodes: string[];
  yearLabels: string[];
  rekapRows: RekapPerTahunExportRow[];
  perJurusanRows: PerJurusanExportRow[];
  perJurusanTotals: { tahunCode: string; pendaftar: number; jumSiswa: number; jumRombel: number }[];
  grandPendaftar: number;
  pendaftarMap: Record<string, number>;
  autoFallbackMap: Record<string, number>;
  tingkatRows: TingkatExportRow[];
}): void {
  const {
    yearCodes,
    yearLabels,
    rekapRows,
    perJurusanRows,
    perJurusanTotals,
    grandPendaftar,
    pendaftarMap,
    autoFallbackMap,
    tingkatRows,
  } = params;

  const wb = XLSX.utils.book_new();

  // Sheet 1: Rekap Per Tahun
  const s1Rows = rekapRows.map((r) => ({
    'Tahun Pelajaran': r.tahunLabel,
    'Sumber Data': r.sourceLabel,
    'Jml. Pendaftar': r.pendaftar,
    'Status Pendaftar': r.pendaftarSource,
    'Kelas 1 (X)': r.k1,
    'Rasio Terima': r.rasioTerima,
    'Kelas 2 (XI)': r.k2,
    'Kelas 3 (XII)': r.k3,
    'Jum. Siswa': r.total,
    'Jml. Rombel': r.totalRombel,
    'Rata-rata / Rombel': r.rataPerRombel,
    'Laki-laki (L)': r.lCount,
    'Perempuan (P)': r.pCount,
    DKV: r.dkv,
    KPR: r.kpr,
    TSM: r.tsm,
    SMK: r.smk,
    SANTRI: r.santri,
    'PINDAH SEKOLAH': r.pindah,
    'DITERIMA SEKOLAH': r.diterima,
    'Belum (0)': r.belum,
    'Pertumbuhan YoY': r.yoyLabel,
  }));
  const ws1 = XLSX.utils.json_to_sheet(s1Rows);
  ws1['!cols'] = [
    { wch: 16 }, { wch: 18 }, { wch: 14 }, { wch: 15 }, { wch: 12 }, { wch: 13 },
    { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 17 }, { wch: 13 },
    { wch: 13 }, { wch: 8 }, { wch: 8 }, { wch: 8 }, { wch: 8 }, { wch: 9 },
    { wch: 15 }, { wch: 16 }, { wch: 10 }, { wch: 22 },
  ];
  XLSX.utils.book_append_sheet(wb, ws1, 'Rekap_Per_Tahun');

  // Sheet 2: Per Jurusan
  const s2Rows: Record<string, string | number>[] = perJurusanRows.map((r) => {
    const obj: Record<string, string | number> = {
      'Kode Jurusan': r.kodeJurusan ?? '-',
      Jurusan: r.jurusan,
      'Nama Jurusan': r.name,
      'Jumlah Pendaftar (3 Thn)': r.totalPendaftar,
    };
    r.cells.forEach((c, idx) => {
      const lbl = yearLabels[idx] ?? c.tahunCode;
      obj[`${lbl} - Pendaftar`] = c.pendaftar;
      obj[`${lbl} - Jum. Siswa`] = c.jumSiswa;
      obj[`${lbl} - Jml. Rombel`] = c.jumRombel;
    });
    return obj;
  });
  const totalObj: Record<string, string | number> = {
    'Kode Jurusan': '-',
    Jurusan: 'TOTAL KESELURUHAN',
    'Nama Jurusan': SCHOOL_NAME,
    'Jumlah Pendaftar (3 Thn)': grandPendaftar,
  };
  perJurusanTotals.forEach((c, idx) => {
    const lbl = yearLabels[idx] ?? c.tahunCode;
    totalObj[`${lbl} - Pendaftar`] = c.pendaftar;
    totalObj[`${lbl} - Jum. Siswa`] = c.jumSiswa;
    totalObj[`${lbl} - Jml. Rombel`] = c.jumRombel;
  });
  s2Rows.push(totalObj);
  const ws2 = XLSX.utils.json_to_sheet(s2Rows);
  XLSX.utils.book_append_sheet(wb, ws2, 'Per_Jurusan');

  // Sheet 3: Input Pendaftar (exact round-trip importable sheet)
  const s3Rows: Record<string, string | number>[] = [];
  for (const code of yearCodes) {
    const label = formatYearLabel(code);
    for (const jur of PERKEMBANGAN_JURUSAN_ORDER) {
      const key = `${code}_${jur}`;
      const val = pendaftarMap[key] ?? autoFallbackMap[key] ?? 0;
      s3Rows.push({
        'Tahun Kode': code,
        'Tahun Pelajaran': label,
        Jurusan: jur,
        'Jumlah Pendaftar': val,
      });
    }
  }
  const ws3 = XLSX.utils.json_to_sheet(s3Rows);
  ws3['!cols'] = [{ wch: 13 }, { wch: 17 }, { wch: 10 }, { wch: 19 }];
  XLSX.utils.book_append_sheet(wb, ws3, 'Input_Pendaftar');

  // Sheet 4: Kelas 1, 2, 3 detail
  const s4Rows = tingkatRows.map((r) => {
    const obj: Record<string, string | number> = {
      Tingkat: r.tingkatLabel,
      'Kode Jurusan': r.kodeJurusan ?? '-',
      Jurusan: r.label,
      'Rombel / Keterangan': r.sublabel ?? '-',
      'Jumlah Pendaftar': r.pendaftarDisplay,
    };
    r.cells.forEach((c, idx) => {
      const lbl = yearLabels[idx] ?? c.tahunCode;
      obj[`${lbl} - Jum. Siswa`] = c.total;
      obj[`${lbl} - Jml. Rombel`] = c.rombelCount;
      obj[`${lbl} - L`] = c.lCount;
      obj[`${lbl} - P`] = c.pCount;
    });
    return obj;
  });
  const ws4 = XLSX.utils.json_to_sheet(s4Rows);
  XLSX.utils.book_append_sheet(wb, ws4, 'Kelas_1_2_3');

  const endCode = yearCodes[yearCodes.length - 1] ?? '2027';
  XLSX.writeFile(wb, `Dashboard_3_Tahun_SMK_Sabilillah_${endCode}.xlsx`);
}

/**
 * Parse an uploaded .xlsx / .xls / .csv file containing per-year per-jurusan Jumlah Pendaftar.
 * Prefers the 'Input_Pendaftar' sheet if present, otherwise uses the first sheet.
 */
export async function parsePendaftarImportFile(file: File): Promise<PendaftarImportResult> {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (!['xlsx', 'xls', 'csv'].includes(ext)) {
    throw new Error('Format file tidak didukung. Gunakan file Excel (.xlsx / .xls) atau CSV (.csv).');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Ukuran file maksimal 10 MB.');
  }

  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const preferredSheet =
    workbook.SheetNames.find((n) => n.toLowerCase().includes('input_pendaftar')) ??
    workbook.SheetNames[0];
  if (!preferredSheet) {
    throw new Error('File Excel/CSV kosong atau tidak memiliki lembar kerja.');
  }

  const sheet = workbook.Sheets[preferredSheet];
  const rawObjects = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  if (rawObjects.length === 0) {
    throw new Error('Tidak ditemukan baris data pada lembar yang dibaca.');
  }

  const entries: Record<string, number> = {};
  const warnings: string[] = [];
  let parsedCount = 0;

  rawObjects.forEach((rawRow, idx) => {
    const normalized: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(rawRow)) {
      normalized[normalizeHeader(k)] = v;
    }

    const rawTahun =
      normalized.tahunkode ??
      normalized.tahunpelajaran ??
      normalized.tahunajaran ??
      normalized.tahun ??
      normalized.year;
    const rawJurusan = normalized.jurusan ?? normalized.programkeahlian ?? normalized.prodi ?? normalized.major;
    const rawPendaftar =
      normalized.jumlahpendaftar ??
      normalized.jmlpendaftar ??
      normalized.pendaftar ??
      normalized.calonsiswa ??
      normalized.calonsiswabaru;

    const tahunCode = parseTahunCode(rawTahun);
    const jurusan = parseJurusan(rawJurusan);
    const pendaftar = parseNonNegativeInt(rawPendaftar);

    // Check if the row is completely blank
    if (!String(rawTahun ?? '').trim() && !String(rawJurusan ?? '').trim() && !String(rawPendaftar ?? '').trim()) {
      return;
    }

    const rowNum = idx + 2;
    if (!tahunCode) {
      warnings.push(`Baris ${rowNum}: Tahun "${String(rawTahun ?? '')}" tidak valid.`);
      return;
    }
    if (!jurusan) {
      warnings.push(`Baris ${rowNum}: Jurusan "${String(rawJurusan ?? '')}" harus DKV, KPR, atau TSM.`);
      return;
    }
    if (pendaftar === null) {
      warnings.push(`Baris ${rowNum}: Jumlah Pendaftar "${String(rawPendaftar ?? '')}" harus berupa angka.`);
      return;
    }

    entries[`${tahunCode}_${jurusan}`] = pendaftar;
    parsedCount += 1;
  });

  if (parsedCount === 0) {
    throw new Error(
      'Tidak ada baris valid yang dapat diimpor. Pastikan kolom berisi Tahun, Jurusan (DKV/KPR/TSM), dan Jumlah Pendaftar.'
    );
  }

  return { entries, parsedCount, warnings };
}
