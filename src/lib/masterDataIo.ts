import * as XLSX from 'xlsx';
import type { AcademicYear, Jurusan, MasterDataInput } from '../types/induk';
import { formatYearLabel } from './constants';
import { normalizeMasterData } from './masterData';
import { PERKEMBANGAN_JURUSAN_ORDER } from './perkembanganSiswa';

function normalizeKey(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9]/g, '').trim();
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
  const s = String(raw ?? '').trim().toUpperCase();
  if (s === 'DKV' || s.startsWith('DKV') || s.includes('DESAIN KOMUNIKASI')) return 'DKV';
  if (s === 'KPR' || s.startsWith('KPR') || s.includes('KEPERAWATAN') || s.includes('KESEHATAN')) return 'KPR';
  if (s === 'TSM' || s.startsWith('TSM') || s.includes('SEPEDA MOTOR') || s.includes('OTOMOTIF')) return 'TSM';
  return null;
}

function parseIntSafe(raw: unknown, min: number, max: number): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const r = Math.round(raw);
    return r >= min && r <= max ? r : null;
  }
  const str = String(raw ?? '').trim();
  if (!str) return null;
  const digits = str.replace(/[^0-9]/g, '');
  if (!digits) return null;
  const parsed = parseInt(digits, 10);
  if (!Number.isFinite(parsed) || parsed < min) return null;
  return Math.min(max, parsed);
}

