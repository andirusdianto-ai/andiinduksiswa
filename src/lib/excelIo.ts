import * as XLSX from 'xlsx';
import type {
  JenisKelamin,
  Jurusan,
  KeteranganStatus,
  Rombel,
  Student,
  Tingkat,
} from '../types/induk';
import {
  formatKelasTingkatJurusanLabel,
  formatNisin,
  getJurusanMeta,
} from './constants';
import { detectDuplicates, normalizeName, normalizeNisin } from './duplicates';
import type { StudentFormInput } from './firestoreService';
import { computeNumberingSummary } from './numbering';

export interface ParsedImportRow {
  rowIndex: number;
  data: StudentFormInput;
  errors: string[];
  duplicateNameExisting: boolean;
  duplicateNameInFile: boolean;
  duplicateNisnExisting: boolean;
  duplicateNisnInFile: boolean;
  duplicateNisinExisting: boolean;
  duplicateNisinInFile: boolean;
  existingKelas?: string;
  existingNisinOwner?: string;
  existingNisnOwner?: string;
}

function normalizeHeader(h: unknown): string {
  return String(h ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim();
}

function parseStatusValue(raw: unknown): KeteranganStatus {
  const val = String(raw ?? '').trim().toUpperCase();
  if (val.includes('PINDAH')) return 'PINDAH SEKOLAH';
  if (val.includes('DITERIMA') || val.includes('MASUK')) return 'DITERIMA SEKOLAH';
  if (val.includes('SANTRI') || val.includes('PONDOK')) return 'SANTRI';
  if (val === 'SMK' || val.includes('AKTIF')) return 'SMK';
  return '0';
}

function parseJkValue(raw: unknown): JenisKelamin {
  const val = String(raw ?? '').trim().toUpperCase();
  if (val.startsWith('P') || val === 'W' || val.includes('PEREMPUAN')) return 'P';
  return 'L';
}

function parseKelasFields(
  rawKelas: unknown,
  rawJurusan?: unknown,
  rawTingkat?: unknown,
  rawRombel?: unknown
): { jurusan: Jurusan; tingkat: Tingkat; rombel: Rombel } {
  const text = String(rawKelas ?? '').trim().toUpperCase();

  let jurusan: Jurusan = 'TSM';
  const jurText = `${String(rawJurusan ?? '')} ${text}`.toUpperCase();
  if (jurText.includes('DKV') || jurText.includes('DESAIN')) jurusan = 'DKV';
  else if (jurText.includes('KPR') || jurText.includes('KEPERAWATAN') || jurText.includes('PKP'))
    jurusan = 'KPR';
  else if (jurText.includes('TSM') || jurText.includes('TBSM') || jurText.includes('MOTOR'))
    jurusan = 'TSM';

  let tingkat: Tingkat = 1;
  const tText = `${String(rawTingkat ?? '')} ${text}`.toUpperCase();
  const normT = tText.replace(/[_-]/g, ' ');
  if (
    tText.includes('XII') ||
    /\b12\b/.test(normT) ||
    String(rawTingkat ?? '').trim() === '3' ||
    /KELAS\s*3/.test(normT)
  ) {
    tingkat = 3;
  } else if (
    tText.includes('XI') ||
    /\b11\b/.test(normT) ||
    String(rawTingkat ?? '').trim() === '2' ||
    /KELAS\s*2/.test(normT)
  ) {
    tingkat = 2;
  } else {
    tingkat = 1;
  }

  let rombel: Rombel = 'I';
  const rText = String(rawRombel ?? '').trim().toUpperCase();
  if (rText === 'III' || rText === '3' || rText === 'C') {
    rombel = 'III';
  } else if (rText === 'II' || rText === '2' || rText === 'B') {
    rombel = 'II';
  } else if (rText === 'I' || rText === '1' || rText === 'A') {
    rombel = 'I';
  } else {
    const parts = text.split(/[_\s\-/]+/).filter(Boolean);
    const last = parts[parts.length - 1] ?? '';
    if (last === 'III' || last === '3' || last === 'C') rombel = 'III';
    else if (last === 'II' || last === '2' || last === 'B') rombel = 'II';
    else rombel = 'I';
  }

  return { jurusan, tingkat, rombel };
}

function getCell(row: Record<string, unknown>, candidates: string[]): unknown {
  const keys = Object.keys(row);
  for (const cand of candidates) {
    for (const k of keys) {
      if (normalizeHeader(k) === cand) return row[k];
    }
  }
  for (const cand of candidates) {
    for (const k of keys) {
      if (normalizeHeader(k).includes(cand)) return row[k];
    }
  }
  return undefined;
}

export async function parseImportFile(
  file: File,
  existingStudents: Student[],
  tahunCode: string
): Promise<ParsedImportRow[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new Error('File Excel/CSV tidak memiliki lembar kerja (sheet).');
  }
  const sheet = workbook.Sheets[sheetName];
  const rawObjects = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

  // Handle files where row 1 is a title banner ("INDUK SISWA TAHUN 2026/2027")
  let rowsToParse = rawObjects;
  if (rawObjects.length > 0) {
    const firstKeys = Object.keys(rawObjects[0]).map(normalizeHeader);
    const hasNameHeader = firstKeys.some((k) => k.includes('NAMA'));
    if (!hasNameHeader) {
      const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
      const headerRowIdx = matrix.findIndex((r) =>
        r.some((cell) => normalizeHeader(cell).includes('NAMA'))
      );
      if (headerRowIdx >= 0) {
        const headers = matrix[headerRowIdx].map((c, idx) => {
          const base = String(c ?? '').trim() || `COL_${idx}`;
          return base;
        });
        // Disambiguate duplicate "KETERANGAN" columns (first = KETERANGAN AWAL, second = KETERANGAN AKHIR)
        const seenCounts = new Map<string, number>();
        const uniqueHeaders = headers.map((h) => {
          const norm = normalizeHeader(h);
          const count = (seenCounts.get(norm) ?? 0) + 1;
          seenCounts.set(norm, count);
          if (norm === 'KETERANGAN' && count === 2) return 'KETERANGAN AKHIR';
          return count > 1 ? `${h} ${count}` : h;
        });
        rowsToParse = matrix
          .slice(headerRowIdx + 1)
          .filter((r) => r.some((cell) => String(cell ?? '').trim() !== ''))
          .map((r) => {
            const obj: Record<string, unknown> = {};
            uniqueHeaders.forEach((h, idx) => {
              obj[h] = r[idx] ?? '';
            });
            return obj;
          });
      }
    }
  }

  const yearStudents = existingStudents.filter((s) => s.tahunCode === tahunCode);
  let nextNo =
    yearStudents.length > 0 ? Math.max(...yearStudents.map((s) => s.no)) + 1 : 1;
  let nextUrut =
    yearStudents.length > 0
      ? Math.max(...yearStudents.map((s) => parseInt(s.noUrutSiswa, 10) || 1049)) + 1
      : 1050;
  let nextKode =
    yearStudents.length > 0
      ? Math.max(...yearStudents.map((s) => parseInt(s.kodeJurusan, 10) || 408)) + 1
      : 409;

  const existingByName = new Map<string, Student>();
  const existingByNisn = new Map<string, Student>();
  const existingByNisin = new Map<string, Student>();
  for (const s of yearStudents) {
    existingByName.set(normalizeName(s.namaLengkap), s);
    if (s.nisn.trim()) existingByNisn.set(s.nisn.trim(), s);
    const nisinKey = normalizeNisin(s.nisin);
    if (nisinKey.length >= 3) existingByNisin.set(nisinKey, s);
  }

  const parsed: ParsedImportRow[] = [];
  const fileNameCounts = new Map<string, number>();
  const fileNisnCounts = new Map<string, number>();
  const fileNisinCounts = new Map<string, number>();

  for (let i = 0; i < rowsToParse.length; i++) {
    const row = rowsToParse[i];
    const namaRaw = getCell(row, ['NAMA LENGKAP', 'NAMA SISWA', 'NAMA PESERTA', 'NAMA']);
    const namaLengkap = String(namaRaw ?? '').trim().slice(0, 120);
    if (!namaLengkap) continue;

    const noRaw = parseInt(String(getCell(row, ['NO', 'NOMOR']) ?? ''), 10);
    const no = !Number.isNaN(noRaw) && noRaw >= 1 ? Math.min(99999, noRaw) : nextNo++;

    const nisnRaw = String(getCell(row, ['NISN']) ?? '').replace(/[^0-9]/g, '').slice(0, 20);
    const jk = parseJkValue(getCell(row, ['JK', 'JENIS KELAMIN', 'L P', 'GENDER']));

    const { jurusan, tingkat, rombel } = parseKelasFields(
      getCell(row, ['KELAS']),
      getCell(row, ['JURUSAN']),
      getCell(row, ['TINGKAT']),
      getCell(row, ['ROMBEL'])
    );

    const noUrutRaw = String(
      getCell(row, ['NO URUT SISWA', 'NO URUT', 'URUT SISWA']) ?? ''
    )
      .replace(/[^0-9]/g, '')
      .slice(0, 12);
    const noUrutSiswa = noUrutRaw || String(nextUrut++);

    const kodeJurRaw = String(getCell(row, ['KODE JURUSAN', 'KODE']) ?? '')
      .replace(/[^0-9]/g, '')
      .slice(0, 12);
    const kodeJurusan = kodeJurRaw || String(nextKode++);

    const kdRaw = String(getCell(row, ['KOMPETENSI DASAR', 'KD']) ?? '')
      .replace(/[^0-9]/g, '')
      .slice(0, 12);
    const kompetensiDasar = kdRaw || getJurusanMeta(jurusan).defaultKompetensi;

    // Disambiguate keterangan columns if sheet_to_json renamed the 2nd KETERANGAN to KETERANGAN_1
    const ketAwalRaw = getCell(row, ['KETERANGAN AWAL', 'KETERANGAN KIRI', 'KETERANGAN', 'STATUS']);
    const ketAkhirRaw =
      row['KETERANGAN AKHIR'] ??
      row['KETERANGAN_1'] ??
      row['KETERANGAN 2'] ??
      getCell(row, ['KETERANGAN AKHIR', 'KETERANGAN KANAN', 'STATUS AKHIR']) ??
      ketAwalRaw;

    const keteranganAwal = parseStatusValue(ketAwalRaw);
    const keteranganAkhir = parseStatusValue(ketAkhirRaw);
    const catatan = String(getCell(row, ['CATATAN', 'NOTE']) ?? '').trim().slice(0, 300);

    const errors: string[] = [];
    if (namaLengkap.length < 2) errors.push('Nama minimal 2 karakter');
    if (nisnRaw.length < 5) errors.push('NISN kurang dari 5 digit');

    const norm = normalizeName(namaLengkap);
    fileNameCounts.set(norm, (fileNameCounts.get(norm) ?? 0) + 1);
    if (nisnRaw.length >= 5) {
      fileNisnCounts.set(nisnRaw, (fileNisnCounts.get(nisnRaw) ?? 0) + 1);
    }
    const nisinPreview = normalizeNisin(formatNisin(noUrutSiswa, kodeJurusan, kompetensiDasar));
    if (nisinPreview.length >= 3) {
      fileNisinCounts.set(nisinPreview, (fileNisinCounts.get(nisinPreview) ?? 0) + 1);
    }

    const existingMatch = existingByName.get(norm);
    const existingNisnMatch = nisnRaw ? existingByNisn.get(nisnRaw) : undefined;
    const existingNisinMatch = nisinPreview ? existingByNisin.get(nisinPreview) : undefined;

    parsed.push({
      rowIndex: i + 1,
      data: {
        tahunCode,
        no,
        keteranganAwal,
        namaLengkap,
        jk,
        nisn: nisnRaw,
        tingkat,
        jurusan,
        rombel,
        noUrutSiswa,
        kodeJurusan,
        kompetensiDasar,
        keteranganAkhir,
        catatan,
      },
      errors,
      duplicateNameExisting: Boolean(existingMatch),
      duplicateNameInFile: false,
      duplicateNisnExisting: Boolean(existingNisnMatch),
      duplicateNisnInFile: false,
      duplicateNisinExisting: Boolean(existingNisinMatch),
      duplicateNisinInFile: false,
      existingKelas: existingMatch?.kelas ?? existingNisnMatch?.kelas ?? existingNisinMatch?.kelas,
      existingNisnOwner: existingNisnMatch?.namaLengkap,
      existingNisinOwner: existingNisinMatch?.namaLengkap,
    });
  }

  for (const item of parsed) {
    const nameCount = fileNameCounts.get(normalizeName(item.data.namaLengkap)) ?? 0;
    if (nameCount >= 2) item.duplicateNameInFile = true;
    if (item.data.nisn.length >= 5 && (fileNisnCounts.get(item.data.nisn) ?? 0) >= 2) {
      item.duplicateNisnInFile = true;
    }
    const nisinKey = normalizeNisin(
      formatNisin(item.data.noUrutSiswa, item.data.kodeJurusan, item.data.kompetensiDasar)
    );
    if (nisinKey.length >= 3 && (fileNisinCounts.get(nisinKey) ?? 0) >= 2) {
      item.duplicateNisinInFile = true;
    }
  }

  return parsed;
}

