import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { BookOpen, Bell, FileText, Activity, LogIn } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';

export function AuthGate() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogin() {
    setLoading(true);
    setError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk dengan Google.';
      if (msg.includes('popup-closed-by-user')) {
        setError('Jendela login ditutup sebelum selesai. Silakan coba lagi.');
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F4F6F9] flex flex-col">
      <header className="w-full bg-white border-b border-slate-200 px-6 lg:px-10 h-16 flex items-center justify-between gap-8">
        <div className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          Buku Induk Siswa
        </div>
        <div className="text-xs text-slate-500 hidden sm:block whitespace-nowrap">
          Tahun Ajaran 2026/2027 · DKV · KPR · TSM
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-6 lg:p-10">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="lg:col-span-7 p-8 lg:p-10 flex flex-col justify-between bg-[#1E3A8A] text-white">
            <div>
              <p className="text-xs font-medium text-blue-200 tracking-wide mb-3">
                Administrasi &amp; Pemantauan Sekolah
              </p>
              <h1 className="text-2xl lg:text-3xl font-bold leading-tight tracking-tight text-balance mb-4">
                Buku Induk Digital &amp; Pelacakan Aktivitas Anak Real-Time
              </h1>
              <p className="text-sm text-blue-100 leading-relaxed mb-8 max-w-md">
                Kelola data induk Kelas 1, 2, dan 3 untuk jurusan DKV, KPR, serta TSM dalam format tabel seperti lembar Excel resmi, lengkap dengan keterangan SMK, SANTRI, PINDAH SEKOLAH, dan DITERIMA SEKOLAH.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-6 border-t border-blue-700/70">
              <div className="flex items-start gap-3">
                <BookOpen className="w-4 h-4 text-[#FACC15] mt-0.5 shrink-0" />
                <div>
                  <div className="text-sm font-semibold">Format Induk Resmi</div>
                  <div className="text-xs text-blue-200">NISN, No Urut, Kode Jurusan &amp; NISIN otomatis</div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Activity className="w-4 h-4 text-[#FACC15] mt-0.5 shrink-0" />
                <div>
                  <div className="text-sm font-semibold">Pelacakan Real-Time</div>
                  <div className="text-xs text-blue-200">Presensi, asrama, izin, &amp; mutasi tercatat langsung</div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Bell className="w-4 h-4 text-[#FACC15] mt-0.5 shrink-0" />
                <div>
                  <div className="text-sm font-semibold">Notifikasi Aktivitas Penting</div>
                  <div className="text-xs text-blue-200">Peringatan instan untuk mutasi &amp; kejadian darurat</div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <FileText className="w-4 h-4 text-[#FACC15] mt-0.5 shrink-0" />
                <div>
                  <div className="text-sm font-semibold">Rekapan &amp; Ekspor PDF</div>
                  <div className="text-xs text-blue-200">Riwayat snapshot pertahun siap cetak A4</div>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 p-8 lg:p-10 flex flex-col justify-center">
            <h2 className="text-xl font-bold text-slate-900 mb-2">Masuk ke Ruang Kerja</h2>
            <p className="text-sm text-slate-600 mb-6 leading-relaxed">
              Gunakan akun Google sekolah atau pengelola untuk membuka Buku Induk, mencatat aktivitas anak secara langsung, dan mengunduh rekapan PDF.
            </p>

            {error && (
              <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 leading-relaxed">
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={handleLogin}
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3 bg-[#1E40AF] text-white text-sm font-semibold rounded-lg hover:bg-blue-800 disabled:opacity-60 transition-colors cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              {loading ? 'Menghubungkan...' : 'Masuk dengan Akun Google'}
            </button>

            <div className="mt-6 pt-5 border-t border-slate-100 text-xs text-slate-500 leading-relaxed">
              Setiap perubahan status induk dan aktivitas penting disimpan secara aman serta disinkronisasi otomatis antar perangkat.
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
