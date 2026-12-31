import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  ActivityLog,
  AnnualRecap,
  Jurusan,
  KeteranganStatus,
  Student,
} from '../types/induk';
import {
  formatDateTimeID,
  formatIndukHeading,
  formatKelasTingkatJurusanLabel,
  formatRecorderName,
  formatShortDateID,
  formatYearLabel,
  SCHOOL_NAME,
} from './constants';
import { detectDuplicates } from './duplicates';
import { computeNumberingSummary, type TingkatJurusanSequenceStat } from './numbering';

function rgbForStatus(status: KeteranganStatus): [number, number, number] {
  switch (status) {
    case 'SMK':
      return [0, 166, 81];
    case 'SANTRI':
      return [15, 118, 110];
    case 'PINDAH SEKOLAH':
      return [217, 119, 6];
    case 'DITERIMA SEKOLAH':
      return [37, 99, 235];
    default:
      return [196, 199, 206];
  }
}

function textRgbForStatus(status: KeteranganStatus): [number, number, number] {
  return status === '0' ? [30, 41, 59] : [255, 255, 255];
}

function renderIndukTableOnCurrentPage(
  doc: jsPDF,
  title: string,
  subtitle: string,
  rows: Student[],
  dupMap: ReturnType<typeof detectDuplicates>['byId'],
  endMarkersMap?: Map<string, TingkatJurusanSequenceStat[]>,
  masterInfo?: PdfMasterInfo
): void {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(15, 23, 42);
  doc.text(title, 14, 14);

  const lCount = rows.filter((r) => r.jk === 'L').length;
  const pCount = rows.filter((r) => r.jk === 'P').length;
  const smkCount = rows.filter((r) => r.keteranganAwal === 'SMK').length;
  const santriCount = rows.filter((r) => r.keteranganAwal === 'SANTRI').length;
  const pindahCount = rows.filter((r) => r.keteranganAwal === 'PINDAH SEKOLAH').length;
  const diterimaCount = rows.filter((r) => r.keteranganAwal === 'DITERIMA SEKOLAH').length;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `${subtitle}   |   Total: ${rows.length} (L:${lCount}, P:${pCount})   |   SMK:${smkCount}  SANTRI:${santriCount}  PINDAH:${pindahCount}  DITERIMA:${diterimaCount}`,
    14,
    20
  );

  const sorted = [...rows].sort((a, b) => a.no - b.no);

  autoTable(doc, {
    startY: 24,
    head: [
      [
        'NO',
        'KETERANGAN',
        'NAMA LENGKAP',
        'JK',
        'NISN',
        'KELAS',
        'NO URUT\nSISWA',
        'KODE\nJURUSAN',
        'KOMPETENSI\nDASAR',
        'NISIN',
        'CEK\nGANDA',
      ],
    ],
    body: sorted.map((s) => {
      const info = dupMap.get(s.id);
      const endMarkers = endMarkersMap?.get(s.id);
      const grpLabel = formatKelasTingkatJurusanLabel(s.tingkat, s.jurusan);
      const flags: string[] = [];
      if (endMarkers && endMarkers.length > 0) {
        flags.push(`AKHIR NO. INDUK\n(${endMarkers.map((m) => m.label).join(', ')})`);
      }
      if (info?.isDuplicateNisin) {
        const nos = info.otherNisinMatches.map((m) => m.no).join(', ');
        flags.push(`NO. INDUK SAMA (x${info.nisinCount})${nos ? `\ndgn No. ${nos}` : ''}`);
      }
      if (info?.isDuplicateNisn) {
        const nos = info.otherNisnMatches.map((m) => m.no).join(', ');
        flags.push(`NISN SAMA${nos ? ` (No. ${nos})` : ''}`);
      }
      if (info?.isDuplicateName) flags.push(`NAMA SAMA (x${info.nameCount})`);
      const nisinText =
        endMarkers && endMarkers.length > 0
          ? `${s.nisin}\n[AKHIR ${endMarkers.map((m) => m.label).join(', ')}]`
          : s.nisin;
      return [
        s.no,
        s.keteranganAwal,
        s.namaLengkap,
        s.jk,
        s.nisn,
        `${grpLabel}\n${s.kelas}`,
        s.noUrutSiswa,
        s.kodeJurusan,
        s.kompetensiDasar,
        nisinText,
        flags.length > 0 ? flags.join('\n') : '-',
      ];
    }),
    styles: {
      fontSize: 7.4,
      cellPadding: 1.9,
      lineColor: [148, 163, 184],
      lineWidth: 0.2,
      textColor: [15, 23, 42],
      valign: 'middle',
    },
    headStyles: {
      halign: 'center',
      valign: 'middle',
      fontStyle: 'bold',
      fontSize: 6.9,
      lineColor: [30, 41, 59],
      lineWidth: 0.3,
    },
    didParseCell: (data) => {
      if (data.section === 'head') {
        if (data.column.index <= 5) {
          data.cell.styles.fillColor = [55, 96, 172];
          data.cell.styles.textColor = [255, 255, 255];
        } else {
          data.cell.styles.fillColor = [255, 235, 59];
          data.cell.styles.textColor = [15, 23, 42];
        }
      }
      if (data.section === 'body') {
        const rowStudent = sorted[data.row.index];
        if (!rowStudent) return;
        const info = dupMap.get(rowStudent.id);
        const endMarkers = endMarkersMap?.get(rowStudent.id);
        const isEnd = Boolean(endMarkers && endMarkers.length > 0);
        if (data.column.index === 1) {
          data.cell.styles.fillColor = rgbForStatus(rowStudent.keteranganAwal);
          data.cell.styles.textColor = textRgbForStatus(rowStudent.keteranganAwal);
          data.cell.styles.halign = 'center';
          data.cell.styles.fontStyle = 'bold';
        }
        if (data.column.index === 9 && isEnd && !info?.isDuplicateNisin) {
          data.cell.styles.fillColor = [209, 250, 229];
          data.cell.styles.textColor = [6, 95, 70];
          data.cell.styles.fontStyle = 'bold';
        }
        if (data.column.index === 10) {
          data.cell.styles.halign = 'center';
          if (info?.isAnyDuplicate) {
            data.cell.styles.fillColor = [254, 243, 199];
            data.cell.styles.textColor = [146, 64, 14];
            data.cell.styles.fontStyle = 'bold';
          } else if (isEnd) {
            data.cell.styles.fillColor = [209, 250, 229];
            data.cell.styles.textColor = [6, 95, 70];
            data.cell.styles.fontStyle = 'bold';
          }
        }
        if ([0, 3, 4, 5, 6, 7, 8, 9].includes(data.column.index)) {
          data.cell.styles.halign = 'center';
        }
      }
    },
    margin: { left: 10, right: 10, bottom: 20 },
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 150;
  if (finalY < 168) {
    const schoolName = masterInfo?.namaSekolah?.trim() || SCHOOL_NAME;
    drawPrincipalSignature(doc, 218, finalY + 12, schoolName, masterInfo);
  }
}

export function exportBukuIndukPDF(
  students: Student[],
  tahunCode: string,
  filterSummary: string,
  allYearStudents?: Student[],
  masterInfo?: PdfMasterInfo
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const label = formatYearLabel(tahunCode);
  const dup = detectDuplicates(allYearStudents ?? students);
  const numbering = computeNumberingSummary(allYearStudents ?? students);
  const schoolName = masterInfo?.namaSekolah?.trim() || SCHOOL_NAME;
  const npsnText = masterInfo?.npsn?.trim() ? ` (NPSN: ${masterInfo.npsn.trim()})` : '';
  const printedAt = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());

  renderIndukTableOnCurrentPage(
    doc,
    formatIndukHeading(tahunCode).toUpperCase().replace(SCHOOL_NAME.toUpperCase(), schoolName.toUpperCase()),
    `Tahun Ajaran ${label}${npsnText}   |   Filter: ${filterSummary}   |   Dicetak: ${printedAt}`,
    students,
    dup.byId,
    numbering.endStudentMarkers,
    masterInfo
  );

  doc.save(`Induk_Siswa_SMK_Sabilillah_${tahunCode}.pdf`);
}

