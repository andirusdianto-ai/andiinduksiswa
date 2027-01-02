import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Building2,
  Calendar,
  Check,
  Download,
  FileSpreadsheet,
  GraduationCap,
  Layers,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type {
  AcademicYear,
  Jurusan,
  MasterDataInput,
  MasterPegawai,
  MasterPegawaiInput,
  Student,
} from '../types/induk';
import { formatYearLabel, getJurusanMeta } from '../lib/constants';
import {
  DEFAULT_MASTER_DATA,
  getMasterTotalKuota,
  normalizeMasterData,
} from '../lib/masterData';
import { exportMasterDataExcel, parseMasterImportFile } from '../lib/masterDataIo';
import { PERKEMBANGAN_JURUSAN_ORDER } from '../lib/perkembanganSiswa';
import { MasterPegawaiSection } from './MasterPegawaiSection';

export type MasterSection = 'identitas' | 'jurusan' | 'pegawai' | 'tahun' | 'pendaftar';

interface MasterDataViewProps {
  masterData: MasterDataInput;
  academicYears: AcademicYear[];
  students: Student[];
  pendaftarMap: Record<string, number>;
  pegawaiList: MasterPegawai[];
  activeYearCode: string;
  initialSection?: MasterSection;
  onSaveMaster: (next: MasterDataInput) => Promise<void>;
  onSavePendaftarMap: (nextMap: Record<string, number>) => Promise<void>;
  onAddYear: (code: string) => Promise<void>;
  onDeleteYear: (year: AcademicYear) => void;
  onOpenYearInduk: (tahunCode: string) => void;
  onOpenDashboard3Tahun: () => void;
  onSyncKompetensiToInduk: (jurusan: Jurusan, newKD: string) => Promise<number>;
  onCreatePegawai: (input: MasterPegawaiInput) => Promise<void>;
  onUpdatePegawai: (id: string, input: MasterPegawaiInput) => Promise<void>;
  onDeletePegawai: (id: string) => Promise<void>;
  onBulkImportPegawai: (rows: MasterPegawaiInput[]) => Promise<number>;
}

