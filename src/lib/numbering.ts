import type { Jurusan, Rombel, Student, Tingkat } from '../types/induk';
import { formatNisin, getJurusanMeta, JURUSAN_OPTIONS } from './constants';

export interface SequenceStat {
  count: number;
  lastNo: number | null;
  nextNo: number;
  lastNoUrut: string | null;
  nextNoUrut: string;
  lastKodeJurusan: string | null;
  nextKodeJurusan: string;
  lastKompetensiDasar: string;
  lastNisin: string | null;
  lastStudentName: string | null;
  nextNisinPreview: string;
}

export interface JurusanSequenceStat extends SequenceStat {
  jurusan: Jurusan;
  jurusanName: string;
}

export interface KelasSequenceStat extends SequenceStat {
  kelas: string;
  jurusan: Jurusan;
  tingkat: Tingkat;
  rombel: Rombel;
}

export interface NumberingSummary {
  globalNextNo: number;
  globalLastNoUrut: string | null;
  globalNextNoUrut: string;
  globalLastKodeJurusan: string | null;
  globalNextKodeJurusan: string;
  byJurusan: JurusanSequenceStat[];
  byKelas: KelasSequenceStat[];
  byJurusanMap: Map<Jurusan, JurusanSequenceStat>;
  byKelasMap: Map<string, KelasSequenceStat>;
}

function parsePositiveInt(raw: string | undefined): number {
  if (!raw) return 0;
  const n = parseInt(raw.replace(/[^0-9]/g, ''), 10);
  return Number.isNaN(n) || n < 0 ? 0 : n;
}

function buildStatFromGroup(
  group: Student[],
  fallbackKD: string,
  fallbackNextNo: number,
  fallbackNextUrut: number,
  fallbackNextKode: number
): SequenceStat {
  if (group.length === 0) {
    const nextUrutStr = String(fallbackNextUrut);
    const nextKodeStr = String(fallbackNextKode);
    return {
      count: 0,
      lastNo: null,
      nextNo: fallbackNextNo,
      lastNoUrut: null,
      nextNoUrut: nextUrutStr,
      lastKodeJurusan: null,
      nextKodeJurusan: nextKodeStr,
      lastKompetensiDasar: fallbackKD,
      lastNisin: null,
      lastStudentName: null,
      nextNisinPreview: formatNisin(nextUrutStr, nextKodeStr, fallbackKD),
    };
  }

  let maxNo = 0;
  let maxUrutStudent = group[0];
  let maxUrutVal = parsePositiveInt(group[0].noUrutSiswa);
  let maxKodeVal = 0;

  for (const s of group) {
    if (s.no > maxNo) maxNo = s.no;
    const u = parsePositiveInt(s.noUrutSiswa);
    const k = parsePositiveInt(s.kodeJurusan);
    if (u > maxUrutVal || (u === maxUrutVal && k > parsePositiveInt(maxUrutStudent.kodeJurusan))) {
      maxUrutVal = u;
      maxUrutStudent = s;
    }
    if (k > maxKodeVal) maxKodeVal = k;
  }

  const nextUrutVal = Math.max(maxUrutVal + 1, fallbackNextUrut);
  const nextKodeVal = Math.max(maxKodeVal + 1, fallbackNextKode);
  const usedKD = maxUrutStudent.kompetensiDasar || fallbackKD;

  return {
    count: group.length,
    lastNo: maxNo > 0 ? maxNo : null,
    nextNo: Math.max(maxNo + 1, fallbackNextNo),
    lastNoUrut: maxUrutVal > 0 ? String(maxUrutVal) : maxUrutStudent.noUrutSiswa,
    nextNoUrut: String(nextUrutVal),
    lastKodeJurusan: maxKodeVal > 0 ? String(maxKodeVal) : maxUrutStudent.kodeJurusan,
    nextKodeJurusan: String(nextKodeVal),
    lastKompetensiDasar: usedKD,
    lastNisin: maxUrutStudent.nisin || formatNisin(maxUrutStudent.noUrutSiswa, maxUrutStudent.kodeJurusan, usedKD),
    lastStudentName: maxUrutStudent.namaLengkap,
    nextNisinPreview: formatNisin(String(nextUrutVal), String(nextKodeVal), usedKD),
  };
}

