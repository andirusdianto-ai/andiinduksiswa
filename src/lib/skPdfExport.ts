import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { SkDocument, SkLampiranRow } from '../types/induk';
import {
  loadKopEnabled,
  loadKopImage,
  loadStempelEnabled,
  loadStempelImage,
  loadTtdEnabled,
  loadTtdImage,
} from './skAssets';
import { SK_BIDANG_META } from './skTemplates';

// Indonesian F4 / Folio paper dimensions in millimeters
const F4_WIDTH_MM = 215;
const F4_HEIGHT_MM = 330;

export interface SkPdfInput {
  templateKey?: string;
  nomorSk: string;
  judul: string;
  tentang: string;
  periode: string;
  namaSekolah: string;
  namaYayasan: string;
  alamatSekolah: string;
  tempatDitetapkan: string;
  tanggalDitetapkan: string;
  jabatanPenandatangan: string;
  namaPenandatangan: string;
  nipPenandatangan: string;
  menimbang: string;
  mengingat: string;
  memperhatikan: string;
  menetapkan: string;
  tembusan: string;
  lampiranTitle: string;
  lampiranRows: SkLampiranRow[];
  lampiran2Title?: string;
  lampiran2Rows?: SkLampiranRow[];
  kopImageDataUrl?: string | null;
  ttdImageDataUrl?: string | null;
  stempelImageDataUrl?: string | null;
}

function splitLines(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

function resolveKopImage(override?: string | null): string | null {
  if (override !== undefined) return override;
  if (!loadKopEnabled()) return null;
  return loadKopImage();
}

function resolveTtdImage(override?: string | null): string | null {
  if (override !== undefined) return override;
  if (!loadTtdEnabled()) return null;
  return loadTtdImage();
}

function resolveStempelImage(override?: string | null): string | null {
  if (override !== undefined) return override;
  if (!loadStempelEnabled()) return null;
  return loadStempelImage();
}

function drawImageFitted(
  doc: jsPDF,
  dataUrl: string,
  boxX: number,
  boxY: number,
  maxW: number,
  maxH: number,
  align: 'left' | 'center' = 'center'
): void {
  try {
    const props = doc.getImageProperties(dataUrl);
    if (!props.width || !props.height) return;
    const ratio = props.height / props.width;
    let w = maxW;
    let h = w * ratio;
    if (h > maxH) {
      h = maxH;
      w = h / ratio;
    }
    const x = align === 'center' ? boxX + (maxW - w) / 2 : boxX;
    const y = boxY + (maxH - h) / 2;
    const fmt = dataUrl.startsWith('data:image/jpeg') ? 'JPEG' : 'PNG';
    doc.addImage(dataUrl, fmt, x, y, w, h);
  } catch {
    // Ignore undecodable image safely
  }
}

function drawKopHeader(
  doc: jsPDF,
  sk: Pick<SkPdfInput, 'namaYayasan' | 'namaSekolah' | 'alamatSekolah'>,
  kopImage: string | null,
  pageW: number,
  marginL: number,
  marginR: number
): number {
  const contentW = pageW - marginL - marginR;
  let y = 12;

  if (kopImage) {
    try {
      const props = doc.getImageProperties(kopImage);
      const ratio = props.height / props.width;
      let imgW = contentW;
      let imgH = imgW * ratio;
      if (imgH > 44) {
        imgH = 44;
        imgW = imgH / ratio;
      }
      const x = marginL + (contentW - imgW) / 2;
      const fmt = kopImage.startsWith('data:image/png') ? 'PNG' : 'JPEG';
      doc.addImage(kopImage, fmt, x, y, imgW, imgH);
      return y + imgH + 7;
    } catch {
      // Fallback to text Kop Surat if image cannot be decoded
    }
  }

  const isYayasanSabilillahHeader =
    sk.namaYayasan.trim().toUpperCase().includes('SABILILLAH') &&
    sk.alamatSekolah.includes('\n');

  y = 17;
  if (isYayasanSabilillahHeader) {
    doc.setFont('times', 'bold');
    doc.setFontSize(17.5);
    doc.setTextColor(30, 58, 95);
    doc.text(sk.namaYayasan.toUpperCase(), pageW / 2, y, { align: 'center' });
    y += 5.5;

    const rawLines = splitLines(sk.alamatSekolah);
    rawLines.forEach((line, idx) => {
      if (idx === 0) {
        doc.setFont('times', 'bold');
        doc.setFontSize(10.5);
        doc.setTextColor(30, 58, 95);
        doc.text(line, pageW / 2, y, { align: 'center' });
        y += 4.3;
      } else if (idx === 1) {
        doc.setFont('times', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(30, 58, 95);
        doc.text(line, pageW / 2, y, { align: 'center' });
        y += 4;
      } else {
        doc.setFont('times', 'italic');
        doc.setFontSize(8.8);
        doc.setTextColor(30, 58, 95);
        const wrapped = doc.splitTextToSize(line, contentW - 8);
        doc.text(wrapped, pageW / 2, y, { align: 'center' });
        y += wrapped.length * 4 + 1.2;
      }
    });
  } else {
    if (sk.namaYayasan.trim()) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(30, 41, 59);
      doc.text(sk.namaYayasan.toUpperCase(), pageW / 2, y, { align: 'center' });
      y += 5.5;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(15, 23, 42);
    doc.text(sk.namaSekolah.toUpperCase(), pageW / 2, y, { align: 'center' });
    y += 5.2;

    if (sk.alamatSekolah.trim()) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.8);
      doc.setTextColor(71, 85, 105);
      const addrLines = splitLines(sk.alamatSekolah).flatMap((line) =>
        doc.splitTextToSize(line, contentW - 10)
      );
      doc.text(addrLines, pageW / 2, y, { align: 'center' });
      y += addrLines.length * 4 + 1.5;
    }
  }

  // Double rule under Kop
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.75);
  doc.line(marginL, y, pageW - marginR, y);
  doc.setLineWidth(0.25);
  doc.line(marginL, y + 1.3, pageW - marginR, y + 1.3);
  return y + 9;
}

