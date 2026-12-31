import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  collection,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { LogOut, Plus, X, Bell, Trash2, LayoutGrid } from 'lucide-react';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
} from './lib/firebase';
import {
  bulkImportStudents,
  checkUserIsAdminInDb,
  createAcademicYear,
  createStudent,
  deleteAcademicYear,
  deleteAnnualRecap,
  deleteSkDocument,
  ensureUserProfile,
  fetchAnnualRecaps,
  isUserAdmin,
  loadSampleStudentsFromLedger,
  markAllNotificationsRead,
  markNotificationRead,
  quickUpdateStudentStatus,
  recordStudentActivity,
  removeStudent,
  saveAnnualRecapSnapshot,
  saveSkDocument,
  updateStudent,
  type SkFormInput,
  type StudentFormInput,
} from './lib/firestoreService';
import { detectDuplicates } from './lib/duplicates';
import type {
  AcademicYear,
  ActiveTab,
  ActivityCategory,
  ActivityLog,
  ActivityPriority,
  AnnualRecap,
  KeteranganStatus,
  NotificationItem,
  SkBidang,
  SkDocument,
  Student,
} from './types/induk';
import { formatIndukHeading, formatYearLabel, SCHOOL_NAME } from './lib/constants';
import { SK_TEMPLATES } from './lib/skTemplates';
import { AuthGate } from './components/AuthGate';
import { DashboardPortal } from './components/DashboardPortal';
import { BukuIndukView } from './components/BukuIndukView';
import { Dashboard3TahunView } from './components/Dashboard3TahunView';
import { SkDashboardView } from './components/SkDashboardView';
import { AktivitasView } from './components/AktivitasView';
import { RekapanView } from './components/RekapanView';
import { NotifikasiView } from './components/NotifikasiView';
import { StudentModal, type StudentPreset } from './components/StudentModal';
import { StudentDetailDrawer } from './components/StudentDetailDrawer';
import { PWAInstallButton } from './components/PWAInstallButton';

type WorkspaceMode = 'portal' | 'induk' | 'sk';

