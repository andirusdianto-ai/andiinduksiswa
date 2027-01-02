import { useEffect, useMemo, useRef, useState } from 'react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import {
  CalendarPlus,
  Database,
  FileDown,
  FileSpreadsheet,
  FileText,
  ImagePlus,
  Pencil,
  Printer,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  MasterDataInput,
  MasterPegawai,
  MasterPegawaiInput,
  SkBidang,
  SkDocument,
  SkPeriode,
  SkSetting,
  SkTemplate,
} from '../types/induk';
import { formatShortDateID } from '../lib/constants';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  deleteSkAssetSetting,
  saveSkAssetSetting,
  saveSkCustomPeriodes,
  toggleSkAssetEnabled,
  type SkFormInput,
} from '../lib/firestoreService';
import {
  addCustomPeriode,
  cacheCustomPeriodes,
  cacheKopImage,
  cacheStempelImage,
  cacheTtdImage,
  clearKopImage,
  loadCustomPeriodes,
  loadKopEnabled,
  loadKopImage,
  loadStempelEnabled,
  loadStempelImage,
  loadTtdEnabled,
  loadTtdImage,
  removeCustomPeriode,
  saveKopEnabled,
  saveKopImageFile,
  saveStempelEnabled,
  saveTtdEnabled,
} from '../lib/skAssets';
import { exportSkDaftarArsipPDF, exportSkToPDF } from '../lib/skPdfExport';
import {
  exportSkDatabaseExcel,
  exportSkDatabaseJson,
} from '../lib/skDatabaseExport';
import {
  buildDefaultDraftFromTemplate,
  parseLampiranJson,
  SK_BIDANG_META,
  SK_BIDANG_ORDER,
  SK_PERIODE_OPTIONS,
  SK_TEMPLATES,
} from '../lib/skTemplates';
import { SkEditorModal } from './SkEditorModal';

interface SkDashboardViewProps {
  ownerUid?: string | null;
  savedDocs: SkDocument[];
  loading: boolean;
  masterData?: MasterDataInput;
  pegawaiList?: MasterPegawai[];
  onOpenMasterPegawai?: () => void;
  onCreatePegawai?: (input: MasterPegawaiInput) => Promise<void>;
  onSaveSk: (draft: SkFormInput) => Promise<void>;
  onDeleteSk: (skId: string) => Promise<void>;
  section?: 'all' | 'arsip';
  selectedBidang?: SkBidang | 'ALL';
  onSelectBidang?: (bidang: SkBidang | 'ALL') => void;
}

