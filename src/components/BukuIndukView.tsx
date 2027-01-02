import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Database,
  FileSpreadsheet,
  Flag,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AcademicYear,
  JenisKelamin,
  Jurusan,
  KeteranganStatus,
  Rombel,
  Student,
  Tingkat,
} from '../types/induk';
import {
  formatIndukHeading,
  formatKelasTingkatJurusanLabel,
  formatNisin,
  formatYearLabel,
  getJurusanMeta,
  getStatusMeta,
  JURUSAN_OPTIONS,
  KELAS_JURUSAN_GROUPS,
  makeTingkatJurusanKey,
  ROMBEL_OPTIONS,
  SCHOOL_NAME,
  STATUS_OPTIONS,
  TINGKAT_OPTIONS,
} from '../lib/constants';
import { detectDuplicates } from '../lib/duplicates';
import {
  computeNumberingSummary,
  isHigherThanSequenceLast,
  parsePositiveInt,
} from '../lib/numbering';
import type { StudentFormInput } from '../lib/firestoreService';
import { exportBukuIndukGroupedPDF, type PdfMasterInfo } from '../lib/pdfExport';
import type { StudentPreset } from './StudentModal';
import { ImportExportModal } from './ImportExportModal';

interface InlineRowDraft {
  no: string;
  keteranganAwal: KeteranganStatus;
  namaLengkap: string;
  jk: JenisKelamin;
  nisn: string;
  tingkat: Tingkat;
  jurusan: Jurusan;
  rombel: Rombel;
  noUrutSiswa: string;
  kodeJurusan: string;
  kompetensiDasar: string;
}

interface BukuIndukViewProps {
  activeYearCode: string;
  academicYears: AcademicYear[];
  students: Student[];
  loading: boolean;
  masterInfo?: PdfMasterInfo;
  onSelectYear: (code: string) => void;
  onAddYear: () => void;
  onDeleteYear: (year: AcademicYear, deleteAllDataByDefault?: boolean) => void;
  onClearYearData: (year: AcademicYear) => void;
  onUpdateYearLabel: (year: AcademicYear, nextLabel: string) => Promise<string>;
  onAddStudent: (preset?: StudentPreset) => void;
  onEditStudent: (student: Student) => void;
  onBatchUpdateStudents: (
    changes: Array<{ student: Student; input: StudentFormInput }>
  ) => Promise<number>;
  onSelectStudent: (student: Student) => void;
  onQuickStatus: (
    student: Student,
    field: 'keteranganAwal' | 'keteranganAkhir',
    newStatus: KeteranganStatus,
    syncBoth?: boolean
  ) => Promise<void>;
  onLoadSample: () => Promise<void>;
  onBulkImport: (rows: StudentFormInput[]) => Promise<number>;
}