export function downloadImportTemplate(tahunCode: string): void {
  const rows = [
    {
      NO: 1,
      KETERANGAN: 'SMK',
      'NAMA LENGKAP': 'CONTOH SISWA TSM',
      JK: 'L',
      NISN: '0106118404',
      KELAS: 'TSM_X_I',
      'NO URUT SISWA': '1050',
      'KODE JURUSAN': '409',
      'KOMPETENSI DASAR': '017',
      NISIN: '1050/409.017',
      'KETERANGAN AKHIR': 'SMK',
      CATATAN: 'Kelas 1 = X, Kelas 2 = XI, Kelas 3 = XII',
    },
    {
      NO: 2,
      KETERANGAN: 'SANTRI',
      'NAMA LENGKAP': 'CONTOH SISWA DKV',
      JK: 'P',
      NISN: '0104829134',
      KELAS: 'DKV_XI_I',
      'NO URUT SISWA': '1051',
      'KODE JURUSAN': '410',
      'KOMPETENSI DASAR': '111',
      NISIN: '1051/410.111',
      'KETERANGAN AKHIR': 'SANTRI',
      CATATAN: 'Status: SMK, SANTRI, PINDAH SEKOLAH, DITERIMA SEKOLAH, atau 0',
    },
    {
      NO: 3,
      KETERANGAN: 'DITERIMA SEKOLAH',
      'NAMA LENGKAP': 'CONTOH SISWA KPR',
      JK: 'P',
      NISN: '0109981245',
      KELAS: 'KPR_XII_I',
      'NO URUT SISWA': '1052',
      'KODE JURUSAN': '411',
      'KOMPETENSI DASAR': '069',
      NISIN: '1052/411.069',
      'KETERANGAN AKHIR': 'DITERIMA SEKOLAH',
      CATATAN: 'Hapus 3 baris contoh ini sebelum mengimpor data asli',
    },
  ];

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 6 },
    { wch: 18 },
    { wch: 28 },
    { wch: 5 },
    { wch: 14 },
    { wch: 12 },
    { wch: 14 },
    { wch: 13 },
    { wch: 17 },
    { wch: 16 },
    { wch: 18 },
    { wch: 42 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, tahunCode);
  XLSX.writeFile(wb, `Template_Impor_Induk_${tahunCode}.xlsx`);
}