export type PdfGroupMode = 'single' | 'per_kelas' | 'per_jurusan';

export function exportBukuIndukGroupedPDF(params: {
  allYearStudents: Student[];
  targetStudents: Student[];
  tahunCode: string;
  mode: PdfGroupMode;
  suffix: string;
  masterInfo?: PdfMasterInfo;
}): void {
  const { allYearStudents, targetStudents, tahunCode, mode, suffix, masterInfo } = params;
  if (targetStudents.length === 0) return;

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const label = formatYearLabel(tahunCode);
  const dup = detectDuplicates(allYearStudents);
  const numbering = computeNumberingSummary(allYearStudents);
  const schoolName = masterInfo?.namaSekolah?.trim() || SCHOOL_NAME;
  const npsnText = masterInfo?.npsn?.trim() ? ` (NPSN: ${masterInfo.npsn.trim()})` : '';
  const headingBase = formatIndukHeading(tahunCode)
    .toUpperCase()
    .replace(SCHOOL_NAME.toUpperCase(), schoolName.toUpperCase());
  const printedAt = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  if (mode === 'single') {
    renderIndukTableOnCurrentPage(
      doc,
      `${headingBase} — ${suffix.toUpperCase()}`,
      `Tahun Ajaran ${label}${npsnText}   |   Cetak: ${printedAt}`,
      targetStudents,
      dup.byId,
      numbering.endStudentMarkers,
      masterInfo
    );
  } else {
    const jurOrder: Record<Jurusan, number> = { DKV: 1, KPR: 2, TSM: 3 };
    const groups = new Map<string, { sortKey: number; title: string; rows: Student[] }>();
    for (const s of targetStudents) {
      const grpLabel = formatKelasTingkatJurusanLabel(s.tingkat, s.jurusan);
      const title = mode === 'per_jurusan' ? `Jurusan ${s.jurusan}` : grpLabel;
      const sortKey =
        mode === 'per_jurusan'
          ? jurOrder[s.jurusan] ?? 9
          : s.tingkat * 10 + (jurOrder[s.jurusan] ?? 9);
      const entry = groups.get(title) ?? { sortKey, title, rows: [] };
      entry.rows.push(s);
      groups.set(title, entry);
    }

    const sortedGroups = Array.from(groups.values()).sort((a, b) => a.sortKey - b.sortKey);
    sortedGroups.forEach((grp, idx) => {
      if (idx > 0) doc.addPage();
      renderIndukTableOnCurrentPage(
        doc,
        `${headingBase} — ${grp.title}`,
        `Tahun Ajaran ${label}${npsnText}   |   Halaman Kelompok ${idx + 1}/${sortedGroups.length}   |   Dicetak: ${printedAt}`,
        grp.rows,
        dup.byId,
        numbering.endStudentMarkers,
        masterInfo
      );
    });
  }

  const safeSuffix = suffix.replace(/[^a-zA-Z0-9_-]+/g, '_');
  doc.save(`Induk_Siswa_SMK_Sabilillah_${tahunCode}_${safeSuffix}.pdf`);
}

