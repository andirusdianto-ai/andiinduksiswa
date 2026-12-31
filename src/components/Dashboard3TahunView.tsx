import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  FileDown,
  Info,
  Minus,
} from 'lucide-react';
import type { AcademicYear, AnnualRecap, Jurusan, Student } from '../types/induk';
import { formatYearLabel, JURUSAN_OPTIONS, SCHOOL_NAME } from '../lib/constants';
import {
  exportDashboard3TahunPDF,
  type ThreeYearSummaryRow,
} from '../lib/pdfExport';

interface Dashboard3TahunViewProps {
  activeYearCode: string;
  academicYears: AcademicYear[];
  students: Student[];
  recaps: AnnualRecap[];
  onOpenYearInduk: (tahunCode: string) => void;
}

type YearDataSource = 'live' | 'snapshot' | 'empty';

interface YearMetric extends ThreeYearSummaryRow {
  source: YearDataSource;
  hasSheet: boolean;
  snapshotNote?: string;
}

function formatDelta(current: number, prev: number | null): {
  diff: number;
  pct: number | null;
  label: string;
} {
  if (prev === null) return { diff: 0, pct: null, label: 'Tahun awal pembanding' };
  const diff = current - prev;
  const pct = prev > 0 ? Math.round((diff / prev) * 100) : null;
  const sign = diff > 0 ? '+' : '';
  const pctText = pct !== null ? ` (${sign}${pct}%)` : '';
  return {
    diff,
    pct,
    label: `${sign}${diff} siswa${pctText}`,
  };
}