function drawSignatureBlock(params: {
  doc: jsPDF;
  sk: SkPdfInput;
  sigX: number;
  startY: number;
  font: 'times' | 'helvetica';
  ttdImage: string | null;
  stempelImage: string | null;
  compactDateLabel?: boolean;
}): number {
  const { doc, sk, sigX, startY, font, ttdImage, stempelImage, compactDateLabel } = params;
  let y = startY;
  const labelW = 26;

  doc.setFont(font, 'normal');
  doc.setFontSize(font === 'times' ? 10.5 : 9.5);
  doc.setTextColor(15, 23, 42);

  doc.text('Ditetapkan di', sigX, y);
  doc.text(`: ${sk.tempatDitetapkan}`, sigX + labelW, y);
  y += 4.6;

  doc.text(compactDateLabel ? 'Tanggal' : 'Pada tanggal', sigX, y);
  doc.text(`: ${sk.tanggalDitetapkan}`, sigX + labelW, y);
  y += 5;

  doc.setFont(font, 'bold');
  doc.text(`${sk.jabatanPenandatangan}`, sigX, y);
  const sigGapTop = y + 1.5;
  const sigGapHeight = 20;

  // Draw stamp slightly overlapping left of the signature space
  if (stempelImage) {
    drawImageFitted(doc, stempelImage, sigX - 18, sigGapTop - 5, 34, 34, 'center');
  }

  // Draw signature neatly above the signatory's name
  if (ttdImage) {
    drawImageFitted(doc, ttdImage, sigX, sigGapTop, 52, 20, 'left');
  }

  y = sigGapTop + sigGapHeight + 2;

  const signerName = sk.namaPenandatangan || '_______________________';
  doc.setFont(font, 'bold');
  doc.text(signerName, sigX, y);
  const signerW = doc.getTextWidth(signerName);
  doc.setLineWidth(0.3);
  doc.line(sigX, y + 0.8, sigX + signerW, y + 0.8);

  if (sk.nipPenandatangan.trim()) {
    y += 4.5;
    doc.setFont(font, 'normal');
    doc.setFontSize(font === 'times' ? 9.5 : 9);
    doc.text(sk.nipPenandatangan.trim(), sigX, y);
  }

  return y;
}