export function BukuIndukView({
  activeYearCode,
  academicYears,
  students,
  loading,
  masterInfo,
  onSelectYear,
  onAddYear,
  onDeleteYear,
  onClearYearData,
  onUpdateYearLabel,
  onAddStudent,
  onEditStudent,
  onBatchUpdateStudents,
  onSelectStudent,
  onQuickStatus,
  onLoadSample,
  onBulkImport,
}: BukuIndukViewProps) {
  const [search, setSearch] = useState('');
  const [selectedGroupKey, setSelectedGroupKey] = useState<string>('ALL');
  const [filterRombel, setFilterRombel] = useState<Rombel | 'ALL'>('ALL');
  const [filterJk, setFilterJk] = useState<JenisKelamin | 'ALL'>('ALL');
  const [filterStatus, setFilterStatus] = useState<KeteranganStatus | 'ALL'>('ALL');
  const [onlyDuplicates, setOnlyDuplicates] = useState(false);
  const [onlyDuplicateNames, setOnlyDuplicateNames] = useState(false);
  const [onlyEndNisin, setOnlyEndNisin] = useState(false);
  const [onlySelected, setOnlySelected] = useState(false);

  // Persistent checklist selection (saved per sheet year in localStorage)
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const selectAllRef = useRef<HTMLInputElement | null>(null);
  const selectionStorageKey = `smk_induk_checked_${activeYearCode}`;

  const [moreFilterOpen, setMoreFilterOpen] = useState(false);
  const [showEndPanel, setShowEndPanel] = useState(true);
  const [showRombelTable, setShowRombelTable] = useState(false);
  const [showNisinCols, setShowNisinCols] = useState(false);
  const [showDupDetails, setShowDupDetails] = useState(false);

  // Inline Table Ubah / Edit / Simpan state
  const [isEditingTable, setIsEditingTable] = useState(false);
  const [rowDrafts, setRowDrafts] = useState<Record<string, InlineRowDraft>>({});
  const [savingTable, setSavingTable] = useState(false);
  const [tableNotice, setTableNotice] = useState<{
    tone: 'ok' | 'warn' | 'err';
    text: string;
  } | null>(null);

  // Inline Sheet Rename (Ubah / Edit & Simpan Sheet) state
  const [editingSheetId, setEditingSheetId] = useState<string | null>(null);
  const [sheetLabelDraft, setSheetLabelDraft] = useState('');
  const [savingSheetLabel, setSavingSheetLabel] = useState(false);

  const [loadingSample, setLoadingSample] = useState(false);
  const [ioModalOpen, setIoModalOpen] = useState(false);
  const [ioModalTab, setIoModalTab] = useState<'export' | 'import'>('export');
  const [ioDefaultOnlySelected, setIoDefaultOnlySelected] = useState(false);

  const yearStudents = useMemo(
    () => students.filter((s) => s.tahunCode === activeYearCode).sort((a, b) => a.no - b.no),
    [students, activeYearCode]
  );

  // Load saved checklist selection when active sheet year changes
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(selectionStorageKey);
      if (!raw) {
        setCheckedIds([]);
        return;
      }
      const parsed = JSON.parse(raw) as unknown;
      setCheckedIds(
        Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []
      );
    } catch {
      setCheckedIds([]);
    }
  }, [selectionStorageKey]);

  const validCheckedIds = useMemo(() => {
    const existing = new Set(yearStudents.map((s) => s.id));
    return checkedIds.filter((id) => existing.has(id));
  }, [checkedIds, yearStudents]);

  const checkedIdSet = useMemo(() => new Set(validCheckedIds), [validCheckedIds]);

  function saveCheckedIds(nextIds: string[]) {
    setCheckedIds(nextIds);
    try {
      if (nextIds.length === 0) {
        window.localStorage.removeItem(selectionStorageKey);
      } else {
        window.localStorage.setItem(selectionStorageKey, JSON.stringify(nextIds));
      }
    } catch {
      // Ignore storage quota restrictions
    }
  }

  function toggleRowChecked(id: string) {
    const next = checkedIdSet.has(id)
      ? validCheckedIds.filter((item) => item !== id)
      : [...validCheckedIds, id];
    saveCheckedIds(next);
  }

  function clearChecked() {
    saveCheckedIds([]);
    setOnlySelected(false);
  }

  const dupSummary = useMemo(() => detectDuplicates(yearStudents), [yearStudents]);
  const numbering = useMemo(() => computeNumberingSummary(yearStudents), [yearStudents]);

  const selectedGroup = useMemo(
    () =>
      selectedGroupKey === 'ALL'
        ? null
        : KELAS_JURUSAN_GROUPS.find((g) => g.key === selectedGroupKey) ?? null,
    [selectedGroupKey]
  );

  const secondaryFilterCount =
    (filterRombel !== 'ALL' ? 1 : 0) +
    (filterJk !== 'ALL' ? 1 : 0) +
    (onlyDuplicates ? 1 : 0) +
    (onlyDuplicateNames ? 1 : 0) +
    (onlyEndNisin ? 1 : 0) +
    (onlySelected ? 1 : 0);

  const hasAnyFilter =
    selectedGroupKey !== 'ALL' ||
    filterStatus !== 'ALL' ||
    secondaryFilterCount > 0 ||
    search.trim() !== '';

  function resetAllFilters() {
    setSelectedGroupKey('ALL');
    setFilterRombel('ALL');
    setFilterJk('ALL');
    setFilterStatus('ALL');
    setOnlyDuplicates(false);
    setOnlyDuplicateNames(false);
    setOnlyEndNisin(false);
    setOnlySelected(false);
    setSearch('');
  }

  function toggleGroupFilter(key: string) {
    setSelectedGroupKey((prev) => (prev === key ? 'ALL' : key));
  }

  const duplicateNameEntries = useMemo(
    () => Array.from(dupSummary.groupsByName.entries()),
    [dupSummary]
  );

  const duplicateNisnEntries = useMemo(
    () => Array.from(dupSummary.groupsByNisn.entries()),
    [dupSummary]
  );

  const duplicateNisinEntries = useMemo(
    () => Array.from(dupSummary.groupsByNisin.entries()),
    [dupSummary]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return yearStudents.filter((s) => {
      if (selectedGroup && (s.tingkat !== selectedGroup.tingkat || s.jurusan !== selectedGroup.jurusan)) {
        return false;
      }
      if (filterRombel !== 'ALL' && s.rombel !== filterRombel) return false;
      if (filterJk !== 'ALL' && s.jk !== filterJk) return false;
      if (filterStatus !== 'ALL' && s.keteranganAwal !== filterStatus) return false;
      if (onlyEndNisin && !numbering.endStudentMarkers.has(s.id)) return false;
      if (onlySelected && !checkedIdSet.has(s.id)) return false;
      if (onlyDuplicateNames) {
        if (!dupSummary.byId.get(s.id)?.isDuplicateName) return false;
      } else if (onlyDuplicates) {
        if (!dupSummary.byId.get(s.id)?.isAnyDuplicate) return false;
      }
      if (q) {
        const groupLabel = formatKelasTingkatJurusanLabel(s.tingkat, s.jurusan);
        const hay = `${s.namaLengkap} ${s.nisn} ${s.nisin} ${s.kelas} ${groupLabel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    yearStudents,
    search,
    selectedGroup,
    filterRombel,
    filterJk,
    filterStatus,
    onlyEndNisin,
    onlySelected,
    checkedIdSet,
    onlyDuplicateNames,
    onlyDuplicates,
    dupSummary,
    numbering,
  ]);

  const allFilteredChecked =
    filtered.length > 0 && filtered.every((s) => checkedIdSet.has(s.id));
  const someFilteredChecked =
    filtered.some((s) => checkedIdSet.has(s.id)) && !allFilteredChecked;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someFilteredChecked;
    }
  }, [someFilteredChecked]);

  function toggleSelectAllFiltered() {
    if (filtered.length === 0) return;
    if (allFilteredChecked) {
      const filteredSet = new Set(filtered.map((s) => s.id));
      saveCheckedIds(validCheckedIds.filter((id) => !filteredSet.has(id)));
    } else {
      const merged = new Set([...validCheckedIds, ...filtered.map((s) => s.id)]);
      saveCheckedIds(Array.from(merged));
    }
  }

  function handleQuickPrintSelectedPDF() {
    const targetStudents = yearStudents.filter((s) => checkedIdSet.has(s.id));
    if (targetStudents.length === 0) return;
    exportBukuIndukGroupedPDF({
      allYearStudents: yearStudents,
      targetStudents,
      tahunCode: activeYearCode,
      mode: 'single',
      suffix: `Tercentang_${targetStudents.length}`,
      masterInfo,
    });
    setTableNotice({
      tone: 'ok',
      text: `PDF berhasil dicetak untuk ${targetStudents.length} data siswa tercentang.`,
    });
  }

  const counts = useMemo(() => {
    let aktif = 0;
    let pindah = 0;
    let diterima = 0;
    for (const s of yearStudents) {
      if (s.keteranganAwal === 'SMK' || s.keteranganAwal === 'SANTRI') aktif += 1;
      else if (s.keteranganAwal === 'PINDAH SEKOLAH') pindah += 1;
      else if (s.keteranganAwal === 'DITERIMA SEKOLAH') diterima += 1;
    }
    return {
      total: yearStudents.length,
      aktif,
      pindah,
      diterima,
    };
  }, [yearStudents]);

  const currentYearObj = academicYears.find((y) => y.code === activeYearCode) ?? null;
  const yearLabel = currentYearObj?.label || formatYearLabel(activeYearCode);
  const sheetHeading = formatIndukHeading(activeYearCode);
  const sheetShortLabel =
    activeYearCode === '2026' ? `Induk Siswa ${SCHOOL_NAME}` : `Tahun ${yearLabel}`;

  function startTableEdit() {
    const initial: Record<string, InlineRowDraft> = {};
    for (const s of filtered) {
      initial[s.id] = {
        no: String(s.no),
        keteranganAwal: s.keteranganAwal,
        namaLengkap: s.namaLengkap,
        jk: s.jk,
        nisn: s.nisn,
        tingkat: s.tingkat,
        jurusan: s.jurusan,
        rombel: s.rombel,
        noUrutSiswa: s.noUrutSiswa,
        kodeJurusan: s.kodeJurusan,
        kompetensiDasar: s.kompetensiDasar,
      };
    }
    setRowDrafts(initial);
    setIsEditingTable(true);
    setTableNotice(null);
  }

  function cancelTableEdit() {
    setIsEditingTable(false);
    setRowDrafts({});
  }

  function updateRowDraft<K extends keyof InlineRowDraft>(
    student: Student,
    field: K,
    value: InlineRowDraft[K]
  ) {
    setRowDrafts((prev) => {
      const base: InlineRowDraft = prev[student.id] ?? {
        no: String(student.no),
        keteranganAwal: student.keteranganAwal,
        namaLengkap: student.namaLengkap,
        jk: student.jk,
        nisn: student.nisn,
        tingkat: student.tingkat,
        jurusan: student.jurusan,
        rombel: student.rombel,
        noUrutSiswa: student.noUrutSiswa,
        kodeJurusan: student.kodeJurusan,
        kompetensiDasar: student.kompetensiDasar,
      };
      return {
        ...prev,
        [student.id]: { ...base, [field]: value },
      };
    });
  }

  function isRowChanged(s: Student, d?: InlineRowDraft): boolean {
    if (!d) return false;
    const parsedNo = Math.max(1, Math.min(99999, parseInt(d.no || '0', 10) || s.no));
    return (
      parsedNo !== s.no ||
      d.keteranganAwal !== s.keteranganAwal ||
      d.namaLengkap.trim() !== s.namaLengkap ||
      d.jk !== s.jk ||
      d.nisn.trim() !== s.nisn ||
      d.tingkat !== s.tingkat ||
      d.jurusan !== s.jurusan ||
      d.rombel !== s.rombel ||
      d.noUrutSiswa.trim() !== s.noUrutSiswa ||
      d.kodeJurusan.trim() !== s.kodeJurusan ||
      d.kompetensiDasar.trim() !== s.kompetensiDasar
    );
  }

  const changedRowCount = useMemo(() => {
    if (!isEditingTable) return 0;
    return filtered.filter((s) => isRowChanged(s, rowDrafts[s.id])).length;
  }, [isEditingTable, filtered, rowDrafts]);

  async function saveTableEdits() {
    const changes: Array<{ student: Student; input: StudentFormInput }> = [];
    for (const s of filtered) {
      const d = rowDrafts[s.id];
      if (!isRowChanged(s, d) || !d) continue;
      const cleanName = d.namaLengkap.trim();
      const cleanNisn = d.nisn.replace(/[^0-9]/g, '').slice(0, 20);
      if (cleanName.length < 2) {
        setTableNotice({
          tone: 'err',
          text: `Baris No. ${s.no}: Nama lengkap minimal 2 karakter.`,
        });
        return;
      }
      if (cleanNisn.length < 5) {
        setTableNotice({
          tone: 'err',
          text: `Baris No. ${s.no} (${cleanName}): NISN minimal 5 digit angka.`,
        });
        return;
      }
      const nextStatus = d.keteranganAwal;
      changes.push({
        student: s,
        input: {
          tahunCode: s.tahunCode,
          no: Math.max(1, Math.min(99999, parseInt(d.no || '0', 10) || s.no)),
          keteranganAwal: nextStatus,
          namaLengkap: cleanName,
          jk: d.jk,
          nisn: cleanNisn,
          tingkat: d.tingkat,
          jurusan: d.jurusan,
          rombel: d.rombel,
          noUrutSiswa: d.noUrutSiswa.replace(/[^0-9]/g, '').slice(0, 12) || s.noUrutSiswa,
          kodeJurusan: d.kodeJurusan.replace(/[^0-9]/g, '').slice(0, 12) || s.kodeJurusan,
          kompetensiDasar: d.kompetensiDasar.replace(/[^0-9]/g, '').slice(0, 12) || s.kompetensiDasar,
          keteranganAkhir: nextStatus !== s.keteranganAwal ? nextStatus : s.keteranganAkhir,
          catatan: s.catatan,
        },
      });
    }

    if (changes.length === 0) {
      setIsEditingTable(false);
      setRowDrafts({});
      setTableNotice({ tone: 'warn', text: 'Tidak ada perubahan yang perlu disimpan.' });
      return;
    }

    const kodeOrKdChangesCount = changes.filter(
      (c) =>
        c.student.kodeJurusan !== c.input.kodeJurusan ||
        c.student.kompetensiDasar !== c.input.kompetensiDasar
    ).length;

    setSavingTable(true);
    setTableNotice(null);
    try {
      const count = await onBatchUpdateStudents(changes);
      setIsEditingTable(false);
      setRowDrafts({});
      setTableNotice({
        tone: 'ok',
        text:
          kodeOrKdChangesCount > 0
            ? `${count} data siswa disimpan (${kodeOrKdChangesCount} perubahan Kode Jurusan/KD otomatis tercatat di Riwayat & Notifikasi).`
            : `${count} data siswa berhasil diperbarui dan disimpan.`,
      });
    } catch (err) {
      setTableNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan perubahan data siswa.',
      });
    } finally {
      setSavingTable(false);
    }
  }

  function startEditSheet(year: AcademicYear) {
    setEditingSheetId(year.id);
    setSheetLabelDraft(year.label || formatYearLabel(year.code));
    setTableNotice(null);
  }

  function cancelEditSheet() {
    setEditingSheetId(null);
    setSheetLabelDraft('');
  }

  async function saveEditSheet(year: AcademicYear) {
    const clean = sheetLabelDraft.trim();
    if (clean.length < 4) {
      setTableNotice({
        tone: 'err',
        text: 'Nama sheet minimal 4 karakter (contoh: 2026/2027).',
      });
      return;
    }
    setSavingSheetLabel(true);
    setTableNotice(null);
    try {
      const saved = await onUpdateYearLabel(year, clean);
      setEditingSheetId(null);
      setSheetLabelDraft('');
      setTableNotice({
        tone: 'ok',
        text: `Sheet tahun ${year.code} berhasil diubah menjadi "${saved}".`,
      });
    } catch (err) {
      setTableNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Gagal mengubah nama sheet.',
      });
    } finally {
      setSavingSheetLabel(false);
    }
  }

  async function handleSampleClick() {
    setLoadingSample(true);
    try {
      await onLoadSample();
    } finally {
      setLoadingSample(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Header & Simple Summary */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              {sheetHeading}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Tahun Ajaran {yearLabel} · Gunakan tombol Ubah / Edit untuk mengedit langsung atau klik pensil pada baris
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!isEditingTable ? (
              <>
                <button
                  type="button"
                  onClick={startTableEdit}
                  disabled={filtered.length === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-300 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Ubah / Edit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIoModalTab('import');
                    setIoDefaultOnlySelected(false);
                    setIoModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-[#047857]" />
                  Impor / Ekspor
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIoModalTab('export');
                    setIoDefaultOnlySelected(validCheckedIds.length > 0);
                    setIoModalOpen(true);
                  }}
                  disabled={yearStudents.length === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#1E40AF] bg-blue-50 hover:bg-blue-100 border border-blue-200 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5" />
                  {validCheckedIds.length > 0
                    ? `Cetak PDF (${validCheckedIds.length})`
                    : 'Cetak PDF'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (selectedGroup) {
                      const stat = numbering.byTingkatJurusanMap.get(selectedGroup.key);
                      onAddStudent({
                        tingkat: selectedGroup.tingkat,
                        jurusan: selectedGroup.jurusan,
                        rombel: 'I',
                        no: stat?.nextNo,
                        noUrutSiswa: stat?.nextNoUrut,
                        kodeJurusan: stat?.nextKodeJurusan,
                        kompetensiDasar: stat?.lastKompetensiDasar,
                      });
                    } else {
                      onAddStudent();
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1E40AF] hover:bg-blue-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  Tambah Siswa
                </button>
              </>
            ) : (
              <>
                {changedRowCount > 0 && (
                  <span className="text-xs font-semibold text-amber-800 mr-1">
                    {changedRowCount} baris berubah
                  </span>
                )}
                <button
                  type="button"
                  onClick={cancelTableEdit}
                  disabled={savingTable}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <X className="w-3.5 h-3.5" />
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => void saveTableEdits()}
                  disabled={savingTable}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#047857] hover:bg-emerald-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingTable ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </>
            )}
          </div>
        </div>

        {tableNotice && (
          <div
            className={`mt-4 px-3.5 py-2 rounded-lg border text-xs flex items-center justify-between gap-2 ${
              tableNotice.tone === 'err'
                ? 'bg-red-50 border-red-200 text-red-800'
                : tableNotice.tone === 'warn'
                  ? 'bg-amber-50 border-amber-200 text-amber-900'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            <span className="inline-flex items-center gap-1.5 font-medium">
              {tableNotice.tone === 'ok' && <Check className="w-3.5 h-3.5 shrink-0" />}
              {tableNotice.text}
            </span>
            <button
              type="button"
              onClick={() => setTableNotice(null)}
              className="opacity-70 hover:opacity-100 cursor-pointer"
              aria-label="Tutup pemberitahuan"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* 4 Simple Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 mt-4 border-t border-slate-100 text-xs">
          <div>
            <div className="text-slate-500">Total Siswa</div>
            <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-0.5">
              {counts.total}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Aktif (SMK &amp; Santri)</div>
            <div className="text-xl font-bold font-mono tabular-nums text-[#047857] mt-0.5">
              {counts.aktif}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Pindah / Diterima</div>
            <div className="text-xl font-bold font-mono tabular-nums text-slate-800 mt-0.5">
              {counts.pindah} <span className="text-slate-300 font-normal">/</span> {counts.diterima}
            </div>
          </div>
          <div>
            <div className="text-slate-500">
              {dupSummary.totalDuplicateRows > 0 ? 'Data Ganda' : 'Ditampilkan'}
            </div>
            <div
              className={`text-xl font-bold font-mono tabular-nums mt-0.5 ${
                dupSummary.totalDuplicateRows > 0 ? 'text-amber-700' : 'text-slate-700'
              }`}
            >
              {dupSummary.totalDuplicateRows > 0 ? dupSummary.totalDuplicateRows : filtered.length}
            </div>
          </div>
        </div>

        {/* Compact Duplicate Bar */}
        {dupSummary.totalDuplicateRows > 0 && (
          <div className="mt-4 px-3.5 py-2.5 rounded-lg bg-amber-50 border border-amber-300 text-xs text-amber-950">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  Terdeteksi{' '}
                  <strong>
                    {[
                      dupSummary.duplicateNameGroups > 0
                        ? `${dupSummary.duplicateNameGroups} nama ganda`
                        : null,
                      dupSummary.duplicateNisnGroups > 0
                        ? `${dupSummary.duplicateNisnGroups} NISN sama`
                        : null,
                      dupSummary.duplicateNisinGroups > 0
                        ? `${dupSummary.duplicateNisinGroups} No. Induk sama`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </strong>{' '}
                  ({dupSummary.totalDuplicateRows} baris ditandai).
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowDupDetails((prev) => !prev)}
                  className="px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100 rounded-md cursor-pointer"
                >
                  {showDupDetails ? 'Tutup Detail' : 'Lihat Detail'}
                </button>
                {dupSummary.duplicateNameGroups > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setOnlyDuplicateNames((prev) => {
                        const next = !prev;
                        if (next) setOnlyDuplicates(false);
                        return next;
                      });
                    }}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-md border transition-colors cursor-pointer ${
                      onlyDuplicateNames
                        ? 'bg-orange-700 text-white border-orange-700'
                        : 'bg-white text-orange-900 border-orange-300 hover:bg-orange-50'
                    }`}
                  >
                    {onlyDuplicateNames
                      ? 'Semua Siswa'
                      : `Nama Ganda (${dupSummary.duplicateNameGroups})`}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setOnlyDuplicates((prev) => {
                      const next = !prev;
                      if (next) setOnlyDuplicateNames(false);
                      return next;
                    });
                  }}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-md border transition-colors cursor-pointer ${
                    onlyDuplicates
                      ? 'bg-amber-700 text-white border-amber-700'
                      : 'bg-white text-amber-900 border-amber-300 hover:bg-amber-100'
                  }`}
                >
                  {onlyDuplicates ? 'Tampilkan Semua' : 'Filter Semua Ganda'}
                </button>
              </div>
            </div>

            {showDupDetails && (
              <div className="mt-2.5 pt-2.5 border-t border-amber-200 space-y-2 text-[11px]">
                {duplicateNameEntries.length > 0 && (
                  <div>
                    <div className="font-semibold text-orange-900 mb-1">
                      Daftar Nama Ganda:
                    </div>
                    <ul className="space-y-1 pl-5 list-disc text-amber-950">
                      {duplicateNameEntries.slice(0, 10).map(([key, group]) => (
                        <li key={key}>
                          <span className="font-bold text-orange-900">
                            {group[0].namaLengkap}
                          </span>{' '}
                          <span className="text-orange-800">(×{group.length})</span> —{' '}
                          {group
                            .map(
                              (m) =>
                                `No. ${m.no} (${formatKelasTingkatJurusanLabel(m.tingkat, m.jurusan)} · ${m.nisin})`
                            )
                            .join(', ')}
                        </li>
                      ))}
                      {duplicateNameEntries.length > 10 && (
                        <li className="list-none text-amber-800 font-medium">
                          +{duplicateNameEntries.length - 10} nama ganda lainnya
                        </li>
                      )}
                    </ul>
                  </div>
                )}

                {duplicateNisinEntries.length > 0 && (
                  <div>
                    <div className="font-semibold text-red-900 mb-1">
                      Daftar No. Induk (NISIN) Sama:
                    </div>
                    <ul className="space-y-1 pl-5 list-disc text-amber-950">
                      {duplicateNisinEntries.slice(0, 8).map(([key, group]) => (
                        <li key={key}>
                          <span className="font-mono font-bold text-red-800">
                            {group[0].nisin}
                          </span>{' '}
                          — {group.map((m) => `${m.namaLengkap} (No. ${m.no})`).join(', ')}
                        </li>
                      ))}
                      {duplicateNisinEntries.length > 8 && (
                        <li className="list-none text-amber-800 font-medium">
                          +{duplicateNisinEntries.length - 8} nomor induk sama lainnya
                        </li>
                      )}
                    </ul>
                  </div>
                )}

                {duplicateNisnEntries.length > 0 && (
                  <div>
                    <div className="font-semibold text-amber-900 mb-1">
                      Daftar NISN Sama:
                    </div>
                    <ul className="space-y-1 pl-5 list-disc text-amber-950">
                      {duplicateNisnEntries.slice(0, 8).map(([key, group]) => (
                        <li key={key}>
                          <span className="font-mono font-bold text-amber-900">
                            {group[0].nisn}
                          </span>{' '}
                          — {group.map((m) => `${m.namaLengkap} (No. ${m.no})`).join(', ')}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Compact Akhir Nomor Induk Strip (9 Kelompok: Kelas 1–3 · DKV, KPR, TSM) */}
      {!loading && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70 border-b border-slate-200">
            <button
              type="button"
              onClick={() => setShowEndPanel((prev) => !prev)}
              aria-expanded={showEndPanel}
              className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 hover:text-slate-950 cursor-pointer"
            >
              <Flag className="w-3.5 h-3.5 text-[#047857]" />
              <span>Nomor Induk &amp; Input Baru per Kelas (9 Kelas)</span>
              <span className="text-[11px] font-normal text-slate-500">
                · {numbering.endStudentMarkers.size}/9 terisi
              </span>
              {showEndPanel ? (
                <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              )}
            </button>

            <div className="flex items-center gap-2">
              {yearStudents.length > 0 && (
                <button
                  type="button"
                  onClick={() => setOnlyEndNisin((prev) => !prev)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                    onlyEndNisin
                      ? 'bg-[#047857] text-white border-[#047857]'
                      : 'bg-white text-[#047857] border-emerald-200 hover:bg-emerald-50'
                  }`}
                >
                  <Flag className="w-3 h-3" />
                  {onlyEndNisin ? 'Semua Siswa' : 'Lihat Akhir Saja'}
                </button>
              )}
              {showEndPanel && numbering.byKelas.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowRombelTable((prev) => !prev)}
                  className="px-2 py-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 rounded-md cursor-pointer whitespace-nowrap"
                >
                  {showRombelTable ? 'Tutup Rombel' : 'Per Rombel'}
                </button>
              )}
            </div>
          </div>

          {showEndPanel && (
            <div className="p-3 space-y-2.5">
              {/* 3x3 grid per Kelas: menampilkan NO, NO URUT, KODE JURUSAN, KD, NISIN per kelas */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                {numbering.byTingkatJurusan.map((item) => {
                  const jMeta = getJurusanMeta(item.jurusan);
                  const isActive = selectedGroupKey === item.key;
                  const accentBar =
                    item.jurusan === 'DKV'
                      ? 'border-l-violet-600'
                      : item.jurusan === 'KPR'
                        ? 'border-l-teal-600'
                        : 'border-l-blue-700';

                  return (
                    <div
                      key={item.key}
                      className={`rounded-lg border border-l-[3px] transition-colors overflow-hidden ${accentBar} ${
                        isActive
                          ? 'bg-emerald-50/70 border-emerald-400'
                          : 'bg-slate-50/70 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="px-2.5 py-2 flex items-center justify-between gap-2 bg-white/80 border-b border-slate-200/80">
                        <button
                          type="button"
                          onClick={() => toggleGroupFilter(item.key)}
                          className="min-w-0 flex items-center gap-1.5 text-left cursor-pointer"
                          title={`Klik untuk menampilkan siswa ${item.label}`}
                        >
                          <span className={`text-xs font-bold truncate ${jMeta.badgeTextClass}`}>
                            {item.label}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400 shrink-0">
                            ({item.count})
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onAddStudent({
                              tingkat: item.tingkat,
                              jurusan: item.jurusan,
                              rombel: 'I',
                              no: item.nextNo,
                              noUrutSiswa: item.nextNoUrut,
                              kodeJurusan: item.nextKodeJurusan,
                              kompetensiDasar: item.lastKompetensiDasar,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2 py-0.5 text-[10.5px] font-semibold rounded-md text-[#1E40AF] bg-white hover:bg-blue-50 border border-blue-200 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                          title={`Input siswa baru ${item.label} (No ${item.nextNo} · ${item.nextNisinPreview})`}
                          aria-label={`Input siswa baru ${item.label}`}
                        >
                          <Plus className="w-3 h-3" />
                          Input
                        </button>
                      </div>

                      <div className="grid grid-cols-6 text-[10px] font-mono tabular-nums text-center border-b border-amber-200/80 bg-amber-100 text-amber-950 font-bold">
                        <div className="py-1 border-r border-amber-300/60">NO</div>
                        <div className="py-1 border-r border-amber-300/60">URUT</div>
                        <div className="py-1 border-r border-amber-300/60">KODE</div>
                        <div className="py-1 border-r border-amber-300/60">KD</div>
                        <div className="py-1 col-span-2">NISIN</div>
                      </div>

                      <div className="grid grid-cols-6 text-[10.5px] font-mono tabular-nums text-center bg-white">
                        <div className="py-1.5 px-0.5 border-r border-slate-100">
                          <div className="text-slate-500 leading-tight">{item.lastNo ?? '—'}</div>
                          <div className="text-[#047857] font-bold leading-tight">{item.nextNo}</div>
                        </div>
                        <div className="py-1.5 px-0.5 border-r border-slate-100">
                          <div className="text-slate-500 leading-tight">{item.lastNoUrut ?? '—'}</div>
                          <div className="text-[#047857] font-bold leading-tight">{item.nextNoUrut}</div>
                        </div>
                        <div className="py-1.5 px-0.5 border-r border-slate-100">
                          <div className="text-slate-500 leading-tight">{item.lastKodeJurusan ?? '—'}</div>
                          <div className="text-[#047857] font-bold leading-tight">{item.nextKodeJurusan}</div>
                        </div>
                        <div className="py-1.5 px-0.5 border-r border-slate-100 flex items-center justify-center font-semibold text-slate-800">
                          {item.lastKompetensiDasar}
                        </div>
                        <div className="py-1.5 px-1.5 col-span-2 flex flex-col justify-center">
                          <span className="text-[10px] text-slate-500 truncate leading-tight" title={item.lastNisin ?? 'Belum ada'}>
                            {item.lastNisin ?? '—'}
                          </span>
                          <span className="text-[10px] font-bold text-[#047857] truncate leading-tight" title={item.nextNisinPreview}>
                            {item.nextNisinPreview}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {showRombelTable && numbering.byKelas.length > 0 && (
                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-xs border-collapse min-w-[780px]">
                    <thead>
                      <tr className="h-8 border-b border-slate-200 text-slate-700 bg-slate-100">
                        <th className="px-3 text-left font-semibold">Kelas / Rombel</th>
                        <th className="px-2 text-center font-semibold">Siswa</th>
                        <th className="px-2 text-center font-semibold bg-amber-100 text-amber-950">No (Akhir→Baru)</th>
                        <th className="px-2 text-center font-semibold bg-amber-100 text-amber-950">No Urut</th>
                        <th className="px-2 text-center font-semibold bg-amber-100 text-amber-950">Kode Jur.</th>
                        <th className="px-2 text-center font-semibold bg-amber-100 text-amber-950">KD</th>
                        <th className="px-3 text-left font-semibold bg-amber-100 text-amber-950">NISIN Akhir</th>
                        <th className="px-3 text-left font-semibold bg-amber-100 text-amber-950">NISIN Baru</th>
                        <th className="px-3 text-right font-semibold">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white">
                      {numbering.byKelas.map((k) => {
                        const grpLabel = formatKelasTingkatJurusanLabel(k.tingkat, k.jurusan);
                        return (
                          <tr key={k.kelas} className="h-8 hover:bg-slate-50">
                            <td className="px-3 font-medium text-slate-800 whitespace-nowrap">
                              {grpLabel}{' '}
                              <span className="font-mono text-[11px] text-slate-400">
                                ({k.kelas})
                              </span>
                            </td>
                            <td className="px-2 text-center font-mono tabular-nums text-slate-600">
                              {k.count}
                            </td>
                            <td className="px-2 text-center font-mono tabular-nums whitespace-nowrap">
                              <span className="text-slate-500">{k.lastNo ?? '—'}</span>
                              <span className="text-slate-400 mx-1">→</span>
                              <span className="font-bold text-[#047857]">{k.nextNo}</span>
                            </td>
                            <td className="px-2 text-center font-mono tabular-nums whitespace-nowrap">
                              <span className="text-slate-500">{k.lastNoUrut ?? '—'}</span>
                              <span className="text-slate-400 mx-1">→</span>
                              <span className="font-semibold text-[#047857]">{k.nextNoUrut}</span>
                            </td>
                            <td className="px-2 text-center font-mono tabular-nums whitespace-nowrap">
                              <span className="text-slate-500">{k.lastKodeJurusan ?? '—'}</span>
                              <span className="text-slate-400 mx-1">→</span>
                              <span className="font-semibold text-[#047857]">{k.nextKodeJurusan}</span>
                            </td>
                            <td className="px-2 text-center font-mono tabular-nums font-semibold text-slate-800">
                              {k.lastKompetensiDasar}
                            </td>
                            <td className="px-3 font-mono tabular-nums text-slate-800 whitespace-nowrap">
                              {k.lastNisin ?? '—'}
                            </td>
                            <td className="px-3 font-mono tabular-nums font-bold text-[#047857] whitespace-nowrap">
                              {k.nextNisinPreview}
                            </td>
                            <td className="px-3 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() =>
                                  onAddStudent({
                                    tingkat: k.tingkat,
                                    jurusan: k.jurusan,
                                    rombel: k.rombel,
                                    no: k.nextNo,
                                    noUrutSiswa: k.nextNoUrut,
                                    kodeJurusan: k.nextKodeJurusan,
                                    kompetensiDasar: k.lastKompetensiDasar,
                                  })
                                }
                                className="text-[11px] font-semibold text-[#1E40AF] hover:underline cursor-pointer"
                              >
                                + Lanjut
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Main Spreadsheet Card (with Single-Row Toolbar Inside) */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {/* Single Clean Filter Toolbar */}
        <div className="px-4 py-3 border-b border-slate-200 space-y-2.5">
          <div className="flex flex-col md:flex-row md:items-center gap-2.5">
            {/* Search */}
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, NISN, atau No. Induk..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            {/* Single Kelas Dropdown (All 9 Groups) */}
            <select
              aria-label="Filter Kelas"
              value={selectedGroupKey}
              onChange={(e) => setSelectedGroupKey(e.target.value)}
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer"
            >
              <option value="ALL">Semua Kelas ({yearStudents.length})</option>
              {KELAS_JURUSAN_GROUPS.map((grp) => {
                const c = numbering.byTingkatJurusanMap.get(grp.key)?.count ?? 0;
                return (
                  <option key={grp.key} value={grp.key}>
                    {grp.label} ({c})
                  </option>
                );
              })}
            </select>

            {/* Single Status Dropdown */}
            <select
              aria-label="Filter Status"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as KeteranganStatus | 'ALL')}
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer"
            >
              <option value="ALL">Semua Status</option>
              {STATUS_OPTIONS.map((st) => (
                <option key={st.value} value={st.value}>
                  {st.label}
                </option>
              ))}
            </select>

            {/* Secondary Filter Toggle */}
            <button
              type="button"
              onClick={() => setMoreFilterOpen((prev) => !prev)}
              aria-expanded={moreFilterOpen}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                moreFilterOpen || secondaryFilterCount > 0
                  ? 'bg-blue-50 text-[#1E40AF] border-blue-200'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filter{secondaryFilterCount > 0 ? ` (${secondaryFilterCount})` : ''}</span>
            </button>

            {hasAnyFilter && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center justify-center gap-1 px-2.5 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>

          {/* Optional Extra Filters */}
          {moreFilterOpen && (
            <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center gap-x-5 gap-y-2.5 text-xs text-slate-700">
              <label className="inline-flex items-center gap-2">
                <span className="text-slate-500">Rombel:</span>
                <select
                  value={filterRombel}
                  onChange={(e) => setFilterRombel(e.target.value as Rombel | 'ALL')}
                  className="px-2 py-1 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="ALL">Semua</option>
                  {ROMBEL_OPTIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>

              <label className="inline-flex items-center gap-2">
                <span className="text-slate-500">JK:</span>
                <select
                  value={filterJk}
                  onChange={(e) => setFilterJk(e.target.value as JenisKelamin | 'ALL')}
                  className="px-2 py-1 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="ALL">Semua</option>
                  <option value="L">Laki-laki</option>
                  <option value="P">Perempuan</option>
                </select>
              </label>

              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={onlyEndNisin}
                  onChange={(e) => setOnlyEndNisin(e.target.checked)}
                  className="rounded border-slate-300 text-[#047857] focus:ring-emerald-600"
                />
                <span>Hanya Akhir No. Induk</span>
              </label>

              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={onlyDuplicateNames}
                  onChange={(e) => {
                    setOnlyDuplicateNames(e.target.checked);
                    if (e.target.checked) setOnlyDuplicates(false);
                  }}
                  className="rounded border-slate-300 text-orange-600 focus:ring-orange-500"
                />
                <span>Hanya Nama Ganda</span>
              </label>

              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={onlyDuplicates}
                  onChange={(e) => {
                    setOnlyDuplicates(e.target.checked);
                    if (e.target.checked) setOnlyDuplicateNames(false);
                  }}
                  className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                />
                <span>Semua Data Ganda</span>
              </label>

              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={onlySelected}
                  onChange={(e) => setOnlySelected(e.target.checked)}
                  className="rounded border-slate-300 text-[#1E40AF] focus:ring-blue-600"
                />
                <span>Hanya Tercentang ({validCheckedIds.length})</span>
              </label>

              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none ml-auto">
                <input
                  type="checkbox"
                  checked={showNisinCols}
                  onChange={(e) => setShowNisinCols(e.target.checked)}
                  className="rounded border-slate-300 text-[#1E40AF] focus:ring-blue-600"
                />
                <span>Tampilkan kolom rincian NISIN</span>
              </label>
            </div>
          )}
        </div>

        {/* Saved Checklist Selection Bar for PDF Printing */}
        {validCheckedIds.length > 0 && (
          <div className="px-4 py-2.5 bg-blue-50 border-b border-blue-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-blue-950">
              <span className="inline-flex items-center gap-1.5 font-bold">
                <Check className="w-3.5 h-3.5 text-[#1E40AF]" />
                {validCheckedIds.length} data tercentang
              </span>
              <span className="text-[11px] font-medium text-[#047857] bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                Tersimpan
              </span>
              <button
                type="button"
                onClick={() => setOnlySelected((prev) => !prev)}
                className="text-[11px] font-semibold text-[#1E40AF] hover:underline cursor-pointer"
              >
                {onlySelected ? 'Tampilkan semua' : 'Lihat yang tercentang'}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {!allFilteredChecked && filtered.length > 0 && (
                <button
                  type="button"
                  onClick={toggleSelectAllFiltered}
                  className="px-2.5 py-1 text-[11px] font-medium text-blue-900 bg-white hover:bg-blue-100 border border-blue-200 rounded-md cursor-pointer whitespace-nowrap"
                >
                  Centang semua tampil ({filtered.length})
                </button>
              )}
              <button
                type="button"
                onClick={handleQuickPrintSelectedPDF}
                className="inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-semibold text-white bg-[#1E40AF] hover:bg-blue-800 rounded-md cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" />
                Cetak PDF Terpilih ({validCheckedIds.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setIoModalTab('export');
                  setIoDefaultOnlySelected(true);
                  setIoModalOpen(true);
                }}
                className="px-2.5 py-1 text-[11px] font-semibold text-[#1E40AF] bg-white hover:bg-blue-100 border border-blue-200 rounded-md cursor-pointer whitespace-nowrap"
              >
                Opsi Cetak
              </button>
              <button
                type="button"
                onClick={clearChecked}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-600 hover:text-red-700 hover:bg-red-50 rounded-md cursor-pointer whitespace-nowrap"
              >
                <X className="w-3 h-3" />
                Hapus Centang
              </button>
            </div>
          </div>
        )}

        {/* Table Content */}
        {loading ? (
          <div className="p-6 space-y-2.5">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-9 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : yearStudents.length === 0 ? (
          <div className="py-16 px-6 text-center">
            <div className="max-w-md mx-auto">
              <h2 className="text-base font-bold text-slate-900 mb-2">
                Belum Ada Data Siswa pada {sheetShortLabel}
              </h2>
              <p className="text-xs text-slate-500 leading-relaxed mb-6">
                Tambahkan siswa pertama secara manual, impor dari Excel, atau muat data contoh untuk mencoba.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onAddStudent()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1E40AF] hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Tambah Siswa Pertama
                </button>
                <button
                  type="button"
                  onClick={handleSampleClick}
                  disabled={loadingSample}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition-colors cursor-pointer"
                >
                  <Database className="w-4 h-4" />
                  {loadingSample ? 'Memuat...' : 'Muat Data Contoh'}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto ledger-scroll">
            <table className="w-full border-collapse text-xs min-w-[740px]">
              <thead className="sticky top-0 z-10">
                <tr className="h-10 bg-[#2F5597] text-white">
                  <th className="text-center border-r border-white/15 px-1.5 w-10">
                    <input
                      ref={selectAllRef}
                      type="checkbox"
                      checked={allFilteredChecked}
                      onChange={toggleSelectAllFiltered}
                      disabled={filtered.length === 0}
                      aria-label="Pilih semua siswa yang tampil"
                      title="Pilih / batalkan semua siswa yang tampil"
                      className="rounded border-white/60 text-[#1E40AF] focus:ring-blue-400 cursor-pointer align-middle"
                    />
                  </th>
                  <th className="font-semibold text-center border-r border-white/15 px-2 w-12">
                    NO
                  </th>
                  <th className="font-semibold text-center border-r border-white/15 px-2 w-32">
                    STATUS
                  </th>
                  <th className="font-semibold text-left border-r border-white/15 px-3 min-w-[210px]">
                    NAMA LENGKAP
                  </th>
                  <th className="font-semibold text-center border-r border-white/15 px-2 w-11">
                    JK
                  </th>
                  <th className="font-semibold text-center border-r border-white/15 px-2 w-28">
                    NISN
                  </th>
                  <th className="font-semibold text-center border-r border-white/15 px-2 w-32">
                    KELAS
                  </th>
                  {showNisinCols && (
                    <>
                      <th className="bg-amber-100 text-slate-800 font-semibold text-center border-r border-amber-200 px-2 w-20">
                        NO URUT
                      </th>
                      <th className="bg-amber-100 text-slate-800 font-semibold text-center border-r border-amber-200 px-2 w-20">
                        KODE JUR.
                      </th>
                      <th className="bg-amber-100 text-slate-800 font-semibold text-center border-r border-amber-200 px-2 w-16">
                        KD
                      </th>
                    </>
                  )}
                  <th className="bg-amber-100 text-slate-900 font-bold text-center border-r border-amber-200 px-3 w-44">
                    NO. INDUK (NISIN)
                  </th>
                  <th className="bg-amber-100 text-slate-700 text-center font-semibold px-2 w-[72px]">
                    {isEditingTable ? 'UBAH' : 'AKSI'}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td
                      colSpan={showNisinCols ? 12 : 9}
                      className="py-12 text-center text-slate-500"
                    >
                      Tidak ada siswa yang sesuai dengan pencarian atau filter.
                    </td>
                  </tr>
                ) : (
                  filtered.map((student) => {
                    const draft = isEditingTable ? rowDrafts[student.id] : undefined;
                    const changed = isEditingTable && isRowChanged(student, draft);
                    const isChecked = checkedIdSet.has(student.id);
                    const awalMeta = getStatusMeta(
                      draft ? draft.keteranganAwal : student.keteranganAwal
                    );
                    const jMeta = getJurusanMeta(student.jurusan);
                    const dupInfo = dupSummary.byId.get(student.id);
                    const isDup = Boolean(dupInfo?.isAnyDuplicate);
                    const endMarkers = numbering.endStudentMarkers.get(student.id);
                    const isEndNisin = Boolean(endMarkers && endMarkers.length > 0);
                    const groupLabel = formatKelasTingkatJurusanLabel(
                      student.tingkat,
                      student.jurusan
                    );

                    return (
                      <tr
                        key={student.id}
                        className={`h-10 transition-colors group ${
                          isEndNisin
                            ? 'border-b-2 border-b-[#047857]/60'
                            : 'border-b border-slate-100'
                        } ${
                          changed
                            ? 'bg-emerald-50/70'
                            : isChecked
                              ? 'bg-blue-50/75 hover:bg-blue-100/60'
                              : isDup
                                ? 'bg-amber-50/70 hover:bg-amber-100/60'
                                : isEndNisin
                                  ? 'bg-emerald-50/40 hover:bg-emerald-50/80'
                                  : 'hover:bg-slate-50'
                        }`}
                      >
                        {/* CHECKLIST */}
                        <td
                          className={`border-r border-slate-100 text-center px-1.5 ${
                            isEndNisin
                              ? 'border-l-[3px] border-l-[#047857]'
                              : isChecked
                                ? 'border-l-[3px] border-l-[#1E40AF]'
                                : ''
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleRowChecked(student.id)}
                            aria-label={`Pilih ${student.namaLengkap}`}
                            className="rounded border-slate-300 text-[#1E40AF] focus:ring-blue-600 cursor-pointer align-middle"
                          />
                        </td>
                        {/* NO */}
                        <td className="border-r border-slate-100 text-center font-mono tabular-nums text-slate-500 px-1.5">
                          {draft ? (
                            <input
                              type="number"
                              min={1}
                              max={99999}
                              aria-label={`No ${student.namaLengkap}`}
                              value={draft.no}
                              onChange={(e) => updateRowDraft(student, 'no', e.target.value)}
                              className="w-12 px-1 py-1 text-center text-xs font-mono bg-white border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-600"
                            />
                          ) : (
                            student.no
                          )}
                        </td>

                        {/* Inline Status Selector */}
                        <td className={`border-r border-slate-200 p-0 ${awalMeta.cellClass}`}>
                          <select
                            aria-label={`Status ${student.namaLengkap}`}
                            value={draft ? draft.keteranganAwal : student.keteranganAwal}
                            onChange={(e) => {
                              const next = e.target.value as KeteranganStatus;
                              if (isEditingTable) {
                                updateRowDraft(student, 'keteranganAwal', next);
                              } else {
                                void onQuickStatus(student, 'keteranganAwal', next, true);
                              }
                            }}
                            className="w-full h-10 px-1.5 text-center text-[11px] font-bold bg-transparent text-inherit focus:outline-none focus:ring-2 focus:ring-inset focus:ring-slate-900 cursor-pointer"
                          >
                            {STATUS_OPTIONS.map((opt) => (
                              <option
                                key={opt.value}
                                value={opt.value}
                                className="bg-white text-slate-900 font-medium"
                              >
                                {opt.value === '0' ? '0' : opt.shortLabel}
                              </option>
                            ))}
                          </select>
                        </td>

                        {/* Nama Lengkap */}
                        <td
                          className={`border-r border-slate-100 px-2.5 py-1.5 ${
                            !draft && dupInfo?.isDuplicateName ? 'bg-amber-100/55' : ''
                          }`}
                        >
                          {draft ? (
                            <input
                              type="text"
                              aria-label={`Nama ${student.namaLengkap}`}
                              value={draft.namaLengkap}
                              onChange={(e) =>
                                updateRowDraft(student, 'namaLengkap', e.target.value)
                              }
                              className="w-full px-2 py-1 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-600"
                            />
                          ) : (
                            <button
                              type="button"
                              onClick={() => onSelectStudent(student)}
                              className="w-full text-left cursor-pointer min-w-0"
                              title={
                                isDup
                                  ? `Perhatian: ${dupInfo?.conflictReasons.join(', ')}`
                                  : `Lihat & ubah data ${student.namaLengkap}`
                              }
                            >
                              <div className="flex items-center justify-between gap-2 min-w-0">
                                <span
                                  className={`truncate ${
                                    dupInfo?.isDuplicateName
                                      ? 'font-semibold text-amber-950 group-hover:text-orange-900'
                                      : 'font-medium text-slate-900 group-hover:text-[#1E40AF]'
                                  }`}
                                >
                                  {student.namaLengkap}
                                </span>
                                {dupInfo?.isDuplicateName ? (
                                  <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-orange-900 bg-orange-100 border border-orange-300 px-1.5 py-0.5 rounded shrink-0 whitespace-nowrap">
                                    <AlertTriangle className="w-2.5 h-2.5" />
                                    Nama ganda ×{dupInfo.nameCount}
                                  </span>
                                ) : dupInfo?.isDuplicateNisin ? (
                                  <span className="text-[10px] font-bold text-red-800 bg-red-100 border border-red-200 px-1.5 py-0.5 rounded shrink-0 whitespace-nowrap">
                                    No. Induk sama
                                  </span>
                                ) : dupInfo?.isDuplicateNisn ? (
                                  <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded shrink-0 whitespace-nowrap">
                                    NISN sama
                                  </span>
                                ) : null}
                              </div>
                              {dupInfo?.isDuplicateName && dupInfo.otherNameMatches.length > 0 && (
                                <div className="text-[10px] text-orange-900/90 leading-tight mt-0.5 truncate">
                                  Sama dgn{' '}
                                  {dupInfo.otherNameMatches
                                    .map(
                                      (m) =>
                                        `No. ${m.no} (${formatKelasTingkatJurusanLabel(m.tingkat, m.jurusan)})`
                                    )
                                    .join(', ')}
                                </div>
                              )}
                            </button>
                          )}
                        </td>

                        {/* JK */}
                        <td className="border-r border-slate-100 text-center font-mono text-slate-600 px-1">
                          {draft ? (
                            <select
                              aria-label={`JK ${student.namaLengkap}`}
                              value={draft.jk}
                              onChange={(e) =>
                                updateRowDraft(student, 'jk', e.target.value as JenisKelamin)
                              }
                              className="px-1 py-1 text-xs font-mono bg-white border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-600"
                            >
                              <option value="L">L</option>
                              <option value="P">P</option>
                            </select>
                          ) : (
                            student.jk
                          )}
                        </td>

                        {/* NISN */}
                        <td
                          className={`border-r border-slate-100 text-center font-mono tabular-nums px-1.5 py-1 ${
                            !draft && dupInfo?.isDuplicateNisn
                              ? 'bg-amber-100/80 text-amber-950 font-semibold'
                              : 'text-slate-700'
                          }`}
                        >
                          {draft ? (
                            <input
                              type="text"
                              inputMode="numeric"
                              aria-label={`NISN ${student.namaLengkap}`}
                              value={draft.nisn}
                              onChange={(e) =>
                                updateRowDraft(
                                  student,
                                  'nisn',
                                  e.target.value.replace(/[^0-9]/g, '').slice(0, 20)
                                )
                              }
                              className="w-24 px-1.5 py-1 text-center text-xs font-mono bg-white border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-600"
                            />
                          ) : (
                            <>
                              <div>{student.nisn}</div>
                              {dupInfo?.isDuplicateNisn && (
                                <div className="text-[9.5px] font-sans font-semibold text-amber-900 leading-tight">
                                  Sama No. {dupInfo.otherNisnMatches.map((m) => m.no).join(', ')}
                                </div>
                              )}
                            </>
                          )}
                        </td>

                        {/* KELAS */}
                        <td
                          className={`border-r border-slate-100 text-center px-1.5 whitespace-nowrap ${jMeta.badgeTextClass}`}
                          title={`Kode rombel: ${student.kelas}`}
                        >
                          {draft ? (
                            <div className="flex items-center justify-center gap-1">
                              <select
                                aria-label={`Tingkat ${student.namaLengkap}`}
                                value={draft.tingkat}
                                onChange={(e) =>
                                  updateRowDraft(
                                    student,
                                    'tingkat',
                                    Number(e.target.value) as Tingkat
                                  )
                                }
                                className="px-1 py-1 text-[11px] bg-white text-slate-900 border border-slate-300 rounded"
                              >
                                {TINGKAT_OPTIONS.map((t) => (
                                  <option key={t.value} value={t.value}>
                                    K{t.value}
                                  </option>
                                ))}
                              </select>
                              <select
                                aria-label={`Jurusan ${student.namaLengkap}`}
                                value={draft.jurusan}
                                onChange={(e) =>
                                  updateRowDraft(student, 'jurusan', e.target.value as Jurusan)
                                }
                                className="px-1 py-1 text-[11px] bg-white text-slate-900 border border-slate-300 rounded"
                              >
                                {JURUSAN_OPTIONS.map((j) => (
                                  <option key={j.code} value={j.code}>
                                    {j.code}
                                  </option>
                                ))}
                              </select>
                              <select
                                aria-label={`Rombel ${student.namaLengkap}`}
                                value={draft.rombel}
                                onChange={(e) =>
                                  updateRowDraft(student, 'rombel', e.target.value as Rombel)
                                }
                                className="px-1 py-1 text-[11px] bg-white text-slate-900 border border-slate-300 rounded"
                              >
                                {ROMBEL_OPTIONS.map((r) => (
                                  <option key={r} value={r}>
                                    {r}
                                  </option>
                                ))}
                              </select>
                            </div>
                          ) : (
                            <>
                              <div className="font-semibold text-xs">{groupLabel}</div>
                              {(showNisinCols || student.rombel !== 'I') && (
                                <div className="font-mono text-[10px] text-slate-400 leading-tight">
                                  Rombel {student.rombel}
                                </div>
                              )}
                            </>
                          )}
                        </td>

                        {showNisinCols && (
                          <>
                            <td className="border-r border-slate-100 text-center font-mono tabular-nums text-slate-700 px-1.5">
                              {draft ? (
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  value={draft.noUrutSiswa}
                                  onChange={(e) =>
                                    updateRowDraft(
                                      student,
                                      'noUrutSiswa',
                                      e.target.value.replace(/[^0-9]/g, '').slice(0, 12)
                                    )
                                  }
                                  className="w-16 px-1 py-1 text-center text-xs font-mono bg-white border border-slate-300 rounded"
                                />
                              ) : (
                                student.noUrutSiswa
                              )}
                            </td>
                            <td className="border-r border-slate-100 text-center font-mono tabular-nums text-slate-700 px-1.5">
                              {draft ? (
                                <div className="space-y-0.5">
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    value={draft.kodeJurusan}
                                    onChange={(e) =>
                                      updateRowDraft(
                                        student,
                                        'kodeJurusan',
                                        e.target.value.replace(/[^0-9]/g, '').slice(0, 12)
                                      )
                                    }
                                    className={`w-14 px-1 py-1 text-center text-xs font-mono bg-white border rounded ${
                                      draft.kodeJurusan.trim() !== student.kodeJurusan
                                        ? 'border-blue-500 ring-1 ring-blue-200'
                                        : 'border-slate-300'
                                    }`}
                                  />
                                  {draft.kodeJurusan.trim() !== student.kodeJurusan && (
                                    <div className="text-[9px] font-sans font-semibold text-blue-800 leading-none">
                                      {student.kodeJurusan}→{draft.kodeJurusan || '0'}
                                    </div>
                                  )}
                                </div>
                              ) : (
                                student.kodeJurusan
                              )}
                            </td>
                            <td className="border-r border-slate-100 text-center font-mono tabular-nums text-slate-700 px-1.5">
                              {draft ? (
                                <div className="space-y-0.5">
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    value={draft.kompetensiDasar}
                                    onChange={(e) =>
                                      updateRowDraft(
                                        student,
                                        'kompetensiDasar',
                                        e.target.value.replace(/[^0-9]/g, '').slice(0, 12)
                                      )
                                    }
                                    className={`w-12 px-1 py-1 text-center text-xs font-mono bg-white border rounded ${
                                      draft.kompetensiDasar.trim() !== student.kompetensiDasar
                                        ? 'border-blue-500 ring-1 ring-blue-200'
                                        : 'border-slate-300'
                                    }`}
                                  />
                                  {draft.kompetensiDasar.trim() !== student.kompetensiDasar && (
                                    <div className="text-[9px] font-sans font-semibold text-blue-800 leading-none">
                                      {student.kompetensiDasar}→{draft.kompetensiDasar || '0'}
                                    </div>
                                  )}
                                </div>
                              ) : (
                                student.kompetensiDasar
                              )}
                            </td>
                          </>
                        )}

                        {/* NO. INDUK (NISIN) */}
                        <td
                          className={`border-r border-slate-100 text-center font-mono tabular-nums px-2 py-1 ${
                            !draft && dupInfo?.isDuplicateNisin
                              ? 'bg-red-50 text-red-900 font-bold'
                              : !draft && isEndNisin
                                ? 'bg-emerald-100/70 text-emerald-950 font-bold'
                                : 'text-slate-900 font-medium'
                          }`}
                          title={
                            isEndNisin && endMarkers
                              ? `Akhir Nomor Induk untuk ${endMarkers.map((m) => m.label).join(', ')}`
                              : undefined
                          }
                        >
                          {draft && !showNisinCols ? (
                            (() => {
                              const draftNisin = formatNisin(
                                draft.noUrutSiswa,
                                draft.kodeJurusan,
                                draft.kompetensiDasar
                              );
                              const draftNisinDup =
                                draftNisin !== student.nisin &&
                                yearStudents.some(
                                  (other) => other.id !== student.id && other.nisin === draftNisin
                                );
                              const draftGroupStat = numbering.byTingkatJurusanMap.get(
                                makeTingkatJurusanKey(draft.tingkat, draft.jurusan)
                              );
                              const draftIsNewEnd =
                                !draftNisinDup &&
                                draftNisin !== student.nisin &&
                                isHigherThanSequenceLast(
                                  draft.noUrutSiswa,
                                  draft.kodeJurusan,
                                  draftGroupStat
                                );

                              return (
                                <div className="space-y-0.5">
                                  <div className="inline-flex items-center gap-0.5">
                                    <input
                                      type="text"
                                      inputMode="numeric"
                                      aria-label={`No Urut ${student.namaLengkap}`}
                                      value={draft.noUrutSiswa}
                                      onChange={(e) =>
                                        updateRowDraft(
                                          student,
                                          'noUrutSiswa',
                                          e.target.value.replace(/[^0-9]/g, '').slice(0, 12)
                                        )
                                      }
                                      className="w-12 px-1 py-1 text-center text-[11px] font-mono bg-white border border-slate-300 rounded"
                                    />
                                    <span className="text-slate-400">/</span>
                                    <input
                                      type="text"
                                      inputMode="numeric"
                                      aria-label={`Kode Jurusan ${student.namaLengkap}`}
                                      value={draft.kodeJurusan}
                                      onChange={(e) =>
                                        updateRowDraft(
                                          student,
                                          'kodeJurusan',
                                          e.target.value.replace(/[^0-9]/g, '').slice(0, 12)
                                        )
                                      }
                                      className={`w-10 px-1 py-1 text-center text-[11px] font-mono bg-white border rounded ${
                                        draft.kodeJurusan.trim() !== student.kodeJurusan
                                          ? 'border-blue-500 ring-1 ring-blue-200'
                                          : 'border-slate-300'
                                      }`}
                                    />
                                    <span className="text-slate-400">.</span>
                                    <input
                                      type="text"
                                      inputMode="numeric"
                                      aria-label={`KD ${student.namaLengkap}`}
                                      value={draft.kompetensiDasar}
                                      onChange={(e) =>
                                        updateRowDraft(
                                          student,
                                          'kompetensiDasar',
                                          e.target.value.replace(/[^0-9]/g, '').slice(0, 12)
                                        )
                                      }
                                      className={`w-10 px-1 py-1 text-center text-[11px] font-mono bg-white border rounded ${
                                        draft.kompetensiDasar.trim() !== student.kompetensiDasar
                                          ? 'border-blue-500 ring-1 ring-blue-200'
                                          : 'border-slate-300'
                                      }`}
                                    />
                                    <button
                                      type="button"
                                      onClick={() => {
                                        updateRowDraft(
                                          student,
                                          'noUrutSiswa',
                                          String(parsePositiveInt(draft.noUrutSiswa) + 1)
                                        );
                                        updateRowDraft(
                                          student,
                                          'kodeJurusan',
                                          String(parsePositiveInt(draft.kodeJurusan) + 1)
                                        );
                                      }}
                                      className="ml-0.5 px-1 py-0.5 text-[10px] font-sans font-bold text-[#047857] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded cursor-pointer"
                                      title="Naikkan nomor +1"
                                    >
                                      +1
                                    </button>
                                  </div>
                                  {(draft.kodeJurusan.trim() !== student.kodeJurusan ||
                                    draft.kompetensiDasar.trim() !== student.kompetensiDasar) && (
                                    <div className="text-[9.5px] font-sans font-semibold text-blue-800 leading-tight">
                                      {[
                                        draft.kodeJurusan.trim() !== student.kodeJurusan
                                          ? `Kode ${student.kodeJurusan}→${draft.kodeJurusan || '0'}`
                                          : null,
                                        draft.kompetensiDasar.trim() !== student.kompetensiDasar
                                          ? `KD ${student.kompetensiDasar}→${draft.kompetensiDasar || '0'}`
                                          : null,
                                      ]
                                        .filter(Boolean)
                                        .join(' · ')}
                                    </div>
                                  )}
                                  {draftNisinDup && (
                                    <div className="text-[9.5px] font-sans font-bold text-red-700 leading-tight">
                                      Duplikat NISIN
                                    </div>
                                  )}
                                  {draftIsNewEnd && (
                                    <div className="inline-flex items-center gap-0.5 text-[9.5px] font-sans font-bold text-[#047857] leading-tight">
                                      <Flag className="w-2.5 h-2.5" />
                                      Akhir baru {formatKelasTingkatJurusanLabel(draft.tingkat, draft.jurusan)}
                                    </div>
                                  )}
                                </div>
                              );
                            })()
                          ) : (
                            <>
                              <div className="inline-flex items-center justify-center gap-1 whitespace-nowrap">
                                <span>
                                  {draft
                                    ? `${draft.noUrutSiswa || '0'}/${draft.kodeJurusan || '0'}.${draft.kompetensiDasar || '0'}`
                                    : student.nisin}
                                </span>
                                {!draft && isEndNisin && (
                                  <span className="inline-flex items-center gap-0.5 text-[10px] font-sans font-bold text-[#047857] bg-white/90 border border-emerald-300 px-1 py-0.2 rounded">
                                    <Flag className="w-2.5 h-2.5" />
                                    Akhir
                                  </span>
                                )}
                              </div>
                              {!draft && dupInfo?.isDuplicateNisin && (
                                <div className="text-[9.5px] font-sans font-semibold text-red-800 leading-tight mt-0.5">
                                  Sama No. {dupInfo.otherNisinMatches.map((m) => m.no).join(', ')}
                                </div>
                              )}
                            </>
                          )}
                        </td>

                        {/* Row Actions: Edit + Detail */}
                        <td className="text-center p-0">
                          <div className="inline-flex items-center justify-center gap-0.5 h-10 px-1">
                            {changed ? (
                              <span
                                className="w-2 h-2 rounded-full bg-[#047857]"
                                title="Baris telah diubah"
                              />
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => onEditStudent(student)}
                                  className="w-7 h-7 inline-flex items-center justify-center rounded text-slate-400 hover:text-[#1E40AF] hover:bg-blue-50 cursor-pointer"
                                  title={`Ubah / Edit ${student.namaLengkap}`}
                                  aria-label={`Edit ${student.namaLengkap}`}
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onSelectStudent(student)}
                                  className="w-6 h-7 inline-flex items-center justify-center rounded text-slate-300 hover:text-[#1E40AF] hover:bg-blue-50 cursor-pointer"
                                  title={`Detail & riwayat ${student.namaLengkap}`}
                                  aria-label={`Buka detail ${student.namaLengkap}`}
                                >
                                  <ChevronRight className="w-4 h-4" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Sheet Tabs Footer with Visible Edit, Simpan, Kosongkan & Hapus Sheet */}
        <div className="bg-slate-50 border-t border-slate-200 px-3 py-2 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-slate-500 mr-1 whitespace-nowrap">
            Sheet:
          </span>

          {academicYears.map((yr) => {
            const isActive = yr.code === activeYearCode;
            const isEditingThis = editingSheetId === yr.id;
            const displayTab =
              yr.code === '2026' && yr.label === '2025/2026'
                ? `2026 · ${SCHOOL_NAME}`
                : yr.label && yr.label !== formatYearLabel(yr.code)
                  ? `${yr.code} · ${yr.label}`
                  : yr.code;

            if (isEditingThis) {
              return (
                <div
                  key={yr.code}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-white border border-[#1E40AF] rounded-md"
                >
                  <span className="text-[11px] font-mono font-bold text-[#1E40AF] pl-1">
                    {yr.code}:
                  </span>
                  <input
                    type="text"
                    value={sheetLabelDraft}
                    onChange={(e) => setSheetLabelDraft(e.target.value.slice(0, 30))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void saveEditSheet(yr);
                      if (e.key === 'Escape') cancelEditSheet();
                    }}
                    placeholder="2026/2027"
                    autoFocus
                    className="w-28 px-1.5 py-0.5 text-xs border border-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-blue-600"
                  />
                  <button
                    type="button"
                    disabled={savingSheetLabel}
                    onClick={() => void saveEditSheet(yr)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold text-white bg-[#047857] hover:bg-emerald-800 disabled:opacity-50 rounded cursor-pointer"
                  >
                    <Save className="w-3 h-3" />
                    Simpan
                  </button>
                  <button
                    type="button"
                    onClick={cancelEditSheet}
                    className="p-0.5 text-slate-500 hover:text-slate-800 rounded cursor-pointer"
                    aria-label="Batal ubah sheet"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            }

            return (
              <div
                key={yr.code}
                className={`inline-flex items-center rounded-md border transition-colors shrink-0 ${
                  isActive
                    ? 'bg-white text-[#1E40AF] border-slate-300 shadow-xs'
                    : 'bg-transparent text-slate-600 hover:bg-slate-200/70 border-transparent'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    if (isEditingTable) cancelTableEdit();
                    if (editingSheetId) cancelEditSheet();
                    onSelectYear(yr.code);
                  }}
                  className="pl-2.5 pr-1.5 py-1 text-xs font-mono font-semibold cursor-pointer whitespace-nowrap"
                  title={`Sheet Tahun ${yr.label}`}
                >
                  {displayTab}
                </button>
                {academicYears.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteYear(yr, true);
                    }}
                    className="pr-1.5 pl-0.5 py-1 text-slate-400 hover:text-red-600 cursor-pointer"
                    title={`Hapus sheet ${yr.code} (${yr.label})`}
                    aria-label={`Hapus sheet ${yr.code}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}

          <button
            type="button"
            onClick={onAddYear}
            className="inline-flex items-center justify-center w-7 h-7 rounded-md text-slate-600 hover:bg-slate-200 transition-colors cursor-pointer shrink-0"
            title="Tambah Sheet Tahun Baru"
            aria-label="Tambah Sheet Tahun Baru"
          >
            <Plus className="w-4 h-4" />
          </button>

          <div className="ml-auto flex flex-wrap items-center gap-1.5 pl-2">
            <span className="text-[11px] text-slate-500 hidden md:inline whitespace-nowrap mr-1">
              {filtered.length} dari {yearStudents.length} siswa
            </span>

            {currentYearObj && editingSheetId !== currentYearObj.id && (
              <>
                <button
                  type="button"
                  onClick={() => startEditSheet(currentYearObj)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-md cursor-pointer whitespace-nowrap"
                  title={`Ubah nama sheet ${currentYearObj.code}`}
                >
                  <Pencil className="w-3 h-3" />
                  Ubah Sheet
                </button>
                <button
                  type="button"
                  onClick={() => onClearYearData(currentYearObj)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-md cursor-pointer whitespace-nowrap"
                  title={`Kosongkan isi data pada sheet ${currentYearObj.code}`}
                >
                  <Trash2 className="w-3 h-3" />
                  Kosongkan
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteYear(currentYearObj, true)}
                  disabled={academicYears.length <= 1}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 disabled:opacity-40 disabled:cursor-not-allowed rounded-md cursor-pointer whitespace-nowrap"
                  title={
                    academicYears.length <= 1
                      ? 'Minimal harus ada 1 sheet'
                      : `Hapus sheet ${currentYearObj.code} (${currentYearObj.label})`
                  }
                >
                  <Trash2 className="w-3 h-3" />
                  Hapus Sheet
                </button>
              </>
            )}
          </div>
        </div>
      </section>

      <ImportExportModal
        open={ioModalOpen}
        initialTab={ioModalTab}
        tahunCode={activeYearCode}
        yearStudents={yearStudents}
        selectedIds={validCheckedIds}
        defaultOnlySelected={ioDefaultOnlySelected}
        masterInfo={masterInfo}
        onClose={() => setIoModalOpen(false)}
        onBulkImport={onBulkImport}
      />
    </div>
  );
}
