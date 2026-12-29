import * as XLSX from 'xlsx';
import type { SkLampiranRow } from '../types/induk';

export interface YayasanDiktumData {
  tmt: string;
  nama: string;
  ttl: string;
  alamat: string;
  pendidikan: string;
  tempatBertugas: string;
  tugasTambahan: string;
  masaBerlaku: string;
}

export const DEFAULT_YAYASAN_DIKTUM: YayasanDiktumData = {
  tmt: '27 April 2026',
  nama: 'FACHRUR ROZI, S.Pd.I, M.Pd',
  ttl: 'Pasuruan, 18 Desember 1986',
  alamat: 'Kalirejo Gondangwetan Pasuruan',
  pendidikan: 'S2',
  tempatBertugas: 'SMK Sabilillah',
  tugasTambahan: 'Kepala Sekolah SMK Sabilillah',
  masaBerlaku: '2 (Dua) tahun s/d 2028',
};

function cleanStr(val: unknown): string {
  return String(val ?? '').replace(/\s+/g, ' ').trim();
}

export function parseYayasanDiktum(menetapkan: string): YayasanDiktumData {
  const result: YayasanDiktumData = {
    tmt: '',
    nama: '',
    ttl: '',
    alamat: '',
    pendidikan: '',
    tempatBertugas: '',
    tugasTambahan: '',
    masaBerlaku: '',
  };

  const lines = menetapkan
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  for (const line of lines) {
    const tmtMatch = line.match(/terhitung mulai tanggal\s+(.+?),\s*mengangkat/i);
    if (tmtMatch) result.tmt = tmtMatch[1].trim();

    const masaMatch = line.match(/untuk jangka\s+(.+?)\s+selama yang bersangkutan/i);
    if (masaMatch) result.masaBerlaku = masaMatch[1].trim();

    const kv = line.match(/^([^:]+?)\s*:\s*(.+)$/);
    if (!kv) continue;
    const key = kv[1].trim().toLowerCase().replace(/\s+/g, ' ');
    const val = kv[2].trim();

    if (key === 'nama' || key === 'nama lengkap') result.nama = val;
    else if (key.includes('tempat') && key.includes('lahir')) result.ttl = val;
    else if (key === 'ttl') result.ttl = val;
    else if (key === 'alamat') result.alamat = val;
    else if (key.includes('pendidikan')) result.pendidikan = val;
    else if (key.includes('tempat bertugas') || key.includes('unit tugas')) result.tempatBertugas = val;
    else if (key.includes('tugas tambahan')) result.tugasTambahan = val;
  }

  return {
    tmt: result.tmt || DEFAULT_YAYASAN_DIKTUM.tmt,
    nama: result.nama,
    ttl: result.ttl,
    alamat: result.alamat,
    pendidikan: result.pendidikan,
    tempatBertugas: result.tempatBertugas,
    tugasTambahan: result.tugasTambahan,
    masaBerlaku: result.masaBerlaku || DEFAULT_YAYASAN_DIKTUM.masaBerlaku,
  };
}

export function buildYayasanDiktumText(data: YayasanDiktumData): string {
  const tmt = data.tmt.trim() || '27 April 2026';
  const masa = data.masaBerlaku.trim() || '2 (Dua) tahun s/d 2028';
  const lines = [
    'Pertama :',
    `1. Terhitung mulai tanggal ${tmt}, mengangkat sebagai Kepala Sekolah SMK Sabilillah Grogol Gondangwetan Pasuruan kepada :`,
    `Nama : ${data.nama.trim()}`,
    `Tempat, Tanggal Lahir : ${data.ttl.trim()}`,
    `Alamat : ${data.alamat.trim()}`,
    `Pendidikan Akhir : ${data.pendidikan.trim()}`,
    `Tempat Bertugas : ${data.tempatBertugas.trim()}`,
  ];

  if (data.tugasTambahan.trim()) {
    lines.push(`Tugas Tambahan : ${data.tugasTambahan.trim()}`);
  }

  lines.push(
    '2. Memberi hak dan kewajiban sesuai dengan peraturan yang berlaku',
    'Kedua :',
    `1. Surat keputusan ini berlaku sejak tanggal ditetapkan dan untuk jangka ${masa} selama yang bersangkutan masih aktif berada di lembaga ini.`,
    '2. Apabila terdapat kekeliruan dalam keputusan ini, akan diadakan perbaikan sebagaimana mestinya.'
  );

  return lines.join('\n');
}

export function buildYayasanLampiranRows(records: YayasanDiktumData[]): SkLampiranRow[] {
  return records
    .filter((r) => r.nama.trim() || r.alamat.trim() || r.tempatBertugas.trim() || r.tugasTambahan.trim())
    .map((r) => ({
      nama: r.nama.trim() || '-',
      nipNiy: r.tmt.trim() ? `TMT: ${r.tmt.trim()}` : '-',
      jabatan: r.tugasTambahan.trim() || 'Kepala Sekolah SMK Sabilillah',
      keterangan: [
        r.ttl.trim() ? `TTL: ${r.ttl.trim()}` : '',
        r.alamat.trim() ? `Alamat: ${r.alamat.trim()}` : '',
        r.pendidikan.trim() ? `Pendidikan: ${r.pendidikan.trim()}` : '',
        r.tempatBertugas.trim() ? `Unit: ${r.tempatBertugas.trim()}` : '',
        r.masaBerlaku.trim() ? `Masa: ${r.masaBerlaku.trim()}` : '',
      ]
        .filter(Boolean)
        .join(' · '),
    }));
}

