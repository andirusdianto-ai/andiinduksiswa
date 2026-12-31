import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, X } from 'lucide-react';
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
  formatNisin,
  getJurusanMeta,
  JURUSAN_OPTIONS,
  ROMBEL_OPTIONS,
  STATUS_OPTIONS,
  TINGKAT_OPTIONS,
} from '../lib/constants';
import { findMatchingDuplicates } from '../lib/duplicates';
import { computeNumberingSummary } from '../lib/numbering';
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
  const [keteranganAwal, setKeteranganAwal] = useState<KeteranganStatus>('SMK');
  const [keteranganAkhir, setKeteranganAkhir] = useState<KeteranganStatus>('SMK');
  const [catatan, setCatatan] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const numbering = useMemo(
    () => computeNumberingSummary(existingStudents),
    [existingStudents]
  );

  useEffect(() => {
    if (!open) return;
    setError(null);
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
    } else if (preset) {
      const kd = preset.kompetensiDasar ?? getJurusanMeta(preset.jurusan).defaultKompetensi;
      setNo(preset.no ?? nextNo);
      setNamaLengkap('');
      setJk('L');
      setNisn('');
      setTingkat(preset.tingkat);
      setJurusan(preset.jurusan);
      setRombel(preset.rombel);
      setNoUrutSiswa(preset.noUrutSiswa ?? nextNoUrut);
      setKodeJurusan(preset.kodeJurusan ?? nextKodeJurusan);
      setKompetensiDasar(kd);
      setKeteranganAwal('SMK');
      setKeteranganAkhir('SMK');
      setCatatan('');
    } else {
      setNo(nextNo);
      setNamaLengkap('');
      setJk('L');
      setNisn('');
      setTingkat(1);
      setJurusan('TSM');
      setRombel('I');
      setNoUrutSiswa(nextNoUrut);
      setKodeJurusan(nextKodeJurusan);
      setKompetensiDasar('017');
      setKeteranganAwal('SMK');
      setKeteranganAkhir('SMK');
      setCatatan('');
    }
  }, [open, editingStudent, preset, nextNo, nextNoUrut, nextKodeJurusan]);

  if (!open) return null;

  function handleJurusanChange(next: Jurusan) {
    setJurusan(next);
    if (!editingStudent) {
      setKompetensiDasar(getJurusanMeta(next).defaultKompetensi);
    }
  }

  const previewKelas = formatKelasCode(jurusan, tingkat, rombel);
  const previewNisin = formatNisin(noUrutSiswa, kodeJurusan, kompetensiDasar);
  const selectedJurusanStat = numbering.byJurusanMap.get(jurusan);
  const selectedKelasStat = numbering.byKelasMap.get(previewKelas);

  const { nameMatches, nisnMatches, nisinMatches, noUrutMatches } = findMatchingDuplicates(
    existingStudents,
    namaLengkap,
    nisn,
    previewNisin,
    noUrutSiswa,
    editingStudent?.id
  );

  const hasAnyWarning =
    nameMatches.length > 0 || nisnMatches.length > 0 || nisinMatches.length > 0;

  function applyGlobalNext() {
    setNo(numbering.globalNextNo);
    setNoUrutSiswa(numbering.globalNextNoUrut);
    setKodeJurusan(numbering.globalNextKodeJurusan);
    setKompetensiDasar(getJurusanMeta(jurusan).defaultKompetensi);
  }

  function applyJurusanNext() {
    if (!selectedJurusanStat) return;
    setNoUrutSiswa(selectedJurusanStat.nextNoUrut);
    setKodeJurusan(selectedJurusanStat.nextKodeJurusan);
    setKompetensiDasar(selectedJurusanStat.lastKompetensiDasar);
  }

  function applyKelasNext() {
    if (!selectedKelasStat) return;
    setNoUrutSiswa(selectedKelasStat.nextNoUrut);
    setKodeJurusan(selectedKelasStat.nextKodeJurusan);
    setKompetensiDasar(selectedKelasStat.lastKompetensiDasar);
  }

  async function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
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
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan data siswa.');
    } finally {
      setSaving(false);
    }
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
              Kelas: {previewKelas} · NISIN: {previewNisin}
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

          {hasAnyWarning && (
            <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-300 text-xs text-amber-950 space-y-1.5">
              <div className="flex items-center gap-2 font-bold">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Peringatan Data Sudah Digunakan / Sama</span>
              </div>
              {nameMatches.length > 0 && (
                <p>
                  • <span className="font-semibold">Nama siswa</span> sudah terdaftar pada:{' '}
                  {nameMatches.map((m) => `${m.namaLengkap} (${m.kelas} · NISIN ${m.nisin})`).join(', ')}.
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
                  Nama peserta ini sudah terdata ({nameMatches.map((m) => `${m.kelas} · ${m.nisin}`).join(', ')}).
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
                onChange={(e) => setTingkat(Number(e.target.value) as Tingkat)}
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
            {/* Live last sequence info for selected Jurusan & Kelas */}
            {!editingStudent && existingStudents.length > 0 && (
              <div className="pb-2.5 border-b border-amber-200/80 flex flex-col gap-1.5 text-[11px] text-amber-950">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Terakhir Jurusan <strong className="font-mono">{jurusan}</strong>:{' '}
                    {selectedJurusanStat?.lastNoUrut ? (
                      <span className="font-mono tabular-nums">
                        Urut {selectedJurusanStat.lastNoUrut} · Kode {selectedJurusanStat.lastKodeJurusan} · NISIN {selectedJurusanStat.lastNisin}
                      </span>
                    ) : (
                      <span className="text-amber-800">Belum ada data</span>
                    )}
                  </span>
                  {selectedJurusanStat && (
                    <button
                      type="button"
                      onClick={applyJurusanNext}
                      className="px-2 py-0.5 text-[11px] font-semibold bg-white hover:bg-amber-100 border border-amber-300 rounded text-amber-950 cursor-pointer whitespace-nowrap"
                    >
                      Lanjut {jurusan}: {selectedJurusanStat.nextNoUrut}/{selectedJurusanStat.nextKodeJurusan}
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Terakhir Kelas <strong className="font-mono">{previewKelas}</strong>:{' '}
                    {selectedKelasStat?.lastNoUrut ? (
                      <span className="font-mono tabular-nums">
                        Urut {selectedKelasStat.lastNoUrut} · Kode {selectedKelasStat.lastKodeJurusan} · NISIN {selectedKelasStat.lastNisin}
                      </span>
                    ) : (
                      <span className="text-amber-800">Belum ada data di kelas ini</span>
                    )}
                  </span>
                  {selectedKelasStat ? (
                    <button
                      type="button"
                      onClick={applyKelasNext}
                      className="px-2 py-0.5 text-[11px] font-semibold bg-white hover:bg-amber-100 border border-amber-300 rounded text-amber-950 cursor-pointer whitespace-nowrap"
                    >
                      Lanjut {previewKelas}: {selectedKelasStat.nextNoUrut}/{selectedKelasStat.nextKodeJurusan}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={applyGlobalNext}
                      className="px-2 py-0.5 text-[11px] font-semibold bg-white hover:bg-amber-100 border border-amber-300 rounded text-amber-950 cursor-pointer whitespace-nowrap"
                    >
                      Lanjut Global: {numbering.globalNextNoUrut}/{numbering.globalNextKodeJurusan}
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  No Urut Siswa
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={noUrutSiswa}
                  onChange={(e) => setNoUrutSiswa(e.target.value.replace(/[^0-9]/g, '').slice(0, 12))}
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
                  onChange={(e) => setKodeJurusan(e.target.value.replace(/[^0-9]/g, '').slice(0, 12))}
                  required
                  className="w-full px-3 py-1.5 text-sm font-mono tabular-nums bg-white border border-amber-300 rounded-md focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Kompetensi Dasar
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={kompetensiDasar}
                  onChange={(e) =>
                    setKompetensiDasar(e.target.value.replace(/[^0-9]/g, '').slice(0, 12))
                  }
                  required
                  className="w-full px-3 py-1.5 text-sm font-mono tabular-nums bg-white border border-amber-300 rounded-md focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  NISIN (Otomatis)
                </label>
                <div
                  className={`px-3 py-1.5 text-sm font-mono font-semibold tabular-nums border rounded-md truncate ${
                    nisinMatches.length > 0
                      ? 'bg-amber-200 border-amber-500 text-amber-950'
                      : 'bg-amber-100/80 border-amber-300 text-slate-900'
                  }`}
                >
                  {previewNisin}
                </div>
                {nisinMatches.length > 0 && (
                  <p className="mt-1 text-[10px] font-bold text-red-800 leading-tight">
                    Nomor Induk sama dengan: {nisinMatches.map((m) => `${m.namaLengkap} (${m.kelas})`).join(', ')}
                  </p>
                )}
              </div>
            </div>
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

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-semibold text-white bg-[#1E40AF] hover:bg-blue-800 rounded-lg disabled:opacity-60 transition-colors cursor-pointer"
            >
              {saving ? 'Menyimpan...' : editingStudent ? 'Simpan Perubahan' : 'Simpan ke Buku Induk'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
