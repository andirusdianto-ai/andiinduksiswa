import { useEffect, useMemo, useRef, useState } from 'react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Archive,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Check,
  Database,
  Download,
  FileDown,
  FileSpreadsheet,
  Info,
  Lightbulb,
  Minus,
  Pencil,
  RotateCcw,
  Save,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import type {
  AcademicYear,
  AnnualRecap,
  Jurusan,
  MasterDataInput,
  PerkembanganCellOverride,
  PerkembanganOverride,
  Rombel,
  SkSetting,
  Student,
  Tingkat,
} from '../types/induk';
import { formatYearLabel, getJurusanMeta, JURUSAN_OPTIONS, SCHOOL_NAME } from '../lib/constants';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { savePerkembanganOverridesBatch, saveSkPendaftarMap } from '../lib/firestoreService';
import { cachePendaftarMap, loadCachedPendaftarMap } from '../lib/skAssets';
import {
  downloadTemplatePendaftar3Tahun,
  exportDashboard3TahunExcel,
  parsePendaftarImportFile,
  type RekapPerTahunExportRow,
  type TingkatExportRow,
} from '../lib/dashboard3TahunIo';
import {
  exportDashboard3TahunPDF,
  exportPerkembangan3TahunPDF,
  exportRekapPerTahunPDF,
  type PdfMasterInfo,
  type PerJurusanSummaryPdfRow,
} from '../lib/pdfExport';
import {
  buildPerkembanganData,
  cachePerkembanganOverrides,
  loadCachedPerkembanganOverrides,
  makePerkembanganOverrideKey,
  PERKEMBANGAN_JURUSAN_ORDER,
  type Kelas1Mode,
  type PerkembanganTingkatData,
} from '../lib/perkembanganSiswa';
import type { ThreeYearSummaryRow } from '../lib/pdfExport';

interface Dashboard3TahunViewProps {
  activeYearCode: string;
  academicYears: AcademicYear[];
  students: Student[];
  recaps: AnnualRecap[];
  masterData?: MasterDataInput;
  onOpenMasterData?: () => void;
  onOpenYearInduk: (tahunCode: string) => void;
  onSaveSnapshot?: (tahunCode: string) => Promise<void>;
  ownerUid?: string | null;
}

type YearDataSource = 'live' | 'snapshot' | 'empty';

interface YearMetric extends ThreeYearSummaryRow {
  source: YearDataSource;
  hasSheet: boolean;
  snapshotNote?: string;
}

function formatDelta(current: number, prev: number | null): {
  diff: number;
  pct: number | null;
  label: string;
} {
  if (prev === null) return { diff: 0, pct: null, label: 'Tahun awal pembanding' };
  const diff = current - prev;
  const pct = prev > 0 ? Math.round((diff / prev) * 100) : null;
  const sign = diff > 0 ? '+' : '';
  const pctText = pct !== null ? ` (${sign}${pct}%)` : '';
  return {
    diff,
    pct,
    label: `${sign}${diff} siswa${pctText}`,
  };
}

