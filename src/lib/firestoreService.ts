import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type {
  AcademicYear,
  ActivityCategory,
  ActivityLog,
  ActivityPriority,
  AnnualRecap,
  JenisKelamin,
  Jurusan,
  KeteranganStatus,
  MasterDataInput,
  MasterPegawai,
  MasterPegawaiInput,
  NotificationItem,
  Rombel,
  SkBidang,
  SkLampiranRow,
  SkPeriode,
  SkStatus,
  Student,
  Tingkat,
} from '../types/induk';
import {
  ADMIN_EMAIL,
  formatKelasCode,
  formatNisin,
  formatYearLabel,
  getStatusMeta,
  makeSafeId,
} from './constants';
import { normalizeMasterData } from './masterData';
import { auth, db, handleFirestoreError, OperationType } from './firebase';

function requireUser() {
  const user = auth.currentUser;
  if (!user) throw new Error('Silakan masuk terlebih dahulu.');
  return user;
}

export function isUserAdmin(email?: string | null): boolean {
  return email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();
}

export async function ensureUserProfile(): Promise<void> {
  const user = requireUser();
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    const displayName = (user.displayName || user.email?.split('@')[0] || 'Guru').slice(0, 100);
    const email = (user.email || 'user@sekolah.id').slice(0, 150);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName,
        email,
        role: isUserAdmin(user.email) && user.emailVerified ? 'admin' : 'guru',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
}

