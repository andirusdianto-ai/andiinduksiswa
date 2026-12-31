import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Download,
  FileDown,
  FileSpreadsheet,
  Printer,
  Upload,
  X,
} from 'lucide-react';
import type { Jurusan, Student, Tingkat } from '../types/induk';
import {
  formatYearLabel,
  JURUSAN_OPTIONS,
  TINGKAT_OPTIONS,
} from '../lib/constants';
import { detectDuplicates } from '../lib/duplicates';
import {
  downloadImportTemplate,
  exportStudentsToCSV,
  exportStudentsToExcel,
  parseImportFile,
  type ParsedImportRow,
} from '../lib/excelIo';
import type { StudentFormInput } from '../lib/firestoreService';
import {
  exportBukuIndukGroupedPDF,
  type PdfGroupMode,
  type PdfMasterInfo,
} from '../lib/pdfExport';

interface ImportExportModalProps {
  open: boolean;
  initialTab?: 'export' | 'import';
  tahunCode: string;
  yearStudents: Student[];
  selectedIds?: string[];
  defaultOnlySelected?: boolean;
  masterInfo?: PdfMasterInfo;
  onClose: () => void;
  onBulkImport: (rows: StudentFormInput[]) => Promise<number>;
}

export function ImportExportModal({
  open,
  initialTab = 'export',
  tahunCode,
  yearStudents,
  selectedIds = [],
  defaultOnlySelected = false,
  masterInfo,
  onClose,
  onBulkImport,
}: ImportExportModalProps) {
  const [tab, setTab] = useState<'export' | 'import'>(initialTab);
  const [onlySelected, setOnlySelected] = useState(
    defaultOnlySelected && selectedIds.length > 0
  );
  const [prevOpen, setPrevOpen] = useState(open);

  // Sync tab & selection scope when reopened
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setTab(initialTab);
      setOnlySelected(defaultOnlySelected && selectedIds.length > 0);
    }
  }

  // Export options
  const [expJurusan, setExpJurusan] = useState<Jurusan | 'ALL'>('ALL');
  const [expTingkat, setExpTingkat] = useState<Tingkat | 'ALL'>('ALL');
  const [groupMode, setGroupMode] = useState<PdfGroupMode>('per_kelas');

  // Import state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [fileName, setFileName] = useState('');
  const [parsedRows, setParsedRows] = useState<ParsedImportRow[]>([]);
  const [skipDuplicateNames, setSkipDuplicateNames] = useState(true);
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importResult, setImportResult] = useState<string | null>(null);

  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const selectedStudentsCount = useMemo(
    () => yearStudents.filter((s) => selectedIdSet.has(s.id)).length,
    [yearStudents, selectedIdSet]
  );

  const exportTarget = useMemo(() => {
    if (onlySelected && selectedStudentsCount > 0) {
      return yearStudents.filter((s) => selectedIdSet.has(s.id));
    }
    return yearStudents.filter((s) => {
      if (expJurusan !== 'ALL' && s.jurusan !== expJurusan) return false;
      if (expTingkat !== 'ALL' && s.tingkat !== expTingkat) return false;
      return true;
    });
  }, [yearStudents, expJurusan, expTingkat, onlySelected, selectedIdSet, selectedStudentsCount]);

  const exportDupSummary = useMemo(
    () => detectDuplicates(yearStudents),
    [yearStudents]
  );

  const exportTargetDupCount = useMemo(() => {
    return exportTarget.filter((s) => exportDupSummary.byId.get(s.id)?.isAnyDuplicate).length;
  }, [exportTarget, exportDupSummary]);

  const exportSuffix = useMemo(() => {
    const mPart =
      groupMode === 'per_kelas'
        ? 'PerKelas'
        : groupMode === 'per_jurusan'
          ? 'PerJurusan'
          : 'Gabung';
    if (onlySelected && selectedStudentsCount > 0) {
      return `Tercentang_${selectedStudentsCount}_${mPart}`;
    }
    const jPart = expJurusan === 'ALL' ? 'SemuaJurusan' : expJurusan;
    const tPart = expTingkat === 'ALL' ? 'SemuaKelas' : `Kelas${expTingkat}`;
    return `${jPart}_${tPart}_${mPart}`;
  }, [expJurusan, expTingkat, groupMode, onlySelected, selectedStudentsCount]);

  const validImportRows = useMemo(() => {
    return parsedRows.filter((r) => {
      if (r.errors.length > 0) return false;
      const isRowDup =
        r.duplicateNameExisting ||
        r.duplicateNameInFile ||
        r.duplicateNisnExisting ||
        r.duplicateNisnInFile ||
        r.duplicateNisinExisting ||
        r.duplicateNisinInFile;
      if (skipDuplicateNames && isRowDup) return false;
      return true;
    });
  }, [parsedRows, skipDuplicateNames]);

  const dupImportCount = useMemo(
    () =>
      parsedRows.filter(
        (r) =>
          r.duplicateNameExisting ||
          r.duplicateNameInFile ||
          r.duplicateNisnExisting ||
          r.duplicateNisnInFile ||
          r.duplicateNisinExisting ||
          r.duplicateNisinInFile
      ).length,
    [parsedRows]
  );

  const errorImportCount = useMemo(
    () => parsedRows.filter((r) => r.errors.length > 0).length,
    [parsedRows]
  );

  if (!open) return null;

  const yearLabel = formatYearLabel(tahunCode);

  async function handleFileSelected(file: File | null) {
    if (!file) return;
    setParsing(true);
    setImportError(null);
    setImportResult(null);
    setFileName(file.name);
    try {
      const rows = await parseImportFile(file, yearStudents, tahunCode);
      if (rows.length === 0) {
        setImportError('Tidak ada baris data siswa yang ditemukan dalam file.');
      }
      setParsedRows(rows);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Gagal membaca file Excel/CSV.');
      setParsedRows([]);
    } finally {
      setParsing(false);
    }
  }

  async function handleConfirmImport() {
    if (validImportRows.length === 0) return;
    setImporting(true);
    setImportError(null);
    try {
      const count = await onBulkImport(validImportRows.map((r) => r.data));
      setImportResult(`${count} siswa berhasil diimpor ke Buku Induk Tahun ${yearLabel}.`);
      setParsedRows([]);
      setFileName('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Gagal mengimpor data siswa.');
    } finally {
      setImporting(false);
    }
  }

  function handleExportPDF() {
    exportBukuIndukGroupedPDF({
      allYearStudents: yearStudents,
      targetStudents: exportTarget,
      tahunCode,
      mode: groupMode,
      suffix: exportSuffix,
      masterInfo,
    });
  }

  function handleExportExcel() {
    exportStudentsToExcel(
      exportTarget,
      tahunCode,
      exportSuffix,
      groupMode === 'per_kelas',
      yearStudents
    );
  }

  function handleExportCSV() {
    exportStudentsToCSV(exportTarget, tahunCode, exportSuffix, yearStudents);
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-export-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 id="import-export-title" className="text-base font-bold text-slate-900">
              Menu Impor &amp; Ekspor Data Siswa ({yearLabel})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Unggah file Excel/CSV tanpa input manual, atau cetak PDF &amp; Excel per jurusan dan kelas.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="px-6 pt-3 bg-slate-50 border-b border-slate-200 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('export')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'export'
                ? 'border-[#1E40AF] text-[#1E40AF] bg-white rounded-t-lg'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Printer className="w-4 h-4" />
            Ekspor &amp; Cetak per Jurusan / Kelas
          </button>
          <button
            type="button"
            onClick={() => setTab('import')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'import'
                ? 'border-[#1E40AF] text-[#1E40AF] bg-white rounded-t-lg'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Upload className="w-4 h-4" />
            Impor dari Excel / CSV
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {tab === 'export' ? (
            <div className="space-y-5">
              {selectedStudentsCount > 0 && (
                <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-blue-950">
                    Cakupan Data Ekspor / Cetak:
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setOnlySelected(true)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors cursor-pointer ${
                        onlySelected
                          ? 'bg-[#1E40AF] text-white border-[#1E40AF]'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      Data Tercentang ({selectedStudentsCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setOnlySelected(false)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors cursor-pointer ${
                        !onlySelected
                          ? 'bg-[#1E40AF] text-white border-[#1E40AF]'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      Pilih per Jurusan / Kelas
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Pilih Jurusan
                  </label>
                  <select
                    value={expJurusan}
                    disabled={onlySelected && selectedStudentsCount > 0}
                    onChange={(e) => setExpJurusan(e.target.value as Jurusan | 'ALL')}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 disabled:bg-slate-100 disabled:text-slate-400 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="ALL">Semua Jurusan (DKV, KPR, TSM)</option>
                    {JURUSAN_OPTIONS.map((j) => (
                      <option key={j.code} value={j.code}>
                        {j.code} — {j.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Pilih Tingkat Kelas
                  </label>
                  <select
                    value={expTingkat}
                    disabled={onlySelected && selectedStudentsCount > 0}
                    onChange={(e) =>
                      setExpTingkat(
                        e.target.value === 'ALL' ? 'ALL' : (Number(e.target.value) as Tingkat)
                      )
                    }
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 disabled:bg-slate-100 disabled:text-slate-400 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="ALL">Semua Kelas (1, 2, 3)</option>
                    {TINGKAT_OPTIONS.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Pengelompokan Cetak
                  </label>
                  <select
                    value={groupMode}
                    onChange={(e) => setGroupMode(e.target.value as PdfGroupMode)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="per_kelas">Pisah per Kelas &amp; Rombel</option>
                    <option value="per_jurusan">Pisah per Jurusan</option>
                    <option value="single">Gabung Satu Tabel</option>
                  </select>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-slate-900 tabular-nums">
                    {exportTarget.length} siswa siap diekspor / dicetak
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {groupMode === 'per_kelas'
                      ? 'Setiap kelompok (Kelas 1 DKV, Kelas 1 KPR, Kelas 1 TSM s.d. Kelas 3 TSM) dipisah pada halaman PDF / sheet Excel tersendiri lengkap dengan tanda Akhir No. Induk.'
                      : groupMode === 'per_jurusan'
                        ? 'Setiap jurusan (DKV, KPR, TSM) dipisah pada halaman PDF tersendiri.'
                        : 'Seluruh data yang dipilih digabung menjadi satu tabel rapi.'}
                  </div>
                </div>
                {exportTargetDupCount > 0 && (
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800 shrink-0">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>{exportTargetDupCount} nama ganda ditandai</span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={handleExportPDF}
                  disabled={exportTarget.length === 0}
                  className="flex flex-col items-start gap-2 p-4 rounded-xl border border-slate-200 hover:border-[#1E40AF] hover:bg-blue-50/40 disabled:opacity-50 transition-colors cursor-pointer text-left"
                >
                  <FileDown className="w-5 h-5 text-[#1E40AF]" />
                  <div>
                    <div className="text-sm font-bold text-slate-900">Unduh PDF Siap Cetak</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Format A4 landscape dengan kolom biru-kuning &amp; penanda ganda
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={handleExportExcel}
                  disabled={exportTarget.length === 0}
                  className="flex flex-col items-start gap-2 p-4 rounded-xl border border-slate-200 hover:border-[#047857] hover:bg-emerald-50/40 disabled:opacity-50 transition-colors cursor-pointer text-left"
                >
                  <FileSpreadsheet className="w-5 h-5 text-[#047857]" />
                  <div>
                    <div className="text-sm font-bold text-slate-900">Unduh Excel (.xlsx)</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Bisa diedit ulang &amp; dipisah per sheet kelas otomatis
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={handleExportCSV}
                  disabled={exportTarget.length === 0}
                  className="flex flex-col items-start gap-2 p-4 rounded-xl border border-slate-200 hover:border-slate-500 hover:bg-slate-50 disabled:opacity-50 transition-colors cursor-pointer text-left"
                >
                  <Download className="w-5 h-5 text-slate-700" />
                  <div>
                    <div className="text-sm font-bold text-slate-900">Unduh CSV (.csv)</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Format ringan untuk arsip dan integrasi spreadsheet lain
                    </div>
                  </div>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-xs text-slate-600 leading-relaxed">
                  Gunakan format kolom seperti gambar buku induk (<span className="font-mono font-semibold text-slate-800">NAMA LENGKAP, JK, NISN, KELAS, NO URUT SISWA, KODE JURUSAN, KOMPETENSI DASAR, KETERANGAN</span>).
                </div>
                <button
                  type="button"
                  onClick={() => downloadImportTemplate(tahunCode)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                >
                  <FileSpreadsheet className="w-4 h-4 text-[#047857]" />
                  Unduh Template Excel
                </button>
              </div>

              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={(e) => void handleFileSelected(e.target.files?.[0] ?? null)}
                  className="hidden"
                  id="bulk-import-file"
                />
                <label
                  htmlFor="bulk-import-file"
                  className="flex flex-col items-center justify-center gap-2 py-8 px-6 border-2 border-dashed border-slate-300 hover:border-[#1E40AF] rounded-xl cursor-pointer transition-colors bg-white text-center"
                >
                  <Upload className="w-6 h-6 text-[#1E40AF]" />
                  <div className="text-sm font-semibold text-slate-900">
                    {parsing
                      ? 'Membaca isi file...'
                      : fileName
                        ? `File terpilih: ${fileName}`
                        : 'Pilih File Excel (.xlsx / .xls) atau CSV'}
                  </div>
                  <div className="text-xs text-slate-500">
                    Sistem akan memeriksa nama peserta, NISN, dan Nomor Induk (NISIN) ganda secara otomatis sebelum disimpan.
                  </div>
                </label>
              </div>

              {importError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {importError}
                </div>
              )}

              {importResult && (
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
                  {importResult}
                </div>
              )}

              {parsedRows.length > 0 && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-slate-700 tabular-nums">
                      Terbaca <span className="font-bold">{parsedRows.length}</span> baris ·{' '}
                      <span className="font-semibold text-amber-700">
                        {dupImportCount} data ganda
                      </span>{' '}
                      ·{' '}
                      <span className="font-semibold text-red-700">
                        {errorImportCount} bermasalah
                      </span>
                    </div>

                    <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={skipDuplicateNames}
                        onChange={(e) => setSkipDuplicateNames(e.target.checked)}
                        className="rounded border-slate-300 text-[#1E40AF] focus:ring-blue-600"
                      />
                      Lewati baris ganda (Nama / NISN / NISIN)
                    </label>
                  </div>

                  <div className="border border-slate-200 rounded-lg overflow-auto max-h-60 ledger-scroll">
                    <table className="w-full text-[11px] border-collapse min-w-[680px]">
                      <thead className="sticky top-0 bg-slate-100 border-b border-slate-200">
                        <tr className="h-8 text-slate-700">
                          <th className="px-2 text-center font-semibold">Baris</th>
                          <th className="px-2 text-left font-semibold">Nama Lengkap</th>
                          <th className="px-2 text-center font-semibold">NISN</th>
                          <th className="px-2 text-center font-semibold">Kelas</th>
                          <th className="px-2 text-center font-semibold">NISIN</th>
                          <th className="px-2 text-left font-semibold">Pemeriksaan</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {parsedRows.slice(0, 100).map((row) => {
                          const hasError = row.errors.length > 0;
                          const dupFlags: string[] = [];
                          if (row.duplicateNameExisting) {
                            dupFlags.push(`Nama ganda (${row.existingKelas})`);
                          } else if (row.duplicateNameInFile) {
                            dupFlags.push('Nama ganda di file');
                          }
                          if (row.duplicateNisnExisting) {
                            dupFlags.push(`NISN dipakai (${row.existingNisnOwner || row.existingKelas})`);
                          } else if (row.duplicateNisnInFile) {
                            dupFlags.push('NISN ganda di file');
                          }
                          if (row.duplicateNisinExisting) {
                            dupFlags.push(`No. Induk/NISIN dipakai (${row.existingNisinOwner || row.existingKelas})`);
                          } else if (row.duplicateNisinInFile) {
                            dupFlags.push('NISIN ganda di file');
                          }
                          const isDup = dupFlags.length > 0;
                          return (
                            <tr
                              key={row.rowIndex}
                              className={`h-8 ${
                                hasError
                                  ? 'bg-red-50/70'
                                  : isDup
                                    ? 'bg-amber-50/70'
                                    : ''
                              }`}
                            >
                              <td className="px-2 text-center font-mono tabular-nums text-slate-500">
                                {row.rowIndex}
                              </td>
                              <td className="px-2 font-medium text-slate-900">
                                {row.data.namaLengkap}
                              </td>
                              <td className="px-2 text-center font-mono tabular-nums">
                                {row.data.nisn || '-'}
                              </td>
                              <td className="px-2 text-center font-mono font-semibold text-blue-800">
                                {row.data.jurusan}_{row.data.tingkat === 1 ? 'X' : row.data.tingkat === 2 ? 'XI' : 'XII'}_{row.data.rombel}
                              </td>
                              <td className="px-2 text-center font-mono tabular-nums text-slate-800">
                                {row.data.noUrutSiswa}/{row.data.kodeJurusan}.{row.data.kompetensiDasar}
                              </td>
                              <td className="px-2">
                                {hasError ? (
                                  <span className="text-red-700 font-semibold">
                                    {row.errors.join(', ')}
                                  </span>
                                ) : isDup ? (
                                  <span className="text-amber-800 font-semibold">
                                    {dupFlags.join(' · ')}
                                  </span>
                                ) : (
                                  <span className="text-emerald-700 font-medium">Siap impor</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex items-center justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setParsedRows([]);
                        setFileName('');
                        if (fileInputRef.current) fileInputRef.current.value = '';
                      }}
                      className="px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
                    >
                      Batal File
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleConfirmImport()}
                      disabled={importing || validImportRows.length === 0}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#1E40AF] hover:bg-blue-800 disabled:opacity-50 rounded-lg cursor-pointer"
                    >
                      <Upload className="w-4 h-4" />
                      {importing
                        ? 'Mengimpor...'
                        : `Impor ${validImportRows.length} Siswa ke Buku Induk`}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