function timestampMs(val: unknown): number {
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

export function Dashboard3TahunView({
  activeYearCode,
  academicYears,
  students,
  recaps,
  masterData,
  onOpenMasterData,
  onOpenYearInduk,
  onSaveSnapshot,
  ownerUid,
}: Dashboard3TahunViewProps) {
  const maxSiswaPerRombel = masterData?.maxSiswaPerRombel ?? 36;
  const schoolDisplayName = masterData?.namaSekolah?.trim() || SCHOOL_NAME;
  const pdfMasterInfo: PdfMasterInfo = useMemo(
    () => ({
      namaSekolah: masterData?.namaSekolah,
      npsn: masterData?.npsn,
      kotaSekolah: masterData?.kotaSekolah,
      namaKepalaSekolah: masterData?.namaKepalaSekolah,
      nipKepalaSekolah: masterData?.nipKepalaSekolah,
    }),
    [masterData]
  );
  const [jurusanFilter, setJurusanFilter] = useState<Jurusan | 'ALL'>('ALL');
  const [anchorOverride, setAnchorOverride] = useState<string>('AUTO');
  const [kelas1Mode, setKelas1Mode] = useState<Kelas1Mode>('all_k1');
  const [pendaftarMap, setPendaftarMap] = useState<Record<string, number>>(() =>
    loadCachedPendaftarMap()
  );
  const [isEditingPendaftar, setIsEditingPendaftar] = useState(false);
  const [pendaftarDrafts, setPendaftarDrafts] = useState<Record<string, string>>({});
  const [pendaftarSaving, setPendaftarSaving] = useState(false);
  const [pendaftarNotice, setPendaftarNotice] = useState<{
    tone: 'ok' | 'warn' | 'err';
    text: string;
  } | null>(null);
  const [undoMap, setUndoMap] = useState<Record<string, number> | null>(null);
  const [importing, setImporting] = useState(false);
  const [savingSnapshotYear, setSavingSnapshotYear] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Manual Edit / Ubah / Simpan state for Kelas 1, Kelas 2, Kelas 3 tables
  const [overridesMap, setOverridesMap] = useState<Record<string, PerkembanganCellOverride>>(() =>
    loadCachedPerkembanganOverrides()
  );
  const remoteOverrideKeysRef = useRef<Set<string>>(new Set());
  const [editingTingkat, setEditingTingkat] = useState<Tingkat | null>(null);
  const [tingkatDrafts, setTingkatDrafts] = useState<
    Record<string, { rombelCount: string; lCount: string; pCount: string; cleared?: boolean }>
  >({});
  const [tingkatSaving, setTingkatSaving] = useState(false);
  const [tingkatNotice, setTingkatNotice] = useState<{
    tingkat: Tingkat;
    tone: 'ok' | 'warn' | 'err';
    text: string;
  } | null>(null);
  const [tingkatUndo, setTingkatUndo] = useState<{
    tingkat: Tingkat;
    prevMap: Record<string, PerkembanganCellOverride>;
  } | null>(null);

  // Subscribe to synced applicant counts (sk_settings assetType === 'pendaftar')
  useEffect(() => {
    if (!ownerUid) return;
    const q = query(
      collection(db, 'sk_settings'),
      where('ownerId', '==', ownerUid),
      limit(10)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        for (const change of snap.docChanges()) {
          const data = change.doc.data() as SkSetting;
          if (data.assetType !== 'pendaftar') continue;
          if (change.type === 'removed') {
            setPendaftarMap({});
            cachePendaftarMap({});
            continue;
          }
          if (typeof data.pendaftarJson === 'string') {
            try {
              const parsed = JSON.parse(data.pendaftarJson) as unknown;
              if (parsed && typeof parsed === 'object') {
                const clean: Record<string, number> = {};
                for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
                  if (
                    /^\d{4}(_(DKV|KPR|TSM))?$/.test(k) &&
                    typeof v === 'number' &&
                    Number.isFinite(v) &&
                    v >= 0
                  ) {
                    clean[k] = Math.round(v);
                  }
                }
                setPendaftarMap(clean);
                cachePendaftarMap(clean);
              }
            } catch {
              // Ignore malformed JSON
            }
          }
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'sk_settings');
      }
    );
    return unsub;
  }, [ownerUid]);

  // Subscribe to synced Kelas 1/2/3 manual cell overrides
  useEffect(() => {
    if (!ownerUid) return;
    const q = query(
      collection(db, 'perkembangan_overrides'),
      where('ownerId', '==', ownerUid),
      limit(150)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const next: Record<string, PerkembanganCellOverride> = {};
        const remoteKeys = new Set<string>();
        for (const docSnap of snap.docs) {
          const data = docSnap.data() as PerkembanganOverride;
          const key = makePerkembanganOverrideKey(
            data.tingkat,
            data.jurusan,
            data.rombel,
            data.tahunCode
          );
          remoteKeys.add(key);
          next[key] = {
            tingkat: data.tingkat,
            jurusan: data.jurusan,
            rombel: data.rombel,
            tahunCode: data.tahunCode,
            rombelCount: Math.max(0, Math.min(50, Math.round(data.rombelCount))),
            lCount: Math.max(0, Math.min(5000, Math.round(data.lCount))),
            pCount: Math.max(0, Math.min(5000, Math.round(data.pCount))),
          };
        }
        remoteOverrideKeysRef.current = remoteKeys;
        setOverridesMap(next);
        cachePerkembanganOverrides(next);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'perkembangan_overrides');
      }
    );
    return unsub;
  }, [ownerUid]);

  async function persistPendaftarMap(
    nextMap: Record<string, number>,
    successMsg: string,
    prevBackup?: Record<string, number>
  ) {
    if (prevBackup) setUndoMap(prevBackup);
    setPendaftarMap(nextMap);
    cachePendaftarMap(nextMap);

    if (!ownerUid) {
      setPendaftarNotice({ tone: 'ok', text: `${successMsg} (tersimpan lokal)` });
      return;
    }

    setPendaftarSaving(true);
    setPendaftarNotice(null);
    try {
      await saveSkPendaftarMap(nextMap);
      setPendaftarNotice({ tone: 'ok', text: successMsg });
    } catch {
      setPendaftarNotice({
        tone: 'err',
        text: 'Gagal sinkron ke server — perubahan tersimpan di perangkat ini.',
      });
    } finally {
      setPendaftarSaving(false);
    }
  }

  function handleStartEdit() {
    const initial: Record<string, string> = {};
    for (const r of perJurusanSummary.rows) {
      for (const c of r.cells) {
        initial[c.key] = c.isManual ? String(c.pendaftar) : String(c.pendaftar);
      }
    }
    setPendaftarDrafts(initial);
    setIsEditingPendaftar(true);
    setPendaftarNotice(null);
  }

  function handleCancelEdit() {
    setPendaftarDrafts({});
    setIsEditingPendaftar(false);
  }

  function handleResetDraftsToAuto() {
    const cleared: Record<string, string> = {};
    for (const r of perJurusanSummary.rows) {
      for (const c of r.cells) {
        cleared[c.key] = '';
      }
    }
    setPendaftarDrafts(cleared);
    setPendaftarNotice({
      tone: 'warn',
      text: 'Semua kolom dikosongkan ke otomatis. Klik "Simpan Perubahan" untuk menerapkan atau "Batal" untuk kembali.',
    });
  }

  const pendingEditCount = useMemo(() => {
    if (!isEditingPendaftar) return 0;
    let count = 0;
    for (const [key, raw] of Object.entries(pendaftarDrafts)) {
      const digits = raw.trim().replace(/[^0-9]/g, '');
      const hadManual = pendaftarMap[key] !== undefined;
      if (digits === '') {
        if (hadManual) count += 1;
      } else {
        const parsed = Math.min(99999, Math.max(0, parseInt(digits, 10)));
        if (!hadManual || pendaftarMap[key] !== parsed) count += 1;
      }
    }
    return count;
  }, [isEditingPendaftar, pendaftarDrafts, pendaftarMap]);

  async function handleSaveAllEdits() {
    const nextMap: Record<string, number> = { ...pendaftarMap };
    let changed = 0;

    for (const [key, raw] of Object.entries(pendaftarDrafts)) {
      const digits = raw.trim().replace(/[^0-9]/g, '');
      const hadManual = pendaftarMap[key] !== undefined;
      if (digits === '') {
        if (hadManual) {
          delete nextMap[key];
          changed += 1;
        }
      } else {
        const parsed = Math.min(99999, Math.max(0, parseInt(digits, 10)));
        if (!hadManual || pendaftarMap[key] !== parsed) {
          nextMap[key] = parsed;
          changed += 1;
        }
      }
    }

    setIsEditingPendaftar(false);
    setPendaftarDrafts({});

    if (changed === 0) {
      setPendaftarNotice({ tone: 'warn', text: 'Tidak ada perubahan yang perlu disimpan.' });
      return;
    }

    await persistPendaftarMap(
      nextMap,
      `${changed} data Jumlah Pendaftar berhasil disimpan.`,
      { ...pendaftarMap }
    );
  }

  async function handleUndo() {
    if (!undoMap) return;
    const backupToRestore = undoMap;
    setUndoMap(null);
    setIsEditingPendaftar(false);
    setPendaftarDrafts({});
    await persistPendaftarMap(
      backupToRestore,
      'Perubahan terakhir berhasil dikembalikan (Urungkan).'
    );
  }

  async function handleImportFileChange(file: File | null) {
    if (!file) return;
    setImporting(true);
    setPendaftarNotice(null);
    try {
      const result = await parsePendaftarImportFile(file);
      const nextMap: Record<string, number> = {
        ...pendaftarMap,
        ...result.entries,
      };
      const warnText =
        result.warnings.length > 0 ? ` (${result.warnings.length} baris dilewati)` : '';
      await persistPendaftarMap(
        nextMap,
        `Impor berhasil: ${result.parsedCount} data pendaftar diperbarui dari ${file.name}${warnText}.`,
        { ...pendaftarMap }
      );
      setIsEditingPendaftar(false);
      setPendaftarDrafts({});
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal membaca file Excel/CSV.';
      setPendaftarNotice({ tone: 'err', text: msg });
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  // Collect all candidate numeric year codes from live students, recaps, and academic year sheets
  const candidateYears = useMemo(() => {
    const set = new Set<string>();
    for (const y of academicYears) {
      if (/^\d{4}$/.test(y.code)) set.add(y.code);
    }
    for (const s of students) {
      if (/^\d{4}$/.test(s.tahunCode)) set.add(s.tahunCode);
    }
    for (const r of recaps) {
      if (/^\d{4}$/.test(r.tahunCode)) set.add(r.tahunCode);
    }
    if (/^\d{4}$/.test(activeYearCode)) set.add(activeYearCode);
    return Array.from(set).sort((a, b) => Number(b) - Number(a));
  }, [academicYears, students, recaps, activeYearCode]);

  // Determine the latest anchor year (defaults to newest year with actual data, else activeYearCode)
  const autoAnchorYear = useMemo(() => {
    const yearsWithData = new Set<string>();
    for (const s of students) {
      if (/^\d{4}$/.test(s.tahunCode)) yearsWithData.add(s.tahunCode);
    }
    for (const r of recaps) {
      if (/^\d{4}$/.test(r.tahunCode)) yearsWithData.add(r.tahunCode);
    }
    const sortedWithData = Array.from(yearsWithData).sort((a, b) => Number(b) - Number(a));
    if (sortedWithData.length > 0) return sortedWithData[0];
    return /^\d{4}$/.test(activeYearCode) ? activeYearCode : '2027';
  }, [students, recaps, activeYearCode]);

  const effectiveAnchor = anchorOverride === 'AUTO' ? autoAnchorYear : anchorOverride;

  const targetCodes = useMemo(() => {
    const end = parseInt(effectiveAnchor, 10) || 2027;
    return [String(end - 2), String(end - 1), String(end)];
  }, [effectiveAnchor]);

  // Map latest snapshot per year code for fallback when live students aren't kept
  const latestRecapByYear = useMemo(() => {
    const map = new Map<string, AnnualRecap>();
    for (const r of recaps) {
      const existing = map.get(r.tahunCode);
      if (!existing || timestampMs(r.createdAt) >= timestampMs(existing.createdAt)) {
        map.set(r.tahunCode, r);
      }
    }
    return map;
  }, [recaps]);

  const sheetCodeSet = useMemo(
    () => new Set(academicYears.map((y) => y.code)),
    [academicYears]
  );

  // Compute exact 3-year metrics
  const yearMetrics: YearMetric[] = useMemo(() => {
    return targetCodes.map((code) => {
      const label = formatYearLabel(code);
      const liveAll = students.filter((s) => s.tahunCode === code);
      const liveRows =
        jurusanFilter === 'ALL'
          ? liveAll
          : liveAll.filter((s) => s.jurusan === jurusanFilter);

      if (liveAll.length > 0) {
        return {
          tahunCode: code,
          tahunLabel: label,
          source: 'live',
          sourceLabel: 'Data Aktif',
          hasSheet: sheetCodeSet.has(code),
          total: liveRows.length,
          lCount: liveRows.filter((s) => s.jk === 'L').length,
          pCount: liveRows.filter((s) => s.jk === 'P').length,
          tsm: liveRows.filter((s) => s.jurusan === 'TSM').length,
          dkv: liveRows.filter((s) => s.jurusan === 'DKV').length,
          kpr: liveRows.filter((s) => s.jurusan === 'KPR').length,
          k1: liveRows.filter((s) => s.tingkat === 1).length,
          k2: liveRows.filter((s) => s.tingkat === 2).length,
          k3: liveRows.filter((s) => s.tingkat === 3).length,
          smk: liveRows.filter((s) => s.keteranganAkhir === 'SMK').length,
          santri: liveRows.filter((s) => s.keteranganAkhir === 'SANTRI').length,
          pindah: liveRows.filter((s) => s.keteranganAkhir === 'PINDAH SEKOLAH').length,
          diterima: liveRows.filter((s) => s.keteranganAkhir === 'DITERIMA SEKOLAH').length,
          belum: liveRows.filter((s) => s.keteranganAkhir === '0').length,
        };
      }

      const snap = latestRecapByYear.get(code);
      if (snap) {
        if (jurusanFilter === 'ALL') {
          return {
            tahunCode: code,
            tahunLabel: label,
            source: 'snapshot',
            sourceLabel: 'Snapshot Arsip',
            snapshotNote: snap.snapshotName,
            hasSheet: sheetCodeSet.has(code),
            total: snap.totalSiswa,
            lCount: snap.totalL,
            pCount: snap.totalP,
            tsm: snap.byJurusan.TSM ?? 0,
            dkv: snap.byJurusan.DKV ?? 0,
            kpr: snap.byJurusan.KPR ?? 0,
            k1: snap.byTingkat['1'] ?? 0,
            k2: snap.byTingkat['2'] ?? 0,
            k3: snap.byTingkat['3'] ?? 0,
            smk: snap.byStatus.SMK ?? 0,
            santri: snap.byStatus.SANTRI ?? 0,
            pindah: snap.byStatus['PINDAH SEKOLAH'] ?? 0,
            diterima: snap.byStatus['DITERIMA SEKOLAH'] ?? 0,
            belum: snap.byStatus['0'] ?? 0,
          };
        }
        // Snapshot stores aggregate gender/tingkat/status only, so only major total is exact
        const majorTotal = snap.byJurusan[jurusanFilter] ?? 0;
        return {
          tahunCode: code,
          tahunLabel: label,
          source: 'snapshot',
          sourceLabel: `Snapshot (Total ${jurusanFilter})`,
          snapshotNote: snap.snapshotName,
          hasSheet: sheetCodeSet.has(code),
          total: majorTotal,
          lCount: 0,
          pCount: 0,
          tsm: jurusanFilter === 'TSM' ? majorTotal : 0,
          dkv: jurusanFilter === 'DKV' ? majorTotal : 0,
          kpr: jurusanFilter === 'KPR' ? majorTotal : 0,
          k1: 0,
          k2: 0,
          k3: 0,
          smk: 0,
          santri: 0,
          pindah: 0,
          diterima: 0,
          belum: 0,
        };
      }

      return {
        tahunCode: code,
        tahunLabel: label,
        source: 'empty',
        sourceLabel: 'Belum ada data',
        hasSheet: sheetCodeSet.has(code),
        total: 0,
        lCount: 0,
        pCount: 0,
        tsm: 0,
        dkv: 0,
        kpr: 0,
        k1: 0,
        k2: 0,
        k3: 0,
        smk: 0,
        santri: 0,
        pindah: 0,
        diterima: 0,
        belum: 0,
      };
    });
  }, [targetCodes, students, jurusanFilter, latestRecapByYear, sheetCodeSet]);

  const latest = yearMetrics[2];
  const prevYear = yearMetrics[1];
  const cumulativeTotal = yearMetrics.reduce((acc, m) => acc + m.total, 0);
  const cumulativeDiterima = yearMetrics.reduce((acc, m) => acc + m.diterima, 0);
  const cumulativePindah = yearMetrics.reduce((acc, m) => acc + m.pindah, 0);
  const latestActiveCount = latest.smk + latest.santri;
  const yoy = formatDelta(latest.total, prevYear.source !== 'empty' ? prevYear.total : null);
  const emptyYears = yearMetrics.filter((m) => m.source === 'empty');
  const hasSnapshotWithFilter =
    jurusanFilter !== 'ALL' && yearMetrics.some((m) => m.source === 'snapshot');

  // Recharts datasets
  const trendChartData = yearMetrics.map((m) => ({
    tahun: m.tahunLabel,
    'Total Siswa': m.total,
    'Laki-laki (L)': m.lCount,
    'Perempuan (P)': m.pCount,
  }));

  const perkembangan = useMemo(
    () =>
      buildPerkembanganData({
        students,
        yearCodes: targetCodes,
        kelas1Mode,
        jurusanFilter,
        overrides: overridesMap,
      }),
    [students, targetCodes, kelas1Mode, jurusanFilter, overridesMap]
  );

  // Per-tingkat Edit / Ubah / Simpan handlers (Kelas 1, 2, 3)
  function startEditTingkat(data: PerkembanganTingkatData) {
    const drafts: Record<string, { rombelCount: string; lCount: string; pCount: string }> = {};
    for (const row of data.rows) {
      if (row.kind !== 'rombel' || !row.jurusan || !row.rombel) continue;
      for (const c of row.cells) {
        const key = c.overrideKey ?? makePerkembanganOverrideKey(data.tingkat, row.jurusan, row.rombel, c.tahunCode);
        drafts[key] = {
          rombelCount: String(c.rombelCount),
          lCount: String(c.lCount),
          pCount: String(c.pCount),
        };
      }
    }
    setTingkatDrafts(drafts);
    setEditingTingkat(data.tingkat);
    setTingkatNotice(null);
  }

  function cancelEditTingkat() {
    setEditingTingkat(null);
    setTingkatDrafts({});
  }

  function resetDraftsTingkatToAuto(data: PerkembanganTingkatData) {
    const cleared: Record<string, { rombelCount: string; lCount: string; pCount: string; cleared?: boolean }> = {};
    for (const row of data.rows) {
      if (row.kind !== 'rombel' || !row.jurusan || !row.rombel) continue;
      for (const c of row.cells) {
        const key = c.overrideKey ?? makePerkembanganOverrideKey(data.tingkat, row.jurusan, row.rombel, c.tahunCode);
        cleared[key] = { rombelCount: '', lCount: '', pCount: '', cleared: true };
      }
    }
    setTingkatDrafts(cleared);
    setTingkatNotice({
      tingkat: data.tingkat,
      tone: 'warn',
      text: `Sel Kelas ${data.tingkat} dikosongkan ke otomatis. Klik "Simpan Perubahan" untuk kembali ke data Buku Induk atau "Batal".`,
    });
  }

  function updateTingkatDraftField(
    key: string,
    field: 'rombelCount' | 'lCount' | 'pCount',
    rawValue: string
  ) {
    const maxLen = field === 'rombelCount' ? 2 : 4;
    const digits = rawValue.replace(/[^0-9]/g, '').slice(0, maxLen);
    setTingkatDrafts((prev) => ({
      ...prev,
      [key]: {
        ...(prev[key] ?? { rombelCount: '0', lCount: '0', pCount: '0' }),
        [field]: digits,
        cleared: false,
      },
    }));
  }

  function countPendingTingkatChanges(data: PerkembanganTingkatData): number {
    if (editingTingkat !== data.tingkat) return 0;
    let count = 0;
    for (const row of data.rows) {
      if (row.kind !== 'rombel' || !row.jurusan || !row.rombel) continue;
      for (const c of row.cells) {
        const key = c.overrideKey ?? makePerkembanganOverrideKey(data.tingkat, row.jurusan, row.rombel, c.tahunCode);
        const d = tingkatDrafts[key];
        if (!d) continue;
        const hadManual = overridesMap[key] !== undefined;
        if (d.cleared || (d.rombelCount === '' && d.lCount === '' && d.pCount === '')) {
          if (hadManual) count += 1;
          continue;
        }
        const rc = Math.max(0, Math.min(50, parseInt(d.rombelCount || '0', 10) || 0));
        const lc = Math.max(0, Math.min(5000, parseInt(d.lCount || '0', 10) || 0));
        const pc = Math.max(0, Math.min(5000, parseInt(d.pCount || '0', 10) || 0));
        if (rc !== c.rombelCount || lc !== c.lCount || pc !== c.pCount) {
          count += 1;
        }
      }
    }
    return count;
  }

  async function saveTingkatEdits(data: PerkembanganTingkatData) {
    const prevSnapshot: Record<string, PerkembanganCellOverride> = { ...overridesMap };
    const nextMap: Record<string, PerkembanganCellOverride> = { ...overridesMap };
    const upserts: Array<{
      key: string;
      tingkat: Tingkat;
      jurusan: Jurusan;
      rombel: Rombel;
      tahunCode: string;
      rombelCount: number;
      lCount: number;
      pCount: number;
    }> = [];
    const deletes: string[] = [];

    for (const row of data.rows) {
      if (row.kind !== 'rombel' || !row.jurusan || !row.rombel) continue;
      for (const c of row.cells) {
        const key = c.overrideKey ?? makePerkembanganOverrideKey(data.tingkat, row.jurusan, row.rombel, c.tahunCode);
        const d = tingkatDrafts[key];
        if (!d) continue;
        const hadManual = overridesMap[key] !== undefined;
        if (d.cleared || (d.rombelCount === '' && d.lCount === '' && d.pCount === '')) {
          if (hadManual) {
            deletes.push(key);
            delete nextMap[key];
          }
          continue;
        }
        const rc = Math.max(0, Math.min(50, parseInt(d.rombelCount || '0', 10) || 0));
        const lc = Math.max(0, Math.min(5000, parseInt(d.lCount || '0', 10) || 0));
        const pc = Math.max(0, Math.min(5000, parseInt(d.pCount || '0', 10) || 0));
        if (rc !== c.rombelCount || lc !== c.lCount || pc !== c.pCount) {
          const item = {
            key,
            tingkat: data.tingkat,
            jurusan: row.jurusan,
            rombel: row.rombel,
            tahunCode: c.tahunCode,
            rombelCount: rc,
            lCount: lc,
            pCount: pc,
          };
          upserts.push(item);
          nextMap[key] = {
            tingkat: item.tingkat,
            jurusan: item.jurusan,
            rombel: item.rombel,
            tahunCode: item.tahunCode,
            rombelCount: item.rombelCount,
            lCount: item.lCount,
            pCount: item.pCount,
          };
        }
      }
    }

    setEditingTingkat(null);
    setTingkatDrafts({});

    const totalChanged = upserts.length + deletes.length;
    if (totalChanged === 0) {
      setTingkatNotice({
        tingkat: data.tingkat,
        tone: 'warn',
        text: `Tidak ada perubahan pada Kelas ${data.tingkat}.`,
      });
      return;
    }

    setTingkatUndo({ tingkat: data.tingkat, prevMap: prevSnapshot });
    setOverridesMap(nextMap);
    cachePerkembanganOverrides(nextMap);

    if (!ownerUid) {
      setTingkatNotice({
        tingkat: data.tingkat,
        tone: 'ok',
        text: `${totalChanged} sel Kelas ${data.tingkat} disimpan secara lokal.`,
      });
      return;
    }

    setTingkatSaving(true);
    try {
      await savePerkembanganOverridesBatch({
        existingKeys: remoteOverrideKeysRef.current,
        upserts,
        deletes,
      });
      const updatedKeys = new Set(remoteOverrideKeysRef.current);
      for (const u of upserts) updatedKeys.add(u.key);
      for (const d of deletes) updatedKeys.delete(d);
      remoteOverrideKeysRef.current = updatedKeys;

      setTingkatNotice({
        tingkat: data.tingkat,
        tone: 'ok',
        text:
          deletes.length > 0 && upserts.length === 0
            ? `Kelas ${data.tingkat} dikembalikan ke perhitungan otomatis Buku Induk (${deletes.length} sel).`
            : `${totalChanged} sel Kelas ${data.tingkat} berhasil disimpan & disinkronkan.`,
      });
    } catch {
      setTingkatNotice({
        tingkat: data.tingkat,
        tone: 'err',
        text: `Gagal sinkron ke server — perubahan Kelas ${data.tingkat} tetap tersimpan di perangkat ini.`,
      });
    } finally {
      setTingkatSaving(false);
    }
  }

  async function undoTingkatEdits(tingkat: Tingkat) {
    if (!tingkatUndo || tingkatUndo.tingkat !== tingkat) return;
    const targetPrev = tingkatUndo.prevMap;
    const currentMap = overridesMap;
    const upserts: Array<{
      key: string;
      tingkat: Tingkat;
      jurusan: Jurusan;
      rombel: Rombel;
      tahunCode: string;
      rombelCount: number;
      lCount: number;
      pCount: number;
    }> = [];
    const deletes: string[] = [];

    const allKeys = new Set([...Object.keys(currentMap), ...Object.keys(targetPrev)]);
    for (const key of allKeys) {
      const prevItem = targetPrev[key];
      const currItem = currentMap[key];
      if ((prevItem?.tingkat ?? currItem?.tingkat) !== tingkat) continue;
      if (!prevItem && currItem) {
        deletes.push(key);
      } else if (
        prevItem &&
        (!currItem ||
          prevItem.rombelCount !== currItem.rombelCount ||
          prevItem.lCount !== currItem.lCount ||
          prevItem.pCount !== currItem.pCount)
      ) {
        upserts.push({ key, ...prevItem });
      }
    }

    setTingkatUndo(null);
    setEditingTingkat(null);
    setTingkatDrafts({});
    setOverridesMap(targetPrev);
    cachePerkembanganOverrides(targetPrev);

    if (!ownerUid) {
      setTingkatNotice({
        tingkat,
        tone: 'ok',
        text: `Perubahan terakhir Kelas ${tingkat} dikembalikan.`,
      });
      return;
    }

    setTingkatSaving(true);
    try {
      await savePerkembanganOverridesBatch({
        existingKeys: remoteOverrideKeysRef.current,
        upserts,
        deletes,
      });
      const updatedKeys = new Set(remoteOverrideKeysRef.current);
      for (const u of upserts) updatedKeys.add(u.key);
      for (const d of deletes) updatedKeys.delete(d);
      remoteOverrideKeysRef.current = updatedKeys;
      setTingkatNotice({
        tingkat,
        tone: 'ok',
        text: `Perubahan terakhir Kelas ${tingkat} berhasil dikembalikan (Urungkan).`,
      });
    } catch {
      setTingkatNotice({
        tingkat,
        tone: 'err',
        text: `Gagal menyinkronkan pengembalian Kelas ${tingkat} ke server.`,
      });
    } finally {
      setTingkatSaving(false);
    }
  }

  // Per-jurusan summary across all 3 years (DKV, KPR, TSM): Jumlah Pendaftar, Jum. Siswa, Jml. Rombel
  const perJurusanSummary = useMemo(() => {
    const majors = jurusanFilter === 'ALL' ? PERKEMBANGAN_JURUSAN_ORDER : [jurusanFilter];

    const getMajorYearStats = (jur: Jurusan, code: string) => {
      const k1Rows = perkembangan.kelas1.rows;
      const k2Rows = perkembangan.kelas2.rows;
      const k3Rows = perkembangan.kelas3.rows;

      const pickMajorRow = (rows: PerkembanganTingkatData['rows']) =>
        rows.find((r) => r.kind === 'subtotal' && r.jurusan === jur) ??
        rows.find((r) => r.kind === 'rombel' && r.jurusan === jur);

      const r1 = pickMajorRow(k1Rows)?.cells.find((c) => c.tahunCode === code);
      const r2 = pickMajorRow(k2Rows)?.cells.find((c) => c.tahunCode === code);
      const r3 = pickMajorRow(k3Rows)?.cells.find((c) => c.tahunCode === code);

      const k1Total = r1?.total ?? 0;
      const key = `${code}_${jur}`;
      const isManual = pendaftarMap[key] !== undefined;
      const pendaftar = isManual ? pendaftarMap[key] : k1Total;

      return {
        tahunCode: code,
        key,
        pendaftar,
        isManual,
        jumSiswa: (r1?.total ?? 0) + (r2?.total ?? 0) + (r3?.total ?? 0),
        jumRombel: (r1?.rombelCount ?? 0) + (r2?.rombelCount ?? 0) + (r3?.rombelCount ?? 0),
        lCount: (r1?.lCount ?? 0) + (r2?.lCount ?? 0) + (r3?.lCount ?? 0),
        pCount: (r1?.pCount ?? 0) + (r2?.pCount ?? 0) + (r3?.pCount ?? 0),
      };
    };

    const rows = majors.map((jur) => {
      const cells = targetCodes.map((code) => getMajorYearStats(jur, code));
      return {
        jurusan: jur,
        kodeJurusan:
          masterData?.jurusanConfig[jur]?.kodeKompetensi || getJurusanMeta(jur).defaultKompetensi,
        name: masterData?.jurusanConfig[jur]?.nama || getJurusanMeta(jur).name,
        cells,
        totalPendaftar: cells.reduce((sum, c) => sum + c.pendaftar, 0),
        totalSiswa: cells.reduce((sum, c) => sum + c.jumSiswa, 0),
        totalRombel: cells.reduce((sum, c) => sum + c.jumRombel, 0),
      };
    });

    const totalsPerYear = targetCodes.map((code, idx) => ({
      tahunCode: code,
      pendaftar: rows.reduce((sum, r) => sum + r.cells[idx].pendaftar, 0),
      jumSiswa: rows.reduce((sum, r) => sum + r.cells[idx].jumSiswa, 0),
      jumRombel: rows.reduce((sum, r) => sum + r.cells[idx].jumRombel, 0),
    }));

    return {
      rows,
      totalsPerYear,
      grandPendaftar: totalsPerYear.reduce((sum, c) => sum + c.pendaftar, 0),
      byJurusanTotalPendaftar: Object.fromEntries(
        rows.map((r) => [r.jurusan, r.totalPendaftar])
      ) as Partial<Record<Jurusan, number>>,
    };
  }, [jurusanFilter, perkembangan, targetCodes, pendaftarMap, masterData]);

  const perJurusanPdfRows: PerJurusanSummaryPdfRow[] = useMemo(
    () => [
      ...perJurusanSummary.rows.map((r) => ({
        kodeJurusan: r.kodeJurusan,
        label: `${r.jurusan} — ${r.name}`,
        totalPendaftar: r.totalPendaftar,
        cells: r.cells.map((c) => ({
          pendaftar: c.pendaftar,
          jumSiswa: c.jumSiswa,
          jumRombel: c.jumRombel,
        })),
      })),
      {
        label: 'TOTAL KESELURUHAN',
        isTotal: true,
        totalPendaftar: perJurusanSummary.grandPendaftar,
        cells: perJurusanSummary.totalsPerYear.map((c) => ({
          pendaftar: c.pendaftar,
          jumSiswa: c.jumSiswa,
          jumRombel: c.jumRombel,
        })),
      },
    ],
    [perJurusanSummary]
  );

  function getRowPendaftarDisplay(
    data: PerkembanganTingkatData,
    row: PerkembanganTingkatData['rows'][number]
  ): string {
    if (data.tingkat !== 1) return '-';
    if (row.kind === 'total') return `${perJurusanSummary.grandPendaftar} org`;
    if (!row.jurusan) return '-';
    const hasSubtotal = data.rows.some(
      (r) => r.kind === 'subtotal' && r.jurusan === row.jurusan
    );
    if (row.kind === 'rombel' && hasSubtotal) return '-';
    const val = perJurusanSummary.byJurusanTotalPendaftar[row.jurusan];
    return val !== undefined ? `${val} org` : '-';
  }

  function getKodeJurusan(jur?: Jurusan): string {
    if (!jur) return '-';
    return masterData?.jurusanConfig[jur]?.kodeKompetensi || getJurusanMeta(jur).defaultKompetensi;
  }

  const jurusanChartData = yearMetrics.map((m) => ({
    tahun: m.tahunLabel,
    DKV: m.dkv,
    KPR: m.kpr,
    TSM: m.tsm,
  }));

  const tingkatChartData = yearMetrics.map((m) => ({
    tahun: m.tahunLabel,
    'Kelas 1 (X)': m.k1,
    'Kelas 2 (XI)': m.k2,
    'Kelas 3 (XII)': m.k3,
  }));

  const statusChartData = yearMetrics.map((m) => ({
    tahun: m.tahunLabel,
    SMK: m.smk,
    SANTRI: m.santri,
    'PINDAH': m.pindah,
    'DITERIMA': m.diterima,
  }));

  const jurusanLabel =
    jurusanFilter === 'ALL' ? 'Semua Jurusan (DKV, KPR, TSM)' : `Jurusan ${jurusanFilter}`;
  const kelas1ModeLabel =
    kelas1Mode === 'all_k1' ? 'Semua Siswa Kelas 1 (X)' : 'Hanya Status DITERIMA SEKOLAH';

  function renderPerkembanganTable(
    data: PerkembanganTingkatData,
    headerBgClass: string
  ) {
    const isEditing = editingTingkat === data.tingkat;
    const pendingCount = countPendingTingkatChanges(data);
    const activeNotice = tingkatNotice?.tingkat === data.tingkat ? tingkatNotice : null;
    const canUndo = tingkatUndo?.tingkat === data.tingkat;

    // Live subtotal/total preview while editing
    const getEffectiveCell = (
      row: PerkembanganTingkatData['rows'][number],
      yearIdx: number
    ) => {
      const baseCell = row.cells[yearIdx];
      if (!isEditing) return baseCell;

      if (row.kind === 'rombel' && row.jurusan && row.rombel) {
        const key = baseCell.overrideKey ?? makePerkembanganOverrideKey(data.tingkat, row.jurusan, row.rombel, baseCell.tahunCode);
        const d = tingkatDrafts[key];
        if (!d || d.cleared) return baseCell;
        const rc = parseInt(d.rombelCount || '0', 10) || 0;
        const lc = parseInt(d.lCount || '0', 10) || 0;
        const pc = parseInt(d.pCount || '0', 10) || 0;
        return {
          ...baseCell,
          rombelCount: rc,
          lCount: lc,
          pCount: pc,
          total: lc + pc,
        };
      }

      if (row.kind === 'subtotal' && row.jurusan) {
        const childRows = data.rows.filter(
          (r) => r.kind === 'rombel' && r.jurusan === row.jurusan
        );
        let rc = 0;
        let lc = 0;
        let pc = 0;
        for (const cr of childRows) {
          const eff = getEffectiveCell(cr, yearIdx);
          rc += eff.rombelCount;
          lc += eff.lCount;
          pc += eff.pCount;
        }
        return { ...baseCell, rombelCount: rc, lCount: lc, pCount: pc, total: lc + pc };
      }

      if (row.kind === 'total') {
        const allRombelRows = data.rows.filter((r) => r.kind === 'rombel');
        let rc = 0;
        let lc = 0;
        let pc = 0;
        for (const rr of allRombelRows) {
          const eff = getEffectiveCell(rr, yearIdx);
          rc += eff.rombelCount;
          lc += eff.lCount;
          pc += eff.pCount;
        }
        return { ...baseCell, rombelCount: rc, lCount: lc, pCount: pc, total: lc + pc };
      }

      return baseCell;
    };

    const totalRowRef = data.rows.find((r) => r.kind === 'total');

    return (
      <div className="bg-white border border-slate-300 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex flex-col gap-2.5 bg-slate-50/70">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
            <div>
              <h3 className="text-sm font-bold text-slate-900">{data.title}</h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {isEditing
                  ? 'Mode Ubah aktif: ubah Jml. Rbl, L, atau P per rombel & tahun (Jum. Siswa dihitung otomatis). Klik "Simpan Perubahan" untuk menyimpan.'
                  : (
                    <>
                      {data.subtitle}
                      {data.tingkat !== 1 && ' · Kolom Jumlah Pendaftar hanya dihitung pada Kelas 1 (Siswa Baru).'}
                    </>
                  )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {!isEditing ? (
                <>
                  {canUndo && (
                    <button
                      type="button"
                      disabled={tingkatSaving}
                      onClick={() => void undoTingkatEdits(data.tingkat)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors cursor-pointer"
                    >
                      <Undo2 className="w-3.5 h-3.5" />
                      Urungkan
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => startEditTingkat(data)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white rounded-lg transition-colors cursor-pointer ${headerBgClass} hover:opacity-90`}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Ubah / Edit
                  </button>
                </>
              ) : (
                <>
                  {pendingCount > 0 && (
                    <span className="text-[11px] font-semibold text-[#B45309] mr-1">
                      {pendingCount} sel berubah
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => resetDraftsTingkatToAuto(data)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors cursor-pointer"
                    title="Kosongkan angka manual agar kembali otomatis mengikuti Buku Induk"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset Otomatis
                  </button>
                  <button
                    type="button"
                    onClick={cancelEditTingkat}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={tingkatSaving}
                    onClick={() => void saveTingkatEdits(data)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#047857] hover:bg-emerald-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {tingkatSaving ? 'Menyimpan...' : 'Simpan Perubahan'}
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums">
            {data.totals.map((c, idx) => {
              const eff = totalRowRef ? getEffectiveCell(totalRowRef, idx) : c;
              return (
                <span
                  key={c.tahunCode}
                  className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700"
                >
                  <span className="font-semibold text-slate-900">{data.yearLabels[idx]}</span>:{' '}
                  <strong className="text-[#1E40AF]">{eff.total}</strong> siswa · {eff.rombelCount} rbl · {eff.lCount}L/{eff.pCount}P
                </span>
              );
            })}
            {data.hasManualOverrides && !isEditing && (
              <span className="font-sans text-[11px] text-[#B45309] font-medium">
                · Sebagian angka disesuaikan manual
              </span>
            )}
          </div>
        </div>

        {activeNotice && (
          <div
            className={`px-4 py-2 text-xs flex items-center justify-between gap-2 border-b ${
              activeNotice.tone === 'err'
                ? 'bg-red-50 border-red-200 text-red-800'
                : activeNotice.tone === 'warn'
                  ? 'bg-amber-50 border-amber-200 text-amber-900'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            <span className="inline-flex items-center gap-1.5 font-medium">
              {activeNotice.tone === 'ok' && <Check className="w-3.5 h-3.5 shrink-0" />}
              {activeNotice.text}
            </span>
            <button
              type="button"
              onClick={() => setTingkatNotice(null)}
              className="opacity-70 hover:opacity-100 cursor-pointer"
              aria-label="Tutup pemberitahuan"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse min-w-[820px]">
            <thead>
              <tr className={`${headerBgClass} text-white`}>
                <th
                  rowSpan={2}
                  className="px-2.5 py-2 text-center font-bold border-r border-slate-900/25 w-20 whitespace-nowrap"
                >
                  Kode
                  <div className="text-[10px] font-normal opacity-85">Jurusan</div>
                </th>
                <th
                  rowSpan={2}
                  className="px-3 py-2 text-left font-bold border-r border-slate-900/25 w-48"
                >
                  Jurusan / Rombel
                </th>
                <th
                  rowSpan={2}
                  className="px-3 py-2 text-center font-bold border-r border-slate-900/25 w-32"
                >
                  Jumlah Pendaftar
                </th>
                {data.yearLabels.map((lbl, idx) => (
                  <th
                    key={data.yearCodes[idx]}
                    colSpan={4}
                    className="px-2 py-1.5 text-center font-bold border-r last:border-r-0 border-slate-900/25 border-b border-b-white/25"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenYearInduk(data.yearCodes[idx])}
                      className="hover:underline cursor-pointer font-mono"
                      title={`Buka Buku Induk ${lbl}`}
                    >
                      {lbl}
                    </button>
                  </th>
                ))}
              </tr>
              <tr className={`${headerBgClass} text-white/95 text-[11px]`}>
                {data.yearCodes.map((code) => (
                  <FragmentSubCols key={code} />
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {data.rows.map((row) => {
                const isSub = row.kind === 'subtotal';
                const isTot = row.kind === 'total';
                const isRombelRow = row.kind === 'rombel' && Boolean(row.jurusan && row.rombel);
                const pendaftarText = getRowPendaftarDisplay(data, row);
                return (
                  <tr
                    key={row.key}
                    className={
                      isTot
                        ? 'bg-[#FEF3C7] font-bold text-slate-950 h-10 border-t-2 border-slate-400'
                        : isSub
                          ? 'bg-slate-100 font-semibold text-slate-900 h-9'
                          : isEditing
                            ? 'bg-blue-50/25 h-12'
                            : 'hover:bg-blue-50/40 h-10'
                    }
                  >
                    <td
                      className={`px-2.5 py-1.5 text-center font-mono tabular-nums font-bold border-r border-slate-200 whitespace-nowrap ${
                        isTot
                          ? 'text-slate-600'
                          : isSub
                            ? 'text-slate-800'
                            : 'text-[#1E40AF]'
                      }`}
                    >
                      {isTot ? '-' : getKodeJurusan(row.jurusan)}
                    </td>
                    <td className="px-3 py-1.5 border-r border-slate-200 font-semibold whitespace-nowrap">
                      <div>{row.label}</div>
                      {row.sublabel && (
                        <div className="text-[10px] font-normal text-slate-500">
                          {row.sublabel}
                        </div>
                      )}
                    </td>
                    <td
                      className={`px-3 text-center font-mono tabular-nums border-r border-slate-200 whitespace-nowrap ${
                        isTot
                          ? 'text-[#B45309] font-bold'
                          : pendaftarText === '-'
                            ? 'text-slate-400'
                            : 'text-slate-800 font-semibold'
                      }`}
                    >
                      {pendaftarText}
                    </td>
                    {row.cells.map((c, yearIdx) => {
                      const effCell = getEffectiveCell(row, yearIdx);
                      const overrideKey =
                        isRombelRow && row.jurusan && row.rombel
                          ? c.overrideKey ?? makePerkembanganOverrideKey(data.tingkat, row.jurusan, row.rombel, c.tahunCode)
                          : undefined;
                      const draftObj = overrideKey ? tingkatDrafts[overrideKey] : undefined;
                      return (
                        <FragmentCells
                          key={c.tahunCode}
                          cell={effCell}
                          isTotal={isTot}
                          editing={isEditing && isRombelRow && Boolean(overrideKey)}
                          draft={draftObj}
                          rowLabel={`${row.label} ${row.rombel ?? ''} ${formatYearLabel(c.tahunCode)}`}
                          onChangeField={
                            overrideKey
                              ? (field, val) => updateTingkatDraftField(overrideKey, field, val)
                              : undefined
                          }
                        />
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // Auto-fallback map (Kelas 1 counts) used by Excel template/export
  const autoFallbackMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const r of perJurusanSummary.rows) {
      for (const c of r.cells) {
        const k1Row =
          perkembangan.kelas1.rows.find((row) => row.kind === 'subtotal' && row.jurusan === r.jurusan) ??
          perkembangan.kelas1.rows.find((row) => row.kind === 'rombel' && row.jurusan === r.jurusan);
        map[c.key] = k1Row?.cells.find((x) => x.tahunCode === c.tahunCode)?.total ?? 0;
      }
    }
    return map;
  }, [perJurusanSummary, perkembangan]);

  // Complete Rekapan Per Tahun rows (combines live/snapshot stats + per-jurusan pendaftar & rombel + manual Kelas 1/2/3 overrides)
  const rekapPerTahunRows: RekapPerTahunExportRow[] = useMemo(() => {
    const resolved = yearMetrics.map((m, idx) => {
      const k1Cell = perkembangan.kelas1.totals[idx];
      const k2Cell = perkembangan.kelas2.totals[idx];
      const k3Cell = perkembangan.kelas3.totals[idx];
      const gtCell = perkembangan.grandTotals[idx];
      const hasManualOverride = Boolean(gtCell?.isManual);

      if (hasManualOverride) {
        const majorVal = (jur: Jurusan) =>
          perJurusanSummary.rows.find((r) => r.jurusan === jur)?.cells[idx]?.jumSiswa ?? 0;
        const k1 = k1Cell?.total ?? m.k1;
        const k2 = k2Cell?.total ?? m.k2;
        const k3 = k3Cell?.total ?? m.k3;
        const total = gtCell?.total ?? k1 + k2 + k3;
        return {
          ...m,
          k1,
          k2,
          k3,
          total,
          lCount: gtCell?.lCount ?? m.lCount,
          pCount: gtCell?.pCount ?? m.pCount,
          dkv: majorVal('DKV'),
          kpr: majorVal('KPR'),
          tsm: majorVal('TSM'),
          hasManualOverride: true,
        };
      }
      return { ...m, hasManualOverride: false };
    });

    return resolved.map((m, idx) => {
      const prev = idx > 0 ? resolved[idx - 1] : null;
      const yoyLabel =
        prev &&
        (prev.source !== 'empty' || prev.hasManualOverride) &&
        (m.source !== 'empty' || m.hasManualOverride)
          ? formatDelta(m.total, prev.total).label
          : prev
            ? 'Pembanding kosong'
            : 'Tahun awal';
      const yrTotalObj = perJurusanSummary.totalsPerYear[idx];
      const pendaftar = yrTotalObj?.pendaftar ?? m.k1;
      const hasAnyManual = perJurusanSummary.rows.some((r) => r.cells[idx]?.isManual);
      const totalRombel = yrTotalObj?.jumRombel ?? 0;
      const rasioTerima = pendaftar > 0 ? `${Math.round((m.k1 / pendaftar) * 100)}%` : '-';
      const rataPerRombel =
        totalRombel > 0 ? (m.total / totalRombel).toFixed(1).replace('.', ',') : '-';
      return {
        tahunCode: m.tahunCode,
        tahunLabel: m.tahunLabel,
        sourceLabel: m.hasManualOverride ? `${m.source === 'empty' ? 'Input Manual' : `${m.sourceLabel} + Manual`}` : m.sourceLabel,
        pendaftar,
        pendaftarSource: hasAnyManual ? 'Manual' : 'Otomatis',
        k1: m.k1,
        rasioTerima,
        k2: m.k2,
        k3: m.k3,
        total: m.total,
        totalRombel,
        rataPerRombel,
        lCount: m.lCount,
        pCount: m.pCount,
        dkv: m.dkv,
        kpr: m.kpr,
        tsm: m.tsm,
        smk: m.smk,
        santri: m.santri,
        pindah: m.pindah,
        diterima: m.diterima,
        belum: m.belum,
        yoyLabel,
      };
    });
  }, [yearMetrics, perJurusanSummary, perkembangan]);

  // Deterministic analytical insights & recommendations based on real data
  const autoInsights: string[] = useMemo(() => {
    const notes: string[] = [];
    const filled = rekapPerTahunRows.filter((r) => r.total > 0);
    if (filled.length === 0) {
      return [
        'Belum ada data siswa pada 3 tahun yang dipilih. Tambahkan siswa di Buku Induk atau impor file Excel/CSV agar evaluasi otomatis dapat tampil.',
      ];
    }

    const latestRow = rekapPerTahunRows[2];
    const prevRow = rekapPerTahunRows[1];
    if (latestRow.total > 0 && prevRow.total > 0) {
      const d = latestRow.total - prevRow.total;
      if (d > 0) {
        notes.push(
          `Jumlah siswa meningkat +${d} siswa pada ${latestRow.tahunLabel} dibanding ${prevRow.tahunLabel} (${latestRow.yoyLabel}).`
        );
      } else if (d < 0) {
        notes.push(
          `Jumlah siswa turun ${d} siswa pada ${latestRow.tahunLabel} dibanding ${prevRow.tahunLabel}. Evaluasi strategi promosi PPDB pada jurusan yang menurun.`
        );
      } else {
        notes.push(
          `Jumlah siswa stabil di angka ${latestRow.total} siswa pada ${prevRow.tahunLabel} dan ${latestRow.tahunLabel}.`
        );
      }
    }

    // Ideal SMK rombel capacity check (configured from Master Data, default 36)
    const overcrowded = rekapPerTahunRows.filter(
      (r) => r.totalRombel > 0 && r.total / r.totalRombel > maxSiswaPerRombel
    );
    if (overcrowded.length > 0) {
      notes.push(
        `Rasio siswa per rombel melebihi standar Master Data (${maxSiswaPerRombel} siswa/rombel) pada ${overcrowded
          .map((r) => `${r.tahunLabel} (${r.rataPerRombel}/rbl)`)
          .join(', ')}. Pertimbangkan penambahan rombel.`
      );
    } else {
      const withRombel = filled.filter((r) => r.totalRombel > 0);
      if (withRombel.length > 0) {
        const last = withRombel[withRombel.length - 1];
        notes.push(
          `Kapasitas kelas ${last.tahunLabel} dalam batas ideal Master Data (rata-rata ${last.rataPerRombel} siswa per rombel dari ${last.totalRombel} rombel, maks ${maxSiswaPerRombel}).`
        );
      }
    }

    // Leading major in newest populated year
    const latestPop = filled[filled.length - 1];
    const majorPairs: [Jurusan, number][] = [
      ['DKV', latestPop.dkv],
      ['KPR', latestPop.kpr],
      ['TSM', latestPop.tsm],
    ];
    majorPairs.sort((a, b) => b[1] - a[1]);
    if (jurusanFilter === 'ALL' && majorPairs[0][1] > 0) {
      notes.push(
        `Peminat terbesar pada ${latestPop.tahunLabel} adalah jurusan ${majorPairs[0][0]} (${majorPairs[0][1]} siswa), diikuti ${majorPairs[1][0]} (${majorPairs[1][1]}) dan ${majorPairs[2][0]} (${majorPairs[2][1]}).`
      );
    }

    // Conversion ratio check
    if (latestPop.pendaftarSource === 'Manual' && latestPop.pendaftar > 0) {
      const pct = Math.round((latestPop.k1 / latestPop.pendaftar) * 100);
      notes.push(
        `Rasio penerimaan (Kelas 1 / Pendaftar) tahun ${latestPop.tahunLabel} tercatat ${pct}% (${latestPop.k1} dari ${latestPop.pendaftar} pendaftar).`
      );
    } else {
      notes.push(
        'Jumlah Pendaftar masih mengikuti angka otomatis Kelas 1. Klik "Ubah / Edit" atau "Impor Excel" untuk memasukkan total pendaftar asli PPDB.'
      );
    }

    const emptyYrs = yearMetrics.filter((m) => m.source === 'empty');
    if (emptyYrs.length > 0) {
      notes.push(
        `Lengkapi data tahun ${emptyYrs.map((y) => y.tahunLabel).join(', ')} agar tren 3 tahun penuh dan perbandingan YoY akurat.`
      );
    }

    return notes;
  }, [rekapPerTahunRows, yearMetrics, jurusanFilter, maxSiswaPerRombel]);

  function handleExportExcel() {
    const tingkatRows: TingkatExportRow[] = [
      ...perkembangan.kelas1.rows.map((r) => ({
        tingkatLabel: 'Kelas 1 (X)',
        kodeJurusan: r.kind === 'total' ? '-' : getKodeJurusan(r.jurusan),
        label: r.label,
        sublabel: r.sublabel,
        pendaftarDisplay: getRowPendaftarDisplay(perkembangan.kelas1, r),
        cells: r.cells,
      })),
      ...perkembangan.kelas2.rows.map((r) => ({
        tingkatLabel: 'Kelas 2 (XI)',
        kodeJurusan: r.kind === 'total' ? '-' : getKodeJurusan(r.jurusan),
        label: r.label,
        sublabel: r.sublabel,
        pendaftarDisplay: getRowPendaftarDisplay(perkembangan.kelas2, r),
        cells: r.cells,
      })),
      ...perkembangan.kelas3.rows.map((r) => ({
        tingkatLabel: 'Kelas 3 (XII)',
        kodeJurusan: r.kind === 'total' ? '-' : getKodeJurusan(r.jurusan),
        label: r.label,
        sublabel: r.sublabel,
        pendaftarDisplay: getRowPendaftarDisplay(perkembangan.kelas3, r),
        cells: r.cells,
      })),
    ];

    exportDashboard3TahunExcel({
      yearCodes: targetCodes,
      yearLabels: perkembangan.kelas1.yearLabels,
      rekapRows: rekapPerTahunRows,
      perJurusanRows: perJurusanSummary.rows.map((r) => ({
        jurusan: r.jurusan,
        kodeJurusan: r.kodeJurusan,
        name: r.name,
        totalPendaftar: r.totalPendaftar,
        cells: r.cells.map((c) => ({
          tahunCode: c.tahunCode,
          pendaftar: c.pendaftar,
          jumSiswa: c.jumSiswa,
          jumRombel: c.jumRombel,
        })),
      })),
      perJurusanTotals: perJurusanSummary.totalsPerYear,
      grandPendaftar: perJurusanSummary.grandPendaftar,
      pendaftarMap,
      autoFallbackMap,
      tingkatRows,
    });
  }

  return (
    <div className="space-y-5">
      {/* Hidden Excel/CSV file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0] ?? null;
          void handleImportFileChange(f);
        }}
      />

      {/* Header & Controls */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col gap-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl lg:text-2xl font-bold tracking-tight text-slate-900">
              Rekapitulasi 3 Tahun Terakhir
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              {schoolDisplayName} · Perbandingan {yearMetrics[0].tahunLabel} s.d. {yearMetrics[2].tahunLabel} · Menggabungkan data aktif Buku Induk dan arsip Snapshot Tahunan
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onOpenMasterData && (
              <button
                type="button"
                onClick={onOpenMasterData}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-violet-700 hover:bg-violet-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <Database className="w-3.5 h-3.5" />
                Kelola Master Data
              </button>
            )}
            <select
              aria-label="Pilih Tahun Akhir 3 Tahun"
              value={anchorOverride}
              onChange={(e) => setAnchorOverride(e.target.value)}
              className="px-3 py-2 text-xs font-mono font-semibold bg-slate-50 border border-slate-300 rounded-lg text-slate-800"
            >
              <option value="AUTO">Otomatis ({formatYearLabel(autoAnchorYear)})</option>
              {candidateYears.map((code) => (
                <option key={code} value={code}>
                  s.d. {formatYearLabel(code)} ({code})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Action Toolbar: Excel Import/Export + Print PDF */}
        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={() =>
              downloadTemplatePendaftar3Tahun(targetCodes, pendaftarMap, autoFallbackMap)
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Template Excel
          </button>

          <button
            type="button"
            disabled={importing}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#B45309] bg-amber-50 hover:bg-amber-100 border border-amber-300 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            {importing ? 'Mengimpor...' : 'Impor Excel / CSV'}
          </button>

          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#047857] bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Ekspor Excel
          </button>

          <span className="hidden sm:inline-block w-px h-5 bg-slate-200 mx-1" />

          <button
            type="button"
            onClick={() =>
              exportRekapPerTahunPDF({
                rows: rekapPerTahunRows,
                insights: autoInsights,
                jurusanFilter: jurusanLabel,
                endCode: targetCodes[targetCodes.length - 1] ?? '2027',
                masterInfo: pdfMasterInfo,
              })
            }
            disabled={cumulativeTotal === 0 && perJurusanSummary.grandPendaftar === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#B45309] hover:bg-amber-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileDown className="w-3.5 h-3.5" />
            PDF Rekap Per Tahun
          </button>

          <button
            type="button"
            onClick={() =>
              exportPerkembangan3TahunPDF({
                yearLabels: perkembangan.kelas1.yearLabels,
                yearCodes: perkembangan.kelas1.yearCodes,
                perJurusanRows: perJurusanPdfRows,
                kelas1Rows: perkembangan.kelas1.rows.map((r) => ({
                  ...r,
                  kodeJurusan: r.kind === 'total' ? '-' : getKodeJurusan(r.jurusan),
                  pendaftarDisplay: getRowPendaftarDisplay(perkembangan.kelas1, r),
                })),
                kelas2Rows: perkembangan.kelas2.rows.map((r) => ({
                  ...r,
                  kodeJurusan: r.kind === 'total' ? '-' : getKodeJurusan(r.jurusan),
                  pendaftarDisplay: getRowPendaftarDisplay(perkembangan.kelas2, r),
                })),
                kelas3Rows: perkembangan.kelas3.rows.map((r) => ({
                  ...r,
                  kodeJurusan: r.kind === 'total' ? '-' : getKodeJurusan(r.jurusan),
                  pendaftarDisplay: getRowPendaftarDisplay(perkembangan.kelas3, r),
                })),
                grandTotals: perkembangan.grandTotals,
                kelas1ModeLabel,
                jurusanFilter: jurusanLabel,
                masterInfo: pdfMasterInfo,
              })
            }
            disabled={students.length === 0 && Object.keys(overridesMap).length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileDown className="w-3.5 h-3.5" />
            PDF Perkembangan (F4)
          </button>

          <button
            type="button"
            onClick={() =>
              exportDashboard3TahunPDF({
                rows: yearMetrics,
                jurusanFilter: jurusanLabel,
                masterInfo: pdfMasterInfo,
              })
            }
            disabled={cumulativeTotal === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1E40AF] hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileDown className="w-3.5 h-3.5" />
            PDF Ringkasan
          </button>
        </div>
      </section>

      {/* Filter Jurusan Bar */}
      <section className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg" role="group" aria-label="Filter Jurusan 3 Tahun">
          <button
            type="button"
            onClick={() => setJurusanFilter('ALL')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              jurusanFilter === 'ALL'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Semua Jurusan
          </button>
          {JURUSAN_OPTIONS.map((j) => (
            <button
              key={j.code}
              type="button"
              onClick={() => setJurusanFilter(j.code)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                jurusanFilter === j.code
                  ? 'bg-white text-[#1E40AF] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {j.code}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
          {yearMetrics.map((m) => (
            <span
              key={m.tahunCode}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border font-medium ${
                m.source === 'live'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : m.source === 'snapshot'
                    ? 'bg-blue-50 border-blue-200 text-blue-800'
                    : 'bg-slate-50 border-slate-200 text-slate-500'
              }`}
            >
              <span className="font-mono font-bold">{m.tahunLabel}</span>
              <span>· {m.source === 'live' ? 'Data Aktif' : m.source === 'snapshot' ? 'Snapshot' : 'Kosong'}</span>
            </span>
          ))}
        </div>
      </section>

      {/* Honest Data Availability Notices */}
      {(emptyYears.length > 0 || hasSnapshotWithFilter) && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs text-amber-950 flex items-start gap-2.5">
          <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            {emptyYears.length > 0 && (
              <p>
                Belum ada data siswa atau snapshot pada tahun ajaran{' '}
                <strong>{emptyYears.map((y) => y.tahunLabel).join(', ')}</strong>. Tambahkan tab
                tahun ajaran di Buku Induk atau simpan snapshot tahunan agar perbandingan 3 tahun
                terisi penuh.
              </p>
            )}
            {hasSnapshotWithFilter && (
              <p>
                Sebagian tahun hanya bersumber dari <strong>Snapshot Arsip</strong> sehingga saat
                difilter per jurusan hanya menampilkan total siswa jurusan tersebut (rincian
                L/P, tingkat, dan status hanya tersedia untuk tahun dengan data aktif).
              </p>
            )}
          </div>
        </div>
      )}

      {/* Perkembangan Data Siswa 3 Tahun Terakhir Berdasarkan Penerimaan Siswa Baru */}
      <section className="space-y-4">
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Perkembangan Data Siswa 3 Tahun Terakhir Berdasarkan Penerimaan Siswa Baru
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Urutan jurusan: <strong>DKV, KPR, TSM</strong> beserta rombel, siswa laki-laki (L), perempuan (P), dan jumlah keseluruhan untuk Kelas 1 (Siswa Baru), Kelas 2, dan Kelas 3.
            </p>
          </div>
          <div
            className="inline-flex items-center p-1 bg-slate-100 rounded-lg shrink-0"
            role="group"
            aria-label="Sumber Hitung Siswa Baru Kelas 1"
          >
            <button
              type="button"
              onClick={() => setKelas1Mode('all_k1')}
              className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                kelas1Mode === 'all_k1'
                  ? 'bg-white text-[#1E40AF] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Semua Kelas 1 (X)
            </button>
            <button
              type="button"
              onClick={() => setKelas1Mode('diterima_only')}
              className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                kelas1Mode === 'diterima_only'
                  ? 'bg-white text-[#1E40AF] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Hanya DITERIMA SEKOLAH
            </button>
          </div>
        </div>

        {/* Ringkasan Per Jurusan: Jumlah Pendaftar, Jum. Siswa, dan Jumlah Rombel */}
        <div className="bg-white border border-slate-300 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-amber-50/70">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Rekapitulasi Jumlah Pendaftar, Jum. Siswa &amp; Jumlah Rombel Per Jurusan
              </h3>
              <p className="text-[11px] text-slate-600 mt-0.5">
                {isEditingPendaftar
                  ? 'Mode Ubah aktif: koreksi angka Pendaftar per jurusan & tahun, lalu klik "Simpan Perubahan" atau "Batal".'
                  : 'Gunakan tombol "Ubah / Edit" untuk mengoreksi input secara manual, atau "Impor Excel / CSV" di atas agar tidak mengisi satu per satu.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {!isEditingPendaftar ? (
                <>
                  {undoMap && (
                    <button
                      type="button"
                      onClick={() => void handleUndo()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors cursor-pointer"
                    >
                      <Undo2 className="w-3.5 h-3.5" />
                      Urungkan
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleStartEdit}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#B45309] hover:bg-amber-800 rounded-lg transition-colors cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Ubah / Edit
                  </button>
                </>
              ) : (
                <>
                  {pendingEditCount > 0 && (
                    <span className="text-[11px] font-semibold text-[#B45309] mr-1">
                      {pendingEditCount} perubahan belum disimpan
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={handleResetDraftsToAuto}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors cursor-pointer"
                    title="Kosongkan semua angka manual agar otomatis mengikuti Kelas 1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset Otomatis
                  </button>
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={pendaftarSaving}
                    onClick={() => void handleSaveAllEdits()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#047857] hover:bg-emerald-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {pendaftarSaving ? 'Menyimpan...' : 'Simpan Perubahan'}
                  </button>
                </>
              )}
            </div>
          </div>

          {pendaftarNotice && (
            <div
              className={`px-4 py-2 text-xs flex items-center justify-between gap-2 border-b ${
                pendaftarNotice.tone === 'err'
                  ? 'bg-red-50 border-red-200 text-red-800'
                  : pendaftarNotice.tone === 'warn'
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}
            >
              <span className="inline-flex items-center gap-1.5 font-medium">
                {pendaftarNotice.tone === 'ok' && <Check className="w-3.5 h-3.5 shrink-0" />}
                {pendaftarNotice.text}
              </span>
              <button
                type="button"
                onClick={() => setPendaftarNotice(null)}
                className="opacity-70 hover:opacity-100 cursor-pointer"
                aria-label="Tutup pemberitahuan"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse min-w-[880px]">
              <thead>
                <tr className="bg-[#B45309] text-white">
                  <th
                    rowSpan={2}
                    className="px-2.5 py-2 text-center font-bold border-r border-amber-900/30 w-20 whitespace-nowrap"
                  >
                    Kode
                    <div className="text-[10px] font-normal text-amber-100">Jurusan</div>
                  </th>
                  <th
                    rowSpan={2}
                    className="px-3 py-2 text-left font-bold border-r border-amber-900/30 w-48"
                  >
                    Jurusan
                  </th>
                  <th
                    rowSpan={2}
                    className="px-3 py-2 text-center font-bold border-r border-amber-900/30 w-32"
                  >
                    Jumlah Pendaftar
                    <div className="text-[10px] font-normal text-amber-100">Total 3 Tahun</div>
                  </th>
                  {perkembangan.kelas1.yearLabels.map((lbl, idx) => (
                    <th
                      key={perkembangan.kelas1.yearCodes[idx]}
                      colSpan={3}
                      className="px-2 py-1.5 text-center font-bold border-r last:border-r-0 border-amber-900/30 border-b border-b-white/25"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenYearInduk(perkembangan.kelas1.yearCodes[idx])}
                        className="hover:underline cursor-pointer font-mono"
                        title={`Buka Buku Induk ${lbl}`}
                      >
                        {lbl}
                      </button>
                    </th>
                  ))}
                </tr>
                <tr className="bg-[#B45309] text-white/95 text-[11px]">
                  {perkembangan.kelas1.yearCodes.map((code) => (
                    <FragmentPerJurusanSubCols key={code} />
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {perJurusanSummary.rows.map((r) => (
                  <tr key={r.jurusan} className="hover:bg-amber-50/40 h-12">
                    <td className="px-2.5 py-1.5 text-center font-mono tabular-nums font-bold text-[#B45309] border-r border-slate-200 whitespace-nowrap">
                      {r.kodeJurusan}
                    </td>
                    <td className="px-3 py-1.5 border-r border-slate-200 font-bold text-slate-900 whitespace-nowrap">
                      <div>{r.jurusan}</div>
                      <div className="text-[10px] font-normal text-slate-500">{r.name}</div>
                    </td>
                    <td className="px-3 text-center font-mono tabular-nums font-bold text-[#B45309] border-r border-slate-200 whitespace-nowrap">
                      {r.totalPendaftar} org
                    </td>
                    {r.cells.map((c) => {
                      const draftVal = pendaftarDrafts[c.key];
                      const displayVal = isEditingPendaftar
                        ? (draftVal ?? String(c.pendaftar))
                        : String(c.pendaftar);
                      return (
                        <FragmentPerJurusanCells
                          key={c.key}
                          editing={isEditingPendaftar}
                          inputVal={displayVal}
                          isManual={c.isManual}
                          ariaLabel={`Jumlah pendaftar ${r.jurusan} ${formatYearLabel(c.tahunCode)}`}
                          onChange={(val) =>
                            setPendaftarDrafts((prev) => ({
                              ...prev,
                              [c.key]: val,
                            }))
                          }
                          jumSiswa={c.jumSiswa}
                          jumRombel={c.jumRombel}
                        />
                      );
                    })}
                  </tr>
                ))}
                <tr className="bg-[#FEF3C7] font-bold text-slate-950 h-10 border-t-2 border-slate-400">
                  <td colSpan={2} className="px-3 border-r border-slate-300 whitespace-nowrap">
                    TOTAL KESELURUHAN
                  </td>
                  <td className="px-3 text-center font-mono tabular-nums text-[#B45309] border-r border-slate-300 whitespace-nowrap">
                    {perJurusanSummary.grandPendaftar} org
                  </td>
                  {perJurusanSummary.totalsPerYear.map((c) => (
                    <FragmentPerJurusanTotalCells
                      key={c.tahunCode}
                      pendaftar={c.pendaftar}
                      jumSiswa={c.jumSiswa}
                      jumRombel={c.jumRombel}
                    />
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Table A: Kelas 1 (Siswa Baru) */}
        {renderPerkembanganTable(perkembangan.kelas1, 'bg-[#1E40AF]')}

        {/* Table B: Kelas 2 */}
        {renderPerkembanganTable(perkembangan.kelas2, 'bg-[#0F766E]')}

        {/* Table C: Kelas 3 */}
        {renderPerkembanganTable(perkembangan.kelas3, 'bg-slate-700')}

        {/* Grand Total Keseluruhan Strip */}
        <div className="bg-slate-900 text-white rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse min-w-[820px]">
              <thead>
                <tr className="text-slate-300 text-[11px] border-b border-slate-700">
                  <th rowSpan={2} className="px-4 py-2 text-left font-bold text-white w-80">
                    TOTAL KESELURUHAN (KELAS 1 + KELAS 2 + KELAS 3)
                  </th>
                  {perkembangan.kelas1.yearLabels.map((lbl) => (
                    <th key={lbl} colSpan={4} className="px-2 py-1.5 text-center font-mono font-bold text-white border-l border-slate-700">
                      {lbl}
                    </th>
                  ))}
                </tr>
                <tr className="text-[10px] text-slate-300 border-b border-slate-700">
                  {perkembangan.kelas1.yearCodes.map((code) => (
                    <FragmentSubColsDark key={code} />
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr className="h-11 font-mono tabular-nums font-bold text-sm">
                  <td className="px-4 font-sans text-xs text-slate-200">
                    Jum. Siswa, Jumlah Rombel, Laki-laki &amp; Perempuan
                  </td>
                  {perkembangan.grandTotals.map((c) => (
                    <FragmentCellsDark key={c.tahunCode} cell={c} />
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Dedicated Rekapan Per Tahun + Automated Insights */}
      <section className="space-y-4">
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Rekapan Per Tahun &amp; Evaluasi Sekolah
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Ringkasan tahunan lengkap: Pendaftar, rasio penerimaan, rombel, rata-rata siswa per rombel (standar Master Data ≤ {maxSiswaPerRombel}), serta tombol simpan arsip Snapshot dan koreksi data Buku Induk.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              exportRekapPerTahunPDF({
                rows: rekapPerTahunRows,
                insights: autoInsights,
                jurusanFilter: jurusanLabel,
                endCode: targetCodes[targetCodes.length - 1] ?? '2027',
                masterInfo: pdfMasterInfo,
              })
            }
            disabled={cumulativeTotal === 0 && perJurusanSummary.grandPendaftar === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#B45309] hover:bg-amber-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            <FileDown className="w-3.5 h-3.5" />
            PDF Rekap Per Tahun
          </button>
        </div>

        {/* 3 Annual Summary Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {rekapPerTahunRows.map((row, idx) => {
            const metric = yearMetrics[idx];
            const isOvercrowded =
              row.totalRombel > 0 && row.total / row.totalRombel > maxSiswaPerRombel;
            const pctL = row.total > 0 ? Math.round((row.lCount / row.total) * 100) : 0;
            const pctP = row.total > 0 ? 100 - pctL : 0;
            return (
              <div
                key={row.tahunCode}
                className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-lg font-bold font-mono text-slate-900">
                      {row.tahunLabel}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {row.yoyLabel}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold border whitespace-nowrap ${
                      metric.source === 'live'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : metric.source === 'snapshot'
                          ? 'bg-blue-50 border-blue-200 text-blue-800'
                          : 'bg-slate-50 border-slate-200 text-slate-500'
                    }`}
                  >
                    {row.sourceLabel}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="bg-amber-50/70 border border-amber-200/80 rounded-lg p-2.5">
                    <div className="text-[10px] text-amber-800 font-medium">Jml. Pendaftar</div>
                    <div className="text-lg font-bold font-mono tabular-nums text-[#B45309]">
                      {row.pendaftar}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {row.pendaftarSource} · Terima {row.rasioTerima}
                    </div>
                  </div>
                  <div className="bg-blue-50/70 border border-blue-200/80 rounded-lg p-2.5">
                    <div className="text-[10px] text-blue-800 font-medium">Jum. Siswa</div>
                    <div className="text-lg font-bold font-mono tabular-nums text-[#1E40AF]">
                      {row.total}
                    </div>
                    <div
                      className={`text-[10px] font-medium ${
                        isOvercrowded ? 'text-red-700' : 'text-slate-500'
                      }`}
                    >
                      {row.totalRombel} rbl · {row.rataPerRombel}/rbl
                    </div>
                  </div>
                </div>

                {/* Gender proportion bar */}
                <div>
                  <div className="flex items-center justify-between text-[11px] text-slate-600 mb-1">
                    <span>L: <strong className="font-mono">{row.lCount}</strong> ({pctL}%)</span>
                    <span>P: <strong className="font-mono">{row.pCount}</strong> ({pctP}%)</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden flex">
                    <div
                      className="bg-[#1E40AF] h-full transition-all"
                      style={{ width: `${pctL}%` }}
                    />
                    <div
                      className="bg-[#D97706] h-full transition-all"
                      style={{ width: `${pctP}%` }}
                    />
                  </div>
                </div>

                {/* Majors & Status pills */}
                <div className="grid grid-cols-3 gap-1.5 text-center text-[11px] font-mono tabular-nums">
                  <div className="bg-slate-50 border border-slate-200 rounded py-1">
                    <div className="text-[9px] font-sans text-slate-500">DKV</div>
                    <div className="font-bold text-slate-900">{row.dkv}</div>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded py-1">
                    <div className="text-[9px] font-sans text-slate-500">KPR</div>
                    <div className="font-bold text-slate-900">{row.kpr}</div>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded py-1">
                    <div className="text-[9px] font-sans text-slate-500">TSM</div>
                    <div className="font-bold text-slate-900">{row.tsm}</div>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1 border-t border-slate-100">
                  <span>Kls 1: <strong>{row.k1}</strong> · Kls 2: <strong>{row.k2}</strong> · Kls 3: <strong>{row.k3}</strong></span>
                  <span>SMK {row.smk} · SANTRI {row.santri}</span>
                </div>

                {/* Card actions: Edit in Induk / Save Snapshot */}
                <div className="flex items-center gap-2 pt-1 mt-auto">
                  <button
                    type="button"
                    onClick={() => onOpenYearInduk(row.tahunCode)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold text-[#1E40AF] bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" />
                    Edit di Buku Induk
                  </button>
                  {onSaveSnapshot && metric.source === 'live' && (
                    <button
                      type="button"
                      disabled={savingSnapshotYear === row.tahunCode}
                      onClick={async () => {
                        setSavingSnapshotYear(row.tahunCode);
                        try {
                          await onSaveSnapshot(row.tahunCode);
                        } finally {
                          setSavingSnapshotYear(null);
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-[#0F766E] bg-teal-50 hover:bg-teal-100 border border-teal-200 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                      title="Arsipkan Snapshot tahunan ini"
                    >
                      <Archive className="w-3 h-3" />
                      {savingSnapshotYear === row.tahunCode ? 'Menyimpan...' : 'Snapshot'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Complete Compact Annual Table */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse min-w-[920px]">
              <thead>
                <tr className="bg-slate-800 text-white h-10 text-[11px]">
                  <th className="px-3 text-left font-bold">Tahun Pelajaran</th>
                  <th className="px-2 text-center font-bold">Jml. Pendaftar</th>
                  <th className="px-2 text-center font-semibold">Kls 1 (X)</th>
                  <th className="px-2 text-center font-semibold">Rasio Terima</th>
                  <th className="px-2 text-center font-semibold">Kls 2 (XI)</th>
                  <th className="px-2 text-center font-semibold">Kls 3 (XII)</th>
                  <th className="px-2 text-center font-bold bg-[#1E40AF]">Jum. Siswa</th>
                  <th className="px-2 text-center font-bold">Jml. Rombel</th>
                  <th className="px-2 text-center font-semibold">Rata²/Rbl</th>
                  <th className="px-2 text-center font-semibold">L</th>
                  <th className="px-2 text-center font-semibold">P</th>
                  <th className="px-2 text-center font-semibold">DKV</th>
                  <th className="px-2 text-center font-semibold">KPR</th>
                  <th className="px-2 text-center font-semibold">TSM</th>
                  <th className="px-3 text-center font-semibold">Pertumbuhan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {rekapPerTahunRows.map((r) => {
                  const overcrowded = r.totalRombel > 0 && r.total / r.totalRombel > maxSiswaPerRombel;
                  return (
                    <tr key={r.tahunCode} className="h-10 hover:bg-slate-50 font-mono tabular-nums">
                      <td className="px-3 font-bold text-slate-900 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onOpenYearInduk(r.tahunCode)}
                          className="hover:underline text-[#1E40AF] cursor-pointer"
                        >
                          {r.tahunLabel}
                        </button>
                      </td>
                      <td className="px-2 text-center font-semibold text-[#B45309]">
                        {r.pendaftar}
                        <span className="font-sans text-[9px] text-slate-400 ml-1">
                          {r.pendaftarSource === 'Manual' ? '(M)' : '(O)'}
                        </span>
                      </td>
                      <td className="px-2 text-center">{r.k1}</td>
                      <td className="px-2 text-center text-slate-600">{r.rasioTerima}</td>
                      <td className="px-2 text-center">{r.k2}</td>
                      <td className="px-2 text-center">{r.k3}</td>
                      <td className="px-2 text-center font-bold text-[#1E40AF] bg-blue-50/50">{r.total}</td>
                      <td className="px-2 text-center font-bold">{r.totalRombel}</td>
                      <td
                        className={`px-2 text-center font-semibold ${
                          overcrowded ? 'text-red-700' : 'text-slate-700'
                        }`}
                      >
                        {r.rataPerRombel}
                      </td>
                      <td className="px-2 text-center">{r.lCount}</td>
                      <td className="px-2 text-center">{r.pCount}</td>
                      <td className="px-2 text-center">{r.dkv}</td>
                      <td className="px-2 text-center">{r.kpr}</td>
                      <td className="px-2 text-center">{r.tsm}</td>
                      <td className="px-3 text-center font-sans text-[11px] font-medium text-slate-700 whitespace-nowrap">
                        {r.yoyLabel}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-2 bg-slate-50 border-t border-slate-200 text-[10px] text-slate-500">
            Keterangan: (M) = Input Manual Pendaftar, (O) = Hitung Otomatis Kelas 1. Standar ideal Master Data ≤ {maxSiswaPerRombel} siswa per rombel.
          </div>
        </div>

        {/* Evaluasi & Rekomendasi Otomatis */}
        <div className="bg-amber-50/80 border border-amber-200 rounded-xl p-4 flex items-start gap-3">
          <Lightbulb className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" />
          <div className="space-y-1.5 min-w-0">
            <h3 className="text-xs font-bold text-amber-950">
              Evaluasi &amp; Rekomendasi Otomatis (Berdasarkan Data Aktif)
            </h3>
            <ul className="space-y-1 text-xs text-amber-950/90 list-disc pl-4">
              {autoInsights.map((note, idx) => (
                <li key={idx}>{note}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Top KPI Strip */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-2 lg:grid-cols-5 gap-x-6 gap-y-4">
        <div>
          <div className="text-xs text-slate-500">Siswa {latest.tahunLabel}</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {latest.total}
          </div>
          <div
            className={`mt-1 inline-flex items-center gap-1 text-[11px] font-semibold ${
              prevYear.source === 'empty'
                ? 'text-slate-500'
                : yoy.diff > 0
                  ? 'text-[#047857]'
                  : yoy.diff < 0
                    ? 'text-red-700'
                    : 'text-slate-600'
            }`}
          >
            {prevYear.source === 'empty' ? (
              <Minus className="w-3 h-3" />
            ) : yoy.diff > 0 ? (
              <ArrowUpRight className="w-3.5 h-3.5" />
            ) : yoy.diff < 0 ? (
              <ArrowDownRight className="w-3.5 h-3.5" />
            ) : (
              <Minus className="w-3 h-3" />
            )}
            <span>{yoy.label}</span>
          </div>
        </div>

        <div>
          <div className="text-xs text-slate-500">Total Kumulatif 3 Tahun</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#1E40AF] mt-1">
            {cumulativeTotal}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Akumulasi {yearMetrics[0].tahunLabel}–{yearMetrics[2].tahunLabel}
          </div>
        </div>

        <div>
          <div className="text-xs text-slate-500">Laki-laki / Perempuan ({latest.tahunLabel})</div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1.5">
            {latest.lCount} <span className="text-slate-400 font-normal">/</span> {latest.pCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {latest.total > 0
              ? `${Math.round((latest.lCount / latest.total) * 100)}% L · ${Math.round((latest.pCount / latest.total) * 100)}% P`
              : 'Belum ada data'}
          </div>
        </div>

        <div>
          <div className="text-xs text-slate-500">Status SMK + SANTRI</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#047857] mt-1">
            {latestActiveCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            SMK {latest.smk} · SANTRI {latest.santri} ({latest.tahunLabel})
          </div>
        </div>

        <div>
          <div className="text-xs text-slate-500">Mutasi 3 Tahun</div>
          <div className="text-xl font-bold font-mono tabular-nums mt-1.5">
            <span className="text-blue-700">+{cumulativeDiterima}</span>{' '}
            <span className="text-slate-400 font-normal">/</span>{' '}
            <span className="text-amber-700">-{cumulativePindah}</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Diterima / Pindah Sekolah
          </div>
        </div>
      </section>

      {/* Interactive Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-sm font-bold text-slate-900 mb-0.5">
            Tren Total Siswa &amp; Jenis Kelamin (3 Tahun)
          </h2>
          <p className="text-xs text-slate-500 mb-4">{jurusanLabel}</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trendChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="tahun" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Total Siswa" fill="#1E40AF" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Laki-laki (L)" fill="#0F766E" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Perempuan (P)" fill="#D97706" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-sm font-bold text-slate-900 mb-0.5">
            Perbandingan Siswa per Jurusan (3 Tahun)
          </h2>
          <p className="text-xs text-slate-500 mb-4">DKV, KPR, dan TSM</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={jurusanChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="tahun" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="DKV" fill="#0F766E" radius={[4, 4, 0, 0]} />
                <Bar dataKey="KPR" fill="#B45309" radius={[4, 4, 0, 0]} />
                <Bar dataKey="TSM" fill="#1E40AF" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-sm font-bold text-slate-900 mb-0.5">
            Komposisi Tingkat Kelas (3 Tahun)
          </h2>
          <p className="text-xs text-slate-500 mb-4">Kelas 1 (X), Kelas 2 (XI), Kelas 3 (XII)</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={tingkatChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="tahun" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Kelas 1 (X)" fill="#2563EB" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Kelas 2 (XI)" fill="#0D9488" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Kelas 3 (XII)" fill="#64748B" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-sm font-bold text-slate-900 mb-0.5">
            Tren Keterangan Status Akhir (3 Tahun)
          </h2>
          <p className="text-xs text-slate-500 mb-4">SMK, SANTRI, PINDAH, DITERIMA</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="tahun" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="SMK" fill="#047857" radius={[4, 4, 0, 0]} />
                <Bar dataKey="SANTRI" fill="#0F766E" radius={[4, 4, 0, 0]} />
                <Bar dataKey="PINDAH" fill="#D97706" radius={[4, 4, 0, 0]} />
                <Bar dataKey="DITERIMA" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Comparative Matrix Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Tabel Perbandingan Data Siswa 3 Tahun Terakhir
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Klik tahun ajaran untuk membuka langsung lembar Buku Induk tahun tersebut.
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse min-w-[640px]">
            <thead>
              <tr className="bg-[#3760AC] text-white h-12">
                <th className="px-4 text-left font-bold w-64">Indikator</th>
                {yearMetrics.map((m) => (
                  <th key={m.tahunCode} className="px-3 text-center font-bold">
                    <button
                      type="button"
                      onClick={() => onOpenYearInduk(m.tahunCode)}
                      className="inline-flex items-center gap-1 hover:underline cursor-pointer"
                      title={`Buka Buku Induk ${m.tahunLabel}`}
                    >
                      <span className="font-mono">{m.tahunLabel}</span>
                      <ArrowRight className="w-3 h-3 opacity-80" />
                    </button>
                    <div className="text-[10px] font-normal text-blue-100 mt-0.5">
                      {m.sourceLabel}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              <tr className="h-10 bg-blue-50/70 font-bold text-slate-900">
                <td className="px-4">Total Siswa</td>
                {yearMetrics.map((m) => (
                  <td key={m.tahunCode} className="px-3 text-center font-mono tabular-nums text-sm">
                    {m.total}
                  </td>
                ))}
              </tr>
              <tr className="h-9">
                <td className="px-4 text-slate-600">Pertumbuhan vs Tahun Sebelumnya</td>
                {yearMetrics.map((m, idx) => {
                  const prev = idx > 0 ? yearMetrics[idx - 1] : null;
                  if (!prev || prev.source === 'empty' || m.source === 'empty') {
                    return (
                      <td key={m.tahunCode} className="px-3 text-center text-slate-400">
                        -
                      </td>
                    );
                  }
                  const d = formatDelta(m.total, prev.total);
                  return (
                    <td
                      key={m.tahunCode}
                      className={`px-3 text-center font-mono tabular-nums font-semibold ${
                        d.diff > 0
                          ? 'text-[#047857]'
                          : d.diff < 0
                            ? 'text-red-700'
                            : 'text-slate-600'
                      }`}
                    >
                      {d.label}
                    </td>
                  );
                })}
              </tr>
              <tr className="h-9 hover:bg-slate-50">
                <td className="px-4 text-slate-700">Laki-laki (L)</td>
                {yearMetrics.map((m) => (
                  <td key={m.tahunCode} className="px-3 text-center font-mono tabular-nums">
                    {m.lCount}
                  </td>
                ))}
              </tr>
              <tr className="h-9 hover:bg-slate-50">
                <td className="px-4 text-slate-700">Perempuan (P)</td>
                {yearMetrics.map((m) => (
                  <td key={m.tahunCode} className="px-3 text-center font-mono tabular-nums">
                    {m.pCount}
                  </td>
                ))}
              </tr>
              <tr className="h-9 bg-slate-50/70">
                <td className="px-4 font-semibold text-slate-800">Jurusan DKV</td>
                {yearMetrics.map((m) => (
                  <td key={m.tahunCode} className="px-3 text-center font-mono tabular-nums">
                    {m.dkv}
                  </td>
                ))}
              </tr>
              <tr className="h-9 bg-slate-50/70">
                <td className="px-4 font-semibold text-slate-800">Jurusan KPR</td>
                {yearMetrics.map((m) => (
                  <td key={m.tahunCode} className="px-3 text-center font-mono tabular-nums">
                    {m.kpr}
                  </td>
                ))}
              </tr>
              <tr className="h-9 bg-slate-50/70">
                <td className="px-4 font-semibold text-slate-800">Jurusan TSM</td>
                {yearMetrics.map((m) => (
                  <td key={m.tahunCode} className="px-3 text-center font-mono tabular-nums">
                    {m.tsm}
                  </td>
                ))}
              </tr>
              <tr className="h-9 hover:bg-slate-50">
                <td className="px-4 text-slate-700">Kelas 1 (X)</td>
                {yearMetrics.map((m) => (
                  <td key={m.tahunCode} className="px-3 text-center font-mono tabular-nums">
                    {m.k1}
                  </td>
                ))}
              </tr>
              <tr className="h-9 hover:bg-slate-50">
                <td className="px-4 text-slate-700">Kelas 2 (XI)</td>
                {yearMetrics.map((m) => (
                  <td key={m.tahunCode} className="px-3 text-center font-mono tabular-nums">
                    {m.k2}
                  </td>
                ))}
              </tr>
              <tr className="h-9 hover:bg-slate-50">
                <td className="px-4 text-slate-700">Kelas 3 (XII)</td>
                {yearMetrics.map((m) => (
                  <td key={m.tahunCode} className="px-3 text-center font-mono tabular-nums">
                    {m.k3}
                  </td>
                ))}
              </tr>
              <tr className="h-9 hover:bg-slate-50">
                <td className="px-4 font-semibold text-[#047857]">Status SMK</td>
                {yearMetrics.map((m) => (
                  <td key={m.tahunCode} className="px-3 text-center font-mono tabular-nums text-[#047857] font-semibold">
                    {m.smk}
                  </td>
                ))}
              </tr>
              <tr className="h-9 hover:bg-slate-50">
                <td className="px-4 font-semibold text-teal-700">Status SANTRI</td>
                {yearMetrics.map((m) => (
                  <td key={m.tahunCode} className="px-3 text-center font-mono tabular-nums text-teal-700 font-semibold">
                    {m.santri}
                  </td>
                ))}
              </tr>
              <tr className="h-9 hover:bg-slate-50">
                <td className="px-4 font-semibold text-amber-700">PINDAH SEKOLAH</td>
                {yearMetrics.map((m) => (
                  <td key={m.tahunCode} className="px-3 text-center font-mono tabular-nums text-amber-700 font-semibold">
                    {m.pindah}
                  </td>
                ))}
              </tr>
              <tr className="h-9 hover:bg-slate-50">
                <td className="px-4 font-semibold text-blue-700">DITERIMA SEKOLAH</td>
                {yearMetrics.map((m) => (
                  <td key={m.tahunCode} className="px-3 text-center font-mono tabular-nums text-blue-700 font-semibold">
                    {m.diterima}
                  </td>
                ))}
              </tr>
              <tr className="h-9 hover:bg-slate-50">
                <td className="px-4 text-slate-500">0 (Belum Ditetapkan)</td>
                {yearMetrics.map((m) => (
                  <td key={m.tahunCode} className="px-3 text-center font-mono tabular-nums text-slate-500">
                    {m.belum}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function FragmentPerJurusanSubCols() {
  return (
    <>
      <th className="px-1.5 py-1 text-center font-semibold border-r border-white/15 w-20" title="Jumlah Pendaftar">
        Pendaftar
      </th>
      <th className="px-1.5 py-1 text-center font-bold border-r border-white/15 w-20" title="Jumlah Siswa">
        Jum. Siswa
      </th>
      <th className="px-1.5 py-1 text-center font-semibold border-r last:border-r-0 border-amber-900/30 w-20" title="Jumlah Rombel">
        Jml. Rombel
      </th>
    </>
  );
}

function FragmentPerJurusanCells({
  editing,
  inputVal,
  isManual,
  ariaLabel,
  onChange,
  jumSiswa,
  jumRombel,
}: {
  editing: boolean;
  inputVal: string;
  isManual: boolean;
  ariaLabel: string;
  onChange: (val: string) => void;
  jumSiswa: number;
  jumRombel: number;
}) {
  return (
    <>
      <td className="px-1.5 py-1 text-center border-r border-slate-200">
        {editing ? (
          <input
            type="text"
            inputMode="numeric"
            aria-label={ariaLabel}
            value={inputVal}
            onChange={(e) => onChange(e.target.value.replace(/[^0-9]/g, '').slice(0, 5))}
            placeholder="oto"
            title="Ketik jumlah pendaftar (kosongkan untuk otomatis mengikuti Kelas 1)"
            className="w-16 text-center font-mono tabular-nums rounded px-1.5 py-1 border border-amber-400 bg-white text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-[#B45309]"
          />
        ) : (
          <div className="flex flex-col items-center justify-center leading-tight">
            <span
              className={`font-mono tabular-nums ${
                isManual ? 'font-bold text-[#B45309]' : 'font-semibold text-slate-700'
              }`}
            >
              {inputVal}
            </span>
            <span className="text-[9px] text-slate-400">
              {isManual ? 'manual' : 'otomatis'}
            </span>
          </div>
        )}
      </td>
      <td className="px-1.5 text-center font-mono tabular-nums font-bold text-[#1E40AF] border-r border-slate-200">
        {jumSiswa}
      </td>
      <td className="px-1.5 text-center font-mono tabular-nums font-semibold text-slate-700 border-r last:border-r-0 border-slate-300">
        {jumRombel}
      </td>
    </>
  );
}

function FragmentPerJurusanTotalCells({
  pendaftar,
  jumSiswa,
  jumRombel,
}: {
  pendaftar: number;
  jumSiswa: number;
  jumRombel: number;
}) {
  return (
    <>
      <td className="px-1.5 text-center font-mono tabular-nums text-[#B45309] border-r border-slate-300">
        {pendaftar}
      </td>
      <td className="px-1.5 text-center font-mono tabular-nums text-[#1E40AF] border-r border-slate-300">
        {jumSiswa}
      </td>
      <td className="px-1.5 text-center font-mono tabular-nums text-slate-900 border-r last:border-r-0 border-slate-400">
        {jumRombel}
      </td>
    </>
  );
}

function FragmentSubCols() {
  return (
    <>
      <th className="px-1.5 py-1 text-center font-bold border-r border-white/15 w-16" title="Jumlah Siswa">
        Jum. Siswa
      </th>
      <th className="px-1.5 py-1 text-center font-semibold border-r border-white/15 w-16" title="Jumlah Rombel">
        Jml. Rbl
      </th>
      <th className="px-1.5 py-1 text-center font-semibold border-r border-white/15 w-11" title="Laki-laki">
        L
      </th>
      <th className="px-1.5 py-1 text-center font-semibold border-r last:border-r-0 border-slate-900/25 w-11" title="Perempuan">
        P
      </th>
    </>
  );
}

function FragmentCells({
  cell,
  isTotal,
  editing = false,
  draft,
  rowLabel = '',
  onChangeField,
}: {
  cell: { rombelCount: number; lCount: number; pCount: number; total: number; isManual?: boolean };
  isTotal: boolean;
  editing?: boolean;
  draft?: { rombelCount: string; lCount: string; pCount: string; cleared?: boolean };
  rowLabel?: string;
  onChangeField?: (field: 'rombelCount' | 'lCount' | 'pCount', val: string) => void;
}) {
  if (editing && draft && onChangeField) {
    const liveTotal =
      draft.cleared
        ? 0
        : (parseInt(draft.lCount || '0', 10) || 0) + (parseInt(draft.pCount || '0', 10) || 0);
    return (
      <>
        <td
          className="px-1.5 text-center font-mono tabular-nums border-r border-slate-200 font-bold text-[#1E40AF] bg-blue-50/40"
          title="Dihitung otomatis dari L + P"
        >
          {draft.cleared ? 'oto' : liveTotal}
        </td>
        <td className="px-1 py-1 text-center border-r border-slate-200">
          <input
            type="text"
            inputMode="numeric"
            aria-label={`Jumlah rombel ${rowLabel}`}
            value={draft.rombelCount}
            placeholder="oto"
            onChange={(e) => onChangeField('rombelCount', e.target.value)}
            className="w-11 text-center font-mono tabular-nums rounded px-1 py-1 border border-slate-300 bg-white text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </td>
        <td className="px-1 py-1 text-center border-r border-slate-200">
          <input
            type="text"
            inputMode="numeric"
            aria-label={`Laki-laki ${rowLabel}`}
            value={draft.lCount}
            placeholder="oto"
            onChange={(e) => onChangeField('lCount', e.target.value)}
            className="w-12 text-center font-mono tabular-nums rounded px-1 py-1 border border-slate-300 bg-white text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </td>
        <td className="px-1 py-1 text-center border-r last:border-r-0 border-slate-300">
          <input
            type="text"
            inputMode="numeric"
            aria-label={`Perempuan ${rowLabel}`}
            value={draft.pCount}
            placeholder="oto"
            onChange={(e) => onChangeField('pCount', e.target.value)}
            className="w-12 text-center font-mono tabular-nums rounded px-1 py-1 border border-slate-300 bg-white text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </td>
      </>
    );
  }

  return (
    <>
      <td
        className={`px-1.5 text-center font-mono tabular-nums border-r border-slate-200 font-bold ${
          isTotal ? 'text-[#1E40AF] text-sm' : cell.isManual ? 'text-[#B45309]' : 'text-slate-900'
        }`}
      >
        <div>{cell.total}</div>
        {!isTotal && cell.isManual && (
          <div className="font-sans text-[8px] font-medium text-[#B45309] leading-none">
            manual
          </div>
        )}
      </td>
      <td className="px-1.5 text-center font-mono tabular-nums border-r border-slate-200 text-slate-700 font-semibold">
        {cell.rombelCount}
      </td>
      <td className="px-1.5 text-center font-mono tabular-nums border-r border-slate-200 text-slate-700">
        {cell.lCount}
      </td>
      <td className="px-1.5 text-center font-mono tabular-nums border-r last:border-r-0 border-slate-300 text-slate-700">
        {cell.pCount}
      </td>
    </>
  );
}

function FragmentSubColsDark() {
  return (
    <>
      <th className="px-1.5 py-1 text-center font-bold text-amber-300 border-l border-slate-700 w-16">Jum. Siswa</th>
      <th className="px-1.5 py-1 text-center font-semibold border-l border-slate-700/60 w-16">Jml. Rbl</th>
      <th className="px-1.5 py-1 text-center font-semibold border-l border-slate-700/60 w-11">L</th>
      <th className="px-1.5 py-1 text-center font-semibold border-l border-slate-700/60 w-11">P</th>
    </>
  );
}

function FragmentCellsDark({
  cell,
}: {
  cell: { rombelCount: number; lCount: number; pCount: number; total: number };
}) {
  return (
    <>
      <td className="px-1.5 text-center border-l border-slate-700 text-amber-300">{cell.total}</td>
      <td className="px-1.5 text-center border-l border-slate-700/60 text-slate-200">{cell.rombelCount}</td>
      <td className="px-1.5 text-center border-l border-slate-700/60 text-slate-200">{cell.lCount}</td>
      <td className="px-1.5 text-center border-l border-slate-700/60 text-slate-200">{cell.pCount}</td>
    </>
  );
}