export function exportRekapanTahunanPDF(params: {
  tahunCode: string;
  students: Student[];
  activities: ActivityLog[];
  recaps: AnnualRecap[];
  masterInfo?: PdfMasterInfo;
}): void {
  const { tahunCode, students, activities, recaps, masterInfo } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const label = formatYearLabel(tahunCode);
  const schoolName = masterInfo?.namaSekolah?.trim() || SCHOOL_NAME;
  const npsnText = masterInfo?.npsn?.trim() ? ` (NPSN: ${masterInfo.npsn.trim()})` : '';

  // Header band
  doc.setFillColor(30, 64, 175);
  doc.rect(0, 0, 210, 26, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(255, 255, 255);
  doc.text(`REKAPAN TAHUNAN & RIWAYAT — ${schoolName.toUpperCase()}`, 14, 12);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    `Tahun Ajaran ${label}${npsnText}   |   Jurusan: DKV, KPR, TSM   |   Kelas: 1 (X), 2 (XI), 3 (XII)`,
    14,
    19
  );

  // KPI summary row
  const totalL = students.filter((s) => s.jk === 'L').length;
  const totalP = students.filter((s) => s.jk === 'P').length;
  const yearActs = activities.filter((a) => a.tahunCode === tahunCode);
  const importantActs = yearActs.filter((a) => a.priority !== 'biasa');

  autoTable(doc, {
    startY: 32,
    head: [['Total Siswa', 'Laki-laki (L)', 'Perempuan (P)', 'Aktivitas Tercatat', 'Aktivitas Penting']],
    body: [[students.length, totalL, totalP, yearActs.length, importantActs.length]],
    headStyles: { fillColor: [241, 245, 249], textColor: [30, 41, 59], halign: 'center' },
    bodyStyles: { halign: 'center', fontStyle: 'bold', fontSize: 11, textColor: [15, 23, 42] },
    margin: { left: 14, right: 14 },
  });

  // Matrix by Jurusan & Kelas
  let nextY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 55) + 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text('1. Rekapitulasi per Jurusan & Tingkat Kelas', 14, nextY);

  const majors: Jurusan[] = ['DKV', 'KPR', 'TSM'];
  const matrixRows = majors.map((j) => {
    const jStudents = students.filter((s) => s.jurusan === j);
    const k1 = jStudents.filter((s) => s.tingkat === 1).length;
    const k2 = jStudents.filter((s) => s.tingkat === 2).length;
    const k3 = jStudents.filter((s) => s.tingkat === 3).length;
    const lCount = jStudents.filter((s) => s.jk === 'L').length;
    const pCount = jStudents.filter((s) => s.jk === 'P').length;
    return [j, k1, k2, k3, lCount, pCount, jStudents.length];
  });

  autoTable(doc, {
    startY: nextY + 3,
    head: [['Jurusan', 'Kelas 1 (X)', 'Kelas 2 (XI)', 'Kelas 3 (XII)', 'L', 'P', 'Total']],
    body: matrixRows,
    headStyles: { fillColor: [30, 64, 175], textColor: [255, 255, 255], halign: 'center' },
    columnStyles: {
      0: { fontStyle: 'bold', halign: 'center' },
      1: { halign: 'center' },
      2: { halign: 'center' },
      3: { halign: 'center' },
      4: { halign: 'center' },
      5: { halign: 'center' },
      6: { halign: 'center', fontStyle: 'bold' },
    },
    margin: { left: 14, right: 14 },
  });

  // Status breakdown
  nextY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 90) + 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('2. Rekapitulasi per Keterangan Status Akhir', 14, nextY);

  const statuses: KeteranganStatus[] = [
    'SMK',
    'SANTRI',
    'PINDAH SEKOLAH',
    'DITERIMA SEKOLAH',
    '0',
  ];
  autoTable(doc, {
    startY: nextY + 3,
    head: [['Keterangan Status', 'DKV', 'KPR', 'TSM', 'Total', 'Persentase']],
    body: statuses.map((st) => {
      const list = students.filter((s) => s.keteranganAkhir === st);
      const pct = students.length > 0 ? `${Math.round((list.length / students.length) * 100)}%` : '0%';
      return [
        st === '0' ? '0 (Belum Ditetapkan)' : st,
        list.filter((s) => s.jurusan === 'DKV').length,
        list.filter((s) => s.jurusan === 'KPR').length,
        list.filter((s) => s.jurusan === 'TSM').length,
        list.length,
        pct,
      ];
    }),
    headStyles: { fillColor: [250, 204, 21], textColor: [15, 23, 42], halign: 'center' },
    columnStyles: {
      1: { halign: 'center' },
      2: { halign: 'center' },
      3: { halign: 'center' },
      4: { halign: 'center', fontStyle: 'bold' },
      5: { halign: 'center' },
    },
    margin: { left: 14, right: 14 },
  });

  // Archived History Table
  nextY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 140) + 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('3. Riwayat Snapshot Rekapan Pertahun', 14, nextY);

  autoTable(doc, {
    startY: nextY + 3,
    head: [['Tahun Ajaran', 'Nama Arsip', 'Siswa', 'SMK', 'SANTRI', 'PINDAH', 'DITERIMA', 'Tanggal']],
    body:
      recaps.length > 0
        ? recaps.slice(0, 15).map((r) => [
            r.tahunLabel,
            r.snapshotName,
            r.totalSiswa,
            r.byStatus.SMK ?? 0,
            r.byStatus.SANTRI ?? 0,
            r.byStatus['PINDAH SEKOLAH'] ?? 0,
            r.byStatus['DITERIMA SEKOLAH'] ?? 0,
            formatShortDateID(r.createdAt),
          ])
        : [['-', 'Belum ada snapshot riwayat tersimpan', '-', '-', '-', '-', '-', '-']],
    styles: { fontSize: 7.5 },
    headStyles: { fillColor: [51, 65, 85], textColor: [255, 255, 255], halign: 'center' },
    columnStyles: {
      2: { halign: 'center' },
      3: { halign: 'center' },
      4: { halign: 'center' },
      5: { halign: 'center' },
      6: { halign: 'center' },
      7: { halign: 'center' },
    },
    margin: { left: 14, right: 14 },
  });

  // Important Activities on new page if present
  if (importantActs.length > 0) {
    doc.addPage();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(`4. Riwayat Aktivitas Penting & Darurat (${label})`, 14, 16);

    autoTable(doc, {
      startY: 22,
      head: [['Waktu', 'Siswa', 'Kelas', 'Kategori', 'Prioritas', 'Aktivitas']],
      body: importantActs.slice(0, 40).map((a) => [
        formatDateTimeID(a.createdAt),
        a.studentName,
        a.kelas,
        a.category,
        a.priority.toUpperCase(),
        `${a.title}${a.description ? ` - ${a.description}` : ''}`,
      ]),
      styles: { fontSize: 7.5 },
      headStyles: { fillColor: [180, 83, 9], textColor: [255, 255, 255] },
      margin: { left: 14, right: 14 },
    });
  }

  const endY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 180;
  if (endY < 245) {
    drawPrincipalSignature(doc, 130, endY + 12, schoolName, masterInfo);
  }

  doc.save(`Rekapan_Tahunan_Induk_${tahunCode}.pdf`);
}