function buildExportRows(students: Student[], allYearStudents?: Student[]) {
  const scope = allYearStudents ?? students;
  const dup = detectDuplicates(scope);
  const numbering = computeNumberingSummary(scope);
  return [...students]
    .sort((a, b) => a.no - b.no)
    .map((s) => {
      const info = dup.byId.get(s.id);
      const endMarkers = numbering.endStudentMarkers.get(s.id);
      const grpLabel = formatKelasTingkatJurusanLabel(s.tingkat, s.jurusan);
      const flags: string[] = [];
      if (info?.isDuplicateName) flags.push(`NAMA GANDA (x${info.nameCount})`);
      if (info?.isDuplicateNisn) flags.push('NISN GANDA');
      if (info?.isDuplicateNisin) flags.push('NISIN GANDA');
      return {
        NO: s.no,
        KETERANGAN: s.keteranganAwal,
        'NAMA LENGKAP': s.namaLengkap,
        JK: s.jk,
        NISN: s.nisn,
        'KELOMPOK KELAS': grpLabel,
        KELAS: s.kelas,
        TINGKAT: `Kelas ${s.tingkat}`,
        JURUSAN: s.jurusan,
        'NO URUT SISWA': s.noUrutSiswa,
        'KODE JURUSAN': s.kodeJurusan,
        'KOMPETENSI DASAR': s.kompetensiDasar,
        NISIN: formatNisin(s.noUrutSiswa, s.kodeJurusan, s.kompetensiDasar),
        'TANDA AKHIR INDUK':
          endMarkers && endMarkers.length > 0
            ? `AKHIR NO. INDUK · ${endMarkers.map((m) => m.label).join(', ')}`
            : '-',
        'KETERANGAN AKHIR': s.keteranganAkhir,
        'CEK GANDA': flags.length > 0 ? flags.join(', ') : 'Normal',
        CATATAN: s.catatan || '',
      };
    });
}