function normalizeHeader(raw: unknown): string {
  return String(raw ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function pickColumn(row: Record<string, unknown>, matchers: ((h: string) => boolean)[]): string {
  const entries = Object.entries(row);
  for (const matcher of matchers) {
    const hit = entries.find(([key]) => matcher(normalizeHeader(key)));
    if (hit && cleanStr(hit[1]) !== '') {
      return cleanStr(hit[1]);
    }
  }
  return '';
}

export async function parseYayasanDiktumFile(file: File): Promise<{
  primary: YayasanDiktumData;
  allRows: YayasanDiktumData[];
}> {
  const ext = file.name.toLowerCase().split('.').pop() ?? '';
  if (!['xlsx', 'xls', 'csv'].includes(ext)) {
    throw new Error('Format file tidak didukung. Gunakan file Excel (.xlsx / .xls) atau CSV (.csv).');
  }

  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('File tidak memiliki sheet data yang dapat dibaca.');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rawObjects = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
    raw: false,
  });

  const parsed: YayasanDiktumData[] = rawObjects
    .map((row) => {
      const nama = pickColumn(row, [
        (h) => h === 'nama' || h === 'nama lengkap',
        (h) => h.includes('nama'),
      ]);
      const ttl = pickColumn(row, [
        (h) => h === 'ttl' || (h.includes('tempat') && h.includes('lahir')),
        (h) => h.includes('tgl lahir') || h.includes('tanggal lahir'),
      ]);
      const alamat = pickColumn(row, [
        (h) => h === 'alamat' || h === 'domisili',
        (h) => h.includes('alamat'),
      ]);
      const pendidikan = pickColumn(row, [
        (h) => h === 'pendidikan' || h === 'pendidikan akhir' || h === 'pendidikan terakhir',
        (h) => h.includes('pendidikan') || h.includes('ijazah'),
      ]);
      const tempatBertugas = pickColumn(row, [
        (h) => h === 'tempat bertugas' || h === 'unit tugas' || h === 'unit kerja',
        (h) => h.includes('tempat bertugas') || h.includes('bertugas') || h.includes('unit'),
      ]);
      const tugasTambahan = pickColumn(row, [
        (h) => h === 'tugas tambahan' || h === 'jabatan tambahan',
        (h) => h.includes('tugas tambahan') || h.includes('tugas') || h.includes('jabatan'),
      ]);
      const tmt = pickColumn(row, [
        (h) => h === 'tmt' || h === 'tanggal mulai' || h === 'tgl mulai',
        (h) => h.includes('tmt') || h.includes('mulai'),
      ]);
      const masaBerlaku = pickColumn(row, [
        (h) => h === 'masa berlaku' || h === 'masa jabatan' || h === 'jangka waktu',
        (h) => h.includes('masa') || h.includes('jangka') || h.includes('berlaku'),
      ]);

      return {
        tmt: tmt || DEFAULT_YAYASAN_DIKTUM.tmt,
        nama,
        ttl,
        alamat,
        pendidikan,
        tempatBertugas,
        tugasTambahan,
        masaBerlaku: masaBerlaku || DEFAULT_YAYASAN_DIKTUM.masaBerlaku,
      };
    })
    .filter((r) => r.nama || r.alamat || r.pendidikan || r.tempatBertugas || r.tugasTambahan);

  if (parsed.length === 0) {
    throw new Error(
      'Tidak ditemukan baris data yang valid. Gunakan kolom: Nama, Tempat Tanggal Lahir, Alamat, Pendidikan Akhir, Tempat Bertugas, Tugas Tambahan.'
    );
  }

  return {
    primary: parsed[0],
    allRows: parsed,
  };
}

export function downloadYayasanDiktumTemplate(): void {
  const rows = [
    {
      TMT: '27 April 2026',
      Nama: 'FACHRUR ROZI, S.Pd.I, M.Pd',
      'Tempat, Tanggal Lahir': 'Pasuruan, 18 Desember 1986',
      Alamat: 'Kalirejo Gondangwetan Pasuruan',
      'Pendidikan Akhir': 'S2',
      'Tempat Bertugas': 'SMK Sabilillah',
      'Tugas Tambahan': 'Kepala Sekolah SMK Sabilillah',
      'Masa Berlaku': '2 (Dua) tahun s/d 2028',
    },
  ];
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 16 },
    { wch: 30 },
    { wch: 28 },
    { wch: 32 },
    { wch: 18 },
    { wch: 22 },
    { wch: 30 },
    { wch: 24 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Data_SK_Kepsek');
  XLSX.writeFile(wb, 'Template_SK_Pengangkatan_Kepsek_Yayasan.xlsx');
}
