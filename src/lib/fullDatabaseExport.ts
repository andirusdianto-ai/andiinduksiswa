import * as XLSX from 'xlsx';
import type {
  AcademicYear,
  ActivityLog,
  AnnualRecap,
  MasterDataInput,
  MasterPegawai,
  NotificationItem,
  PerkembanganOverride,
  SkDocument,
  SkTemplate,
  Student,
} from '../types/induk';
import { formatRecorderName, formatYearLabel } from './constants';
import { parseLampiranJson, SK_BIDANG_META, SK_TEMPLATES } from './skTemplates';

export interface FullDatabaseExportInput {
  masterData: MasterDataInput;
  academicYears: AcademicYear[];
  students: Student[];
  activities: ActivityLog[];
  notifications: NotificationItem[];
  recaps: AnnualRecap[];
  pendaftarMap: Record<string, number>;
  perkembanganOverrides: PerkembanganOverride[];
  pegawaiList: MasterPegawai[];
  skDocs: SkDocument[];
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

export function exportFullDatabaseExcel(input: FullDatabaseExportInput): void {
  const {
    masterData,
    academicYears,
    students,
    activities,
    notifications,
    recaps,
    pendaftarMap,
    perkembanganOverrides,
    pegawaiList,
    skDocs,
    customPeriodes,
    kopEnabled,
    kopAvailable,
    ttdEnabled,
    ttdAvailable,
    stempelEnabled,
    stempelAvailable,
  } = input;

  const wb = XLSX.utils.book_new();
  const schoolName = masterData.namaSekolah || 'SMK Sabilillah';
  const exportedAt = new Date().toLocaleString('id-ID');

  // 1. Ringkasan
  const ringkasanRows = [
    { Bagian: 'Identitas', Keterangan: 'Nama Sekolah', Nilai: cell(schoolName) },
    { Bagian: 'Identitas', Keterangan: 'NPSN', Nilai: cell(masterData.npsn) },
    { Bagian: 'Identitas', Keterangan: 'Nama Yayasan', Nilai: cell(masterData.namaYayasan) },
    { Bagian: 'Identitas', Keterangan: 'Kota', Nilai: cell(masterData.kotaSekolah) },
    { Bagian: 'Identitas', Keterangan: 'Alamat', Nilai: cell(masterData.alamatSekolah) },
    { Bagian: 'Identitas', Keterangan: 'Kepala Sekolah', Nilai: cell(masterData.namaKepalaSekolah) },
    { Bagian: 'Identitas', Keterangan: 'NIP / NIY Kepala Sekolah', Nilai: cell(masterData.nipKepalaSekolah) },
    { Bagian: 'Identitas', Keterangan: 'Standar Maks Siswa / Rombel', Nilai: String(masterData.maxSiswaPerRombel) },
    { Bagian: 'Induk Siswa', Keterangan: 'Total Tahun Ajaran', Nilai: String(academicYears.length) },
    { Bagian: 'Induk Siswa', Keterangan: 'Total Siswa (Semua Tahun)', Nilai: String(students.length) },
    { Bagian: 'Induk Siswa', Keterangan: 'Total Log Aktivitas Siswa', Nilai: String(activities.length) },
    { Bagian: 'Induk Siswa', Keterangan: 'Total Notifikasi', Nilai: String(notifications.length) },
    { Bagian: 'Rekap 3 Tahun', Keterangan: 'Total Snapshot Rekapan Tahunan', Nilai: String(recaps.length) },
    { Bagian: 'Rekap 3 Tahun', Keterangan: 'Entri Pendaftar Manual', Nilai: String(Object.keys(pendaftarMap).length) },
    { Bagian: 'Rekap 3 Tahun', Keterangan: 'Koreksi Sel Perkembangan 3 Tahun', Nilai: String(perkembanganOverrides.length) },
    { Bagian: 'SK & Pegawai', Keterangan: 'Total Data Master Pegawai', Nilai: String(pegawaiList.length) },
    { Bagian: 'SK & Pegawai', Keterangan: 'Total Arsip SK Tersimpan', Nilai: String(skDocs.length) },
    { Bagian: 'SK & Pegawai', Keterangan: 'SK Diterbitkan', Nilai: String(skDocs.filter((d) => d.status === 'diterbitkan').length) },
    { Bagian: 'SK & Pegawai', Keterangan: 'SK Draf', Nilai: String(skDocs.filter((d) => d.status === 'draf').length) },
    { Bagian: 'SK & Pegawai', Keterangan: 'Total Template SK Bawaan', Nilai: String(SK_TEMPLATES.length) },
    { Bagian: 'SK & Pegawai', Keterangan: 'Aset SK (Kop / TTD / Stempel)', Nilai: `Kop: ${kopAvailable ? (kopEnabled ? 'Aktif' : 'Nonaktif') : 'Kosong'} | TTD: ${ttdAvailable ? (ttdEnabled ? 'Aktif' : 'Nonaktif') : 'Kosong'} | Stempel: ${stempelAvailable ? (stempelEnabled ? 'Aktif' : 'Nonaktif') : 'Kosong'}` },
    { Bagian: 'SK & Pegawai', Keterangan: 'Periode SK Manual', Nilai: cell(customPeriodes.join('; ')) },
    { Bagian: 'Ekspor', Keterangan: 'Waktu Ekspor', Nilai: cell(exportedAt) },
  ];
  const wsRingkasan = XLSX.utils.json_to_sheet(ringkasanRows);
  wsRingkasan['!cols'] = [{ wch: 16 }, { wch: 34 }, { wch: 52 }];
  XLSX.utils.book_append_sheet(wb, wsRingkasan, 'Ringkasan');

  // 2. Konfigurasi Jurusan (Master Data)
  const jurusanOrder: Array<'DKV' | 'KPR' | 'TSM'> = ['DKV', 'KPR', 'TSM'];
  const jurusanRows = jurusanOrder.map((kode) => {
    const cfg = masterData.jurusanConfig[kode];
    return {
      Kode_Jurusan: kode,
      Nama_Jurusan: cell(cfg?.nama ?? ''),
      Kode_Kompetensi_Dasar: cell(cfg?.kodeKompetensi ?? ''),
      Kuota_Per_Tahun: cfg?.kuotaPerTahun ?? 0,
      Rencana_Rombel: cfg?.rencanaRombel ?? 0,
    };
  });
  const wsJurusan = XLSX.utils.json_to_sheet(jurusanRows);
  wsJurusan['!cols'] = [{ wch: 14 }, { wch: 38 }, { wch: 22 }, { wch: 16 }, { wch: 16 }];
  XLSX.utils.book_append_sheet(wb, wsJurusan, 'Master_Jurusan');

  // 3. Tahun Ajaran
  const yearRows = academicYears.map((y, idx) => ({
    No: idx + 1,
    ID: cell(y.id),
    Kode_Tahun: cell(y.code),
    Label: cell(y.label),
    Aktif: y.isActive ? 'Ya' : 'Tidak',
  }));
  const wsYears = XLSX.utils.json_to_sheet(
    yearRows.length > 0 ? yearRows : [{ Info: 'Belum ada data tahun ajaran.' }]
  );
  wsYears['!cols'] = [{ wch: 5 }, { wch: 24 }, { wch: 14 }, { wch: 18 }, { wch: 10 }];
  XLSX.utils.book_append_sheet(wb, wsYears, 'Tahun_Ajaran');

  // 4. Induk Siswa
  const sortedStudents = [...students].sort((a, b) => {
    const tc = a.tahunCode.localeCompare(b.tahunCode);
    if (tc !== 0) return tc;
    return a.no - b.no;
  });
  const studentRows = sortedStudents.map((s) => ({
    ID: cell(s.id),
    Tahun_Code: cell(s.tahunCode),
    Tahun_Ajaran: formatYearLabel(s.tahunCode),
    No: s.no,
    Ket_Awal: cell(s.keteranganAwal),
    Nama_Lengkap: cell(s.namaLengkap),
    JK: cell(s.jk),
    NISN: cell(s.nisn),
    Kelas: cell(s.kelas),
    Tingkat: s.tingkat,
    Jurusan: cell(s.jurusan),
    Rombel: cell(s.rombel),
    No_Urut_Siswa: cell(s.noUrutSiswa),
    Kode_Jurusan: cell(s.kodeJurusan),
    Kompetensi_Dasar: cell(s.kompetensiDasar),
    NISIN: cell(s.nisin),
    Ket_Akhir: cell(s.keteranganAkhir),
    Catatan: cell(s.catatan ?? ''),
    Aktivitas_Terakhir: cell(s.lastActivitySummary ?? ''),
    Dibuat: formatDateIso(s.createdAt),
    Diperbarui: formatDateIso(s.updatedAt),
  }));
  const wsStudents = XLSX.utils.json_to_sheet(
    studentRows.length > 0 ? studentRows : [{ Info: 'Belum ada data siswa di Buku Induk.' }]
  );
  wsStudents['!cols'] = [
    { wch: 24 },
    { wch: 11 },
    { wch: 14 },
    { wch: 6 },
    { wch: 16 },
    { wch: 30 },
    { wch: 5 },
    { wch: 14 },
    { wch: 14 },
    { wch: 8 },
    { wch: 9 },
    { wch: 8 },
    { wch: 13 },
    { wch: 13 },
    { wch: 16 },
    { wch: 22 },
    { wch: 16 },
    { wch: 30 },
    { wch: 30 },
    { wch: 22 },
    { wch: 22 },
  ];
  XLSX.utils.book_append_sheet(wb, wsStudents, 'Induk_Siswa');

  // 5. Aktivitas Siswa
  const actRows = activities.map((a, idx) => ({
    No: idx + 1,
    ID: cell(a.id),
    Tahun_Code: cell(a.tahunCode),
    Nama_Siswa: cell(a.studentName),
    NISIN: cell(a.nisin ?? ''),
    Kelas: cell(a.kelas),
    Tingkat: a.tingkat,
    Jurusan: cell(a.jurusan),
    Kategori: cell(a.category),
    Prioritas: cell(a.priority),
    Judul: cell(a.title),
    Keterangan: cell(a.description ?? ''),
    Status_Sesudah: cell(a.statusAfter ?? ''),
    Pencatat: formatRecorderName(a.recordedByName, schoolName),
    Waktu: formatDateIso(a.createdAt),
  }));
  const wsActs = XLSX.utils.json_to_sheet(
    actRows.length > 0 ? actRows : [{ Info: 'Belum ada log aktivitas siswa.' }]
  );
  wsActs['!cols'] = [
    { wch: 5 },
    { wch: 24 },
    { wch: 11 },
    { wch: 28 },
    { wch: 20 },
    { wch: 14 },
    { wch: 8 },
    { wch: 9 },
    { wch: 18 },
    { wch: 11 },
    { wch: 28 },
    { wch: 36 },
    { wch: 16 },
    { wch: 20 },
    { wch: 22 },
  ];
  XLSX.utils.book_append_sheet(wb, wsActs, 'Aktivitas_Siswa');

  // 6. Notifikasi
  const notifRows = notifications.map((n, idx) => ({
    No: idx + 1,
    ID: cell(n.id),
    Nama_Siswa: cell(n.studentName),
    Kelas: cell(n.kelas),
    Jurusan: cell(n.jurusan),
    Prioritas: cell(n.priority),
    Judul: cell(n.title),
    Pesan: cell(n.message),
    Sudah_Dibaca: n.isRead ? 'Ya' : 'Belum',
    Waktu: formatDateIso(n.createdAt),
  }));
  const wsNotif = XLSX.utils.json_to_sheet(
    notifRows.length > 0 ? notifRows : [{ Info: 'Belum ada notifikasi.' }]
  );
  wsNotif['!cols'] = [
    { wch: 5 },
    { wch: 24 },
    { wch: 26 },
    { wch: 14 },
    { wch: 9 },
    { wch: 11 },
    { wch: 28 },
    { wch: 40 },
    { wch: 12 },
    { wch: 22 },
  ];
  XLSX.utils.book_append_sheet(wb, wsNotif, 'Notifikasi');

  // 7. Rekapan Tahunan (Snapshot Arsip)
  const recapRows = recaps.map((r, idx) => ({
    No: idx + 1,
    ID: cell(r.id),
    Tahun_Code: cell(r.tahunCode),
    Tahun_Ajaran: cell(r.tahunLabel),
    Nama_Snapshot: cell(r.snapshotName),
    Total_Siswa: r.totalSiswa,
    Laki_Laki: r.totalL,
    Perempuan: r.totalP,
    DKV: r.byJurusan?.DKV ?? 0,
    KPR: r.byJurusan?.KPR ?? 0,
    TSM: r.byJurusan?.TSM ?? 0,
    Kelas_1: r.byTingkat?.['1'] ?? 0,
    Kelas_2: r.byTingkat?.['2'] ?? 0,
    Kelas_3: r.byTingkat?.['3'] ?? 0,
    Total_Aktivitas: r.totalAktivitas,
    Total_Penting: r.totalPenting,
    Catatan: cell(r.notes ?? ''),
    Pencatat: formatRecorderName(r.createdByName, schoolName),
    Waktu: formatDateIso(r.createdAt),
  }));
  const wsRecaps = XLSX.utils.json_to_sheet(
    recapRows.length > 0 ? recapRows : [{ Info: 'Belum ada arsip snapshot rekapan tahunan.' }]
  );
  wsRecaps['!cols'] = [
    { wch: 5 },
    { wch: 24 },
    { wch: 11 },
    { wch: 14 },
    { wch: 26 },
    { wch: 11 },
    { wch: 10 },
    { wch: 10 },
    { wch: 7 },
    { wch: 7 },
    { wch: 7 },
    { wch: 8 },
    { wch: 8 },
    { wch: 8 },
    { wch: 14 },
    { wch: 13 },
    { wch: 30 },
    { wch: 20 },
    { wch: 22 },
  ];
  XLSX.utils.book_append_sheet(wb, wsRecaps, 'Rekapan_Tahunan');

  // 8. Pendaftar 3 Tahun
  const pendaftarRows = Object.entries(pendaftarMap)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, count]) => {
      const [tahunCode, jurusan] = key.split('_');
      return {
        Kunci: key,
        Tahun_Code: tahunCode ?? '',
        Tahun_Ajaran: tahunCode ? formatYearLabel(tahunCode) : '',
        Jurusan: jurusan || 'TOTAL',
        Jumlah_Pendaftar: count,
      };
    });
  const wsPendaftar = XLSX.utils.json_to_sheet(
    pendaftarRows.length > 0 ? pendaftarRows : [{ Info: 'Belum ada data pendaftar manual 3 tahun.' }]
  );
  wsPendaftar['!cols'] = [{ wch: 14 }, { wch: 12 }, { wch: 14 }, { wch: 10 }, { wch: 18 }];
  XLSX.utils.book_append_sheet(wb, wsPendaftar, 'Pendaftar_3Tahun');

  // 9. Koreksi Manual Rekapitulasi 3 Tahun
  const overrideRows = perkembanganOverrides
    .slice()
    .sort((a, b) => a.tahunCode.localeCompare(b.tahunCode) || a.tingkat - b.tingkat || a.jurusan.localeCompare(b.jurusan))
    .map((o, idx) => ({
      No: idx + 1,
      ID: cell(o.id),
      Tahun_Code: cell(o.tahunCode),
      Tahun_Ajaran: formatYearLabel(o.tahunCode),
      Tingkat: o.tingkat,
      Jurusan: cell(o.jurusan),
      Rombel: cell(o.rombel),
      Jumlah_Rombel: o.rombelCount,
      Laki_Laki: o.lCount,
      Perempuan: o.pCount,
      Total: o.lCount + o.pCount,
    }));
  const wsOverrides = XLSX.utils.json_to_sheet(
    overrideRows.length > 0 ? overrideRows : [{ Info: 'Tidak ada koreksi manual pada Rekapitulasi 3 Tahun.' }]
  );
  wsOverrides['!cols'] = [
    { wch: 5 },
    { wch: 24 },
    { wch: 11 },
    { wch: 14 },
    { wch: 8 },
    { wch: 9 },
    { wch: 8 },
    { wch: 14 },
    { wch: 10 },
    { wch: 10 },
    { wch: 8 },
  ];
  XLSX.utils.book_append_sheet(wb, wsOverrides, 'Koreksi_3Tahun');

  // 10. Data Master Pegawai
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
    pegawaiRows.length > 0 ? pegawaiRows : [{ Info: 'Belum ada data pegawai di Data Master.' }]
  );
  wsPegawai['!cols'] = [{ wch: 5 }, { wch: 24 }, { wch: 32 }, { wch: 24 }, { wch: 28 }, { wch: 36 }];
  XLSX.utils.book_append_sheet(wb, wsPegawai, 'Data_Pegawai');

  // 11. Arsip SK
  const skRows = skDocs.map((d, idx) => {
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
      Baris_Lampiran_I: l1.length,
      Judul_Lampiran_II: cell(d.lampiran2Title ?? ''),
      Baris_Lampiran_II: l2.length,
      Dibuat: formatDateIso(d.createdAt),
      Diperbarui: formatDateIso(d.updatedAt),
    };
  });
  const wsSk = XLSX.utils.json_to_sheet(
    skRows.length > 0 ? skRows : [{ Info: 'Belum ada dokumen SK tersimpan di arsip.' }]
  );
  wsSk['!cols'] = [
    { wch: 5 }, { wch: 24 }, { wch: 28 }, { wch: 16 }, { wch: 26 },
    { wch: 36 }, { wch: 36 }, { wch: 24 }, { wch: 14 }, { wch: 24 },
    { wch: 28 }, { wch: 32 }, { wch: 18 }, { wch: 18 }, { wch: 22 },
    { wch: 26 }, { wch: 22 }, { wch: 40 }, { wch: 40 }, { wch: 32 },
    { wch: 40 }, { wch: 30 }, { wch: 34 }, { wch: 14 }, { wch: 34 },
    { wch: 14 }, { wch: 22 }, { wch: 22 },
  ];
  XLSX.utils.book_append_sheet(wb, wsSk, 'Arsip_SK');

  // 12. Lampiran I SK
  const l1Rows: Record<string, string | number>[] = [];
  for (const d of skDocs) {
    parseLampiranJson(d.lampiranJson).forEach((r, rIdx) => {
      l1Rows.push({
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
    l1Rows.length > 0 ? l1Rows : [{ Info: 'Belum ada baris Lampiran I pada arsip SK.' }]
  );
  wsL1['!cols'] = [{ wch: 24 }, { wch: 26 }, { wch: 34 }, { wch: 9 }, { wch: 30 }, { wch: 22 }, { wch: 28 }, { wch: 36 }];
  XLSX.utils.book_append_sheet(wb, wsL1, 'Lampiran_I_SK');

  // 13. Lampiran II SK
  const l2Rows: Record<string, string | number>[] = [];
  for (const d of skDocs) {
    parseLampiranJson(d.lampiran2Json ?? '[]').forEach((r, rIdx) => {
      l2Rows.push({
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
    l2Rows.length > 0 ? l2Rows : [{ Info: 'Belum ada baris Lampiran II pada arsip SK.' }]
  );
  wsL2['!cols'] = [{ wch: 24 }, { wch: 26 }, { wch: 34 }, { wch: 9 }, { wch: 30 }, { wch: 22 }, { wch: 28 }, { wch: 36 }];
  XLSX.utils.book_append_sheet(wb, wsL2, 'Lampiran_II_SK');

  // 14. Template SK (19 bawaan)
  const tplRows = SK_TEMPLATES.map((t: SkTemplate, idx) => ({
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
  const wsTpl = XLSX.utils.json_to_sheet(tplRows);
  wsTpl['!cols'] = [
    { wch: 5 }, { wch: 30 }, { wch: 16 }, { wch: 22 }, { wch: 38 },
    { wch: 38 }, { wch: 26 }, { wch: 18 }, { wch: 32 }, { wch: 42 },
    { wch: 42 }, { wch: 34 }, { wch: 42 }, { wch: 30 }, { wch: 34 }, { wch: 34 },
  ];
  XLSX.utils.book_append_sheet(wb, wsTpl, 'Template_SK');

  XLSX.writeFile(wb, `Database_Lengkap_SMK_Sabilillah_${stampDateFile()}.xlsx`);
}

export function exportFullDatabaseJson(input: FullDatabaseExportInput): void {
  const {
    masterData,
    academicYears,
    students,
    activities,
    notifications,
    recaps,
    pendaftarMap,
    perkembanganOverrides,
    pegawaiList,
    skDocs,
    customPeriodes,
    kopEnabled,
    kopAvailable,
    ttdEnabled,
    ttdAvailable,
    stempelEnabled,
    stempelAvailable,
  } = input;

  const payload = {
    app: 'Database Lengkap Administrasi SMK Sabilillah',
    exportedAt: new Date().toISOString(),
    summary: {
      academicYears: academicYears.length,
      students: students.length,
      activities: activities.length,
      notifications: notifications.length,
      annualRecaps: recaps.length,
      pendaftarEntries: Object.keys(pendaftarMap).length,
      perkembanganOverrides: perkembanganOverrides.length,
      pegawai: pegawaiList.length,
      skDocuments: skDocs.length,
      skTemplates: SK_TEMPLATES.length,
    },
    masterData,
    academicYears: academicYears.map((y) => ({
      ...y,
      createdAt: formatDateIso(y.createdAt),
    })),
    students: students.map((s) => ({
      ...s,
      createdAt: formatDateIso(s.createdAt),
      updatedAt: formatDateIso(s.updatedAt),
    })),
    activities: activities.map((a) => ({
      ...a,
      recordedByName: formatRecorderName(a.recordedByName, masterData.namaSekolah),
      createdAt: formatDateIso(a.createdAt),
    })),
    notifications: notifications.map((n) => ({
      ...n,
      createdAt: formatDateIso(n.createdAt),
    })),
    annualRecaps: recaps.map((r) => ({
      ...r,
      createdByName: formatRecorderName(r.createdByName, masterData.namaSekolah),
      createdAt: formatDateIso(r.createdAt),
    })),
    pendaftarMap,
    perkembanganOverrides: perkembanganOverrides.map((o) => ({
      ...o,
      createdAt: formatDateIso(o.createdAt),
      updatedAt: formatDateIso(o.updatedAt),
    })),
    pegawai: [...pegawaiList]
      .sort((a, b) => a.nama.localeCompare(b.nama, 'id'))
      .map((p) => ({
        ...p,
        createdAt: formatDateIso(p.createdAt),
        updatedAt: formatDateIso(p.updatedAt),
      })),
    skSettings: {
      kop: { available: kopAvailable, enabled: kopEnabled },
      ttd: { available: ttdAvailable, enabled: ttdEnabled },
      stempel: { available: stempelAvailable, enabled: stempelEnabled },
      customPeriodes,
    },
    skDocuments: skDocs.map((d) => ({
      ...d,
      createdAt: formatDateIso(d.createdAt),
      updatedAt: formatDateIso(d.updatedAt),
      lampiranRows: parseLampiranJson(d.lampiranJson),
      lampiran2Rows: parseLampiranJson(d.lampiran2Json ?? '[]'),
    })),
    skTemplates: SK_TEMPLATES,
  };

  triggerJsonDownload(payload, `Database_Lengkap_SMK_Sabilillah_${stampDateFile()}.json`);
}
