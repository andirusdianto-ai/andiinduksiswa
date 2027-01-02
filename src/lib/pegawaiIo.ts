import * as XLSX from 'xlsx';
import type { MasterPegawai, MasterPegawaiInput } from '../types/induk';

function normalizeHeader(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

export function exportPegawaiExcel(
  list: MasterPegawai[],
  filenamePrefix = 'Data_Master_Pegawai_SMK_Sabilillah'
): void {
  const rows =
    list.length > 0
      ? list.map((p, idx) => ({
          NO: idx + 1,
          'NAMA / AGENDA': p.nama,
          'NIP / NIY / WAKTU': p.nipNiy,
          'JABATAN / PERAN': p.jabatan,
          'KETERANGAN DEFAULT': p.keterangan,
        }))
      : [
          {
            NO: 1,
            'NAMA / AGENDA': 'Contoh Nama Guru S.Pd.',
            'NIP / NIY / WAKTU': '198501012010011001',
            'JABATAN / PERAN': 'Guru Produktif DKV',
            'KETERANGAN DEFAULT': '24 JTM / Wali Kelas',
          },
        ];

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 6 },
    { wch: 32 },
    { wch: 24 },
    { wch: 28 },
    { wch: 32 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Data_Pegawai');
  XLSX.writeFile(wb, `${filenamePrefix}.xlsx`);
}

export async function parsePegawaiImportFile(
  file: File
): Promise<{ rows: MasterPegawaiInput[]; skipped: number }> {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (!['xlsx', 'xls', 'csv'].includes(ext)) {
    throw new Error('Format file harus .xlsx, .xls, atau .csv.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Ukuran file maksimal 10 MB.');
  }

  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheetName =
    wb.SheetNames.find((n) => n.toLowerCase().includes('pegawai')) ?? wb.SheetNames[0];
  if (!sheetName) {
    throw new Error('File Excel/CSV kosong.');
  }

  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[sheetName], {
    defval: '',
  });
  if (rawRows.length === 0) {
    throw new Error('Tidak ada baris data pegawai di dalam file.');
  }

  const rows: MasterPegawaiInput[] = [];
  let skipped = 0;

  for (const raw of rawRows) {
    const norm: Record<string, string> = {};
    for (const [k, v] of Object.entries(raw)) {
      norm[normalizeHeader(k)] = String(v ?? '').trim();
    }

    const nama = (
      norm.namaagenda ||
      norm.namalengkap ||
      norm.namapegawai ||
      norm.namaguru ||
      norm.nama ||
      ''
    ).slice(0, 120);

    if (nama.length < 2) {
      skipped += 1;
      continue;
    }

    const nipNiy = (
      norm.nipniywaktu ||
      norm.nipniy ||
      norm.nip ||
      norm.niy ||
      norm.nuptk ||
      norm.waktu ||
      ''
    ).slice(0, 60);

    const jabatan = (
      norm.jabatanperan ||
      norm.jabatan ||
      norm.peran ||
      norm.tugas ||
      ''
    ).slice(0, 120);

    const keterangan = (
      norm.keterangandefault ||
      norm.keterangan ||
      norm.jtmtugas ||
      norm.jtm ||
      norm.catatan ||
      ''
    ).slice(0, 250);

    rows.push({ nama, nipNiy, jabatan, keterangan });
  }

  return { rows, skipped };
}
