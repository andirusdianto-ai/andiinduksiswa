import * as XLSX from 'xlsx';
import type {
  MasterDataInput,
  MasterPegawai,
  SkDocument,
  SkTemplate,
} from '../types/induk';
import { parseLampiranJson, SK_BIDANG_META, SK_TEMPLATES } from './skTemplates';

export interface SkDatabaseExportInput {
  savedDocs: SkDocument[];
  pegawaiList: MasterPegawai[];
  masterData?: MasterDataInput;
  customPeriodes: string[];
  kopEnabled: boolean;
  kopAvailable: boolean;
  ttdEnabled: boolean;
  ttdAvailable: boolean;
  stempelEnabled: boolean;
  stempelAvailable: boolean;
}

const EXCEL_CELL_LIMIT = 32000;

function cell(value: unknown): string {
  const s = value == null ? '' : String(value);
  return s.length > EXCEL_CELL_LIMIT ? s.slice(0, EXCEL_CELL_LIMIT) : s;
}

function formatDateIso(val: unknown): string {
  if (!val) return '';
  if (val instanceof Date) return val.toISOString();
  if (
    typeof val === 'object' &&
    val !== null &&
    'toDate' in val &&
    typeof (val as { toDate: () => Date }).toDate === 'function'
  ) {
    try {
      return (val as { toDate: () => Date }).toDate().toISOString();
    } catch {
      return '';
    }
  }
  return '';
}