export function exportStudentsToExcel(
  students: Student[],
  tahunCode: string,
  suffix: string,
  splitSheetsByKelas = false,
  allYearStudents?: Student[]
): void {
  const wb = XLSX.utils.book_new();
  const cols = [
    { wch: 6 },
    { wch: 18 },
    { wch: 30 },
    { wch: 5 },
    { wch: 14 },
    { wch: 15 },
    { wch: 12 },
    { wch: 10 },
    { wch: 9 },
    { wch: 14 },
    { wch: 13 },
    { wch: 17 },
    { wch: 16 },
    { wch: 28 },
    { wch: 18 },
    { wch: 20 },
    { wch: 28 },
  ];

  if (splitSheetsByKelas && students.length > 0) {
    const jurOrder: Record<Jurusan, number> = { DKV: 1, KPR: 2, TSM: 3 };
    const groups = new Map<string, { sortKey: number; rows: Student[] }>();
    for (const s of students) {
      const k = formatKelasTingkatJurusanLabel(s.tingkat, s.jurusan);
      const entry = groups.get(k) ?? {
        sortKey: s.tingkat * 10 + (jurOrder[s.jurusan] ?? 9),
        rows: [],
      };
      entry.rows.push(s);
      groups.set(k, entry);
    }
    const sortedEntries = Array.from(groups.entries()).sort(
      (a, b) => a[1].sortKey - b[1].sortKey
    );
    for (const [k, entry] of sortedEntries) {
      const ws = XLSX.utils.json_to_sheet(
        buildExportRows(entry.rows, allYearStudents ?? students)
      );
      ws['!cols'] = cols;
      XLSX.utils.book_append_sheet(wb, ws, k.slice(0, 31));
    }
  } else {
    const ws = XLSX.utils.json_to_sheet(buildExportRows(students, allYearStudents));
    ws['!cols'] = cols;
    XLSX.utils.book_append_sheet(wb, ws, tahunCode);
  }

  const safeSuffix = suffix.replace(/[^a-zA-Z0-9_-]+/g, '_');
  XLSX.writeFile(wb, `Buku_Induk_${tahunCode}_${safeSuffix}.xlsx`);
}

export function exportStudentsToCSV(
  students: Student[],
  tahunCode: string,
  suffix: string,
  allYearStudents?: Student[]
): void {
  const ws = XLSX.utils.json_to_sheet(buildExportRows(students, allYearStudents));
  const csv = '\uFEFF' + XLSX.utils.sheet_to_csv(ws);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Buku_Induk_${tahunCode}_${suffix.replace(/[^a-zA-Z0-9_-]+/g, '_')}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
