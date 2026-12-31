import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Archive, FileDown, Trash2 } from 'lucide-react';
import type {
  AcademicYear,
  ActivityLog,
  AnnualRecap,
  Jurusan,
  KeteranganStatus,
  Student,
} from '../types/induk';
import {
  formatShortDateID,
  formatYearLabel,
  JURUSAN_OPTIONS,
  STATUS_OPTIONS,
} from '../lib/constants';
import { exportRekapanTahunanPDF, type PdfMasterInfo } from '../lib/pdfExport';

interface RekapanViewProps {
  activeYearCode: string;
  academicYears: AcademicYear[];
  students: Student[];
  activities: ActivityLog[];
  recaps: AnnualRecap[];
  masterInfo?: PdfMasterInfo;
  onSelectYear: (code: string) => void;
  onSaveSnapshot: (params: {
    tahunCode: string;
    snapshotName: string;
    notes: string;
    students: Student[];
    activities: ActivityLog[];
  }) => Promise<void>;
  onDeleteRecap: (recapId: string) => Promise<void>;
}

export function RekapanView({
  activeYearCode,
  academicYears,
  students,
  activities,
  recaps,
  masterInfo,
  onSelectYear,
  onSaveSnapshot,
  onDeleteRecap,
}: RekapanViewProps) {
  const yearLabel = formatYearLabel(activeYearCode);
  const [snapshotName, setSnapshotName] = useState(`Rekapan Akhir ${yearLabel}`);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    setSnapshotName(`Rekapan Akhir ${yearLabel}`);
  }, [yearLabel]);

  const yearStudents = useMemo(
    () => students.filter((s) => s.tahunCode === activeYearCode),
    [students, activeYearCode]
  );

  const yearActivities = useMemo(
    () => activities.filter((a) => a.tahunCode === activeYearCode),
    [activities, activeYearCode]
  );

  const majorChartData = useMemo(() => {
    return (['DKV', 'KPR', 'TSM'] as Jurusan[]).map((j) => {
      const list = yearStudents.filter((s) => s.jurusan === j);
      return {
        jurusan: j,
        'Kelas 1 (X)': list.filter((s) => s.tingkat === 1).length,
        'Kelas 2 (XI)': list.filter((s) => s.tingkat === 2).length,
        'Kelas 3 (XII)': list.filter((s) => s.tingkat === 3).length,
      };
    });
  }, [yearStudents]);

  const statusChartData = useMemo(() => {
    return STATUS_OPTIONS.map((st) => ({
      name: st.shortLabel,
      fullLabel: st.label,
      jumlah: yearStudents.filter((s) => s.keteranganAkhir === st.value).length,
      color: st.chartColor,
    }));
  }, [yearStudents]);

  async function handleSaveSnapshot(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      await onSaveSnapshot({
        tahunCode: activeYearCode,
        snapshotName: snapshotName.trim() || `Rekapan ${yearLabel}`,
        notes,
        students: yearStudents,
        activities,
      });
      setNotes('');
      setMsg('Snapshot rekapan tahunan berhasil diarsipkan.');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Gagal menyimpan snapshot.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header & PDF Action */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Rekapan Tahunan &amp; Riwayat ({yearLabel})
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Statistik lintas Kelas 1, 2, 3 dan Jurusan DKV, KPR, TSM dengan arsip snapshot tahunan &amp; ekspor PDF siap cetak.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <select
            aria-label="Pilih Tahun Ajaran Rekapan"
            value={activeYearCode}
            onChange={(e) => {
              onSelectYear(e.target.value);
              setSnapshotName(`Rekapan Akhir ${formatYearLabel(e.target.value)}`);
            }}
            className="px-3 py-2 text-xs font-mono font-semibold bg-slate-50 border border-slate-300 rounded-lg"
          >
            {academicYears.map((yr) => (
              <option key={yr.code} value={yr.code}>
                Tahun {yr.label} ({yr.code})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() =>
              exportRekapanTahunanPDF({
                tahunCode: activeYearCode,
                students: yearStudents,
                activities,
                recaps,
                masterInfo,
              })
            }
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#1E40AF] hover:bg-blue-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileDown className="w-4 h-4" />
            Unduh PDF Rekapan Tahunan
          </button>
        </div>
      </section>

      {/* Top KPI Row */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
        <div>
          <div className="text-xs text-slate-500">Total Siswa</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {yearStudents.length}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">Laki-laki / Perempuan</div>
          <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-1.5">
            {yearStudents.filter((s) => s.jk === 'L').length} /{' '}
            {yearStudents.filter((s) => s.jk === 'P').length}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">Status SMK</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#047857] mt-1">
            {yearStudents.filter((s) => s.keteranganAkhir === 'SMK').length}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">Status SANTRI</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-teal-700 mt-1">
            {yearStudents.filter((s) => s.keteranganAkhir === 'SANTRI').length}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">PINDAH / DITERIMA</div>
          <div className="text-lg font-bold font-mono tabular-nums text-amber-700 mt-1.5">
            {yearStudents.filter((s) => s.keteranganAkhir === 'PINDAH SEKOLAH').length} /{' '}
            <span className="text-blue-700">
              {yearStudents.filter((s) => s.keteranganAkhir === 'DITERIMA SEKOLAH').length}
            </span>
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">Aktivitas Penting</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {yearActivities.filter((a) => a.priority !== 'biasa').length}
          </div>
        </div>
      </section>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-sm font-bold text-slate-900 mb-1">
            Distribusi Kelas 1, 2, 3 per Jurusan (DKV, KPR, TSM)
          </h2>
          <p className="text-xs text-slate-500 mb-4">Jumlah siswa aktif pada tahun {yearLabel}</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={majorChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="jurusan" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Kelas 1 (X)" fill="#1E40AF" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Kelas 2 (XI)" fill="#0F766E" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Kelas 3 (XII)" fill="#D97706" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-sm font-bold text-slate-900 mb-1">
            Rekapitulasi Keterangan Status Akhir
          </h2>
          <p className="text-xs text-slate-500 mb-4">SMK, SANTRI, PINDAH SEKOLAH, DITERIMA SEKOLAH</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="jumlah" name="Jumlah Siswa" radius={[4, 4, 0, 0]}>
                  {statusChartData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Matrix Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200">
            <h2 className="text-sm font-bold text-slate-900">Matriks Jurusan &amp; Tingkat Kelas</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#3760AC] text-white h-9">
                  <th className="px-3 text-left font-semibold">Jurusan</th>
                  <th className="px-2 text-center font-semibold">Kelas 1 (X)</th>
                  <th className="px-2 text-center font-semibold">Kelas 2 (XI)</th>
                  <th className="px-2 text-center font-semibold">Kelas 3 (XII)</th>
                  <th className="px-2 text-center font-semibold">L / P</th>
                  <th className="px-3 text-center font-semibold">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {JURUSAN_OPTIONS.map((j) => {
                  const list = yearStudents.filter((s) => s.jurusan === j.code);
                  return (
                    <tr key={j.code} className="h-10 hover:bg-slate-50">
                      <td className="px-3 font-semibold text-slate-900">
                        {j.code}{' '}
                        <span className="font-normal text-slate-500 hidden sm:inline">
                          · {j.name}
                        </span>
                      </td>
                      <td className="px-2 text-center font-mono tabular-nums">
                        {list.filter((s) => s.tingkat === 1).length}
                      </td>
                      <td className="px-2 text-center font-mono tabular-nums">
                        {list.filter((s) => s.tingkat === 2).length}
                      </td>
                      <td className="px-2 text-center font-mono tabular-nums">
                        {list.filter((s) => s.tingkat === 3).length}
                      </td>
                      <td className="px-2 text-center font-mono tabular-nums text-slate-600">
                        {list.filter((s) => s.jk === 'L').length}/
                        {list.filter((s) => s.jk === 'P').length}
                      </td>
                      <td className="px-3 text-center font-mono font-bold tabular-nums text-slate-900">
                        {list.length}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200">
            <h2 className="text-sm font-bold text-slate-900">Rincian Status per Jurusan</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#FFEB3B] text-slate-900 h-9">
                  <th className="px-3 text-left font-bold">Keterangan</th>
                  <th className="px-2 text-center font-bold">DKV</th>
                  <th className="px-2 text-center font-bold">KPR</th>
                  <th className="px-2 text-center font-bold">TSM</th>
                  <th className="px-3 text-center font-bold">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {(['SMK', 'SANTRI', 'PINDAH SEKOLAH', 'DITERIMA SEKOLAH', '0'] as KeteranganStatus[]).map(
                  (st) => {
                    const list = yearStudents.filter((s) => s.keteranganAkhir === st);
                    return (
                      <tr key={st} className="h-9 hover:bg-slate-50">
                        <td className="px-3 font-semibold text-slate-800">
                          {st === '0' ? '0 (Belum Ditetapkan)' : st}
                        </td>
                        <td className="px-2 text-center font-mono tabular-nums">
                          {list.filter((s) => s.jurusan === 'DKV').length}
                        </td>
                        <td className="px-2 text-center font-mono tabular-nums">
                          {list.filter((s) => s.jurusan === 'KPR').length}
                        </td>
                        <td className="px-2 text-center font-mono tabular-nums">
                          {list.filter((s) => s.jurusan === 'TSM').length}
                        </td>
                        <td className="px-3 text-center font-mono font-bold tabular-nums text-slate-900">
                          {list.length}
                        </td>
                      </tr>
                    );
                  }
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Save Snapshot & Annual History Archive */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <h2 className="text-base font-bold text-slate-900">Arsip Riwayat Rekapan Pertahun</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Simpan snapshot resmi tahun {yearLabel} sebagai riwayat permanen yang ikut tercetak di laporan PDF.
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveSnapshot} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-4">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nama Snapshot Rekapan
            </label>
            <input
              type="text"
              value={snapshotName}
              onChange={(e) => setSnapshotName(e.target.value)}
              required
              minLength={2}
              maxLength={120}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <div className="md:col-span-5">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Catatan Arsip (Opsional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={400}
              placeholder="Contoh: Rekapan akhir semester genap sebelum kenaikan kelas..."
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-slate-900 bg-[#FFEB3B] hover:bg-yellow-400 border border-amber-400 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Archive className="w-4 h-4" />
              {saving ? 'Menyimpan...' : 'Simpan Snapshot'}
            </button>
          </div>
        </form>

        {msg && <div className="text-xs font-medium text-emerald-700">{msg}</div>}

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-xs border-collapse min-w-[720px]">
            <thead>
              <tr className="bg-slate-100 text-slate-700 h-9 border-b border-slate-200">
                <th className="px-3 text-left font-semibold">Tahun</th>
                <th className="px-3 text-left font-semibold">Nama Arsip</th>
                <th className="px-2 text-center font-semibold">Siswa</th>
                <th className="px-2 text-center font-semibold">SMK</th>
                <th className="px-2 text-center font-semibold">SANTRI</th>
                <th className="px-2 text-center font-semibold">PINDAH</th>
                <th className="px-2 text-center font-semibold">DITERIMA</th>
                <th className="px-3 text-left font-semibold">Tanggal</th>
                <th className="px-2 text-center font-semibold w-12">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recaps.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-500">
                    Belum ada snapshot riwayat rekapan yang tersimpan.
                  </td>
                </tr>
              ) : (
                recaps.map((r) => (
                  <tr key={r.id} className="h-10 hover:bg-slate-50">
                    <td className="px-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
                      {r.tahunLabel}
                    </td>
                    <td className="px-3">
                      <div className="font-semibold text-slate-900">{r.snapshotName}</div>
                      {r.notes && <div className="text-[11px] text-slate-500">{r.notes}</div>}
                    </td>
                    <td className="px-2 text-center font-mono font-bold tabular-nums">
                      {r.totalSiswa}
                    </td>
                    <td className="px-2 text-center font-mono tabular-nums text-[#047857]">
                      {r.byStatus.SMK ?? 0}
                    </td>
                    <td className="px-2 text-center font-mono tabular-nums text-teal-700">
                      {r.byStatus.SANTRI ?? 0}
                    </td>
                    <td className="px-2 text-center font-mono tabular-nums text-amber-700">
                      {r.byStatus['PINDAH SEKOLAH'] ?? 0}
                    </td>
                    <td className="px-2 text-center font-mono tabular-nums text-blue-700">
                      {r.byStatus['DITERIMA SEKOLAH'] ?? 0}
                    </td>
                    <td className="px-3 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {formatShortDateID(r.createdAt)}
                    </td>
                    <td className="px-2 text-center">
                      <button
                        type="button"
                        onClick={() => void onDeleteRecap(r.id)}
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                        aria-label={`Hapus arsip ${r.snapshotName}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