export function SkDashboardView({
  ownerUid,
  savedDocs,
  loading,
  masterData,
  pegawaiList = [],
  onOpenMasterPegawai,
  onCreatePegawai,
  onSaveSk,
  onDeleteSk,
  section = 'all',
  selectedBidang: controlledBidang,
  onSelectBidang,
}: SkDashboardViewProps) {
  const [search, setSearch] = useState('');
  const [internalBidang, setInternalBidang] = useState<SkBidang | 'ALL'>('ALL');
  const selectedBidang = controlledBidang ?? internalBidang;
  const setSelectedBidang = (b: SkBidang | 'ALL') => {
    setInternalBidang(b);
    onSelectBidang?.(b);
  };

  const [selectedPeriode, setSelectedPeriode] = useState<SkPeriode | 'ALL'>('ALL');
  const [customPeriodes, setCustomPeriodes] = useState<string[]>(() => loadCustomPeriodes());
  const [newPeriodeText, setNewPeriodeText] = useState('');
  const [periodeNotice, setPeriodeNotice] = useState<string | null>(null);

  const [kopImage, setKopImage] = useState<string | null>(() => loadKopImage());
  const [kopEnabled, setKopEnabled] = useState<boolean>(() => loadKopEnabled());
  const [ttdImage, setTtdImage] = useState<string | null>(() => loadTtdImage());
  const [ttdEnabled, setTtdEnabled] = useState<boolean>(() => loadTtdEnabled());
  const [stempelImage, setStempelImage] = useState<string | null>(() => loadStempelImage());
  const [stempelEnabled, setStempelEnabled] = useState<boolean>(() => loadStempelEnabled());
  const [kopUploading, setKopUploading] = useState(false);
  const [kopError, setKopError] = useState<string | null>(null);
  const kopInputRef = useRef<HTMLInputElement | null>(null);

  const [printMenuOpen, setPrintMenuOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorDraft, setEditorDraft] = useState<SkFormInput | null>(null);
  const [editorRegulasi, setEditorRegulasi] = useState<string | undefined>(undefined);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const allPeriodeOptions = useMemo(() => {
    const fromDocs = savedDocs.map((d) => d.periode).filter(Boolean);
    return Array.from(new Set([...SK_PERIODE_OPTIONS, ...customPeriodes, ...fromDocs]));
  }, [customPeriodes, savedDocs]);

  const filteredTemplates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return SK_TEMPLATES.filter((tpl) => {
      if (selectedBidang !== 'ALL' && tpl.bidang !== selectedBidang) return false;
      if (q) {
        const hay = `${tpl.judul} ${tpl.ringkasan} ${tpl.regulasiUtama} ${tpl.mengingat.join(' ')} ${tpl.issuer}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [search, selectedBidang]);

  const filteredSaved = useMemo(() => {
    const q = search.trim().toLowerCase();
    return savedDocs.filter((doc) => {
      if (selectedBidang !== 'ALL' && doc.bidang !== selectedBidang) return false;
      if (selectedPeriode !== 'ALL' && doc.periode !== selectedPeriode) return false;
      if (q) {
        const hay = `${doc.judul} ${doc.nomorSk} ${doc.tentang} ${doc.periode} ${doc.status}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [savedDocs, search, selectedBidang, selectedPeriode]);

  const countPublished = savedDocs.filter((d) => d.status === 'diterbitkan').length;
  const countDrafts = savedDocs.filter((d) => d.status === 'draf').length;

  useEffect(() => {
    if (!ownerUid) return;
    const settingsQuery = query(
      collection(db, 'sk_settings'),
      where('ownerId', '==', ownerUid),
      limit(10)
    );
    const unsub = onSnapshot(
      settingsQuery,
      (snap) => {
        for (const change of snap.docChanges()) {
          if (change.type === 'removed') {
            const removed = change.doc.data() as SkSetting;
            if (removed.assetType === 'kop') {
              setKopImage(null);
              setKopEnabled(false);
              cacheKopImage(null);
              saveKopEnabled(false);
            } else if (removed.assetType === 'ttd') {
              setTtdImage(null);
              setTtdEnabled(false);
              cacheTtdImage(null);
              saveTtdEnabled(false);
            } else if (removed.assetType === 'stempel') {
              setStempelImage(null);
              setStempelEnabled(false);
              cacheStempelImage(null);
              saveStempelEnabled(false);
            } else if (removed.assetType === 'periodes') {
              setCustomPeriodes([]);
              cacheCustomPeriodes([]);
            }
          }
        }
        for (const docSnap of snap.docs) {
          const item = docSnap.data() as SkSetting;
          if (item.assetType === 'kop') {
            const url = item.dataUrl ? item.dataUrl : null;
            setKopImage(url);
            setKopEnabled(Boolean(item.enabled));
            cacheKopImage(url);
            saveKopEnabled(Boolean(item.enabled));
          } else if (item.assetType === 'ttd') {
            const url = item.dataUrl ? item.dataUrl : null;
            setTtdImage(url);
            setTtdEnabled(Boolean(item.enabled));
            cacheTtdImage(url);
            saveTtdEnabled(Boolean(item.enabled));
          } else if (item.assetType === 'stempel') {
            const url = item.dataUrl ? item.dataUrl : null;
            setStempelImage(url);
            setStempelEnabled(Boolean(item.enabled));
            cacheStempelImage(url);
            saveStempelEnabled(Boolean(item.enabled));
          } else if (item.assetType === 'periodes' && Array.isArray(item.periodes)) {
            const list = item.periodes
              .filter((p): p is string => typeof p === 'string' && p.trim().length >= 4)
              .map((p) => p.trim().slice(0, 80))
              .slice(0, 30);
            setCustomPeriodes(list);
            cacheCustomPeriodes(list);
          }
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'sk_settings');
      }
    );
    return unsub;
  }, [ownerUid]);

  async function handleUploadKop(file: File | null) {
    if (!file) return;
    setKopUploading(true);
    setKopError(null);
    try {
      const dataUrl = await saveKopImageFile(file);
      setKopImage(dataUrl);
      setKopEnabled(true);
      await saveSkAssetSetting('kop', dataUrl, true);
    } catch (err) {
      setKopError(err instanceof Error ? err.message : 'Gagal mengunggah gambar Kop Sekolah.');
    } finally {
      setKopUploading(false);
      if (kopInputRef.current) kopInputRef.current.value = '';
    }
  }

  async function handleRemoveKop() {
    clearKopImage();
    setKopImage(null);
    setKopEnabled(false);
    setKopError(null);
    try {
      await deleteSkAssetSetting('kop');
    } catch (err) {
      setKopError(err instanceof Error ? err.message : 'Gagal menghapus Kop dari database.');
    }
  }

  async function handleToggleKop(enabled: boolean) {
    saveKopEnabled(enabled);
    setKopEnabled(enabled);
    try {
      await toggleSkAssetEnabled('kop', enabled, kopImage);
    } catch (err) {
      setKopError(err instanceof Error ? err.message : 'Gagal menyinkronkan status Kop.');
    }
  }

  async function handleAddManualPeriode() {
    const clean = newPeriodeText.trim();
    if (clean.length < 4) {
      setPeriodeNotice('Isi minimal 4 karakter, contoh: 2007/2008 atau 2007/2008 Semester Ganjil.');
      return;
    }
    const next = addCustomPeriode(clean, customPeriodes);
    setCustomPeriodes(next);
    setSelectedPeriode(clean);
    setNewPeriodeText('');
    try {
      await saveSkCustomPeriodes(next);
      setPeriodeNotice(`Periode "${clean}" tersimpan ke database dan aktif untuk semua perangkat.`);
    } catch (err) {
      setPeriodeNotice(
        err instanceof Error
          ? `Tersimpan lokal, gagal sinkron database: ${err.message}`
          : 'Tersimpan lokal, gagal menyinkronkan ke database.'
      );
    }
    window.setTimeout(() => setPeriodeNotice(null), 4500);
  }

  async function handleDeleteCustomPeriode(value: string) {
    const next = removeCustomPeriode(value, customPeriodes);
    setCustomPeriodes(next);
    if (selectedPeriode === value) setSelectedPeriode('ALL');
    try {
      await saveSkCustomPeriodes(next);
    } catch (err) {
      setPeriodeNotice(
        err instanceof Error
          ? `Gagal menghapus periode di database: ${err.message}`
          : 'Gagal menghapus periode di database.'
      );
      window.setTimeout(() => setPeriodeNotice(null), 4500);
    }
  }

  function openTemplateEditor(tpl: SkTemplate) {
    const periodeOverride = selectedPeriode === 'ALL' ? undefined : selectedPeriode;
    setEditorDraft(buildDefaultDraftFromTemplate(tpl, periodeOverride));
    setEditorRegulasi(tpl.regulasiUtama);
    setEditorOpen(true);
  }

  function openSavedEditor(doc: SkDocument) {
    const matchingTpl = SK_TEMPLATES.find((t) => t.key === doc.templateKey);
    const l2Rows = parseLampiranJson(doc.lampiran2Json ?? '[]');
    setEditorDraft({
      id: doc.id,
      templateKey: doc.templateKey,
      bidang: doc.bidang,
      nomorSk: doc.nomorSk,
      judul: doc.judul,
      tentang: doc.tentang,
      periode: doc.periode,
      status: doc.status,
      namaSekolah: doc.namaSekolah,
      namaYayasan: doc.namaYayasan,
      alamatSekolah: doc.alamatSekolah,
      tempatDitetapkan: doc.tempatDitetapkan,
      tanggalDitetapkan: doc.tanggalDitetapkan,
      jabatanPenandatangan: doc.jabatanPenandatangan,
      namaPenandatangan: doc.namaPenandatangan,
      nipPenandatangan: doc.nipPenandatangan,
      menimbang: doc.menimbang,
      mengingat: doc.mengingat,
      memperhatikan: doc.memperhatikan,
      menetapkan: doc.menetapkan,
      tembusan: doc.tembusan,
      lampiranTitle: doc.lampiranTitle,
      lampiranRows: parseLampiranJson(doc.lampiranJson),
      lampiran2Title:
        doc.lampiran2Title ??
        `URAIAN TUGAS, JADWAL PELAKSANAAN & KETENTUAN TEKNIS — ${doc.judul.toUpperCase()}`,
      lampiran2Rows: l2Rows,
    });
    setEditorRegulasi(matchingTpl?.regulasiUtama);
    setEditorOpen(true);
  }

  function quickDownloadTemplatePdf(tpl: SkTemplate) {
    const periodeOverride = selectedPeriode === 'ALL' ? undefined : selectedPeriode;
    const draft = buildDefaultDraftFromTemplate(tpl, periodeOverride);
    exportSkToPDF({
      ...draft,
      kopImageDataUrl: kopEnabled ? kopImage : null,
      ttdImageDataUrl: ttdEnabled ? ttdImage : null,
      stempelImageDataUrl: stempelEnabled ? stempelImage : null,
    });
  }

  function quickDownloadSavedPdf(doc: SkDocument) {
    exportSkToPDF({
      templateKey: doc.templateKey,
      nomorSk: doc.nomorSk,
      judul: doc.judul,
      tentang: doc.tentang,
      periode: doc.periode,
      namaSekolah: doc.namaSekolah,
      namaYayasan: doc.namaYayasan,
      alamatSekolah: doc.alamatSekolah,
      tempatDitetapkan: doc.tempatDitetapkan,
      tanggalDitetapkan: doc.tanggalDitetapkan,
      jabatanPenandatangan: doc.jabatanPenandatangan,
      namaPenandatangan: doc.namaPenandatangan,
      nipPenandatangan: doc.nipPenandatangan,
      menimbang: doc.menimbang,
      mengingat: doc.mengingat,
      memperhatikan: doc.memperhatikan,
      menetapkan: doc.menetapkan,
      tembusan: doc.tembusan,
      lampiranTitle: doc.lampiranTitle,
      lampiranRows: parseLampiranJson(doc.lampiranJson),
      lampiran2Title: doc.lampiran2Title,
      lampiran2Rows: parseLampiranJson(doc.lampiran2Json ?? '[]'),
      kopImageDataUrl: kopEnabled ? kopImage : null,
      ttdImageDataUrl: ttdEnabled ? ttdImage : null,
      stempelImageDataUrl: stempelEnabled ? stempelImage : null,
    });
  }

  function handlePrintArsipPdf() {
    exportSkDaftarArsipPDF({
      docs: filteredSaved,
      periodeLabel: selectedPeriode === 'ALL' ? 'Semua Periode' : selectedPeriode,
      kopImageDataUrl: kopEnabled ? kopImage : null,
    });
    setPrintMenuOpen(false);
  }

  function handlePrintFirstTemplatePdf() {
    const target = filteredTemplates[0] ?? SK_TEMPLATES[0];
    if (target) quickDownloadTemplatePdf(target);
    setPrintMenuOpen(false);
  }

  function buildDatabaseExportPayload() {
    return {
      savedDocs,
      pegawaiList,
      masterData,
      customPeriodes,
      kopEnabled,
      kopAvailable: Boolean(kopImage),
      ttdEnabled,
      ttdAvailable: Boolean(ttdImage),
      stempelEnabled,
      stempelAvailable: Boolean(stempelImage),
    };
  }

  function handleExportDatabaseExcel() {
    exportSkDatabaseExcel(buildDatabaseExportPayload());
    setExportMenuOpen(false);
  }

  function handleExportDatabaseJson() {
    exportSkDatabaseJson(buildDatabaseExportPayload());
    setExportMenuOpen(false);
  }

  const groupedTemplates = useMemo(() => {
    return SK_BIDANG_ORDER.map((bidang) => ({
      bidang,
      meta: SK_BIDANG_META[bidang],
      items: filteredTemplates.filter((t) => t.bidang === bidang),
    })).filter((g) => g.items.length > 0);
  }, [filteredTemplates]);

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h1 className="text-xl lg:text-2xl font-bold tracking-tight text-slate-900">
              SK SMK Sabilillah
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Periode aktif: <strong className="text-slate-700">{selectedPeriode === 'ALL' ? 'Semua Periode (termasuk manual)' : selectedPeriode}</strong> · Format cetak F4 (215 × 330 mm), 2 lembar Lampiran, Kop Sekolah, tanda tangan &amp; stempel
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0 relative">
            <select
              aria-label="Filter Periode SK"
              value={selectedPeriode}
              onChange={(e) => setSelectedPeriode(e.target.value)}
              className="px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              <option value="ALL">Semua Periode</option>
              {allPeriodeOptions.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setExportMenuOpen((prev) => !prev);
                  setPrintMenuOpen(false);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-teal-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <Database className="w-4 h-4" />
                Ekspor Database SK
              </button>
              {exportMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-72 bg-white border border-slate-200 rounded-xl shadow-lg p-1.5 z-20 space-y-1">
                  <button
                    type="button"
                    onClick={handleExportDatabaseExcel}
                    className="w-full text-left px-3 py-2 text-xs font-medium text-slate-800 hover:bg-teal-50 hover:text-[#0F766E] rounded-lg cursor-pointer flex items-start gap-2"
                  >
                    <FileSpreadsheet className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" />
                    <span>
                      <span className="block font-semibold">Unduh Excel Lengkap (.xlsx)</span>
                      <span className="block text-[10px] text-slate-500">
                        7 sheet: Ringkasan, Arsip SK ({savedDocs.length}), Lampiran I &amp; II, Pegawai ({pegawaiList.length}), Template ({SK_TEMPLATES.length}), Pengaturan
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportDatabaseJson}
                    className="w-full text-left px-3 py-2 text-xs font-medium text-slate-800 hover:bg-teal-50 hover:text-[#0F766E] rounded-lg cursor-pointer flex items-start gap-2"
                  >
                    <FileDown className="w-4 h-4 shrink-0 mt-0.5 text-blue-700" />
                    <span>
                      <span className="block font-semibold">Unduh Backup JSON (.json)</span>
                      <span className="block text-[10px] text-slate-500">
                        Seluruh database mentah SK, pegawai &amp; template
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setExportMenuOpen(false)}
                    className="w-full text-left px-3 py-1.5 text-[11px] text-slate-500 hover:bg-slate-50 rounded-lg cursor-pointer"
                  >
                    Tutup Menu
                  </button>
                </div>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setPrintMenuOpen((prev) => !prev);
                  setExportMenuOpen(false);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-900 bg-[#FFEB3B] hover:bg-yellow-400 border border-amber-400 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-4 h-4" />
                Cetak PDF
              </button>
              {printMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-64 bg-white border border-slate-200 rounded-xl shadow-lg p-1.5 z-20 space-y-1">
                  <button
                    type="button"
                    onClick={handlePrintArsipPdf}
                    className="w-full text-left px-3 py-2 text-xs font-medium text-slate-800 hover:bg-teal-50 hover:text-[#0F766E] rounded-lg cursor-pointer"
                  >
                    Cetak Daftar Arsip SK ({filteredSaved.length} SK)
                  </button>
                  <button
                    type="button"
                    onClick={handlePrintFirstTemplatePdf}
                    className="w-full text-left px-3 py-2 text-xs font-medium text-slate-800 hover:bg-teal-50 hover:text-[#0F766E] rounded-lg cursor-pointer"
                  >
                    Cetak Contoh SK + 2 Lampiran (PDF)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrintMenuOpen(false)}
                    className="w-full text-left px-3 py-1.5 text-[11px] text-slate-500 hover:bg-slate-50 rounded-lg cursor-pointer"
                  >
                    Tutup Menu
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4 pt-4 text-xs">
          <div>
            <div className="text-slate-500">Total Template SK</div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-900">
              {SK_TEMPLATES.length}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Kurikulum</div>
            <div className="text-lg font-bold font-mono tabular-nums text-[#1E40AF]">
              {SK_TEMPLATES.filter((t) => t.bidang === 'kurikulum').length}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Kesiswaan &amp; Aman</div>
            <div className="text-lg font-bold font-mono tabular-nums text-[#0F766E]">
              {SK_TEMPLATES.filter((t) => t.bidang === 'kesiswaan').length}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Manajemen &amp; BOSP</div>
            <div className="text-lg font-bold font-mono tabular-nums text-amber-700">
              {SK_TEMPLATES.filter((t) => t.bidang === 'manajemen').length}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Kepegawaian Yayasan</div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-800">
              {SK_TEMPLATES.filter((t) => t.bidang === 'kepegawaian').length}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Arsip / Diterbitkan</div>
            <div className="text-lg font-bold font-mono tabular-nums text-[#047857]">
              {savedDocs.length}{' '}
              <span className="text-xs font-medium text-slate-500">
                ({countPublished} terbit · {countDrafts} draf)
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Upload Kop Sekolah & Periode/Semester Manual Panel */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Kop Sekolah Upload Card */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <ImagePlus className="w-4 h-4 text-[#0F766E]" />
                <span>Upload Gambar Kop Sekolah</span>
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Tersinkron ke database akun untuk semua perangkat &amp; dipakai otomatis pada cetak PDF.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                ref={kopInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => void handleUploadKop(e.target.files?.[0] ?? null)}
                className="hidden"
                id="sk-dashboard-kop-upload"
              />
              <label
                htmlFor="sk-dashboard-kop-upload"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0F766E] hover:bg-teal-800 rounded-lg cursor-pointer whitespace-nowrap"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                {kopUploading ? 'Memproses...' : kopImage ? 'Ganti Kop' : 'Upload Kop'}
              </label>
            </div>
          </div>

          {kopError && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {kopError}
            </div>
          )}

          {kopImage ? (
            <div className="space-y-2">
              <div className="border border-slate-200 rounded-lg p-2 bg-slate-50 flex justify-center">
                <img
                  src={kopImage}
                  alt="Kop Sekolah tersimpan"
                  className="max-h-20 w-auto object-contain"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <label className="inline-flex items-center gap-2 text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={kopEnabled}
                    onChange={(e) => handleToggleKop(e.target.checked)}
                    className="rounded border-slate-300 text-[#0F766E] focus:ring-teal-600"
                  />
                  <span>Gunakan gambar Kop ini saat cetak PDF</span>
                </label>
                <button
                  type="button"
                  onClick={handleRemoveKop}
                  className="inline-flex items-center gap-1 text-red-700 hover:underline font-medium cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus Gambar
                </button>
              </div>
            </div>
          ) : (
            <label
              htmlFor="sk-dashboard-kop-upload"
              className="block border-2 border-dashed border-slate-300 hover:border-[#0F766E] rounded-lg px-4 py-5 text-center text-xs text-slate-500 cursor-pointer transition-colors"
            >
              Klik untuk memilih gambar Kop Sekolah (PNG / JPG / WebP)
            </label>
          )}
        </div>

        {/* Manual Periode / Semester Card */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <CalendarPlus className="w-4 h-4 text-[#1E40AF]" />
              <span>Periode / Semester Manual</span>
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Buat tahun ajaran/semester sendiri (misal: <span className="font-mono font-semibold text-slate-700">2007/2008</span>). Tersinkron ke database untuk semua perangkat.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={newPeriodeText}
              onChange={(e) => setNewPeriodeText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddManualPeriode();
                }
              }}
              placeholder="Contoh: 2007/2008"
              maxLength={80}
              className="flex-1 px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <button
              type="button"
              onClick={handleAddManualPeriode}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1E40AF] hover:bg-blue-800 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <CalendarPlus className="w-3.5 h-3.5" />
              Tambah &amp; Aktifkan
            </button>
          </div>

          {periodeNotice && (
            <div className="text-[11px] text-teal-800 bg-teal-50 border border-teal-200 rounded-lg px-3 py-1.5">
              {periodeNotice}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {customPeriodes.length === 0 ? (
              <span className="text-[11px] text-slate-400">
                Belum ada periode manual ditambahkan.
              </span>
            ) : (
              customPeriodes.map((p) => (
                <div
                  key={p}
                  className={`inline-flex items-center gap-1 pl-2.5 pr-1 py-1 rounded-md border text-[11px] font-medium ${
                    selectedPeriode === p
                      ? 'bg-[#1E40AF] text-white border-[#1E40AF]'
                      : 'bg-slate-50 text-slate-700 border-slate-300'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedPeriode(p)}
                    className="cursor-pointer whitespace-nowrap"
                  >
                    {p}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCustomPeriode(p)}
                    className="p-0.5 opacity-75 hover:opacity-100 cursor-pointer"
                    aria-label={`Hapus periode ${p}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Filter & Search Toolbar */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedBidang('ALL')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              selectedBidang === 'ALL'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Semua Bidang ({SK_TEMPLATES.length})
          </button>
          {SK_BIDANG_ORDER.map((b) => {
            const meta = SK_BIDANG_META[b];
            const count = SK_TEMPLATES.filter((t) => t.bidang === b).length;
            return (
              <button
                key={b}
                type="button"
                onClick={() => setSelectedBidang(b)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  selectedBidang === b
                    ? 'bg-[#0F766E] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {meta.shortLabel} ({count})
              </button>
            );
          })}
        </div>

        <div className="relative w-full xl:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari judul SK atau nomor regulasi..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>
      </section>

      {/* Saved SK Archive */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Arsip Draf &amp; SK Tersimpan ({filteredSaved.length})
            </h2>
            <p className="text-xs text-slate-500">
              SK yang sudah Anda sesuaikan &amp; simpan tersinkronisasi otomatis untuk dicetak ulang kapan saja.
            </p>
          </div>
          <button
            type="button"
            onClick={handlePrintArsipPdf}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak Daftar PDF
          </button>
        </div>
        {loading ? (
          <div className="p-5 space-y-2">
            <div className="h-9 bg-slate-100 rounded animate-pulse" />
            <div className="h-9 bg-slate-100 rounded animate-pulse" />
          </div>
        ) : filteredSaved.length === 0 ? (
          <div className="py-8 px-6 text-center text-xs text-slate-500">
            Belum ada draf SK yang disimpan untuk filter ini. Pilih salah satu template SK di bawah untuk mengedit, menyimpan, atau mencetak PDF resmi dengan 2 lembar Lampiran.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse min-w-[760px]">
              <thead>
                <tr className="bg-slate-50 text-slate-700 h-9 border-b border-slate-200">
                  <th className="px-4 text-left font-semibold">Nomor &amp; Judul SK</th>
                  <th className="px-3 text-left font-semibold">Bidang</th>
                  <th className="px-3 text-left font-semibold">Periode</th>
                  <th className="px-3 text-center font-semibold">Status</th>
                  <th className="px-3 text-center font-semibold">Diperbarui</th>
                  <th className="px-4 text-right font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSaved.map((doc) => {
                  const meta = SK_BIDANG_META[doc.bidang];
                  return (
                    <tr key={doc.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-slate-900">{doc.judul}</div>
                        <div className="text-[11px] font-mono text-slate-500">{doc.nomorSk}</div>
                      </td>
                      <td className="px-3 py-2.5">
                        <span className={`inline-block px-2 py-0.5 rounded border text-[11px] font-medium ${meta.badgeClass}`}>
                          {meta.shortLabel}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-slate-700 whitespace-nowrap">{doc.periode}</td>
                      <td className="px-3 py-2.5 text-center">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold ${
                            doc.status === 'diterbitkan'
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border border-amber-200'
                          }`}
                        >
                          {doc.status === 'diterbitkan' ? 'Diterbitkan' : 'Draf'}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-center font-mono tabular-nums text-slate-500 whitespace-nowrap">
                        {formatShortDateID(doc.updatedAt)}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openSavedEditor(doc)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#0F766E] bg-teal-50 hover:bg-teal-100 rounded-md cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => quickDownloadSavedPdf(doc)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-800 bg-[#FFEB3B] hover:bg-yellow-400 rounded-md cursor-pointer"
                          >
                            <FileDown className="w-3 h-3" />
                            Cetak PDF
                          </button>
                          {confirmDeleteId === doc.id ? (
                            <div className="inline-flex items-center gap-1 ml-1">
                              <button
                                type="button"
                                onClick={async () => {
                                  await onDeleteSk(doc.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2 py-1 text-[11px] font-semibold bg-red-600 text-white rounded cursor-pointer"
                              >
                                Hapus
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 text-[11px] text-slate-600 bg-slate-100 rounded cursor-pointer"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(doc.id)}
                              className="p-1.5 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                              aria-label={`Hapus ${doc.judul}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Catalog of Ready-to-Use SK Templates Grouped by Bidang */}
      {section !== 'arsip' &&
        (groupedTemplates.length === 0 ? (
          <section className="bg-white border border-slate-200 rounded-xl py-12 px-6 text-center text-xs text-slate-500">
            Tidak ada template SK yang cocok dengan kata kunci pencarian.
          </section>
        ) : (
          <div className="space-y-5">
            {groupedTemplates.map(({ bidang, meta, items }) => (
              <section
                key={bidang}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden"
              >
                <div className={`px-5 py-3.5 ${meta.headerClass}`}>
                  <h2 className="text-sm font-bold">{meta.label}</h2>
                  <p className="text-xs opacity-90 mt-0.5">{meta.description}</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:gap-px bg-slate-200">
                  {items.map((tpl) => {
                    const savedCount = savedDocs.filter((d) => d.templateKey === tpl.key).length;
                    return (
                      <article
                        key={tpl.key}
                        className="bg-white p-5 flex flex-col justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                      >
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] font-mono text-slate-500">
                              {tpl.nomorKode}
                            </span>
                            <span className="text-[11px] font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                              {tpl.issuer}
                            </span>
                          </div>
                          <h3 className="text-sm font-bold text-slate-900 leading-snug">
                            {tpl.judul}
                          </h3>
                          <p className="text-xs text-slate-600 leading-relaxed">
                            {tpl.ringkasan}
                          </p>
                          <div className="pt-1 flex flex-wrap items-center gap-2 text-[11px]">
                            <span className={`px-2 py-0.5 rounded border font-semibold ${meta.badgeClass}`}>
                              {tpl.regulasiUtama}
                            </span>
                            <span className="text-slate-500">
                              {selectedPeriode === 'ALL' ? tpl.defaultPeriode : selectedPeriode}
                            </span>
                            {savedCount > 0 && (
                              <span className="text-emerald-700 font-semibold">
                                · {savedCount} arsip tersimpan
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                          <button
                            type="button"
                            onClick={() => openTemplateEditor(tpl)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-teal-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            Buka &amp; Edit Draf
                          </button>
                          <button
                            type="button"
                            onClick={() => quickDownloadTemplatePdf(tpl)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-[#FFEB3B] hover:bg-yellow-400 border border-amber-400 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            Cetak PDF (2 Lampiran)
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        ))}

      <SkEditorModal
        open={editorOpen}
        initialDraft={editorDraft}
        regulasiUtama={editorRegulasi}
        kopImage={kopImage}
        kopEnabled={kopEnabled}
        ttdImage={ttdImage}
        ttdEnabled={ttdEnabled}
        stempelImage={stempelImage}
        stempelEnabled={stempelEnabled}
        customPeriodes={customPeriodes}
        pegawaiList={pegawaiList}
        onOpenMasterPegawai={onOpenMasterPegawai}
        onCreatePegawai={onCreatePegawai}
        onKopChange={(img, enabled) => {
          setKopImage(img);
          setKopEnabled(enabled);
        }}
        onTtdChange={(img, enabled) => {
          setTtdImage(img);
          setTtdEnabled(enabled);
        }}
        onStempelChange={(img, enabled) => {
          setStempelImage(img);
          setStempelEnabled(enabled);
        }}
        onCustomPeriodesChange={setCustomPeriodes}
        onClose={() => setEditorOpen(false)}
        onSave={onSaveSk}
      />
    </div>
  );
}