function stampDateFile(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function triggerJsonDownload(payload: unknown, filename: string): void {
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportSkDatabaseExcel(input: SkDatabaseExportInput): void {
  const {
    savedDocs,
    pegawaiList,
    masterData,
    customPeriodes,
    kopEnabled,
    kopAvailable,
    ttdEnabled,
    ttdAvailable,
    stempelEnabled,
    stempelAvailable,
  } = input;

  const wb = XLSX.utils.book_new();
  const schoolName = masterData?.namaSekolah || 'SMK Sabilillah';
  const exportedAt = new Date().toLocaleString('id-ID');

  const countPublished = savedDocs.filter((d) => d.status === 'diterbitkan').length;
  const countDrafts = savedDocs.filter((d) => d.status === 'draf').length;

  // 1. Sheet Ringkasan
  const ringkasanRows = [
    { Keterangan: 'Nama Sekolah', Nilai: cell(schoolName) },
    { Keterangan: 'NPSN', Nilai: cell(masterData?.npsn ?? '') },
    { Keterangan: 'Nama Yayasan', Nilai: cell(masterData?.namaYayasan ?? '') },
    { Keterangan: 'Alamat Sekolah', Nilai: cell(masterData?.alamatSekolah ?? '') },
    { Keterangan: 'Kota Sekolah', Nilai: cell(masterData?.kotaSekolah ?? '') },
    { Keterangan: 'Nama Kepala Sekolah', Nilai: cell(masterData?.namaKepalaSekolah ?? '') },
    { Keterangan: 'NIP / NIY Kepala Sekolah', Nilai: cell(masterData?.nipKepalaSekolah ?? '') },
    { Keterangan: 'Total Template SK Bawaan', Nilai: String(SK_TEMPLATES.length) },
    { Keterangan: 'Total Arsip SK Tersimpan', Nilai: String(savedDocs.length) },
    { Keterangan: 'SK Diterbitkan', Nilai: String(countPublished) },
    { Keterangan: 'SK Draf', Nilai: String(countDrafts) },
    { Keterangan: 'Total Data Master Pegawai', Nilai: String(pegawaiList.length) },
    { Keterangan: 'Daftar Periode Manual', Nilai: cell(customPeriodes.join('; ')) },
    { Keterangan: 'Tanggal Ekspor Database', Nilai: cell(exportedAt) },
  ];
  const wsRingkasan = XLSX.utils.json_to_sheet(ringkasanRows);
  wsRingkasan['!cols'] = [{ wch: 30 }, { wch: 60 }];
  XLSX.utils.book_append_sheet(wb, wsRingkasan, 'Ringkasan');

  // 2. Sheet Arsip SK (sk_documents)
  const arsipRows = savedDocs.map((d, idx) => {
    const l1 = parseLampiranJson(d.lampiranJson);
    const l2 = parseLampiranJson(d.lampiran2Json ?? '[]');
    return {
      No: idx + 1,
      ID: cell(d.id),
      Kode_Template: cell(d.templateKey),
      Bidang: cell(SK_BIDANG_META[d.bidang]?.label ?? d.bidang),
      Nomor_SK: cell(d.nomorSk),
      Judul_SK: cell(d.judul),
      Tentang: cell(d.tentang),
      Periode: cell(d.periode),
      Status: cell(d.status),
      Nama_Sekolah: cell(d.namaSekolah),
      Nama_Yayasan: cell(d.namaYayasan),
      Alamat_Sekolah: cell(d.alamatSekolah),
      Tempat_Ditetapkan: cell(d.tempatDitetapkan),
      Tanggal_Ditetapkan: cell(d.tanggalDitetapkan),
      Jabatan_Penandatangan: cell(d.jabatanPenandatangan),
      Nama_Penandatangan: cell(d.namaPenandatangan),
      NIP_NIY_Penandatangan: cell(d.nipPenandatangan),
      Menimbang: cell(d.menimbang),
      Mengingat: cell(d.mengingat),
      Memperhatikan: cell(d.memperhatikan),
      Menetapkan: cell(d.menetapkan),
      Tembusan: cell(d.tembusan),
      Judul_Lampiran_I: cell(d.lampiranTitle),
      Jumlah_Baris_Lampiran_I: l1.length,
      Judul_Lampiran_II: cell(d.lampiran2Title ?? ''),
      Jumlah_Baris_Lampiran_II: l2.length,
      Dibuat: formatDateIso(d.createdAt),
      Diperbarui: formatDateIso(d.updatedAt),
    };
  });
  const wsArsip = XLSX.utils.json_to_sheet(
    arsipRows.length > 0
      ? arsipRows
      : [{ Info: 'Belum ada dokumen SK tersimpan di arsip akun ini.' }]
  );
  wsArsip['!cols'] = [
    { wch: 5 },
    { wch: 24 },
    { wch: 28 },
    { wch: 16 },
    { wch: 26 },
    { wch: 36 },
    { wch: 36 },
    { wch: 24 },
    { wch: 14 },
    { wch: 24 },
    { wch: 28 },
    { wch: 32 },
    { wch: 18 },
    { wch: 18 },
    { wch: 22 },
    { wch: 26 },
    { wch: 22 },
    { wch: 40 },
    { wch: 40 },
    { wch: 32 },
    { wch: 40 },
    { wch: 30 },
    { wch: 34 },
    { wch: 12 },
    { wch: 34 },
    { wch: 12 },
    { wch: 22 },
    { wch: 22 },
  ];
  XLSX.utils.book_append_sheet(wb, wsArsip, 'Arsip_SK');

  // 3. Sheet Lampiran I
  const lampiran1Rows: Record<string, string | number>[] = [];
  for (const d of savedDocs) {
    const rows = parseLampiranJson(d.lampiranJson);
    rows.forEach((r, rIdx) => {
      lampiran1Rows.push({
        ID_SK: cell(d.id),
        Nomor_SK: cell(d.nomorSk),
        Judul_SK: cell(d.judul),
        No_Baris: rIdx + 1,
        Nama_Agenda: cell(r.nama),
        NIP_NIY_Waktu: cell(r.nipNiy),
        Jabatan_Peran: cell(r.jabatan),
        Keterangan_JTM_Tugas: cell(r.keterangan),
      });
    });
  }
  const wsL1 = XLSX.utils.json_to_sheet(
    lampiran1Rows.length > 0
      ? lampiran1Rows
      : [{ Info: 'Belum ada baris Lampiran I pada arsip SK.' }]
  );
  wsL1['!cols'] = [
    { wch: 24 },
    { wch: 26 },
    { wch: 34 },
    { wch: 9 },
    { wch: 30 },
    { wch: 22 },
    { wch: 28 },
    { wch: 36 },
  ];
  XLSX.utils.book_append_sheet(wb, wsL1, 'Lampiran_I');

  // 4. Sheet Lampiran II
  const lampiran2Rows: Record<string, string | number>[] = [];
  for (const d of savedDocs) {
    const rows = parseLampiranJson(d.lampiran2Json ?? '[]');
    rows.forEach((r, rIdx) => {
      lampiran2Rows.push({
        ID_SK: cell(d.id),
        Nomor_SK: cell(d.nomorSk),
        Judul_SK: cell(d.judul),
        No_Baris: rIdx + 1,
        Nama_Agenda: cell(r.nama),
        NIP_NIY_Waktu: cell(r.nipNiy),
        Jabatan_Peran: cell(r.jabatan),
        Keterangan_JTM_Tugas: cell(r.keterangan),
      });
    });
  }
  const wsL2 = XLSX.utils.json_to_sheet(
    lampiran2Rows.length > 0
      ? lampiran2Rows
      : [{ Info: 'Belum ada baris Lampiran II pada arsip SK.' }]
  );
  wsL2['!cols'] = [
    { wch: 24 },
    { wch: 26 },
    { wch: 34 },
    { wch: 9 },
    { wch: 30 },
    { wch: 22 },
    { wch: 28 },
    { wch: 36 },
  ];
  XLSX.utils.book_append_sheet(wb, wsL2, 'Lampiran_II');

  // 5. Sheet Data Pegawai
  const sortedPegawai = [...pegawaiList].sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
  const pegawaiRows = sortedPegawai.map((p, idx) => ({
    No: idx + 1,
    ID: cell(p.id),
    Nama_Pegawai: cell(p.nama),
    NIP_NIY: cell(p.nipNiy),
    Jabatan_Peran: cell(p.jabatan),
    Keterangan: cell(p.keterangan),
  }));
  const wsPegawai = XLSX.utils.json_to_sheet(
    pegawaiRows.length > 0
      ? pegawaiRows
      : [{ Info: 'Belum ada data pegawai pada Data Master.' }]
  );
  wsPegawai['!cols'] = [
    { wch: 5 },
    { wch: 24 },
    { wch: 32 },
    { wch: 24 },
    { wch: 28 },
    { wch: 36 },
  ];
  XLSX.utils.book_append_sheet(wb, wsPegawai, 'Data_Pegawai');

  // 6. Sheet Template SK (19 bawaan)
  const templateRows = SK_TEMPLATES.map((t: SkTemplate, idx) => ({
    No: idx + 1,
    Kode_Template: cell(t.key),
    Bidang: cell(SK_BIDANG_META[t.bidang]?.label ?? t.bidang),
    Pola_Nomor: cell(t.nomorKode),
    Judul_SK: cell(t.judul),
    Tentang: cell(t.tentang),
    Periode_Default: cell(t.defaultPeriode),
    Penerbit: cell(t.issuer),
    Regulasi_Utama: cell(t.regulasiUtama),
    Menimbang: cell(t.menimbang.join('\n')),
    Mengingat: cell(t.mengingat.join('\n')),
    Memperhatikan: cell(t.memperhatikan.join('\n')),
    Menetapkan: cell(t.menetapkan.join('\n')),
    Tembusan: cell(t.tembusan.join('\n')),
    Judul_Lampiran_I: cell(t.lampiranTitle),
    Judul_Lampiran_II: cell(t.defaultLampiran2Title ?? ''),
  }));
  const wsTemplate = XLSX.utils.json_to_sheet(templateRows);
  wsTemplate['!cols'] = [
    { wch: 5 },
    { wch: 30 },
    { wch: 16 },
    { wch: 22 },
    { wch: 38 },
    { wch: 38 },
    { wch: 26 },
    { wch: 18 },
    { wch: 32 },
    { wch: 42 },
    { wch: 42 },
    { wch: 34 },
    { wch: 42 },
    { wch: 30 },
    { wch: 34 },
    { wch: 34 },
  ];
  XLSX.utils.book_append_sheet(wb, wsTemplate, 'Template_SK');

  // 7. Sheet Pengaturan SK
  const settingsRows = [
    {
      Pengaturan: 'Gambar Kop Sekolah',
      Tersedia: kopAvailable ? 'Ya' : 'Belum diunggah',
      Status_Aktif: kopEnabled ? 'Aktif' : 'Nonaktif',
    },
    {
      Pengaturan: 'Gambar Tanda Tangan',
      Tersedia: ttdAvailable ? 'Ya' : 'Belum diunggah',
      Status_Aktif: ttdEnabled ? 'Aktif' : 'Nonaktif',
    },
    {
      Pengaturan: 'Gambar Stempel',
      Tersedia: stempelAvailable ? 'Ya' : 'Belum diunggah',
      Status_Aktif: stempelEnabled ? 'Aktif' : 'Nonaktif',
    },
    {
      Pengaturan: 'Periode Manual',
      Tersedia: customPeriodes.length > 0 ? `${customPeriodes.length} periode` : 'Tidak ada',
      Status_Aktif: cell(customPeriodes.join('; ')),
    },
  ];
  const wsSettings = XLSX.utils.json_to_sheet(settingsRows);
  wsSettings['!cols'] = [{ wch: 28 }, { wch: 22 }, { wch: 48 }];
  XLSX.utils.book_append_sheet(wb, wsSettings, 'Pengaturan_SK');

  XLSX.writeFile(wb, `Database_SK_SMK_Sabilillah_${stampDateFile()}.xlsx`);
}

export function exportSkDatabaseJson(input: SkDatabaseExportInput): void {
  const {
    savedDocs,
    pegawaiList,
    masterData,
    customPeriodes,
    kopEnabled,
    kopAvailable,
    ttdEnabled,
    ttdAvailable,
    stempelEnabled,
    stempelAvailable,
  } = input;

  const payload = {
    app: 'Database SK SMK Sabilillah',
    exportedAt: new Date().toISOString(),
    summary: {
      totalTemplates: SK_TEMPLATES.length,
      totalSavedSk: savedDocs.length,
      publishedSk: savedDocs.filter((d) => d.status === 'diterbitkan').length,
      draftSk: savedDocs.filter((d) => d.status === 'draf').length,
      totalPegawai: pegawaiList.length,
    },
    masterData: masterData ?? null,
    skSettings: {
      kop: { available: kopAvailable, enabled: kopEnabled },
      ttd: { available: ttdAvailable, enabled: ttdEnabled },
      stempel: { available: stempelAvailable, enabled: stempelEnabled },
      customPeriodes,
    },
    pegawai: [...pegawaiList]
      .sort((a, b) => a.nama.localeCompare(b.nama, 'id'))
      .map((p) => ({
        id: p.id,
        nama: p.nama,
        nipNiy: p.nipNiy,
        jabatan: p.jabatan,
        keterangan: p.keterangan,
        createdAt: formatDateIso(p.createdAt),
        updatedAt: formatDateIso(p.updatedAt),
      })),
    skDocuments: savedDocs.map((d) => ({
      ...d,
      createdAt: formatDateIso(d.createdAt),
      updatedAt: formatDateIso(d.updatedAt),
      lampiranRows: parseLampiranJson(d.lampiranJson),
      lampiran2Rows: parseLampiranJson(d.lampiran2Json ?? '[]'),
    })),
    skTemplates: SK_TEMPLATES,
  };

  triggerJsonDownload(payload, `Database_SK_SMK_Sabilillah_${stampDateFile()}.json`);
}
