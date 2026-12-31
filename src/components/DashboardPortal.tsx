import { ArrowRight, BookOpen, FileSignature, LogOut } from 'lucide-react';
import { SCHOOL_NAME } from '../lib/constants';
import { PWAInstallButton } from './PWAInstallButton';

interface DashboardPortalProps {
  userDisplayName: string;
  totalStudents: number;
  totalActivities: number;
  unreadNotifications: number;
  totalSkTemplates: number;
  savedSkCount: number;
  publishedSkCount: number;
  onOpenInduk: () => void;
  onOpenSk: () => void;
  onSignOut: () => void;
}

export function DashboardPortal({
  userDisplayName,
  totalStudents,
  totalActivities,
  unreadNotifications,
  totalSkTemplates,
  savedSkCount,
  publishedSkCount,
  onOpenInduk,
  onOpenSk,
  onSignOut,
}: DashboardPortalProps) {
  return (
    <div className="min-h-screen bg-[#F4F6F9] flex flex-col">
      <header className="bg-white border-b border-slate-200 px-4 lg:px-8 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            {SCHOOL_NAME}
          </span>
          <span className="hidden sm:inline text-xs text-slate-400">|</span>
          <span className="hidden sm:inline text-xs font-medium text-slate-500 truncate">
            Portal Administrasi Terpadu
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Keluar</span>
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 lg:px-8 py-10 lg:py-16 flex flex-col justify-center">
        <div className="mb-8">
          <h1 className="text-2xl lg:text-3xl font-bold tracking-tight text-slate-900">
            Pilih Dashboard Administrasi
          </h1>
          <p className="text-sm text-slate-600 mt-1.5">
            Dashboard Buku Induk Siswa dan SK {SCHOOL_NAME} kini dipisahkan agar pengelolaan data lebih fokus dan rapi.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Card 1: Dashboard Buku Induk Siswa */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
            <div className="h-1.5 bg-[#1E40AF]" />
            <div className="p-6 flex-1 flex flex-col">
              <div className="flex items-start justify-between gap-4 mb-4">
                <div className="w-11 h-11 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-[#1E40AF] shrink-0">
                  <BookOpen className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-semibold text-[#1E40AF] uppercase tracking-wider">
                  Kesiswaan &amp; Induk
                </span>
              </div>

              <h2 className="text-xl font-bold text-slate-900">
                Induk Siswa {SCHOOL_NAME}
              </h2>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                Pengelolaan buku induk peserta didik Kelas 1, 2, 3 (DKV, KPR, TSM), deteksi data ganda (Nama, NISN, NISIN), nomor urut terakhir, Dashboard Data Siswa 3 Tahun Terakhir, pelacakan aktivitas real-time, rekapan tahunan, notifikasi, serta impor/ekspor Excel dan PDF.
              </p>

              <div className="grid grid-cols-3 gap-3 mt-5 pt-4 border-t border-slate-100 text-xs">
                <div>
                  <div className="text-slate-500">Total Siswa</div>
                  <div className="text-lg font-bold font-mono tabular-nums text-slate-900">
                    {totalStudents}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Aktivitas</div>
                  <div className="text-lg font-bold font-mono tabular-nums text-[#1E40AF]">
                    {totalActivities}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Belum Dibaca</div>
                  <div className="text-lg font-bold font-mono tabular-nums text-amber-700">
                    {unreadNotifications}
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-2">
                <button
                  type="button"
                  onClick={onOpenInduk}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#1E40AF] hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
                >
                  <span>Buka Dashboard Buku Induk</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Card 2: Dashboard Beranda SK Kepala Sekolah */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
            <div className="h-1.5 bg-[#0F766E]" />
            <div className="p-6 flex-1 flex flex-col">
              <div className="flex items-start justify-between gap-4 mb-4">
                <div className="w-11 h-11 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-[#0F766E] shrink-0">
                  <FileSignature className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-semibold text-[#0F766E] uppercase tracking-wider">
                  Tata Usaha &amp; SK
                </span>
              </div>

              <h2 className="text-xl font-bold text-slate-900">
                SK {SCHOOL_NAME}
              </h2>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                Draf Surat Keputusan siap pakai Semester Genap 2025/2026 &amp; Semester Ganjil 2026/2027 sesuai regulasi Kemendikdasmen terbaru: Kurikulum, Kesiswaan &amp; Budaya Sekolah Aman, Manajemen/BOSP/Sarpras, serta Kepegawaian Yayasan.
              </p>

              <div className="grid grid-cols-3 gap-3 mt-5 pt-4 border-t border-slate-100 text-xs">
                <div>
                  <div className="text-slate-500">Template SK</div>
                  <div className="text-lg font-bold font-mono tabular-nums text-slate-900">
                    {totalSkTemplates}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Arsip SK</div>
                  <div className="text-lg font-bold font-mono tabular-nums text-[#0F766E]">
                    {savedSkCount}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Diterbitkan</div>
                  <div className="text-lg font-bold font-mono tabular-nums text-[#047857]">
                    {publishedSkCount}
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-2">
                <button
                  type="button"
                  onClick={onOpenSk}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0F766E] hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
                >
                  <span>Buka Dashboard SK {SCHOOL_NAME}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white px-4 lg:px-8 py-3 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2">
        <span>{SCHOOL_NAME} · Portal Administrasi Sekolah</span>
        <span>Masuk sebagai {userDisplayName}</span>
      </footer>
    </div>
  );
}