export function exportStudentTimelinePDF(
  student: Student,
  activities: ActivityLog[],
  schoolName = SCHOOL_NAME
): void {
  const resolvedSchool = schoolName.trim() || SCHOOL_NAME;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  doc.setFillColor(30, 64, 175);
  doc.rect(0, 0, 210, 24, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(255, 255, 255);
  doc.text(`RIWAYAT AKTIVITAS & PROFIL — ${resolvedSchool.toUpperCase()}`, 14, 11);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`${student.namaLengkap}   |   NISIN: ${student.nisin}   |   ${student.kelas}`, 14, 18);

  autoTable(doc, {
    startY: 30,
    head: [['Atribut', 'Nilai', 'Atribut', 'Nilai']],
    body: [
      ['Nama Lengkap', student.namaLengkap, 'NISIN', student.nisin],
      ['NISN', student.nisn, 'Jenis Kelamin', student.jk === 'L' ? 'Laki-laki' : 'Perempuan'],
      ['Kelas / Rombel', student.kelas, 'Jurusan', student.jurusan],
      ['Status Awal', student.keteranganAwal, 'Status Akhir', student.keteranganAkhir],
      ['No Urut Siswa', student.noUrutSiswa, 'Kode Jurusan / KD', `${student.kodeJurusan} / ${student.kompetensiDasar}`],
    ],
    headStyles: { fillColor: [241, 245, 249], textColor: [30, 41, 59] },
    styles: { fontSize: 8.5 },
    margin: { left: 14, right: 14 },
  });

  const nextY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 75) + 10;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Catatan Riwayat Aktivitas Siswa', 14, nextY);

  autoTable(doc, {
    startY: nextY + 3,
    head: [['Waktu', 'Kategori', 'Prioritas', 'Judul Aktivitas', 'Keterangan', 'Pencatat']],
    body:
      activities.length > 0
        ? activities.map((a) => [
            formatDateTimeID(a.createdAt),
            a.category,
            a.priority.toUpperCase(),
            a.title,
            a.description || '-',
            formatRecorderName(a.recordedByName, resolvedSchool),
          ])
        : [['-', '-', '-', 'Belum ada aktivitas tercatat untuk siswa ini.', '-', '-']],
    styles: { fontSize: 7.5 },
    headStyles: { fillColor: [30, 64, 175], textColor: [255, 255, 255] },
    margin: { left: 14, right: 14 },
  });

  const safeName = student.namaLengkap.replace(/[^a-zA-Z0-9]+/g, '_');
  doc.save(`Riwayat_${safeName}_${student.tahunCode}.pdf`);
}

export interface ThreeYearSummaryRow {
  tahunCode: string;
  tahunLabel: string;
  sourceLabel: string;
  total: number;
  lCount: number;
  pCount: number;
  tsm: number;
  dkv: number;
  kpr: number;
  k1: number;
  k2: number;
  k3: number;
  smk: number;
  santri: number;
  pindah: number;
  diterima: number;
  belum: number;
}

export interface PdfMasterInfo {
  namaSekolah?: string;
  npsn?: string;
  kotaSekolah?: string;
  namaKepalaSekolah?: string;
  nipKepalaSekolah?: string;
}

function drawPrincipalSignature(
  doc: jsPDF,
  x: number,
  topY: number,
  schoolName: string,
  masterInfo?: PdfMasterInfo
): void {
  const kota = masterInfo?.kotaSekolah?.trim();
  const kepala = masterInfo?.namaKepalaSekolah?.trim();
  const nip = masterInfo?.nipKepalaSekolah?.trim();
  const printedDate = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  if (kota) {
    doc.text(`${kota}, ${printedDate}`, x, topY - 4);
  }
  doc.text('Mengetahui,', x, topY);
  doc.text(`Kepala ${schoolName}`, x, topY + 4.5);
  if (kepala) {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(kepala, x, topY + 20);
    if (nip) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(71, 85, 105);
      doc.text(`NIP/NIY. ${nip}`, x, topY + 24);
    }
  } else {
    doc.text('( ........................................... )', x, topY + 20);
  }
}

