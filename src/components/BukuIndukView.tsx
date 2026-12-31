import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  FileSpreadsheet,
  Plus,
  Search,
  Database,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Trash2,
  SlidersHorizontal,
  RotateCcw,
  Hash,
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
  formatYearLabel,
  getJurusanMeta,
  getStatusMeta,
  JURUSAN_OPTIONS,
  ROMBEL_OPTIONS,
  SCHOOL_NAME,
  STATUS_OPTIONS,
  TINGKAT_OPTIONS,
} from '../lib/constants';
import { detectDuplicates } from '../lib/duplicates';
import { computeNumberingSummary } from '../lib/numbering';
import type { StudentFormInput } from '../lib/firestoreService';
import type { StudentPreset } from './StudentModal';
import { ImportExportModal } from './ImportExportModal';

interface BukuIndukViewProps {
  activeYearCode: string;
  academicYears: AcademicYear[];
  students: Student[];
  loading: boolean;
  onSelectYear: (code: string) => void;
  onAddYear: () => void;
  onDeleteYear: (year: AcademicYear, deleteAllDataByDefault?: boolean) => void;
  onClearYearData: (year: AcademicYear) => void;
  onAddStudent: (preset?: StudentPreset) => void;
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
  onSelectYear,
  onAddYear,
  onDeleteYear,
  onClearYearData,
  onAddStudent,
  onSelectStudent,
  onQuickStatus,
  onLoadSample,
  onBulkImport,
}: BukuIndukViewProps) {
  const [search, setSearch] = useState('');
  const [filterTingkat, setFilterTingkat] = useState<Tingkat | 'ALL'>('ALL');
  const [filterJurusan, setFilterJurusan] = useState<Jurusan | 'ALL'>('ALL');
  const [filterRombel, setFilterRombel] = useState<Rombel | 'ALL'>('ALL');
  const [filterJk, setFilterJk] = useState<JenisKelamin | 'ALL'>('ALL');
  const [filterStatus, setFilterStatus] = useState<KeteranganStatus | 'ALL'>('ALL');
  const [onlyDuplicates, setOnlyDuplicates] = useState(false);
  const [onlyDuplicateNisin, setOnlyDuplicateNisin] = useState(false);
  const [showAllDupNisin, setShowAllDupNisin] = useState(false);
  const [filterMenuOpen, setFilterMenuOpen] = useState(false);
  const [kelasNumberingOpen, setKelasNumberingOpen] = useState(false);
  const [loadingSample, setLoadingSample] = useState(false);
  const [ioModalOpen, setIoModalOpen] = useState(false);
  const [ioModalTab, setIoModalTab] = useState<'export' | 'import'>('export');

  const yearStudents = useMemo(
    () => students.filter((s) => s.tahunCode === activeYearCode).sort((a, b) => a.no - b.no),
    [students, activeYearCode]
  );

  const dupSummary = useMemo(() => detectDuplicates(yearStudents), [yearStudents]);
  const numbering = useMemo(() => computeNumberingSummary(yearStudents), [yearStudents]);

  const activeFilterCount =
    (filterTingkat !== 'ALL' ? 1 : 0) +
    (filterJurusan !== 'ALL' ? 1 : 0) +
    (filterRombel !== 'ALL' ? 1 : 0) +
    (filterJk !== 'ALL' ? 1 : 0) +
    (filterStatus !== 'ALL' ? 1 : 0) +
    (onlyDuplicates ? 1 : 0) +
    (onlyDuplicateNisin ? 1 : 0);

  function resetAllFilters() {
    setFilterTingkat('ALL');
    setFilterJurusan('ALL');
    setFilterRombel('ALL');
    setFilterJk('ALL');
    setFilterStatus('ALL');
    setOnlyDuplicates(false);
    setOnlyDuplicateNisin(false);
    setSearch('');
  }

  const duplicateNisinEntries = useMemo(
    () => Array.from(dupSummary.groupsByNisin.entries()),
    [dupSummary]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return yearStudents.filter((s) => {
      if (filterTingkat !== 'ALL' && s.tingkat !== filterTingkat) return false;
      if (filterJurusan !== 'ALL' && s.jurusan !== filterJurusan) return false;
      if (filterRombel !== 'ALL' && s.rombel !== filterRombel) return false;
      if (filterJk !== 'ALL' && s.jk !== filterJk) return false;
      if (filterStatus !== 'ALL' && s.keteranganAwal !== filterStatus) {
        return false;
      }
      if (onlyDuplicateNisin) {
        const info = dupSummary.byId.get(s.id);
        if (!info?.isDuplicateNisin) return false;
      } else if (onlyDuplicates) {
        const info = dupSummary.byId.get(s.id);
        if (!info?.isAnyDuplicate) return false;
      }
      if (q) {
        const hay = `${s.namaLengkap} ${s.nisn} ${s.nisin} ${s.kelas} ${s.keteranganAwal}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    yearStudents,
    search,
    filterTingkat,
    filterJurusan,
    filterRombel,
    filterJk,
    filterStatus,
    onlyDuplicates,
    onlyDuplicateNisin,
    dupSummary,
  ]);

  const counts = useMemo(() => {
    return {
      total: yearStudents.length,
      k1: yearStudents.filter((s) => s.tingkat === 1).length,
      k2: yearStudents.filter((s) => s.tingkat === 2).length,
      k3: yearStudents.filter((s) => s.tingkat === 3).length,
      tsm: yearStudents.filter((s) => s.jurusan === 'TSM').length,
      dkv: yearStudents.filter((s) => s.jurusan === 'DKV').length,
      kpr: yearStudents.filter((s) => s.jurusan === 'KPR').length,
      smk: yearStudents.filter((s) => s.keteranganAwal === 'SMK').length,
      santri: yearStudents.filter((s) => s.keteranganAwal === 'SANTRI').length,
      pindah: yearStudents.filter((s) => s.keteranganAwal === 'PINDAH SEKOLAH').length,
      diterima: yearStudents.filter((s) => s.keteranganAwal === 'DITERIMA SEKOLAH').length,
    };
  }, [yearStudents]);

  const yearLabel = formatYearLabel(activeYearCode);
  const sheetHeading = formatIndukHeading(activeYearCode);
  const sheetShortLabel = activeYearCode === '2026' ? `Induk Siswa ${SCHOOL_NAME}` : `Tahun ${yearLabel}`;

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
      {/* Compact Header & Summary Strip */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h1 className="text-xl lg:text-2xl font-bold tracking-tight text-slate-900">
              {sheetHeading}
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Tahun Ajaran {yearLabel} · Kelas 1 (X), Kelas 2 (XI), Kelas 3 (XII) · Jurusan DKV, KPR, TSM · Klik baris untuk pelacakan aktivitas real-time
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setIoModalTab('import');
                setIoModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#047857]" />
              Impor / Ekspor
            </button>
            <button
              type="button"
              onClick={() => {
                setIoModalTab('export');
                setIoModalOpen(true);
              }}
              disabled={yearStudents.length === 0}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-blue-900 bg-blue-50 hover:bg-blue-100 border border-blue-200 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              Cetak PDF
            </button>
            <button
              type="button"
              onClick={() => onAddStudent()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#1E40AF] hover:bg-blue-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Tambah Siswa
            </button>
          </div>
        </div>

        {/* Duplicate Warning Banner (Nama, NISN, atau Nomor Induk/NISIN) */}
        {dupSummary.totalDuplicateRows > 0 && (
          <div className="mt-4 px-4 py-3 rounded-lg bg-amber-50 border border-amber-300 space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-xs text-amber-950">
                <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                <div>
                  <span className="font-bold">
                    Terdeteksi {dupSummary.totalDuplicateRows} baris data ganda/sudah digunakan
                  </span>
                  <span className="block sm:inline sm:ml-1.5 text-amber-800">
                    {[
                      dupSummary.duplicateNameGroups > 0 ? `${dupSummary.duplicateNameGroups} nama sama` : null,
                      dupSummary.duplicateNisnGroups > 0 ? `${dupSummary.duplicateNisnGroups} NISN sama` : null,
                      dupSummary.duplicateNisinGroups > 0 ? `${dupSummary.duplicateNisinGroups} Nomor Induk (NISIN) sama` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}{' '}
                    pada {sheetShortLabel}.
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {dupSummary.duplicateNisinGroups > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setOnlyDuplicateNisin((prev) => {
                        const next = !prev;
                        if (next) setOnlyDuplicates(false);
                        return next;
                      });
                    }}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                      onlyDuplicateNisin
                        ? 'bg-red-700 text-white border-red-700'
                        : 'bg-white text-red-800 border-red-300 hover:bg-red-50'
                    }`}
                  >
                    {onlyDuplicateNisin ? 'Semua Siswa' : `Filter No. Induk Sama (${dupSummary.duplicateNisinGroups})`}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setOnlyDuplicates((prev) => {
                      const next = !prev;
                      if (next) setOnlyDuplicateNisin(false);
                      return next;
                    });
                  }}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                    onlyDuplicates
                      ? 'bg-amber-700 text-white border-amber-700'
                      : 'bg-white text-amber-900 border-amber-400 hover:bg-amber-100'
                  }`}
                >
                  {onlyDuplicates ? 'Tampilkan Semua Siswa' : 'Lihat Semua Data Ganda'}
                </button>
              </div>
            </div>

            {duplicateNisinEntries.length > 0 && (
              <div className="pt-2 border-t border-amber-200/90 text-xs text-red-950 space-y-1">
                <div className="font-semibold text-red-900">
                  Keterangan Nomor Induk (NISIN) yang sama:
                </div>
                <ul className="space-y-1 pl-4 list-disc marker:text-red-500">
                  {(showAllDupNisin ? duplicateNisinEntries : duplicateNisinEntries.slice(0, 5)).map(
                    ([key, group]) => (
                      <li key={key} className="leading-snug">
                        <span className="font-mono font-bold text-red-800">{group[0].nisin}</span>{' '}
                        <span className="text-red-900">dipakai oleh {group.length} siswa:</span>{' '}
                        <span className="font-medium text-slate-900">
                          {group.map((m) => `${m.namaLengkap} (No. ${m.no} · ${m.kelas})`).join(', ')}
                        </span>
                      </li>
                    )
                  )}
                </ul>
                {duplicateNisinEntries.length > 5 && (
                  <button
                    type="button"
                    onClick={() => setShowAllDupNisin((prev) => !prev)}
                    className="text-[11px] font-semibold text-red-800 hover:underline cursor-pointer pl-4"
                  >
                    {showAllDupNisin
                      ? 'Tampilkan ringkas'
                      : `Lihat ${duplicateNisinEntries.length - 5} Nomor Induk sama lainnya`}
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Clean Unboxed Numeric Breakdown */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-x-4 gap-y-3 pt-4 text-xs">
          <div>
            <div className="text-slate-500">Total Siswa</div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-900">
              {counts.total}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Kelas 1 / 2 / 3</div>
            <div className="text-sm font-bold font-mono tabular-nums text-slate-900 mt-1">
              {counts.k1} / {counts.k2} / {counts.k3}
            </div>
          </div>
          <div>
            <div className="text-slate-500">TSM · DKV · KPR</div>
            <div className="text-sm font-bold font-mono tabular-nums text-slate-900 mt-1">
              {counts.tsm} · {counts.dkv} · {counts.kpr}
            </div>
          </div>
          <div>
            <div className="text-slate-500">SMK</div>
            <div className="text-lg font-bold font-mono tabular-nums text-[#047857]">
              {counts.smk}
            </div>
          </div>
          <div>
            <div className="text-slate-500">SANTRI</div>
            <div className="text-lg font-bold font-mono tabular-nums text-teal-700">
              {counts.santri}
            </div>
          </div>
          <div>
            <div className="text-slate-500">PINDAH</div>
            <div className="text-lg font-bold font-mono tabular-nums text-amber-700">
              {counts.pindah}
            </div>
          </div>
          <div>
            <div className="text-slate-500">DITERIMA</div>
            <div className="text-lg font-bold font-mono tabular-nums text-blue-700">
              {counts.diterima}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Ditampilkan</div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-700">
              {filtered.length}
            </div>
          </div>
        </div>
      </section>

      {/* Nomor Urut Terakhir per Jurusan & Kelas */}
      {yearStudents.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Hash className="w-4 h-4 text-[#1E40AF] shrink-0" />
              <h2 className="text-xs font-bold uppercase tracking-wide text-slate-800">
                Nomor Urut Terakhir per Jurusan &amp; Kelas
              </h2>
              <span className="text-[11px] text-slate-500 hidden sm:inline">
                (Terakhir global: Urut {numbering.globalLastNoUrut ?? '-'} · Kode {numbering.globalLastKodeJurusan ?? '-'} → Lanjut {numbering.globalNextNoUrut}/{numbering.globalNextKodeJurusan})
              </span>
            </div>
            <button
              type="button"
              onClick={() => setKelasNumberingOpen((prev) => !prev)}
              aria-expanded={kelasNumberingOpen}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#1E40AF] bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{kelasNumberingOpen ? 'Tutup Rincian Kelas' : `Rincian per Kelas (${numbering.byKelas.length})`}</span>
              {kelasNumberingOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>

          {/* 3-Column Jurusan Summary */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {numbering.byJurusan.map((item) => {
              const jMeta = getJurusanMeta(item.jurusan);
              return (
                <div
                  key={item.jurusan}
                  className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`text-xs font-bold ${jMeta.badgeTextClass}`}>
                        {item.jurusan}
                      </span>
                      <span className="text-[11px] text-slate-500 truncate">
                        {item.count} siswa
                      </span>
                    </div>
                    {item.lastNoUrut ? (
                      <div className="mt-1 space-y-0.5 text-[11px] font-mono tabular-nums text-slate-700">
                        <div>
                          Terakhir: <strong className="text-slate-900">{item.lastNisin}</strong>
                        </div>
                        <div className="text-[#047857] font-semibold">
                          Berikutnya: {item.nextNisinPreview}
                        </div>
                      </div>
                    ) : (
                      <div className="mt-1 text-[11px] text-slate-500">
                        Belum ada data · mulai <span className="font-mono font-semibold text-slate-800">{item.nextNisinPreview}</span>
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onAddStudent({
                        tingkat: 1,
                        jurusan: item.jurusan,
                        rombel: 'I',
                        no: numbering.globalNextNo,
                        noUrutSiswa: item.nextNoUrut,
                        kodeJurusan: item.nextKodeJurusan,
                        kompetensiDasar: item.lastKompetensiDasar,
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-white bg-[#1E40AF] hover:bg-blue-800 rounded-md cursor-pointer whitespace-nowrap shrink-0"
                    title={`Tambah siswa ${item.jurusan} dengan nomor berikutnya (${item.nextNisinPreview})`}
                  >
                    <Plus className="w-3 h-3" />
                    <span>Lanjut</span>
                  </button>
                </div>
              );
            })}
          </div>

          {/* Expandable Per-Kelas Table */}
          {kelasNumberingOpen && numbering.byKelas.length > 0 && (
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-xs border-collapse min-w-[700px]">
                <thead className="bg-slate-100 border-b border-slate-200 text-slate-700">
                  <tr className="h-9">
                    <th className="px-3 text-left font-semibold">Kelas</th>
                    <th className="px-2 text-center font-semibold">Siswa</th>
                    <th className="px-2 text-center font-semibold">No. Tabel Terakhir</th>
                    <th className="px-2 text-center font-semibold">No. Urut Siswa</th>
                    <th className="px-2 text-center font-semibold">Kode Jurusan</th>
                    <th className="px-3 text-left font-semibold">NISIN Terakhir</th>
                    <th className="px-3 text-left font-semibold">Nomor Berikutnya</th>
                    <th className="px-3 text-right font-semibold">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {numbering.byKelas.map((k) => {
                    const jMeta = getJurusanMeta(k.jurusan);
                    return (
                      <tr key={k.kelas} className="h-9 hover:bg-blue-50/40">
                        <td className={`px-3 font-mono font-bold ${jMeta.badgeTextClass}`}>
                          {k.kelas}
                        </td>
                        <td className="px-2 text-center font-mono tabular-nums text-slate-700">
                          {k.count}
                        </td>
                        <td className="px-2 text-center font-mono tabular-nums text-slate-800">
                          {k.lastNo ?? '-'}
                        </td>
                        <td className="px-2 text-center font-mono tabular-nums font-semibold text-slate-900">
                          {k.lastNoUrut ?? '-'} <span className="text-slate-400">→</span>{' '}
                          <span className="text-[#047857]">{k.nextNoUrut}</span>
                        </td>
                        <td className="px-2 text-center font-mono tabular-nums font-semibold text-slate-900">
                          {k.lastKodeJurusan ?? '-'} <span className="text-slate-400">→</span>{' '}
                          <span className="text-[#047857]">{k.nextKodeJurusan}</span>
                        </td>
                        <td className="px-3 font-mono tabular-nums text-slate-800">
                          {k.lastNisin ?? '-'}
                        </td>
                        <td className="px-3 font-mono tabular-nums font-semibold text-[#047857]">
                          {k.nextNisinPreview}
                        </td>
                        <td className="px-3 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              onAddStudent({
                                tingkat: k.tingkat,
                                jurusan: k.jurusan,
                                rombel: k.rombel,
                                no: numbering.globalNextNo,
                                noUrutSiswa: k.nextNoUrut,
                                kodeJurusan: k.nextKodeJurusan,
                                kompetensiDasar: k.lastKompetensiDasar,
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#1E40AF] bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded cursor-pointer whitespace-nowrap"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Lanjut {k.kelas}</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Interactive Filter Toolbar */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Kelas 1, 2, 3 Segmented Control */}
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg" role="group" aria-label="Filter Tingkat Kelas">
              <button
                type="button"
                onClick={() => setFilterTingkat('ALL')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  filterTingkat === 'ALL'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Semua Kelas
              </button>
              {TINGKAT_OPTIONS.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => setFilterTingkat(t.value)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    filterTingkat === t.value
                      ? 'bg-white text-[#1E40AF] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.shortLabel}
                </button>
              ))}
            </div>

            {/* Jurusan DKV, KPR, TSM Segmented Control */}
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg" role="group" aria-label="Filter Jurusan">
              <button
                type="button"
                onClick={() => setFilterJurusan('ALL')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  filterJurusan === 'ALL'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Semua Jurusan
              </button>
              {JURUSAN_OPTIONS.map((j) => (
                <button
                  key={j.code}
                  type="button"
                  onClick={() => setFilterJurusan(j.code)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    filterJurusan === j.code
                      ? 'bg-white text-[#1E40AF] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {j.code}
                </button>
              ))}
            </div>

            {/* Expandable Filter Menu Button */}
            <button
              type="button"
              onClick={() => setFilterMenuOpen((prev) => !prev)}
              aria-expanded={filterMenuOpen}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                filterMenuOpen || activeFilterCount > 0
                  ? 'bg-blue-50 text-[#1E40AF] border-blue-300'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filter{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
            </button>

            {(activeFilterCount > 0 || search.trim() !== '') && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>

          <div className="relative w-full xl:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, NISN, NISIN, kelas..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>

        {/* Comprehensive Collapsible Filter Menu */}
        {filterMenuOpen && (
          <div className="pt-3 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Tingkat Kelas
              </label>
              <select
                value={filterTingkat === 'ALL' ? 'ALL' : String(filterTingkat)}
                onChange={(e) =>
                  setFilterTingkat(
                    e.target.value === 'ALL' ? 'ALL' : (Number(e.target.value) as Tingkat)
                  )
                }
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="ALL">Semua Kelas</option>
                {TINGKAT_OPTIONS.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Jurusan
              </label>
              <select
                value={filterJurusan}
                onChange={(e) => setFilterJurusan(e.target.value as Jurusan | 'ALL')}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="ALL">Semua Jurusan</option>
                {JURUSAN_OPTIONS.map((j) => (
                  <option key={j.code} value={j.code}>
                    {j.code} — {j.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Rombel
              </label>
              <select
                value={filterRombel}
                onChange={(e) => setFilterRombel(e.target.value as Rombel | 'ALL')}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="ALL">Semua Rombel</option>
                {ROMBEL_OPTIONS.map((r) => (
                  <option key={r} value={r}>
                    Rombel {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Jenis Kelamin
              </label>
              <select
                value={filterJk}
                onChange={(e) => setFilterJk(e.target.value as JenisKelamin | 'ALL')}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="ALL">Semua (L &amp; P)</option>
                <option value="L">L (Laki-laki)</option>
                <option value="P">P (Perempuan)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Keterangan Status
              </label>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value as KeteranganStatus | 'ALL')}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="ALL">Semua Status</option>
                {STATUS_OPTIONS.map((st) => (
                  <option key={st.value} value={st.value}>
                    {st.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2 lg:col-span-5 flex flex-wrap items-center justify-between gap-2 pt-1">
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={onlyDuplicates}
                  onChange={(e) => setOnlyDuplicates(e.target.checked)}
                  className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                />
                <span>Tampilkan hanya data ganda (Nama, NISN, atau Nomor Induk/NISIN sama)</span>
              </label>
              <button
                type="button"
                onClick={resetAllFilters}
                className="text-xs font-semibold text-[#1E40AF] hover:underline cursor-pointer"
              >
                Reset semua filter
              </button>
            </div>
          </div>
        )}

        {/* Quick Status filter row */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
          <span className="text-xs text-slate-500 mr-1.5">Keterangan:</span>
          <button
            type="button"
            onClick={() => setFilterStatus('ALL')}
            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              filterStatus === 'ALL'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Semua
          </button>
          {STATUS_OPTIONS.map((st) => (
            <button
              key={st.value}
              type="button"
              onClick={() => setFilterStatus(st.value)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                filterStatus === st.value
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
      </section>

      {/* Main Excel-Inspired Buku Induk Spreadsheet */}
      <section className="bg-white border border-slate-300 rounded-xl overflow-hidden">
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
              <p className="text-xs text-slate-600 leading-relaxed mb-6">
                Tambahkan siswa pertama secara manual, atau muat 10 data contoh dari tabel gambar (TSM, DKV, KPR untuk Kelas 1, 2, 3 lengkap dengan keterangan SMK, SANTRI, PINDAH SEKOLAH, dan DITERIMA SEKOLAH).
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleSampleClick}
                  disabled={loadingSample}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-900 bg-[#FFEB3B] hover:bg-yellow-400 border border-amber-400 rounded-lg transition-colors cursor-pointer"
                >
                  <Database className="w-4 h-4" />
                  {loadingSample ? 'Memuat Data...' : 'Muat Data Contoh (2026/2027)'}
                </button>
                <button
                  type="button"
                  onClick={() => onAddStudent()}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#1E40AF] hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Tambah Siswa Pertama
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto ledger-scroll">
            <table className="w-full border-collapse text-xs min-w-[940px]">
              <thead className="sticky top-0 z-10">
                <tr className="h-11">
                  {/* Blue header band matching screenshot */}
                  <th className="bg-[#3760AC] text-white font-bold text-center border-r border-b-2 border-slate-900 px-2 w-12">
                    <span className="underline">NO</span>
                  </th>
                  <th className="bg-[#3760AC] text-white font-bold text-center border-r border-b-2 border-slate-900 px-2 w-36">
                    <span className="underline">KETERANGAN</span>
                  </th>
                  <th className="bg-[#3760AC] text-white font-bold text-center border-r border-b-2 border-slate-900 px-3 min-w-[230px]">
                    <span className="underline">NAMA LENGKAP</span>
                  </th>
                  <th className="bg-[#3760AC] text-white font-bold text-center border-r border-b-2 border-slate-900 px-2 w-11">
                    <span className="underline">JK</span>
                  </th>
                  <th className="bg-[#3760AC] text-white font-bold text-center border-r border-b-2 border-slate-900 px-2 w-28">
                    <span className="underline">NISN</span>
                  </th>
                  <th className="bg-[#3760AC] text-white font-bold text-center border-r-2 border-b-2 border-slate-900 px-2 w-28">
                    <span className="underline">KELAS</span>
                  </th>
                  {/* Gold header band matching screenshot */}
                  <th className="bg-[#FFEB3B] text-slate-900 font-bold text-center border-r border-b-2 border-slate-900 px-2 w-20 leading-tight">
                    <span className="underline">NO URUT<br />SISWA</span>
                  </th>
                  <th className="bg-[#FFEB3B] text-slate-900 font-bold text-center border-r border-b-2 border-slate-900 px-2 w-20 leading-tight">
                    <span className="underline">KODE<br />JURUSAN</span>
                  </th>
                  <th className="bg-[#FFEB3B] text-slate-900 font-bold text-center border-r border-b-2 border-slate-900 px-2 w-24 leading-tight">
                    <span className="underline">KOMPETENSI<br />DASAR</span>
                  </th>
                  <th className="bg-[#FFEB3B] text-slate-900 font-bold text-center border-r border-b-2 border-slate-900 px-2 w-32">
                    <span className="underline">NISIN</span>
                  </th>
                  <th className="bg-[#FFEB3B] text-slate-900 font-bold text-center border-b-2 border-slate-900 px-2 w-12">
                    <span className="sr-only">Detail</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="py-12 text-center text-slate-500">
                      Tidak ada siswa yang sesuai dengan filter pencarian saat ini.
                    </td>
                  </tr>
                ) : (
                  filtered.map((student) => {
                    const awalMeta = getStatusMeta(student.keteranganAwal);
                    const jMeta = getJurusanMeta(student.jurusan);
                    const dupInfo = dupSummary.byId.get(student.id);
                    const isDup = Boolean(dupInfo?.isAnyDuplicate);

                    return (
                      <tr
                        key={student.id}
                        className={`h-9 border-b border-slate-200 transition-colors group ${
                          isDup
                            ? 'bg-amber-50/75 hover:bg-amber-100/70'
                            : 'hover:bg-blue-50/40'
                        }`}
                      >
                        <td className="border-r border-slate-200 text-center font-mono tabular-nums font-semibold text-slate-800 px-2">
                          {student.no}
                        </td>

                        {/* Editable Keterangan cell */}
                        <td className={`border-r border-slate-300 p-0 ${awalMeta.cellClass}`}>
                          <select
                            aria-label={`Keterangan ${student.namaLengkap}`}
                            value={student.keteranganAwal}
                            onChange={(e) =>
                              void onQuickStatus(
                                student,
                                'keteranganAwal',
                                e.target.value as KeteranganStatus,
                                true
                              )
                            }
                            className="w-full h-9 px-1.5 text-center text-[11px] font-bold bg-transparent text-inherit focus:outline-none focus:ring-2 focus:ring-inset focus:ring-slate-900 cursor-pointer"
                          >
                            {STATUS_OPTIONS.map((opt) => (
                              <option
                                key={opt.value}
                                value={opt.value}
                                className="bg-white text-slate-900 font-medium"
                              >
                                {opt.value === '0' ? '0' : opt.label}
                              </option>
                            ))}
                          </select>
                        </td>

                        {/* Nama Lengkap (with explicit duplicate indicator when applicable) */}
                        <td className="border-r border-slate-200 px-3">
                          <button
                            type="button"
                            onClick={() => onSelectStudent(student)}
                            className="w-full text-left cursor-pointer flex items-center justify-between gap-2 min-w-0"
                            title={
                              dupInfo?.isAnyDuplicate
                                ? `Perhatian: ${dupInfo.conflictReasons.join(', ')} — juga digunakan oleh ${dupInfo.otherMatches.map((m) => `${m.namaLengkap} (${m.kelas})`).join(', ')}`
                                : `${student.namaLengkap} — Klik untuk lacak aktivitas`
                            }
                          >
                            <span className="font-medium text-slate-900 hover:text-[#1E40AF] truncate">
                              {student.namaLengkap}
                            </span>
                            {dupInfo?.isAnyDuplicate && (
                              <span className="inline-flex flex-wrap items-center justify-end gap-1 shrink-0">
                                {dupInfo.isDuplicateNisin && (
                                  <span className="text-[10px] font-bold text-red-800 bg-red-100 border border-red-200 px-1.5 py-0.5 rounded whitespace-nowrap">
                                    No. Induk sama
                                  </span>
                                )}
                                {dupInfo.isDuplicateName && (
                                  <span className="text-[10px] font-bold text-amber-800 whitespace-nowrap">
                                    Nama ×{dupInfo.nameCount}
                                  </span>
                                )}
                                {!dupInfo.isDuplicateNisin && !dupInfo.isDuplicateName && dupInfo.isDuplicateNisn && (
                                  <span className="text-[10px] font-bold text-amber-800 whitespace-nowrap">
                                    NISN sama
                                  </span>
                                )}
                              </span>
                            )}
                          </button>
                        </td>

                        <td className="border-r border-slate-200 text-center font-mono font-medium text-slate-700 px-1">
                          {student.jk}
                        </td>

                        <td
                          className={`border-r border-slate-200 text-center font-mono tabular-nums px-2 py-1 ${
                            dupInfo?.isDuplicateNisn ? 'bg-amber-100/90 text-amber-950 font-bold' : 'text-slate-800'
                          }`}
                          title={
                            dupInfo?.isDuplicateNisn
                              ? `NISN sudah digunakan oleh: ${dupInfo.otherNisnMatches.map((m) => `${m.namaLengkap} (${m.kelas})`).join(', ')}`
                              : undefined
                          }
                        >
                          <div>{student.nisn}</div>
                          {dupInfo?.isDuplicateNisn && (
                            <div className="text-[10px] font-sans font-semibold text-amber-900 leading-tight mt-0.5">
                              Sama dgn No. {dupInfo.otherNisnMatches.map((m) => m.no).join(', ')}
                            </div>
                          )}
                        </td>

                        <td className={`border-r-2 border-slate-300 text-center font-mono font-semibold px-2 ${jMeta.badgeTextClass}`}>
                          {student.kelas}
                        </td>

                        <td className="border-r border-slate-200 text-center font-mono tabular-nums text-slate-800 px-2">
                          {student.noUrutSiswa}
                        </td>

                        <td className="border-r border-slate-200 text-center font-mono tabular-nums text-slate-800 px-2">
                          {student.kodeJurusan}
                        </td>

                        <td className="border-r border-slate-200 text-center font-mono tabular-nums text-slate-800 px-2">
                          {student.kompetensiDasar}
                        </td>

                        <td
                          className={`border-r border-slate-200 text-center font-mono tabular-nums font-medium px-2 py-1 ${
                            dupInfo?.isDuplicateNisin
                              ? 'bg-red-50 text-red-950 font-bold ring-1 ring-inset ring-red-300'
                              : 'text-slate-900'
                          }`}
                          title={
                            dupInfo?.isDuplicateNisin
                              ? `Nomor Induk (NISIN) sama dengan: ${dupInfo.otherNisinMatches.map((m) => `${m.namaLengkap} (No. ${m.no} · ${m.kelas})`).join(', ')}`
                              : undefined
                          }
                        >
                          <div>{student.nisin}</div>
                          {dupInfo?.isDuplicateNisin && (
                            <div className="text-[10px] font-sans font-semibold text-red-800 leading-tight mt-0.5">
                              No. Induk sama · dgn No.{' '}
                              {dupInfo.otherNisinMatches.map((m) => m.no).join(', ')}
                            </div>
                          )}
                        </td>

                        <td className="text-center p-0">
                          <button
                            type="button"
                            onClick={() => onSelectStudent(student)}
                            className="w-full h-9 inline-flex items-center justify-center text-slate-400 group-hover:text-[#1E40AF] cursor-pointer"
                            aria-label={`Buka riwayat ${student.namaLengkap}`}
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Excel-style Academic Year Sheet Tabs */}
        <div className="bg-slate-100 border-t border-slate-300 px-3 py-1.5 flex items-center gap-1 overflow-x-auto">
          <span className="text-[11px] text-slate-500 mr-2 whitespace-nowrap">Sheet Tahun:</span>
          {academicYears.map((yr) => {
            const isActive = yr.code === activeYearCode;
            return (
              <div
                key={yr.code}
                className={`inline-flex items-center rounded-t-md border-b-2 transition-colors shrink-0 ${
                  isActive
                    ? 'bg-white text-[#047857] border-[#047857]'
                    : 'bg-transparent text-slate-600 border-transparent hover:bg-slate-200/70'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectYear(yr.code)}
                  title={yr.code === '2026' ? `Induk Siswa ${SCHOOL_NAME} (2025/2026)` : `Tahun Ajaran ${yr.label}`}
                  className="pl-3 pr-2 py-1 text-xs font-mono font-semibold cursor-pointer whitespace-nowrap"
                >
                  {yr.code === '2026' ? `2026 · ${SCHOOL_NAME}` : yr.code}
                </button>
                {academicYears.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteYear(yr);
                    }}
                    className={`pr-2 pl-0.5 py-1 transition-colors cursor-pointer ${
                      isActive
                        ? 'text-slate-400 hover:text-red-600'
                        : 'text-slate-400 hover:text-red-600'
                    }`}
                    title={`Hapus sheet tahun ${yr.code} (${yr.label})`}
                    aria-label={`Hapus sheet tahun ${yr.code}`}
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}
          <button
            type="button"
            onClick={onAddYear}
            className="ml-1 inline-flex items-center justify-center w-7 h-7 rounded-md text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer shrink-0"
            title="Tambah Tahun Ajaran Baru"
            aria-label="Tambah Tahun Ajaran Baru"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              const currentYear = academicYears.find((y) => y.code === activeYearCode);
              if (currentYear) onClearYearData(currentYear);
            }}
            className="ml-1 inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-amber-800 hover:bg-amber-50 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
            title={`Hapus seluruh data pada sheet tahun ${activeYearCode} tanpa menghapus tab`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Kosongkan Sheet</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const currentYear = academicYears.find((y) => y.code === activeYearCode);
              if (currentYear) onDeleteYear(currentYear, true);
            }}
            disabled={academicYears.length <= 1}
            className="ml-0.5 inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50 disabled:text-slate-400 disabled:hover:bg-transparent disabled:cursor-not-allowed rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
            title={
              academicYears.length <= 1
                ? 'Minimal harus ada 1 sheet tahun ajaran'
                : `Hapus sheet tahun ${activeYearCode} beserta seluruh datanya`
            }
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Hapus Sheet</span>
          </button>
          <span className="ml-auto text-[11px] text-slate-500 hidden sm:inline whitespace-nowrap pl-3">
            Menampilkan {filtered.length} dari {yearStudents.length} siswa · {sheetShortLabel}
          </span>
        </div>
      </section>

      <ImportExportModal
        open={ioModalOpen}
        initialTab={ioModalTab}
        tahunCode={activeYearCode}
        yearStudents={yearStudents}
        onClose={() => setIoModalOpen(false)}
        onBulkImport={onBulkImport}
      />
    </div>
  );
}
