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
  formatShortDateID,
  formatYearLabel,
  SCHOOL_NAME,
} from './constants';
import { detectDuplicates } from './duplicates';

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
  dupMap: ReturnType<typeof detectDuplicates>['byId']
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
      const flags: string[] = [];
      if (info?.isDuplicateNisin) {
        const nos = info.otherNisinMatches.map((m) => m.no).join(', ');
        flags.push(`NO. INDUK SAMA (x${info.nisinCount})${nos ? `\ndgn No. ${nos}` : ''}`);
      }
      if (info?.isDuplicateNisn) {
        const nos = info.otherNisnMatches.map((m) => m.no).join(', ');
        flags.push(`NISN SAMA${nos ? ` (No. ${nos})` : ''}`);
      }
      if (info?.isDuplicateName) flags.push(`NAMA SAMA (x${info.nameCount})`);
      return [
        s.no,
        s.keteranganAwal,
        s.namaLengkap,
        s.jk,
        s.nisn,
        s.kelas,
        s.noUrutSiswa,
        s.kodeJurusan,
        s.kompetensiDasar,
        s.nisin,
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
        if (data.column.index === 1) {
          data.cell.styles.fillColor = rgbForStatus(rowStudent.keteranganAwal);
          data.cell.styles.textColor = textRgbForStatus(rowStudent.keteranganAwal);
          data.cell.styles.halign = 'center';
          data.cell.styles.fontStyle = 'bold';
        }
        if (data.column.index === 10) {
          data.cell.styles.halign = 'center';
          if (info?.isAnyDuplicate) {
            data.cell.styles.fillColor = [254, 243, 199];
            data.cell.styles.textColor = [146, 64, 14];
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
    doc.setFontSize(8);
    doc.setTextColor(51, 65, 85);
    doc.text('Mengetahui,', 218, finalY + 11);
    doc.text('Kepala Sekolah / Pengelola Induk', 218, finalY + 15);
    doc.text('( ........................................... )', 218, finalY + 30);
  }
}

export function exportBukuIndukPDF(
  students: Student[],
  tahunCode: string,
  filterSummary: string,
  allYearStudents?: Student[]
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const label = formatYearLabel(tahunCode);
  const dup = detectDuplicates(allYearStudents ?? students);
  const printedAt = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());

  renderIndukTableOnCurrentPage(
    doc,
    formatIndukHeading(tahunCode).toUpperCase(),
    `Tahun Ajaran ${label}   |   Filter: ${filterSummary}   |   Dicetak: ${printedAt}`,
    students,
    dup.byId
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
}): void {
  const { allYearStudents, targetStudents, tahunCode, mode, suffix } = params;
  if (targetStudents.length === 0) return;

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const label = formatYearLabel(tahunCode);
  const dup = detectDuplicates(allYearStudents);
  const printedAt = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  if (mode === 'single') {
    renderIndukTableOnCurrentPage(
      doc,
      `${formatIndukHeading(tahunCode).toUpperCase()} — ${suffix.toUpperCase()}`,
      `Tahun Ajaran ${label}   |   Cetak: ${printedAt}`,
      targetStudents,
      dup.byId
    );
  } else {
    const groups = new Map<string, Student[]>();
    for (const s of targetStudents) {
      const key =
        mode === 'per_jurusan'
          ? `Jurusan ${s.jurusan}`
          : `${s.jurusan} — Kelas ${s.tingkat} (${s.kelas})`;
      const list = groups.get(key) ?? [];
      list.push(s);
      groups.set(key, list);
    }

    const sortedKeys = Array.from(groups.keys()).sort();
    sortedKeys.forEach((groupTitle, idx) => {
      if (idx > 0) doc.addPage();
      const rows = groups.get(groupTitle) ?? [];
      renderIndukTableOnCurrentPage(
        doc,
        `${formatIndukHeading(tahunCode).toUpperCase()} — ${groupTitle}`,
        `Tahun Ajaran ${label}   |   Halaman Kelompok ${idx + 1}/${sortedKeys.length}   |   Dicetak: ${printedAt}`,
        rows,
        dup.byId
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
}): void {
  const { tahunCode, students, activities, recaps } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const label = formatYearLabel(tahunCode);

  // Header band
  doc.setFillColor(30, 64, 175);
  doc.rect(0, 0, 210, 26, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(255, 255, 255);
  doc.text(`REKAPAN TAHUNAN & RIWAYAT — ${SCHOOL_NAME.toUpperCase()}`, 14, 12);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    `Tahun Ajaran ${label}   |   Jurusan: DKV, KPR, TSM   |   Kelas: 1 (X), 2 (XI), 3 (XII)`,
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

  const majors: Jurusan[] = ['TSM', 'DKV', 'KPR'];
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
    head: [['Keterangan Status', 'TSM', 'DKV', 'KPR', 'Total', 'Persentase']],
    body: statuses.map((st) => {
      const list = students.filter((s) => s.keteranganAkhir === st);
      const pct = students.length > 0 ? `${Math.round((list.length / students.length) * 100)}%` : '0%';
      return [
        st === '0' ? '0 (Belum Ditetapkan)' : st,
        list.filter((s) => s.jurusan === 'TSM').length,
        list.filter((s) => s.jurusan === 'DKV').length,
        list.filter((s) => s.jurusan === 'KPR').length,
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

  doc.save(`Rekapan_Tahunan_Induk_${tahunCode}.pdf`);
}

export function exportStudentTimelinePDF(
  student: Student,
  activities: ActivityLog[]
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  doc.setFillColor(30, 64, 175);
  doc.rect(0, 0, 210, 24, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(255, 255, 255);
  doc.text('RIWAYAT AKTIVITAS & PROFIL BUKU INDUK SISWA', 14, 11);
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
            a.recordedByName,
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

export function exportDashboard3TahunPDF(params: {
  rows: ThreeYearSummaryRow[];
  jurusanFilter: string;
}): void {
  const { rows, jurusanFilter } = params;
  if (rows.length === 0) return;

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
  doc.text(`DASHBOARD DATA SISWA 3 TAHUN TERAKHIR — ${SCHOOL_NAME.toUpperCase()}`, 14, 11);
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
  if (finalY < 170) {
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    doc.text('Mengetahui,', 224, finalY + 12);
    doc.text(`Kepala ${SCHOOL_NAME}`, 224, finalY + 16);
    doc.text('( ........................................... )', 224, finalY + 32);
  }

  const safeJur = jurusanFilter.replace(/[^a-zA-Z0-9]+/g, '_');
  doc.save(`Dashboard_3_Tahun_SMK_Sabilillah_${rows[rows.length - 1].tahunCode}_${safeJur}.pdf`);
}

