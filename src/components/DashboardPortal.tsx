import { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Database,
  FileDown,
  FileSignature,
  FileSpreadsheet,
  LogOut,
} from 'lucide-react';
import shadowMonarchBg from '../assets/images/shadow_monarch_theme_1798691563984.jpg';
import { SCHOOL_NAME } from '../lib/constants';
import { PWAInstallButton } from './PWAInstallButton';
import { ThemeToggle, type ThemeMode } from './ThemeToggle';

interface DashboardPortalProps {
  userDisplayName: string;
  schoolName?: string;
  theme?: ThemeMode;
  onToggleTheme?: () => void;
  totalStudents: number;
  totalActivities: number;
  unreadNotifications: number;
  yearsWithDataCount: number;
  totalRecaps: number;
  totalSkTemplates: number;
  savedSkCount: number;
  publishedSkCount: number;
  academicYearsCount: number;
  totalKuotaPerTahun: number;
  maxSiswaPerRombel: number;
  onOpenInduk: () => void;
  onOpenDashboard3Tahun: () => void;
  onOpenSk: () => void;
  onOpenMaster: () => void;
  onExportFullExcel?: () => Promise<void>;
  onExportFullJson?: () => Promise<void>;
  onSignOut: () => void;
}

export function DashboardPortal({
  userDisplayName,
  schoolName = SCHOOL_NAME,
  theme = 'dark',
  onToggleTheme,
  totalStudents,
  totalActivities,
  unreadNotifications,
  yearsWithDataCount,
  totalRecaps,
  totalSkTemplates,
  savedSkCount,
  publishedSkCount,
  academicYearsCount,
  totalKuotaPerTahun,
  onOpenInduk,
  onOpenDashboard3Tahun,
  onOpenSk,
  onExportFullExcel,
  onExportFullJson,
  onSignOut,
}: DashboardPortalProps) {
  const [bgFailed, setBgFailed] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  async function runExport(mode: 'excel' | 'json') {
    setExporting(true);
    try {
      if (mode === 'excel') await onExportFullExcel?.();
      else await onExportFullJson?.();
      setExportOpen(false);
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="min-h-screen solo-portal-bg text-slate-100 flex flex-col relative overflow-x-hidden">
      {/* Semi-transparent shadow-monarch themed background wallpaper */}
      {!bgFailed && (
        <img
          src={shadowMonarchBg}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          onError={() => setBgFailed(true)}
          className="pointer-events-none fixed inset-0 w-full h-full object-cover object-center opacity-75 select-none"
        />
      )}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 transition-opacity duration-300 ${
          theme === 'light' ? 'solo-bg-scrim-light' : 'solo-bg-scrim'
        }`}
      />

      {/* Clean translucent top header */}
      <header className="relative z-10 solo-glass-bar border-b border-white/10 px-4 lg:px-8 h-16 flex items-center justify-between gap-6">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            {schoolName}
          </span>
          <span className="hidden sm:inline text-white/25" aria-hidden="true">
            |
          </span>
          <span className="hidden sm:inline text-sm text-slate-200/80 whitespace-nowrap truncate">
            Portal Administrasi Terpadu
          </span>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {(onExportFullExcel || onExportFullJson) && (
            <div className="relative">
              <button
                type="button"
                disabled={exporting}
                onClick={() => setExportOpen((p) => !p)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-100 hover:text-white bg-emerald-600/35 hover:bg-emerald-500/45 border border-emerald-300/35 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                <Database className="w-3.5 h-3.5" />
                <span className="hidden md:inline">
                  {exporting ? 'Menyiapkan...' : 'Ekspor Database'}
                </span>
              </button>
              {exportOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-xl bg-slate-900/95 backdrop-blur-md border border-white/20 shadow-2xl p-1.5 z-40 space-y-1">
                  {onExportFullExcel && (
                    <button
                      type="button"
                      disabled={exporting}
                      onClick={() => void runExport('excel')}
                      className="w-full text-left px-3 py-2 text-xs text-slate-100 hover:bg-white/10 rounded-lg cursor-pointer flex items-start gap-2.5 disabled:opacity-60"
                    >
                      <FileSpreadsheet className="w-4 h-4 shrink-0 mt-0.5 text-emerald-300" />
                      <span>
                        <span className="block font-semibold">Excel Lengkap (.xlsx)</span>
                        <span className="block text-[10px] text-slate-300">
                          14 sheet: Induk Siswa, Rekap 3 Tahun, Master, Pegawai &amp; SK
                        </span>
                      </span>
                    </button>
                  )}
                  {onExportFullJson && (
                    <button
                      type="button"
                      disabled={exporting}
                      onClick={() => void runExport('json')}
                      className="w-full text-left px-3 py-2 text-xs text-slate-100 hover:bg-white/10 rounded-lg cursor-pointer flex items-start gap-2.5 disabled:opacity-60"
                    >
                      <FileDown className="w-4 h-4 shrink-0 mt-0.5 text-sky-300" />
                      <span>
                        <span className="block font-semibold">Backup JSON (.json)</span>
                        <span className="block text-[10px] text-slate-300">
                          Seluruh database mentah terstruktur semua modul
                        </span>
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setExportOpen(false)}
                    className="w-full text-left px-3 py-1.5 text-[11px] text-slate-400 hover:bg-white/5 rounded-lg cursor-pointer"
                  >
                    Tutup
                  </button>
                </div>
              )}
            </div>
          )}
          {onToggleTheme && (
            <ThemeToggle theme={theme} onToggle={onToggleTheme} variant="glass" />
          )}
          <div className="[&_button]:bg-white/10 [&_button]:text-slate-100 [&_button]:border-white/20 [&_button:hover]:bg-white/20">
            <PWAInstallButton />
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-slate-100 hover:text-white bg-white/5 hover:bg-white/15 border border-white/15 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Keluar</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-4 lg:px-8 py-10 lg:py-16 flex flex-col justify-center">
        <div className="mb-8">
          <h1 className="text-3xl lg:text-4xl font-bold tracking-tight text-white solo-title-glow">
            Administrasi {schoolName}
          </h1>
          <p className="text-sm text-slate-200/85 mt-2 max-w-2xl leading-relaxed tracking-wide">
            Induk Siswa, Rekapitulasi 3 Tahun Terakhir &amp; Kelola Master Data, serta SK {schoolName} kini tertata rapi dalam satu portal.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
          {/* Card 1: Induk Siswa (Blue Glass) */}
          <div className="relative solo-card-blue border border-blue-300/35 hover:border-blue-200/65 rounded-2xl transition-all duration-200 flex flex-col overflow-hidden">
            <div className="h-[2px] w-full solo-flare-blue" aria-hidden="true" />
            <div className="p-6 flex-1 flex flex-col">
              <div className="flex items-start justify-between gap-3 mb-5">
                <div className="w-11 h-11 rounded-xl bg-blue-500/20 border border-blue-300/35 flex items-center justify-center text-blue-100 shrink-0">
                  <BookOpen className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-semibold tracking-wider text-blue-200/90 text-right">
                  Kesiswaan &amp; Induk
                </span>
              </div>

              <h2 className="text-xl font-bold text-white tracking-wide">
                Induk Siswa {schoolName}
              </h2>
              <p className="text-xs text-slate-200/85 mt-2 mb-6 leading-relaxed tracking-wide">
                Pengelolaan buku induk peserta didik Kelas 1, 2, 3 (DKV, KPR, TSM), deteksi data ganda (Nama, NISN, NISIN), nomor urut terakhir, pelacakan aktivitas real-time, rekapan tahunan, notifikasi, serta impor/ekspor Excel dan PDF.
              </p>

              <div className="grid grid-cols-3 gap-3 mt-auto pt-4 border-t border-white/15 text-xs">
                <div>
                  <div className="text-slate-300/85">Total Siswa</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-sky-300 mt-1">
                    {totalStudents}
                  </div>
                </div>
                <div>
                  <div className="text-slate-300/85">Aktivitas</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-blue-300 mt-1">
                    {totalActivities}
                  </div>
                </div>
                <div>
                  <div className="text-slate-300/85">Belum Dibaca</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-amber-300 mt-1">
                    {unreadNotifications}
                  </div>
                </div>
              </div>

              <div className="mt-5">
                <button
                  type="button"
                  onClick={onOpenInduk}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-sky-500 border border-blue-300/40 rounded-lg transition-all cursor-pointer whitespace-nowrap shadow-lg shadow-blue-950/40"
                >
                  <span>Buka Induk Siswa</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Card 2: Rekapitulasi 3 Tahun Terakhir & Kelola Master Data (Violet Glass) */}
          <div className="relative solo-card-violet border border-purple-300/35 hover:border-purple-200/65 rounded-2xl transition-all duration-200 flex flex-col overflow-hidden">
            <div className="h-[2px] w-full solo-flare-violet" aria-hidden="true" />
            <div className="p-6 flex-1 flex flex-col">
              <div className="flex items-start justify-between gap-3 mb-5">
                <div className="w-11 h-11 rounded-xl bg-purple-500/20 border border-purple-300/35 flex items-center justify-center text-purple-100 shrink-0">
                  <BarChart3 className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-semibold tracking-wider text-purple-200/90 text-right">
                  Rekap &amp; Master Data
                </span>
              </div>

              <h2 className="text-xl font-bold text-white tracking-wide">
                Rekapitulasi 3 Tahun Terakhir
              </h2>
              <p className="text-xs text-slate-200/85 mt-2 mb-6 leading-relaxed tracking-wide">
                Ringkasan perkembangan data siswa 3 tahun terakhir (DKV, KPR, TSM), jumlah pendaftar, rombel, jenis kelamin (L/P), grafik tren tahunan, cetak PDF, sekaligus menu terpadu Kelola Master Data sekolah dan kuota.
              </p>

              <div className="grid grid-cols-3 gap-3 mt-auto pt-4 border-t border-white/15 text-xs">
                <div>
                  <div className="text-slate-300/85">Data Siswa</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-white mt-1">
                    {totalStudents}
                  </div>
                </div>
                <div>
                  <div className="text-slate-300/85">Tahun Data</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-amber-300 mt-1">
                    {yearsWithDataCount || academicYearsCount}
                  </div>
                </div>
                <div>
                  <div className="text-slate-300/85">Kuota / Thn</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-purple-200 mt-1" title={`${totalRecaps} snapshot arsip`}>
                    {totalKuotaPerTahun}
                  </div>
                </div>
              </div>

              <div className="mt-5">
                <button
                  type="button"
                  onClick={onOpenDashboard3Tahun}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-violet-600 to-indigo-500 hover:from-violet-500 hover:to-purple-500 border border-purple-300/40 rounded-lg transition-all cursor-pointer whitespace-nowrap shadow-lg shadow-purple-950/40"
                >
                  <span>Buka Rekapitulasi &amp; Master</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Card 3: SK SMK Sabilillah (Teal Glass) */}
          <div className="relative solo-card-teal border border-teal-300/35 hover:border-teal-200/65 rounded-2xl transition-all duration-200 flex flex-col overflow-hidden">
            <div className="h-[2px] w-full solo-flare-teal" aria-hidden="true" />
            <div className="p-6 flex-1 flex flex-col">
              <div className="flex items-start justify-between gap-3 mb-5">
                <div className="w-11 h-11 rounded-xl bg-teal-500/20 border border-teal-300/35 flex items-center justify-center text-teal-100 shrink-0">
                  <FileSignature className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-semibold tracking-wider text-teal-200/90 text-right">
                  Tata Usaha &amp; SK
                </span>
              </div>

              <h2 className="text-xl font-bold text-white tracking-wide">
                SK {schoolName}
              </h2>
              <p className="text-xs text-slate-200/85 mt-2 mb-6 leading-relaxed tracking-wide">
                Draf Surat Keputusan siap pakai Semester Genap 2025/2026 &amp; Semester Ganjil 2026/2027 sesuai regulasi Kemendikdasmen terbaru: Kurikulum, Kesiswaan &amp; Budaya Sekolah Aman, Manajemen/BOSP/Sarpras, serta Kepegawaian Yayasan.
              </p>

              <div className="grid grid-cols-3 gap-3 mt-auto pt-4 border-t border-white/15 text-xs">
                <div>
                  <div className="text-slate-300/85">Template SK</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-emerald-300 mt-1">
                    {totalSkTemplates}
                  </div>
                </div>
                <div>
                  <div className="text-slate-300/85">Arsip SK</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-teal-300 mt-1">
                    {savedSkCount}
                  </div>
                </div>
                <div>
                  <div className="text-slate-300/85">Diterbitkan</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-amber-300 mt-1">
                    {publishedSkCount}
                  </div>
                </div>
              </div>

              <div className="mt-5">
                <button
                  type="button"
                  onClick={onOpenSk}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-teal-600 to-cyan-600 hover:from-teal-500 hover:to-teal-500 border border-teal-300/40 rounded-lg transition-all cursor-pointer whitespace-nowrap shadow-lg shadow-teal-950/40"
                >
                  <span>Buka Dashboard SK</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="relative z-10 solo-glass-bar border-t border-white/10 px-4 lg:px-8 py-3 text-xs text-slate-300/85 flex flex-wrap items-center justify-between gap-2">
        <span>{schoolName} · Administrasi Sekolah</span>
        <span>Masuk sebagai {userDisplayName}</span>
      </footer>
    </div>
  );
}
