import type { Timestamp } from 'firebase/firestore';

export type Jurusan = 'DKV' | 'KPR' | 'TSM';
export type Tingkat = 1 | 2 | 3;
export type Rombel = 'I' | 'II' | 'III';
export type JenisKelamin = 'L' | 'P';
export type KeteranganStatus =
  | '0'
  | 'SMK'
  | 'SANTRI'
  | 'PINDAH SEKOLAH'
  | 'DITERIMA SEKOLAH';

export type ActivityCategory =
  | 'Presensi'
  | 'Perizinan'
  | 'Santri & Asrama'
  | 'Akademik & PKL'
  | 'Perubahan Status'
  | 'Mutasi & Penerimaan'
  | 'Kedisiplinan';

export type ActivityPriority = 'biasa' | 'penting' | 'darurat';
export type NotificationPriority = 'info' | 'penting' | 'darurat';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: 'admin' | 'guru';
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface AcademicYear {
  id: string;
  code: string; // e.g., '2027'
  label: string; // e.g., '2026/2027'
  ownerId: string;
  isActive: boolean;
  createdAt?: Timestamp | Date | null;
}

export interface Student {
  id: string;
  tahunCode: string;
  no: number;
  keteranganAwal: KeteranganStatus;
  namaLengkap: string;
  jk: JenisKelamin;
  nisn: string;
  tingkat: Tingkat;
  jurusan: Jurusan;
  rombel: Rombel;
  kelas: string; // e.g., 'TSM_X_I'
  noUrutSiswa: string;
  kodeJurusan: string;
  kompetensiDasar: string;
  nisin: string;
  keteranganAkhir: KeteranganStatus;
  catatan?: string;
  lastActivitySummary?: string;
  ownerId: string;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface ActivityLog {
  id: string;
  studentId: string;
  studentName: string;
  nisin?: string;
  kelas: string;
  tingkat: Tingkat;
  jurusan: Jurusan;
  tahunCode: string;
  category: ActivityCategory;
  priority: ActivityPriority;
  title: string;
  description?: string;
  statusAfter?: KeteranganStatus;
  recordedByName: string;
  ownerId: string;
  createdAt?: Timestamp | Date | null;
}

export interface NotificationItem {
  id: string;
  activityId?: string;
  studentId: string;
  studentName: string;
  kelas: string;
  jurusan: Jurusan;
  priority: NotificationPriority;
  title: string;
  message: string;
  isRead: boolean;
  ownerId: string;
  createdAt?: Timestamp | Date | null;
}

export interface AnnualRecap {
  id: string;
  tahunCode: string;
  tahunLabel: string;
  snapshotName: string;
  notes?: string;
  totalSiswa: number;
  totalL: number;
  totalP: number;
  byJurusan: Record<Jurusan, number>;
  byTingkat: Record<'1' | '2' | '3', number>;
  byStatus: Record<KeteranganStatus, number>;
  totalAktivitas: number;
  totalPenting: number;
  createdByName: string;
  ownerId: string;
  createdAt?: Timestamp | Date | null;
}

export type SkBidang =
  | 'kurikulum'
  | 'kesiswaan'
  | 'manajemen'
  | 'kepegawaian';

export type SkPeriode = string;

export type SkStatus = 'draf' | 'diterbitkan';

export interface SkLampiranRow {
  nama: string;
  nipNiy: string;
  jabatan: string;
  keterangan: string;
}

export interface SkTemplate {
  key: string;
  bidang: SkBidang;
  nomorKode: string;
  judul: string;
  ringkasan: string;
  regulasiUtama: string;
  defaultPeriode: SkPeriode;
  issuer: 'Kepala Sekolah' | 'Ketua Yayasan';
  tentang: string;
  menimbang: string[];
  mengingat: string[];
  memperhatikan: string[];
  menetapkan: string[];
  tembusan: string[];
  lampiranTitle: string;
  sampleLampiran: SkLampiranRow[];
  defaultNamaYayasan?: string;
  defaultNamaSekolah?: string;
  defaultAlamatSekolah?: string;
  defaultTempatDitetapkan?: string;
  defaultTanggalDitetapkan?: string;
  defaultNamaPenandatangan?: string;
  defaultNipPenandatangan?: string;
  defaultLampiran2Title?: string;
  defaultLampiran2Rows?: SkLampiranRow[];
}

export interface SkDocument {
  id: string;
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
  lampiranJson: string;
  lampiran2Title?: string;
  lampiran2Json?: string;
  ownerId: string;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export type SkAssetType = 'kop' | 'ttd' | 'stempel' | 'periodes' | 'pendaftar';

export interface SkSetting {
  id: string;
  ownerId: string;
  assetType: SkAssetType;
  enabled: boolean;
  dataUrl?: string;
  periodes?: string[];
  pendaftarJson?: string;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface JurusanConfigItem {
  nama: string;
  kodeKompetensi: string;
  kuotaPerTahun: number;
  rencanaRombel: number;
}

export interface MasterData {
  id: string;
  ownerId: string;
  namaSekolah: string;
  npsn: string;
  namaYayasan: string;
  alamatSekolah: string;
  kotaSekolah: string;
  namaKepalaSekolah: string;
  nipKepalaSekolah: string;
  maxSiswaPerRombel: number;
  jurusanConfig: Record<Jurusan, JurusanConfigItem>;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface MasterDataInput {
  namaSekolah: string;
  npsn: string;
  namaYayasan: string;
  alamatSekolah: string;
  kotaSekolah: string;
  namaKepalaSekolah: string;
  nipKepalaSekolah: string;
  maxSiswaPerRombel: number;
  jurusanConfig: Record<Jurusan, JurusanConfigItem>;
}

export interface PerkembanganCellOverride {
  tingkat: Tingkat;
  jurusan: Jurusan;
  rombel: Rombel;
  tahunCode: string;
  rombelCount: number;
  lCount: number;
  pCount: number;
}

export interface PerkembanganOverride extends PerkembanganCellOverride {
  id: string;
  ownerId: string;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface MasterPegawai {
  id: string;
  ownerId: string;
  nama: string;
  nipNiy: string;
  jabatan: string;
  keterangan: string;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface MasterPegawaiInput {
  nama: string;
  nipNiy: string;
  jabatan: string;
  keterangan: string;
}

export type ActiveTab = 'induk' | 'sk' | 'aktivitas' | 'rekapan' | 'notifikasi';
