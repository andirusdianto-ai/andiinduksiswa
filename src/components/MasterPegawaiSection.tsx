import { useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Check,
  Download,
  FileSpreadsheet,
  Pencil,
  Plus,
  Save,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { MasterPegawai, MasterPegawaiInput } from '../types/induk';
import { exportPegawaiExcel, parsePegawaiImportFile } from '../lib/pegawaiIo';

interface MasterPegawaiSectionProps {
  pegawaiList: MasterPegawai[];
  onCreatePegawai: (input: MasterPegawaiInput) => Promise<void>;
  onUpdatePegawai: (id: string, input: MasterPegawaiInput) => Promise<void>;
  onDeletePegawai: (id: string) => Promise<void>;
  onBulkImportPegawai: (rows: MasterPegawaiInput[]) => Promise<number>;
}

const EMPTY_FORM: MasterPegawaiInput = {
  nama: '',
  nipNiy: '',
  jabatan: '',
  keterangan: '',
};

export function MasterPegawaiSection({
  pegawaiList,
  onCreatePegawai,
  onUpdatePegawai,
  onDeletePegawai,
  onBulkImportPegawai,
}: MasterPegawaiSectionProps) {
  const [form, setForm] = useState<MasterPegawaiInput>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'warn' | 'err'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const sorted = [...pegawaiList].sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
    if (!q) return sorted;
    return sorted.filter(
      (p) =>
        p.nama.toLowerCase().includes(q) ||
        p.nipNiy.toLowerCase().includes(q) ||
        p.jabatan.toLowerCase().includes(q) ||
        p.keterangan.toLowerCase().includes(q)
    );
  }, [pegawaiList, search]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setNotice(null);
    if (form.nama.trim().length < 2) {
      setNotice({ tone: 'err', text: 'Nama / Agenda pegawai minimal 2 karakter.' });
      return;
    }

    setSaving(true);
    try {
      if (editingId) {
        await onUpdatePegawai(editingId, form);
        setNotice({ tone: 'ok', text: `Data pegawai "${form.nama.trim()}" berhasil diperbarui.` });
      } else {
        await onCreatePegawai(form);
        setNotice({ tone: 'ok', text: `Pegawai "${form.nama.trim()}" berhasil ditambahkan.` });
      }
      setForm(EMPTY_FORM);
      setEditingId(null);
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan data pegawai.',
      });
    } finally {
      setSaving(false);
    }
  }

  function startEdit(p: MasterPegawai) {
    setEditingId(p.id);
    setForm({
      nama: p.nama,
      nipNiy: p.nipNiy,
      jabatan: p.jabatan,
      keterangan: p.keterangan,
    });
    setNotice(null);
    setConfirmDeleteId(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(EMPTY_FORM);
  }

  async function handleDelete(p: MasterPegawai) {
    setNotice(null);
    try {
      await onDeletePegawai(p.id);
      setConfirmDeleteId(null);
      if (editingId === p.id) cancelEdit();
      setNotice({ tone: 'ok', text: `Pegawai "${p.nama}" dihapus dari Data Master.` });
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Gagal menghapus data pegawai.',
      });
    }
  }

  async function handleImport(file: File | null) {
    if (!file) return;
    setImporting(true);
    setNotice(null);
    try {
      const { rows, skipped } = await parsePegawaiImportFile(file);
      if (rows.length === 0) {
        setNotice({
          tone: 'warn',
          text: 'Tidak ditemukan baris pegawai valid (kolom Nama minimal 2 karakter).',
        });
        return;
      }
      const added = await onBulkImportPegawai(rows);
      setNotice({
        tone: 'ok',
        text:
          skipped > 0
            ? `${added} pegawai berhasil diimpor (${skipped} baris kosong/tidak valid dilewati).`
            : `${added} pegawai berhasil diimpor dari "${file.name}".`,
      });
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Gagal membaca file Excel/CSV pegawai.',
      });
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  return (
    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={(e) => void handleImport(e.target.files?.[0] ?? null)}
      />

      {/* Header */}
      <div className="px-5 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-teal-50/50">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Data Master Pegawai / Guru ({pegawaiList.length})
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Daftar ini dipakai otomatis pada tabel <strong>Lampiran I — Lembar 1</strong> SK (kolom <strong>Nama / Agenda</strong>, <strong>NIP / NIY / Waktu</strong>, dan <strong>Jabatan / Peran</strong>) agar tidak perlu input manual.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => exportPegawaiExcel([], 'Template_Data_Pegawai_SMK_Sabilillah')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Template Excel
          </button>
          <button
            type="button"
            disabled={importing}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0F766E] bg-white border border-teal-300 hover:bg-teal-50 disabled:opacity-50 rounded-lg cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            {importing ? 'Mengimpor...' : 'Impor Excel / CSV'}
          </button>
          <button
            type="button"
            onClick={() => exportPegawaiExcel(pegawaiList)}
            disabled={pegawaiList.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#047857] bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 disabled:opacity-50 rounded-lg cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Ekspor Excel
          </button>
        </div>
      </div>

      {/* Notice */}
      {notice && (
        <div
          role="status"
          className={`px-5 py-2.5 text-xs flex items-center justify-between gap-2 border-b ${
            notice.tone === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : notice.tone === 'warn'
                ? 'bg-amber-50 border-amber-200 text-amber-950'
                : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <span className="inline-flex items-center gap-1.5 font-medium">
            {notice.tone === 'ok' && <Check className="w-3.5 h-3.5 shrink-0" />}
            {notice.text}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="opacity-60 hover:opacity-100 cursor-pointer"
            aria-label="Tutup pesan"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Add / Edit Form */}
      <form
        onSubmit={handleSubmit}
        className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
            {editingId ? 'Ubah Data Pegawai' : 'Tambah Pegawai Baru'}
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={cancelEdit}
              className="text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Batal Ubah
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
          <div className="lg:col-span-3">
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              Nama / Agenda <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={120}
              value={form.nama}
              onChange={(e) => setForm((prev) => ({ ...prev, nama: e.target.value }))}
              placeholder="Contoh: Ahmad Fauzi, S.Pd."
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="lg:col-span-3">
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              NIP / NIY / Waktu
            </label>
            <input
              type="text"
              maxLength={60}
              value={form.nipNiy}
              onChange={(e) => setForm((prev) => ({ ...prev, nipNiy: e.target.value }))}
              placeholder="NIP / NIY / NUPTK"
              className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              Jabatan / Peran
            </label>
            <input
              type="text"
              maxLength={120}
              value={form.jabatan}
              onChange={(e) => setForm((prev) => ({ ...prev, jabatan: e.target.value }))}
              placeholder="Contoh: Guru DKV"
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              Keterangan Default
            </label>
            <input
              type="text"
              maxLength={250}
              value={form.keterangan}
              onChange={(e) => setForm((prev) => ({ ...prev, keterangan: e.target.value }))}
              placeholder="Opsional (JTM / Tugas)"
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="lg:col-span-2">
            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-teal-800 disabled:opacity-50 rounded-lg cursor-pointer whitespace-nowrap"
            >
              {editingId ? <Save className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              {saving ? 'Menyimpan...' : editingId ? 'Simpan Ubah' : 'Tambah'}
            </button>
          </div>
        </div>
      </form>

      {/* Search Bar */}
      <div className="px-5 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, NIP/NIY, atau jabatan..."
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>
        <span className="text-[11px] text-slate-500 tabular-nums">
          Menampilkan {filtered.length} dari {pegawaiList.length} pegawai
        </span>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-xs border-collapse min-w-[700px]">
          <thead>
            <tr className="bg-slate-100 text-slate-700 h-9 border-b border-slate-200">
              <th className="w-12 text-center font-semibold">No</th>
              <th className="px-3 text-left font-semibold">Nama / Agenda</th>
              <th className="px-3 text-left font-semibold w-44">NIP / NIY / Waktu</th>
              <th className="px-3 text-left font-semibold">Jabatan / Peran</th>
              <th className="px-3 text-left font-semibold">Keterangan Default</th>
              <th className="px-3 text-center font-semibold w-36">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-slate-500">
                  {pegawaiList.length === 0
                    ? 'Belum ada data pegawai. Tambahkan satu per satu di form atas atau unggah file Excel/CSV.'
                    : 'Tidak ada pegawai yang cocok dengan pencarian.'}
                </td>
              </tr>
            ) : (
              filtered.map((p, idx) => (
                <tr key={p.id} className={`h-10 ${editingId === p.id ? 'bg-teal-50/70' : 'hover:bg-slate-50'}`}>
                  <td className="text-center font-mono text-slate-500">{idx + 1}</td>
                  <td className="px-3 font-semibold text-slate-900">{p.nama}</td>
                  <td className="px-3 font-mono text-slate-700">{p.nipNiy || '-'}</td>
                  <td className="px-3 text-slate-700">{p.jabatan || '-'}</td>
                  <td className="px-3 text-slate-500">{p.keterangan || '-'}</td>
                  <td className="px-3 text-center">
                    {confirmDeleteId === p.id ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleDelete(p)}
                          className="px-2 py-1 text-[11px] font-semibold text-white bg-red-600 hover:bg-red-700 rounded cursor-pointer"
                        >
                          Hapus
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 text-[11px] font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded cursor-pointer"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEdit(p)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 rounded cursor-pointer"
                          aria-label={`Ubah ${p.nama}`}
                        >
                          <Pencil className="w-3 h-3" />
                          Ubah
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(p.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                          aria-label={`Hapus ${p.nama}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
