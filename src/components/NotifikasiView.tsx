import { useMemo, useState } from 'react';
import { BellRing, Check, CheckCheck } from 'lucide-react';
import type { NotificationItem, Student } from '../types/induk';
import { formatDateTimeID } from '../lib/constants';

interface NotifikasiViewProps {
  notifications: NotificationItem[];
  students: Student[];
  onMarkRead: (id: string) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
  onSelectStudent: (student: Student) => void;
}

export function NotifikasiView({
  notifications,
  students,
  onMarkRead,
  onMarkAllRead,
  onSelectStudent,
}: NotifikasiViewProps) {
  const [filter, setFilter] = useState<'ALL' | 'UNREAD' | 'DARURAT' | 'PENTING'>('ALL');
  const [browserPerm, setBrowserPerm] = useState<string>(
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );

  const filtered = useMemo(() => {
    return notifications.filter((n) => {
      if (filter === 'UNREAD') return !n.isRead;
      if (filter === 'DARURAT') return n.priority === 'darurat';
      if (filter === 'PENTING') return n.priority === 'penting';
      return true;
    });
  }, [notifications, filter]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  async function requestBrowserAlerts() {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const result = await Notification.requestPermission();
      setBrowserPerm(result);
    } catch {
      setBrowserPerm('denied');
    }
  }

  return (
    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Notifikasi Aktivitas Penting</h1>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {unreadCount} notifikasi belum dibaca · Termasuk perubahan status SMK, SANTRI, PINDAH SEKOLAH &amp; DITERIMA SEKOLAH
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {browserPerm === 'default' && (
            <button
              type="button"
              onClick={() => void requestBrowserAlerts()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <BellRing className="w-4 h-4" />
              Aktifkan Notifikasi Browser
            </button>
          )}
          <button
            type="button"
            onClick={() => void onMarkAllRead()}
            disabled={unreadCount === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <CheckCheck className="w-4 h-4" />
            Tandai Semua Dibaca
          </button>
        </div>
      </div>

      <div className="px-5 py-3 border-b border-slate-100 flex flex-wrap items-center gap-1.5 bg-slate-50/70">
        {(
          [
            { key: 'ALL', label: `Semua (${notifications.length})` },
            { key: 'UNREAD', label: `Belum Dibaca (${unreadCount})` },
            {
              key: 'DARURAT',
              label: `Darurat (${notifications.filter((n) => n.priority === 'darurat').length})`,
            },
            {
              key: 'PENTING',
              label: `Penting (${notifications.filter((n) => n.priority === 'penting').length})`,
            },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              filter === tab.key
                ? 'bg-white text-slate-900 shadow-sm border border-slate-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="py-16 px-6 text-center text-xs text-slate-500">
          Tidak ada notifikasi pada kategori ini.
        </div>
      ) : (
        <ul className="divide-y divide-slate-100">
          {filtered.map((item) => {
            const studentRef = students.find((s) => s.id === item.studentId);
            const priorityText =
              item.priority === 'darurat'
                ? 'text-red-700 font-bold'
                : item.priority === 'penting'
                  ? 'text-amber-700 font-bold'
                  : 'text-blue-700 font-semibold';

            return (
              <li
                key={item.id}
                className={`px-5 py-4 flex items-start justify-between gap-4 transition-colors ${
                  item.isRead ? 'bg-white' : 'bg-blue-50/45'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 mb-1">
                    <span className={priorityText}>{item.priority.toUpperCase()}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono font-semibold text-slate-700">{item.kelas}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{formatDateTimeID(item.createdAt)}</span>
                    {!item.isRead && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[#1E40AF]">Baru</span>
                      </>
                    )}
                  </div>

                  <div className="text-sm font-semibold text-slate-900">{item.title}</div>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">{item.message}</p>

                  {studentRef && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!item.isRead) void onMarkRead(item.id);
                        onSelectStudent(studentRef);
                      }}
                      className="mt-2 text-xs font-semibold text-[#1E40AF] hover:underline cursor-pointer"
                    >
                      Lihat profil &amp; riwayat siswa →
                    </button>
                  )}
                </div>

                {!item.isRead && (
                  <button
                    type="button"
                    onClick={() => void onMarkRead(item.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg shrink-0 cursor-pointer whitespace-nowrap"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Dibaca
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