export async function createAcademicYear(code: string): Promise<AcademicYear> {
  const user = requireUser();
  const cleanCode = code.replace(/[^0-9]/g, '').slice(0, 4);
  if (cleanCode.length !== 4) {
    throw new Error('Kode tahun harus 4 digit angka (misal: 2028).');
  }
  const id = `yr_${cleanCode}_${user.uid.slice(0, 8)}`;
  const label = formatYearLabel(cleanCode);
  const path = `academic_years/${id}`;
  try {
    const ref = doc(db, 'academic_years', id);
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        id,
        code: cleanCode,
        label,
        ownerId: user.uid,
        isActive: true,
        createdAt: serverTimestamp(),
      });
    }
    return { id, code: cleanCode, label, ownerId: user.uid, isActive: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAcademicYearLabel(
  year: AcademicYear,
  rawLabel: string
): Promise<string> {
  const user = requireUser();
  const label = rawLabel.trim().slice(0, 30);
  if (label.length < 4) {
    throw new Error('Nama sheet minimal 4 karakter (contoh: 2026/2027).');
  }
  if (year.id === 'default_2027') {
    const id = `yr_${year.code}_${user.uid.slice(0, 8)}`;
    const path = `academic_years/${id}`;
    try {
      await setDoc(doc(db, 'academic_years', id), {
        id,
        code: year.code,
        label,
        ownerId: user.uid,
        isActive: true,
        createdAt: serverTimestamp(),
      });
      return label;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
  const path = `academic_years/${year.id}`;
  try {
    await updateDoc(doc(db, 'academic_years', year.id), { label });
    return label;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAcademicYear(params: {
  year: AcademicYear;
  deleteRelatedData: boolean;
  deleteSheet?: boolean;
  students: Student[];
  activities: ActivityLog[];
  notifications: NotificationItem[];
  recaps: AnnualRecap[];
}): Promise<void> {
  requireUser();
  const {
    year,
    deleteRelatedData,
    deleteSheet = true,
    students,
    activities,
    notifications,
    recaps,
  } = params;

  if (deleteRelatedData) {
    const yearStudents = students.filter((s) => s.tahunCode === year.code);
    const yearStudentIds = new Set(yearStudents.map((s) => s.id));
    const yearActivities = activities.filter(
      (a) => a.tahunCode === year.code || yearStudentIds.has(a.studentId)
    );
    const yearActivityIds = new Set(yearActivities.map((a) => a.id));
    const yearNotifications = notifications.filter(
      (n) => yearStudentIds.has(n.studentId) || (n.activityId ? yearActivityIds.has(n.activityId) : false)
    );
    const yearRecaps = recaps.filter((r) => r.tahunCode === year.code);

    const targets: { col: string; id: string }[] = [
      ...yearNotifications.map((n) => ({ col: 'notifications', id: n.id })),
      ...yearActivities.map((a) => ({ col: 'activities', id: a.id })),
      ...yearStudents.map((s) => ({ col: 'students', id: s.id })),
      ...yearRecaps.map((r) => ({ col: 'annual_recaps', id: r.id })),
    ];

    const chunkSize = 100;
    for (let i = 0; i < targets.length; i += chunkSize) {
      const chunk = targets.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      for (const t of chunk) {
        batch.delete(doc(db, t.col, t.id));
      }
      try {
        await batch.commit();
      } catch (error) {
        const first = chunk[0];
        handleFirestoreError(
          error,
          OperationType.DELETE,
          first ? `${first.col}/${first.id}` : 'students'
        );
      }
    }
  }

  if (deleteSheet && year.id && year.id !== 'default_2027') {
    try {
      await deleteDoc(doc(db, 'academic_years', year.id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `academic_years/${year.id}`);
    }
  }
}

export interface StudentFormInput {
  tahunCode: string;
  no: number;
  keteranganAwal: KeteranganStatus;
  namaLengkap: string;
  jk: JenisKelamin;
  nisn: string;
  tingkat: Tingkat;
  jurusan: Jurusan;
  rombel: Rombel;
  noUrutSiswa: string;
  kodeJurusan: string;
  kompetensiDasar: string;
  keteranganAkhir: KeteranganStatus;
  catatan?: string;
}

function sanitizeDigits(val: string, maxLen: number): string {
  return val.replace(/[^0-9]/g, '').slice(0, maxLen);
}

export async function createStudent(input: StudentFormInput): Promise<string> {
  const user = requireUser();
  const id = makeSafeId('stu');
  const namaLengkap = input.namaLengkap.trim().slice(0, 120);
  if (namaLengkap.length < 2) throw new Error('Nama lengkap minimal 2 karakter.');
  const nisn = sanitizeDigits(input.nisn, 20);
  if (nisn.length < 5) throw new Error('NISN minimal 5 digit angka.');
  const noUrutSiswa = sanitizeDigits(input.noUrutSiswa, 12) || '1';
  const kodeJurusan = sanitizeDigits(input.kodeJurusan, 12) || '1';
  const kompetensiDasar = sanitizeDigits(input.kompetensiDasar, 12) || '017';
  const kelas = formatKelasCode(input.jurusan, input.tingkat, input.rombel);
  const nisin = formatNisin(noUrutSiswa, kodeJurusan, kompetensiDasar).slice(0, 40);
  const recorder = (user.displayName || user.email?.split('@')[0] || 'Guru').slice(0, 100);
  const catatan = input.catatan?.trim().slice(0, 300) || '';

  const studentPayload: Record<string, unknown> = {
    id,
    tahunCode: input.tahunCode,
    no: Math.max(1, Math.min(99999, Math.round(input.no))),
    keteranganAwal: input.keteranganAwal,
    namaLengkap,
    jk: input.jk,
    nisn,
    tingkat: Math.round(input.tingkat),
    jurusan: input.jurusan,
    rombel: input.rombel,
    kelas,
    noUrutSiswa,
    kodeJurusan,
    kompetensiDasar,
    nisin,
    keteranganAkhir: input.keteranganAkhir,
    lastActivitySummary: (
      input.keteranganAkhir !== '0'
        ? `Terdaftar (${input.keteranganAkhir})`
        : 'Data induk ditambahkan'
    ).slice(0, 160),
    ownerId: user.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (catatan) studentPayload.catatan = catatan;

  try {
    await setDoc(doc(db, 'students', id), studentPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `students/${id}`);
  }

  // Automatic activity & notification if status is DITERIMA SEKOLAH / PINDAH SEKOLAH / SANTRI / SMK
  const actId = makeSafeId('act');
  const isImportant =
    input.keteranganAkhir === 'PINDAH SEKOLAH' || input.keteranganAkhir === 'DITERIMA SEKOLAH';
  try {
    await setDoc(doc(db, 'activities', actId), {
      id: actId,
      studentId: id,
      studentName: namaLengkap,
      nisin,
      kelas,
      tingkat: Math.round(input.tingkat),
      jurusan: input.jurusan,
      tahunCode: input.tahunCode,
      category: isImportant ? 'Mutasi & Penerimaan' : 'Perubahan Status',
      priority: isImportant ? 'penting' : 'biasa',
      title: `Siswa ditambahkan (${input.keteranganAkhir === '0' ? 'Belum ditetapkan' : input.keteranganAkhir})`.slice(0, 120),
      description: `NISIN ${nisin} terdaftar di kelas ${kelas}.`.slice(0, 500),
      statusAfter: input.keteranganAkhir,
      recordedByName: recorder,
      ownerId: user.uid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `activities/${actId}`);
  }

  if (getStatusMeta(input.keteranganAkhir).importantOnSet && isImportant) {
    const notifId = makeSafeId('ntf');
    try {
      await setDoc(doc(db, 'notifications', notifId), {
        id: notifId,
        activityId: actId,
        studentId: id,
        studentName: namaLengkap,
        kelas,
        jurusan: input.jurusan,
        priority: 'penting',
        title: `${input.keteranganAkhir}: ${namaLengkap}`.slice(0, 140),
        message: `${namaLengkap} (${kelas}, NISIN ${nisin}) dicatat dengan status ${input.keteranganAkhir}.`.slice(0, 400),
        isRead: false,
        ownerId: user.uid,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `notifications/${notifId}`);
    }
  }

  return id;
}

export async function updateStudent(
  student: Student,
  input: StudentFormInput
): Promise<void> {
  const user = requireUser();
  const namaLengkap = input.namaLengkap.trim().slice(0, 120);
  if (namaLengkap.length < 2) throw new Error('Nama lengkap minimal 2 karakter.');
  const nisn = sanitizeDigits(input.nisn, 20);
  if (nisn.length < 5) throw new Error('NISN minimal 5 digit angka.');
  const noUrutSiswa = sanitizeDigits(input.noUrutSiswa, 12) || '1';
  const kodeJurusan = sanitizeDigits(input.kodeJurusan, 12) || '1';
  const kompetensiDasar = sanitizeDigits(input.kompetensiDasar, 12) || '017';
  const kelas = formatKelasCode(input.jurusan, input.tingkat, input.rombel);
  const nisin = formatNisin(noUrutSiswa, kodeJurusan, kompetensiDasar).slice(0, 40);
  const catatan = input.catatan?.trim().slice(0, 300) || '';
  const statusChanged =
    student.keteranganAkhir !== input.keteranganAkhir ||
    student.keteranganAwal !== input.keteranganAwal;
  const kodeJurusanChanged = student.kodeJurusan !== kodeJurusan;
  const kdChanged = student.kompetensiDasar !== kompetensiDasar;
  const kodeOrKdChanged = kodeJurusanChanged || kdChanged;

  const updateData: Record<string, unknown> = {
    tahunCode: input.tahunCode,
    no: Math.max(1, Math.min(99999, Math.round(input.no))),
    keteranganAwal: input.keteranganAwal,
    namaLengkap,
    jk: input.jk,
    nisn,
    tingkat: Math.round(input.tingkat),
    jurusan: input.jurusan,
    rombel: input.rombel,
    kelas,
    noUrutSiswa,
    kodeJurusan,
    kompetensiDasar,
    nisin,
    keteranganAkhir: input.keteranganAkhir,
    updatedAt: serverTimestamp(),
  };
  if (catatan) {
    updateData.catatan = catatan;
  } else if (student.catatan) {
    updateData.catatan = '';
  }
  if (statusChanged) {
    updateData.lastActivitySummary = `Status akhir: ${input.keteranganAkhir}`.slice(0, 160);
  } else if (kodeOrKdChanged) {
    updateData.lastActivitySummary = `Kode/KD diubah: ${student.nisin} → ${nisin}`.slice(0, 160);
  }

  try {
    await updateDoc(doc(db, 'students', student.id), updateData);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `students/${student.id}`);
  }

  if (statusChanged) {
    const actId = makeSafeId('act');
    const recorder = (user.displayName || user.email?.split('@')[0] || 'Guru').slice(0, 100);
    const isUrgent = input.keteranganAkhir === 'PINDAH SEKOLAH';
    const isImportant = getStatusMeta(input.keteranganAkhir).importantOnSet;
    try {
      await setDoc(doc(db, 'activities', actId), {
        id: actId,
        studentId: student.id,
        studentName: namaLengkap,
        nisin,
        kelas,
        tingkat: Math.round(input.tingkat),
        jurusan: input.jurusan,
        tahunCode: input.tahunCode,
        category:
          input.keteranganAkhir === 'PINDAH SEKOLAH' || input.keteranganAkhir === 'DITERIMA SEKOLAH'
            ? 'Mutasi & Penerimaan'
            : 'Perubahan Status',
        priority: isUrgent ? 'darurat' : isImportant ? 'penting' : 'biasa',
        title: `Perubahan status ke ${input.keteranganAkhir === '0' ? 'Belum (0)' : input.keteranganAkhir}`,
        description: `Status awal: ${student.keteranganAwal} → ${input.keteranganAwal} | Status akhir: ${student.keteranganAkhir} → ${input.keteranganAkhir}.`.slice(0, 500),
        statusAfter: input.keteranganAkhir,
        recordedByName: recorder,
        ownerId: user.uid,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `activities/${actId}`);
    }

    if (isImportant) {
      const notifId = makeSafeId('ntf');
      try {
        await setDoc(doc(db, 'notifications', notifId), {
          id: notifId,
          activityId: actId,
          studentId: student.id,
          studentName: namaLengkap,
          kelas,
          jurusan: input.jurusan,
          priority: isUrgent ? 'darurat' : 'penting',
          title: `Status ${input.keteranganAkhir}: ${namaLengkap}`.slice(0, 140),
          message: `Data induk ${namaLengkap} (${kelas}) diperbarui menjadi ${input.keteranganAkhir}.`.slice(0, 400),
          isRead: false,
          ownerId: user.uid,
          createdAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `notifications/${notifId}`);
      }
    }
  }

  if (kodeOrKdChanged) {
    const actId = makeSafeId('act');
    const recorder = (user.displayName || user.email?.split('@')[0] || 'Guru').slice(0, 100);
    const parts: string[] = [];
    if (kodeJurusanChanged) {
      parts.push(`Kode Jurusan: ${student.kodeJurusan} → ${kodeJurusan}`);
    }
    if (kdChanged) {
      parts.push(`Kompetensi Dasar: ${student.kompetensiDasar} → ${kompetensiDasar}`);
    }
    parts.push(`NISIN: ${student.nisin} → ${nisin}`);
    const desc = parts.join(' | ').slice(0, 500);
    const title =
      kodeJurusanChanged && kdChanged
        ? 'Perubahan Kode Jurusan & Kompetensi Dasar'
        : kodeJurusanChanged
          ? 'Perubahan Kode Jurusan'
          : 'Perubahan Kompetensi Dasar';

    try {
      await setDoc(doc(db, 'activities', actId), {
        id: actId,
        studentId: student.id,
        studentName: namaLengkap,
        nisin,
        kelas,
        tingkat: Math.round(input.tingkat),
        jurusan: input.jurusan,
        tahunCode: input.tahunCode,
        category: 'Perubahan Status',
        priority: 'penting',
        title,
        description: desc,
        statusAfter: input.keteranganAkhir,
        recordedByName: recorder,
        ownerId: user.uid,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `activities/${actId}`);
    }

    const notifId = makeSafeId('ntf');
    try {
      await setDoc(doc(db, 'notifications', notifId), {
        id: notifId,
        activityId: actId,
        studentId: student.id,
        studentName: namaLengkap,
        kelas,
        jurusan: input.jurusan,
        priority: 'penting',
        title: `${title}: ${namaLengkap}`.slice(0, 140),
        message: desc.slice(0, 400),
        isRead: false,
        ownerId: user.uid,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `notifications/${notifId}`);
    }
  }
}

export async function batchUpdateStudentsInline(
  changes: Array<{ student: Student; input: StudentFormInput }>
): Promise<number> {
  let saved = 0;
  for (const item of changes) {
    await updateStudent(item.student, item.input);
    saved += 1;
  }
  return saved;
}

/**
 * Bulk-sync Kompetensi Dasar (NISIN suffix) for all students matching a jurusan in a year sheet.
 * Recalculates each student's formatted NISIN and records activity history automatically.
 */
export async function bulkUpdateKompetensiDasarByJurusan(
  targets: Student[],
  newKodeKompetensi: string
): Promise<number> {
  const user = requireUser();
  const cleanKD = sanitizeDigits(newKodeKompetensi, 12);
  if (!cleanKD) throw new Error('Kode kompetensi harus berupa angka.');
  const toUpdate = targets.filter((s) => s.kompetensiDasar !== cleanKD);
  if (toUpdate.length === 0) return 0;

  const recorder = (user.displayName || user.email?.split('@')[0] || 'Guru').slice(0, 100);
  let updated = 0;

  for (const s of toUpdate) {
    const nextNisin = formatNisin(s.noUrutSiswa, s.kodeJurusan, cleanKD).slice(0, 40);
    const summary = `KD diperbarui: ${s.kompetensiDasar} → ${cleanKD}`.slice(0, 160);
    try {
      await updateDoc(doc(db, 'students', s.id), {
        kompetensiDasar: cleanKD,
        nisin: nextNisin,
        lastActivitySummary: summary,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `students/${s.id}`);
    }

    const actId = makeSafeId('act');
    try {
      await setDoc(doc(db, 'activities', actId), {
        id: actId,
        studentId: s.id,
        studentName: s.namaLengkap,
        nisin: nextNisin,
        kelas: s.kelas,
        tingkat: s.tingkat,
        jurusan: s.jurusan,
        tahunCode: s.tahunCode,
        category: 'Perubahan Status',
        priority: 'penting',
        title: 'Sinkronisasi Kompetensi Dasar dari Master Data',
        description: `Kompetensi Dasar: ${s.kompetensiDasar} → ${cleanKD} | NISIN: ${s.nisin} → ${nextNisin}`.slice(0, 500),
        statusAfter: s.keteranganAkhir,
        recordedByName: recorder,
        ownerId: user.uid,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `activities/${actId}`);
    }
    updated += 1;
  }

  return updated;
}

export async function quickUpdateStudentStatus(
  student: Student,
  field: 'keteranganAwal' | 'keteranganAkhir',
  newStatus: KeteranganStatus,
  syncBoth = false
): Promise<void> {
  const user = requireUser();
  const prevStatus = student[field];
  if (prevStatus === newStatus && (!syncBoth || (student.keteranganAwal === newStatus && student.keteranganAkhir === newStatus))) {
    return;
  }

  const recorder = (user.displayName || user.email?.split('@')[0] || 'Guru').slice(0, 100);
  const labelField = syncBoth
    ? 'Keterangan'
    : field === 'keteranganAwal'
      ? 'Status Awal'
      : 'Status Akhir';

  const patch: Record<string, unknown> = syncBoth
    ? {
        keteranganAwal: newStatus,
        keteranganAkhir: newStatus,
        lastActivitySummary: `${labelField}: ${newStatus}`.slice(0, 160),
        updatedAt: serverTimestamp(),
      }
    : {
        [field]: newStatus,
        lastActivitySummary: `${labelField}: ${newStatus}`.slice(0, 160),
        updatedAt: serverTimestamp(),
      };

  try {
    await updateDoc(doc(db, 'students', student.id), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `students/${student.id}`);
  }

  const actId = makeSafeId('act');
  const priority: ActivityPriority =
    newStatus === 'PINDAH SEKOLAH'
      ? 'darurat'
      : getStatusMeta(newStatus).importantOnSet
        ? 'penting'
        : 'biasa';

  try {
    await setDoc(doc(db, 'activities', actId), {
      id: actId,
      studentId: student.id,
      studentName: student.namaLengkap,
      nisin: student.nisin,
      kelas: student.kelas,
      tingkat: Math.round(student.tingkat),
      jurusan: student.jurusan,
      tahunCode: student.tahunCode,
      category:
        newStatus === 'PINDAH SEKOLAH' || newStatus === 'DITERIMA SEKOLAH'
          ? 'Mutasi & Penerimaan'
          : 'Perubahan Status',
      priority,
      title: `${labelField} diubah ke ${newStatus === '0' ? 'Belum (0)' : newStatus}`.slice(0, 120),
      description: `Dari "${prevStatus}" menjadi "${newStatus}" melalui tabel Buku Induk.`.slice(0, 500),
      statusAfter: newStatus,
      recordedByName: recorder,
      ownerId: user.uid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `activities/${actId}`);
  }

  if (priority !== 'biasa') {
    const notifId = makeSafeId('ntf');
    try {
      await setDoc(doc(db, 'notifications', notifId), {
        id: notifId,
        activityId: actId,
        studentId: student.id,
        studentName: student.namaLengkap,
        kelas: student.kelas,
        jurusan: student.jurusan,
        priority: priority === 'darurat' ? 'darurat' : 'penting',
        title: `${newStatus}: ${student.namaLengkap}`.slice(0, 140),
        message: `${labelField} siswa ${student.namaLengkap} (${student.kelas}) diubah dari ${prevStatus} ke ${newStatus}.`.slice(0, 400),
        isRead: false,
        ownerId: user.uid,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `notifications/${notifId}`);
    }
  }
}

export async function removeStudent(studentId: string): Promise<void> {
  requireUser();
  try {
    await deleteDoc(doc(db, 'students', studentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `students/${studentId}`);
  }
}

export async function recordStudentActivity(params: {
  student: Student;
  category: ActivityCategory;
  priority: ActivityPriority;
  title: string;
  description?: string;
  updateStatusTo?: KeteranganStatus | '';
}): Promise<void> {
  const user = requireUser();
  const { student, category, priority, title, description, updateStatusTo } = params;
  const cleanTitle = title.trim().slice(0, 120);
  if (cleanTitle.length < 2) throw new Error('Judul aktivitas minimal 2 karakter.');
  const cleanDesc = description?.trim().slice(0, 500) || '';
  const recorder = (user.displayName || user.email?.split('@')[0] || 'Guru').slice(0, 100);
  const actId = makeSafeId('act');

  const actPayload: Record<string, unknown> = {
    id: actId,
    studentId: student.id,
    studentName: student.namaLengkap.slice(0, 120),
    nisin: student.nisin.slice(0, 40),
    kelas: student.kelas.slice(0, 24),
    tingkat: Math.round(student.tingkat),
    jurusan: student.jurusan,
    tahunCode: student.tahunCode,
    category,
    priority,
    title: cleanTitle,
    recordedByName: recorder,
    ownerId: user.uid,
    createdAt: serverTimestamp(),
  };
  if (cleanDesc) actPayload.description = cleanDesc;
  if (updateStatusTo) actPayload.statusAfter = updateStatusTo;

  try {
    await setDoc(doc(db, 'activities', actId), actPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `activities/${actId}`);
  }

  const studentUpdate: Record<string, unknown> = {
    lastActivitySummary: cleanTitle.slice(0, 160),
    updatedAt: serverTimestamp(),
  };
  if (updateStatusTo) {
    studentUpdate.keteranganAwal = updateStatusTo;
    studentUpdate.keteranganAkhir = updateStatusTo;
  }

  try {
    await updateDoc(doc(db, 'students', student.id), studentUpdate);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `students/${student.id}`);
  }

  // Trigger real-time notification for important/urgent activities or status changes
  if (priority !== 'biasa' || (updateStatusTo && updateStatusTo !== '0')) {
    const notifId = makeSafeId('ntf');
    try {
      await setDoc(doc(db, 'notifications', notifId), {
        id: notifId,
        activityId: actId,
        studentId: student.id,
        studentName: student.namaLengkap.slice(0, 120),
        kelas: student.kelas.slice(0, 24),
        jurusan: student.jurusan,
        priority: priority === 'darurat' ? 'darurat' : priority === 'penting' ? 'penting' : 'info',
        title: `${priority === 'darurat' ? '[DARURAT] ' : ''}${cleanTitle}`.slice(0, 140),
        message: `${student.namaLengkap} (${student.kelas})${cleanDesc ? ` — ${cleanDesc}` : ''}`.slice(
          0,
          400
        ),
        isRead: false,
        ownerId: user.uid,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `notifications/${notifId}`);
    }
  }
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  requireUser();
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { isRead: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

export async function markAllNotificationsRead(items: NotificationItem[]): Promise<void> {
  requireUser();
  const unread = items.filter((n) => !n.isRead).slice(0, 50);
  if (unread.length === 0) return;
  const batch = writeBatch(db);
  for (const item of unread) {
    batch.update(doc(db, 'notifications', item.id), { isRead: true });
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'notifications');
  }
}

export async function saveAnnualRecapSnapshot(params: {
  tahunCode: string;
  snapshotName: string;
  notes?: string;
  students: Student[];
  activities: ActivityLog[];
}): Promise<AnnualRecap> {
  const user = requireUser();
  const { tahunCode, snapshotName, notes, students, activities } = params;
  const id = makeSafeId('rcp');
  const tahunLabel = formatYearLabel(tahunCode);
  const yearActs = activities.filter((a) => a.tahunCode === tahunCode);

  const byJurusan: Record<Jurusan, number> = {
    DKV: students.filter((s) => s.jurusan === 'DKV').length,
    KPR: students.filter((s) => s.jurusan === 'KPR').length,
    TSM: students.filter((s) => s.jurusan === 'TSM').length,
  };
  const byTingkat: Record<'1' | '2' | '3', number> = {
    '1': students.filter((s) => s.tingkat === 1).length,
    '2': students.filter((s) => s.tingkat === 2).length,
    '3': students.filter((s) => s.tingkat === 3).length,
  };
  const byStatus: Record<KeteranganStatus, number> = {
    '0': students.filter((s) => s.keteranganAkhir === '0').length,
    SMK: students.filter((s) => s.keteranganAkhir === 'SMK').length,
    SANTRI: students.filter((s) => s.keteranganAkhir === 'SANTRI').length,
    'PINDAH SEKOLAH': students.filter((s) => s.keteranganAkhir === 'PINDAH SEKOLAH').length,
    'DITERIMA SEKOLAH': students.filter((s) => s.keteranganAkhir === 'DITERIMA SEKOLAH').length,
  };

  const payload: Record<string, unknown> = {
    id,
    tahunCode,
    tahunLabel,
    snapshotName: snapshotName.trim().slice(0, 120) || `Rekapan ${tahunLabel}`,
    totalSiswa: students.length,
    totalL: students.filter((s) => s.jk === 'L').length,
    totalP: students.filter((s) => s.jk === 'P').length,
    byJurusan,
    byTingkat,
    byStatus,
    totalAktivitas: yearActs.length,
    totalPenting: yearActs.filter((a) => a.priority !== 'biasa').length,
    createdByName: (user.displayName || user.email?.split('@')[0] || 'Guru').slice(0, 100),
    ownerId: user.uid,
    createdAt: serverTimestamp(),
  };
  if (notes?.trim()) payload.notes = notes.trim().slice(0, 400);

  try {
    await setDoc(doc(db, 'annual_recaps', id), payload);
    return {
      ...(payload as unknown as AnnualRecap),
      createdAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `annual_recaps/${id}`);
  }
}

export async function fetchAnnualRecaps(isAdmin: boolean): Promise<AnnualRecap[]> {
  const user = requireUser();
  const col = collection(db, 'annual_recaps');
  const q = isAdmin
    ? query(col, limit(40))
    : query(col, where('ownerId', '==', user.uid), limit(40));
  try {
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as AnnualRecap)
      .sort((a, b) => {
        const ta = a.createdAt && typeof a.createdAt === 'object' && 'toMillis' in a.createdAt
          ? (a.createdAt as { toMillis: () => number }).toMillis()
          : 0;
        const tb = b.createdAt && typeof b.createdAt === 'object' && 'toMillis' in b.createdAt
          ? (b.createdAt as { toMillis: () => number }).toMillis()
          : 0;
        return tb - ta;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'annual_recaps');
  }
}

export async function deleteAnnualRecap(recapId: string): Promise<void> {
  requireUser();
  try {
    await deleteDoc(doc(db, 'annual_recaps', recapId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `annual_recaps/${recapId}`);
  }
}

/**
 * Explicit user-triggered sample data loader (10 students across Kelas 1/2/3,
 * DKV/KPR/TSM, and all statuses SMK, SANTRI, PINDAH SEKOLAH, DITERIMA SEKOLAH, 0).
 */
export async function loadSampleStudentsFromLedger(tahunCode: string): Promise<number> {
  const user = requireUser();
  const recorder = (user.displayName || user.email?.split('@')[0] || 'Guru').slice(0, 100);
  const batch = writeBatch(db);

  const sampleRows: Omit<StudentFormInput, 'tahunCode'>[] = [
    {
      no: 1,
      keteranganAwal: '0',
      namaLengkap: 'ACHMAD JAKA TINGKIR',
      jk: 'L',
      nisn: '0106118404',
      tingkat: 1,
      jurusan: 'TSM',
      rombel: 'I',
      noUrutSiswa: '1050',
      kodeJurusan: '409',
      kompetensiDasar: '017',
      keteranganAkhir: '0',
    },
    {
      no: 2,
      keteranganAwal: 'SMK',
      namaLengkap: 'AKHMAD AGUNG',
      jk: 'L',
      nisn: '0115610766',
      tingkat: 1,
      jurusan: 'TSM',
      rombel: 'I',
      noUrutSiswa: '1051',
      kodeJurusan: '410',
      kompetensiDasar: '017',
      keteranganAkhir: 'SMK',
    },
    {
      no: 3,
      keteranganAwal: 'SMK',
      namaLengkap: 'ALFAN DIKI FAHMI',
      jk: 'L',
      nisn: '0099340060',
      tingkat: 1,
      jurusan: 'TSM',
      rombel: 'I',
      noUrutSiswa: '1053',
      kodeJurusan: '412',
      kompetensiDasar: '017',
      keteranganAkhir: 'SMK',
    },
    {
      no: 4,
      keteranganAwal: 'SMK',
      namaLengkap: 'MOCH. AINUL IKHWAN',
      jk: 'L',
      nisn: '0095328763',
      tingkat: 1,
      jurusan: 'TSM',
      rombel: 'I',
      noUrutSiswa: '1061',
      kodeJurusan: '420',
      kompetensiDasar: '017',
      keteranganAkhir: '0',
    },
    {
      no: 5,
      keteranganAwal: 'SANTRI',
      namaLengkap: 'MUCHAMMAD LUTFI',
      jk: 'L',
      nisn: '0109046945',
      tingkat: 2,
      jurusan: 'TSM',
      rombel: 'II',
      noUrutSiswa: '1065',
      kodeJurusan: '424',
      kompetensiDasar: '017',
      keteranganAkhir: 'SANTRI',
    },
    {
      no: 6,
      keteranganAwal: 'DITERIMA SEKOLAH',
      namaLengkap: 'SITI NUR HALIZA',
      jk: 'P',
      nisn: '0104829134',
      tingkat: 1,
      jurusan: 'DKV',
      rombel: 'I',
      noUrutSiswa: '1066',
      kodeJurusan: '425',
      kompetensiDasar: '111',
      keteranganAkhir: 'DITERIMA SEKOLAH',
    },
    {
      no: 7,
      keteranganAwal: 'SMK',
      namaLengkap: 'DIMAS ARYA PRATAMA',
      jk: 'L',
      nisn: '0097412583',
      tingkat: 2,
      jurusan: 'DKV',
      rombel: 'I',
      noUrutSiswa: '1067',
      kodeJurusan: '426',
      kompetensiDasar: '111',
      keteranganAkhir: 'SMK',
    },
    {
      no: 8,
      keteranganAwal: 'PINDAH SEKOLAH',
      namaLengkap: 'FARHAN MAULANA HAKIM',
      jk: 'L',
      nisn: '0091234987',
      tingkat: 3,
      jurusan: 'DKV',
      rombel: 'II',
      noUrutSiswa: '1068',
      kodeJurusan: '427',
      kompetensiDasar: '111',
      keteranganAkhir: 'PINDAH SEKOLAH',
    },
    {
      no: 9,
      keteranganAwal: 'SANTRI',
      namaLengkap: 'AISYAH PUTRI RAMADHANI',
      jk: 'P',
      nisn: '0109981245',
      tingkat: 2,
      jurusan: 'KPR',
      rombel: 'I',
      noUrutSiswa: '1069',
      kodeJurusan: '428',
      kompetensiDasar: '069',
      keteranganAkhir: 'SANTRI',
    },
    {
      no: 10,
      keteranganAwal: 'SMK',
      namaLengkap: 'DEWI ANGGRAINI',
      jk: 'P',
      nisn: '0088123654',
      tingkat: 3,
      jurusan: 'KPR',
      rombel: 'I',
      noUrutSiswa: '1070',
      kodeJurusan: '429',
      kompetensiDasar: '069',
      keteranganAkhir: 'SMK',
    },
  ];

  // Ensure year exists without overwriting immutable fields on update
  const yearId = `yr_${tahunCode}_${user.uid.slice(0, 8)}`;
  const yearRef = doc(db, 'academic_years', yearId);
  const yearSnap = await getDoc(yearRef);
  if (!yearSnap.exists()) {
    batch.set(yearRef, {
      id: yearId,
      code: tahunCode,
      label: formatYearLabel(tahunCode),
      ownerId: user.uid,
      isActive: true,
      createdAt: serverTimestamp(),
    });
  }

  const createdIds: { id: string; row: Omit<StudentFormInput, 'tahunCode'>; kelas: string; nisin: string }[] = [];

  for (const row of sampleRows) {
    const id = `smp_${tahunCode}_${user.uid.slice(0, 6)}_${row.no}`;
    const kelas = formatKelasCode(row.jurusan, row.tingkat, row.rombel);
    const nisin = formatNisin(row.noUrutSiswa, row.kodeJurusan, row.kompetensiDasar);
    batch.set(doc(db, 'students', id), {
      id,
      tahunCode,
      no: row.no,
      keteranganAwal: row.keteranganAwal,
      namaLengkap: row.namaLengkap,
      jk: row.jk,
      nisn: row.nisn,
      tingkat: row.tingkat,
      jurusan: row.jurusan,
      rombel: row.rombel,
      kelas,
      noUrutSiswa: row.noUrutSiswa,
      kodeJurusan: row.kodeJurusan,
      kompetensiDasar: row.kompetensiDasar,
      nisin,
      keteranganAkhir: row.keteranganAkhir,
      lastActivitySummary:
        row.keteranganAkhir === 'PINDAH SEKOLAH'
          ? 'Surat mutasi keluar diproses'
          : row.keteranganAkhir === 'DITERIMA SEKOLAH'
            ? 'Berkas penerimaan lengkap'
            : row.keteranganAkhir === 'SANTRI'
              ? 'Absensi asrama terverifikasi'
              : row.keteranganAkhir === 'SMK'
                ? 'Hadir praktik bengkel/lab'
                : 'Menunggu penetapan status',
      ownerId: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    createdIds.push({ id, row, kelas, nisin });
  }

  // Add 3 representative activity logs & 2 important notifications
  const pindahEntry = createdIds.find((x) => x.row.keteranganAkhir === 'PINDAH SEKOLAH');
  const diterimaEntry = createdIds.find((x) => x.row.keteranganAkhir === 'DITERIMA SEKOLAH');
  const santriEntry = createdIds.find((x) => x.row.keteranganAkhir === 'SANTRI');

  if (pindahEntry) {
    const actId = `act_smp_pindah_${tahunCode}_${user.uid.slice(0, 6)}`;
    const notifId = `ntf_smp_pindah_${tahunCode}_${user.uid.slice(0, 6)}`;
    batch.set(doc(db, 'activities', actId), {
      id: actId,
      studentId: pindahEntry.id,
      studentName: pindahEntry.row.namaLengkap,
      nisin: pindahEntry.nisin,
      kelas: pindahEntry.kelas,
      tingkat: pindahEntry.row.tingkat,
      jurusan: pindahEntry.row.jurusan,
      tahunCode,
      category: 'Mutasi & Penerimaan',
      priority: 'darurat',
      title: 'Pengajuan pindah sekolah & verifikasi berkas',
      description: 'Siswa mengajukan mutasi keluar menuju sekolah tujuan. Perlu persetujuan kepala sekolah.',
      statusAfter: 'PINDAH SEKOLAH',
      recordedByName: recorder,
      ownerId: user.uid,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'notifications', notifId), {
      id: notifId,
      activityId: actId,
      studentId: pindahEntry.id,
      studentName: pindahEntry.row.namaLengkap,
      kelas: pindahEntry.kelas,
      jurusan: pindahEntry.row.jurusan,
      priority: 'darurat',
      title: `PINDAH SEKOLAH: ${pindahEntry.row.namaLengkap}`,
      message: `Siswa ${pindahEntry.row.namaLengkap} (${pindahEntry.kelas}) sedang dalam proses mutasi keluar.`,
      isRead: false,
      ownerId: user.uid,
      createdAt: serverTimestamp(),
    });
  }

  if (diterimaEntry) {
    const actId = `act_smp_terima_${tahunCode}_${user.uid.slice(0, 6)}`;
    const notifId = `ntf_smp_terima_${tahunCode}_${user.uid.slice(0, 6)}`;
    batch.set(doc(db, 'activities', actId), {
      id: actId,
      studentId: diterimaEntry.id,
      studentName: diterimaEntry.row.namaLengkap,
      nisin: diterimaEntry.nisin,
      kelas: diterimaEntry.kelas,
      tingkat: diterimaEntry.row.tingkat,
      jurusan: diterimaEntry.row.jurusan,
      tahunCode,
      category: 'Mutasi & Penerimaan',
      priority: 'penting',
      title: 'Diterima sebagai siswa baru DKV Kelas 1',
      description: 'Verifikasi NISN dan berkas pendaftaran selesai. NISIN telah diterbitkan.',
      statusAfter: 'DITERIMA SEKOLAH',
      recordedByName: recorder,
      ownerId: user.uid,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'notifications', notifId), {
      id: notifId,
      activityId: actId,
      studentId: diterimaEntry.id,
      studentName: diterimaEntry.row.namaLengkap,
      kelas: diterimaEntry.kelas,
      jurusan: diterimaEntry.row.jurusan,
      priority: 'penting',
      title: `DITERIMA SEKOLAH: ${diterimaEntry.row.namaLengkap}`,
      message: `Siswa baru ${diterimaEntry.row.namaLengkap} (${diterimaEntry.kelas}) resmi diterima dan tercatat di Buku Induk.`,
      isRead: false,
      ownerId: user.uid,
      createdAt: serverTimestamp(),
    });
  }

  if (santriEntry) {
    const actId = `act_smp_santri_${tahunCode}_${user.uid.slice(0, 6)}`;
    batch.set(doc(db, 'activities', actId), {
      id: actId,
      studentId: santriEntry.id,
      studentName: santriEntry.row.namaLengkap,
      nisin: santriEntry.nisin,
      kelas: santriEntry.kelas,
      tingkat: santriEntry.row.tingkat,
      jurusan: santriEntry.row.jurusan,
      tahunCode,
      category: 'Santri & Asrama',
      priority: 'biasa',
      title: 'Presensi kegiatan pondok & asrama pagi',
      description: 'Hadir tepat waktu pada kegiatan pembinaan pagi sebelum jam produktif SMK.',
      statusAfter: 'SANTRI',
      recordedByName: recorder,
      ownerId: user.uid,
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return sampleRows.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'students');
  }
}

export async function bulkImportStudents(
  rows: StudentFormInput[],
  tahunCode: string
): Promise<number> {
  const user = requireUser();
  if (rows.length === 0) return 0;

  // Ensure academic year document exists before batch import
  const yearId = `yr_${tahunCode}_${user.uid.slice(0, 8)}`;
  const yearRef = doc(db, 'academic_years', yearId);
  try {
    const yearSnap = await getDoc(yearRef);
    if (!yearSnap.exists()) {
      await setDoc(yearRef, {
        id: yearId,
        code: tahunCode,
        label: formatYearLabel(tahunCode),
        ownerId: user.uid,
        isActive: true,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `academic_years/${yearId}`);
  }

  // Write students in safe batches of 100 docs
  const chunkSize = 100;
  let importedCount = 0;

  for (let start = 0; start < rows.length; start += chunkSize) {
    const chunk = rows.slice(start, start + chunkSize);
    const batch = writeBatch(db);

    for (const input of chunk) {
      const id = makeSafeId('stu');
      const namaLengkap = input.namaLengkap.trim().slice(0, 120);
      const nisn = sanitizeDigits(input.nisn, 20);
      if (namaLengkap.length < 2 || nisn.length < 5) continue;

      const noUrutSiswa = sanitizeDigits(input.noUrutSiswa, 12) || '1';
      const kodeJurusan = sanitizeDigits(input.kodeJurusan, 12) || '1';
      const kompetensiDasar = sanitizeDigits(input.kompetensiDasar, 12) || '017';
      const kelas = formatKelasCode(input.jurusan, input.tingkat, input.rombel);
      const nisin = formatNisin(noUrutSiswa, kodeJurusan, kompetensiDasar).slice(0, 40);
      const catatan = input.catatan?.trim().slice(0, 300) || '';

      const payload: Record<string, unknown> = {
        id,
        tahunCode,
        no: Math.max(1, Math.min(99999, Math.round(input.no))),
        keteranganAwal: input.keteranganAwal,
        namaLengkap,
        jk: input.jk,
        nisn,
        tingkat: input.tingkat,
        jurusan: input.jurusan,
        rombel: input.rombel,
        kelas,
        noUrutSiswa,
        kodeJurusan,
        kompetensiDasar,
        nisin,
        keteranganAkhir: input.keteranganAkhir,
        lastActivitySummary: 'Diimpor dari file Excel/CSV',
        ownerId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (catatan) payload.catatan = catatan;
      batch.set(doc(db, 'students', id), payload);
      importedCount += 1;
    }

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'students');
    }
  }

  return importedCount;
}

export interface SkFormInput {
  id?: string;
  templateKey: string;
  bidang: SkBidang;
  nomorSk: string;
  judul: string;
  tentang: string;
  periode: SkPeriode;
  status: SkStatus;
  namaSekolah: string;
  namaYayasan: string;
  alamatSekolah: string;
  tempatDitetapkan: string;
  tanggalDitetapkan: string;
  jabatanPenandatangan: string;
  namaPenandatangan: string;
  nipPenandatangan: string;
  menimbang: string;
  mengingat: string;
  memperhatikan: string;
  menetapkan: string;
  tembusan: string;
  lampiranTitle: string;
  lampiranRows: SkLampiranRow[];
  lampiran2Title?: string;
  lampiran2Rows?: SkLampiranRow[];
}

export async function saveSkDocument(input: SkFormInput): Promise<string> {
  const user = requireUser();
  const isUpdate = Boolean(input.id);
  const id = input.id && /^[a-zA-Z0-9_-]+$/.test(input.id) ? input.id : makeSafeId('sk');

  const safeTemplateKey = input.templateKey.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 80) || 'sk_custom';
  const nomorSk = input.nomorSk.trim().slice(0, 120);
  const judul = input.judul.trim().slice(0, 200);
  const tentang = input.tentang.trim().slice(0, 300);
  const periode = input.periode.trim().slice(0, 80);
  const namaSekolah = input.namaSekolah.trim().slice(0, 160);
  const menimbang = input.menimbang.trim().slice(0, 4000);
  const mengingat = input.mengingat.trim().slice(0, 5000);
  const menetapkan = input.menetapkan.trim().slice(0, 5000);

  if (nomorSk.length < 2) throw new Error('Nomor SK minimal 2 karakter.');
  if (judul.length < 4) throw new Error('Judul SK minimal 4 karakter.');
  if (tentang.length < 4) throw new Error('Perihal/Tentang SK minimal 4 karakter.');
  if (periode.length < 4) throw new Error('Periode / Semester minimal 4 karakter (contoh: 2007/2008).');
  if (namaSekolah.length < 2) throw new Error('Nama sekolah minimal 2 karakter.');
  if (menimbang.length < 5) throw new Error('Bagian Menimbang minimal 5 karakter.');
  if (mengingat.length < 5) throw new Error('Bagian Mengingat (dasar hukum) minimal 5 karakter.');
  if (menetapkan.length < 5) throw new Error('Bagian Menetapkan/Diktum minimal 5 karakter.');

  const cleanRows = (rows: SkLampiranRow[] | undefined) =>
    (rows ?? [])
      .map((r) => ({
        nama: r.nama.trim().slice(0, 120),
        nipNiy: r.nipNiy.trim().slice(0, 60),
        jabatan: r.jabatan.trim().slice(0, 120),
        keterangan: r.keterangan.trim().slice(0, 180),
      }))
      .filter((r) => r.nama || r.jabatan || r.keterangan);

  const lampiranJson = JSON.stringify(cleanRows(input.lampiranRows));
  if (lampiranJson.length > 15000) {
    throw new Error('Data Lampiran I terlalu besar. Kurangi jumlah baris lampiran.');
  }

  const lampiran2Json = JSON.stringify(cleanRows(input.lampiran2Rows));
  if (lampiran2Json.length > 15000) {
    throw new Error('Data Lampiran II terlalu besar. Kurangi jumlah baris lampiran.');
  }

  const baseFields: Record<string, unknown> = {
    templateKey: safeTemplateKey,
    bidang: input.bidang,
    nomorSk,
    judul,
    tentang,
    periode,
    status: input.status,
    namaSekolah,
    namaYayasan: input.namaYayasan.trim().slice(0, 160),
    alamatSekolah: input.alamatSekolah.trim().slice(0, 250),
    tempatDitetapkan: input.tempatDitetapkan.trim().slice(0, 80) || 'Indonesia',
    tanggalDitetapkan: input.tanggalDitetapkan.trim().slice(0, 40) || '2026',
    jabatanPenandatangan: input.jabatanPenandatangan.trim().slice(0, 100) || 'Kepala Sekolah',
    namaPenandatangan: input.namaPenandatangan.trim().slice(0, 120),
    nipPenandatangan: input.nipPenandatangan.trim().slice(0, 60),
    menimbang,
    mengingat,
    memperhatikan: input.memperhatikan.trim().slice(0, 3000),
    menetapkan,
    tembusan: input.tembusan.trim().slice(0, 1000),
    lampiranTitle: input.lampiranTitle.trim().slice(0, 200),
    lampiranJson,
    lampiran2Title: (input.lampiran2Title ?? '').trim().slice(0, 200),
    lampiran2Json,
    updatedAt: serverTimestamp(),
  };

  if (isUpdate) {
    try {
      await updateDoc(doc(db, 'sk_documents', id), baseFields);
      return id;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `sk_documents/${id}`);
    }
  }

  try {
    await setDoc(doc(db, 'sk_documents', id), {
      id,
      ...baseFields,
      ownerId: user.uid,
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `sk_documents/${id}`);
  }
}

export async function deleteSkDocument(skId: string): Promise<void> {
  requireUser();
  try {
    await deleteDoc(doc(db, 'sk_documents', skId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `sk_documents/${skId}`);
  }
}

export async function checkUserIsAdminInDb(uid: string): Promise<boolean> {
  if (!uid || !/^[a-zA-Z0-9_-]+$/.test(uid)) return false;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

function makeSkSettingId(assetType: 'kop' | 'ttd' | 'stempel' | 'periodes' | 'pendaftar', uid: string): string {
  const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 100);
  return `${assetType}_${safeUid}`;
}

export async function saveSkAssetSetting(
  assetType: 'kop' | 'ttd' | 'stempel',
  dataUrl: string,
  enabled = true
): Promise<void> {
  const user = requireUser();
  if (dataUrl.length > 350_000) {
    throw new Error('Ukuran gambar melebihi batas sinkronisasi database (350 KB).');
  }
  const id = makeSkSettingId(assetType, user.uid);
  const ref = doc(db, 'sk_settings', id);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        enabled,
        dataUrl,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id,
        ownerId: user.uid,
        assetType,
        enabled,
        dataUrl,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `sk_settings/${id}`);
  }
}

export async function toggleSkAssetEnabled(
  assetType: 'kop' | 'ttd' | 'stempel',
  enabled: boolean,
  fallbackDataUrl?: string | null
): Promise<void> {
  const user = requireUser();
  const id = makeSkSettingId(assetType, user.uid);
  const ref = doc(db, 'sk_settings', id);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        enabled,
        updatedAt: serverTimestamp(),
      });
    } else if (fallbackDataUrl && fallbackDataUrl.length <= 350_000) {
      await setDoc(ref, {
        id,
        ownerId: user.uid,
        assetType,
        enabled,
        dataUrl: fallbackDataUrl,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `sk_settings/${id}`);
  }
}

export async function deleteSkAssetSetting(
  assetType: 'kop' | 'ttd' | 'stempel'
): Promise<void> {
  const user = requireUser();
  const id = makeSkSettingId(assetType, user.uid);
  const ref = doc(db, 'sk_settings', id);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `sk_settings/${id}`);
  }
}

export async function saveSkCustomPeriodes(periodes: string[]): Promise<void> {
  const user = requireUser();
  const id = makeSkSettingId('periodes', user.uid);
  const ref = doc(db, 'sk_settings', id);
  const clean = Array.from(
    new Set(
      periodes
        .map((p) => p.trim().slice(0, 80))
        .filter((p) => p.length >= 4)
    )
  ).slice(0, 30);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        enabled: true,
        periodes: clean,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id,
        ownerId: user.uid,
        assetType: 'periodes',
        enabled: true,
        periodes: clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `sk_settings/${id}`);
  }
}

export async function saveSkPendaftarMap(pendaftarMap: Record<string, number>): Promise<void> {
  const user = requireUser();
  const id = makeSkSettingId('pendaftar', user.uid);
  const ref = doc(db, 'sk_settings', id);
  const sanitized: Record<string, number> = {};
  for (const [key, val] of Object.entries(pendaftarMap)) {
    if (/^\d{4}(_(DKV|KPR|TSM))?$/.test(key) && Number.isFinite(val) && val >= 0) {
      sanitized[key] = Math.min(99999, Math.round(val));
    }
  }
  const pendaftarJson = JSON.stringify(sanitized);
  if (pendaftarJson.length > 2000) {
    throw new Error('Data jumlah pendaftar melebihi batas penyimpanan.');
  }
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        enabled: true,
        pendaftarJson,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id,
        ownerId: user.uid,
        assetType: 'pendaftar',
        enabled: true,
        pendaftarJson,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `sk_settings/${id}`);
  }
}

export async function saveMasterData(input: MasterDataInput): Promise<void> {
  const user = requireUser();
  const safeUid = user.uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 100);
  const id = `master_${safeUid}`;
  const ref = doc(db, 'master_data', id);
  const clean = normalizeMasterData(input);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        ...clean,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id,
        ownerId: user.uid,
        ...clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `master_data/${id}`);
  }
}

export function makePerkembanganOverrideDocId(
  uid: string,
  cellKey: string
): string {
  const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  const safeKey = cellKey.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
  return `ovr_${safeUid}_${safeKey}`;
}

/**
 * Persist changed manual cell overrides for Kelas 1 / 2 / 3 in one atomic batch.
 * Cells present in `upserts` are created/updated; keys in `deletes` are removed so
 * the table reverts cleanly to live Buku Induk counts.
 */
export async function savePerkembanganOverridesBatch(params: {
  existingKeys: Set<string>;
  upserts: Array<{
    key: string;
    tingkat: 1 | 2 | 3;
    jurusan: Jurusan;
    rombel: 'I' | 'II' | 'III';
    tahunCode: string;
    rombelCount: number;
    lCount: number;
    pCount: number;
  }>;
  deletes: string[];
}): Promise<void> {
  const user = requireUser();
  const { existingKeys, upserts, deletes } = params;
  if (upserts.length === 0 && deletes.length === 0) return;

  const batch = writeBatch(db);
  for (const item of upserts) {
    if (!/^\d{4}$/.test(item.tahunCode)) continue;
    const id = makePerkembanganOverrideDocId(user.uid, item.key);
    const ref = doc(db, 'perkembangan_overrides', id);
    const rombelCount = Math.max(0, Math.min(50, Math.round(item.rombelCount)));
    const lCount = Math.max(0, Math.min(5000, Math.round(item.lCount)));
    const pCount = Math.max(0, Math.min(5000, Math.round(item.pCount)));

    if (existingKeys.has(item.key)) {
      batch.update(ref, {
        rombelCount,
        lCount,
        pCount,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(ref, {
        id,
        ownerId: user.uid,
        tingkat: item.tingkat,
        jurusan: item.jurusan,
        rombel: item.rombel,
        tahunCode: item.tahunCode,
        rombelCount,
        lCount,
        pCount,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  }

  for (const delKey of deletes) {
    if (!existingKeys.has(delKey)) continue;
    const id = makePerkembanganOverrideDocId(user.uid, delKey);
    batch.delete(doc(db, 'perkembangan_overrides', id));
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'perkembangan_overrides');
  }
}

function sanitizePegawaiInput(input: MasterPegawaiInput): MasterPegawaiInput {
  const nama = input.nama.trim().slice(0, 120);
  if (nama.length < 2) {
    throw new Error('Nama pegawai minimal 2 karakter.');
  }
  return {
    nama,
    nipNiy: input.nipNiy.trim().slice(0, 60),
    jabatan: input.jabatan.trim().slice(0, 120),
    keterangan: input.keterangan.trim().slice(0, 250),
  };
}

export async function createPegawai(input: MasterPegawaiInput): Promise<MasterPegawai> {
  const user = requireUser();
  const clean = sanitizePegawaiInput(input);
  const id = makeSafeId('pgw');
  const payload = {
    id,
    ownerId: user.uid,
    ...clean,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'pegawai', id), payload);
    return {
      id,
      ownerId: user.uid,
      ...clean,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `pegawai/${id}`);
  }
}

export async function updatePegawai(
  pegawaiId: string,
  input: MasterPegawaiInput
): Promise<void> {
  requireUser();
  const clean = sanitizePegawaiInput(input);
  try {
    await updateDoc(doc(db, 'pegawai', pegawaiId), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `pegawai/${pegawaiId}`);
  }
}

export async function deletePegawai(pegawaiId: string): Promise<void> {
  requireUser();
  try {
    await deleteDoc(doc(db, 'pegawai', pegawaiId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `pegawai/${pegawaiId}`);
  }
}

export async function bulkImportPegawai(
  rows: MasterPegawaiInput[]
): Promise<number> {
  const user = requireUser();
  const cleanRows = rows
    .map((r) => ({
      nama: r.nama.trim().slice(0, 120),
      nipNiy: r.nipNiy.trim().slice(0, 60),
      jabatan: r.jabatan.trim().slice(0, 120),
      keterangan: r.keterangan.trim().slice(0, 250),
    }))
    .filter((r) => r.nama.length >= 2);

  if (cleanRows.length === 0) return 0;

  let written = 0;
  const CHUNK = 400;
  for (let i = 0; i < cleanRows.length; i += CHUNK) {
    const slice = cleanRows.slice(i, i + CHUNK);
    const batch = writeBatch(db);
    for (const row of slice) {
      const id = makeSafeId('pgw');
      batch.set(doc(db, 'pegawai', id), {
        id,
        ownerId: user.uid,
        ...row,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
      written += slice.length;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'pegawai');
    }
  }
  return written;
}