export function exportDashboard3TahunPDF(params: {
  rows: ThreeYearSummaryRow[];
  jurusanFilter: string;
  masterInfo?: PdfMasterInfo;
}): void {
  const { rows, jurusanFilter, masterInfo } = params;
  if (rows.length === 0) return;

  const schoolName = masterInfo?.namaSekolah?.trim() || SCHOOL_NAME;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const rangeLabel = `${rows[0].tahunLabel} s.d. ${rows[rows.length - 1].tahunLabel}`;
  const printedAt = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());

  doc.setFillColor(30, 64, 175);
  doc.rect(0, 0, 297, 24, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(255, 255, 255);
  doc.text(`DASHBOARD DATA SISWA 3 TAHUN TERAKHIR — ${schoolName.toUpperCase()}`, 14, 11);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    `Periode: ${rangeLabel}   |   Filter Jurusan: ${jurusanFilter}   |   Dicetak: ${printedAt}`,
    14,
    18
  );

  const deltaText = (curr: number, prev: number | undefined): string => {
    if (prev === undefined) return '-';
    const diff = curr - prev;
    if (diff === 0) return '0 (0%)';
    const sign = diff > 0 ? '+' : '';
    const pct = prev > 0 ? ` (${sign}${Math.round((diff / prev) * 100)}%)` : '';
    return `${sign}${diff}${pct}`;
  };

  autoTable(doc, {
    startY: 31,
    head: [['Indikator Data Siswa', ...rows.map((r) => `${r.tahunLabel}\n(${r.tahunCode})`)]],
    body: [
      ['Total Siswa', ...rows.map((r) => String(r.total))],
      ['Pertumbuhan vs Tahun Sebelumnya', ...rows.map((r, i) => deltaText(r.total, i > 0 ? rows[i - 1].total : undefined))],
      ['Laki-laki (L)', ...rows.map((r) => String(r.lCount))],
      ['Perempuan (P)', ...rows.map((r) => String(r.pCount))],
      ['Jurusan TSM', ...rows.map((r) => String(r.tsm))],
      ['Jurusan DKV', ...rows.map((r) => String(r.dkv))],
      ['Jurusan KPR', ...rows.map((r) => String(r.kpr))],
      ['Kelas 1 (X)', ...rows.map((r) => String(r.k1))],
      ['Kelas 2 (XI)', ...rows.map((r) => String(r.k2))],
      ['Kelas 3 (XII)', ...rows.map((r) => String(r.k3))],
      ['Status SMK', ...rows.map((r) => String(r.smk))],
      ['Status SANTRI', ...rows.map((r) => String(r.santri))],
      ['Status PINDAH SEKOLAH', ...rows.map((r) => String(r.pindah))],
      ['Status DITERIMA SEKOLAH', ...rows.map((r) => String(r.diterima))],
      ['Status 0 (Belum Ditetapkan)', ...rows.map((r) => String(r.belum))],
      ['Sumber Data', ...rows.map((r) => r.sourceLabel)],
    ],
    headStyles: { fillColor: [55, 96, 172], textColor: [255, 255, 255], halign: 'center', fontSize: 9 },
    styles: { fontSize: 8.5, cellPadding: 2.3, lineColor: [203, 213, 225], lineWidth: 0.2 },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 78 },
      1: { halign: 'center' },
      2: { halign: 'center' },
      3: { halign: 'center' },
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.row.index === 0) {
        data.cell.styles.fillColor = [239, 246, 255];
        data.cell.styles.fontStyle = 'bold';
      }
      if (data.section === 'body' && data.row.index === 15) {
        data.cell.styles.fillColor = [248, 250, 252];
        data.cell.styles.textColor = [71, 85, 105];
        data.cell.styles.fontSize = 7.5;
      }
    },
    margin: { left: 14, right: 14 },
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 150;
  if (finalY < 168) {
    drawPrincipalSignature(doc, 224, finalY + 12, schoolName, masterInfo);
  }

  const safeJur = jurusanFilter.replace(/[^a-zA-Z0-9]+/g, '_');
  doc.save(`Dashboard_3_Tahun_SMK_Sabilillah_${rows[rows.length - 1].tahunCode}_${safeJur}.pdf`);
}

export interface PerJurusanSummaryPdfRow {
  kodeJurusan?: string;
  label: string;
  isTotal?: boolean;
  totalPendaftar: number;
  cells: { pendaftar: number; jumSiswa: number; jumRombel: number }[];
}