function renderLampiranSheet(params: {
  doc: jsPDF;
  sk: SkPdfInput;
  labelRoman: 'I' | 'II';
  titleText: string;
  rows: SkLampiranRow[];
  pageW: number;
  pageH: number;
  marginL: number;
  marginR: number;
  sigX: number;
  ttdImage: string | null;
  stempelImage: string | null;
}): void {
  const {
    doc,
    sk,
    labelRoman,
    titleText,
    rows,
    pageW,
    pageH,
    marginL,
    marginR,
    sigX,
    ttdImage,
    stempelImage,
  } = params;
  const contentW = pageW - marginL - marginR;
  doc.addPage([pageW, pageH], 'portrait');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `LAMPIRAN ${labelRoman} : SURAT KEPUTUSAN ${sk.jabatanPenandatangan.toUpperCase()} ${sk.namaSekolah.toUpperCase()}`,
    marginL,
    17
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Nomor   : ${sk.nomorSk}`, marginL, 21.5);
  doc.text(`Tanggal : ${sk.tanggalDitetapkan}`, marginL, 26);
  doc.text(`Periode : ${sk.periode}`, marginL, 30.5);

  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.45);
  doc.line(marginL, 33.5, pageW - marginR, 33.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  const titleLines = doc.splitTextToSize(titleText.toUpperCase(), contentW);
  doc.text(titleLines, pageW / 2, 41, { align: 'center' });
  const tableStartY = 41 + titleLines.length * 4.8 + 3.5;

  const headRow =
    labelRoman === 'I'
      ? [['NO', 'NAMA / AGENDA', 'NIP / NIY / WAKTU', 'JABATAN / PERAN', 'KETERANGAN / TUGAS / JTM']]
      : [['NO', 'KOMPONEN / TAHAPAN', 'WAKTU / TARGET', 'PENANGGUNG JAWAB', 'URAIAN TUGAS / KETENTUAN']];

  const bodyRows: (string | number)[][] =
    rows.length > 0
      ? rows.map((row, idx) => [
          idx + 1,
          row.nama || '-',
          row.nipNiy || '-',
          row.jabatan || '-',
          row.keterangan || '-',
        ])
      : [
          [1, '', '', '', ''],
          [2, '', '', '', ''],
          [3, '', '', '', ''],
          [4, '', '', '', ''],
          [5, '', '', '', ''],
        ];

  autoTable(doc, {
    startY: tableStartY,
    head: headRow,
    body: bodyRows,
    styles: {
      fontSize: 8.8,
      cellPadding: 3.2,
      minCellHeight: rows.length > 0 ? 7.5 : 10.5,
      lineColor: [148, 163, 184],
      lineWidth: 0.25,
      textColor: [15, 23, 42],
      valign: 'middle',
    },
    headStyles: {
      fillColor: labelRoman === 'I' ? [15, 118, 110] : [30, 64, 175],
      textColor: [255, 255, 255],
      halign: 'center',
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 11 },
    },
    margin: { left: marginL, right: marginR },
  });

  const afterTableY =
    ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 120) + 12;
  let sigY = afterTableY;
  if (sigY > pageH - 52) {
    doc.addPage([pageW, pageH], 'portrait');
    sigY = 24;
  }

  drawSignatureBlock({
    doc,
    sk,
    sigX,
    startY: sigY,
    font: sk.templateKey === 'pengangkatan_kepala_sekolah_yayasan' ? 'times' : 'helvetica',
    ttdImage,
    stempelImage,
    compactDateLabel: sk.templateKey === 'pengangkatan_kepala_sekolah_yayasan',
  });
}

export function exportSkToPDF(sk: SkPdfInput): void {
  // F4 / Folio Indonesia: 215mm × 330mm
  const pageW = F4_WIDTH_MM;
  const pageH = F4_HEIGHT_MM;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [pageW, pageH] });
  const marginL = 20;
  const marginR = 20;
  const contentW = pageW - marginL - marginR;
  const maxBodyY = pageH - 22;
  const sigX = pageW - marginR - 68;

  const kopImage = resolveKopImage(sk.kopImageDataUrl);
  const ttdImage = resolveTtdImage(sk.ttdImageDataUrl);
  const stempelImage = resolveStempelImage(sk.stempelImageDataUrl);

  // Page 1: Surat Keputusan Resmi (F4)
  let y = drawKopHeader(doc, sk, kopImage, pageW, marginL, marginR);

  const isYayasanFormat = sk.templateKey === 'pengangkatan_kepala_sekolah_yayasan';

  if (isYayasanFormat) {
    doc.setFont('times', 'bold');
    doc.setFontSize(12.5);
    doc.setTextColor(15, 23, 42);
    const headTitle = 'SURAT KEPUTUSAN';
    doc.text(headTitle, pageW / 2, y, { align: 'center' });
    const titleW = doc.getTextWidth(headTitle);
    doc.setLineWidth(0.4);
    doc.line((pageW - titleW) / 2, y + 0.8, (pageW + titleW) / 2, y + 0.8);
    y += 5;

    doc.setFont('times', 'normal');
    doc.setFontSize(10.5);
    doc.text(`Nomor : ${sk.nomorSk}`, pageW / 2, y, { align: 'center' });
    y += 7.5;

    doc.text('Tentang', pageW / 2, y, { align: 'center' });
    y += 5;

    doc.setFont('times', 'bold');
    doc.setFontSize(11);
    const tentangLines = doc.splitTextToSize(sk.tentang.toUpperCase(), contentW - 8);
    doc.text(tentangLines, pageW / 2, y, { align: 'center' });
    y += tentangLines.length * 4.9 + 5.5;

    doc.setFont('times', 'italic');
    doc.setFontSize(10);
    doc.text('Bismillaahirrohmaanirrohiim', marginL, y);
    y += 5.5;

    const labelW = 28;
    const colonX = marginL + labelW;
    const bodyX = colonX + 4;
    const bodyW = contentW - labelW - 4;

    const renderNumberedLines = (lines: string[], forceNumbered: boolean) => {
      lines.forEach((rawLine, idx) => {
        const numMatch = rawLine.match(/^(\d+\.|[a-z]\.)\s*/i);
        const marker = numMatch ? numMatch[1] : forceNumbered ? `${idx + 1}.` : '';
        const textOnly = numMatch ? rawLine.slice(numMatch[0].length) : rawLine;
        const textX = marker ? bodyX + 5.5 : bodyX;
        const wrapW = marker ? bodyW - 5.5 : bodyW;
        const wrapped = doc.splitTextToSize(textOnly, wrapW);
        const needed = wrapped.length * 4.5 + 1.2;
        if (y + needed > maxBodyY) {
          doc.addPage([pageW, pageH], 'portrait');
          y = 20;
        }
        doc.setFont('times', 'normal');
        doc.setFontSize(10.5);
        if (marker) doc.text(marker, bodyX, y);
        doc.text(wrapped, textX, y);
        y += needed;
      });
    };

    const renderYayasanSection = (label: string, lines: string[], forceNumbered = false) => {
      if (lines.length === 0) return;
      if (y > maxBodyY - 14) {
        doc.addPage([pageW, pageH], 'portrait');
        y = 20;
      }
      doc.setFont('times', 'normal');
      doc.setFontSize(10.5);
      doc.text(label, marginL, y);
      doc.text(':', colonX, y);
      renderNumberedLines(lines, forceNumbered);
      y += 2.8;
    };

    renderYayasanSection('Menimbang', splitLines(sk.menimbang), false);
    renderYayasanSection('Mengingat', splitLines(sk.mengingat), true);
    if (sk.memperhatikan.trim()) {
      renderYayasanSection('Memperhatikan', splitLines(sk.memperhatikan), false);
    }

    y += 1.8;
    if (y > maxBodyY - 24) {
      doc.addPage([pageW, pageH], 'portrait');
      y = 20;
    }
    doc.setFont('times', 'normal');
    doc.setFontSize(10.5);
    const pengantar = `Maka dengan ini atas nama Pengurus ${
      sk.namaYayasan ? sk.namaYayasan.replace(/^YAYASAN/i, 'Yayasan') : 'Yayasan'
    }, memutuskan dan menetapkan :`;
    const pengantarLines = doc.splitTextToSize(pengantar, contentW);
    doc.text(pengantarLines, marginL, y);
    y += pengantarLines.length * 4.6 + 3;

    // Parse Pertama / Kedua blocks with neat hanging indents and aligned biodata
    const lines = splitLines(sk.menetapkan);
    let inDiktum = false;
    lines.forEach((line) => {
      if (/^(Pertama|Kedua|Ketiga|Keempat|Kelima)\s*:?$/i.test(line)) {
        if (inDiktum) y += 2.8;
        if (y > maxBodyY - 16) {
          doc.addPage([pageW, pageH], 'portrait');
          y = 20;
        }
        const label = line.replace(/\s*:?$/, '');
        doc.setFont('times', 'bold');
        doc.setFontSize(10.5);
        doc.text(label, marginL, y);
        doc.setFont('times', 'normal');
        doc.text(':', colonX, y);
        inDiktum = true;
        return;
      }

      const bioMatch = line.match(
        /^(Nama|Tempat,\s*Tanggal\s*Lahir|Alamat|Pendidikan\s*Akhir|Tempat\s*Bertugas|Tugas\s*Tambahan|NIP\/?NIY|Jabatan)\s*:\s*(.+)$/i
      );
      if (bioMatch) {
        const key = bioMatch[1].trim();
        const val = bioMatch[2].trim();
        const bioX = bodyX + 5.5;
        const bioColonX = bioX + 41;
        const valW = pageW - marginR - (bioColonX + 4);
        const valLines = doc.splitTextToSize(val, valW);
        const needed = valLines.length * 4.5 + 0.8;
        if (y + needed > maxBodyY) {
          doc.addPage([pageW, pageH], 'portrait');
          y = 20;
        }
        doc.setFont('times', 'normal');
        doc.setFontSize(10.5);
        doc.text(key, bioX, y);
        doc.text(':', bioColonX, y);
        if (/^nama$/i.test(key)) doc.setFont('times', 'bold');
        doc.text(valLines, bioColonX + 4, y);
        doc.setFont('times', 'normal');
        y += needed;
        return;
      }

      const numMatch = line.match(/^(\d+\.)\s*/);
      const marker = numMatch ? numMatch[1] : '';
      const textOnly = numMatch ? line.slice(numMatch[0].length) : line;
      const textX = marker ? bodyX + 5.5 : bodyX;
      const wrapW = marker ? bodyW - 5.5 : bodyW;
      const wrapped = doc.splitTextToSize(textOnly, wrapW);
      const needed = wrapped.length * 4.5 + 1.4;
      if (y + needed > maxBodyY) {
        doc.addPage([pageW, pageH], 'portrait');
        y = 20;
      }
      doc.setFont('times', 'normal');
      doc.setFontSize(10.5);
      if (marker) doc.text(marker, bodyX, y);
      doc.text(wrapped, textX, y);
      y += needed;
    });

    // Signature block with clean normal gap
    y += 9;
    if (y > pageH - 68) {
      doc.addPage([pageW, pageH], 'portrait');
      y = 24;
    }
    const afterSigY = drawSignatureBlock({
      doc,
      sk,
      sigX,
      startY: y,
      font: 'times',
      ttdImage,
      stempelImage,
      compactDateLabel: true,
    });

    // Tembusan directly below signature with normal comfortable spacing
    const tembusanLines = splitLines(sk.tembusan);
    if (tembusanLines.length > 0) {
      y = afterSigY + 8;
      if (y > pageH - 28) {
        doc.addPage([pageW, pageH], 'portrait');
        y = 20;
      }
      doc.setFont('times', 'normal');
      doc.setFontSize(9.8);
      const tHead = 'Tembusan disampaikan kepada Yth :';
      doc.text(tHead, marginL, y);
      doc.setLineWidth(0.25);
      doc.line(marginL, y + 0.7, marginL + doc.getTextWidth(tHead), y + 0.7);
      y += 4.6;
      tembusanLines.forEach((line, idx) => {
        const wrapped = doc.splitTextToSize(line, contentW - 8);
        if (y + wrapped.length * 4.2 > maxBodyY) {
          doc.addPage([pageW, pageH], 'portrait');
          y = 20;
        }
        doc.text(`${idx + 1}.`, marginL + 2, y);
        doc.text(wrapped, marginL + 7.5, y);
        y += wrapped.length * 4.2 + 0.5;
      });
    }
  } else {
    // Standard school SK format (F4, neat typography & normal spacing)
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    const stdTitle = `SURAT KEPUTUSAN ${sk.jabatanPenandatangan.toUpperCase()}`;
    doc.text(stdTitle, pageW / 2, y, { align: 'center' });
    doc.setLineWidth(0.35);
    const stdTitleW = doc.getTextWidth(stdTitle);
    doc.line((pageW - stdTitleW) / 2, y + 0.8, (pageW + stdTitleW) / 2, y + 0.8);
    y += 5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.text(`Nomor : ${sk.nomorSk}`, pageW / 2, y, { align: 'center' });
    y += 6.5;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('TENTANG', pageW / 2, y, { align: 'center' });
    y += 5;

    const tentangLines = doc.splitTextToSize(sk.tentang.toUpperCase(), contentW - 14);
    doc.text(tentangLines, pageW / 2, y, { align: 'center' });
    y += tentangLines.length * 4.7 + 2;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(`Periode : ${sk.periode}`, pageW / 2, y, { align: 'center' });
    y += 7;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text(
      `${sk.jabatanPenandatangan.toUpperCase()} ${sk.namaSekolah.toUpperCase()},`,
      marginL,
      y
    );
    y += 6;

    const labelW = 30;
    const colonX = marginL + labelW;
    const bodyX = colonX + 4;
    const bodyW = contentW - labelW - 4;

    const renderSection = (label: string, lines: string[], forceNumbered = false) => {
      if (lines.length === 0) return;
      if (y > maxBodyY - 14) {
        doc.addPage([pageW, pageH], 'portrait');
        y = 20;
      }

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.2);
      doc.setTextColor(15, 23, 42);
      doc.text(label, marginL, y);
      doc.text(':', colonX, y);

      lines.forEach((rawLine, idx) => {
        const numMatch = rawLine.match(/^(\d+\.|[a-z]\.)\s*/i);
        const marker = numMatch ? numMatch[1] : forceNumbered ? `${idx + 1}.` : '';
        const textOnly = numMatch ? rawLine.slice(numMatch[0].length) : rawLine;
        const textX = marker ? bodyX + 5.5 : bodyX;
        const wrapW = marker ? bodyW - 5.5 : bodyW;
        const wrapped = doc.splitTextToSize(textOnly, wrapW);
        const needed = wrapped.length * 4.3 + 1.4;
        if (y + needed > maxBodyY) {
          doc.addPage([pageW, pageH], 'portrait');
          y = 20;
        }
        if (marker) doc.text(marker, bodyX, y);
        doc.text(wrapped, textX, y);
        y += needed;
      });
      y += 2.2;
    };

    renderSection('Menimbang', splitLines(sk.menimbang), false);
    renderSection('Mengingat', splitLines(sk.mengingat), true);
    if (sk.memperhatikan.trim()) {
      renderSection('Memperhatikan', splitLines(sk.memperhatikan), false);
    }

    if (y > maxBodyY - 22) {
      doc.addPage([pageW, pageH], 'portrait');
      y = 20;
    }
    y += 2;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('MEMUTUSKAN', pageW / 2, y, { align: 'center' });
    y += 6;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.2);
    doc.text('Menetapkan', marginL, y);
    doc.text(':', colonX, y);

    splitLines(sk.menetapkan).forEach((line) => {
      const wrapped = doc.splitTextToSize(line, bodyW);
      const needed = wrapped.length * 4.3 + 1.8;
      if (y + needed > maxBodyY) {
        doc.addPage([pageW, pageH], 'portrait');
        y = 20;
      }
      doc.text(wrapped, bodyX, y);
      y += needed;
    });

    // Signature block with clean normal gap
    y += 9;
    if (y > pageH - 68) {
      doc.addPage([pageW, pageH], 'portrait');
      y = 24;
    }
    const afterSigY = drawSignatureBlock({
      doc,
      sk,
      sigX,
      startY: y,
      font: 'helvetica',
      ttdImage,
      stempelImage,
      compactDateLabel: false,
    });

    // Tembusan directly below signature with normal spacing
    const tembusanLines = splitLines(sk.tembusan);
    if (tembusanLines.length > 0) {
      y = afterSigY + 8;
      if (y > pageH - 28) {
        doc.addPage([pageW, pageH], 'portrait');
        y = 20;
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.8);
      doc.text('Tembusan disampaikan kepada Yth :', marginL, y);
      y += 4.2;
      doc.setFont('helvetica', 'normal');
      tembusanLines.forEach((line, idx) => {
        const wrapped = doc.splitTextToSize(line, contentW - 8);
        if (y + wrapped.length * 4 > maxBodyY) {
          doc.addPage([pageW, pageH], 'portrait');
          y = 20;
        }
        doc.text(`${idx + 1}.`, marginL + 2, y);
        doc.text(wrapped, marginL + 7.5, y);
        y += wrapped.length * 4 + 0.5;
      });
    }
  }

  // Lembar Lampiran I (F4)
  renderLampiranSheet({
    doc,
    sk,
    labelRoman: 'I',
    titleText: sk.lampiranTitle || `DAFTAR PERSONALIA / SUSUNAN ${sk.judul}`,
    rows: sk.lampiranRows,
    pageW,
    pageH,
    marginL,
    marginR,
    sigX,
    ttdImage,
    stempelImage,
  });

  // Lembar Lampiran II (F4)
  renderLampiranSheet({
    doc,
    sk,
    labelRoman: 'II',
    titleText: sk.lampiran2Title || `URAIAN TUGAS, JADWAL & KETENTUAN TEKNIS — ${sk.judul}`,
    rows: sk.lampiran2Rows ?? [],
    pageW,
    pageH,
    marginL,
    marginR,
    sigX,
    ttdImage,
    stempelImage,
  });

  const safeSlug = sk.judul
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  const safePeriode = sk.periode.replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 24);
  doc.save(`SK_F4_${safePeriode}_${safeSlug || 'dokumen'}.pdf`);
}

export function exportSkDaftarArsipPDF(params: {
  docs: SkDocument[];
  periodeLabel: string;
  kopImageDataUrl?: string | null;
}): void {
  const { docs, periodeLabel, kopImageDataUrl } = params;
  // F4 Landscape: 330mm × 215mm
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [330, 215] });
  const pageW = 330;
  const marginL = 16;
  const marginR = 16;
  const kopImage = resolveKopImage(kopImageDataUrl);

  let y = drawKopHeader(
    doc,
    {
      namaYayasan: '',
      namaSekolah: 'SMK Sabilillah',
      alamatSekolah: 'Rekapitulasi Arsip Surat Keputusan (SK) Kepala Sekolah / Yayasan',
    },
    kopImage,
    pageW,
    marginL,
    marginR
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12.5);
  doc.setTextColor(15, 23, 42);
  doc.text('DAFTAR ARSIP SURAT KEPUTUSAN (SK)', pageW / 2, y, { align: 'center' });
  y += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(71, 85, 105);
  doc.text(`Periode: ${periodeLabel}   |   Total Arsip: ${docs.length} SK`, pageW / 2, y, {
    align: 'center',
  });

  autoTable(doc, {
    startY: y + 5,
    head: [['NO', 'NOMOR SK', 'JUDUL / PERIHAL SK', 'BIDANG', 'PERIODE / SEMESTER', 'PENANDATANGAN', 'STATUS']],
    body: docs.length > 0
      ? docs.map((d, idx) => [
          idx + 1,
          d.nomorSk,
          d.judul,
          SK_BIDANG_META[d.bidang].shortLabel,
          d.periode,
          d.jabatanPenandatangan,
          d.status === 'diterbitkan' ? 'Diterbitkan' : 'Draf',
        ])
      : [[1, '-', 'Belum ada dokumen SK tersimpan untuk filter ini', '-', '-', '-', '-']],
    styles: {
      fontSize: 8.5,
      cellPadding: 2.8,
      lineColor: [148, 163, 184],
      lineWidth: 0.25,
      textColor: [15, 23, 42],
    },
    headStyles: {
      fillColor: [15, 118, 110],
      textColor: [255, 255, 255],
      halign: 'center',
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      6: { halign: 'center', cellWidth: 26 },
    },
    margin: { left: marginL, right: marginR },
  });

  doc.save(`Daftar_Arsip_SK_F4_${periodeLabel.replace(/[^a-zA-Z0-9]+/g, '_')}.pdf`);
}