export function MasterDataView({
  masterData,
  academicYears,
  students,
  pendaftarMap,
  pegawaiList,
  activeYearCode,
  initialSection,
  onSaveMaster,
  onSavePendaftarMap,
  onAddYear,
  onDeleteYear,
  onOpenYearInduk,
  onOpenDashboard3Tahun,
  onSyncKompetensiToInduk,
  onCreatePegawai,
  onUpdatePegawai,
  onDeletePegawai,
  onBulkImportPegawai,
}: MasterDataViewProps) {
  const [section, setSection] = useState<MasterSection>(initialSection ?? 'identitas');

  useEffect(() => {
    if (initialSection) {
      setSection(initialSection);
    }
  }, [initialSection]);
  const [draft, setDraft] = useState<MasterDataInput>(() => normalizeMasterData(masterData));
  const [pendaftarDraft, setPendaftarDraft] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [syncingJurusan, setSyncingJurusan] = useState<Jurusan | null>(null);
  const [confirmSyncJurusan, setConfirmSyncJurusan] = useState<Jurusan | null>(null);
  const [importing, setImporting] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'warn' | 'err'; text: string } | null>(null);
  const [newYearInput, setNewYearInput] = useState('');
  const [addingYear, setAddingYear] = useState(false);
  const [anchorCode, setAnchorCode] = useState<string>('AUTO');
  const [signerFormOpen, setSignerFormOpen] = useState(false);
  const [signerNama, setSignerNama] = useState('');
  const [signerNip, setSignerNip] = useState('');
  const [signerJabatan, setSignerJabatan] = useState('Kepala Sekolah');
  const [signerKeterangan, setSignerKeterangan] = useState('Penandatangan PDF / Laporan');
  const [signerSaving, setSignerSaving] = useState(false);
  const [signerError, setSignerError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const sortedPegawai = useMemo(
    () => [...pegawaiList].sort((a, b) => a.nama.localeCompare(b.nama, 'id')),
    [pegawaiList]
  );

  function applyPegawaiToKepala(pegawaiId: string) {
    const picked = pegawaiList.find((p) => p.id === pegawaiId);
    if (!picked) return;
    setDraft((p) => ({
      ...p,
      namaKepalaSekolah: picked.nama.slice(0, 120),
      nipKepalaSekolah: picked.nipNiy.slice(0, 60),
    }));
    setNotice({
      tone: 'ok',
      text: `Penandatangan diisi dari Data Pegawai: ${picked.nama}. Klik "Simpan Perubahan" untuk menyimpan ke Identitas Sekolah.`,
    });
  }

  function openMasterSignerAdd() {
    setSignerNama(draft.namaKepalaSekolah.trim());
    setSignerNip(draft.nipKepalaSekolah.trim());
    setSignerJabatan('Kepala Sekolah');
    setSignerKeterangan('Penandatangan PDF / Laporan');
    setSignerError(null);
    setSignerFormOpen(true);
  }

  async function handleSaveMasterSigner() {
    const nama = signerNama.trim().slice(0, 120);
    if (nama.length < 2) {
      setSignerError('Nama penandatangan minimal 2 karakter.');
      return;
    }
    const nipNiy = signerNip.trim().slice(0, 60);
    const jabatan = signerJabatan.trim().slice(0, 120);
    const keterangan = signerKeterangan.trim().slice(0, 250);

    const exists = pegawaiList.some(
      (p) => p.nama.trim().toLowerCase() === nama.toLowerCase()
    );
    if (exists) {
      setSignerError('Nama pegawai tersebut sudah ada di Data Pegawai. Pilih dari dropdown.');
      return;
    }

    setSignerSaving(true);
    setSignerError(null);
    try {
      await onCreatePegawai({ nama, nipNiy, jabatan, keterangan });
      setDraft((p) => ({
        ...p,
        namaKepalaSekolah: nama,
        nipKepalaSekolah: nipNiy,
      }));
      setSignerFormOpen(false);
      setNotice({
        tone: 'ok',
        text: `${nama} berhasil ditambahkan & disimpan ke Data Pegawai. Klik "Simpan Perubahan" jika ingin memperbarui profil sekolah.`,
      });
    } catch (err) {
      setSignerError(
        err instanceof Error ? err.message : 'Gagal menyimpan penandatangan ke Data Pegawai.'
      );
    } finally {
      setSignerSaving(false);
    }
  }

  // Sync draft when remote masterData updates
  useEffect(() => {
    setDraft(normalizeMasterData(masterData));
  }, [masterData]);

  // Compute target 3-year window
  const autoAnchor = useMemo(() => {
    const years = new Set<string>();
    for (const s of students) if (/^\d{4}$/.test(s.tahunCode)) years.add(s.tahunCode);
    for (const y of academicYears) if (/^\d{4}$/.test(y.code)) years.add(y.code);
    const sorted = Array.from(years).sort((a, b) => Number(b) - Number(a));
    return sorted[0] ?? (/^\d{4}$/.test(activeYearCode) ? activeYearCode : '2027');
  }, [students, academicYears, activeYearCode]);

  const effectiveAnchor = anchorCode === 'AUTO' ? autoAnchor : anchorCode;
  const yearCodes3 = useMemo(() => {
    const end = parseInt(effectiveAnchor, 10) || 2027;
    return [String(end - 2), String(end - 1), String(end)];
  }, [effectiveAnchor]);

  // Live Kelas 1 fallback counts from Buku Induk
  const autoFallbackMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const code of yearCodes3) {
      for (const jur of PERKEMBANGAN_JURUSAN_ORDER) {
        map[`${code}_${jur}`] = students.filter(
          (s) => s.tahunCode === code && s.tingkat === 1 && s.jurusan === jur
        ).length;
      }
    }
    return map;
  }, [students, yearCodes3]);

  // Initialize pendaftar drafts for current 3-year window whenever source changes
  useEffect(() => {
    const next: Record<string, string> = {};
    for (const code of yearCodes3) {
      for (const jur of PERKEMBANGAN_JURUSAN_ORDER) {
        const key = `${code}_${jur}`;
        next[key] = pendaftarMap[key] !== undefined ? String(pendaftarMap[key]) : '';
      }
    }
    setPendaftarDraft(next);
  }, [yearCodes3, pendaftarMap]);

  const candidateYears = useMemo(() => {
    const set = new Set<string>();
    for (const y of academicYears) if (/^\d{4}$/.test(y.code)) set.add(y.code);
    for (const s of students) if (/^\d{4}$/.test(s.tahunCode)) set.add(s.tahunCode);
    return Array.from(set).sort((a, b) => Number(b) - Number(a));
  }, [academicYears, students]);

  const isMasterDirty = useMemo(() => {
    return JSON.stringify(normalizeMasterData(draft)) !== JSON.stringify(normalizeMasterData(masterData));
  }, [draft, masterData]);

  const dirtyPendaftarCount = useMemo(() => {
    let count = 0;
    for (const code of yearCodes3) {
      for (const jur of PERKEMBANGAN_JURUSAN_ORDER) {
        const key = `${code}_${jur}`;
        const raw = (pendaftarDraft[key] ?? '').trim().replace(/[^0-9]/g, '');
        const hadManual = pendaftarMap[key] !== undefined;
        if (raw === '') {
          if (hadManual) count += 1;
        } else {
          const parsed = Math.min(99999, Math.max(0, parseInt(raw, 10)));
          if (!hadManual || pendaftarMap[key] !== parsed) count += 1;
        }
      }
    }
    return count;
  }, [pendaftarDraft, pendaftarMap, yearCodes3]);

  const totalDirty = (isMasterDirty ? 1 : 0) + dirtyPendaftarCount;

  function updateJurusanField(
    code: Jurusan,
    field: 'nama' | 'kodeKompetensi' | 'kuotaPerTahun' | 'rencanaRombel',
    value: string
  ) {
    setDraft((prev) => {
      const current = prev.jurusanConfig[code];
      const nextItem = { ...current };
      if (field === 'nama') nextItem.nama = value.slice(0, 80);
      else if (field === 'kodeKompetensi') nextItem.kodeKompetensi = value.replace(/[^0-9]/g, '').slice(0, 12);
      else if (field === 'kuotaPerTahun') nextItem.kuotaPerTahun = Math.max(0, Math.min(9999, parseInt(value || '0', 10) || 0));
      else if (field === 'rencanaRombel') nextItem.rencanaRombel = Math.max(0, Math.min(20, parseInt(value || '0', 10) || 0));
      return {
        ...prev,
        jurusanConfig: {
          ...prev.jurusanConfig,
          [code]: nextItem,
        },
      };
    });
  }

  async function handleSaveAll() {
    setSaving(true);
    setNotice(null);
    const savedParts: string[] = [];
    try {
      if (isMasterDirty || totalDirty === 0) {
        const cleanMaster = normalizeMasterData(draft);
        await onSaveMaster(cleanMaster);
        savedParts.push('Master Sekolah & Jurusan');
      }

      if (dirtyPendaftarCount > 0) {
        const nextMap: Record<string, number> = { ...pendaftarMap };
        for (const code of yearCodes3) {
          for (const jur of PERKEMBANGAN_JURUSAN_ORDER) {
            const key = `${code}_${jur}`;
            const raw = (pendaftarDraft[key] ?? '').trim().replace(/[^0-9]/g, '');
            if (raw === '') delete nextMap[key];
            else nextMap[key] = Math.min(99999, Math.max(0, parseInt(raw, 10)));
          }
        }
        await onSavePendaftarMap(nextMap);
        savedParts.push(`${dirtyPendaftarCount} data Pendaftar 3 Tahun`);
      }

      setNotice({
        tone: 'ok',
        text: `Berhasil menyimpan ${savedParts.join(' dan ')}. Perubahan langsung berlaku di Rekapitulasi 3 Tahun Terakhir & laporan PDF.`,
      });
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan Master Data.',
      });
    } finally {
      setSaving(false);
    }
  }

  function handleResetDefault() {
    setDraft(normalizeMasterData(DEFAULT_MASTER_DATA));
    setNotice({
      tone: 'warn',
      text: 'Formulir dikembalikan ke nilai bawaan. Klik "Simpan Semua Perubahan" untuk menerapkan.',
    });
  }

  async function handleConfirmSyncKompetensi(code: Jurusan) {
    const cleanMaster = normalizeMasterData(draft);
    const targetKD = cleanMaster.jurusanConfig[code].kodeKompetensi;
    setSyncingJurusan(code);
    setNotice(null);
    try {
      if (isMasterDirty) {
        await onSaveMaster(cleanMaster);
      }
      const updatedCount = await onSyncKompetensiToInduk(code, targetKD);
      setConfirmSyncJurusan(null);
      setNotice({
        tone: 'ok',
        text:
          updatedCount > 0
            ? `Berhasil menyamakan Kode Kompetensi ${code} menjadi ${targetKD} untuk ${updatedCount} siswa di ${formatYearLabel(activeYearCode)}.`
            : `Semua siswa ${code} pada ${formatYearLabel(activeYearCode)} sudah menggunakan kode ${targetKD}.`,
      });
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyinkronkan kode kompetensi ke Buku Induk.',
      });
    } finally {
      setSyncingJurusan(null);
    }
  }

  async function handleImportFile(file: File | null) {
    if (!file) return;
    setImporting(true);
    setNotice(null);
    try {
      const res = await parseMasterImportFile(file, draft);
      if (res.hasMasterSheet) {
        setDraft(res.masterPatch);
        await onSaveMaster(res.masterPatch);
      }
      if (res.pendaftarCount > 0) {
        const mergedMap = { ...pendaftarMap, ...res.pendaftarEntries };
        await onSavePendaftarMap(mergedMap);
      }
      setNotice({
        tone: 'ok',
        text: `Impor berhasil dari ${file.name}: ${res.summaryNotes.join(', ')}.`,
      });
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Gagal membaca file Excel/CSV.',
      });
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function handleAddYearForm(e: FormEvent) {
    e.preventDefault();
    const clean = newYearInput.replace(/[^0-9]/g, '').slice(0, 4);
    if (clean.length !== 4) {
      setNotice({ tone: 'err', text: 'Masukkan 4 digit kode tahun akhir (misal: 2028 untuk 2027/2028).' });
      return;
    }
    setAddingYear(true);
    setNotice(null);
    try {
      await onAddYear(clean);
      setNewYearInput('');
      setNotice({ tone: 'ok', text: `Tahun ajaran ${formatYearLabel(clean)} (${clean}) berhasil ditambahkan.` });
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Gagal menambahkan tahun ajaran.',
      });
    } finally {
      setAddingYear(false);
    }
  }

  const totalKuotaPerTahun = getMasterTotalKuota(draft);
  const totalRencanaRombel =
    draft.jurusanConfig.DKV.rencanaRombel +
    draft.jurusanConfig.KPR.rencanaRombel +
    draft.jurusanConfig.TSM.rencanaRombel;

  const tabs: { key: MasterSection; label: string; icon: typeof Building2 }[] = [
    { key: 'identitas', label: 'Identitas Sekolah', icon: Building2 },
    { key: 'jurusan', label: 'Jurusan & Kuota', icon: GraduationCap },
    { key: 'pegawai', label: `Data Pegawai (${pegawaiList.length})`, icon: UserCheck },
    { key: 'tahun', label: `Tahun Ajaran (${academicYears.length})`, icon: Calendar },
    {
      key: 'pendaftar',
      label: dirtyPendaftarCount > 0 ? `Pendaftar 3 Tahun (${dirtyPendaftarCount})` : 'Pendaftar 3 Tahun',
      icon: Users,
    },
  ];

  return (
    <div className="space-y-5">
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0] ?? null;
          void handleImportFile(f);
        }}
      />

      {/* Top Header & Global Toolbar */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col gap-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl lg:text-2xl font-bold tracking-tight text-slate-900">
              Master Data Sekolah &amp; 3 Tahun
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Satu tempat terpusat untuk mengatur identitas sekolah, kepala sekolah, jurusan (DKV, KPR, TSM), kuota daya tampung, kode NISIN, tahun ajaran, dan jumlah pendaftar 3 tahun.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenDashboard3Tahun}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#B45309] bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Lihat Rekapitulasi 3 Tahun</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-slate-100">
          <div className="bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5">
            <div className="text-[11px] text-slate-500">Sekolah</div>
            <div className="text-sm font-bold text-slate-900 truncate mt-0.5">{draft.namaSekolah}</div>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5">
            <div className="text-[11px] text-slate-500">Tahun Ajaran Terdaftar</div>
            <div className="text-sm font-bold font-mono tabular-nums text-[#1E40AF] mt-0.5">
              {academicYears.length} Tahun
            </div>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5">
            <div className="text-[11px] text-slate-500">Total Kuota / Tahun</div>
            <div className="text-sm font-bold font-mono tabular-nums text-[#0F766E] mt-0.5">
              {totalKuotaPerTahun} siswa ({totalRencanaRombel} rbl)
            </div>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5">
            <div className="text-[11px] text-slate-500">Standar Maks / Rombel</div>
            <div className="text-sm font-bold font-mono tabular-nums text-[#B45309] mt-0.5">
              {draft.maxSiswaPerRombel} siswa
            </div>
          </div>
        </div>

        {/* Actions Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                exportMasterDataExcel({
                  master: draft,
                  academicYears,
                  yearCodes3,
                  pendaftarMap,
                  autoFallbackMap,
                  filenamePrefix: 'Template_Master_Data',
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Template Master Excel
            </button>
            <button
              type="button"
              disabled={importing}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#B45309] bg-amber-50 hover:bg-amber-100 border border-amber-300 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              {importing ? 'Mengimpor...' : 'Impor Master Excel'}
            </button>
            <button
              type="button"
              onClick={() =>
                exportMasterDataExcel({
                  master: draft,
                  academicYears,
                  yearCodes3,
                  pendaftarMap,
                  autoFallbackMap,
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#047857] bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Ekspor Master Excel
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleResetDefault}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Default
            </button>
            <button
              type="button"
              onClick={() => void handleSaveAll()}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1E40AF] hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" />
              {saving
                ? 'Menyimpan...'
                : totalDirty > 0
                  ? `Simpan Semua Perubahan (${totalDirty})`
                  : 'Simpan Master Data'}
            </button>
          </div>
        </div>
      </section>

      {/* Notice Banner */}
      {notice && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs flex items-center justify-between gap-3 ${
            notice.tone === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : notice.tone === 'warn'
                ? 'bg-amber-50 border-amber-200 text-amber-950'
                : 'bg-red-50 border-red-200 text-red-900'
          }`}
          role="status"
        >
          <span className="inline-flex items-center gap-2 font-medium">
            {notice.tone === 'ok' && <Check className="w-4 h-4 shrink-0" />}
            {notice.text}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="p-1 opacity-60 hover:opacity-100 cursor-pointer shrink-0"
            aria-label="Tutup pesan"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Sub-navigation Tabs */}
      <div className="bg-white border border-slate-200 rounded-xl p-1.5 flex flex-wrap items-center gap-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = section === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setSection(tab.key)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#1E40AF] text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Section 1: Identitas Sekolah & Standar */}
      {section === 'identitas' && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          <div>
            <h2 className="text-base font-bold text-slate-900">Identitas Sekolah &amp; Penandatangan</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Otomatis dipakai pada kop/header dan kolom tanda tangan cetak PDF (Rekap Per Tahun, Perkembangan 3 Tahun, Ringkasan) serta evaluasi kapasitas rombel.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Sekolah <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={draft.namaSekolah}
                onChange={(e) => setDraft((p) => ({ ...p, namaSekolah: e.target.value.slice(0, 120) }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                placeholder="SMK Sabilillah"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">NPSN</label>
              <input
                type="text"
                value={draft.npsn}
                onChange={(e) => setDraft((p) => ({ ...p, npsn: e.target.value.replace(/[^0-9]/g, '').slice(0, 20) }))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                placeholder="Contoh: 20512345"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Yayasan</label>
              <input
                type="text"
                value={draft.namaYayasan}
                onChange={(e) => setDraft((p) => ({ ...p, namaYayasan: e.target.value.slice(0, 160) }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                placeholder="Contoh: Yayasan Pondok Pesantren Sabilillah"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Kota / Tempat Cetak Laporan</label>
              <input
                type="text"
                value={draft.kotaSekolah}
                onChange={(e) => setDraft((p) => ({ ...p, kotaSekolah: e.target.value.slice(0, 80) }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                placeholder="Contoh: Lamongan"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Alamat Lengkap Sekolah</label>
              <input
                type="text"
                value={draft.alamatSekolah}
                onChange={(e) => setDraft((p) => ({ ...p, alamatSekolah: e.target.value.slice(0, 250) }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                placeholder="Jl. Raya ..."
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Nama Kepala Sekolah (TTD PDF)
                </label>
                <button
                  type="button"
                  onClick={() => {
                    if (signerFormOpen) {
                      setSignerFormOpen(false);
                      setSignerError(null);
                    } else {
                      openMasterSignerAdd();
                    }
                  }}
                  className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3 h-3" />
                  Tambah &amp; Simpan
                </button>
              </div>
              <input
                type="text"
                value={draft.namaKepalaSekolah}
                onChange={(e) => setDraft((p) => ({ ...p, namaKepalaSekolah: e.target.value.slice(0, 120) }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                placeholder="Contoh: H. Ahmad Fauzi, S.Pd."
              />
              <select
                aria-label="Pilih Kepala Sekolah dari Data Pegawai"
                value=""
                onChange={(e) => {
                  if (e.target.value) applyPegawaiToKepala(e.target.value);
                }}
                className="w-full px-2.5 py-1.5 text-xs text-blue-800 bg-blue-50/70 border border-blue-200 rounded-lg cursor-pointer"
              >
                <option value="">
                  {sortedPegawai.length > 0
                    ? `-- Pilih dari Data Pegawai (${sortedPegawai.length}) --`
                    : '-- Data Pegawai masih kosong --'}
                </option>
                {sortedPegawai.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nama}{p.jabatan ? ` (${p.jabatan})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">NIP / NIY Kepala Sekolah</label>
              <input
                type="text"
                value={draft.nipKepalaSekolah}
                onChange={(e) => setDraft((p) => ({ ...p, nipKepalaSekolah: e.target.value.slice(0, 60) }))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                placeholder="Contoh: 19800101 200501 1 001"
              />
            </div>

            {signerFormOpen && (
              <div className="md:col-span-2 p-4 rounded-lg bg-blue-50/70 border border-blue-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-blue-950">
                    <UserCheck className="w-4 h-4 text-[#1E40AF]" />
                    Tambah &amp; Simpan Penandatangan ke Data Pegawai
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSignerFormOpen(false);
                      setSignerError(null);
                    }}
                    className="p-1 text-slate-500 hover:bg-blue-100 rounded cursor-pointer"
                    aria-label="Tutup form tambah penandatangan"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Nama Lengkap <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={signerNama}
                      onChange={(e) => setSignerNama(e.target.value.slice(0, 120))}
                      placeholder="Contoh: H. Ahmad Fauzi, S.Pd."
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      NIP / NIY
                    </label>
                    <input
                      type="text"
                      value={signerNip}
                      onChange={(e) => setSignerNip(e.target.value.slice(0, 60))}
                      placeholder="Opsional"
                      className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Jabatan / Peran
                    </label>
                    <input
                      type="text"
                      value={signerJabatan}
                      onChange={(e) => setSignerJabatan(e.target.value.slice(0, 120))}
                      placeholder="Kepala Sekolah"
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Keterangan
                    </label>
                    <input
                      type="text"
                      value={signerKeterangan}
                      onChange={(e) => setSignerKeterangan(e.target.value.slice(0, 250))}
                      placeholder="Penandatangan PDF / Laporan"
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                </div>

                {signerError && (
                  <div className="text-[11px] text-red-700 bg-red-50 border border-red-200 rounded px-2.5 py-1.5">
                    {signerError}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSection('pegawai')}
                    className="text-[11px] font-semibold text-blue-800 hover:underline cursor-pointer"
                  >
                    Buka Tab Data Pegawai Lengkap →
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={signerSaving}
                      onClick={() => {
                        setSignerFormOpen(false);
                        setSignerError(null);
                      }}
                      className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      disabled={signerSaving}
                      onClick={() => void handleSaveMasterSigner()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#1E40AF] hover:bg-blue-800 disabled:opacity-60 rounded-lg cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {signerSaving ? 'Menyimpan...' : 'Simpan ke Data Pegawai'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Standar Maksimal Siswa per Rombel (Evaluasi SMK)
              </label>
              <input
                type="number"
                min={1}
                max={60}
                value={draft.maxSiswaPerRombel}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    maxSiswaPerRombel: Math.max(1, Math.min(60, parseInt(e.target.value || '36', 10) || 36)),
                  }))
                }
                className="w-40 px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Default 36 siswa/rombel sesuai standar ideal SMK. Dipakai pada evaluasi otomatis Rekapitulasi 3 Tahun Terakhir.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Section 2: Master Jurusan, Kode NISIN & Kuota */}
      {section === 'jurusan' && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-base font-bold text-slate-900">Master Jurusan, Kode Kompetensi (NISIN) &amp; Kuota</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Kode kompetensi default otomatis terisi saat menambah siswa baru di Buku Induk. Kuota per tahun menjadi acuan perbandingan pendaftar PPDB.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse min-w-[720px]">
              <thead>
                <tr className="bg-slate-800 text-white">
                  <th className="px-4 py-2.5 text-left font-bold w-24">Kode</th>
                  <th className="px-4 py-2.5 text-left font-bold">Nama Lengkap Jurusan</th>
                  <th className="px-4 py-2.5 text-center font-bold w-40">Kode Kompetensi (NISIN)</th>
                  <th className="px-4 py-2.5 text-center font-bold w-36">Kuota / Tahun</th>
                  <th className="px-4 py-2.5 text-center font-bold w-36">Rencana Rbl / Tkt</th>
                  <th className="px-4 py-2.5 text-center font-bold w-32">Siswa Aktif</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {PERKEMBANGAN_JURUSAN_ORDER.map((code) => {
                  const cfg = draft.jurusanConfig[code];
                  const meta = getJurusanMeta(code);
                  const countActive = students.filter(
                    (s) => s.jurusan === code && s.tahunCode === activeYearCode
                  ).length;
                  return (
                    <tr key={code} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-bold">
                        <span className={`inline-block px-2 py-1 rounded ${meta.accentBg} ${meta.badgeTextClass} font-mono`}>
                          {code}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="text"
                          value={cfg.nama}
                          onChange={(e) => updateJurusanField(code, 'nama', e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs font-medium border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                      </td>
                      <td className="px-4 py-3 text-center">
                        <div className="inline-flex flex-col items-center gap-1">
                          <input
                            type="text"
                            inputMode="numeric"
                            value={cfg.kodeKompetensi}
                            onChange={(e) => updateJurusanField(code, 'kodeKompetensi', e.target.value)}
                            className={`w-24 text-center px-2 py-1.5 text-xs font-mono font-semibold border rounded-md focus:outline-none focus:ring-2 ${
                              cfg.kodeKompetensi !== masterData.jurusanConfig[code].kodeKompetensi
                                ? 'border-blue-500 ring-1 ring-blue-200 focus:ring-blue-600'
                                : 'border-slate-300 focus:ring-blue-600'
                            }`}
                          />
                          {cfg.kodeKompetensi !== masterData.jurusanConfig[code].kodeKompetensi && (
                            <span className="text-[10px] font-mono font-semibold text-blue-800">
                              {masterData.jurusanConfig[code].kodeKompetensi} → {cfg.kodeKompetensi || '0'}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <input
                          type="number"
                          min={0}
                          max={9999}
                          value={cfg.kuotaPerTahun}
                          onChange={(e) => updateJurusanField(code, 'kuotaPerTahun', e.target.value)}
                          className="w-24 text-center px-2 py-1.5 text-xs font-mono font-semibold border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                      </td>
                      <td className="px-4 py-3 text-center">
                        <input
                          type="number"
                          min={0}
                          max={20}
                          value={cfg.rencanaRombel}
                          onChange={(e) => updateJurusanField(code, 'rencanaRombel', e.target.value)}
                          className="w-20 text-center px-2 py-1.5 text-xs font-mono font-semibold border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                      </td>
                      <td className="px-4 py-3 text-center font-mono tabular-nums text-slate-700">
                        <span className="font-bold text-slate-900">{countActive}</span>
                        <span className="text-[10px] block text-slate-400">di {formatYearLabel(activeYearCode)}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-amber-50 border-t-2 border-slate-300 font-bold text-slate-900">
                  <td colSpan={3} className="px-4 py-2.5 text-right text-xs">
                    TOTAL DAYA TAMPUNG &amp; RENCANA ROMBEL PER TINGKAT
                  </td>
                  <td className="px-4 py-2.5 text-center font-mono tabular-nums text-[#B45309]">
                    {totalKuotaPerTahun} siswa
                  </td>
                  <td className="px-4 py-2.5 text-center font-mono tabular-nums text-[#0F766E]">
                    {totalRencanaRombel} rbl
                  </td>
                  <td className="px-4 py-2.5 text-center font-mono tabular-nums">
                    {students.filter((s) => s.tahunCode === activeYearCode).length} siswa
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Sync changed Kode Kompetensi to existing Buku Induk students */}
          {(() => {
            const mismatches = PERKEMBANGAN_JURUSAN_ORDER.map((code) => {
              const targetKD = (draft.jurusanConfig[code].kodeKompetensi || '').replace(/[^0-9]/g, '');
              const affected = students.filter(
                (s) =>
                  s.tahunCode === activeYearCode &&
                  s.jurusan === code &&
                  targetKD &&
                  s.kompetensiDasar !== targetKD
              );
              return { code, targetKD, affected };
            }).filter((m) => m.affected.length > 0);

            if (mismatches.length === 0) return null;

            return (
              <div className="px-5 py-4 bg-blue-50/70 border-t border-blue-200 space-y-2.5">
                <div className="text-xs font-bold text-blue-950">
                  Sinkronkan Perubahan Kode Kompetensi ke Buku Induk ({formatYearLabel(activeYearCode)})
                </div>
                <p className="text-[11px] text-blue-900">
                  Ditemukan siswa dengan kode kompetensi lama yang berbeda dari pengaturan di atas. Terapkan sekali klik agar Nomor Induk (NISIN) dan Riwayat Aktivitas ikut diperbarui.
                </p>
                <div className="space-y-2">
                  {mismatches.map((m) => {
                    const isConfirming = confirmSyncJurusan === m.code;
                    const isSyncing = syncingJurusan === m.code;
                    return (
                      <div
                        key={m.code}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-white border border-blue-200 rounded-lg text-xs"
                      >
                        <div className="text-slate-800">
                          <strong>{m.code}</strong>: {m.affected.length} siswa masih memakai KD lama → ubah ke{' '}
                          <span className="font-mono font-bold text-[#1E40AF]">{m.targetKD}</span>
                        </div>
                        {isConfirming ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isSyncing}
                              onClick={() => void handleConfirmSyncKompetensi(m.code)}
                              className="px-2.5 py-1 text-[11px] font-semibold bg-[#047857] hover:bg-emerald-800 text-white rounded-md disabled:opacity-50 cursor-pointer"
                            >
                              {isSyncing ? 'Menyinkronkan...' : `Ya, Ubah ${m.affected.length} Siswa`}
                            </button>
                            <button
                              type="button"
                              disabled={isSyncing}
                              onClick={() => setConfirmSyncJurusan(null)}
                              className="px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 rounded-md cursor-pointer"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmSyncJurusan(m.code)}
                            className="px-3 py-1 text-[11px] font-semibold text-[#1E40AF] bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md cursor-pointer whitespace-nowrap"
                          >
                            Terapkan ke Buku Induk
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}
        </section>
      )}

      {/* Section 3: Master Tahun Ajaran */}
      {section === 'tahun' && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Master Tahun Ajaran</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Tambahkan sheet tahun ajaran baru (contoh: ketik <strong>2025</strong> untuk 2024/2025) tanpa harus bolak-balik ke Buku Induk.
              </p>
            </div>
            <form onSubmit={(e) => void handleAddYearForm(e)} className="flex items-center gap-2">
              <input
                type="text"
                inputMode="numeric"
                value={newYearInput}
                onChange={(e) => setNewYearInput(e.target.value.replace(/[^0-9]/g, '').slice(0, 4))}
                placeholder="Mis. 2025"
                className="w-28 px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <button
                type="submit"
                disabled={addingYear}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#1E40AF] hover:bg-blue-800 disabled:opacity-50 rounded-lg cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                {addingYear ? 'Menambah...' : 'Tambah Tahun'}
              </button>
            </form>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                  <th className="px-4 py-2.5 text-left font-bold">Kode</th>
                  <th className="px-4 py-2.5 text-left font-bold">Tahun Pelajaran</th>
                  <th className="px-4 py-2.5 text-center font-bold">Jumlah Siswa</th>
                  <th className="px-4 py-2.5 text-center font-bold">L / P</th>
                  <th className="px-4 py-2.5 text-center font-bold">Kelas 1 / 2 / 3</th>
                  <th className="px-4 py-2.5 text-right font-bold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {academicYears.map((yr) => {
                  const list = students.filter((s) => s.tahunCode === yr.code);
                  const l = list.filter((s) => s.jk === 'L').length;
                  const p = list.filter((s) => s.jk === 'P').length;
                  const k1 = list.filter((s) => s.tingkat === 1).length;
                  const k2 = list.filter((s) => s.tingkat === 2).length;
                  const k3 = list.filter((s) => s.tingkat === 3).length;
                  return (
                    <tr key={yr.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-mono font-bold text-slate-900">{yr.code}</td>
                      <td className="px-4 py-2.5 font-semibold text-slate-800">{yr.label}</td>
                      <td className="px-4 py-2.5 text-center font-mono tabular-nums font-bold text-[#1E40AF]">
                        {list.length}
                      </td>
                      <td className="px-4 py-2.5 text-center font-mono tabular-nums text-slate-600">
                        {l}L / {p}P
                      </td>
                      <td className="px-4 py-2.5 text-center font-mono tabular-nums text-slate-600">
                        {k1} / {k2} / {k3}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenYearInduk(yr.code)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#1E40AF] bg-blue-50 hover:bg-blue-100 rounded-md cursor-pointer"
                          >
                            <Layers className="w-3 h-3" />
                            Buka Induk
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteYear(yr)}
                            className="p-1.5 text-red-600 hover:bg-red-50 rounded-md cursor-pointer"
                            title={`Hapus sheet ${yr.label}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Section 4: Input Cepat Pendaftar 3 Tahun */}
      {section === 'pendaftar' && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Input Cepat Jumlah Pendaftar (PPDB) 3 Tahun</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Kosongkan sel jika ingin otomatis mengikuti jumlah siswa Kelas 1 di Buku Induk. Setelah mengisi, klik <strong>Simpan Semua Perubahan</strong> di atas.
              </p>
            </div>
            <select
              aria-label="Pilih Tahun Akhir Pendaftar"
              value={anchorCode}
              onChange={(e) => setAnchorCode(e.target.value)}
              className="px-3 py-2 text-xs font-mono font-semibold bg-slate-50 border border-slate-300 rounded-lg text-slate-800 shrink-0"
            >
              <option value="AUTO">Otomatis (s.d. {formatYearLabel(autoAnchor)})</option>
              {candidateYears.map((code) => (
                <option key={code} value={code}>
                  s.d. {formatYearLabel(code)} ({code})
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse min-w-[780px]">
              <thead>
                <tr className="bg-[#B45309] text-white">
                  <th rowSpan={2} className="px-4 py-2 text-left font-bold border-r border-white/20">
                    Jurusan
                  </th>
                  <th rowSpan={2} className="px-3 py-2 text-center font-bold border-r border-white/20 w-28">
                    Kuota / Thn
                  </th>
                  {yearCodes3.map((code) => (
                    <th
                      key={code}
                      colSpan={2}
                      className="px-3 py-1.5 text-center font-bold border-r last:border-r-0 border-white/20 border-b border-b-white/20 font-mono"
                    >
                      {formatYearLabel(code)}
                    </th>
                  ))}
                </tr>
                <tr className="bg-amber-800 text-white/95 text-[11px]">
                  {yearCodes3.map((code) => (
                    <th
                      key={`${code}_sub1`}
                      className="px-2 py-1 text-center font-semibold border-r border-white/15"
                    >
                      Pendaftar
                    </th>
                  )).flatMap((th, idx) => [
                    th,
                    <th
                      key={`${yearCodes3[idx]}_sub2`}
                      className="px-2 py-1 text-center font-semibold border-r last:border-r-0 border-white/15"
                    >
                      Aktual K1
                    </th>,
                  ])}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {PERKEMBANGAN_JURUSAN_ORDER.map((jur) => {
                  const cfg = draft.jurusanConfig[jur];
                  return (
                    <tr key={jur} className="hover:bg-amber-50/30">
                      <td className="px-4 py-3 border-r border-slate-200">
                        <div className="font-bold text-slate-900">{jur}</div>
                        <div className="text-[11px] text-slate-500">{cfg.nama}</div>
                      </td>
                      <td className="px-3 py-3 text-center font-mono tabular-nums text-slate-700 border-r border-slate-200">
                        {cfg.kuotaPerTahun}
                      </td>
                      {yearCodes3.map((code) => {
                        const key = `${code}_${jur}`;
                        const k1Actual = autoFallbackMap[key] ?? 0;
                        const valStr = pendaftarDraft[key] ?? '';
                        const parsed = valStr.trim() ? parseInt(valStr, 10) : null;
                        const isOver = parsed !== null && cfg.kuotaPerTahun > 0 && parsed > cfg.kuotaPerTahun;
                        return (
                          <FragmentPendaftarPair
                            key={key}
                            valStr={valStr}
                            k1Actual={k1Actual}
                            isOver={isOver}
                            onChange={(v) =>
                              setPendaftarDraft((prev) => ({
                                ...prev,
                                [key]: v.replace(/[^0-9]/g, '').slice(0, 5),
                              }))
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
          <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-600 flex flex-wrap items-center justify-between gap-2">
            <span>
              Sel berwarna <strong className="text-[#B45309]">oranye</strong> menandakan jumlah pendaftar melebihi kuota daya tampung per tahun.
            </span>
            <span>
              Perubahan pendaftar otomatis tersinkron ke <strong>Rekapitulasi 3 Tahun Terakhir</strong> setelah disimpan.
            </span>
          </div>
        </section>
      )}

      {section === 'pegawai' && (
        <MasterPegawaiSection
          pegawaiList={pegawaiList}
          onCreatePegawai={onCreatePegawai}
          onUpdatePegawai={onUpdatePegawai}
          onDeletePegawai={onDeletePegawai}
          onBulkImportPegawai={onBulkImportPegawai}
        />
      )}
    </div>
  );
}

function FragmentPendaftarPair({
  valStr,
  k1Actual,
  isOver,
  onChange,
}: {
  valStr: string;
  k1Actual: number;
  isOver: boolean;
  onChange: (val: string) => void;
}) {
  return (
    <>
      <td className="px-2 py-2.5 text-center border-r border-slate-200">
        <input
          type="text"
          inputMode="numeric"
          value={valStr}
          placeholder={`Auto: ${k1Actual}`}
          onChange={(e) => onChange(e.target.value)}
          className={`w-24 text-center px-2 py-1.5 text-xs font-mono font-semibold border rounded-md focus:outline-none focus:ring-2 focus:ring-amber-500 ${
            isOver
              ? 'border-amber-400 bg-amber-50 text-[#B45309]'
              : 'border-slate-300 bg-white text-slate-900'
          }`}
        />
      </td>
      <td className="px-2 py-2.5 text-center font-mono tabular-nums text-slate-600 border-r last:border-r-0 border-slate-200">
        {k1Actual}
      </td>
    </>
  );
}
