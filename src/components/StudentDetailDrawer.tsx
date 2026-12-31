import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  FileDown,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ActivityCategory,
  ActivityLog,
  ActivityPriority,
  KeteranganStatus,
  Student,
} from '../types/induk';
import {
  ACTIVITY_CATEGORIES,
  formatDateTimeID,
  formatRecorderName,
  getJurusanMeta,
  getStatusMeta,
  PRIORITY_META,
  SCHOOL_NAME,
  STATUS_OPTIONS,
} from '../lib/constants';
import { exportStudentTimelinePDF } from '../lib/pdfExport';
import type { DuplicateInfo } from '../lib/duplicates';

interface StudentDetailDrawerProps {
  student: Student | null;
  duplicateInfo?: DuplicateInfo;
  activities: ActivityLog[];
  schoolName?: string;
  onClose: () => void;
  onEdit: (student: Student) => void;
  onDelete: (student: Student) => Promise<void>;
  onQuickStatus: (
    student: Student,
    field: 'keteranganAwal' | 'keteranganAkhir',
    status: KeteranganStatus,
    syncBoth?: boolean
  ) => Promise<void>;
  onLogActivity: (params: {
    student: Student;
    category: ActivityCategory;
    priority: ActivityPriority;
    title: string;
    description?: string;
    updateStatusTo?: KeteranganStatus | '';
  }) => Promise<void>;
}