function millisOf(val: unknown): number {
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

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [workspace, setWorkspace] = useState<WorkspaceMode>('portal');
  const [activeTab, setActiveTab] = useState<ActiveTab>('induk');
  const [skSection, setSkSection] = useState<'all' | 'arsip'>('all');
  const [skBidang, setSkBidang] = useState<SkBidang | 'ALL'>('ALL');

  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([
    { id: 'default_2027', code: '2027', label: '2026/2027', ownerId: '', isActive: true },
  ]);
  const [activeYearCode, setActiveYearCode] = useState('2027');

  const [students, setStudents] = useState<Student[]>([]);
  const [studentsLoading, setStudentsLoading] = useState(true);
  const [activities, setActivities] = useState<ActivityLog[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [recaps, setRecaps] = useState<AnnualRecap[]>([]);
  const [skDocs, setSkDocs] = useState<SkDocument[]>([]);
  const [skLoading, setSkLoading] = useState(true);

  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [studentPreset, setStudentPreset] = useState<StudentPreset | null>(null);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);

  const [yearModalOpen, setYearModalOpen] = useState(false);
  const [newYearCode, setNewYearCode] = useState('2028');
  const [yearError, setYearError] = useState<string | null>(null);
  const [deleteYearTarget, setDeleteYearTarget] = useState<AcademicYear | null>(null);
  const [deleteYearMode, setDeleteYearMode] = useState<'sheet' | 'data-only'>('sheet');
  const [deleteYearWithData, setDeleteYearWithData] = useState(true);
  const [deletingYear, setDeletingYear] = useState(false);
  const [deleteYearError, setDeleteYearError] = useState<string | null>(null);
  const [hideDefault2027, setHideDefault2027] = useState(false);

  const [toast, setToast] = useState<{
    id: string;
    title: string;
    message: string;
    tone: 'info' | 'important' | 'urgent';
  } | null>(null);

  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const initialNotifLoadedRef = useRef(false);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
      if (u) {
        void ensureUserProfile().catch((err) => console.error(err));
      } else {
        setStudents([]);
        setActivities([]);
        setNotifications([]);
        setRecaps([]);
        setSkDocs([]);
        setSkLoading(false);
        setWorkspace('portal');
        initialNotifLoadedRef.current = false;
        seenNotifIdsRef.current.clear();
      }
    });
    return unsub;
  }, []);

  const uid = user?.uid ?? null;
  const [dbAdminFlag, setDbAdminFlag] = useState(false);

  useEffect(() => {
    let active = true;
    if (!uid || !user?.emailVerified) {
      setDbAdminFlag(false);
      return;
    }
    void checkUserIsAdminInDb(uid).then((exists) => {
      if (active) setDbAdminFlag(exists);
    });
    return () => {
      active = false;
    };
  }, [uid, user?.emailVerified]);

  const adminFlag = (isUserAdmin(user?.email) && Boolean(user?.emailVerified)) || dbAdminFlag;

  // Show transient toast helper
  function showToast(
    title: string,
    message: string,
    tone: 'info' | 'important' | 'urgent' = 'info'
  ) {
    const id = `${Date.now()}_${Math.random()}`;
    setToast({ id, title, message, tone });
    window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 5500);
  }

  useEffect(() => {
    if (!uid) {
      setHideDefault2027(false);
      return;
    }
    try {
      setHideDefault2027(window.localStorage.getItem(`hide_default_2027_${uid}`) === '1');
    } catch {
      setHideDefault2027(false);
    }
  }, [uid]);

  // Real-time listeners gated on authReady && uid
  useEffect(() => {
    if (!authReady || !uid) return;
    setStudentsLoading(true);
    setSkLoading(true);

    const yearsCol = collection(db, 'academic_years');
    const yearsQuery = adminFlag
      ? query(yearsCol, limit(20))
      : query(yearsCol, where('ownerId', '==', uid), limit(20));

    const unsubYears = onSnapshot(
      yearsQuery,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as AcademicYear);
        const byCode = new Map<string, AcademicYear>();
        if (!hideDefault2027 || list.length === 0) {
          byCode.set('2027', {
            id: 'default_2027',
            code: '2027',
            label: '2026/2027',
            ownerId: uid,
            isActive: true,
          });
        }
        for (const yr of list) {
          byCode.set(yr.code, yr);
        }
        const merged = Array.from(byCode.values()).sort((a, b) => a.code.localeCompare(b.code));
        setAcademicYears(merged);
        setActiveYearCode((curr) =>
          merged.some((y) => y.code === curr) ? curr : (merged[0]?.code ?? '2027')
        );
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'academic_years');
      }
    );

    const studentsCol = collection(db, 'students');
    const studentsQuery = adminFlag
      ? query(studentsCol, limit(800))
      : query(studentsCol, where('ownerId', '==', uid), limit(800));

    const unsubStudents = onSnapshot(
      studentsQuery,
      (snap) => {
        const rows = snap.docs.map((d) => d.data() as Student);
        rows.sort((a, b) => a.no - b.no);
        setStudents(rows);
        setStudentsLoading(false);
      },
      (err) => {
        setStudentsLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'students');
      }
    );

    const actCol = collection(db, 'activities');
    const actQuery = adminFlag
      ? query(actCol, limit(120))
      : query(actCol, where('ownerId', '==', uid), limit(120));

    const unsubAct = onSnapshot(
      actQuery,
      (snap) => {
        const rows = snap.docs.map((d) => d.data() as ActivityLog);
        rows.sort((a, b) => millisOf(b.createdAt) - millisOf(a.createdAt));
        setActivities(rows);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'activities');
      }
    );

    const notifCol = collection(db, 'notifications');
    const notifQuery = adminFlag
      ? query(notifCol, limit(60))
      : query(notifCol, where('ownerId', '==', uid), limit(60));

    const unsubNotif = onSnapshot(
      notifQuery,
      (snap) => {
        const rows = snap.docs.map((d) => d.data() as NotificationItem);
        rows.sort((a, b) => millisOf(b.createdAt) - millisOf(a.createdAt));

        // Alert only on truly new notifications after initial load
        if (initialNotifLoadedRef.current) {
          for (const item of rows) {
            if (!seenNotifIdsRef.current.has(item.id) && !item.isRead) {
              const tone =
                item.priority === 'darurat'
                  ? 'urgent'
                  : item.priority === 'penting'
                    ? 'important'
                    : 'info';
              showToast(item.title, item.message, tone);
              if (
                typeof window !== 'undefined' &&
                'Notification' in window &&
                Notification.permission === 'granted'
              ) {
                try {
                  new Notification(item.title, { body: item.message });
                } catch {
                  // Ignore iframe notification restrictions
                }
              }
              break;
            }
          }
        }
        seenNotifIdsRef.current = new Set(rows.map((r) => r.id));
        initialNotifLoadedRef.current = true;
        setNotifications(rows);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'notifications');
      }
    );

    const skCol = collection(db, 'sk_documents');
    const skQuery = adminFlag
      ? query(skCol, limit(100))
      : query(skCol, where('ownerId', '==', uid), limit(100));

    const unsubSk = onSnapshot(
      skQuery,
      (snap) => {
        const rows = snap.docs.map((d) => d.data() as SkDocument);
        rows.sort((a, b) => millisOf(b.updatedAt) - millisOf(a.updatedAt));
        setSkDocs(rows);
        setSkLoading(false);
      },
      (err) => {
        setSkLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'sk_documents');
      }
    );

    // One-time load for annual recaps archive (quota efficient)
    void fetchAnnualRecaps(adminFlag)
      .then((list) => setRecaps(list))
      .catch((err) => console.error(err));

    return () => {
      unsubYears();
      unsubStudents();
      unsubAct();
      unsubNotif();
      unsubSk();
    };
  }, [authReady, uid, adminFlag, hideDefault2027]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const publishedSkCount = useMemo(
    () => skDocs.filter((d) => d.status === 'diterbitkan').length,
    [skDocs]
  );

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === selectedStudentId) ?? null,
    [students, selectedStudentId]
  );

  // Auto-increment defaults matching screenshot pattern (1050/409.017...)
  const yearStudents = useMemo(
    () => students.filter((s) => s.tahunCode === activeYearCode),
    [students, activeYearCode]
  );
  const nextNo = useMemo(() => {
    if (yearStudents.length === 0) return 1;
    return Math.max(...yearStudents.map((s) => s.no)) + 1;
  }, [yearStudents]);
  const nextNoUrut = useMemo(() => {
    if (yearStudents.length === 0) return '1050';
    const maxVal = Math.max(...yearStudents.map((s) => parseInt(s.noUrutSiswa, 10) || 1049));
    return String(maxVal + 1);
  }, [yearStudents]);
  const nextKodeJurusan = useMemo(() => {
    if (yearStudents.length === 0) return '409';
    const maxVal = Math.max(...yearStudents.map((s) => parseInt(s.kodeJurusan, 10) || 408));
    return String(maxVal + 1);
  }, [yearStudents]);

  async function handleSaveStudent(input: StudentFormInput, editing: Student | null) {
    if (editing) {
      await updateStudent(editing, input);
      showToast('Data Diperbarui', `${input.namaLengkap} berhasil diperbarui.`, 'info');
    } else {
      await createStudent(input);
      showToast('Siswa Ditambahkan', `${input.namaLengkap} tercatat di Buku Induk.`, 'info');
    }
  }

  async function handleQuickStatus(
    student: Student,
    field: 'keteranganAwal' | 'keteranganAkhir',
    newStatus: KeteranganStatus,
    syncBoth = false
  ) {
    await quickUpdateStudentStatus(student, field, newStatus, syncBoth);
  }

  async function handleDeleteStudent(student: Student) {
    await removeStudent(student.id);
    showToast('Siswa Dihapus', `${student.namaLengkap} dihapus dari Buku Induk.`, 'info');
  }

  async function handleLogActivity(params: {
    student: Student;
    category: ActivityCategory;
    priority: ActivityPriority;
    title: string;
    description?: string;
    updateStatusTo?: KeteranganStatus | '';
  }) {
    await recordStudentActivity(params);
  }

  async function handleLoadSample() {
    const count = await loadSampleStudentsFromLedger(activeYearCode);
    showToast(
      'Data Contoh Dimuat',
      `${count} siswa (TSM, DKV, KPR · Kelas 1, 2, 3) berhasil ditambahkan.`,
      'info'
    );
  }

  async function handleAddYearSubmit(e: FormEvent) {
    e.preventDefault();
    setYearError(null);
    try {
      const created = await createAcademicYear(newYearCode);
      if (created.code === '2027' && uid) {
        setHideDefault2027(false);
        try {
          window.localStorage.removeItem(`hide_default_2027_${uid}`);
        } catch {
          // Ignore storage error
        }
      }
      setActiveYearCode(created.code);
      setYearModalOpen(false);
      showToast('Tahun Ajaran Dibuat', `Sheet tahun ${created.label} siap digunakan.`, 'info');
    } catch (err) {
      setYearError(err instanceof Error ? err.message : 'Gagal membuat tahun ajaran.');
    }
  }

  function handleOpenDeleteYear(year: AcademicYear, deleteAllDataByDefault = true) {
    if (academicYears.length <= 1) {
      showToast(
        'Tidak Dapat Dihapus',
        'Minimal harus ada 1 sheet tahun ajaran aktif. Gunakan "Kosongkan Sheet" untuk menghapus seluruh data.',
        'important'
      );
      return;
    }
    setDeleteYearMode('sheet');
    setDeleteYearTarget(year);
    setDeleteYearWithData(deleteAllDataByDefault);
    setDeleteYearError(null);
  }

  function handleOpenClearYearData(year: AcademicYear) {
    setDeleteYearMode('data-only');
    setDeleteYearTarget(year);
    setDeleteYearWithData(true);
    setDeleteYearError(null);
  }

  async function handleConfirmDeleteYear() {
    if (!deleteYearTarget) return;
    if (deleteYearMode === 'sheet' && academicYears.length <= 1) {
      setDeleteYearError('Minimal harus ada 1 sheet tahun ajaran aktif.');
      return;
    }
    setDeletingYear(true);
    setDeleteYearError(null);
    try {
      const shouldDeleteSheet = deleteYearMode === 'sheet';
      const shouldDeleteData = deleteYearMode === 'data-only' || deleteYearWithData;

      await deleteAcademicYear({
        year: deleteYearTarget,
        deleteRelatedData: shouldDeleteData,
        deleteSheet: shouldDeleteSheet,
        students,
        activities,
        notifications,
        recaps,
      });

      if (shouldDeleteData) {
        setRecaps((prev) => prev.filter((r) => r.tahunCode !== deleteYearTarget.code));
      }

      if (shouldDeleteSheet) {
        if (deleteYearTarget.code === '2027' && uid) {
          setHideDefault2027(true);
          try {
            window.localStorage.setItem(`hide_default_2027_${uid}`, '1');
          } catch {
            // Ignore storage error
          }
        }

        const remaining = academicYears.filter((y) => y.code !== deleteYearTarget.code);
        if (activeYearCode === deleteYearTarget.code && remaining.length > 0) {
          setActiveYearCode(remaining[0].code);
        }
      }

      showToast(
        shouldDeleteSheet ? 'Sheet Tahun Dihapus' : 'Data Sheet Dikosongkan',
        shouldDeleteSheet
          ? shouldDeleteData
            ? `Sheet ${deleteYearTarget.label} beserta seluruh datanya telah dihapus.`
            : `Sheet ${deleteYearTarget.label} berhasil dihapus.`
          : `Seluruh data pada tahun ${deleteYearTarget.label} telah dihapus.`,
        'info'
      );
      setDeleteYearTarget(null);
    } catch (err) {
      setDeleteYearError(err instanceof Error ? err.message : 'Gagal menghapus data sheet tahun.');
    } finally {
      setDeletingYear(false);
    }
  }

  async function handleSaveSnapshot(params: {
    tahunCode: string;
    snapshotName: string;
    notes: string;
    students: Student[];
    activities: ActivityLog[];
  }) {
    const created = await saveAnnualRecapSnapshot(params);
    setRecaps((prev) => [created, ...prev]);
    showToast('Snapshot Tersimpan', `${created.snapshotName} berhasil diarsipkan.`, 'info');
  }

  async function handleDeleteRecap(recapId: string) {
    await deleteAnnualRecap(recapId);
    setRecaps((prev) => prev.filter((r) => r.id !== recapId));
  }

  async function handleSaveSk(draft: SkFormInput) {
    await saveSkDocument(draft);
    showToast(
      draft.id ? 'SK Diperbarui' : 'SK Tersimpan',
      `${draft.judul} berhasil disimpan ke arsip SK.`,
      'info'
    );
  }

  async function handleDeleteSk(skId: string) {
    await deleteSkDocument(skId);
    showToast('SK Dihapus', 'Dokumen SK berhasil dihapus dari arsip.', 'info');
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F4F6F9] flex items-center justify-center">
        <div className="text-sm font-medium text-slate-600">Memuat aplikasi...</div>
      </div>
    );
  }

  if (!user) {
    return <AuthGate />;
  }

  // Separate Dashboard Portal landing screen
  if (workspace === 'portal') {
    return (
      <DashboardPortal
        userDisplayName={user.displayName || user.email || 'Pengguna'}
        totalStudents={students.length}
        totalActivities={activities.length}
        unreadNotifications={unreadCount}
        totalSkTemplates={SK_TEMPLATES.length}
        savedSkCount={skDocs.length}
        publishedSkCount={publishedSkCount}
        onOpenInduk={() => {
          setActiveTab('induk');
          setWorkspace('induk');
        }}
        onOpenSk={() => {
          setSkSection('all');
          setSkBidang('ALL');
          setWorkspace('sk');
        }}
        onSignOut={() => void signOut(auth)}
      />
    );
  }

  // Dedicated Dashboard Beranda SK Kepala Sekolah 2026 (completely separate from Buku Induk)
  if (workspace === 'sk') {
    const skNavItems: { key: string; label: string; active: boolean; onClick: () => void }[] = [
      {
        key: 'all',
        label: 'Semua SK',
        active: skSection === 'all' && skBidang === 'ALL',
        onClick: () => {
          setSkSection('all');
          setSkBidang('ALL');
        },
      },
      {
        key: 'kurikulum',
        label: 'Kurikulum',
        active: skSection === 'all' && skBidang === 'kurikulum',
        onClick: () => {
          setSkSection('all');
          setSkBidang('kurikulum');
        },
      },
      {
        key: 'kesiswaan',
        label: 'Kesiswaan',
        active: skSection === 'all' && skBidang === 'kesiswaan',
        onClick: () => {
          setSkSection('all');
          setSkBidang('kesiswaan');
        },
      },
      {
        key: 'manajemen',
        label: 'Manajemen',
        active: skSection === 'all' && skBidang === 'manajemen',
        onClick: () => {
          setSkSection('all');
          setSkBidang('manajemen');
        },
      },
      {
        key: 'kepegawaian',
        label: 'Kepegawaian',
        active: skSection === 'all' && skBidang === 'kepegawaian',
        onClick: () => {
          setSkSection('all');
          setSkBidang('kepegawaian');
        },
      },
      {
        key: 'arsip',
        label: skDocs.length > 0 ? `Arsip SK (${skDocs.length})` : 'Arsip SK',
        active: skSection === 'arsip',
        onClick: () => {
          setSkSection('arsip');
        },
      },
    ];

    return (
      <div className="min-h-screen bg-[#F4F6F9] flex flex-col">
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 lg:px-8 h-16 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => {
              setSkSection('all');
              setSkBidang('ALL');
            }}
            className="text-lg font-bold tracking-tight text-[#0F766E] whitespace-nowrap shrink-0 cursor-pointer"
          >
            SK {SCHOOL_NAME}
          </button>

          <nav className="hidden lg:flex items-center gap-5" aria-label="Navigasi Dashboard SK">
            {skNavItems.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={item.onClick}
                className={`text-sm font-medium py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  item.active
                    ? 'text-[#0F766E] border-[#0F766E]'
                    : 'text-slate-600 border-transparent hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => setWorkspace('portal')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Ganti Dashboard</span>
            </button>
            <button
              type="button"
              onClick={() => void signOut(auth)}
              title={`Keluar (${user.email || 'Pengguna'})`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </header>

        <nav
          className="lg:hidden bg-white border-b border-slate-200 px-3 py-1.5 flex items-center gap-1 overflow-x-auto"
          aria-label="Navigasi Seluler SK"
        >
          {skNavItems.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={item.onClick}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                item.active ? 'bg-[#0F766E] text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 lg:px-8 py-6">
          <SkDashboardView
            ownerUid={uid}
            savedDocs={skDocs}
            loading={skLoading}
            onSaveSk={handleSaveSk}
            onDeleteSk={handleDeleteSk}
            section={skSection}
            selectedBidang={skBidang}
            onSelectBidang={setSkBidang}
          />
        </main>

        <footer className="border-t border-slate-200 bg-white px-4 lg:px-8 py-3 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2">
          <span>SK {SCHOOL_NAME} · Tahun 2026</span>
          <span>Masuk sebagai {user.displayName || user.email}</span>
        </footer>

        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-5 right-5 z-50 w-full max-w-sm rounded-xl border p-4 shadow-lg flex items-start gap-3 bg-white border-slate-200 text-slate-900"
          >
            <Bell className="w-4 h-4 mt-0.5 shrink-0 text-[#0F766E]" />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold leading-snug">{toast.title}</div>
              <div className="text-xs opacity-85 mt-0.5 leading-relaxed">{toast.message}</div>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="p-1 opacity-60 hover:opacity-100 cursor-pointer shrink-0"
              aria-label="Tutup notifikasi"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    );
  }

  // Dedicated Dashboard Buku Induk Siswa (completely separate from Beranda SK)
  const navItems: { key: ActiveTab; label: string }[] = [
    { key: 'induk', label: 'Buku Induk' },
    { key: 'dashboard3tahun', label: 'Dashboard 3 Tahun' },
    { key: 'aktivitas', label: 'Aktivitas' },
    { key: 'rekapan', label: 'Rekapan Tahunan' },
    {
      key: 'notifikasi',
      label: unreadCount > 0 ? `Notifikasi (${unreadCount})` : 'Notifikasi',
    },
  ];

  return (
    <div className="min-h-screen bg-[#F4F6F9] flex flex-col">
      {/* Clean 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Wordmark */}
        <button
          type="button"
          onClick={() => setActiveTab('induk')}
          className="text-lg font-bold tracking-tight text-[#1E40AF] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Induk Siswa {SCHOOL_NAME}
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav className="hidden md:flex items-center gap-6" aria-label="Navigasi Utama">
          {navItems.map((item) => {
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`text-sm font-medium py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'text-[#1E40AF] border-[#1E40AF]'
                    : 'text-slate-600 border-transparent hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Install PWA + Switch Dashboard + Sign Out */}
        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton />
          <button
            type="button"
            onClick={() => setWorkspace('portal')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Ganti Dashboard</span>
          </button>
          <button
            type="button"
            onClick={() => void signOut(auth)}
            title={`Keluar (${user.email || 'Pengguna'})`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Keluar</span>
          </button>
        </div>
      </header>

      {/* Mobile Navigation Bar */}
      <nav
        className="md:hidden bg-white border-b border-slate-200 px-3 py-1.5 flex items-center gap-1 overflow-x-auto"
        aria-label="Navigasi Seluler"
      >
        {navItems.map((item) => {
          const active = activeTab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setActiveTab(item.key)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#1E40AF] text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 lg:px-8 py-6">
        {activeTab === 'induk' && (
          <BukuIndukView
            activeYearCode={activeYearCode}
            academicYears={academicYears}
            students={students}
            loading={studentsLoading}
            onSelectYear={setActiveYearCode}
            onAddYear={() => {
              const nextYr = String(
                Math.max(...academicYears.map((y) => parseInt(y.code, 10) || 2027)) + 1
              );
              setNewYearCode(nextYr);
              setYearError(null);
              setYearModalOpen(true);
            }}
            onDeleteYear={handleOpenDeleteYear}
            onClearYearData={handleOpenClearYearData}
            onAddStudent={(preset) => {
              setEditingStudent(null);
              setStudentPreset(preset ?? null);
              setStudentModalOpen(true);
            }}
            onSelectStudent={(s) => setSelectedStudentId(s.id)}
            onQuickStatus={handleQuickStatus}
            onLoadSample={handleLoadSample}
            onBulkImport={async (rows) => {
              const count = await bulkImportStudents(rows, activeYearCode);
              showToast(
                'Impor Berhasil',
                `${count} siswa berhasil diimpor ke Buku Induk ${formatYearLabel(activeYearCode)}.`,
                'info'
              );
              return count;
            }}
          />
        )}

        {activeTab === 'dashboard3tahun' && (
          <Dashboard3TahunView
            activeYearCode={activeYearCode}
            academicYears={academicYears}
            students={students}
            recaps={recaps}
            onOpenYearInduk={(code) => {
              if (academicYears.some((y) => y.code === code)) {
                setActiveYearCode(code);
                setActiveTab('induk');
              } else {
                setNewYearCode(code);
                setYearError(null);
                setYearModalOpen(true);
              }
            }}
          />
        )}

        {activeTab === 'aktivitas' && (
          <AktivitasView
            activeYearCode={activeYearCode}
            students={students}
            activities={activities}
            onLogActivity={handleLogActivity}
            onSelectStudent={(s) => setSelectedStudentId(s.id)}
          />
        )}

        {activeTab === 'rekapan' && (
          <RekapanView
            activeYearCode={activeYearCode}
            academicYears={academicYears}
            students={students}
            activities={activities}
            recaps={recaps}
            onSelectYear={setActiveYearCode}
            onSaveSnapshot={handleSaveSnapshot}
            onDeleteRecap={handleDeleteRecap}
          />
        )}

        {activeTab === 'notifikasi' && (
          <NotifikasiView
            notifications={notifications}
            students={students}
            onMarkRead={markNotificationRead}
            onMarkAllRead={() => markAllNotificationsRead(notifications)}
            onSelectStudent={(s) => setSelectedStudentId(s.id)}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white px-4 lg:px-8 py-3 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2">
        <span>{formatIndukHeading(activeYearCode)}</span>
        <span>Masuk sebagai {user.displayName || user.email}</span>
      </footer>

      {/* Add / Edit Student Modal */}
      <StudentModal
        open={studentModalOpen}
        tahunCode={activeYearCode}
        nextNo={nextNo}
        nextNoUrut={nextNoUrut}
        nextKodeJurusan={nextKodeJurusan}
        editingStudent={editingStudent}
        preset={studentPreset}
        existingStudents={yearStudents}
        onClose={() => {
          setStudentModalOpen(false);
          setEditingStudent(null);
          setStudentPreset(null);
        }}
        onSubmit={handleSaveStudent}
      />

      {/* Slide-over Student Live Tracking Drawer */}
      <StudentDetailDrawer
        student={selectedStudent}
        duplicateInfo={
          selectedStudent
            ? detectDuplicates(yearStudents).byId.get(selectedStudent.id)
            : undefined
        }
        activities={activities}
        onClose={() => setSelectedStudentId(null)}
        onEdit={(s) => {
          setEditingStudent(s);
          setStudentModalOpen(true);
        }}
        onDelete={handleDeleteStudent}
        onQuickStatus={handleQuickStatus}
        onLogActivity={handleLogActivity}
      />

      {/* Add Academic Year Modal */}
      {yearModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-sm p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-slate-900">Tambah Sheet Tahun Ajaran</h2>
              <button
                type="button"
                onClick={() => setYearModalOpen(false)}
                className="p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddYearSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Kode Tahun Akhir (4 Digit)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={newYearCode}
                  onChange={(e) => setNewYearCode(e.target.value.replace(/[^0-9]/g, '').slice(0, 4))}
                  placeholder="2028"
                  required
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <p className="text-xs text-slate-500 mt-1.5">
                  Akan ditampilkan sebagai sheet tahun ajaran{' '}
                  <span className="font-semibold text-slate-800">
                    {formatYearLabel(newYearCode)}
                  </span>
                  .
                </p>
              </div>
              {yearError && <div className="text-xs text-red-700">{yearError}</div>}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setYearModalOpen(false)}
                  className="px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1E40AF] hover:bg-blue-800 rounded-lg cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Buat Sheet
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Academic Year / Clear Sheet Data Confirmation Modal */}
      {deleteYearTarget && (() => {
        const targetStudentsCount = students.filter(
          (s) => s.tahunCode === deleteYearTarget.code
        ).length;
        const targetActivitiesCount = activities.filter(
          (a) => a.tahunCode === deleteYearTarget.code
        ).length;
        const targetRecapsCount = recaps.filter(
          (r) => r.tahunCode === deleteYearTarget.code
        ).length;
        const hasRelated =
          targetStudentsCount > 0 || targetActivitiesCount > 0 || targetRecapsCount > 0;
        const isDataOnly = deleteYearMode === 'data-only';

        return (
          <div
            className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-year-title"
          >
            <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6">
              <div className="flex items-center justify-between mb-3">
                <h2 id="delete-year-title" className="text-base font-bold text-slate-900">
                  {isDataOnly
                    ? `Kosongkan Data Sheet ${deleteYearTarget.code}`
                    : `Hapus Sheet Tahun ${deleteYearTarget.code}`}
                </h2>
                <button
                  type="button"
                  onClick={() => setDeleteYearTarget(null)}
                  disabled={deletingYear}
                  className="p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg cursor-pointer disabled:opacity-50"
                  aria-label="Tutup"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {isDataOnly ? (
                  <>
                    Seluruh data pada tahun ajaran{' '}
                    <span className="font-semibold text-slate-900">
                      {deleteYearTarget.label} ({deleteYearTarget.code})
                    </span>{' '}
                    akan dihapus permanen, sedangkan tab sheet tahun tetap tersedia.
                  </>
                ) : (
                  <>
                    Anda akan menghapus sheet tahun ajaran{' '}
                    <span className="font-semibold text-slate-900">
                      {deleteYearTarget.label} ({deleteYearTarget.code})
                    </span>
                    .
                  </>
                )}
              </p>

              {hasRelated ? (
                <div className="mt-4 p-3.5 rounded-lg bg-amber-50 border border-amber-200 space-y-2.5">
                  <p className="text-xs text-amber-950 leading-relaxed">
                    Ditemukan{' '}
                    <span className="font-semibold">{targetStudentsCount} siswa</span>,{' '}
                    <span className="font-semibold">{targetActivitiesCount} aktivitas</span>, dan{' '}
                    <span className="font-semibold">{targetRecapsCount} arsip rekapan</span> pada
                    tahun ini.
                  </p>
                  {!isDataOnly && (
                    <label className="flex items-start gap-2 text-xs text-amber-950 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={deleteYearWithData}
                        onChange={(e) => setDeleteYearWithData(e.target.checked)}
                        className="mt-0.5 rounded border-amber-400 text-red-600 focus:ring-red-500"
                      />
                      <span>
                        Hapus permanen seluruh data siswa, aktivitas, notifikasi terkait, dan arsip
                        rekapan pada tahun {deleteYearTarget.label}.
                      </span>
                    </label>
                  )}
                </div>
              ) : (
                <p className="mt-3 text-xs text-slate-500">
                  Tidak ada data siswa atau aktivitas pada sheet tahun ini.
                </p>
              )}

              {deleteYearError && (
                <div className="mt-3 p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 break-words">
                  {deleteYearError}
                </div>
              )}

              <div className="flex justify-end gap-2 mt-5">
                <button
                  type="button"
                  onClick={() => setDeleteYearTarget(null)}
                  disabled={deletingYear}
                  className="px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => void handleConfirmDeleteYear()}
                  disabled={deletingYear || (isDataOnly && !hasRelated)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer disabled:opacity-60"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {deletingYear
                    ? 'Menghapus...'
                    : isDataOnly
                      ? 'Kosongkan Data'
                      : 'Hapus Sheet'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Real-time Notification Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 w-full max-w-sm rounded-xl border p-4 shadow-lg flex items-start gap-3 ${
            toast.tone === 'urgent'
              ? 'bg-red-50 border-red-300 text-red-950'
              : toast.tone === 'important'
                ? 'bg-amber-50 border-amber-300 text-amber-950'
                : 'bg-white border-slate-200 text-slate-900'
          }`}
        >
          <Bell className="w-4 h-4 mt-0.5 shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold leading-snug">{toast.title}</div>
            <div className="text-xs opacity-85 mt-0.5 leading-relaxed">{toast.message}</div>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="p-1 opacity-60 hover:opacity-100 cursor-pointer shrink-0"
            aria-label="Tutup notifikasi"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
