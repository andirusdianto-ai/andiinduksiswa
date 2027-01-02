import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { AlertTriangle, Check, Flag, Plus, X } from 'lucide-react';
import type {
  JenisKelamin,
  Jurusan,
  KeteranganStatus,
  Rombel,
  Student,
  Tingkat,
} from '../types/induk';
import {
  formatKelasCode,
  formatKelasTingkatJurusanLabel,
  formatNisin,
  getJurusanMeta,
  JURUSAN_OPTIONS,
  makeTingkatJurusanKey,
  ROMBEL_OPTIONS,
  STATUS_OPTIONS,
  TINGKAT_OPTIONS,
} from '../lib/constants';
import { findMatchingDuplicates } from '../lib/duplicates';
import {
  computeNumberingSummary,
  isHigherThanSequenceLast,
  parseNisinInput,
  parsePositiveInt,
} from '../lib/numbering';
import type { StudentFormInput } from '../lib/firestoreService';

export interface StudentPreset {
  tingkat: Tingkat;
  jurusan: Jurusan;
  rombel: Rombel;
  no?: number;
  noUrutSiswa?: string;
  kodeJurusan?: string;
  kompetensiDasar?: string;
}

interface StudentModalProps {
  open: boolean;
  tahunCode: string;
  nextNo: number;
  nextNoUrut: string;
  nextKodeJurusan: string;
  editingStudent: Student | null;
  preset?: StudentPreset | null;
  existingStudents: Student[];
  kompetensiOverrides?: Partial<Record<Jurusan, string>>;
  onClose: () => void;
  onSubmit: (input: StudentFormInput, editing: Student | null) => Promise<void>;
}