export function exportPerkembangan3TahunPDF(params: {
  yearLabels: string[];
  yearCodes: string[];
  perJurusanRows?: PerJurusanSummaryPdfRow[];
  kelas1Rows: { kind: 'rombel' | 'subtotal' | 'total'; kodeJurusan?: string; label: string; sublabel?: string; pendaftarDisplay?: string; cells: { rombelCount: number; lCount: number; pCount: number; total: number }[] }[];
  kelas2Rows: { kind: 'rombel' | 'subtotal' | 'total'; kodeJurusan?: string; label: string; sublabel?: string; pendaftarDisplay?: string; cells: { rombelCount: number; lCount: number; pCount: number; total: number }[] }[];
  kelas3Rows: { kind: 'rombel' | 'subtotal' | 'total'; kodeJurusan?: string; label: string; sublabel?: string; pendaftarDisplay?: string; cells: { rombelCount: number; lCount: number; pCount: number; total: number }[] }[];
  grandTotals: { rombelCount: number; lCount: number; pCount: number; total: number }[];
  kelas1ModeLabel: string;
  jurusanFilter: string;
  masterInfo?: PdfMasterInfo;
}): void {
  const {
    yearLabels,
    yearCodes,
    perJurusanRows = [],
    kelas1Rows,
    kelas2Rows,
    kelas3Rows,
    grandTotals,
    kelas1ModeLabel,
    jurusanFilter,
    masterInfo,
  } = params;
  if (yearLabels.length === 0) return;

  const schoolName = masterInfo?.namaSekolah?.trim() || SCHOOL_NAME;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [215, 330] }); // F4 Landscape
  const rangeLabel = `${yearLabels[0]} s.d. ${yearLabels[yearLabels.length - 1]}`;
  const printedAt = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  const drawBanner = (titleText: string) => {
    doc.setFillColor(180, 83, 9);
    doc.rect(0, 0, 330, 22, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(255, 255, 255);
    doc.text(titleText, 12, 10);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(
      `${schoolName}${masterInfo?.npsn ? ` (NPSN: ${masterInfo.npsn})` : ''}   |   Periode: ${rangeLabel}   |   Jurusan: ${jurusanFilter}   |   Kelas 1: ${kelas1ModeLabel}   |   Cetak: ${printedAt}`,
      12,
      16.5
    );
  };

  const renderTingkatBlock = (
    startY: number,
    heading: string,
    rows: typeof kelas1Rows,
    headFill: [number, number, number]
  ): number => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text(heading, 12, startY);

    const headRow1 = [
      { content: 'KODE\nJURUSAN', rowSpan: 2, styles: { valign: 'middle' as const, halign: 'center' as const } },
      { content: 'JURUSAN / ROMBEL', rowSpan: 2, styles: { valign: 'middle' as const, halign: 'center' as const } },
      { content: 'JUMLAH\nPENDAFTAR', rowSpan: 2, styles: { valign: 'middle' as const, halign: 'center' as const } },
      ...yearLabels.map((lbl) => ({
        content: `TAHUN ${lbl}`,
        colSpan: 4,
        styles: { halign: 'center' as const },
      })),
    ];
    const headRow2 = yearLabels.flatMap(() => ['Jum.\nSiswa', 'Jml.\nRombel', 'L', 'P']);

    const body = rows.map((r) => [
      r.kind === 'total' ? '-' : (r.kodeJurusan ?? '-'),
      r.sublabel ? `${r.label}\n${r.sublabel}` : r.label,
      r.pendaftarDisplay ?? '-',
      ...r.cells.flatMap((c) => [String(c.total), String(c.rombelCount), String(c.lCount), String(c.pCount)]),
    ]);

    autoTable(doc, {
      startY: startY + 2.5,
      head: [headRow1, headRow2],
      body,
      theme: 'grid',
      headStyles: {
        fillColor: headFill,
        textColor: [255, 255, 255],
        halign: 'center',
        valign: 'middle',
        fontSize: 7.3,
        lineColor: [30, 41, 59],
        lineWidth: 0.25,
      },
      styles: {
        fontSize: 7.5,
        cellPadding: 1.8,
        lineColor: [148, 163, 184],
        lineWidth: 0.2,
        textColor: [15, 23, 42],
        halign: 'center',
        valign: 'middle',
      },
      columnStyles: {
        0: { halign: 'center', fontStyle: 'bold', cellWidth: 16 },
        1: { halign: 'left', fontStyle: 'bold', cellWidth: 46 },
        2: { halign: 'center', fontStyle: 'bold', cellWidth: 28 },
      },
      didParseCell: (data) => {
        if (data.section === 'body') {
          const rowMeta = rows[data.row.index];
          if (!rowMeta) return;
          if (rowMeta.kind === 'subtotal') {
            data.cell.styles.fillColor = [241, 245, 249];
            data.cell.styles.fontStyle = 'bold';
          } else if (rowMeta.kind === 'total') {
            data.cell.styles.fillColor = [254, 243, 199];
            data.cell.styles.textColor = [15, 23, 42];
            data.cell.styles.fontStyle = 'bold';
          }
        }
      },
      margin: { left: 12, right: 12 },
    });

    return (
      ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? startY + 40)
    );
  };

  drawBanner(`PERKEMBANGAN DATA SISWA 3 TAHUN TERAKHIR BERDASARKAN PENERIMAAN SISWA BARU`);

  let y = 29;
  if (perJurusanRows.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text('RINGKASAN JUMLAH PENDAFTAR, JUM. SISWA & JUMLAH ROMBEL PER JURUSAN', 12, y);

    autoTable(doc, {
      startY: y + 2.5,
      head: [
        [
          { content: 'KODE\nJURUSAN', rowSpan: 2, styles: { valign: 'middle', halign: 'center' } },
          { content: 'JURUSAN', rowSpan: 2, styles: { valign: 'middle', halign: 'center' } },
          { content: 'JUMLAH\nPENDAFTAR\n(TOTAL 3 THN)', rowSpan: 2, styles: { valign: 'middle', halign: 'center' } },
          ...yearLabels.map((lbl) => ({
            content: `TAHUN ${lbl}`,
            colSpan: 3,
            styles: { halign: 'center' as const },
          })),
        ],
        yearLabels.flatMap(() => ['Pendaftar', 'Jum.\nSiswa', 'Jml.\nRombel']),
      ],
      body: perJurusanRows.map((r) => [
        r.isTotal ? '-' : (r.kodeJurusan ?? '-'),
        r.label,
        `${r.totalPendaftar} orang`,
        ...r.cells.flatMap((c) => [String(c.pendaftar), String(c.jumSiswa), String(c.jumRombel)]),
      ]),
      theme: 'grid',
      headStyles: {
        fillColor: [180, 83, 9],
        textColor: [255, 255, 255],
        halign: 'center',
        valign: 'middle',
        fontSize: 7.5,
        lineColor: [30, 41, 59],
        lineWidth: 0.25,
      },
      styles: {
        fontSize: 8,
        cellPadding: 2,
        lineColor: [148, 163, 184],
        lineWidth: 0.2,
        textColor: [15, 23, 42],
        halign: 'center',
      },
      columnStyles: {
        0: { halign: 'center', fontStyle: 'bold', cellWidth: 16 },
        1: { halign: 'left', fontStyle: 'bold', cellWidth: 46 },
        2: { halign: 'center', fontStyle: 'bold', cellWidth: 28 },
      },
      didParseCell: (data) => {
        if (data.section === 'body' && perJurusanRows[data.row.index]?.isTotal) {
          data.cell.styles.fillColor = [254, 243, 199];
          data.cell.styles.fontStyle = 'bold';
        }
      },
      margin: { left: 12, right: 12 },
    });

    y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 35) + 7;
  }

  y = renderTingkatBlock(y, 'A. KELAS 1 (X) — PENERIMAAN SISWA BARU (DKV, KPR, TSM)', kelas1Rows, [30, 64, 175]);
  if (y > 142) {
    doc.addPage();
    drawBanner(`PERKEMBANGAN DATA SISWA 3 TAHUN TERAKHIR (LANJUTAN)`);
    y = 29;
  } else {
    y += 7;
  }

  y = renderTingkatBlock(y, 'B. KELAS 2 (XI) — PERKEMBANGAN SISWA (DKV, KPR, TSM)', kelas2Rows, [15, 118, 110]);

  if (y > 142) {
    doc.addPage();
    drawBanner(`PERKEMBANGAN DATA SISWA 3 TAHUN TERAKHIR (LANJUTAN)`);
    y = 29;
  } else {
    y += 7;
  }

  y = renderTingkatBlock(y, 'C. KELAS 3 (XII) — PERKEMBANGAN SISWA (DKV, KPR, TSM)', kelas3Rows, [71, 85, 105]);

  // Grand Total strip
  autoTable(doc, {
    startY: y + 6,
    head: [
      [
        { content: 'RINGKASAN KESELURUHAN', rowSpan: 2, styles: { valign: 'middle', halign: 'left' } },
        ...yearLabels.map((lbl) => ({ content: `TAHUN ${lbl}`, colSpan: 4, styles: { halign: 'center' as const } })),
      ],
      yearLabels.flatMap(() => ['Jum.\nSiswa', 'Jml.\nRombel', 'L', 'P']),
    ],
    body: [
      [
        'TOTAL KESELURUHAN (KLS 1 + 2 + 3)',
        ...grandTotals.flatMap((c) => [String(c.total), String(c.rombelCount), String(c.lCount), String(c.pCount)]),
      ],
    ],
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 7.4, halign: 'center' },
    styles: { fontSize: 8.1, fontStyle: 'bold', halign: 'center', fillColor: [239, 246, 255] },
    columnStyles: { 0: { halign: 'left', cellWidth: 86 } },
    margin: { left: 12, right: 12 },
  });

  const finalY =
    ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 25);
  if (finalY < 176) {
    drawPrincipalSignature(doc, 254, finalY + 12, schoolName, masterInfo);
  }

  doc.save(`Perkembangan_Siswa_3_Tahun_${yearCodes[yearCodes.length - 1]}.pdf`);
}

