import type { Student } from '../types/induk';

export function normalizeName(name: string): string {
  return name.trim().toUpperCase().replace(/\s+/g, ' ');
}

export function normalizeNisin(nisin: string): string {
  return nisin.trim().toUpperCase().replace(/\s+/g, '');
}

export interface DuplicateInfo {
  nameCount: number;
  nisnCount: number;
  nisinCount: number;
  isDuplicateName: boolean;
  isDuplicateNisn: boolean;
  isDuplicateNisin: boolean;
  isAnyDuplicate: boolean;
  conflictReasons: string[];
  /** Union of other students sharing the same Name, NISN, or Nomor Induk (NISIN) */
  otherMatches: Student[];
  otherNameMatches: Student[];
  otherNisnMatches: Student[];
  otherNisinMatches: Student[];
}

export interface DuplicateSummary {
  /** Map keyed by student.id */
  byId: Map<string, DuplicateInfo>;
  /** Number of unique normalized names that appear >= 2 times */
  duplicateNameGroups: number;
  /** Number of unique NISNs that appear >= 2 times */
  duplicateNisnGroups: number;
  /** Number of unique Nomor Induk (NISIN) that appear >= 2 times */
  duplicateNisinGroups: number;
  /** Total student rows involved in duplicate names */
  duplicateStudentCount: number;
  /** Total unique student rows involved in ANY duplicate (Name, NISN, or NISIN) */
  totalDuplicateRows: number;
  /** Map of normalized name -> students list (only length >= 2) */
  groupsByName: Map<string, Student[]>;
  /** Map of normalized Nomor Induk (NISIN) -> students list (only length >= 2) */
  groupsByNisin: Map<string, Student[]>;
  /** Map of NISN -> students list (only length >= 2) */
  groupsByNisn: Map<string, Student[]>;
}

/**
 * Compute duplicate names, NISNs, and Nomor Induk (NISIN) across students in a single academic year.
 */
export function detectDuplicates(students: Student[]): DuplicateSummary {
  const byName = new Map<string, Student[]>();
  const byNisn = new Map<string, Student[]>();
  const byNisin = new Map<string, Student[]>();

  for (const s of students) {
    const nameKey = normalizeName(s.namaLengkap);
    if (nameKey.length > 0) {
      const list = byName.get(nameKey) ?? [];
      list.push(s);
      byName.set(nameKey, list);
    }

    const nisnKey = s.nisn.trim();
    if (nisnKey.length > 0) {
      const nList = byNisn.get(nisnKey) ?? [];
      nList.push(s);
      byNisn.set(nisnKey, nList);
    }

    const nisinKey = normalizeNisin(s.nisin);
    if (nisinKey.length >= 3) {
      const niList = byNisin.get(nisinKey) ?? [];
      niList.push(s);
      byNisin.set(nisinKey, niList);
    }
  }

  const byId = new Map<string, DuplicateInfo>();
  const groupsByName = new Map<string, Student[]>();
  const groupsByNisn = new Map<string, Student[]>();
  const groupsByNisin = new Map<string, Student[]>();
  let duplicateStudentCount = 0;
  let duplicateNisnGroups = 0;
  let duplicateNisinGroups = 0;
  let totalDuplicateRows = 0;

  for (const [key, list] of byName.entries()) {
    if (list.length >= 2) {
      groupsByName.set(key, list);
      duplicateStudentCount += list.length;
    }
  }
  for (const [key, list] of byNisn.entries()) {
    if (list.length >= 2) {
      groupsByNisn.set(key, list);
      duplicateNisnGroups += 1;
    }
  }
  for (const [key, list] of byNisin.entries()) {
    if (list.length >= 2) {
      groupsByNisin.set(key, list);
      duplicateNisinGroups += 1;
    }
  }

  for (const s of students) {
    const nameKey = normalizeName(s.namaLengkap);
    const nisnKey = s.nisn.trim();
    const nisinKey = normalizeNisin(s.nisin);

    const nameList = byName.get(nameKey) ?? [s];
    const nisnList = nisnKey ? (byNisn.get(nisnKey) ?? [s]) : [s];
    const nisinList = nisinKey.length >= 3 ? (byNisin.get(nisinKey) ?? [s]) : [s];

    const isDuplicateName = nameList.length >= 2;
    const isDuplicateNisn = nisnList.length >= 2;
    const isDuplicateNisin = nisinList.length >= 2;
    const isAnyDuplicate = isDuplicateName || isDuplicateNisn || isDuplicateNisin;

    if (isAnyDuplicate) totalDuplicateRows += 1;

    const otherNameMatches = nameList.filter((m) => m.id !== s.id);
    const otherNisnMatches = nisnList.filter((m) => m.id !== s.id);
    const otherNisinMatches = nisinList.filter((m) => m.id !== s.id);

    const seenIds = new Set<string>();
    const otherMatches: Student[] = [];
    for (const m of [...otherNameMatches, ...otherNisnMatches, ...otherNisinMatches]) {
      if (!seenIds.has(m.id)) {
        seenIds.add(m.id);
        otherMatches.push(m);
      }
    }

    const conflictReasons: string[] = [];
    if (isDuplicateName) conflictReasons.push(`Nama sama ×${nameList.length}`);
    if (isDuplicateNisn) conflictReasons.push(`NISN sama ×${nisnList.length}`);
    if (isDuplicateNisin) conflictReasons.push(`Nomor Induk (NISIN) sama ×${nisinList.length}`);

    byId.set(s.id, {
      nameCount: nameList.length,
      nisnCount: nisnList.length,
      nisinCount: nisinList.length,
      isDuplicateName,
      isDuplicateNisn,
      isDuplicateNisin,
      isAnyDuplicate,
      conflictReasons,
      otherMatches,
      otherNameMatches,
      otherNisnMatches,
      otherNisinMatches,
    });
  }

  return {
    byId,
    duplicateNameGroups: groupsByName.size,
    duplicateNisnGroups,
    duplicateNisinGroups,
    duplicateStudentCount,
    totalDuplicateRows,
    groupsByName,
    groupsByNisin,
    groupsByNisn,
  };
}

/**
 * Find existing students in the same year with matching normalized name, NISN,
 * Nomor Induk (NISIN), or No. Urut Siswa.
 */
export function findMatchingDuplicates(
  students: Student[],
  namaLengkap: string,
  nisn: string,
  nisin = '',
  noUrutSiswa = '',
  excludeId?: string
): {
  nameMatches: Student[];
  nisnMatches: Student[];
  nisinMatches: Student[];
  noUrutMatches: Student[];
} {
  const norm = normalizeName(namaLengkap);
  const cleanNisn = nisn.replace(/[^0-9]/g, '');
  const normNisin = normalizeNisin(nisin);
  const cleanUrut = noUrutSiswa.replace(/[^0-9]/g, '');

  const nameMatches =
    norm.length >= 2
      ? students.filter((s) => s.id !== excludeId && normalizeName(s.namaLengkap) === norm)
      : [];

  const nisnMatches =
    cleanNisn.length >= 5
      ? students.filter((s) => s.id !== excludeId && s.nisn.trim() === cleanNisn)
      : [];

  const nisinMatches =
    normNisin.length >= 3
      ? students.filter((s) => s.id !== excludeId && normalizeNisin(s.nisin) === normNisin)
      : [];

  const noUrutMatches =
    cleanUrut.length >= 1
      ? students.filter(
          (s) => s.id !== excludeId && s.noUrutSiswa.replace(/[^0-9]/g, '') === cleanUrut
        )
      : [];

  return { nameMatches, nisnMatches, nisinMatches, noUrutMatches };
}