export function StudentModal({
  open,
  tahunCode,
  nextNo,
  nextNoUrut,
  nextKodeJurusan,
  editingStudent,
  preset,
  existingStudents,
  kompetensiOverrides,
  onClose,
  onSubmit,
}: StudentModalProps) {
  const [no, setNo] = useState(nextNo);
  const [namaLengkap, setNamaLengkap] = useState('');
  const [jk, setJk] = useState<JenisKelamin>('L');
  const [nisn, setNisn] = useState('');
  const [tingkat, setTingkat] = useState<Tingkat>(1);
  const [jurusan, setJurusan] = useState<Jurusan>('TSM');
  const [rombel, setRombel] = useState<Rombel>('I');
  const [noUrutSiswa, setNoUrutSiswa] = useState(nextNoUrut);
  const [kodeJurusan, setKodeJurusan] = useState(nextKodeJurusan);
  const [kompetensiDasar, setKompetensiDasar] = useState('017');
  const [directNisin, setDirectNisin] = useState('');
  const [autoFollowClass, setAutoFollowClass] = useState(true);
  const [keteranganAwal, setKeteranganAwal] = useState<KeteranganStatus>('SMK');
  const [keteranganAkhir, setKeteranganAkhir] = useState<KeteranganStatus>('SMK');
  const [catatan, setCatatan] = useState('');
  const [saving, setSaving] = useState(false);
  const [savingMode, setSavingMode] = useState<'close' | 'continue'>('close');
  const [error, setError] = useState<string | null>(null);
  const [lastSavedNotice, setLastSavedNotice] = useState<string | null>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const wasOpenRef = useRef(false);

  const numbering = useMemo(
    () => computeNumberingSummary(existingStudents),
    [existingStudents]
  );

  function getGroupKD(j: Jurusan, statKD?: string): string {
    return (
      statKD ||
      kompetensiOverrides?.[j] ||
      getJurusanMeta(j).defaultKompetensi
    );
  }

  useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      return;
    }
    if (wasOpenRef.current && !editingStudent) {
      // Avoid resetting typed fields if Firestore refreshes while user is adding a student
      return;
    }
    wasOpenRef.current = true;
    setError(null);
    setLastSavedNotice(null);
    setDirectNisin('');

    if (editingStudent) {
      setNo(editingStudent.no);
      setNamaLengkap(editingStudent.namaLengkap);
      setJk(editingStudent.jk);
      setNisn(editingStudent.nisn);
      setTingkat(editingStudent.tingkat);
      setJurusan(editingStudent.jurusan);
      setRombel(editingStudent.rombel);
      setNoUrutSiswa(editingStudent.noUrutSiswa);
      setKodeJurusan(editingStudent.kodeJurusan);
      setKompetensiDasar(editingStudent.kompetensiDasar);
      setKeteranganAwal(editingStudent.keteranganAwal);
      setKeteranganAkhir(editingStudent.keteranganAkhir);
      setCatatan(editingStudent.catatan || '');
      setAutoFollowClass(false);
    } else if (preset) {
      const grpStat = numbering.byTingkatJurusanMap.get(
        makeTingkatJurusanKey(preset.tingkat, preset.jurusan)
      );
      const kd =
        preset.kompetensiDasar ??
        getGroupKD(preset.jurusan, grpStat?.lastKompetensiDasar);
      setNo(preset.no ?? grpStat?.nextNo ?? nextNo);
      setNamaLengkap('');
      setJk('L');
      setNisn('');
      setTingkat(preset.tingkat);
      setJurusan(preset.jurusan);
      setRombel(preset.rombel);
      setNoUrutSiswa(preset.noUrutSiswa ?? grpStat?.nextNoUrut ?? nextNoUrut);
      setKodeJurusan(preset.kodeJurusan ?? grpStat?.nextKodeJurusan ?? nextKodeJurusan);
      setKompetensiDasar(kd);
      setKeteranganAwal('SMK');
      setKeteranganAkhir('SMK');
      setCatatan('');
      setAutoFollowClass(!(preset.noUrutSiswa || preset.kodeJurusan));
    } else {
      const defaultTingkat: Tingkat = 1;
      const defaultJurusan: Jurusan = 'DKV';
      const grpStat = numbering.byTingkatJurusanMap.get(
        makeTingkatJurusanKey(defaultTingkat, defaultJurusan)
      );
      setNo(grpStat?.nextNo ?? nextNo);
      setNamaLengkap('');
      setJk('L');
      setNisn('');
      setTingkat(defaultTingkat);
      setJurusan(defaultJurusan);
      setRombel('I');
      setNoUrutSiswa(grpStat?.nextNoUrut ?? nextNoUrut);
      setKodeJurusan(grpStat?.nextKodeJurusan ?? nextKodeJurusan);
      setKompetensiDasar(getGroupKD(defaultJurusan, grpStat?.lastKompetensiDasar));
      setKeteranganAwal('SMK');
      setKeteranganAkhir('SMK');
      setCatatan('');
      setAutoFollowClass(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editingStudent, preset]);

  if (!open) return null;

  function syncNumbersForGroup(nextTingkat: Tingkat, nextJurusan: Jurusan) {
    const stat = numbering.byTingkatJurusanMap.get(
      makeTingkatJurusanKey(nextTingkat, nextJurusan)
    );
    if (stat) {
      setNo(stat.nextNo);
      setNoUrutSiswa(stat.nextNoUrut);
      setKodeJurusan(stat.nextKodeJurusan);
      setKompetensiDasar(getGroupKD(nextJurusan, stat.lastKompetensiDasar));
    } else {
      setKompetensiDasar(getGroupKD(nextJurusan));
    }
    setDirectNisin('');
  }

  function handleTingkatChange(next: Tingkat) {
    setTingkat(next);
    if (!editingStudent && autoFollowClass) {
      syncNumbersForGroup(next, jurusan);
    }
  }

  function handleJurusanChange(next: Jurusan) {
    setJurusan(next);
    if (!editingStudent) {
      if (autoFollowClass) {
        syncNumbersForGroup(tingkat, next);
      } else {
        setKompetensiDasar(
          kompetensiOverrides?.[next] ?? getJurusanMeta(next).defaultKompetensi
        );
      }
    }
  }

  function handleDirectNisinChange(raw: string) {
    setDirectNisin(raw);
    const parsed = parseNisinInput(raw);
    if (!parsed) return;
    setAutoFollowClass(false);
    if (parsed.noUrutSiswa !== undefined) setNoUrutSiswa(parsed.noUrutSiswa);
    if (parsed.kodeJurusan !== undefined) setKodeJurusan(parsed.kodeJurusan);
    if (parsed.kompetensiDasar !== undefined) setKompetensiDasar(parsed.kompetensiDasar);
  }

  function nudgeNisinPlusOne() {
    setAutoFollowClass(false);
    const nextUrut = String(parsePositiveInt(noUrutSiswa) + 1);
    const nextKode = String(parsePositiveInt(kodeJurusan) + 1);
    setNoUrutSiswa(nextUrut);
    setKodeJurusan(nextKode);
    setDirectNisin('');
  }

  const previewKelas = formatKelasCode(jurusan, tingkat, rombel);
  const previewGroupLabel = formatKelasTingkatJurusanLabel(tingkat, jurusan);
  const previewNisin = formatNisin(noUrutSiswa, kodeJurusan, kompetensiDasar);
  const selectedGroupStat = numbering.byTingkatJurusanMap.get(
    makeTingkatJurusanKey(tingkat, jurusan)
  );

  const { nameMatches, nisnMatches, nisinMatches, noUrutMatches } = findMatchingDuplicates(
    existingStudents,
    namaLengkap,
    nisn,
    previewNisin,
    noUrutSiswa,
    editingStudent?.id
  );

  const isNewEndNisin =
    nisinMatches.length === 0 &&
    isHigherThanSequenceLast(noUrutSiswa, kodeJurusan, selectedGroupStat);

  const hasAnyWarning =
    nameMatches.length > 0 || nisnMatches.length > 0 || nisinMatches.length > 0;

  function applyGlobalNext() {
    setAutoFollowClass(false);
    setNo(numbering.globalNextNo);
    setNoUrutSiswa(numbering.globalNextNoUrut);
    setKodeJurusan(numbering.globalNextKodeJurusan);
    setKompetensiDasar(getGroupKD(jurusan));
    setDirectNisin('');
  }

  function applyGroupNext() {
    if (!selectedGroupStat) return;
    setAutoFollowClass(true);
    setNo(selectedGroupStat.nextNo);
    setNoUrutSiswa(selectedGroupStat.nextNoUrut);
    setKodeJurusan(selectedGroupStat.nextKodeJurusan);
    setKompetensiDasar(getGroupKD(jurusan, selectedGroupStat.lastKompetensiDasar));
    setDirectNisin('');
  }

  async function submitWithMode(mode: 'close' | 'continue') {
    setSaving(true);
    setSavingMode(mode);
    setError(null);
    const savedName = namaLengkap.trim();
    const savedNisin = previewNisin;
    const savedGroup = previewGroupLabel;
    const currNo = no;
    const currUrutNum = parsePositiveInt(noUrutSiswa);
    const currKodeNum = parsePositiveInt(kodeJurusan);

    try {
      await onSubmit(
        {
          tahunCode,
          no,
          keteranganAwal,
          namaLengkap,
          jk,
          nisn,
          tingkat,
          jurusan,
          rombel,
          noUrutSiswa,
          kodeJurusan,
          kompetensiDasar,
          keteranganAkhir,
          catatan,
        },
        editingStudent
      );

      if (mode === 'continue' && !editingStudent) {
        const nextUrutAfter = Math.max(
          currUrutNum + 1,
          parsePositiveInt(selectedGroupStat?.nextNoUrut)
        );
        const nextKodeAfter = Math.max(
          currKodeNum + 1,
          parsePositiveInt(selectedGroupStat?.nextKodeJurusan)
        );
        setNo(Math.max(currNo + 1, selectedGroupStat?.nextNo ?? 1));
        setNamaLengkap('');
        setNisn('');
        setCatatan('');
        setDirectNisin('');
        setNoUrutSiswa(String(nextUrutAfter));
        setKodeJurusan(String(nextKodeAfter));
        setLastSavedNotice(
          `Tersimpan: ${savedName} (${savedGroup} · ${savedNisin}) — siap input nomor berikutnya.`
        );
        window.setTimeout(() => nameInputRef.current?.focus(), 60);
      } else {
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan data siswa.');
    } finally {
      setSaving(false);
    }
  }

  async function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    await submitWithMode('close');
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 sticky top-0 bg-white z-10">
          <div>
            <h2 id="student-modal-title" className="text-base font-bold text-slate-900">
              {editingStudent ? 'Edit Data Siswa Induk' : 'Tambah Siswa ke Buku Induk'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
              {previewGroupLabel} ({previewKelas}) · NISIN: {previewNisin}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="p-6 space-y-5">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          {lastSavedNotice && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Check className="w-4 h-4 text-[#047857] shrink-0" />
                {lastSavedNotice}
              </span>
              <button
                type="button"
                onClick={() => setLastSavedNotice(null)}
                className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
                aria-label="Tutup pemberitahuan"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {hasAnyWarning && (
            <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-300 text-xs text-amber-950 space-y-1.5">
              <div className="flex items-center gap-2 font-bold">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Peringatan Data Sudah Digunakan / Sama</span>
              </div>
              {nameMatches.length > 0 && (
                <p>
                  • <span className="font-semibold">Nama ganda terdeteksi</span> — sudah terdaftar pada:{' '}
                  {nameMatches
                    .map(
                      (m) =>
                        `${m.namaLengkap} (${formatKelasTingkatJurusanLabel(m.tingkat, m.jurusan)} · NISIN ${m.nisin})`
                    )
                    .join(', ')}
                  . Tetap bisa disimpan jika siswa berbeda dan akan otomatis ditandai di Buku Induk.
                </p>
              )}
              {nisnMatches.length > 0 && (
                <p>
                  • <span className="font-semibold">NISN</span> sudah digunakan oleh:{' '}
                  {nisnMatches.map((m) => `${m.namaLengkap} (${m.kelas} · NISIN ${m.nisin})`).join(', ')}.
                </p>
              )}
              {nisinMatches.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <p>
                    • <span className="font-semibold">Nomor Induk (NISIN {previewNisin})</span> sudah digunakan oleh:{' '}
                    {nisinMatches.map((m) => `${m.namaLengkap} (${m.kelas})`).join(', ')}.
                  </p>
                  {!editingStudent && (
                    <button
                      type="button"
                      onClick={applyGlobalNext}
                      className="px-2.5 py-1 text-[11px] font-semibold bg-amber-700 text-white rounded hover:bg-amber-800 cursor-pointer shrink-0"
                    >
                      Pakai No. Kosong Berikutnya
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                No Urut Tabel
              </label>
              <input
                type="number"
                min={1}
                max={99999}
                value={no}
                onChange={(e) => setNo(parseInt(e.target.value, 10) || 1)}
                required
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="sm:col-span-7">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Nama Lengkap
              </label>
              <input
                ref={nameInputRef}
                type="text"
                value={namaLengkap}
                onChange={(e) => setNamaLengkap(e.target.value)}
                placeholder="Contoh: ACHMAD JAKA TINGKIR"
                required
                minLength={2}
                maxLength={120}
                className={`w-full px-3 py-2 text-sm border rounded-lg focus:outline-none focus:ring-2 ${
                  nameMatches.length > 0
                    ? 'border-amber-500 bg-amber-50/40 focus:ring-amber-500'
                    : 'border-slate-300 focus:ring-blue-600'
                }`}
              />
              {nameMatches.length > 0 && (
                <p className="mt-1 text-xs font-medium text-amber-800">
                  Nama ganda terdeteksi (
                  {nameMatches
                    .map(
                      (m) =>
                        `${formatKelasTingkatJurusanLabel(m.tingkat, m.jurusan)} · ${m.nisin}`
                    )
                    .join(', ')}
                  ) — akan otomatis ditandai.
                </p>
              )}
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Jenis Kelamin
              </label>
              <select
                value={jk}
                onChange={(e) => setJk(e.target.value as JenisKelamin)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="L">L (Laki-laki)</option>
                <option value="P">P (Perempuan)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-4">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                NISN
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={nisn}
                onChange={(e) => setNisn(e.target.value.replace(/[^0-9]/g, '').slice(0, 20))}
                placeholder="0106118404"
                required
                minLength={5}
                className={`w-full px-3 py-2 text-sm font-mono tabular-nums border rounded-lg focus:outline-none focus:ring-2 ${
                  nisnMatches.length > 0
                    ? 'border-amber-500 bg-amber-50/40 focus:ring-amber-500'
                    : 'border-slate-300 focus:ring-blue-600'
                }`}
              />
              {nisnMatches.length > 0 && (
                <p className="mt-1 text-[11px] font-medium text-amber-800">
                  NISN sudah digunakan oleh {nisnMatches.map((m) => m.namaLengkap).join(', ')}.
                </p>
              )}
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Tingkat Kelas
              </label>
              <select
                value={tingkat}
                onChange={(e) => handleTingkatChange(Number(e.target.value) as Tingkat)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {TINGKAT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Jurusan
              </label>
              <select
                value={jurusan}
                onChange={(e) => handleJurusanChange(e.target.value as Jurusan)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {JURUSAN_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.code} — {opt.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Rombel
              </label>
              <select
                value={rombel}
                onChange={(e) => setRombel(e.target.value as Rombel)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {ROMBEL_OPTIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="p-4 rounded-lg bg-[#FEFCE8] border border-amber-200 space-y-3">
            {/* Per-class last-number context & quick auto-follow controls */}
            {selectedGroupStat && (
              <div className="pb-2.5 border-b border-amber-200/80 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950">
                <div className="space-y-0.5 min-w-0">
                  <div>
                    Akhir No. Induk <strong>{previewGroupLabel}</strong>:{' '}
                    {selectedGroupStat.lastNisin ? (
                      <span className="font-mono font-semibold tabular-nums">
                        {selectedGroupStat.lastNisin}
                      </span>
                    ) : (
                      <span className="text-amber-800">Belum ada data</span>
                    )}
                    {selectedGroupStat.lastStudentName && (
                      <span className="text-amber-800/90">
                        {' '}
                        · {selectedGroupStat.lastStudentName}
                      </span>
                    )}
                  </div>
                  {!editingStudent && (
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-amber-900 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={autoFollowClass}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setAutoFollowClass(checked);
                          if (checked) syncNumbersForGroup(tingkat, jurusan);
                        }}
                        className="rounded border-amber-400 text-[#047857] focus:ring-emerald-600"
                      />
                      <span>Ikuti otomatis nomor berikutnya saat pindah kelas/jurusan</span>
                    </label>
                  )}
                </div>
                {!editingStudent && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={nudgeNisinPlusOne}
                      className="px-2 py-1 text-[11px] font-semibold bg-white hover:bg-amber-100 text-amber-950 border border-amber-300 rounded-md cursor-pointer whitespace-nowrap"
                      title="Naikkan No Urut dan Kode Jurusan +1"
                    >
                      +1
                    </button>
                    <button
                      type="button"
                      onClick={applyGroupNext}
                      className="px-2.5 py-1 text-[11px] font-semibold bg-[#047857] hover:bg-emerald-800 text-white rounded-md cursor-pointer whitespace-nowrap"
                    >
                      Lanjut: {selectedGroupStat.nextNisinPreview}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Quick direct NO. INDUK (NISIN) input */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <label
                htmlFor="direct-nisin-input"
                className="text-[11px] font-semibold text-amber-950 whitespace-nowrap shrink-0"
              >
                Input / Tempel Cepat NISIN:
              </label>
              <input
                id="direct-nisin-input"
                type="text"
                value={directNisin}
                onChange={(e) => handleDirectNisinChange(e.target.value)}
                placeholder={`Contoh: ${selectedGroupStat?.nextNisinPreview ?? '1050/409.111'} (otomatis terpecah)`}
                className="flex-1 px-3 py-1.5 text-xs font-mono bg-white border border-amber-300 rounded-md focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  No Urut Siswa
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={noUrutSiswa}
                  onChange={(e) => {
                    setAutoFollowClass(false);
                    setDirectNisin('');
                    setNoUrutSiswa(e.target.value.replace(/[^0-9]/g, '').slice(0, 12));
                  }}
                  required
                  className={`w-full px-3 py-1.5 text-sm font-mono tabular-nums bg-white border rounded-md focus:outline-none focus:ring-2 ${
                    noUrutMatches.length > 0
                      ? 'border-amber-500 focus:ring-amber-500'
                      : 'border-amber-300 focus:ring-amber-500'
                  }`}
                />
                {noUrutMatches.length > 0 && (
                  <p className="mt-1 text-[10px] font-medium text-amber-800 leading-tight">
                    Sudah dipakai: {noUrutMatches[0].namaLengkap} ({noUrutMatches[0].kelas})
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Kode Jurusan
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={kodeJurusan}
                  onChange={(e) => {
                    setAutoFollowClass(false);
                    setDirectNisin('');
                    setKodeJurusan(e.target.value.replace(/[^0-9]/g, '').slice(0, 12));
                  }}
                  required
                  className={`w-full px-3 py-1.5 text-sm font-mono tabular-nums bg-white border rounded-md focus:outline-none focus:ring-2 ${
                    editingStudent && editingStudent.kodeJurusan !== kodeJurusan.trim()
                      ? 'border-blue-500 ring-1 ring-blue-200 focus:ring-blue-600'
                      : 'border-amber-300 focus:ring-amber-500'
                  }`}
                />
                {editingStudent && editingStudent.kodeJurusan !== kodeJurusan.trim() && (
                  <p className="mt-1 text-[10px] font-semibold text-blue-800 leading-tight">
                    Diubah: {editingStudent.kodeJurusan} → {kodeJurusan || '0'}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Kompetensi Dasar
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={kompetensiDasar}
                  onChange={(e) => {
                    setAutoFollowClass(false);
                    setDirectNisin('');
                    setKompetensiDasar(e.target.value.replace(/[^0-9]/g, '').slice(0, 12));
                  }}
                  required
                  className={`w-full px-3 py-1.5 text-sm font-mono tabular-nums bg-white border rounded-md focus:outline-none focus:ring-2 ${
                    editingStudent && editingStudent.kompetensiDasar !== kompetensiDasar.trim()
                      ? 'border-blue-500 ring-1 ring-blue-200 focus:ring-blue-600'
                      : 'border-amber-300 focus:ring-amber-500'
                  }`}
                />
                {editingStudent && editingStudent.kompetensiDasar !== kompetensiDasar.trim() && (
                  <p className="mt-1 text-[10px] font-semibold text-blue-800 leading-tight">
                    Diubah: {editingStudent.kompetensiDasar} → {kompetensiDasar || '0'}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  NISIN (Otomatis)
                </label>
                <div
                  className={`px-3 py-1.5 text-sm font-mono font-semibold tabular-nums border rounded-md truncate ${
                    nisinMatches.length > 0
                      ? 'bg-red-100 border-red-400 text-red-950'
                      : isNewEndNisin
                        ? 'bg-emerald-100 border-emerald-400 text-emerald-950'
                        : 'bg-amber-100/80 border-amber-300 text-slate-900'
                  }`}
                >
                  {previewNisin}
                </div>
                {nisinMatches.length > 0 ? (
                  <p className="mt-1 text-[10px] font-bold text-red-800 leading-tight">
                    Duplikat: {nisinMatches.map((m) => `${m.namaLengkap} (${m.kelas})`).join(', ')}
                  </p>
                ) : isNewEndNisin ? (
                  <p className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-[#047857] leading-tight">
                    <Flag className="w-2.5 h-2.5 shrink-0" />
                    Akhir baru {previewGroupLabel}
                  </p>
                ) : (
                  <p className="mt-1 text-[10px] font-medium text-slate-600 leading-tight">
                    Nomor baru (sisipan di bawah akhir)
                  </p>
                )}
              </div>
            </div>

            {/* Live change summary for Kode Jurusan / Kompetensi Dasar */}
            {(() => {
              const masterKD =
                kompetensiOverrides?.[jurusan] ?? getJurusanMeta(jurusan).defaultKompetensi;
              const kdDiffersFromMaster = kompetensiDasar.trim() !== masterKD;
              const editKodeChanged =
                Boolean(editingStudent) && editingStudent!.kodeJurusan !== kodeJurusan.trim();
              const editKdChanged =
                Boolean(editingStudent) && editingStudent!.kompetensiDasar !== kompetensiDasar.trim();

              if (!editKodeChanged && !editKdChanged && !kdDiffersFromMaster) return null;

              return (
                <div className="pt-2.5 border-t border-amber-200/80 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="space-y-0.5 min-w-0">
                    {(editKodeChanged || editKdChanged) && editingStudent && (
                      <div className="text-blue-900 font-medium">
                        Perubahan tercatat otomatis ke Riwayat Aktivitas &amp; Notifikasi:{' '}
                        <span className="font-mono font-semibold">
                          {editingStudent.nisin} → {previewNisin}
                        </span>
                      </div>
                    )}
                    {kdDiffersFromMaster && (
                      <div className="text-amber-900">
                        KD saat ini (<span className="font-mono font-semibold">{kompetensiDasar || '0'}</span>) berbeda dari kode Master Data{' '}
                        <strong>{jurusan}</strong> (<span className="font-mono font-semibold">{masterKD}</span>).
                      </div>
                    )}
                  </div>
                  {kdDiffersFromMaster && (
                    <button
                      type="button"
                      onClick={() => {
                        setAutoFollowClass(false);
                        setDirectNisin('');
                        setKompetensiDasar(masterKD);
                      }}
                      className="px-2.5 py-1 text-[11px] font-semibold bg-blue-50 hover:bg-blue-100 text-[#1E40AF] border border-blue-200 rounded-md cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Pakai KD {jurusan} ({masterKD})
                    </button>
                  )}
                </div>
              );
            })()}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Keterangan Kiri (Status Awal)
              </label>
              <select
                value={keteranganAwal}
                onChange={(e) => setKeteranganAwal(e.target.value as KeteranganStatus)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label} — {opt.description}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Keterangan Kanan (Status Akhir / Verifikasi)
              </label>
              <select
                value={keteranganAkhir}
                onChange={(e) => setKeteranganAkhir(e.target.value as KeteranganStatus)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label} — {opt.description}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Catatan Tambahan (Opsional)
            </label>
            <textarea
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              maxLength={300}
              rows={2}
              placeholder="Contoh: Riwayat asal sekolah, keterangan asrama santri, atau catatan mutasi..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              {lastSavedNotice ? 'Selesai & Tutup' : 'Batal'}
            </button>
            {!editingStudent && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void submitWithMode('continue')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-[#047857] bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded-lg disabled:opacity-60 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {saving && savingMode === 'continue' ? 'Menyimpan...' : 'Simpan & Tambah Lagi'}
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-semibold text-white bg-[#1E40AF] hover:bg-blue-800 rounded-lg disabled:opacity-60 transition-colors cursor-pointer"
            >
              {saving && savingMode === 'close'
                ? 'Menyimpan...'
                : editingStudent
                  ? 'Simpan Perubahan'
                  : 'Simpan ke Buku Induk'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