export function StudentDetailDrawer({
  student,
  duplicateInfo,
  activities,
  schoolName = SCHOOL_NAME,
  onClose,
  onEdit,
  onDelete,
  onQuickStatus,
  onLogActivity,
}: StudentDetailDrawerProps) {
  const [category, setCategory] = useState<ActivityCategory>('Presensi');
  const [priority, setPriority] = useState<ActivityPriority>('biasa');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [updateStatusTo, setUpdateStatusTo] = useState<KeteranganStatus | ''>('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!student) return null;

  const studentActivities = activities.filter((a) => a.studentId === student.id);
  const statusAkhirMeta = getStatusMeta(student.keteranganAkhir);
  const statusAwalMeta = getStatusMeta(student.keteranganAwal);
  const jurusanMeta = getJurusanMeta(student.jurusan);

  async function handleSubmitActivity(e: FormEvent) {
    e.preventDefault();
    if (!student || !title.trim()) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      await onLogActivity({
        student,
        category,
        priority,
        title,
        description,
        updateStatusTo,
      });
      setTitle('');
      setDescription('');
      setUpdateStatusTo('');
      setPriority('biasa');
      setFeedback('Aktivitas tersimpan secara real-time.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal menyimpan aktivitas.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    if (!student) return;
    await onDelete(student);
    setConfirmDelete(false);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/35" role="dialog" aria-modal="true">
      <div className="flex-1" onClick={onClose} />
      <aside className="w-full max-w-xl bg-white border-l border-slate-200 h-full flex flex-col">
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="text-xs text-slate-500 font-medium mb-1">
              Kelas {student.tingkat} · {jurusanMeta.name} ({student.jurusan}) · {student.kelas}
            </div>
            <h2 className="text-lg font-bold text-slate-900 truncate">{student.namaLengkap}</h2>
            <div className="text-xs font-mono tabular-nums text-slate-600 mt-1">
              NISN: {student.nisn} · NISIN: {student.nisin} · JK: {student.jk}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer shrink-0"
            aria-label="Tutup panel"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {duplicateInfo?.isAnyDuplicate && (
            <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-300 flex items-start gap-2.5 text-xs text-amber-950">
              <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
              <div className="space-y-1">
                <div className="font-bold">
                  Peringatan: {duplicateInfo.conflictReasons.join(' · ')}
                </div>
                {duplicateInfo.isDuplicateNisin && duplicateInfo.otherNisinMatches.length > 0 && (
                  <p className="text-red-900 leading-relaxed">
                    <span className="font-semibold">Nomor Induk ({student.nisin}) sama dengan:</span>{' '}
                    {duplicateInfo.otherNisinMatches
                      .map((m) => `${m.namaLengkap} (No. ${m.no} · ${m.kelas})`)
                      .join(', ')}
                    .
                  </p>
                )}
                {duplicateInfo.isDuplicateNisn && duplicateInfo.otherNisnMatches.length > 0 && (
                  <p className="text-amber-900 leading-relaxed">
                    <span className="font-semibold">NISN ({student.nisn}) sama dengan:</span>{' '}
                    {duplicateInfo.otherNisnMatches
                      .map((m) => `${m.namaLengkap} (No. ${m.no} · ${m.kelas})`)
                      .join(', ')}
                    .
                  </p>
                )}
                {duplicateInfo.isDuplicateName && duplicateInfo.otherNameMatches.length > 0 && (
                  <p className="text-amber-900 leading-relaxed">
                    <span className="font-semibold">Nama sama dengan:</span>{' '}
                    {duplicateInfo.otherNameMatches
                      .map((m) => `${m.namaLengkap} (No. ${m.no} · ${m.kelas} · NISIN ${m.nisin})`)
                      .join(', ')}
                    .
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Quick Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onEdit(student)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <Pencil className="w-3.5 h-3.5" />
              Edit Data
            </button>
            <button
              type="button"
              onClick={() => exportStudentTimelinePDF(student, studentActivities, schoolName)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <FileDown className="w-3.5 h-3.5" />
              Ekspor PDF Riwayat
            </button>
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 rounded-lg cursor-pointer ml-auto whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Hapus
              </button>
            ) : (
              <div className="flex items-center gap-2 ml-auto">
                <span className="text-xs text-red-700 font-medium">Hapus siswa?</span>
                <button
                  type="button"
                  onClick={handleDelete}
                  className="px-2.5 py-1 text-xs font-semibold bg-red-600 text-white rounded-md cursor-pointer"
                >
                  Ya
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-2.5 py-1 text-xs font-medium text-slate-600 bg-slate-100 rounded-md cursor-pointer"
                >
                  Batal
                </button>
              </div>
            )}
          </div>

          {/* Status Summary & Quick Switcher */}
          <div className="border-y border-slate-200 py-4 space-y-3">
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <div className="text-slate-500 mb-1">Status Awal (Kolom Kiri)</div>
                <span className={`inline-block px-2.5 py-1 rounded text-xs ${statusAwalMeta.cellClass}`}>
                  {student.keteranganAwal === '0' ? '0 (Belum)' : student.keteranganAwal}
                </span>
              </div>
              <div>
                <div className="text-slate-500 mb-1">Status Akhir (Kolom Kanan)</div>
                <span className={`inline-block px-2.5 py-1 rounded text-xs ${statusAkhirMeta.cellClass}`}>
                  {student.keteranganAkhir === '0' ? '0 (Belum)' : student.keteranganAkhir}
                </span>
              </div>
            </div>

            <div>
              <div className="text-xs text-slate-500 mb-2">
                Ubah cepat status akhir (otomatis kirim log &amp; notifikasi penting):
              </div>
              <div className="flex flex-wrap gap-1.5">
                {STATUS_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onQuickStatus(student, 'keteranganAkhir', opt.value, true)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded border transition-colors cursor-pointer whitespace-nowrap ${
                      student.keteranganAkhir === opt.value
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {opt.shortLabel}
                  </button>
                ))}
              </div>
            </div>

            {student.catatan && (
              <div className="text-xs text-slate-600 pt-1">
                <span className="font-semibold text-slate-700">Catatan:</span> {student.catatan}
              </div>
            )}
          </div>

          {/* Inline Activity Form */}
          <form onSubmit={handleSubmitActivity} className="space-y-3 bg-slate-50 border border-slate-200 rounded-xl p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Catat Aktivitas Anak</h3>
              <span className="text-xs text-slate-500">Tersimpan real-time</span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ActivityCategory)}
                className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {ACTIVITY_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as ActivityPriority)}
                className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="biasa">Prioritas: Biasa</option>
                <option value="penting">Prioritas: Penting (Kirim Notif)</option>
                <option value="darurat">Prioritas: Darurat (Notif Mendesak)</option>
              </select>
            </div>

            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Izin pulang sakit / Hadir PKL bengkel / Mutasi keluar..."
              required
              minLength={2}
              maxLength={120}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />

            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              maxLength={500}
              placeholder="Keterangan detail aktivitas (opsional)..."
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
            />

            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
              <select
                value={updateStatusTo}
                onChange={(e) => setUpdateStatusTo(e.target.value as KeteranganStatus | '')}
                className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="">Jangan ubah status induk</option>
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    Sekaligus ubah status ke: {opt.label}
                  </option>
                ))}
              </select>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-[#1E40AF] hover:bg-blue-800 rounded-lg disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                {submitting ? 'Menyimpan...' : 'Catat'}
              </button>
            </div>

            {feedback && (
              <div className="text-xs font-medium text-emerald-700">{feedback}</div>
            )}
          </form>

          {/* Activity Timeline */}
          <div>
            <h3 className="text-sm font-bold text-slate-900 mb-3">
              Riwayat Aktivitas ({studentActivities.length})
            </h3>
            {studentActivities.length === 0 ? (
              <div className="text-xs text-slate-500 py-6 text-center border border-dashed border-slate-200 rounded-lg">
                Belum ada catatan aktivitas untuk siswa ini.
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {studentActivities.map((act) => {
                  const pMeta = PRIORITY_META[act.priority];
                  return (
                    <li key={act.id} className={`p-3.5 ${pMeta.rowBorder}`}>
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-1">
                        <span>
                          {act.category} · <span className={pMeta.textClass}>{pMeta.label}</span>
                        </span>
                        <span className="font-mono tabular-nums whitespace-nowrap">
                          {formatDateTimeID(act.createdAt)}
                        </span>
                      </div>
                      <div className="text-sm font-semibold text-slate-900">{act.title}</div>
                      {act.description && (
                        <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                          {act.description}
                        </p>
                      )}
                      <div className="text-xs text-slate-500 mt-1.5">
                        Oleh: {formatRecorderName(act.recordedByName, schoolName)}
                        {act.statusAfter ? ` · Status: ${act.statusAfter}` : ''}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
