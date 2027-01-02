import { useRef, useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  Download,
  Eye,
  FileDown,
  ImagePlus,
  Pencil,
  Plus,
  Printer,
  Save,
  Search,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  MasterPegawai,
  MasterPegawaiInput,
  SkBidang,
  SkLampiranRow,
  SkStatus,
} from '../types/induk';
import {
  deleteSkAssetSetting,
  saveSkAssetSetting,
  saveSkCustomPeriodes,
  toggleSkAssetEnabled,
  type SkFormInput,
} from '../lib/firestoreService';
import { SK_BIDANG_META, SK_PERIODE_OPTIONS } from '../lib/skTemplates';
import { exportSkToPDF } from '../lib/skPdfExport';
import {
  addCustomPeriode,
  clearKopImage,
  clearStempelImage,
  clearTtdImage,
  loadKopEnabled,
  loadKopImage,
  loadStempelEnabled,
  loadStempelImage,
  loadTtdEnabled,
  loadTtdImage,
  saveKopEnabled,
  saveKopImageFile,
  saveStempelEnabled,
  saveStempelImageFile,
  saveTtdEnabled,
  saveTtdImageFile,
} from '../lib/skAssets';
import {
  buildYayasanDiktumText,
  buildYayasanLampiranRows,
  downloadYayasanDiktumTemplate,
  parseYayasanDiktum,
  parseYayasanDiktumFile,
  type YayasanDiktumData,
} from '../lib/skYayasanDiktum';

interface SkEditorModalProps {
  open: boolean;
  initialDraft: SkFormInput | null;
  regulasiUtama?: string;
  kopImage?: string | null;
  kopEnabled?: boolean;
  ttdImage?: string | null;
  ttdEnabled?: boolean;
  stempelImage?: string | null;
  stempelEnabled?: boolean;
  customPeriodes?: string[];
  pegawaiList?: MasterPegawai[];
  onOpenMasterPegawai?: () => void;
  onCreatePegawai?: (input: MasterPegawaiInput) => Promise<void>;
  onKopChange?: (img: string | null, enabled: boolean) => void;
  onTtdChange?: (img: string | null, enabled: boolean) => void;
  onStempelChange?: (img: string | null, enabled: boolean) => void;
  onCustomPeriodesChange?: (next: string[]) => void;
  onClose: () => void;
  onSave: (draft: SkFormInput) => Promise<void>;
}