const JURUSAN_ORDER: Record<Jurusan, number> = { TSM: 1, DKV: 2, KPR: 3 };
const ROMBEL_ORDER: Record<Rombel, number> = { I: 1, II: 2, III: 3 };

/**
 * Compute last & next sequence numbers globally, per Jurusan (TSM, DKV, KPR),
 * and per Kelas (e.g. TSM_X_I, TSM_X_II, DKV_XI_I) for a single academic year.
 */
export function computeNumberingSummary(yearStudents: Student[]): NumberingSummary {
  const globalMaxNo =
    yearStudents.length > 0 ? Math.max(...yearStudents.map((s) => s.no || 0)) : 0;
  const globalMaxUrut =
    yearStudents.length > 0
      ? Math.max(...yearStudents.map((s) => parsePositiveInt(s.noUrutSiswa)))
      : 0;
  const globalMaxKode =
    yearStudents.length > 0
      ? Math.max(...yearStudents.map((s) => parsePositiveInt(s.kodeJurusan)))
      : 0;

  const globalNextNo = globalMaxNo > 0 ? globalMaxNo + 1 : 1;
  const globalNextUrutNum = globalMaxUrut > 0 ? globalMaxUrut + 1 : 1050;
  const globalNextKodeNum = globalMaxKode > 0 ? globalMaxKode + 1 : 409;

  const byJurusanMap = new Map<Jurusan, JurusanSequenceStat>();
  const byJurusan: JurusanSequenceStat[] = JURUSAN_OPTIONS.map((jOpt) => {
    const group = yearStudents.filter((s) => s.jurusan === jOpt.code);
    const localStat = buildStatFromGroup(
      group,
      jOpt.defaultKompetensi,
      globalNextNo,
      group.length > 0 ? Math.max(...group.map((s) => parsePositiveInt(s.noUrutSiswa))) + 1 : globalNextUrutNum,
      group.length > 0 ? Math.max(...group.map((s) => parsePositiveInt(s.kodeJurusan))) + 1 : globalNextKodeNum
    );
    const full: JurusanSequenceStat = {
      ...localStat,
      jurusan: jOpt.code,
      jurusanName: jOpt.name,
    };
    byJurusanMap.set(jOpt.code, full);
    return full;
  });

  const kelasGroups = new Map<string, Student[]>();
  for (const s of yearStudents) {
    const list = kelasGroups.get(s.kelas) ?? [];
    list.push(s);
    kelasGroups.set(s.kelas, list);
  }

  const byKelasMap = new Map<string, KelasSequenceStat>();
  const byKelas: KelasSequenceStat[] = Array.from(kelasGroups.entries())
    .map(([kelas, group]) => {
      const sample = group[0];
      const kd = getJurusanMeta(sample.jurusan).defaultKompetensi;
      const localMaxUrut = Math.max(...group.map((s) => parsePositiveInt(s.noUrutSiswa)));
      const localMaxKode = Math.max(...group.map((s) => parsePositiveInt(s.kodeJurusan)));
      const stat = buildStatFromGroup(
        group,
        kd,
        globalNextNo,
        localMaxUrut > 0 ? localMaxUrut + 1 : globalNextUrutNum,
        localMaxKode > 0 ? localMaxKode + 1 : globalNextKodeNum
      );
      const entry: KelasSequenceStat = {
        ...stat,
        kelas,
        jurusan: sample.jurusan,
        tingkat: sample.tingkat,
        rombel: sample.rombel,
      };
      byKelasMap.set(kelas, entry);
      return entry;
    })
    .sort((a, b) => {
      const jd = (JURUSAN_ORDER[a.jurusan] ?? 9) - (JURUSAN_ORDER[b.jurusan] ?? 9);
      if (jd !== 0) return jd;
      if (a.tingkat !== b.tingkat) return a.tingkat - b.tingkat;
      return (ROMBEL_ORDER[a.rombel] ?? 9) - (ROMBEL_ORDER[b.rombel] ?? 9);
    });

  return {
    globalNextNo,
    globalLastNoUrut: globalMaxUrut > 0 ? String(globalMaxUrut) : null,
    globalNextNoUrut: String(globalNextUrutNum),
    globalLastKodeJurusan: globalMaxKode > 0 ? String(globalMaxKode) : null,
    globalNextKodeJurusan: String(globalNextKodeNum),
    byJurusan,
    byKelas,
    byJurusanMap,
    byKelasMap,
  };
}