export interface ClassicYearModelRow {
  tahunCode: string;
  tahunLabel: string;
  pendaftar: number;
  pendaftarIsManual: boolean;
  k1Siswa: number;
  k1Rombel: number;
  k2Siswa: number;
  k2Rombel: number;
  k3Siswa: number;
  k3Rombel: number;
  totalSiswa: number;
  totalRombel: number;
}

export function exportTabelModelGambarPDF(params: {
  rows: ClassicYearModelRow[];
  jurusanFilter: string;
}): void {
  const { rows, jurusanFilter } = params;
  if (rows.length === 0) return;

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const rangeLabel = `${rows[0].tahunLabel} s.d. ${rows[rows.length - 1].tahunLabel}`;

  doc.setFont('times', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`PERKEMBANGAN DATA SISWA 3 TAHUN TERAKHIR`, 148.5, 20, { align: 'center' });
  doc.setFontSize(12);
  doc.text(SCHOOL_NAME.toUpperCase(), 148.5, 26.5, { align: 'center' });
  doc.setFont('times', 'normal');
  doc.setFontSize(10);
  doc.text(`Tahun Pelajaran ${rangeLabel} (${jurusanFilter})`, 148.5, 32.5, { align: 'center' });

  autoTable(doc, {
    startY: 39,
    head: [
      [
        { content: 'Tahun\nPelajaran', rowSpan: 2, styles: { halign: 'center', valign: 'middle' } },
        { content: 'Jml Pendaftar\n(Calon Siswa\nBaru)', rowSpan: 2, styles: { halign: 'center', valign: 'middle' } },
        { content: 'Kelas X (1)', colSpan: 2, styles: { halign: 'center', valign: 'middle' } },
        { content: 'Kelas XI (2)', colSpan: 2, styles: { halign: 'center', valign: 'middle' } },
        { content: 'Kelas XII (3)', colSpan: 2, styles: { halign: 'center', valign: 'middle' } },
        { content: 'Jumlah\n(Kls. X + XI + XII)', colSpan: 2, styles: { halign: 'center', valign: 'middle' } },
      ],
      [
        'Jml Siswa',
        'Jumlah\nRombel',
        'Jml Siswa',
        'Jumlah\nRombel',
        'Jml Siswa',
        'Jumlah\nRombel',
        'Siswa',
        'Rombel',
      ],
    ],
    body: rows.map((r) => [
      r.tahunLabel,
      `${r.pendaftar} orang`,
      String(r.k1Siswa),
      String(r.k1Rombel),
      String(r.k2Siswa),
      String(r.k2Rombel),
      String(r.k3Siswa),
      String(r.k3Rombel),
      String(r.totalSiswa),
      String(r.totalRombel),
    ]),
    theme: 'grid',
    styles: {
      font: 'times',
      fontSize: 10.5,
      cellPadding: 3.5,
      lineColor: [0, 0, 0],
      lineWidth: 0.35,
      textColor: [0, 0, 0],
      halign: 'center',
      valign: 'middle',
    },
    headStyles: {
      fillColor: [255, 255, 255],
      textColor: [0, 0, 0],
      fontStyle: 'bold',
      fontSize: 10,
      lineColor: [0, 0, 0],
      lineWidth: 0.35,
    },
    columnStyles: {
      0: { cellWidth: 32 },
      1: { cellWidth: 36 },
    },
    margin: { left: 16, right: 16 },
  });

  const finalY =
    ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 100);
  doc.setFont('times', 'normal');
  doc.setFontSize(10.5);
  doc.text('Mengetahui,', 218, finalY + 18);
  doc.text(`Kepala ${SCHOOL_NAME}`, 218, finalY + 24);
  doc.text('( ........................................... )', 218, finalY + 46);

  doc.save(`Tabel_Perkembangan_3_Tahun_${rows[rows.length - 1].tahunCode}.pdf`);
}

