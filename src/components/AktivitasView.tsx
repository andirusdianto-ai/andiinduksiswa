import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Plus, Search } from 'lucide-react';
import type {
  ActivityCategory,
  ActivityLog,
  ActivityPriority,
  Jurusan,
  KeteranganStatus,
  Student,
  Tingkat,
} from '../types/induk';
import {
  ACTIVITY_CATEGORIES,
  formatDateTimeID,
  formatRecorderName,
  JURUSAN_OPTIONS,
  PRIORITY_META,
  SCHOOL_NAME,
  STATUS_OPTIONS,
  TINGKAT_OPTIONS,
} from '../lib/constants';

interface AktivitasViewProps {
  activeYearCode: string;
  students: Student[];
  activities: ActivityLog[];
  schoolName?: string;
  onLogActivity: (params: {
    student: Student;
    category: ActivityCategory;
    priority: ActivityPriority;
    title: string;
    description?: string;
    updateStatusTo?: KeteranganStatus | '';
  }) => Promise<void>;
  onSelectStudent: (student: Student) => void;
}

export function AktivitasView({
  activeYearCode,
  students,
  activities,
  schoolName = SCHOOL_NAME,
  onLogActivity,
  onSelectStudent,
}: AktivitasViewProps) {
  const yearStudents = useMemo(
    () => students.filter((s) => s.tahunCode === activeYearCode).sort((a, b) => a.namaLengkap.localeCompare(b.namaLengkap)),
    [students, activeYearCode]
  );

  const [studentId, setStudentId] = useState('');
  const [category, setCategory] = useState<ActivityCategory>('Presensi');
  const [priority, setPriority] = useState<ActivityPriority>('penting');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [updateStatusTo, setUpdateStatusTo] = useState<KeteranganStatus | ''>('');
  const [submitting, setSubmitting] = useState(false);
  const [formMsg, setFormMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [search, setSearch] = useState('');
  const [filterYear, setFilterYear] = useState<'ACTIVE' | 'ALL'>('ACTIVE');
  const [filterPriority, setFilterPriority] = useState<ActivityPriority | 'ALL'>('ALL');
  const [filterJurusan, setFilterJurusan] = useState<Jurusan | 'ALL'>('ALL');
  const [filterTingkat, setFilterTingkat] = useState<Tingkat | 'ALL'>('ALL');
  const [filterCategory, setFilterCategory] = useState<ActivityCategory | 'ALL'>('ALL');

  useEffect(() => {
    if (studentId && !yearStudents.some((s) => s.id === studentId)) {
      setStudentId('');
    }
  }, [studentId, yearStudents]);

  const filteredActivities = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activities.filter((a) => {
      if (filterYear === 'ACTIVE' && a.tahunCode !== activeYearCode) return false;
      if (filterPriority !== 'ALL' && a.priority !== filterPriority) return false;
      if (filterJurusan !== 'ALL' && a.jurusan !== filterJurusan) return false;
      if (filterTingkat !== 'ALL' && a.tingkat !== filterTingkat) return false;
      if (filterCategory !== 'ALL' && a.category !== filterCategory) return false;
      if (q) {
        const hay = `${a.studentName} ${a.kelas} ${a.title} ${a.description || ''} ${a.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activities, activeYearCode, filterYear, filterPriority, filterJurusan, filterTingkat, filterCategory, search]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const target = yearStudents.find((s) => s.id === studentId);
    if (!target) {
      setFormMsg({ type: 'err', text: 'Pilih siswa terlebih dahulu.' });
      return;
    }
    setSubmitting(true);
    setFormMsg(null);
    try {
      await onLogActivity({
        student: target,
        category,
        priority,
        title,
        description,
        updateStatusTo,
      });
      setTitle('');
      setDescription('');
      setUpdateStatusTo('');
      setFormMsg({
        type: 'ok',
        text:
          priority !== 'biasa' || updateStatusTo
            ? 'Aktivitas tercatat & notifikasi penting terkirim secara real-time.'
            : 'Aktivitas tercatat secara real-time.',
      });
    } catch (err) {
      setFormMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan aktivitas.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left: Quick Real-time Activity Logger */}
      <section className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 lg:sticky lg:top-20">
        <h2 className="text-base font-bold text-slate-900 mb-1">Catat Aktivitas Real-Time</h2>
        <p className="text-xs text-slate-500 mb-4 leading-relaxed">
          Aktivitas dengan prioritas Penting atau Darurat otomatis memicu notifikasi langsung.
        </p>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Pilih Siswa ({yearStudents.length})
            </label>
            <select
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              required
              disabled={yearStudents.length === 0}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="">
                {yearStudents.length === 0 ? 'Belum ada siswa pada tahun ini' : '— Pilih nama siswa —'}
              </option>
              {yearStudents.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.namaLengkap} ({s.kelas})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Kategori</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ActivityCategory)}
                className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {ACTIVITY_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Prioritas</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as ActivityPriority)}
                className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="biasa">Biasa</option>
                <option value="penting">Penting (Notif)</option>
                <option value="darurat">Darurat (Notif)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Judul Aktivitas
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Siswa sakit di asrama / Izin pulang..."
              required
              minLength={2}
              maxLength={120}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Keterangan Detail (Opsional)
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              maxLength={500}
              placeholder="Kronologi singkat, tindak lanjut wali kelas, atau lokasi..."
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Perbarui Keterangan Induk (Opsional)
            </label>
            <select
              value={updateStatusTo}
              onChange={(e) => setUpdateStatusTo(e.target.value as KeteranganStatus | '')}
              className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="">Biarkan status tetap</option>
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  Ubah status akhir ke: {opt.label}
                </option>
              ))}
            </select>
          </div>

          {formMsg && (
            <div
              className={`p-2.5 rounded-lg text-xs ${
                formMsg.type === 'ok'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-red-50 text-red-700 border border-red-200'
              }`}
            >
              {formMsg.text}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || yearStudents.length === 0}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#1E40AF] hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {submitting ? 'Menyimpan...' : 'Kirim Aktivitas Sekarang'}
          </button>
        </form>
      </section>

      {/* Right: Real-Time Activity Stream */}
      <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Log Pelacakan Aktivitas Real-Time
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {filteredActivities.length} aktivitas ditampilkan · Sinkronisasi langsung antar perangkat
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari siswa atau aktivitas..."
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterYear}
              onChange={(e) => setFilterYear(e.target.value as 'ACTIVE' | 'ALL')}
              className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg font-medium"
            >
              <option value="ACTIVE">Tahun Aktif ({activeYearCode})</option>
              <option value="ALL">Semua Tahun</option>
            </select>
            <select
              value={filterPriority}
              onChange={(e) => setFilterPriority(e.target.value as ActivityPriority | 'ALL')}
              className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
            >
              <option value="ALL">Semua Prioritas</option>
              <option value="darurat">Darurat</option>
              <option value="penting">Penting</option>
              <option value="biasa">Biasa</option>
            </select>
            <select
              value={filterTingkat}
              onChange={(e) =>
                setFilterTingkat(e.target.value === 'ALL' ? 'ALL' : (Number(e.target.value) as Tingkat))
              }
              className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
            >
              <option value="ALL">Semua Kelas</option>
              {TINGKAT_OPTIONS.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
            <select
              value={filterJurusan}
              onChange={(e) => setFilterJurusan(e.target.value as Jurusan | 'ALL')}
              className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
            >
              <option value="ALL">Semua Jurusan</option>
              {JURUSAN_OPTIONS.map((j) => (
                <option key={j.code} value={j.code}>
                  {j.code}
                </option>
              ))}
            </select>
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value as ActivityCategory | 'ALL')}
              className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
            >
              <option value="ALL">Semua Kategori</option>
              {ACTIVITY_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredActivities.length === 0 ? (
          <div className="py-16 px-6 text-center text-xs text-slate-500">
            Belum ada catatan aktivitas yang sesuai dengan filter.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {filteredActivities.map((act) => {
              const pMeta = PRIORITY_META[act.priority];
              const studentRef = students.find((s) => s.id === act.studentId);
              return (
                <li
                  key={act.id}
                  className={`px-5 py-4 hover:bg-slate-50/70 transition-colors ${pMeta.rowBorder}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 mb-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={pMeta.textClass}>{pMeta.label}</span>
                      <span aria-hidden="true">·</span>
                      <span>{act.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono font-medium text-slate-700">{act.kelas}</span>
                      {act.statusAfter && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-slate-800">
                            Status: {act.statusAfter}
                          </span>
                        </>
                      )}
                    </div>
                    <span className="font-mono tabular-nums whitespace-nowrap">
                      {formatDateTimeID(act.createdAt)}
                    </span>
                  </div>

                  <div className="text-sm font-semibold text-slate-900">{act.title}</div>
                  {act.description && (
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">{act.description}</p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 mt-2 text-xs text-slate-500">
                    <div>
                      Siswa:{' '}
                      {studentRef ? (
                        <button
                          type="button"
                          onClick={() => onSelectStudent(studentRef)}
                          className="font-semibold text-[#1E40AF] hover:underline cursor-pointer"
                        >
                          {act.studentName}
                        </button>
                      ) : (
                        <span className="font-medium text-slate-700">{act.studentName}</span>
                      )}
                      {act.nisin ? ` · NISIN ${act.nisin}` : ''}
                    </div>
                    <div>Dicatat oleh: {formatRecorderName(act.recordedByName, schoolName)}</div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