export function exportMasterDataExcel(params: {
  master: MasterDataInput;
  academicYears: AcademicYear[];
  yearCodes3: string[];
  pendaftarMap: Record<string, number>;
  autoFallbackMap: Record<string, number>;
  filenamePrefix?: string;
}): void {
  const {
    master,
    academicYears,
    yearCodes3,
    pendaftarMap,
    autoFallbackMap,
    filenamePrefix = 'Master_Data_SMK_Sabilillah',
  } = params;
  const wb = XLSX.utils.book_new();

  // Sheet 1: Identitas_Sekolah
  const s1 = [
    { Field: 'Nama Sekolah', Nilai: master.namaSekolah },
    { Field: 'NPSN', Nilai: master.npsn },
    { Field: 'Nama Yayasan', Nilai: master.namaYayasan },
    { Field: 'Alamat Sekolah', Nilai: master.alamatSekolah },
    { Field: 'Kota / Kabupaten', Nilai: master.kotaSekolah },
    { Field: 'Nama Kepala Sekolah', Nilai: master.namaKepalaSekolah },
    { Field: 'NIP / NIY Kepala Sekolah', Nilai: master.nipKepalaSekolah },
    { Field: 'Maks Siswa Per Rombel', Nilai: master.maxSiswaPerRombel },
  ];
  const ws1 = XLSX.utils.json_to_sheet(s1);
  ws1['!cols'] = [{ wch: 28 }, { wch: 48 }];
  XLSX.utils.book_append_sheet(wb, ws1, 'Identitas_Sekolah');

  // Sheet 2: Master_Jurusan
  const s2 = PERKEMBANGAN_JURUSAN_ORDER.map((code) => {
    const cfg = master.jurusanConfig[code];
    return {
      'Kode Jurusan': code,
      'Nama Lengkap Jurusan': cfg.nama,
      'Kode Kompetensi (NISIN)': cfg.kodeKompetensi,
      'Kuota Per Tahun': cfg.kuotaPerTahun,
      'Rencana Rombel / Tingkat': cfg.rencanaRombel,
    };
  });
  const ws2 = XLSX.utils.json_to_sheet(s2);
  ws2['!cols'] = [{ wch: 15 }, { wch: 30 }, { wch: 24 }, { wch: 18 }, { wch: 24 }];
  XLSX.utils.book_append_sheet(wb, ws2, 'Master_Jurusan');

  // Sheet 3: Input_Pendaftar (round-trip compatible with Dashboard 3 Tahun)
  const s3: Record<string, string | number>[] = [];
  for (const code of yearCodes3) {
    const label = formatYearLabel(code);
    for (const jur of PERKEMBANGAN_JURUSAN_ORDER) {
      const key = `${code}_${jur}`;
      s3.push({
        'Tahun Kode': code,
        'Tahun Pelajaran': label,
        Jurusan: jur,
        'Jumlah Pendaftar': pendaftarMap[key] ?? autoFallbackMap[key] ?? 0,
      });
    }
  }
  const ws3 = XLSX.utils.json_to_sheet(s3);
  ws3['!cols'] = [{ wch: 13 }, { wch: 17 }, { wch: 10 }, { wch: 19 }];
  XLSX.utils.book_append_sheet(wb, ws3, 'Input_Pendaftar');

  // Sheet 4: Tahun_Ajaran
  const s4 = academicYears.map((y) => ({
    'Kode Tahun': y.code,
    'Tahun Pelajaran': y.label,
    Status: y.isActive ? 'Aktif' : 'Arsip',
  }));
  const ws4 = XLSX.utils.json_to_sheet(s4);
  ws4['!cols'] = [{ wch: 14 }, { wch: 18 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(wb, ws4, 'Tahun_Ajaran');

  XLSX.writeFile(wb, `${filenamePrefix}_${yearCodes3[yearCodes3.length - 1] ?? '2027'}.xlsx`);
}

export interface MasterImportResult {
  masterPatch: MasterDataInput;
  hasMasterSheet: boolean;
  pendaftarEntries: Record<string, number>;
  pendaftarCount: number;
  summaryNotes: string[];
}

export async function parseMasterImportFile(
  file: File,
  currentMaster: MasterDataInput
): Promise<MasterImportResult> {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (!['xlsx', 'xls', 'csv'].includes(ext)) {
    throw new Error('Format file tidak didukung. Gunakan file Excel (.xlsx / .xls) atau CSV (.csv).');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Ukuran file maksimal 10 MB.');
  }

  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const nextMaster: MasterDataInput = normalizeMasterData(currentMaster);
  let hasMasterSheet = false;
  const pendaftarEntries: Record<string, number> = {};
  let pendaftarCount = 0;
  const summaryNotes: string[] = [];

  // 1. Parse Identitas_Sekolah sheet if present
  const idSheetName = wb.SheetNames.find((n) => normalizeKey(n).includes('identitas'));
  if (idSheetName) {
    hasMasterSheet = true;
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[idSheetName], { defval: '' });
    let count = 0;
    for (const r of rows) {
      const norm: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(r)) norm[normalizeKey(k)] = v;
      const field = normalizeKey(String(norm.field ?? norm.kolom ?? norm.nama ?? ''));
      const val = String(norm.nilai ?? norm.value ?? norm.isi ?? '').trim();
      if (!field) continue;
      if (field.includes('namasekolah')) {
        if (val.length >= 2) { nextMaster.namaSekolah = val.slice(0, 120); count += 1; }
      } else if (field.includes('npsn')) {
        nextMaster.npsn = val.slice(0, 20); count += 1;
      } else if (field.includes('yayasan')) {
        nextMaster.namaYayasan = val.slice(0, 160); count += 1;
      } else if (field.includes('alamat')) {
        nextMaster.alamatSekolah = val.slice(0, 250); count += 1;
      } else if (field.includes('kota') || field.includes('kabupaten') || field.includes('tempat')) {
        nextMaster.kotaSekolah = val.slice(0, 80); count += 1;
      } else if (field.includes('namakepala') || (field.includes('kepalasekolah') && !field.includes('nip'))) {
        nextMaster.namaKepalaSekolah = val.slice(0, 120); count += 1;
      } else if (field.includes('nip') || field.includes('niy')) {
        nextMaster.nipKepalaSekolah = val.slice(0, 60); count += 1;
      } else if (field.includes('maks') || field.includes('rombel')) {
        const n = parseIntSafe(val, 1, 60);
        if (n !== null) { nextMaster.maxSiswaPerRombel = n; count += 1; }
      }
    }
    if (count > 0) summaryNotes.push(`${count} isian Identitas Sekolah`);
  }

  // 2. Parse Master_Jurusan sheet if present
  const jurSheetName = wb.SheetNames.find((n) => normalizeKey(n).includes('jurusan'));
  if (jurSheetName) {
    hasMasterSheet = true;
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[jurSheetName], { defval: '' });
    let count = 0;
    for (const r of rows) {
      const norm: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(r)) norm[normalizeKey(k)] = v;
      const code = parseJurusan(norm.kodejurusan ?? norm.jurusan ?? norm.kode);
      if (!code) continue;
      const nama = String(norm.namalengkapjurusan ?? norm.namajurusan ?? norm.nama ?? '').trim();
      const kd = String(norm.kodekompetensinisin ?? norm.kodekompetensi ?? norm.kd ?? '').replace(/[^0-9]/g, '').slice(0, 12);
      const kuota = parseIntSafe(norm.kuotapertahun ?? norm.kuota ?? norm.dayatampung, 0, 9999);
      const rbl = parseIntSafe(norm.rencanarombeltingkat ?? norm.rencanarombelpertingkat ?? norm.rencanarombel ?? norm.rombel, 0, 20);
      nextMaster.jurusanConfig[code] = {
        nama: nama.length >= 2 ? nama.slice(0, 80) : nextMaster.jurusanConfig[code].nama,
        kodeKompetensi: kd || nextMaster.jurusanConfig[code].kodeKompetensi,
        kuotaPerTahun: kuota !== null ? kuota : nextMaster.jurusanConfig[code].kuotaPerTahun,
        rencanaRombel: rbl !== null ? rbl : nextMaster.jurusanConfig[code].rencanaRombel,
      };
      count += 1;
    }
    if (count > 0) summaryNotes.push(`${count} konfigurasi Jurusan`);
  }

  // 3. Parse Input_Pendaftar sheet (or first sheet if no Master sheets matched)
  const pendaftarSheetName =
    wb.SheetNames.find((n) => normalizeKey(n).includes('pendaftar')) ??
    (!hasMasterSheet ? wb.SheetNames[0] : undefined);
  if (pendaftarSheetName) {
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[pendaftarSheetName], { defval: '' });
    for (const r of rows) {
      const norm: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(r)) norm[normalizeKey(k)] = v;
      const tahunCode = parseTahunCode(norm.tahunkode ?? norm.tahunpelajaran ?? norm.tahunajaran ?? norm.tahun);
      const jur = parseJurusan(norm.jurusan ?? norm.prodi ?? norm.programkeahlian);
      const jml = parseIntSafe(norm.jumlahpendaftar ?? norm.jmlpendaftar ?? norm.pendaftar, 0, 99999);
      if (tahunCode && jur && jml !== null) {
        pendaftarEntries[`${tahunCode}_${jur}`] = jml;
        pendaftarCount += 1;
      }
    }
    if (pendaftarCount > 0) summaryNotes.push(`${pendaftarCount} angka Pendaftar 3 Tahun`);
  }

  if (summaryNotes.length === 0) {
    throw new Error(
      'Tidak ada data Master yang cocok. Unduh "Template Master Excel" terlebih dahulu agar format lembar sesuai.'
    );
  }

  return {
    masterPatch: normalizeMasterData(nextMaster),
    hasMasterSheet,
    pendaftarEntries,
    pendaftarCount,
    summaryNotes,
  };
}