export interface RekapPerTahunPdfRow {
  tahunLabel: string;
  sourceLabel: string;
  pendaftar: number;
  pendaftarSource: string;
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
  yoyLabel: string;
}

export function exportRekapPerTahunPDF(params: {
  rows: RekapPerTahunPdfRow[];
  insights: string[];
  jurusanFilter: string;
  endCode: string;
  masterInfo?: PdfMasterInfo;
}): void {
  const { rows, insights, jurusanFilter, endCode, masterInfo } = params;
  if (rows.length === 0) return;

  const schoolName = masterInfo?.namaSekolah?.trim() || SCHOOL_NAME;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [215, 330] }); // F4 Landscape
  const rangeLabel = `${rows[0].tahunLabel} s.d. ${rows[rows.length - 1].tahunLabel}`;
  const printedAt = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  doc.setFillColor(180, 83, 9);
  doc.rect(0, 0, 330, 22, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(255, 255, 255);
  doc.text('REKAPAN DATA SISWA PER TAHUN (3 TAHUN TERAKHIR)', 12, 10);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(
    `${schoolName}${masterInfo?.npsn ? ` (NPSN: ${masterInfo.npsn})` : ''}   |   Periode: ${rangeLabel}   |   Filter: ${jurusanFilter}   |   Cetak: ${printedAt}`,
    12,
    16.5
  );

  autoTable(doc, {
    startY: 28,
    head: [
      [
        'Tahun\nPelajaran',
        'Sumber',
        'Jml.\nPendaftar',
        'Kelas 1\n(X)',
        'Rasio\nTerima',
        'Kelas 2\n(XI)',
        'Kelas 3\n(XII)',
        'Jum.\nSiswa',
        'Jml.\nRombel',
        'Rata²/\nRbl',
        'L',
        'P',
        'DKV',
        'KPR',
        'TSM',
        'Pertumbuhan\nYoY',
      ],
    ],
    body: rows.map((r) => [
      r.tahunLabel,
      r.sourceLabel,
      `${r.pendaftar}\n(${r.pendaftarSource})`,
      String(r.k1),
      r.rasioTerima,
      String(r.k2),
      String(r.k3),
      String(r.total),
      String(r.totalRombel),
      r.rataPerRombel,
      String(r.lCount),
      String(r.pCount),
      String(r.dkv),
      String(r.kpr),
      String(r.tsm),
      r.yoyLabel,
    ]),
    theme: 'grid',
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      halign: 'center',
      valign: 'middle',
      fontSize: 7.4,
      lineColor: [51, 65, 85],
      lineWidth: 0.25,
    },
    styles: {
      fontSize: 7.8,
      cellPadding: 2.2,
      lineColor: [148, 163, 184],
      lineWidth: 0.2,
      halign: 'center',
      valign: 'middle',
      textColor: [15, 23, 42],
    },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 23 },
      1: { cellWidth: 24 },
      7: { fontStyle: 'bold', fillColor: [239, 246, 255] },
      8: { fontStyle: 'bold' },
      15: { cellWidth: 32 },
    },
    margin: { left: 12, right: 12 },
  });

  let nextY =
    ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 90) + 10;

  if (insights.length > 0) {
    doc.setFillColor(255, 251, 235);
    doc.setDrawColor(245, 158, 11);
    const boxHeight = Math.max(22, 11 + insights.length * 6.5);
    doc.roundedRect(12, nextY, 306, boxHeight, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(146, 64, 14);
    doc.text('Evaluasi & Rekomendasi Otomatis', 16, nextY + 6.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(30, 41, 59);
    insights.forEach((line, idx) => {
      doc.text(`• ${line}`, 16, nextY + 13 + idx * 6);
    });
    nextY += boxHeight + 10;
  }

  if (nextY < 176) {
    drawPrincipalSignature(doc, 254, nextY + 6, schoolName, masterInfo);
  }

  doc.save(`Rekapan_Per_Tahun_SMK_Sabilillah_${endCode}.pdf`);
}