function timestampMs(val: unknown): number {
  if (!val) return 0;
  if (val instanceof Date) return val.getTime();
  if (
    typeof val === 'object' &&
    val !== null &&
    'toMillis' in val &&
    typeof (val as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export function Dashboard3TahunView({
  activeYearCode,
  academicYears,
  students,
  recaps,
  onOpenYearInduk,
}: Dashboard3TahunViewProps) {
  const [jurusanFilter, setJurusanFilter] = useState<Jurusan | 'ALL'>('ALL');
  const [anchorOverride, setAnchorOverride] = useState<string>('AUTO');

  // Collect all candidate numeric year codes from live students, recaps, and academic year sheets
  const candidateYears = useMemo(() => {
    const set = new Set<string>();
    for (const y of academicYears) {
      if (/^\d{4}$/.test(y.code)) set.add(y.code);
    }
    for (const s of students) {
      if (/^\d{4}$/.test(s.tahunCode)) set.add(s.tahunCode);
    }
    for (const r of recaps) {
      if (/^\d{4}$/.test(r.tahunCode)) set.add(r.tahunCode);
    }
    if (/^\d{4}$/.test(activeYearCode)) set.add(activeYearCode);
    return Array.from(set).sort((a, b) => Number(b) - Number(a));
  }, [academicYears, students, recaps, activeYearCode]);

  // Determine the latest anchor year (defaults to newest year with actual data, else activeYearCode)
  const autoAnchorYear = useMemo(() => {
    const yearsWithData = new Set<string>();
    for (const s of students) {
      if (/^\d{4}$/.test(s.tahunCode)) yearsWithData.add(s.tahunCode);
    }
    for (const r of recaps) {
      if (/^\d{4}$/.test(r.tahunCode)) yearsWithData.add(r.tahunCode);
    }
    const sortedWithData = Array.from(yearsWithData).sort((a, b) => Number(b) - Number(a));
    if (sortedWithData.length > 0) return sortedWithData[0];
    return /^\d{4}$/.test(activeYearCode) ? activeYearCode : '2027';
  }, [students, recaps, activeYearCode]);

  const effectiveAnchor = anchorOverride === 'AUTO' ? autoAnchorYear : anchorOverride;

  const targetCodes = useMemo(() => {
    const end = parseInt(effectiveAnchor, 10) || 2027;
    return [String(end - 2), String(end - 1), String(end)];
  }, [effectiveAnchor]);

  // Map latest snapshot per year code for fallback when live students aren't kept
  const latestRecapByYear = useMemo(() => {
    const map = new Map<string, AnnualRecap>();
    for (const r of recaps) {
      const existing = map.get(r.tahunCode);
      if (!existing || timestampMs(r.createdAt) >= timestampMs(existing.createdAt)) {
        map.set(r.tahunCode, r);
      }
    }
    return map;
  }, [recaps]);

  const sheetCodeSet = useMemo(
    () => new Set(academicYears.map((y) => y.code)),
    [academicYears]
  );

  // Compute exact 3-year metrics
  const yearMetrics: YearMetric[] = useMemo(() => {
    return targetCodes.map((code) => {
      const label = formatYearLabel(code);
      const liveAll = students.filter((s) => s.tahunCode === code);
      const liveRows =
        jurusanFilter === 'ALL'
          ? liveAll
          : liveAll.filter((s) => s.jurusan === jurusanFilter);

      if (liveAll.length > 0) {
        return {
          tahunCode: code,
          tahunLabel: label,
          source: 'live',
          sourceLabel: 'Data Aktif',
          hasSheet: sheetCodeSet.has(code),
          total: liveRows.length,
          lCount: liveRows.filter((s) => s.jk === 'L').length,
          pCount: liveRows.filter((s) => s.jk === 'P').length,
          tsm: liveRows.filter((s) => s.jurusan === 'TSM').length,
          dkv: liveRows.filter((s) => s.jurusan === 'DKV').length,
          kpr: liveRows.filter((s) => s.jurusan === 'KPR').length,
          k1: liveRows.filter((s) => s.tingkat === 1).length,
          k2: liveRows.filter((s) => s.tingkat === 2).length,
          k3: liveRows.filter((s) => s.tingkat === 3).length,
          smk: liveRows.filter((s) => s.keteranganAkhir === 'SMK').length,
          santri: liveRows.filter((s) => s.keteranganAkhir === 'SANTRI').length,
          pindah: liveRows.filter((s) => s.keteranganAkhir === 'PINDAH SEKOLAH').length,
          diterima: liveRows.filter((s) => s.keteranganAkhir === 'DITERIMA SEKOLAH').length,
          belum: liveRows.filter((s) => s.keteranganAkhir === '0').length,
        };
      }

      const snap = latestRecapByYear.get(code);
      if (snap) {
        if (jurusanFilter === 'ALL') {
          return {
            tahunCode: code,
            tahunLabel: label,
            source: 'snapshot',
            sourceLabel: 'Snapshot Arsip',
            snapshotNote: snap.snapshotName,
            hasSheet: sheetCodeSet.has(code),
            total: snap.totalSiswa,
            lCount: snap.totalL,
            pCount: snap.totalP,
            tsm: snap.byJurusan.TSM ?? 0,
            dkv: snap.byJurusan.DKV ?? 0,
            kpr: snap.byJurusan.KPR ?? 0,
            k1: snap.byTingkat['1'] ?? 0,
            k2: snap.byTingkat['2'] ?? 0,
            k3: snap.byTingkat['3'] ?? 0,
            smk: snap.byStatus.SMK ?? 0,
            santri: snap.byStatus.SANTRI ?? 0,
            pindah: snap.byStatus['PINDAH SEKOLAH'] ?? 0,
            diterima: snap.byStatus['DITERIMA SEKOLAH'] ?? 0,
            belum: snap.byStatus['0'] ?? 0,
          };
        }
        // Snapshot stores aggregate gender/tingkat/status only, so only major total is exact
        const majorTotal = snap.byJurusan[jurusanFilter] ?? 0;
        return {
          tahunCode: code,
          tahunLabel: label,
          source: 'snapshot',
          sourceLabel: `Snapshot (Total ${jurusanFilter})`,
          snapshotNote: snap.snapshotName,
          hasSheet: sheetCodeSet.has(code),
          total: majorTotal,
          lCount: 0,
          pCount: 0,
          tsm: jurusanFilter === 'TSM' ? majorTotal : 0,
          dkv: jurusanFilter === 'DKV' ? majorTotal : 0,
          kpr: jurusanFilter === 'KPR' ? majorTotal : 0,
          k1: 0,
          k2: 0,
          k3: 0,
          smk: 0,
          santri: 0,
          pindah: 0,
          diterima: 0,
          belum: 0,
        };
      }

      return {
        tahunCode: code,
        tahunLabel: label,
        source: 'empty',
        sourceLabel: 'Belum ada data',
        hasSheet: sheetCodeSet.has(code),
        total: 0,
        lCount: 0,
        pCount: 0,
        tsm: 0,
        dkv: 0,
        kpr: 0,
        k1: 0,
        k2: 0,
        k3: 0,
        smk: 0,
        santri: 0,
        pindah: 0,
        diterima: 0,
        belum: 0,
      };
    });
  }, [targetCodes, students, jurusanFilter, latestRecapByYear, sheetCodeSet]);

  const latest = yearMetrics[2];
  const prevYear = yearMetrics[1];
  const cumulativeTotal = yearMetrics.reduce((acc, m) => acc + m.total, 0);
  const cumulativeDiterima = yearMetrics.reduce((acc, m) => acc + m.diterima, 0);
  const cumulativePindah = yearMetrics.reduce((acc, m) => acc + m.pindah, 0);
  const latestActiveCount = latest.smk + latest.santri;
  const yoy = formatDelta(latest.total, prevYear.source !== 'empty' ? prevYear.total : null);
  const emptyYears = yearMetrics.filter((m) => m.source === 'empty');
  const hasSnapshotWithFilter =
    jurusanFilter !== 'ALL' && yearMetrics.some((m) => m.source === 'snapshot');

  // Recharts datasets
  const trendChartData = yearMetrics.map((m) => ({
    tahun: m.tahunLabel,
    'Total Siswa': m.total,
    'Laki-laki (L)': m.lCount,
    'Perempuan (P)': m.pCount,
  }));

  const jurusanChartData = yearMetrics.map((m) => ({
    tahun: m.tahunLabel,
    TSM: m.tsm,
    DKV: m.dkv,
    KPR: m.kpr,
  }));

  const tingkatChartData = yearMetrics.map((m) => ({
    tahun: m.tahunLabel,
    'Kelas 1 (X)': m.k1,
    'Kelas 2 (XI)': m.k2,
    'Kelas 3 (XII)': m.k3,
  }));

  const statusChartData = yearMetrics.map((m) => ({
    tahun: m.tahunLabel,
    SMK: m.smk,
    SANTRI: m.santri,
    'PINDAH': m.pindah,
    'DITERIMA': m.diterima,
  }));

  const jurusanLabel =
    jurusanFilter === 'ALL' ? 'Semua Jurusan (TSM, DKV, KPR)' : `Jurusan ${jurusanFilter}`;

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl lg:text-2xl font-bold tracking-tight text-slate-900">
            Dashboard Data Siswa 3 Tahun Terakhir
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {SCHOOL_NAME} · Perbandingan {yearMetrics[0].tahunLabel} s.d. {yearMetrics[2].tahunLabel} · Menggabungkan data aktif Buku Induk dan arsip Snapshot Tahunan
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <select
            aria-label="Pilih Tahun Akhir 3 Tahun"
            value={anchorOverride}
            onChange={(e) => setAnchorOverride(e.target.value)}
            className="px-3 py-2 text-xs font-mono font-semibold bg-slate-50 border border-slate-300 rounded-lg text-slate-800"
          >
            <option value="AUTO">Otomatis ({formatYearLabel(autoAnchorYear)})</option>
            {candidateYears.map((code) => (
              <option key={code} value={code}>
                s.d. {formatYearLabel(code)} ({code})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() =>
              exportDashboard3TahunPDF({
                rows: yearMetrics,
                jurusanFilter: jurusanLabel,
              })
            }
            disabled={cumulativeTotal === 0}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#1E40AF] hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileDown className="w-4 h-4" />
            Unduh PDF 3 Tahun
          </button>
        </div>
      </section>

      {/* Filter Jurusan Bar */}
      <section className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg" role="group" aria-label="Filter Jurusan 3 Tahun">
          <button
            type="button"
            onClick={() => setJurusanFilter('ALL')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              jurusanFilter === 'ALL'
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
              onClick={() => setJurusanFilter(j.code)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                jurusanFilter === j.code
                  ? 'bg-white text-[#1E40AF] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {j.code}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
          {yearMetrics.map((m) => (
            <span
              key={m.tahunCode}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border font-medium ${
                m.source === 'live'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : m.source === 'snapshot'
                    ? 'bg-blue-50 border-blue-200 text-blue-800'
                    : 'bg-slate-50 border-slate-200 text-slate-500'
              }`}
            >
              <span className="font-mono font-bold">{m.tahunLabel}</span>
              <span>· {m.source === 'live' ? 'Data Aktif' : m.source === 'snapshot' ? 'Snapshot' : 'Kosong'}</span>
            </span>
          ))}
        </div>
      </section>

      {/* Honest Data Availability Notices */}
      {(emptyYears.length > 0 || hasSnapshotWithFilter) && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs text-amber-950 flex items-start gap-2.5">
          <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            {emptyYears.length > 0 && (
              <p>
                Belum ada data siswa atau snapshot pada tahun ajaran{' '}
                <strong>{emptyYears.map((y) => y.tahunLabel).join(', ')}</strong>. Tambahkan tab
                tahun ajaran di Buku Induk atau simpan snapshot tahunan agar perbandingan 3 tahun
                terisi penuh.
              </p>
            )}
            {hasSnapshotWithFilter && (
              <p>
                Sebagian tahun hanya bersumber dari <strong>Snapshot Arsip</strong> sehingga saat
                difilter per jurusan hanya menampilkan total siswa jurusan tersebut (rincian
                L/P, tingkat, dan status hanya tersedia untuk tahun dengan data aktif).
              </p>
            )}
          </div>
        </div>
      )}

      {/* Top KPI Strip */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-2 lg:grid-cols-5 gap-x-6 gap-y-4">
        <div>
          <div className="text-xs text-slate-500">Siswa {latest.tahunLabel}</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {latest.total}
          </div>
          <div
            className={`mt-1 inline-flex items-center gap-1 text-[11px] font-semibold ${
              prevYear.source === 'empty'
                ? 'text-slate-500'
                : yoy.diff > 0
                  ? 'text-[#047857]'
                  : yoy.diff < 0
                    ? 'text-red-700'
                    : 'text-slate-600'
            }`}
          >
            {prevYear.source === 'empty' ? (
              <Minus className="w-3 h-3" />
            ) : yoy.diff > 0 ? (
              <ArrowUpRight className="w-3.5 h-3.5" />
            ) : yoy.diff < 0 ? (
              <ArrowDownRight className="w-3.5 h-3.5" />
            ) : (
              <Minus className="w-3 h-3" />
            )}
            <span>{yoy.label}</span>
          </div>
        </div>

        <div>
          <div className="text-xs text-slate-500">Total Kumulatif 3 Tahun</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#1E40AF] mt-1">
            {cumulativeTotal}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Akumulasi {yearMetrics[0].tahunLabel}–{yearMetrics[2].tahunLabel}
          </div>
        </div>

        <div>
          <div className="text-xs text-slate-500">Laki-laki / Perempuan ({latest.tahunLabel})</div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1.5">
            {latest.lCount} <span className="text-slate-400 font-normal">/</span> {latest.pCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {latest.total > 0
              ? `${Math.round((latest.lCount / latest.total) * 100)}% L · ${Math.round((latest.pCount / latest.total) * 100)}% P`
              : 'Belum ada data'}
          </div>
        </div>

        <div>
          <div className="text-xs text-slate-500">Status SMK + SANTRI</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#047857] mt-1">
            {latestActiveCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            SMK {latest.smk} · SANTRI {latest.santri} ({latest.tahunLabel})
          </div>
        </div>

        <div>
          <div className="text-xs text-slate-500">Mutasi 3 Tahun</div>
          <div className="text-xl font-bold font-mono tabular-nums mt-1.5">
            <span className="text-blue-700">+{cumulativeDiterima}</span>{' '}
            <span className="text-slate-400 font-normal">/</span>{' '}
            <span className="text-amber-700">-{cumulativePindah}</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Diterima / Pindah Sekolah
          </div>
        </div>
      </section>

      {/* Interactive Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-sm font-bold text-slate-900 mb-0.5">
            Tren Total Siswa &amp; Jenis Kelamin (3 Tahun)
          </h2>
          <p className="text-xs text-slate-500 mb-4">{jurusanLabel}</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trendChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="tahun" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Total Siswa" fill="#1E40AF" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Laki-laki (L)" fill="#0F766E" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Perempuan (P)" fill="#D97706" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-sm font-bold text-slate-900 mb-0.5">
            Perbandingan Siswa per Jurusan (3 Tahun)
          </h2>
          <p className="text-xs text-slate-500 mb-4">TSM, DKV, dan KPR</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={jurusanChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="tahun" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="TSM" fill="#1E40AF" radius={[4, 4, 0, 0]} />
                <Bar dataKey="DKV" fill="#0F766E" radius={[4, 4, 0, 0]} />
                <Bar dataKey="KPR" fill="#B45309" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-sm font-bold text-slate-900 mb-0.5">
            Komposisi Tingkat Kelas (3 Tahun)
          </h2>
          <p className="text-xs text-slate-500 mb-4">Kelas 1 (X), Kelas 2 (XI), Kelas 3 (XII)</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={tingkatChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="tahun" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Kelas 1 (X)" fill="#2563EB" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Kelas 2 (XI)" fill="#0D9488" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Kelas 3 (XII)" fill="#64748B" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-sm font-bold text-slate-900 mb-0.5">
            Tren Keterangan Status Akhir (3 Tahun)
          </h2>
          <p className="text-xs text-slate-500 mb-4">SMK, SANTRI, PINDAH, DITERIMA</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="tahun" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="SMK" fill="#047857" radius={[4, 4, 0, 0]} />
                <Bar dataKey="SANTRI" fill="#0F766E" radius={[4, 4, 0, 0]} />
                <Bar dataKey="PINDAH" fill="#D97706" radius={[4, 4, 0, 0]} />
                <Bar dataKey="DITERIMA" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Comparative Matrix Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Tabel Perbandingan Data Siswa 3 Tahun Terakhir
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Klik tahun ajaran untuk membuka langsung lembar Buku Induk tahun tersebut.
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse min-w-[640px]">
            <thead>
              <tr className="bg-[#3760AC] text-white h-12">
                <th className="px-4 text-left font-bold w-64">Indikator</th>
                {yearMetrics.map((m) => (
                  <th key={m.tahunCode} className="px-3 text-center font-bold">
                    <button
                      type="button"
                      onClick={() => onOpenYearInduk(m.tahunCode)}
                      className="inline-flex items-center gap-1 hover:underline cursor-pointer"
                      title={`Buka Buku Induk ${m.tahunLabel}`}
                    >
                      <span className="font-mono">{m.tahunLabel}</span>
                      <ArrowRight className="w-3 h-3 opacity-80" />
                    </button>
                    <div className="text-[10px] font-normal text-blue-100 mt-0.5">
                      {m.sourceLabel}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              <tr className="h-10 bg-blue-50/70 font-bold text-slate-900">
                <td className="px-4">Total Siswa</td>
                {yearMetrics.map((m) => (
                  <td key={m.tahunCode} className="px-3 text-center font-mono tabular-nums text-sm">
                    {m.total}
                  </td>
                ))}
              </tr>
              <tr className="h-9">
                <td className="px-4 text-slate-600">Pertumbuhan vs Tahun Sebelumnya</td>
                {yearMetrics.map((m, idx) => {
                  const prev = idx > 0 ? yearMetrics[idx - 1] : null;
                  if (!prev || prev.source === 'empty' || m.source === 'empty') {
                    return (
                      <td key={m.tahunCode} className="px-3 text-center text-slate-400">
                        -
                      </td>
                    );
                  }
                  const d = formatDelta(m.total, prev.total);
                  return (
                    <td
                      key={m.tahunCode}
                      className={`px-3 text-center font-mono tabular-nums font-semibold ${
                        d.diff > 0
                          ? 'text-[#047857]'
                          : d.diff < 0
                            ? 'text-red-700'
                            : 'text-slate-600'
                      }`}
                    >
                      {d.label}
                    </td>
                  );
                })}
              </tr>
              <tr className="h-9 hover:bg-slate-50">
                <td className="px-4 text-slate-700">Laki-laki (L)</td>
                {yearMetrics.map((m) => (
                  <td key={m.tahunCode} className="px-3 text-center font-mono tabular-nums">
                    {m.lCount}
                  </td>
                ))}
              </tr>
              <tr className="h-9 hover:bg-slate-50">
                <td className="px-4 text-slate-700">Perempuan (P)</td>
                {yearMetrics.map((m) => (
                  <td key={m.tahunCode} className="px-3 text-center font-mono tabular-nums">
                    {m.pCount}
                  </td>
                ))}
              </tr>
              <tr className="h-9 bg-slate-50/70">
                <td className="px-4 font-semibold text-slate-800">Jurusan TSM</td>
                {yearMetrics.map((m) => (
                  <td key={m.tahunCode} className="px-3 text-center font-mono tabular-nums">
                    {m.tsm}
                  </td>
                ))}
              </tr>
              <tr className="h-9 bg-slate-50/70">
                <td className="px-4 font-semibold text-slate-800">Jurusan DKV</td>
                {yearMetrics.map((m) => (
                  <td key={m.tahunCode} className="px-3 text-center font-mono tabular-nums">
                    {m.dkv}
                  </td>
                ))}
              </tr>
              <tr className="h-9 bg-slate-50/70">
                <td className="px-4 font-semibold text-slate-800">Jurusan KPR</td>
                {yearMetrics.map((m) => (
                  <td key={m.tahunCode} className="px-3 text-center font-mono tabular-nums">
                    {m.kpr}
                  </td>
                ))}
              </tr>
              <tr className="h-9 hover:bg-slate-50">
                <td className="px-4 text-slate-700">Kelas 1 (X)</td>
                {yearMetrics.map((m) => (
                  <td key={m.tahunCode} className="px-3 text-center font-mono tabular-nums">
                    {m.k1}
                  </td>
                ))}
              </tr>
              <tr className="h-9 hover:bg-slate-50">
                <td className="px-4 text-slate-700">Kelas 2 (XI)</td>
                {yearMetrics.map((m) => (
                  <td key={m.tahunCode} className="px-3 text-center font-mono tabular-nums">
                    {m.k2}
                  </td>
                ))}
              </tr>
              <tr className="h-9 hover:bg-slate-50">
                <td className="px-4 text-slate-700">Kelas 3 (XII)</td>
                {yearMetrics.map((m) => (
                  <td key={m.tahunCode} className="px-3 text-center font-mono tabular-nums">
                    {m.k3}
                  </td>
                ))}
              </tr>
              <tr className="h-9 hover:bg-slate-50">
                <td className="px-4 font-semibold text-[#047857]">Status SMK</td>
                {yearMetrics.map((m) => (
                  <td key={m.tahunCode} className="px-3 text-center font-mono tabular-nums text-[#047857] font-semibold">
                    {m.smk}
                  </td>
                ))}
              </tr>
              <tr className="h-9 hover:bg-slate-50">
                <td className="px-4 font-semibold text-teal-700">Status SANTRI</td>
                {yearMetrics.map((m) => (
                  <td key={m.tahunCode} className="px-3 text-center font-mono tabular-nums text-teal-700 font-semibold">
                    {m.santri}
                  </td>
                ))}
              </tr>
              <tr className="h-9 hover:bg-slate-50">
                <td className="px-4 font-semibold text-amber-700">PINDAH SEKOLAH</td>
                {yearMetrics.map((m) => (
                  <td key={m.tahunCode} className="px-3 text-center font-mono tabular-nums text-amber-700 font-semibold">
                    {m.pindah}
                  </td>
                ))}
              </tr>
              <tr className="h-9 hover:bg-slate-50">
                <td className="px-4 font-semibold text-blue-700">DITERIMA SEKOLAH</td>
                {yearMetrics.map((m) => (
                  <td key={m.tahunCode} className="px-3 text-center font-mono tabular-nums text-blue-700 font-semibold">
                    {m.diterima}
                  </td>
                ))}
              </tr>
              <tr className="h-9 hover:bg-slate-50">
                <td className="px-4 text-slate-500">0 (Belum Ditetapkan)</td>
                {yearMetrics.map((m) => (
                  <td key={m.tahunCode} className="px-3 text-center font-mono tabular-nums text-slate-500">
                    {m.belum}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