export function SkEditorModal({
  open,
  initialDraft,
  regulasiUtama,
  kopImage: externalKopImage,
  kopEnabled: externalKopEnabled,
  ttdImage: externalTtdImage,
  ttdEnabled: externalTtdEnabled,
  stempelImage: externalStempelImage,
  stempelEnabled: externalStempelEnabled,
  customPeriodes: externalCustomPeriodes,
  pegawaiList = [],
  onOpenMasterPegawai,
  onCreatePegawai,
  onKopChange,
  onTtdChange,
  onStempelChange,
  onCustomPeriodesChange,
  onClose,
  onSave,
}: SkEditorModalProps) {
  const [prevKey, setPrevKey] = useState<string>('');
  const [mode, setMode] = useState<'edit' | 'preview'>('edit');
  const [form, setForm] = useState<SkFormInput | null>(initialDraft);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [localKopImage, setLocalKopImage] = useState<string | null>(() => loadKopImage());
  const [localKopEnabled, setLocalKopEnabled] = useState<boolean>(() => loadKopEnabled());
  const [kopUploading, setKopUploading] = useState(false);
  const kopInputRef = useRef<HTMLInputElement | null>(null);
  const [localTtdImage, setLocalTtdImage] = useState<string | null>(() => loadTtdImage());
  const [localTtdEnabled, setLocalTtdEnabled] = useState<boolean>(() => loadTtdEnabled());
  const [ttdUploading, setTtdUploading] = useState(false);
  const ttdInputRef = useRef<HTMLInputElement | null>(null);
  const [localStempelImage, setLocalStempelImage] = useState<string | null>(() => loadStempelImage());
  const [localStempelEnabled, setLocalStempelEnabled] = useState<boolean>(() => loadStempelEnabled());
  const [stempelUploading, setStempelUploading] = useState(false);
  const stempelInputRef = useRef<HTMLInputElement | null>(null);
  const diktumFileRef = useRef<HTMLInputElement | null>(null);
  const [diktumFields, setDiktumFields] = useState<YayasanDiktumData>(() =>
    parseYayasanDiktum(initialDraft?.menetapkan ?? '')
  );
  const [uploadedDiktumRows, setUploadedDiktumRows] = useState<YayasanDiktumData[]>([]);
  const [selectedUploadedIdx, setSelectedUploadedIdx] = useState(0);
  const [diktumUploading, setDiktumUploading] = useState(false);

  // Master Pegawai picker for Lampiran I
  const [pegawaiPickerOpen, setPegawaiPickerOpen] = useState(false);
  const [pegawaiSearch, setPegawaiSearch] = useState('');
  const [selectedPegawaiIds, setSelectedPegawaiIds] = useState<string[]>([]);
  const [replaceLampiranOnApply, setReplaceLampiranOnApply] = useState(false);

  // Quick-add signer to Master Pegawai
  const [signerFormOpen, setSignerFormOpen] = useState(false);
  const [signerNama, setSignerNama] = useState('');
  const [signerNip, setSignerNip] = useState('');
  const [signerJabatan, setSignerJabatan] = useState('Kepala Sekolah');
  const [signerKeterangan, setSignerKeterangan] = useState('');
  const [signerSaving, setSignerSaving] = useState(false);
  const [signerError, setSignerError] = useState<string | null>(null);

  const activeKopImage = externalKopImage !== undefined ? externalKopImage : localKopImage;
  const activeKopEnabled = externalKopEnabled !== undefined ? externalKopEnabled : localKopEnabled;
  const activeTtdImage = externalTtdImage !== undefined ? externalTtdImage : localTtdImage;
  const activeTtdEnabled = externalTtdEnabled !== undefined ? externalTtdEnabled : localTtdEnabled;
  const activeStempelImage = externalStempelImage !== undefined ? externalStempelImage : localStempelImage;
  const activeStempelEnabled = externalStempelEnabled !== undefined ? externalStempelEnabled : localStempelEnabled;

  const currentKey =
    open && initialDraft
      ? `${initialDraft.id ?? 'new'}_${initialDraft.templateKey}_${initialDraft.periode}`
      : '';
  if (currentKey !== prevKey) {
    setPrevKey(currentKey);
    if (open && initialDraft) {
      setForm({
        ...initialDraft,
        lampiranRows: initialDraft.lampiranRows.map((r) => ({ ...r })),
        lampiran2Title:
          initialDraft.lampiran2Title ??
          `URAIAN TUGAS, JADWAL PELAKSANAAN & KETENTUAN TEKNIS — ${initialDraft.judul.toUpperCase()}`,
        lampiran2Rows: (initialDraft.lampiran2Rows ?? []).map((r) => ({ ...r })),
      });
      setDiktumFields(parseYayasanDiktum(initialDraft.menetapkan));
      setUploadedDiktumRows([]);
      setSelectedUploadedIdx(0);
      setPegawaiPickerOpen(false);
      setPegawaiSearch('');
      setSelectedPegawaiIds([]);
      setReplaceLampiranOnApply(false);
      setSignerFormOpen(false);
      setSignerError(null);
      setMode('edit');
      setFeedback(null);
      setCopied(false);
    }
  }

  if (!open || !form) return null;

  const bidangMeta = SK_BIDANG_META[form.bidang];
  const allPeriodeSuggestions = Array.from(
    new Set([...SK_PERIODE_OPTIONS, ...(externalCustomPeriodes ?? [])])
  );
  const lampiran2Rows = form.lampiran2Rows ?? [];

  function updateField<K extends keyof SkFormInput>(key: K, value: SkFormInput[K]) {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
  }

  function updateDiktumField<K extends keyof YayasanDiktumData>(
    key: K,
    value: YayasanDiktumData[K]
  ) {
    const next = { ...diktumFields, [key]: value };
    setDiktumFields(next);
    setForm((curr) =>
      curr ? { ...curr, menetapkan: buildYayasanDiktumText(next) } : curr
    );
  }

  function applyUploadedRow(idx: number, rows = uploadedDiktumRows) {
    const picked = rows[idx];
    if (!picked) return;
    setSelectedUploadedIdx(idx);
    setDiktumFields(picked);
    setForm((curr) =>
      curr ? { ...curr, menetapkan: buildYayasanDiktumText(picked) } : curr
    );
  }

  async function handleUploadDiktumFile(file: File | null) {
    if (!file) return;
    setDiktumUploading(true);
    setFeedback(null);
    try {
      const { primary, allRows } = await parseYayasanDiktumFile(file);
      setUploadedDiktumRows(allRows);
      setSelectedUploadedIdx(0);
      setDiktumFields(primary);
      setForm((curr) => {
        if (!curr) return curr;
        return {
          ...curr,
          menetapkan: buildYayasanDiktumText(primary),
          lampiranRows: buildYayasanLampiranRows(allRows),
        };
      });
      setFeedback({
        type: 'ok',
        text: `Berhasil membaca ${allRows.length} baris dari "${file.name}". Kolom Diktum dan Lampiran I sudah terisi otomatis.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal membaca file Excel/CSV.',
      });
    } finally {
      setDiktumUploading(false);
      if (diktumFileRef.current) diktumFileRef.current.value = '';
    }
  }

  function updateLampiranRow(
    sheet: 1 | 2,
    idx: number,
    key: keyof SkLampiranRow,
    value: string
  ) {
    setForm((prev) => {
      if (!prev) return prev;
      if (sheet === 1) {
        const rows = prev.lampiranRows.map((r, i) => (i === idx ? { ...r, [key]: value } : r));
        return { ...prev, lampiranRows: rows };
      }
      const rows = (prev.lampiran2Rows ?? []).map((r, i) =>
        i === idx ? { ...r, [key]: value } : r
      );
      return { ...prev, lampiran2Rows: rows };
    });
  }

  function addLampiranRow(sheet: 1 | 2) {
    setForm((prev) => {
      if (!prev) return prev;
      if (sheet === 1) {
        return {
          ...prev,
          lampiranRows: [
            ...prev.lampiranRows,
            { nama: '', nipNiy: '', jabatan: '', keterangan: '' },
          ],
        };
      }
      return {
        ...prev,
        lampiran2Rows: [
          ...(prev.lampiran2Rows ?? []),
          { nama: '', nipNiy: '', jabatan: '', keterangan: '' },
        ],
      };
    });
  }

  function removeLampiranRow(sheet: 1 | 2, idx: number) {
    setForm((prev) => {
      if (!prev) return prev;
      if (sheet === 1) {
        return {
          ...prev,
          lampiranRows: prev.lampiranRows.filter((_, i) => i !== idx),
        };
      }
      return {
        ...prev,
        lampiran2Rows: (prev.lampiran2Rows ?? []).filter((_, i) => i !== idx),
      };
    });
  }

  function applyPegawaiToRow(idx: number, pegawaiId: string) {
    const picked = pegawaiList.find((p) => p.id === pegawaiId);
    if (!picked) return;
    setForm((prev) => {
      if (!prev) return prev;
      const rows = prev.lampiranRows.map((r, i) =>
        i === idx
          ? {
              nama: picked.nama,
              nipNiy: picked.nipNiy,
              jabatan: picked.jabatan,
              keterangan: r.keterangan.trim() ? r.keterangan : picked.keterangan,
            }
          : r
      );
      return { ...prev, lampiranRows: rows };
    });
  }

  function toggleSelectedPegawai(id: string) {
    setSelectedPegawaiIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function handleApplySelectedPegawai() {
    if (selectedPegawaiIds.length === 0) return;
    const chosenSet = new Set(selectedPegawaiIds);
    const chosenRows: SkLampiranRow[] = [...pegawaiList]
      .sort((a, b) => a.nama.localeCompare(b.nama, 'id'))
      .filter((p) => chosenSet.has(p.id))
      .map((p) => ({
        nama: p.nama,
        nipNiy: p.nipNiy,
        jabatan: p.jabatan,
        keterangan: p.keterangan,
      }));

    setForm((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        lampiranRows: replaceLampiranOnApply
          ? chosenRows
          : [...prev.lampiranRows, ...chosenRows],
      };
    });
    setFeedback({
      type: 'ok',
      text: replaceLampiranOnApply
        ? `Lampiran I diganti dengan ${chosenRows.length} pegawai dari Data Master.`
        : `${chosenRows.length} pegawai dari Data Master ditambahkan ke Lampiran I.`,
    });
    setSelectedPegawaiIds([]);
    setPegawaiPickerOpen(false);
  }

  function applyPegawaiToSigner(pegawaiId: string) {
    const picked = pegawaiList.find((p) => p.id === pegawaiId);
    if (!picked) return;
    setForm((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        namaPenandatangan: picked.nama.slice(0, 120),
        nipPenandatangan: picked.nipNiy.slice(0, 60),
        jabatanPenandatangan: picked.jabatan.trim()
          ? picked.jabatan.trim().slice(0, 100)
          : prev.jabatanPenandatangan,
      };
    });
    setFeedback({
      type: 'ok',
      text: `Penandatangan diisi otomatis dari Data Pegawai: ${picked.nama}.`,
    });
  }

  function openSignerAddForm() {
    if (!form) return;
    setSignerNama(form.namaPenandatangan.trim());
    setSignerNip(form.nipPenandatangan.trim());
    setSignerJabatan(form.jabatanPenandatangan.trim() || 'Kepala Sekolah');
    setSignerKeterangan('Penandatangan SK');
    setSignerError(null);
    setSignerFormOpen(true);
  }

  async function handleSaveNewSigner() {
    if (!onCreatePegawai) return;
    const nama = signerNama.trim().slice(0, 120);
    if (nama.length < 2) {
      setSignerError('Nama penandatangan minimal 2 karakter.');
      return;
    }
    const nipNiy = signerNip.trim().slice(0, 60);
    const jabatan = signerJabatan.trim().slice(0, 120);
    const keterangan = signerKeterangan.trim().slice(0, 250);

    const alreadyExists = pegawaiList.some(
      (p) => p.nama.trim().toLowerCase() === nama.toLowerCase()
    );
    if (alreadyExists) {
      setSignerError('Nama pegawai tersebut sudah ada di Data Pegawai. Pilih dari dropdown.');
      return;
    }

    setSignerSaving(true);
    setSignerError(null);
    try {
      await onCreatePegawai({ nama, nipNiy, jabatan, keterangan });
      setForm((prev) =>
        prev
          ? {
              ...prev,
              namaPenandatangan: nama,
              nipPenandatangan: nipNiy,
              jabatanPenandatangan: jabatan ? jabatan.slice(0, 100) : prev.jabatanPenandatangan,
            }
          : prev
      );
      setSignerFormOpen(false);
      setFeedback({
        type: 'ok',
        text: `${nama} berhasil ditambahkan & disimpan ke Data Pegawai serta dipasang sebagai penandatangan.`,
      });
    } catch (err) {
      setSignerError(
        err instanceof Error ? err.message : 'Gagal menyimpan penandatangan ke Data Pegawai.'
      );
    } finally {
      setSignerSaving(false);
    }
  }

  async function handleUploadKop(file: File | null) {
    if (!file) return;
    setKopUploading(true);
    setFeedback(null);
    try {
      const dataUrl = await saveKopImageFile(file);
      setLocalKopImage(dataUrl);
      setLocalKopEnabled(true);
      onKopChange?.(dataUrl, true);
      await saveSkAssetSetting('kop', dataUrl, true);
      setFeedback({ type: 'ok', text: 'Gambar Kop Sekolah tersimpan ke database dan aktif untuk cetak PDF di semua perangkat.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal mengunggah gambar Kop Sekolah.',
      });
    } finally {
      setKopUploading(false);
      if (kopInputRef.current) kopInputRef.current.value = '';
    }
  }

  async function handleRemoveKop() {
    clearKopImage();
    setLocalKopImage(null);
    setLocalKopEnabled(false);
    onKopChange?.(null, false);
    try {
      await deleteSkAssetSetting('kop');
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menghapus gambar Kop dari database.',
      });
    }
  }

  async function handleToggleKop(enabled: boolean) {
    saveKopEnabled(enabled);
    setLocalKopEnabled(enabled);
    onKopChange?.(activeKopImage, enabled);
    try {
      await toggleSkAssetEnabled('kop', enabled, activeKopImage);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyinkronkan status Kop Sekolah.',
      });
    }
  }

  async function handleUploadTtd(file: File | null) {
    if (!file) return;
    setTtdUploading(true);
    setFeedback(null);
    try {
      const dataUrl = await saveTtdImageFile(file);
      setLocalTtdImage(dataUrl);
      setLocalTtdEnabled(true);
      onTtdChange?.(dataUrl, true);
      await saveSkAssetSetting('ttd', dataUrl, true);
      setFeedback({ type: 'ok', text: 'Gambar Tanda Tangan tersimpan ke database dan aktif di semua perangkat.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal mengunggah gambar Tanda Tangan.',
      });
    } finally {
      setTtdUploading(false);
      if (ttdInputRef.current) ttdInputRef.current.value = '';
    }
  }

  async function handleRemoveTtd() {
    clearTtdImage();
    setLocalTtdImage(null);
    setLocalTtdEnabled(false);
    onTtdChange?.(null, false);
    try {
      await deleteSkAssetSetting('ttd');
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menghapus Tanda Tangan dari database.',
      });
    }
  }

  async function handleToggleTtd(enabled: boolean) {
    saveTtdEnabled(enabled);
    setLocalTtdEnabled(enabled);
    onTtdChange?.(activeTtdImage, enabled);
    try {
      await toggleSkAssetEnabled('ttd', enabled, activeTtdImage);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyinkronkan status Tanda Tangan.',
      });
    }
  }

  async function handleUploadStempel(file: File | null) {
    if (!file) return;
    setStempelUploading(true);
    setFeedback(null);
    try {
      const dataUrl = await saveStempelImageFile(file);
      setLocalStempelImage(dataUrl);
      setLocalStempelEnabled(true);
      onStempelChange?.(dataUrl, true);
      await saveSkAssetSetting('stempel', dataUrl, true);
      setFeedback({ type: 'ok', text: 'Gambar Stempel tersimpan ke database dan aktif di semua perangkat.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal mengunggah gambar Stempel.',
      });
    } finally {
      setStempelUploading(false);
      if (stempelInputRef.current) stempelInputRef.current.value = '';
    }
  }

  async function handleRemoveStempel() {
    clearStempelImage();
    setLocalStempelImage(null);
    setLocalStempelEnabled(false);
    onStempelChange?.(null, false);
    try {
      await deleteSkAssetSetting('stempel');
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menghapus Stempel dari database.',
      });
    }
  }

  async function handleToggleStempel(enabled: boolean) {
    saveStempelEnabled(enabled);
    setLocalStempelEnabled(enabled);
    onStempelChange?.(activeStempelImage, enabled);
    try {
      await toggleSkAssetEnabled('stempel', enabled, activeStempelImage);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyinkronkan status Stempel.',
      });
    }
  }

  function buildPlainText(): string {
    if (!form) return '';
    const parts = [
      form.namaYayasan ? form.namaYayasan.toUpperCase() : '',
      form.namaSekolah.toUpperCase(),
      form.alamatSekolah,
      '========================================',
      `SURAT KEPUTUSAN ${form.jabatanPenandatangan.toUpperCase()}`,
      `Nomor: ${form.nomorSk}`,
      'TENTANG',
      form.tentang.toUpperCase(),
      `Periode: ${form.periode}`,
      '',
      `${form.jabatanPenandatangan.toUpperCase()} ${form.namaSekolah.toUpperCase()},`,
      '',
      'Menimbang:',
      form.menimbang,
      '',
      'Mengingat:',
      form.mengingat,
      form.memperhatikan.trim() ? `\nMemperhatikan:\n${form.memperhatikan}` : '',
      '',
      'MEMUTUSKAN',
      'Menetapkan:',
      form.menetapkan,
      '',
      `Ditetapkan di : ${form.tempatDitetapkan}`,
      `Pada tanggal  : ${form.tanggalDitetapkan}`,
      `${form.jabatanPenandatangan},`,
      '',
      form.namaPenandatangan,
      form.nipPenandatangan,
      form.tembusan.trim() ? `\nTembusan:\n${form.tembusan}` : '',
    ];
    if (form.lampiranRows.length > 0) {
      parts.push('', `LAMPIRAN I: ${form.lampiranTitle}`);
      form.lampiranRows.forEach((r, i) => {
        parts.push(`${i + 1}. ${r.nama} | ${r.nipNiy} | ${r.jabatan} | ${r.keterangan}`);
      });
    }
    if ((form.lampiran2Rows ?? []).length > 0) {
      parts.push('', `LAMPIRAN II: ${form.lampiran2Title || ''}`);
      (form.lampiran2Rows ?? []).forEach((r, i) => {
        parts.push(`${i + 1}. ${r.nama} | ${r.nipNiy} | ${r.jabatan} | ${r.keterangan}`);
      });
    }
    return parts.filter((p) => p !== '').join('\n');
  }

  async function handleCopyText() {
    try {
      await navigator.clipboard.writeText(buildPlainText());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setFeedback({ type: 'err', text: 'Gagal menyalin teks ke clipboard.' });
    }
  }

  function handleExportPdf() {
    if (!form) return;
    exportSkToPDF({
      ...form,
      kopImageDataUrl: activeKopEnabled ? activeKopImage : null,
      ttdImageDataUrl: activeTtdEnabled ? activeTtdImage : null,
      stempelImageDataUrl: activeStempelEnabled ? activeStempelImage : null,
    });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    setFeedback(null);
    try {
      const cleanedPeriode = form.periode.trim();
      if (cleanedPeriode.length >= 4 && !SK_PERIODE_OPTIONS.includes(cleanedPeriode)) {
        const nextList = addCustomPeriode(cleanedPeriode, externalCustomPeriodes);
        onCustomPeriodesChange?.(nextList);
        await saveSkCustomPeriodes(nextList);
      }
      await onSave({
        ...form,
        periode: cleanedPeriode,
      });
      setFeedback({
        type: 'ok',
        text:
          form.status === 'diterbitkan'
            ? 'SK berhasil disimpan dengan status Diterbitkan.'
            : 'Draf SK berhasil disimpan ke arsip sekolah.',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan draf SK.',
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sk-editor-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-5xl max-h-[94vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-start justify-between gap-4 bg-white">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 mb-0.5">
              <span className={`px-2 py-0.5 rounded border font-semibold ${bidangMeta.badgeClass}`}>
                {bidangMeta.shortLabel}
              </span>
              {regulasiUtama && (
                <span className="font-medium text-slate-700">Acuan: {regulasiUtama}</span>
              )}
            </div>
            <h2 id="sk-editor-title" className="text-base font-bold text-slate-900 truncate">
              {form.judul}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer shrink-0"
            aria-label="Tutup editor SK"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-toolbar */}
        <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setMode('edit')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                mode === 'edit' ? 'bg-white text-[#0F766E] shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Pencil className="w-3.5 h-3.5" />
              Edit Draf
            </button>
            <button
              type="button"
              onClick={() => setMode('preview')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                mode === 'preview' ? 'bg-white text-[#0F766E] shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              Pratinjau Resmi F4 (3 Hal.)
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyText()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer whitespace-nowrap"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Teks Disalin' : 'Salin Teks'}
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-slate-900 bg-[#FFEB3B] hover:bg-yellow-400 border border-amber-400 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak PDF F4 (2 Lampiran)
            </button>
          </div>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-5">
          {feedback && (
            <div
              className={`p-3 rounded-lg text-xs font-medium ${
                feedback.type === 'ok'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-red-50 text-red-700 border border-red-200'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {mode === 'edit' ? (
            <div className="space-y-5">
              {/* Kop Sekolah Image Upload Strip */}
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                    <ImagePlus className="w-4 h-4 text-[#0F766E]" />
                    <span>Gambar Kop Sekolah (untuk Cetak PDF)</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={kopInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => void handleUploadKop(e.target.files?.[0] ?? null)}
                      className="hidden"
                      id="sk-editor-kop-upload"
                    />
                    <label
                      htmlFor="sk-editor-kop-upload"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-[#0F766E] bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-md cursor-pointer"
                    >
                      <ImagePlus className="w-3.5 h-3.5" />
                      {kopUploading ? 'Memproses...' : activeKopImage ? 'Ganti Gambar Kop' : 'Upload Gambar Kop'}
                    </label>
                    {activeKopImage && (
                      <>
                        <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-700 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={activeKopEnabled}
                            onChange={(e) => handleToggleKop(e.target.checked)}
                            className="rounded border-slate-300 text-[#0F766E] focus:ring-teal-600"
                          />
                          Aktifkan
                        </label>
                        <button
                          type="button"
                          onClick={handleRemoveKop}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          Hapus
                        </button>
                      </>
                    )}
                  </div>
                </div>
                {activeKopImage && activeKopEnabled && (
                  <div className="bg-white border border-slate-200 rounded-md p-2 flex justify-center">
                    <img
                      src={activeKopImage}
                      alt="Pratinjau Kop Sekolah"
                      className="max-h-20 w-auto object-contain"
                    />
                  </div>
                )}
              </div>

              {/* Metadata & Kop Teks */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
                <div className="md:col-span-4">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nomor SK</label>
                  <input
                    type="text"
                    value={form.nomorSk}
                    onChange={(e) => updateField('nomorSk', e.target.value)}
                    required
                    maxLength={120}
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <div className="md:col-span-4">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Periode / Semester (Bisa Ketik Manual)
                  </label>
                  <input
                    type="text"
                    list="sk-editor-periode-list"
                    value={form.periode}
                    onChange={(e) => updateField('periode', e.target.value)}
                    placeholder="Contoh: 2007/2008 atau 2026/2027 Semester Ganjil"
                    required
                    minLength={4}
                    maxLength={80}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  <datalist id="sk-editor-periode-list">
                    {allPeriodeSuggestions.map((p) => (
                      <option key={p} value={p} />
                    ))}
                  </datalist>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => updateField('status', e.target.value as SkStatus)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    <option value="draf">Draf</option>
                    <option value="diterbitkan">Diterbitkan</option>
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Bidang</label>
                  <select
                    value={form.bidang}
                    onChange={(e) => updateField('bidang', e.target.value as SkBidang)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    <option value="kurikulum">Kurikulum</option>
                    <option value="kesiswaan">Kesiswaan</option>
                    <option value="manajemen">Manajemen</option>
                    <option value="kepegawaian">Kepegawaian</option>
                  </select>
                </div>

                <div className="md:col-span-6">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Yayasan / Instansi Induk (Kop Teks Cadangan)
                  </label>
                  <input
                    type="text"
                    value={form.namaYayasan}
                    onChange={(e) => updateField('namaYayasan', e.target.value)}
                    maxLength={160}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <div className="md:col-span-6">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Satuan Pendidikan / Sekolah
                  </label>
                  <input
                    type="text"
                    value={form.namaSekolah}
                    onChange={(e) => updateField('namaSekolah', e.target.value)}
                    required
                    maxLength={160}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <div className="md:col-span-12">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Alamat Kop Surat (bisa multi-baris untuk Akte Notaris / Sekretariat)
                  </label>
                  <textarea
                    value={form.alamatSekolah}
                    onChange={(e) => updateField('alamatSekolah', e.target.value)}
                    rows={2}
                    maxLength={250}
                    className="w-full px-3 py-2 text-xs leading-relaxed border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <div className="md:col-span-12">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tentang / Perihal SK
                  </label>
                  <input
                    type="text"
                    value={form.tentang}
                    onChange={(e) => updateField('tentang', e.target.value)}
                    required
                    maxLength={300}
                    className="w-full px-3 py-2 text-xs font-semibold border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>

              {/* Legal Body */}
              <div className="space-y-3.5 border-t border-slate-200 pt-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Menimbang (satu poin per baris)
                  </label>
                  <textarea
                    value={form.menimbang}
                    onChange={(e) => updateField('menimbang', e.target.value)}
                    rows={4}
                    maxLength={4000}
                    required
                    className="w-full px-3 py-2 text-xs leading-relaxed border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Mengingat / Dasar Hukum Terbaru (satu regulasi per baris)
                  </label>
                  <textarea
                    value={form.mengingat}
                    onChange={(e) => updateField('mengingat', e.target.value)}
                    rows={4}
                    maxLength={5000}
                    required
                    className="w-full px-3 py-2 text-xs leading-relaxed border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Memperhatikan (opsional)
                  </label>
                  <textarea
                    value={form.memperhatikan}
                    onChange={(e) => updateField('memperhatikan', e.target.value)}
                    rows={2}
                    maxLength={3000}
                    className="w-full px-3 py-2 text-xs leading-relaxed border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <div className="space-y-3">
                  {form.templateKey === 'pengangkatan_kepala_sekolah_yayasan' && (
                    <div className="p-4 rounded-xl bg-teal-50/50 border border-teal-200 space-y-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="text-xs font-bold text-[#0F766E]">
                            Menu Kolom MEMUTUSKAN / Menetapkan (Isi Cepat / Upload)
                          </h3>
                          <p className="text-[11px] text-slate-600">
                            Isi kolom di bawah atau unggah file Excel/CSV agar Alamat, Pendidikan, Tempat Bertugas, dan Tugas Tambahan terisi otomatis.
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={downloadYayasanDiktumTemplate}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg cursor-pointer whitespace-nowrap"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Template Excel
                          </button>
                          <input
                            ref={diktumFileRef}
                            type="file"
                            accept=".xlsx,.xls,.csv"
                            onChange={(e) => void handleUploadDiktumFile(e.target.files?.[0] ?? null)}
                            className="hidden"
                            id="sk-diktum-upload"
                          />
                          <label
                            htmlFor="sk-diktum-upload"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold text-white bg-[#0F766E] hover:bg-teal-800 rounded-lg cursor-pointer whitespace-nowrap"
                          >
                            <Upload className="w-3.5 h-3.5" />
                            {diktumUploading ? 'Membaca File...' : 'Upload Excel / CSV'}
                          </label>
                        </div>
                      </div>

                      {uploadedDiktumRows.length > 1 && (
                        <div className="flex flex-wrap items-center gap-2 bg-white border border-teal-200 rounded-lg px-3 py-2">
                          <label
                            htmlFor="sk-diktum-pick-row"
                            className="text-[11px] font-semibold text-slate-700 whitespace-nowrap"
                          >
                            Pilih Data dari File ({uploadedDiktumRows.length} baris):
                          </label>
                          <select
                            id="sk-diktum-pick-row"
                            value={selectedUploadedIdx}
                            onChange={(e) => applyUploadedRow(Number(e.target.value))}
                            className="flex-1 min-w-[200px] px-2.5 py-1 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
                          >
                            {uploadedDiktumRows.map((row, idx) => (
                              <option key={idx} value={idx}>
                                {idx + 1}. {row.nama || '(Tanpa Nama)'} — {row.tugasTambahan || row.tempatBertugas || '-'}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                        <div className="md:col-span-6">
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Nama Lengkap
                          </label>
                          <input
                            type="text"
                            value={diktumFields.nama}
                            onChange={(e) => updateDiktumField('nama', e.target.value)}
                            placeholder="Contoh: FACHRUR ROZI, S.Pd.I, M.Pd"
                            className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                          />
                        </div>
                        <div className="md:col-span-6">
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Tempat, Tanggal Lahir
                          </label>
                          <input
                            type="text"
                            value={diktumFields.ttl}
                            onChange={(e) => updateDiktumField('ttl', e.target.value)}
                            placeholder="Contoh: Pasuruan, 18 Desember 1986"
                            className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                          />
                        </div>
                        <div className="md:col-span-6">
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Alamat
                          </label>
                          <input
                            type="text"
                            value={diktumFields.alamat}
                            onChange={(e) => updateDiktumField('alamat', e.target.value)}
                            placeholder="Contoh: Kalirejo Gondangwetan Pasuruan"
                            className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                          />
                        </div>
                        <div className="md:col-span-3">
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Pendidikan Akhir
                          </label>
                          <input
                            type="text"
                            list="sk-pendidikan-list"
                            value={diktumFields.pendidikan}
                            onChange={(e) => updateDiktumField('pendidikan', e.target.value)}
                            placeholder="Contoh: S2"
                            className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                          />
                          <datalist id="sk-pendidikan-list">
                            <option value="SMA/SMK" />
                            <option value="D3" />
                            <option value="S1" />
                            <option value="S2" />
                            <option value="S3" />
                          </datalist>
                        </div>
                        <div className="md:col-span-3">
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            TMT / Tanggal Mulai
                          </label>
                          <input
                            type="text"
                            value={diktumFields.tmt}
                            onChange={(e) => updateDiktumField('tmt', e.target.value)}
                            placeholder="Contoh: 27 April 2026"
                            className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                          />
                        </div>
                        <div className="md:col-span-4">
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Tempat Bertugas
                          </label>
                          <input
                            type="text"
                            value={diktumFields.tempatBertugas}
                            onChange={(e) => updateDiktumField('tempatBertugas', e.target.value)}
                            placeholder="Contoh: SMK Sabilillah"
                            className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                          />
                        </div>
                        <div className="md:col-span-5">
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Tugas Tambahan
                          </label>
                          <input
                            type="text"
                            value={diktumFields.tugasTambahan}
                            onChange={(e) => updateDiktumField('tugasTambahan', e.target.value)}
                            placeholder="Contoh: Kepala Sekolah SMK Sabilillah"
                            className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                          />
                        </div>
                        <div className="md:col-span-3">
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Masa Berlaku
                          </label>
                          <input
                            type="text"
                            value={diktumFields.masaBerlaku}
                            onChange={(e) => updateDiktumField('masaBerlaku', e.target.value)}
                            placeholder="Contoh: 2 (Dua) tahun s/d 2028"
                            className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      MEMUTUSKAN / Menetapkan (Diktum KESATU, KEDUA, dst.)
                    </label>
                    <textarea
                      value={form.menetapkan}
                      onChange={(e) => {
                        const val = e.target.value;
                        updateField('menetapkan', val);
                        if (form.templateKey === 'pengangkatan_kepala_sekolah_yayasan') {
                          setDiktumFields(parseYayasanDiktum(val));
                        }
                      }}
                      rows={form.templateKey === 'pengangkatan_kepala_sekolah_yayasan' ? 8 : 5}
                      maxLength={5000}
                      required
                      className="w-full px-3 py-2 text-xs leading-relaxed border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </div>
                </div>
              </div>

              {/* Penandatangan, Tembusan & Upload Tanda Tangan / Stempel */}
              <div className="border-t border-slate-200 pt-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-bold text-slate-800">
                    Pengesahan, Penandatangan &amp; Tembusan (Ukuran Kertas F4 · 215 × 330 mm)
                  </h3>
                  <span className="text-[11px] text-slate-500">
                    Jarak tanda tangan dan tembusan otomatis dirapikan normal
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
                  <div className="lg:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Tempat Ditetapkan
                    </label>
                    <input
                      type="text"
                      value={form.tempatDitetapkan}
                      onChange={(e) => updateField('tempatDitetapkan', e.target.value)}
                      placeholder="Kalirejo"
                      maxLength={80}
                      required
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </div>
                  <div className="lg:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Tanggal Ditetapkan
                    </label>
                    <input
                      type="text"
                      value={form.tanggalDitetapkan}
                      onChange={(e) => updateField('tanggalDitetapkan', e.target.value)}
                      placeholder="27 April 2026"
                      maxLength={40}
                      required
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </div>
                  <div className="lg:col-span-3">
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Jabatan Penandatangan
                    </label>
                    <select
                      value={form.jabatanPenandatangan}
                      onChange={(e) => updateField('jabatanPenandatangan', e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    >
                      <option value="Ketua Yayasan">Ketua Yayasan</option>
                      <option value="Kepala Sekolah">Kepala Sekolah</option>
                      <option value="Plt. Kepala Sekolah">Plt. Kepala Sekolah</option>
                      {form.jabatanPenandatangan.trim() &&
                        ![
                          'Ketua Yayasan',
                          'Kepala Sekolah',
                          'Plt. Kepala Sekolah',
                        ].includes(form.jabatanPenandatangan) && (
                          <option value={form.jabatanPenandatangan}>
                            {form.jabatanPenandatangan}
                          </option>
                        )}
                    </select>
                  </div>
                  <div className="lg:col-span-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-1.5">
                      <label className="block text-[11px] font-semibold text-slate-700">
                        Nama Penandatangan
                      </label>
                      {onCreatePegawai && (
                        <button
                          type="button"
                          onClick={() => {
                            if (signerFormOpen) {
                              setSignerFormOpen(false);
                              setSignerError(null);
                            } else {
                              openSignerAddForm();
                            }
                          }}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded cursor-pointer whitespace-nowrap"
                        >
                          <Plus className="w-3 h-3" />
                          Tambah &amp; Simpan
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      value={form.namaPenandatangan}
                      onChange={(e) => updateField('namaPenandatangan', e.target.value)}
                      placeholder="Hj. MASKUROH"
                      maxLength={120}
                      className="w-full px-3 py-2 text-xs font-semibold border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                    <select
                      aria-label="Pilih Nama Penandatangan dari Data Pegawai"
                      value=""
                      onChange={(e) => {
                        if (e.target.value) applyPegawaiToSigner(e.target.value);
                      }}
                      className="w-full px-2 py-1 text-[10px] text-teal-800 bg-teal-50/70 border border-teal-200 rounded cursor-pointer"
                    >
                      <option value="">
                        {pegawaiList.length > 0
                          ? `-- Pilih dari Data Pegawai (${pegawaiList.length}) --`
                          : '-- Data Pegawai masih kosong --'}
                      </option>
                      {[...pegawaiList]
                        .sort((a, b) => a.nama.localeCompare(b.nama, 'id'))
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.nama}{p.jabatan ? ` (${p.jabatan})` : ''}
                          </option>
                        ))}
                    </select>
                  </div>
                  <div className="lg:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      NIP / NIY
                    </label>
                    <input
                      type="text"
                      value={form.nipPenandatangan}
                      onChange={(e) => updateField('nipPenandatangan', e.target.value)}
                      placeholder="Opsional"
                      maxLength={60}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </div>

                  {signerFormOpen && onCreatePegawai && (
                    <div className="sm:col-span-2 lg:col-span-12 p-3.5 rounded-lg bg-teal-50/70 border border-teal-200 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-teal-950">
                          <UserCheck className="w-4 h-4 text-[#0F766E]" />
                          Tambah &amp; Simpan Penandatangan ke Data Pegawai
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSignerFormOpen(false);
                            setSignerError(null);
                          }}
                          className="p-1 text-slate-500 hover:bg-teal-100 rounded cursor-pointer"
                          aria-label="Tutup form tambah penandatangan"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Nama Lengkap <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="text"
                            value={signerNama}
                            onChange={(e) => setSignerNama(e.target.value.slice(0, 120))}
                            placeholder="Contoh: H. Ahmad Fauzi, S.Pd."
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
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
                            className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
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
                            placeholder="Kepala Sekolah / Ketua Yayasan"
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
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
                            placeholder="Penandatangan SK"
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                          />
                        </div>
                      </div>

                      {signerError && (
                        <div className="text-[11px] text-red-700 bg-red-50 border border-red-200 rounded px-2.5 py-1.5">
                          {signerError}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        {onOpenMasterPegawai ? (
                          <button
                            type="button"
                            onClick={() => {
                              setSignerFormOpen(false);
                              onClose();
                              onOpenMasterPegawai();
                            }}
                            className="text-[11px] font-semibold text-teal-800 hover:underline cursor-pointer"
                          >
                            Kelola Data Pegawai Lengkap →
                          </button>
                        ) : (
                          <span />
                        )}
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
                            onClick={() => void handleSaveNewSigner()}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0F766E] hover:bg-teal-800 disabled:opacity-60 rounded-lg cursor-pointer"
                          >
                            <Save className="w-3.5 h-3.5" />
                            {signerSaving ? 'Menyimpan...' : 'Simpan ke Data Pegawai'}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                  <div className="sm:col-span-2 lg:col-span-12">
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Tembusan (satu instansi/pihak per baris)
                    </label>
                    <textarea
                      value={form.tembusan}
                      onChange={(e) => updateField('tembusan', e.target.value)}
                      rows={2}
                      maxLength={1000}
                      className="w-full px-3 py-2 text-xs leading-relaxed border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </div>
                </div>

                {/* Upload Tanda Tangan & Stempel */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                  {/* Tanda Tangan */}
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-800">
                        Upload Tanda Tangan (PNG/JPG)
                      </span>
                      <div className="flex items-center gap-2">
                        <input
                          ref={ttdInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={(e) => void handleUploadTtd(e.target.files?.[0] ?? null)}
                          className="hidden"
                          id="sk-editor-ttd-upload"
                        />
                        <label
                          htmlFor="sk-editor-ttd-upload"
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#0F766E] bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-md cursor-pointer"
                        >
                          <Upload className="w-3 h-3" />
                          {ttdUploading ? 'Memproses...' : activeTtdImage ? 'Ganti TTD' : 'Upload TTD'}
                        </label>
                        {activeTtdImage && (
                          <>
                            <label className="inline-flex items-center gap-1 text-[11px] text-slate-700 cursor-pointer select-none">
                              <input
                                type="checkbox"
                                checked={activeTtdEnabled}
                                onChange={(e) => handleToggleTtd(e.target.checked)}
                                className="rounded border-slate-300 text-[#0F766E] focus:ring-teal-600"
                              />
                              Aktif
                            </label>
                            <button
                              type="button"
                              onClick={handleRemoveTtd}
                              className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                              aria-label="Hapus tanda tangan"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                    {activeTtdImage && activeTtdEnabled ? (
                      <div className="bg-white border border-slate-200 rounded-md p-2 flex justify-center">
                        <img
                          src={activeTtdImage}
                          alt="Pratinjau Tanda Tangan"
                          className="max-h-14 w-auto object-contain"
                        />
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-500">
                        Disarankan PNG transparan. Otomatis tampil di SK utama dan 2 lembar Lampiran.
                      </p>
                    )}
                  </div>

                  {/* Stempel */}
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-800">
                        Upload Stempel Yayasan / Sekolah
                      </span>
                      <div className="flex items-center gap-2">
                        <input
                          ref={stempelInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={(e) => void handleUploadStempel(e.target.files?.[0] ?? null)}
                          className="hidden"
                          id="sk-editor-stempel-upload"
                        />
                        <label
                          htmlFor="sk-editor-stempel-upload"
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#1E40AF] bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md cursor-pointer"
                        >
                          <Upload className="w-3 h-3" />
                          {stempelUploading ? 'Memproses...' : activeStempelImage ? 'Ganti Stempel' : 'Upload Stempel'}
                        </label>
                        {activeStempelImage && (
                          <>
                            <label className="inline-flex items-center gap-1 text-[11px] text-slate-700 cursor-pointer select-none">
                              <input
                                type="checkbox"
                                checked={activeStempelEnabled}
                                onChange={(e) => handleToggleStempel(e.target.checked)}
                                className="rounded border-slate-300 text-[#1E40AF] focus:ring-blue-600"
                              />
                              Aktif
                            </label>
                            <button
                              type="button"
                              onClick={handleRemoveStempel}
                              className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                              aria-label="Hapus stempel"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                    {activeStempelImage && activeStempelEnabled ? (
                      <div className="bg-white border border-slate-200 rounded-md p-2 flex justify-center">
                        <img
                          src={activeStempelImage}
                          alt="Pratinjau Stempel"
                          className="max-h-14 w-auto object-contain"
                        />
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-500">
                        Disarankan PNG transparan. Stempel otomatis menempel rapi di area tanda tangan.
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Lampiran I (Lembar 1) */}
              <div className="border-t border-slate-200 pt-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#0F766E]">
                      Lampiran I — Lembar 1 ({form.lampiranRows.length} baris)
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Dicetak pada halaman ke-2 (Lembar Lampiran I) PDF resmi SK.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPegawaiPickerOpen((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0F766E] hover:bg-teal-800 rounded-lg cursor-pointer whitespace-nowrap"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      Ambil dari Data Pegawai ({pegawaiList.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => addLampiranRow(1)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#0F766E] bg-teal-50 hover:bg-teal-100 rounded-lg cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Tambah Baris Lampiran I
                    </button>
                  </div>
                </div>

                {pegawaiPickerOpen && (() => {
                  const q = pegawaiSearch.trim().toLowerCase();
                  const sortedPegawai = [...pegawaiList].sort((a, b) =>
                    a.nama.localeCompare(b.nama, 'id')
                  );
                  const visiblePegawai = q
                    ? sortedPegawai.filter(
                        (p) =>
                          p.nama.toLowerCase().includes(q) ||
                          p.nipNiy.toLowerCase().includes(q) ||
                          p.jabatan.toLowerCase().includes(q)
                      )
                    : sortedPegawai;
                  const allVisiblePicked =
                    visiblePegawai.length > 0 &&
                    visiblePegawai.every((p) => selectedPegawaiIds.includes(p.id));

                  return (
                    <div className="p-3.5 rounded-xl bg-teal-50/70 border border-teal-200 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs font-bold text-teal-950">
                          Pilih Pegawai dari Data Master untuk Lampiran I
                        </div>
                        <button
                          type="button"
                          onClick={() => setPegawaiPickerOpen(false)}
                          className="p-1 text-teal-800 hover:bg-teal-100 rounded cursor-pointer"
                          aria-label="Tutup daftar pegawai"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {pegawaiList.length === 0 ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-teal-900 bg-white border border-teal-200 rounded-lg p-3">
                          <span>
                            Belum ada Data Master Pegawai. Tambahkan dulu di menu{' '}
                            <strong>Data Master → Data Pegawai</strong> agar bisa dipilih tanpa input manual.
                          </span>
                          {onOpenMasterPegawai && (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onOpenMasterPegawai();
                              }}
                              className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0F766E] hover:bg-teal-800 rounded-lg cursor-pointer whitespace-nowrap"
                            >
                              Buka Data Pegawai
                            </button>
                          )}
                        </div>
                      ) : (
                        <>
                          <div className="flex flex-wrap items-center gap-2">
                            <div className="relative flex-1 min-w-[200px]">
                              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                              <input
                                type="text"
                                value={pegawaiSearch}
                                onChange={(e) => setPegawaiSearch(e.target.value)}
                                placeholder="Cari nama, NIP/NIY, atau jabatan..."
                                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-teal-200 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                if (allVisiblePicked) {
                                  const visibleSet = new Set(visiblePegawai.map((p) => p.id));
                                  setSelectedPegawaiIds((prev) =>
                                    prev.filter((id) => !visibleSet.has(id))
                                  );
                                } else {
                                  const merged = new Set([
                                    ...selectedPegawaiIds,
                                    ...visiblePegawai.map((p) => p.id),
                                  ]);
                                  setSelectedPegawaiIds(Array.from(merged));
                                }
                              }}
                              className="px-2.5 py-1.5 text-[11px] font-semibold text-teal-900 bg-white border border-teal-300 hover:bg-teal-100 rounded-md cursor-pointer whitespace-nowrap"
                            >
                              {allVisiblePicked ? 'Kosongkan' : 'Pilih Semua'}
                            </button>
                          </div>

                          <div className="max-h-44 overflow-y-auto bg-white border border-teal-200 rounded-lg divide-y divide-slate-100">
                            {visiblePegawai.length === 0 ? (
                              <div className="py-4 text-center text-xs text-slate-500">
                                Tidak ada pegawai cocok dengan pencarian.
                              </div>
                            ) : (
                              visiblePegawai.map((p) => {
                                const checked = selectedPegawaiIds.includes(p.id);
                                return (
                                  <label
                                    key={p.id}
                                    className={`flex items-center gap-2.5 px-3 py-2 text-xs cursor-pointer hover:bg-teal-50/50 ${
                                      checked ? 'bg-teal-50/80' : ''
                                    }`}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() => toggleSelectedPegawai(p.id)}
                                      className="rounded border-slate-300 text-[#0F766E] focus:ring-teal-600"
                                    />
                                    <div className="flex-1 min-w-0 grid grid-cols-1 sm:grid-cols-3 gap-x-3">
                                      <span className="font-semibold text-slate-900 truncate">
                                        {p.nama}
                                      </span>
                                      <span className="font-mono text-slate-600 truncate">
                                        {p.nipNiy || '-'}
                                      </span>
                                      <span className="text-slate-600 truncate">
                                        {p.jabatan || '-'}
                                      </span>
                                    </div>
                                  </label>
                                );
                              })
                            )}
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="inline-flex items-center gap-2 text-xs text-teal-950 cursor-pointer select-none">
                              <input
                                type="checkbox"
                                checked={replaceLampiranOnApply}
                                onChange={(e) => setReplaceLampiranOnApply(e.target.checked)}
                                className="rounded border-teal-400 text-[#0F766E] focus:ring-teal-600"
                              />
                              Ganti seluruh baris Lampiran I yang ada saat ini
                            </label>
                            <button
                              type="button"
                              disabled={selectedPegawaiIds.length === 0}
                              onClick={handleApplySelectedPegawai}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0F766E] hover:bg-teal-800 disabled:opacity-50 rounded-lg cursor-pointer whitespace-nowrap"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Masukkan ke Lampiran I ({selectedPegawaiIds.length})
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })()}

                <input
                  type="text"
                  value={form.lampiranTitle}
                  onChange={(e) => updateField('lampiranTitle', e.target.value)}
                  placeholder="Judul Lampiran I..."
                  maxLength={200}
                  className="w-full px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg"
                />

                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-xs border-collapse min-w-[660px]">
                    <thead>
                      <tr className="bg-teal-50 text-teal-950 h-9 border-b border-slate-200">
                        <th className="w-10 text-center font-semibold">No</th>
                        <th className="px-2 text-left font-semibold">Nama / Agenda</th>
                        <th className="px-2 text-left font-semibold w-36">NIP / NIY / Waktu</th>
                        <th className="px-2 text-left font-semibold">Jabatan / Peran</th>
                        <th className="px-2 text-left font-semibold">Keterangan / JTM / Tugas</th>
                        <th className="w-10" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {form.lampiranRows.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-5 text-center text-slate-500">
                            Belum ada baris Lampiran I (akan dicetak sebagai format tabel kosong pada PDF).
                          </td>
                        </tr>
                      ) : (
                        form.lampiranRows.map((row, idx) => (
                          <tr key={idx}>
                            <td className="text-center font-mono text-slate-500 align-top pt-2.5">{idx + 1}</td>
                            <td className="p-1.5 space-y-1">
                              <input
                                type="text"
                                value={row.nama}
                                onChange={(e) => updateLampiranRow(1, idx, 'nama', e.target.value)}
                                className="w-full px-2 py-1 text-xs border border-slate-200 rounded"
                              />
                              {pegawaiList.length > 0 && (
                                <select
                                  aria-label={`Pilih dari Data Pegawai untuk baris ${idx + 1}`}
                                  value=""
                                  onChange={(e) => {
                                    if (e.target.value) applyPegawaiToRow(idx, e.target.value);
                                  }}
                                  className="w-full px-1.5 py-0.5 text-[10px] text-teal-800 bg-teal-50/70 border border-teal-200 rounded cursor-pointer"
                                >
                                  <option value="">-- Isi otomatis dari Data Pegawai --</option>
                                  {[...pegawaiList]
                                    .sort((a, b) => a.nama.localeCompare(b.nama, 'id'))
                                    .map((p) => (
                                      <option key={p.id} value={p.id}>
                                        {p.nama}{p.jabatan ? ` (${p.jabatan})` : ''}
                                      </option>
                                    ))}
                                </select>
                              )}
                            </td>
                            <td className="p-1.5 align-top">
                              <input
                                type="text"
                                value={row.nipNiy}
                                onChange={(e) => updateLampiranRow(1, idx, 'nipNiy', e.target.value)}
                                className="w-full px-2 py-1 text-xs font-mono border border-slate-200 rounded"
                              />
                            </td>
                            <td className="p-1.5 align-top">
                              <input
                                type="text"
                                value={row.jabatan}
                                onChange={(e) => updateLampiranRow(1, idx, 'jabatan', e.target.value)}
                                className="w-full px-2 py-1 text-xs border border-slate-200 rounded"
                              />
                            </td>
                            <td className="p-1.5 align-top">
                              <input
                                type="text"
                                value={row.keterangan}
                                onChange={(e) => updateLampiranRow(1, idx, 'keterangan', e.target.value)}
                                className="w-full px-2 py-1 text-xs border border-slate-200 rounded"
                              />
                            </td>
                            <td className="text-center p-1 align-top pt-2">
                              <button
                                type="button"
                                onClick={() => removeLampiranRow(1, idx)}
                                className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                                aria-label={`Hapus baris Lampiran I nomor ${idx + 1}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Lampiran II (Lembar 2) */}
              <div className="border-t border-slate-200 pt-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#1E40AF]">
                      Lampiran II — Lembar 2 ({lampiran2Rows.length} baris)
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Dicetak pada halaman ke-3 (Lembar Lampiran II) PDF resmi SK — uraian tugas, jadwal, atau rincian tambahan.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => addLampiranRow(2)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#1E40AF] bg-blue-50 hover:bg-blue-100 rounded-lg cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Tambah Baris Lampiran II
                  </button>
                </div>

                <input
                  type="text"
                  value={form.lampiran2Title ?? ''}
                  onChange={(e) => updateField('lampiran2Title', e.target.value)}
                  placeholder="Judul Lampiran II..."
                  maxLength={200}
                  className="w-full px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg"
                />

                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-xs border-collapse min-w-[660px]">
                    <thead>
                      <tr className="bg-blue-50 text-blue-950 h-9 border-b border-slate-200">
                        <th className="w-10 text-center font-semibold">No</th>
                        <th className="px-2 text-left font-semibold">Komponen / Tahapan</th>
                        <th className="px-2 text-left font-semibold w-36">Waktu / Target</th>
                        <th className="px-2 text-left font-semibold">Penanggung Jawab</th>
                        <th className="px-2 text-left font-semibold">Uraian Tugas / Ketentuan</th>
                        <th className="w-10" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {lampiran2Rows.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-5 text-center text-slate-500">
                            Belum ada baris Lampiran II (akan dicetak sebagai format tabel kosong pada PDF).
                          </td>
                        </tr>
                      ) : (
                        lampiran2Rows.map((row, idx) => (
                          <tr key={idx}>
                            <td className="text-center font-mono text-slate-500">{idx + 1}</td>
                            <td className="p-1.5">
                              <input
                                type="text"
                                value={row.nama}
                                onChange={(e) => updateLampiranRow(2, idx, 'nama', e.target.value)}
                                className="w-full px-2 py-1 text-xs border border-slate-200 rounded"
                              />
                            </td>
                            <td className="p-1.5">
                              <input
                                type="text"
                                value={row.nipNiy}
                                onChange={(e) => updateLampiranRow(2, idx, 'nipNiy', e.target.value)}
                                className="w-full px-2 py-1 text-xs font-mono border border-slate-200 rounded"
                              />
                            </td>
                            <td className="p-1.5">
                              <input
                                type="text"
                                value={row.jabatan}
                                onChange={(e) => updateLampiranRow(2, idx, 'jabatan', e.target.value)}
                                className="w-full px-2 py-1 text-xs border border-slate-200 rounded"
                              />
                            </td>
                            <td className="p-1.5">
                              <input
                                type="text"
                                value={row.keterangan}
                                onChange={(e) => updateLampiranRow(2, idx, 'keterangan', e.target.value)}
                                className="w-full px-2 py-1 text-xs border border-slate-200 rounded"
                              />
                            </td>
                            <td className="text-center p-1">
                              <button
                                type="button"
                                onClick={() => removeLampiranRow(2, idx)}
                                className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                                aria-label={`Hapus baris Lampiran II nomor ${idx + 1}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            /* Formal 3-Page Document Preview */
            <div className="space-y-6">
              {/* Page 1: Surat Keputusan */}
              <div className="max-w-3xl mx-auto bg-white border border-slate-300 shadow-sm p-8 sm:p-10 text-slate-900 text-[13px] leading-relaxed font-serif space-y-5">
                {activeKopImage && activeKopEnabled ? (
                  <div className="flex justify-center pb-2">
                    <img
                      src={activeKopImage}
                      alt="Kop Sekolah"
                      className="w-full max-h-36 object-contain"
                    />
                  </div>
                ) : form.namaYayasan.toUpperCase().includes('SABILILLAH') && form.alamatSekolah.includes('\n') ? (
                  <div className="text-center border-b-4 border-double border-slate-900 pb-3 text-[#1e3a5f]">
                    <div className="text-xl font-bold tracking-wide uppercase">
                      {form.namaYayasan}
                    </div>
                    {form.alamatSekolah
                      .split('\n')
                      .filter((l) => l.trim())
                      .map((line, i) => (
                        <div
                          key={i}
                          className={
                            i === 0
                              ? 'text-xs font-bold mt-0.5'
                              : i === 1
                                ? 'text-[10.5px] font-bold'
                                : 'text-[11px] italic'
                          }
                        >
                          {line}
                        </div>
                      ))}
                  </div>
                ) : (
                  <div className="text-center border-b-4 border-double border-slate-900 pb-3">
                    {form.namaYayasan && (
                      <div className="text-xs font-bold tracking-wide uppercase">
                        {form.namaYayasan}
                      </div>
                    )}
                    <div className="text-lg font-bold tracking-wide uppercase">
                      {form.namaSekolah}
                    </div>
                    {form.alamatSekolah && (
                      <div className="text-[11px] font-sans text-slate-600 mt-0.5 whitespace-pre-line">
                        {form.alamatSekolah}
                      </div>
                    )}
                  </div>
                )}

                {form.templateKey === 'pengangkatan_kepala_sekolah_yayasan' ? (
                  <>
                    <div className="text-center space-y-1">
                      <div className="font-bold uppercase tracking-wide underline text-sm">
                        SURAT KEPUTUSAN
                      </div>
                      <div className="text-xs">Nomor : {form.nomorSk}</div>
                      <div className="pt-3 text-xs">Tentang</div>
                      <div className="uppercase max-w-xl mx-auto leading-snug">{form.tentang}</div>
                    </div>

                    <div className="italic text-xs pt-1">Bismillaahirrohmaanirrohiim</div>

                    <div className="grid grid-cols-12 gap-2">
                      <div className="col-span-3">Menimbang :</div>
                      <div className="col-span-9 space-y-1 whitespace-pre-line">{form.menimbang}</div>
                    </div>

                    <div className="grid grid-cols-12 gap-2">
                      <div className="col-span-3">Mengingat :</div>
                      <div className="col-span-9 space-y-0.5">
                        {form.mengingat
                          .split('\n')
                          .filter((l) => l.trim())
                          .map((line, idx) => (
                            <div key={idx} className="flex gap-2">
                              <span className="shrink-0">{idx + 1}.</span>
                              <span>{line.replace(/^\d+\.\s*/, '')}</span>
                            </div>
                          ))}
                      </div>
                    </div>

                    {form.memperhatikan.trim() && (
                      <div className="grid grid-cols-12 gap-2">
                        <div className="col-span-3">Memperhatikan :</div>
                        <div className="col-span-9 whitespace-pre-line">{form.memperhatikan}</div>
                      </div>
                    )}

                    <div className="pt-1">
                      Maka dengan ini atas nama Pengurus{' '}
                      {form.namaYayasan ? form.namaYayasan.replace(/^YAYASAN/i, 'Yayasan') : 'Yayasan'},
                      {' '}memutuskan dan menetapkan :
                    </div>

                    <div className="space-y-1.5">
                      {form.menetapkan
                        .split('\n')
                        .filter((l) => l.trim())
                        .map((line, idx) => {
                          const bioMatch = line.match(
                            /^(Nama|Tempat,\s*Tanggal\s*Lahir|Alamat|Pendidikan\s*Akhir|Tempat\s*Bertugas|Tugas\s*Tambahan|NIP\/?NIY|Jabatan)\s*:\s*(.+)$/i
                          );
                          if (/^(Pertama|Kedua|Ketiga|Keempat|Kelima)\s*:?$/i.test(line)) {
                            return (
                              <div key={idx} className="grid grid-cols-12 gap-2 pt-1.5">
                                <div className="col-span-3 font-semibold">
                                  {line.replace(/\s*:?$/, '')} :
                                </div>
                              </div>
                            );
                          }
                          if (bioMatch) {
                            return (
                              <div key={idx} className="grid grid-cols-12 gap-2">
                                <div className="col-span-3" />
                                <div className="col-span-9 grid grid-cols-12 pl-4">
                                  <span className="col-span-4">{bioMatch[1].trim()}</span>
                                  <span className={`col-span-8 ${/^nama$/i.test(bioMatch[1].trim()) ? 'font-bold' : ''}`}>
                                    : {bioMatch[2].trim()}
                                  </span>
                                </div>
                              </div>
                            );
                          }
                          return (
                            <div key={idx} className="grid grid-cols-12 gap-2">
                              <div className="col-span-3" />
                              <div className="col-span-9">{line}</div>
                            </div>
                          );
                        })}
                    </div>

                    <div className="flex justify-end pt-4">
                      <div className="w-72 space-y-0.5 text-xs relative">
                        <div className="grid grid-cols-12">
                          <span className="col-span-5">Ditetapkan di</span>
                          <span className="col-span-7">: {form.tempatDitetapkan}</span>
                        </div>
                        <div className="grid grid-cols-12">
                          <span className="col-span-5">Tanggal</span>
                          <span className="col-span-7">: {form.tanggalDitetapkan}</span>
                        </div>
                        <div className="font-bold pt-1">{form.jabatanPenandatangan}</div>
                        <div className="relative h-16 flex items-center">
                          {activeStempelImage && activeStempelEnabled && (
                            <img
                              src={activeStempelImage}
                              alt="Stempel"
                              className="absolute -left-10 -top-2 h-24 w-24 object-contain opacity-90 mix-blend-multiply pointer-events-none"
                            />
                          )}
                          {activeTtdImage && activeTtdEnabled && (
                            <img
                              src={activeTtdImage}
                              alt="Tanda Tangan"
                              className="relative z-10 h-14 max-w-[180px] object-contain mix-blend-multiply pointer-events-none"
                            />
                          )}
                        </div>
                        <div className="font-bold underline relative z-10">
                          {form.namaPenandatangan || '_______________________'}
                        </div>
                        {form.nipPenandatangan.trim() && (
                          <div className="text-[11px] relative z-10">{form.nipPenandatangan}</div>
                        )}
                      </div>
                    </div>

                    {form.tembusan.trim() && (
                      <div className="text-xs pt-2">
                        <div className="underline mb-1">Tembusan disampaikan kepada Yth :</div>
                        <ol className="list-decimal list-inside space-y-0.5 pl-2">
                          {form.tembusan
                            .split('\n')
                            .filter((l) => l.trim())
                            .map((line, i) => (
                              <li key={i}>{line}</li>
                            ))}
                        </ol>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div className="text-center space-y-1">
                      <div className="font-bold uppercase tracking-wide">
                        SURAT KEPUTUSAN {form.jabatanPenandatangan.toUpperCase()}
                      </div>
                      <div className="text-xs font-mono">Nomor: {form.nomorSk}</div>
                      <div className="font-bold uppercase pt-2">TENTANG</div>
                      <div className="font-bold uppercase max-w-xl mx-auto">{form.tentang}</div>
                      <div className="text-xs italic text-slate-600 pt-1">Periode: {form.periode}</div>
                    </div>

                    <div className="font-bold uppercase pt-2">
                      {form.jabatanPenandatangan.toUpperCase()} {form.namaSekolah.toUpperCase()},
                    </div>

                    <div className="grid grid-cols-12 gap-2">
                      <div className="col-span-3 font-semibold">Menimbang</div>
                      <div className="col-span-9 space-y-1.5 whitespace-pre-line">{form.menimbang}</div>
                    </div>

                    <div className="grid grid-cols-12 gap-2">
                      <div className="col-span-3 font-semibold">Mengingat</div>
                      <div className="col-span-9 space-y-1">
                        {form.mengingat
                          .split('\n')
                          .filter((l) => l.trim())
                          .map((line, idx) => (
                            <div key={idx} className="flex gap-2">
                              <span className="shrink-0">{idx + 1}.</span>
                              <span>{line.replace(/^\d+\.\s*/, '')}</span>
                            </div>
                          ))}
                      </div>
                    </div>

                    {form.memperhatikan.trim() && (
                      <div className="grid grid-cols-12 gap-2">
                        <div className="col-span-3 font-semibold">Memperhatikan</div>
                        <div className="col-span-9 whitespace-pre-line">{form.memperhatikan}</div>
                      </div>
                    )}

                    <div className="text-center font-bold uppercase tracking-wider pt-2">MEMUTUSKAN</div>

                    <div className="grid grid-cols-12 gap-2">
                      <div className="col-span-3 font-semibold">Menetapkan</div>
                      <div className="col-span-9 space-y-2 whitespace-pre-line">{form.menetapkan}</div>
                    </div>

                    <div className="flex justify-end pt-4">
                      <div className="w-72 space-y-0.5 text-xs relative">
                        <div className="grid grid-cols-12">
                          <span className="col-span-5">Ditetapkan di</span>
                          <span className="col-span-7">: {form.tempatDitetapkan}</span>
                        </div>
                        <div className="grid grid-cols-12">
                          <span className="col-span-5">Pada tanggal</span>
                          <span className="col-span-7">: {form.tanggalDitetapkan}</span>
                        </div>
                        <div className="font-bold pt-1">{form.jabatanPenandatangan}</div>
                        <div className="relative h-16 flex items-center">
                          {activeStempelImage && activeStempelEnabled && (
                            <img
                              src={activeStempelImage}
                              alt="Stempel"
                              className="absolute -left-10 -top-2 h-24 w-24 object-contain opacity-90 mix-blend-multiply pointer-events-none"
                            />
                          )}
                          {activeTtdImage && activeTtdEnabled && (
                            <img
                              src={activeTtdImage}
                              alt="Tanda Tangan"
                              className="relative z-10 h-14 max-w-[180px] object-contain mix-blend-multiply pointer-events-none"
                            />
                          )}
                        </div>
                        <div className="font-bold underline relative z-10">
                          {form.namaPenandatangan || '_______________________'}
                        </div>
                        {form.nipPenandatangan.trim() && (
                          <div className="text-[11px] relative z-10">{form.nipPenandatangan}</div>
                        )}
                      </div>
                    </div>

                    {form.tembusan.trim() && (
                      <div className="text-xs pt-2">
                        <div className="font-bold mb-1">Tembusan disampaikan kepada Yth :</div>
                        <ol className="list-decimal list-inside space-y-0.5 pl-2">
                          {form.tembusan
                            .split('\n')
                            .filter((l) => l.trim())
                            .map((line, i) => (
                              <li key={i}>{line}</li>
                            ))}
                        </ol>
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Page 2: Lampiran I */}
              <div className="max-w-3xl mx-auto bg-white border border-slate-300 shadow-sm p-8 sm:p-10 text-slate-900 space-y-4">
                <div className="text-[11px] font-sans text-slate-600 border-b border-slate-800 pb-2">
                  <div className="font-bold text-slate-900">
                    LAMPIRAN I : SURAT KEPUTUSAN {form.jabatanPenandatangan.toUpperCase()} {form.namaSekolah.toUpperCase()}
                  </div>
                  <div>Nomor : {form.nomorSk} · Tanggal : {form.tanggalDitetapkan} · Periode : {form.periode}</div>
                </div>
                <div className="text-center text-sm font-bold uppercase font-serif">
                  {form.lampiranTitle || form.judul}
                </div>
                <table className="w-full text-xs font-sans border-collapse border border-slate-400">
                  <thead>
                    <tr className="bg-teal-50">
                      <th className="border border-slate-400 px-2 py-1.5 w-10">No</th>
                      <th className="border border-slate-400 px-2 py-1.5 text-left">Nama / Agenda</th>
                      <th className="border border-slate-400 px-2 py-1.5 text-left">NIP / NIY / Waktu</th>
                      <th className="border border-slate-400 px-2 py-1.5 text-left">Jabatan / Peran</th>
                      <th className="border border-slate-400 px-2 py-1.5 text-left">Keterangan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(form.lampiranRows.length > 0
                      ? form.lampiranRows
                      : [{ nama: '', nipNiy: '', jabatan: '', keterangan: '' }]
                    ).map((r, i) => (
                      <tr key={i}>
                        <td className="border border-slate-400 px-2 py-1.5 text-center">{i + 1}</td>
                        <td className="border border-slate-400 px-2 py-1.5">{r.nama || '-'}</td>
                        <td className="border border-slate-400 px-2 py-1.5 font-mono">{r.nipNiy || '-'}</td>
                        <td className="border border-slate-400 px-2 py-1.5">{r.jabatan || '-'}</td>
                        <td className="border border-slate-400 px-2 py-1.5">{r.keterangan || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="flex justify-end pt-4 text-xs font-serif">
                  <div className="w-64 space-y-0.5 relative">
                    <div>{form.tempatDitetapkan}, {form.tanggalDitetapkan}</div>
                    <div className="font-bold">{form.jabatanPenandatangan}</div>
                    <div className="relative h-14 flex items-center">
                      {activeStempelImage && activeStempelEnabled && (
                        <img
                          src={activeStempelImage}
                          alt="Stempel"
                          className="absolute -left-10 -top-2 h-22 w-22 object-contain opacity-90 mix-blend-multiply pointer-events-none"
                        />
                      )}
                      {activeTtdImage && activeTtdEnabled && (
                        <img
                          src={activeTtdImage}
                          alt="Tanda Tangan"
                          className="relative z-10 h-12 max-w-[160px] object-contain mix-blend-multiply pointer-events-none"
                        />
                      )}
                    </div>
                    <div className="font-bold underline relative z-10">{form.namaPenandatangan || '_______________________'}</div>
                    {form.nipPenandatangan.trim() && <div className="relative z-10">{form.nipPenandatangan}</div>}
                  </div>
                </div>
              </div>

              {/* Page 3: Lampiran II */}
              <div className="max-w-3xl mx-auto bg-white border border-slate-300 shadow-sm p-8 sm:p-10 text-slate-900 space-y-4">
                <div className="text-[11px] font-sans text-slate-600 border-b border-slate-800 pb-2">
                  <div className="font-bold text-slate-900">
                    LAMPIRAN II : SURAT KEPUTUSAN {form.jabatanPenandatangan.toUpperCase()} {form.namaSekolah.toUpperCase()}
                  </div>
                  <div>Nomor : {form.nomorSk} · Tanggal : {form.tanggalDitetapkan} · Periode : {form.periode}</div>
                </div>
                <div className="text-center text-sm font-bold uppercase font-serif">
                  {form.lampiran2Title || `URAIAN TUGAS & KETENTUAN TEKNIS — ${form.judul}`}
                </div>
                <table className="w-full text-xs font-sans border-collapse border border-slate-400">
                  <thead>
                    <tr className="bg-blue-50">
                      <th className="border border-slate-400 px-2 py-1.5 w-10">No</th>
                      <th className="border border-slate-400 px-2 py-1.5 text-left">Komponen / Tahapan</th>
                      <th className="border border-slate-400 px-2 py-1.5 text-left">Waktu / Target</th>
                      <th className="border border-slate-400 px-2 py-1.5 text-left">Penanggung Jawab</th>
                      <th className="border border-slate-400 px-2 py-1.5 text-left">Uraian Tugas / Ketentuan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(lampiran2Rows.length > 0
                      ? lampiran2Rows
                      : [{ nama: '', nipNiy: '', jabatan: '', keterangan: '' }]
                    ).map((r, i) => (
                      <tr key={i}>
                        <td className="border border-slate-400 px-2 py-1.5 text-center">{i + 1}</td>
                        <td className="border border-slate-400 px-2 py-1.5">{r.nama || '-'}</td>
                        <td className="border border-slate-400 px-2 py-1.5 font-mono">{r.nipNiy || '-'}</td>
                        <td className="border border-slate-400 px-2 py-1.5">{r.jabatan || '-'}</td>
                        <td className="border border-slate-400 px-2 py-1.5">{r.keterangan || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="flex justify-end pt-4 text-xs font-serif">
                  <div className="w-64 space-y-0.5 relative">
                    <div>{form.tempatDitetapkan}, {form.tanggalDitetapkan}</div>
                    <div className="font-bold">{form.jabatanPenandatangan}</div>
                    <div className="relative h-14 flex items-center">
                      {activeStempelImage && activeStempelEnabled && (
                        <img
                          src={activeStempelImage}
                          alt="Stempel"
                          className="absolute -left-10 -top-2 h-22 w-22 object-contain opacity-90 mix-blend-multiply pointer-events-none"
                        />
                      )}
                      {activeTtdImage && activeTtdEnabled && (
                        <img
                          src={activeTtdImage}
                          alt="Tanda Tangan"
                          className="relative z-10 h-12 max-w-[160px] object-contain mix-blend-multiply pointer-events-none"
                        />
                      )}
                    </div>
                    <div className="font-bold underline relative z-10">{form.namaPenandatangan || '_______________________'}</div>
                    {form.nipPenandatangan.trim() && <div className="relative z-10">{form.nipPenandatangan}</div>}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Footer Save Bar */}
          <div className="sticky bottom-0 bg-white pt-4 border-t border-slate-200 flex flex-wrap items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-900 bg-[#FFEB3B] hover:bg-yellow-400 border border-amber-400 rounded-lg cursor-pointer"
            >
              <FileDown className="w-4 h-4" />
              Cetak PDF
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-teal-800 rounded-lg disabled:opacity-60 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Menyimpan...' : form.id ? 'Simpan Perubahan' : 'Simpan ke Arsip SK'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
