import type { SkBidang, SkLampiranRow, SkPeriode, SkTemplate } from '../types/induk';

export const SK_BIDANG_META: Record<
  SkBidang,
  {
    key: SkBidang;
    label: string;
    shortLabel: string;
    description: string;
    headerClass: string;
    badgeClass: string;
  }
> = {
  kurikulum: {
    key: 'kurikulum',
    label: '1. Bidang Kurikulum & Pembelajaran',
    shortLabel: 'Kurikulum & Pembelajaran',
    description: 'Pembagian JTM, TPK/KSP, Kokurikuler, Wali Kelas & BK, Kalender, serta Asesmen.',
    headerClass: 'bg-[#1E40AF] text-white',
    badgeClass: 'bg-blue-50 text-blue-800 border-blue-200',
  },
  kesiswaan: {
    key: 'kesiswaan',
    label: '2. Bidang Kesiswaan & Lingkungan Sekolah',
    shortLabel: 'Kesiswaan & Lingkungan',
    description: 'SPMB, MPLS Ramah 2026, Budaya Sekolah Aman, OSIS/MPK, Ekskul & Tata Tertib.',
    headerClass: 'bg-[#0F766E] text-white',
    badgeClass: 'bg-teal-50 text-teal-800 border-teal-200',
  },
  manajemen: {
    key: 'manajemen',
    label: '3. Bidang Manajemen, Sarpras & Keuangan',
    shortLabel: 'Manajemen, Sarpras & Keuangan',
    description: 'Dana BOSP/RKAS, Operator Dapodik/EMIS, Mutu/PBD, Sarpras/Aset, GLS/UKS/Adiwiyata.',
    headerClass: 'bg-[#B45309] text-white',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  kepegawaian: {
    key: 'kepegawaian',
    label: '4. Bidang Kepegawaian (Sekolah Swasta / Yayasan)',
    shortLabel: 'Kepegawaian (Yayasan)',
    description: 'Pengangkatan GTY/PTY oleh Ketua Yayasan dan kontrak kerja tahunan GTT/Honorer.',
    headerClass: 'bg-slate-800 text-white',
    badgeClass: 'bg-slate-100 text-slate-800 border-slate-300',
  },
};

export const SK_BIDANG_ORDER: SkBidang[] = [
  'kurikulum',
  'kesiswaan',
  'manajemen',
  'kepegawaian',
];

export const SK_PERIODE_OPTIONS: SkPeriode[] = [
  '2025/2026 Semester Genap',
  '2026/2027 Semester Ganjil',
  'Tahun 2026',
];

const CORE_LAW_REFS = [
  'Undang-Undang Nomor 20 Tahun 2003 tentang Sistem Pendidikan Nasional;',
  'Peraturan Pemerintah Nomor 4 Tahun 2022 tentang Perubahan atas PP Nomor 57 Tahun 2021 tentang Standar Nasional Pendidikan;',
];

export const SK_TEMPLATES: SkTemplate[] = [
  // =========================================================================
  // 1. BIDANG KURIKULUM & PEMBELAJARAN (6 SK)
  // =========================================================================
  {
    key: 'pembagian_tugas_mengajar',
    bidang: 'kurikulum',
    nomorKode: '421.5/001/SK-KUR/2026',
    judul: 'SK Pembagian Tugas Mengajar & Tugas Tambahan',
    ringkasan: 'Penetapan jam tatap muka (JTM) guru per semester dan tugas tambahan sesuai beban kerja terbaru.',
    regulasiUtama: 'Permendikdasmen No. 11 Tahun 2025',
    defaultPeriode: '2026/2027 Semester Ganjil',
    issuer: 'Kepala Sekolah',
    tentang: 'PEMBAGIAN TUGAS MENGAJAR, BEBAN KERJA (JTM), DAN TUGAS TAMBAHAN GURU TAHUN AJARAN 2026/2027 SEMESTER GANJIL',
    menimbang: [
      'a. bahwa dalam rangka memperlancar pelaksanaan kegiatan belajar mengajar (KBM) Tahun Ajaran 2026/2027 Semester Ganjil di satuan pendidikan, perlu menetapkan pembagian tugas mengajar dan tugas tambahan guru;',
      'b. bahwa pemenuhan beban kerja guru perlu disesuaikan dengan ketentuan Permendikdasmen Nomor 11 Tahun 2025 agar proses pembelajaran berjalan efektif, akuntabel, dan berkeadilan;',
      'c. bahwa berdasarkan pertimbangan sebagaimana dimaksud pada huruf a dan b, perlu menetapkan Keputusan Kepala Sekolah tentang Pembagian Tugas Mengajar dan Tugas Tambahan Guru.',
    ],
    mengingat: [
      ...CORE_LAW_REFS,
      'Undang-Undang Nomor 14 Tahun 2005 tentang Guru dan Dosen;',
      'Permendikdasmen Nomor 11 Tahun 2025 tentang Pemenuhan Beban Kerja Guru;',
      'Permendikdasmen Nomor 13 Tahun 2025 tentang Kurikulum Satuan Pendidikan;',
    ],
    memperhatikan: [
      'Hasil rapat koordinasi dewan guru dan manajemen kurikulum tentang distribusi jam tatap muka (JTM) dan ekuivalensi tugas tambahan.',
    ],
    menetapkan: [
      'KESATU: Menetapkan pembagian tugas mengajar, alokasi jam tatap muka (JTM), dan tugas tambahan bagi pendidik sebagaimana tercantum dalam Lampiran I Keputusan ini.',
      'KEDUA: Setiap pendidik wajib menyusun perangkat pembelajaran, melaksanakan KBM sesuai jadwal, melakukan asesmen, serta melaporkan pelaksanaan tugas kepada Kepala Sekolah melalui Wakil Kepala Bidang Kurikulum.',
      'KETIGA: Segala biaya yang timbul akibat pelaksanaan Keputusan ini dibebankan pada anggaran sekolah yang relevan sesuai ketentuan peraturan perundang-undangan.',
      'KEEMPAT: Keputusan ini berlaku sejak tanggal ditetapkan dan apabila di kemudian hari terdapat kekeliruan akan diperbaiki sebagaimana mestinya.',
    ],
    tembusan: [
      'Ketua Yayasan / Pengurus Satuan Pendidikan;',
      'Dinas Pendidikan Provinsi / Cabang Dinas Pendidikan Wilayah;',
      'Yang bersangkutan untuk dilaksanakan;',
      'Arsip.',
    ],
    lampiranTitle: 'DAFTAR PEMBAGIAN TUGAS MENGAJAR & TUGAS TAMBAHAN GURU',
    sampleLampiran: [
      { nama: '[Nama Guru 1]', nipNiy: '[NIP/NIY]', jabatan: 'Guru Produktif TSM / Wakasek Kurikulum', keterangan: '24 JTM + Ekuivalensi 12 JTM' },
      { nama: '[Nama Guru 2]', nipNiy: '[NIP/NIY]', jabatan: 'Guru Produktif DKV / Kaprodi DKV', keterangan: '24 JTM + Ekuivalensi 12 JTM' },
      { nama: '[Nama Guru 3]', nipNiy: '[NIP/NIY]', jabatan: 'Guru Produktif KPR / Wali Kelas X KPR', keterangan: '24 JTM + Wali Kelas' },
    ],
  },
  {
    key: 'tim_pengembang_kurikulum',
    bidang: 'kurikulum',
    nomorKode: '421.5/002/SK-TPK/2026',
    judul: 'SK Tim Pengembang Kurikulum (TPK)',
    ringkasan: 'Penetapan tim penyusun, peninjau, dan penyelarasan Kurikulum Satuan Pendidikan (KSP).',
    regulasiUtama: 'Permendikdasmen No. 13 Tahun 2025',
    defaultPeriode: '2026/2027 Semester Ganjil',
    issuer: 'Kepala Sekolah',
    tentang: 'PEMBENTUKAN TIM PENGEMBANG KURIKULUM (TPK) DAN PENYUSUN KURIKULUM SATUAN PENDIDIKAN (KSP) TAHUN AJARAN 2026/2027',
    menimbang: [
      'a. bahwa untuk menjamin mutu, relevansi, dan keselarasan Kurikulum Satuan Pendidikan (KSP) dengan regulasi terbaru Kemendikdasmen serta kebutuhan dunia kerja/industri, perlu dilakukan penyusunan dan peninjauan KSP secara berkala;',
      'b. bahwa perlu dibentuk Tim Pengembang Kurikulum (TPK) yang melibatkan unsur pimpinan sekolah, pendidik, tenaga kependidikan, serta mitra industri/komite sekolah;',
      'c. bahwa berdasarkan pertimbangan tersebut, perlu ditetapkan Keputusan Kepala Sekolah tentang Tim Pengembang Kurikulum (TPK).',
    ],
    mengingat: [
      ...CORE_LAW_REFS,
      'Permendikdasmen Nomor 13 Tahun 2025 tentang Kurikulum Satuan Pendidikan;',
      'Permendikdasmen Nomor 11 Tahun 2025 tentang Pemenuhan Beban Kerja Guru;',
      'Panduan Pengembangan Kurikulum Satuan Pendidikan dari Kemendikdasmen terbaru.',
    ],
    memperhatikan: [
      'Hasil evaluasi diri sekolah (EDS), Rapor Pendidikan, dan masukan mitra DUDIKA jurusan TSM, DKV, serta KPR.',
    ],
    menetapkan: [
      'KESATU: Membentuk dan menetapkan susunan Tim Pengembang Kurikulum (TPK) Tahun Ajaran 2026/2027 sebagaimana tercantum dalam Lampiran Keputusan ini.',
      'KEDUA: TPK bertugas menganalisis karakteristik satuan pendidikan, merumuskan visi-misi-tujuan, menyusun struktur kurikulum dan capaian pembelajaran, serta memfinalisasi dokumen KSP untuk disahkan.',
      'KETIGA: TPK menyampaikan laporan hasil penyusunan dan peninjauan KSP kepada Kepala Sekolah sebelum tahun ajaran baru berjalan.',
      'KEEMPAT: Keputusan ini berlaku sejak tanggal ditetapkan dan berakhir setelah masa tugas selesai.',
    ],
    tembusan: [
      'Pengawas Sekolah Pembina;',
      'Ketua Komite Sekolah;',
      'Anggota Tim Pengembang Kurikulum;',
      'Arsip.',
    ],
    lampiranTitle: 'SUSUNAN TIM PENGEMBANG KURIKULUM (TPK) 2026/2027',
    sampleLampiran: [
      { nama: '[Nama Kepala Sekolah]', nipNiy: '[NIP/NIY]', jabatan: 'Penanggung Jawab', keterangan: 'Kepala Sekolah' },
      { nama: '[Nama Wakasek Kurikulum]', nipNiy: '[NIP/NIY]', jabatan: 'Ketua TPK', keterangan: 'Koordinasi Penyusunan KSP' },
      { nama: '[Nama Perwakilan DUDIKA]', nipNiy: '-', jabatan: 'Anggota Eksternal', keterangan: 'Penyelarasan Kurikulum Industri' },
    ],
  },
  {
    key: 'tim_kokurikuler',
    bidang: 'kurikulum',
    nomorKode: '421.5/003/SK-KOKUR/2026',
    judul: 'SK Tim Kokurikuler',
    ringkasan: 'Penetapan koordinator dan fasilitator kegiatan penguatan profil lulusan / kokurikuler siswa.',
    regulasiUtama: 'Permendikdasmen No. 13 Tahun 2025',
    defaultPeriode: '2026/2027 Semester Ganjil',
    issuer: 'Kepala Sekolah',
    tentang: 'PENETAPAN TIM KOORDINATOR DAN FASILITATOR KEGIATAN KOKURIKULER PENGUATAN PROFIL LULUSAN TAHUN AJARAN 2026/2027',
    menimbang: [
      'a. bahwa untuk mendukung pencapaian kompetensi dan penguatan profil lulusan peserta didik secara terintegrasi, perlu dilaksanakan kegiatan kokurikuler yang terencana dan terarah;',
      'b. bahwa agar pelaksanaan kegiatan kokurikuler berjalan optimal pada Tahun Ajaran 2026/2027, perlu menunjuk koordinator dan fasilitator pada setiap tingkat kelas dan jurusan;',
      'c. bahwa berdasarkan pertimbangan tersebut, perlu ditetapkan Keputusan Kepala Sekolah tentang Tim Kokurikuler.',
    ],
    mengingat: [
      ...CORE_LAW_REFS,
      'Permendikdasmen Nomor 13 Tahun 2025 tentang Kurikulum Satuan Pendidikan;',
      'Permendikdasmen Nomor 11 Tahun 2025 tentang Pemenuhan Beban Kerja Guru;',
    ],
    memperhatikan: [
      'Dokumen Kurikulum Satuan Pendidikan (KSP) Tahun Ajaran 2026/2027 bagian Perencanaan Kokurikuler.',
    ],
    menetapkan: [
      'KESATU: Menetapkan Tim Koordinator dan Fasilitator Kegiatan Kokurikuler Tahun Ajaran 2026/2027 sebagaimana tercantum dalam Lampiran Keputusan ini.',
      'KEDUA: Koordinator bertugas merancang tema, jadwal, modul kegiatan, serta instrumen asesmen kokurikuler; sedangkan fasilitator mendampingi pelaksanaan dan mencatat perkembangan karakter peserta didik.',
      'KETIGA: Hasil evaluasi dan laporan kegiatan kokurikuler disampaikan secara berkala kepada Kepala Sekolah setiap akhir semester.',
      'KEEMPAT: Keputusan ini berlaku untuk Tahun Ajaran 2026/2027 sejak tanggal ditetapkan.',
    ],
    tembusan: [
      'Wakil Kepala Bidang Kurikulum;',
      'Tim Koordinator & Fasilitator Kokurikuler;',
      'Arsip.',
    ],
    lampiranTitle: 'DAFTAR KOORDINATOR & FASILITATOR KOKURIKULER 2026/2027',
    sampleLampiran: [
      { nama: '[Nama Koordinator 1]', nipNiy: '[NIP/NIY]', jabatan: 'Koordinator Kokurikuler Kelas X', keterangan: 'Jurusan TSM, DKV, KPR' },
      { nama: '[Nama Fasilitator 1]', nipNiy: '[NIP/NIY]', jabatan: 'Fasilitator Kelas XI', keterangan: 'Pendampingan & Asesmen' },
      { nama: '[Nama Fasilitator 2]', nipNiy: '[NIP/NIY]', jabatan: 'Fasilitator Kelas XII', keterangan: 'Pendampingan Proyek Profil' },
    ],
  },
  {
    key: 'wali_kelas_bk',
    bidang: 'kurikulum',
    nomorKode: '421.5/004/SK-WALI/2026',
    judul: 'SK Penugasan Wali Kelas & Guru BK',
    ringkasan: 'Penetapan pembagian kelas binaan bagi wali kelas (Kelas 1, 2, 3) dan guru Bimbingan Konseling.',
    regulasiUtama: 'Permendikdasmen No. 11 Tahun 2025',
    defaultPeriode: '2026/2027 Semester Ganjil',
    issuer: 'Kepala Sekolah',
    tentang: 'PENUGASAN WALI KELAS DAN GURU BIMBINGAN DAN KONSELING (BK) TAHUN AJARAN 2026/2027',
    menimbang: [
      'a. bahwa untuk mendukung pembinaan akademik, administrasi kelas, pemantauan kehadiran, serta perkembangan sosial-emosional peserta didik, perlu menetapkan wali kelas dan guru BK pada setiap rombongan belajar;',
      'b. bahwa guru yang namanya tercantum dalam lampiran Keputusan ini dinilai cakap dan memenuhi syarat untuk mengemban tugas tersebut;',
      'c. bahwa berdasarkan pertimbangan tersebut, perlu ditetapkan Keputusan Kepala Sekolah tentang Penugasan Wali Kelas dan Guru BK.',
    ],
    mengingat: [
      ...CORE_LAW_REFS,
      'Permendikdasmen Nomor 11 Tahun 2025 tentang Pemenuhan Beban Kerja Guru;',
      'Permendikbud Nomor 111 Tahun 2014 tentang Bimbingan dan Konseling pada Pendidikan Dasar dan Menengah;',
    ],
    memperhatikan: [
      'Struktur rombongan belajar Kelas 1 (X), Kelas 2 (XI), dan Kelas 3 (XII) pada jurusan TSM, DKV, dan KPR Tahun Ajaran 2026/2027.',
    ],
    menetapkan: [
      'KESATU: Menugaskan guru yang namanya tercantum dalam Lampiran Keputusan ini sebagai Wali Kelas dan Guru Bimbingan Konseling (BK) Tahun Ajaran 2026/2027.',
      'KEDUA: Wali Kelas bertugas mengelola administrasi kelas, memantau aktivitas dan presensi siswa, serta menjalin komunikasi dengan orang tua/wali murid.',
      'KETIGA: Guru BK bertugas menyelenggarakan layanan konseling preventif, kuratif, pengembangan karier, serta berkoordinasi dengan Wali Kelas dan Tim Budaya Sekolah Aman.',
      'KEEMPAT: Keputusan ini berlaku sejak tanggal ditetapkan selama Tahun Ajaran 2026/2027.',
    ],
    tembusan: [
      'Wakasek Kurikulum & Wakasek Kesiswaan;',
      'Wali Kelas & Guru BK yang bersangkutan;',
      'Arsip.',
    ],
    lampiranTitle: 'PEMBAGIAN KELAS BINAAN WALI KELAS & GURU BK',
    sampleLampiran: [
      { nama: '[Nama Wali Kelas 1]', nipNiy: '[NIP/NIY]', jabatan: 'Wali Kelas TSM_X_I', keterangan: 'Kelas 1 (X) TSM' },
      { nama: '[Nama Wali Kelas 2]', nipNiy: '[NIP/NIY]', jabatan: 'Wali Kelas DKV_XI_I', keterangan: 'Kelas 2 (XI) DKV' },
      { nama: '[Nama Guru BK]', nipNiy: '[NIP/NIY]', jabatan: 'Guru Bimbingan Konseling', keterangan: 'Binaan Seluruh Tingkat (150+ Siswa)' },
    ],
  },
  {
    key: 'kalender_pendidikan_jadwal',
    bidang: 'kurikulum',
    nomorKode: '421.5/005/SK-KALDIK/2026',
    judul: 'SK Kalender Pendidikan & Jadwal Pelajaran',
    ringkasan: 'Pengesahan kalender akademik internal sekolah dan jadwal pelajaran per semester.',
    regulasiUtama: 'Permendikdasmen No. 13 Tahun 2025',
    defaultPeriode: '2026/2027 Semester Ganjil',
    issuer: 'Kepala Sekolah',
    tentang: 'PENGESAHAN KALENDER PENDIDIKAN INTERNAL DAN JADWAL PELAJARAN TAHUN AJARAN 2026/2027',
    menimbang: [
      'a. bahwa untuk menjamin keteraturan hari efektif belajar, pelaksanaan asesmen, kegiatan kokurikuler, serta hari libur sekolah, perlu ditetapkan Kalender Pendidikan Internal dan Jadwal Pelajaran;',
      'b. bahwa penyusunan kalender pendidikan internal harus mengacu pada kalender pendidikan pemerintah daerah dan ketetapan Kemendikdasmen;',
      'c. bahwa berdasarkan pertimbangan tersebut, perlu ditetapkan Keputusan Kepala Sekolah.',
    ],
    mengingat: [
      ...CORE_LAW_REFS,
      'Permendikdasmen Nomor 13 Tahun 2025 tentang Kurikulum Satuan Pendidikan;',
      'Keputusan Kepala Dinas Pendidikan Provinsi tentang Kalender Pendidikan Tahun Ajaran 2026/2027;',
    ],
    memperhatikan: [
      'Hasil rapat pleno dewan guru dalam rangka penetapan jadwal pelajaran Semester Ganjil Tahun Ajaran 2026/2027.',
    ],
    menetapkan: [
      'KESATU: Mengesahkan Kalender Pendidikan Internal dan Jadwal Pelajaran Semester Ganjil Tahun Ajaran 2026/2027 sebagaimana tercantum dalam Lampiran Keputusan ini.',
      'KEDUA: Seluruh pendidik, tenaga kependidikan, dan peserta didik wajib mempedomani dan melaksanakan jadwal kegiatan akademik yang telah ditetapkan.',
      'KETIGA: Perubahan jadwal pelajaran karena kebutuhan mendesak hanya dapat dilakukan melalui koordinasi tertulis dengan Wakil Kepala Bidang Kurikulum dan persetujuan Kepala Sekolah.',
      'KEEMPAT: Keputusan ini berlaku sejak tanggal ditetapkan.',
    ],
    tembusan: [
      'Pengurus Yayasan / Komite Sekolah;',
      'Seluruh Pendidik dan Tenaga Kependidikan;',
      'Arsip.',
    ],
    lampiranTitle: 'RINGKASAN AGENDA KALENDER PENDIDIKAN 2026/2027',
    sampleLampiran: [
      { nama: 'MPLS Ramah 2026', nipNiy: 'Juli 2026', jabatan: 'Awal Semester Ganjil', keterangan: 'Orientasi Peserta Didik Baru' },
      { nama: 'Asesmen Sumatif Tengah Semester (STS)', nipNiy: 'September 2026', jabatan: 'Evaluasi Tengah Semester', keterangan: 'Kelas X, XI, XII' },
      { nama: 'Asesmen Sumatif Akhir Semester (SAS)', nipNiy: 'Desember 2026', jabatan: 'Evaluasi Akhir Semester', keterangan: 'Dilanjutkan Pembagian Rapor' },
    ],
  },
  {
    key: 'panitia_asesmen_ujian',
    bidang: 'kurikulum',
    nomorKode: '421.5/006/SK-ASES/2026',
    judul: 'SK Panitia Asesmen / Ujian (STS/SAS, TKA, US)',
    ringkasan: 'Penetapan panitia Sumatif (STS/SAS), Tes Kemampuan Akademik (TKA), dan Ujian Sekolah/Madrasah.',
    regulasiUtama: 'Permendikdasmen No. 13 Tahun 2025',
    defaultPeriode: '2025/2026 Semester Genap',
    issuer: 'Kepala Sekolah',
    tentang: 'PEMBENTUKAN PANITIA ASESMEN SUMATIF (STS/SAS), TES KEMAMPUAN AKADEMIK (TKA), DAN UJIAN SEKOLAH TAHUN 2026',
    menimbang: [
      'a. bahwa untuk mengukur pencapaian hasil belajar peserta didik secara objektif, transparan, dan akuntabel, perlu dilaksanakan asesmen sumatif (STS/SAS), Tes Kemampuan Akademik (TKA), dan Ujian Sekolah;',
      'b. bahwa agar pelaksanaan kegiatan evaluasi berjalan tertib dan lancar, perlu dibentuk susunan Panitia Asesmen / Ujian Tahun 2026;',
      'c. bahwa berdasarkan pertimbangan tersebut, perlu ditetapkan Keputusan Kepala Sekolah.',
    ],
    mengingat: [
      ...CORE_LAW_REFS,
      'Permendikbudristek Nomor 21 Tahun 2022 tentang Standar Penilaian Pendidikan pada Pendidikan Anak Usia Dini, Jenjang Pendidikan Dasar, dan Jenjang Pendidikan Menengah;',
      'Permendikdasmen Nomor 13 Tahun 2025 tentang Kurikulum Satuan Pendidikan;',
      'Petunjuk Teknis Pelaksanaan Tes Kemampuan Akademik (TKA) dan Ujian Sekolah Tahun 2026.',
    ],
    memperhatikan: [
      'Kalender Pendidikan Tahun Ajaran 2025/2026 Semester Genap dan rencana kerja bidang kurikulum.',
    ],
    menetapkan: [
      'KESATU: Membentuk Panitia Penyelenggara Asesmen Sumatif (STS/SAS), Tes Kemampuan Akademik (TKA), dan Ujian Sekolah Tahun 2026 sebagaimana tercantum dalam Lampiran Keputusan ini.',
      'KEDUA: Panitia bertugas menyusun perencanaan, jadwal, kisi-kisi/naskah soal, tata tertib pengawasan, pengolahan nilai, hingga laporan pertanggungjawaban pelaksanaan ujian.',
      'KETIGA: Segala biaya pelaksanaan dibebankan pada RKAS/Dana BOSP Tahun Anggaran 2026 sesuai ketentuan yang berlaku.',
      'KEEMPAT: Keputusan ini berlaku sejak tanggal ditetapkan hingga berakhirnya seluruh rangkaian kegiatan asesmen.',
    ],
    tembusan: [
      'Dinas Pendidikan Provinsi / Pengawas Pembina;',
      'Panitia Asesmen / Ujian yang bersangkutan;',
      'Arsip.',
    ],
    lampiranTitle: 'SUSUNAN PANITIA ASESMEN / UJIAN TAHUN 2026',
    sampleLampiran: [
      { nama: '[Nama Kepala Sekolah]', nipNiy: '[NIP/NIY]', jabatan: 'Penanggung Jawab', keterangan: 'Pengarah Kebijakan' },
      { nama: '[Nama Ketua Panitia]', nipNiy: '[NIP/NIY]', jabatan: 'Ketua Panitia', keterangan: 'Koordinator Pelaksanaan' },
      { nama: '[Nama Sekretaris]', nipNiy: '[NIP/NIY]', jabatan: 'Sekretaris', keterangan: 'Administrasi & Naskah' },
      { nama: '[Nama Bendahara]', nipNiy: '[NIP/NIY]', jabatan: 'Bendahara', keterangan: 'Anggaran & SPJ' },
    ],
  },

  // =========================================================================
  // 2. BIDANG KESISWAAN & LINGKUNGAN SEKOLAH (5 SK)
  // =========================================================================
  {
    key: 'panitia_spmb_2026',
    bidang: 'kesiswaan',
    nomorKode: '422/007/SK-SPMB/2026',
    judul: 'SK Panitia SPMB & Penetapan Siswa Baru',
    ringkasan: 'Panitia Sistem Penerimaan Murid Baru (SPMB) 2026/2027 beserta penetapan hasil seleksi siswa baru.',
    regulasiUtama: 'Regulasi SPMB Kemendikdasmen 2026/2027',
    defaultPeriode: '2026/2027 Semester Ganjil',
    issuer: 'Kepala Sekolah',
    tentang: 'PEMBENTUKAN PANITIA SISTEM PENERIMAAN MURID BARU (SPMB) DAN PENETAPAN PESERTA DIDIK BARU TAHUN AJARAN 2026/2027',
    menimbang: [
      'a. bahwa untuk menjamin pelaksanaan penerimaan peserta didik baru yang objektif, transparan, akuntabel, dan berkeadilan, perlu dibentuk Panitia Sistem Penerimaan Murid Baru (SPMB) Tahun Ajaran 2026/2027;',
      'b. bahwa peserta didik baru yang telah lulus seleksi perlu ditetapkan secara resmi melalui Surat Keputusan Kepala Sekolah sebagai dasar pencatatan pada Buku Induk Siswa;',
      'c. bahwa berdasarkan pertimbangan tersebut, perlu ditetapkan Keputusan Kepala Sekolah.',
    ],
    mengingat: [
      ...CORE_LAW_REFS,
      'Peraturan Menteri Pendidikan Dasar dan Menengah tentang Sistem Penerimaan Murid Baru (SPMB) yang berlaku;',
      'Petunjuk Teknis Pelaksanaan SPMB Dinas Pendidikan Provinsi Tahun Ajaran 2026/2027;',
    ],
    memperhatikan: [
      'Daya tampung rombongan belajar jurusan TSM, DKV, dan KPR Tahun Ajaran 2026/2027.',
    ],
    menetapkan: [
      'KESATU: Membentuk Panitia Sistem Penerimaan Murid Baru (SPMB) Tahun Ajaran 2026/2027 sebagaimana tercantum dalam Lampiran Keputusan ini.',
      'KEDUA: Panitia bertugas menyosialisasikan jadwal dan jalur pendaftaran, memverifikasi berkas dan NISN calon murid, melaksanakan seleksi sesuai daya tampung, serta menyusun daftar penetapan siswa baru yang diterima.',
      'KETIGA: Nama-nama peserta didik baru yang dinyatakan diterima wajib segera dicatat ke dalam Buku Induk Siswa dan Dapodik/EMIS sekolah.',
      'KEEMPAT: Keputusan ini berlaku sejak tanggal ditetapkan hingga selesai seluruh tahapan SPMB dan daftar ulang.',
    ],
    tembusan: [
      'Dinas Pendidikan Provinsi / Cabang Dinas Pendidikan;',
      'Ketua Yayasan / Komite Sekolah;',
      'Operator Dapodik / EMIS;',
      'Arsip.',
    ],
    lampiranTitle: 'SUSUNAN PANITIA SPMB TAHUN AJARAN 2026/2027',
    sampleLampiran: [
      { nama: '[Nama Kepala Sekolah]', nipNiy: '[NIP/NIY]', jabatan: 'Penanggung Jawab', keterangan: 'Penetapan Hasil Seleksi' },
      { nama: '[Nama Ketua SPMB]', nipNiy: '[NIP/NIY]', jabatan: 'Ketua Panitia', keterangan: 'Koordinasi Jalur & Seleksi' },
      { nama: '[Nama Operator]', nipNiy: '[NIP/NIY]', jabatan: 'Admin & Verifikasi Data', keterangan: 'Cek NISN & Input Buku Induk' },
    ],
  },
  {
    key: 'panitia_mpls_ramah_2026',
    bidang: 'kesiswaan',
    nomorKode: '422/008/SK-MPLS/2026',
    judul: 'SK Panitia MPLS Ramah 2026',
    ringkasan: 'Penetapan panitia Masa Pengenalan Lingkungan Sekolah (MPLS) ramah, aman, dan edukatif.',
    regulasiUtama: 'Permendikdasmen No. 12 Tahun 2026',
    defaultPeriode: '2026/2027 Semester Ganjil',
    issuer: 'Kepala Sekolah',
    tentang: 'PEMBENTUKAN PANITIA MASA PENGENALAN LINGKUNGAN SEKOLAH (MPLS) RAMAH TAHUN AJARAN 2026/2027',
    menimbang: [
      'a. bahwa dalam rangka menyambut peserta didik baru agar mampu beradaptasi dengan lingkungan sekolah, budaya belajar, dan karakter positif secara aman dan menyenangkan, perlu dilaksanakan MPLS Ramah 2026;',
      'b. bahwa pelaksanaan MPLS Ramah harus terbebas dari praktik perploncoan, kekerasan, maupun atribut yang memberatkan sesuai amanat Permendikdasmen Nomor 12 Tahun 2026;',
      'c. bahwa berdasarkan pertimbangan tersebut, perlu ditetapkan Keputusan Kepala Sekolah tentang Panitia MPLS Ramah 2026.',
    ],
    mengingat: [
      ...CORE_LAW_REFS,
      'Permendikdasmen Nomor 12 Tahun 2026 tentang Masa Pengenalan Lingkungan Sekolah (MPLS) Ramah;',
      'Permendikdasmen Nomor 6 Tahun 2026 tentang Budaya Sekolah Aman dan Nyaman;',
    ],
    memperhatikan: [
      'Kalender Pendidikan Tahun Ajaran 2026/2027 dan hasil rapat koordinasi bidang kesiswaan bersama pengurus OSIS/MPK.',
    ],
    menetapkan: [
      'KESATU: Membentuk Panitia Masa Pengenalan Lingkungan Sekolah (MPLS) Ramah Tahun Ajaran 2026/2027 sebagaimana tercantum dalam Lampiran Keputusan ini.',
      'KEDUA: Panitia wajib merancang materi pengenalan sekolah, tata tertib, profil jurusan (TSM, DKV, KPR), serta kegiatan karakter dengan prinsip ramah anak, edukatif, inklusif, dan bebas perundungan.',
      'KETIGA: Panitia bertanggung jawab penuh atas keselamatan, ketertiban, serta melaporkan pelaksanaan MPLS Ramah kepada Kepala Sekolah.',
      'KEEMPAT: Keputusan ini berlaku sejak tanggal ditetapkan sampai selesainya kegiatan MPLS Ramah 2026.',
    ],
    tembusan: [
      'Dinas Pendidikan Provinsi / Pengawas Pembina;',
      'Tim Budaya Sekolah Aman;',
      'Panitia MPLS Ramah 2026;',
      'Arsip.',
    ],
    lampiranTitle: 'SUSUNAN PANITIA MPLS RAMAH 2026',
    sampleLampiran: [
      { nama: '[Nama Wakasek Kesiswaan]', nipNiy: '[NIP/NIY]', jabatan: 'Ketua Panitia', keterangan: 'Koordinator Program MPLS Ramah' },
      { nama: '[Nama Guru BK]', nipNiy: '[NIP/NIY]', jabatan: 'Koordinator Materi & Ramah Anak', keterangan: 'Pencegahan Perundungan' },
      { nama: '[Nama Ketua OSIS]', nipNiy: 'NISN ...', jabatan: 'Pendamping Peserta', keterangan: 'Pendampingan Teknis Lapangan' },
    ],
  },
  {
    key: 'tim_budaya_sekolah_aman',
    bidang: 'kesiswaan',
    nomorKode: '422/009/SK-BSA/2026',
    judul: 'SK Tim Pencegahan Internal / Budaya Sekolah Aman',
    ringkasan: 'Struktur internal pengganti TPPK lama untuk pencegahan dan penanganan kekerasan/pelanggaran sekolah.',
    regulasiUtama: 'Permendikdasmen No. 6 Tahun 2026 (Pengganti TPPK)',
    defaultPeriode: 'Tahun 2026',
    issuer: 'Kepala Sekolah',
    tentang: 'PEMBENTUKAN TIM PENCEGAHAN INTERNAL DAN BUDAYA SEKOLAH AMAN (PENGGANTI TPPK) TAHUN 2026',
    menimbang: [
      'a. bahwa setiap peserta didik, pendidik, dan tenaga kependidikan berhak berada dalam lingkungan satuan pendidikan yang aman, nyaman, inklusif, serta bebas dari segala bentuk kekerasan dan pelanggaran;',
      'b. bahwa sehubungan dengan diterbitkannya Permendikdasmen Nomor 6 Tahun 2026 yang memperbarui tata kelola pencegahan dan menggantikan struktur Tim Pencegahan dan Penanganan Kekerasan (TPPK) sebelumnya, sekolah perlu menetapkan Tim Pencegahan Internal / Budaya Sekolah Aman;',
      'c. bahwa berdasarkan pertimbangan tersebut, perlu ditetapkan Keputusan Kepala Sekolah.',
    ],
    mengingat: [
      ...CORE_LAW_REFS,
      'Undang-Undang Nomor 35 Tahun 2014 tentang Perubahan atas UU Nomor 23 Tahun 2002 tentang Perlindungan Anak;',
      'Permendikdasmen Nomor 6 Tahun 2026 tentang Budaya Sekolah Aman dan Nyaman (menggantikan regulasi TPPK lama);',
      'Permendikdasmen Nomor 12 Tahun 2026 tentang MPLS Ramah;',
    ],
    memperhatikan: [
      'Hasil rapat warga sekolah bersama komite sekolah dan perwakilan orang tua/wali dalam mewujudkan budaya sekolah aman.',
    ],
    menetapkan: [
      'KESATU: Mencabut Keputusan lama tentang struktur TPPK sebelumnya dan membentuk Tim Pencegahan Internal / Budaya Sekolah Aman Tahun 2026 sebagaimana tercantum dalam Lampiran Keputusan ini.',
      'KEDUA: Tim bertugas menyusun SOP pencegahan, melaksanakan edukasi budaya aman, membuka kanal pelaporan yang rahasia dan aman, melakukan pemeriksaan/mediasi awal secara berkeadilan, serta berkoordinasi dengan instansi terkait apabila diperlukan.',
      'KETIGA: Seluruh laporan dan tindakan penanganan wajib didokumentasikan dengan menjaga kerahasiaan identitas korban/saksi dan dilaporkan kepada Kepala Sekolah.',
      'KEEMPAT: Keputusan ini berlaku sejak tanggal ditetapkan dan dievaluasi setiap 1 (satu) tahun ajaran.',
    ],
    tembusan: [
      'Dinas Pendidikan Provinsi / Satgas Perlindungan Anak;',
      'Ketua Komite Sekolah & Yayasan;',
      'Anggota Tim Budaya Sekolah Aman;',
      'Arsip.',
    ],
    lampiranTitle: 'SUSUNAN TIM PENCEGAHAN INTERNAL / BUDAYA SEKOLAH AMAN 2026',
    sampleLampiran: [
      { nama: '[Nama Guru Senior]', nipNiy: '[NIP/NIY]', jabatan: 'Ketua Tim', keterangan: 'Koordinator Budaya Sekolah Aman' },
      { nama: '[Nama Guru BK]', nipNiy: '[NIP/NIY]', jabatan: 'Sekretaris / Layanan Konseling', keterangan: 'Penerimaan Aduan & Pendampingan' },
      { nama: '[Nama Perwakilan Komite/Wali]', nipNiy: '-', jabatan: 'Anggota Eksternal', keterangan: 'Perwakilan Orang Tua / Masyarakat' },
    ],
  },
  {
    key: 'osis_mpk_ekskul',
    bidang: 'kesiswaan',
    nomorKode: '422/010/SK-OSIS/2026',
    judul: 'SK Pengurus OSIS / MPK & Pembina Ekstrakurikuler',
    ringkasan: 'Penetapan struktur organisasi siswa (OSIS/MPK) dan pembina setiap cabang ekstrakurikuler.',
    regulasiUtama: 'Permendikdasmen No. 13 Tahun 2025',
    defaultPeriode: '2026/2027 Semester Ganjil',
    issuer: 'Kepala Sekolah',
    tentang: 'PENETAPAN PENGURUS OSIS/MPK DAN PEMBINA KEGIATAN EKSTRAKURIKULER TAHUN AJARAN 2026/2027',
    menimbang: [
      'a. bahwa untuk mengembangkan potensi kepemimpinan, minat, bakat, dan karakter peserta didik di luar jam pelajaran intrakurikuler, diperlukan organisasi kesiswaan yang aktif dan ekstrakurikuler yang terbina;',
      'b. bahwa hasil pemilihan pengurus OSIS/MPK serta penunjukan pembina ekstrakurikuler perlu disahkan melalui Keputusan Kepala Sekolah;',
      'c. bahwa berdasarkan pertimbangan tersebut, perlu ditetapkan Keputusan Kepala Sekolah.',
    ],
    mengingat: [
      ...CORE_LAW_REFS,
      'Permendikbud Nomor 39 Tahun 2008 tentang Pembinaan Kesiswaan;',
      'Permendikdasmen Nomor 13 Tahun 2025 tentang Kurikulum Satuan Pendidikan (Ekstrakurikuler);',
    ],
    memperhatikan: [
      'Berita acara hasil pemilihan Ketua dan Pengurus OSIS/MPK periode 2026/2027 serta usulan cabang ekstrakurikuler sekolah.',
    ],
    menetapkan: [
      'KESATU: Mengesahkan susunan Pengurus OSIS/MPK dan menetapkan Pembina masing-masing cabang Ekstrakurikuler Tahun Ajaran 2026/2027 sebagaimana tercantum dalam Lampiran Keputusan ini.',
      'KEDUA: Pengurus OSIS/MPK bertugas menyusun dan melaksanakan program kerja tahunan dengan bimbingan Wakasek Kesiswaan dan Pembina OSIS.',
      'KETIGA: Pembina Ekstrakurikuler bertugas menyusun jadwal latihan, daftar hadir, program pembinaan, serta menilai capaian peserta didik pada akhir semester.',
      'KEEMPAT: Keputusan ini berlaku selama 1 (satu) tahun masa bakti sejak tanggal ditetapkan.',
    ],
    tembusan: [
      'Wakasek Kesiswaan & Wakasek Kurikulum;',
      'Pembina Ekstrakurikuler & Pengurus OSIS/MPK;',
      'Arsip.',
    ],
    lampiranTitle: 'STRUKTUR PENGURUS OSIS/MPK & PEMBINA EKSTRAKURIKULER',
    sampleLampiran: [
      { nama: '[Nama Siswa Ketua OSIS]', nipNiy: 'NISN ...', jabatan: 'Ketua OSIS', keterangan: 'Kelas XI' },
      { nama: '[Nama Pembina Pramuka]', nipNiy: '[NIP/NIY]', jabatan: 'Pembina Ekskul Pramuka', keterangan: 'Latihan Mingguan' },
      { nama: '[Nama Pembina Olahraga/Seni]', nipNiy: '[NIP/NIY]', jabatan: 'Pembina Futsal / Hadrah / Desain', keterangan: 'Pembinaan Minat Bakat' },
    ],
  },
  {
    key: 'tata_tertib_sekolah',
    bidang: 'kesiswaan',
    nomorKode: '422/011/SK-TATIB/2026',
    judul: 'SK Tata Tertib Sekolah',
    ringkasan: 'Pengesahan aturan disiplin, hak, kewajiban, serta sanksi edukatif bagi peserta didik.',
    regulasiUtama: 'Permendikdasmen No. 6 Tahun 2026',
    defaultPeriode: '2026/2027 Semester Ganjil',
    issuer: 'Kepala Sekolah',
    tentang: 'PENGESAHAN TATA TERTIB, HAK, KEWAJIBAN, DAN SANKSI EDUKATIF PESERTA DIDIK TAHUN AJARAN 2026/2027',
    menimbang: [
      'a. bahwa untuk menciptakan iklim belajar yang tertib, disiplin, aman, berakhlak mulia, dan berorientasi pada pembentukan karakter, diperlukan pedoman Tata Tertib Sekolah;',
      'b. bahwa penerapan disiplin sekolah harus menjunjung tinggi prinsip edukatif, proporsional, serta bebas kekerasan sesuai Permendikdasmen Nomor 6 Tahun 2026;',
      'c. bahwa berdasarkan pertimbangan tersebut, perlu ditetapkan Keputusan Kepala Sekolah tentang Tata Tertib Sekolah.',
    ],
    mengingat: [
      ...CORE_LAW_REFS,
      'Permendikdasmen Nomor 6 Tahun 2026 tentang Budaya Sekolah Aman dan Nyaman;',
      'Undang-Undang Nomor 35 Tahun 2014 tentang Perlindungan Anak;',
    ],
    memperhatikan: [
      'Masukan dewan guru, guru BK, komite sekolah, dan perwakilan orang tua/wali peserta didik.',
    ],
    menetapkan: [
      'KESATU: Mengesahkan Pedoman Tata Tertib, Hak, Kewajiban, dan Sanksi Edukatif Peserta Didik Tahun Ajaran 2026/2027 sebagaimana tercantum dalam Lampiran Keputusan ini.',
      'KEDUA: Seluruh peserta didik wajib mematuhi ketentuan kehadiran, seragam, etika pergaulan, keselamatan praktik bengkel/lab, serta larangan pelanggaran berat di lingkungan sekolah.',
      'KETIGA: Setiap penanganan pelanggaran wajib mengutamakan pembinaan edukatif, pemanggilan orang tua secara persuasif, dan pencatatan pada sistem pelacakan aktivitas sekolah.',
      'KEEMPAT: Keputusan ini berlaku sejak tanggal ditetapkan dan wajib disosialisasikan kepada seluruh peserta didik dan wali murid.',
    ],
    tembusan: [
      'Ketua Komite Sekolah & Yayasan;',
      'Wali Kelas, Guru BK, dan Tim Budaya Sekolah Aman;',
      'Orang Tua / Wali Murid;',
      'Arsip.',
    ],
    lampiranTitle: 'POKOK-POKOK TATA TERTIB & SANKSI EDUKATIF PESERTA DIDIK',
    sampleLampiran: [
      { nama: 'Kehadiran & Waktu Masuk', nipNiy: 'Poin 1', jabatan: 'Kewajiban Peserta Didik', keterangan: 'Hadir tepat waktu; izin/sakit wajib konfirmasi wali' },
      { nama: 'Seragam & Keselamatan Praktik', nipNiy: 'Poin 2', jabatan: 'Disiplin Sekolah & Bengkel', keterangan: 'Seragam sesuai jadwal & APD praktik TSM/DKV/KPR' },
      { nama: 'Pembinaan Bertahap', nipNiy: 'Poin 3', jabatan: 'Sanksi Edukatif', keterangan: 'Teguran lisan, pembinaan BK, pemanggilan wali' },
    ],
  },

  // =========================================================================
  // 3. BIDANG MANAJEMEN, SARPRAS & KEUANGAN (5 SK)
  // =========================================================================
  {
    key: 'tim_bosp_rkas',
    bidang: 'manajemen',
    nomorKode: '900/012/SK-BOSP/2026',
    judul: 'SK Tim Pengelola Dana BOSP & Penyusun RKAS',
    ringkasan: 'Penetapan penanggung jawab, bendahara BOSP, dan tim penyusun RKAS tahun anggaran 2026.',
    regulasiUtama: 'Permendikbudristek Juknis BOSP Terbaru',
    defaultPeriode: 'Tahun 2026',
    issuer: 'Kepala Sekolah',
    tentang: 'PENETAPAN TIM PENGELOLA DANA BANTUAN OPERASIONAL SATUAN PENDIDIKAN (BOSP) DAN PENYUSUN RKAS TAHUN ANGGARAN 2026',
    menimbang: [
      'a. bahwa untuk menjamin pengelolaan Dana BOSP yang efektif, efisien, transparan, dan akuntabel pada Tahun Anggaran 2026, perlu ditetapkan Tim Pengelola Dana BOSP dan Penyusun RKAS;',
      'b. bahwa personel yang ditetapkan dalam lampiran Keputusan ini dipandang cakap dan memenuhi persyaratan administrasi pengelolaan keuangan sekolah;',
      'c. bahwa berdasarkan pertimbangan tersebut, perlu ditetapkan Keputusan Kepala Sekolah.',
    ],
    mengingat: [
      ...CORE_LAW_REFS,
      'Peraturan Menteri Pendidikan Dasar dan Menengah / Permendikbudristek tentang Petunjuk Teknis Pengelolaan Dana BOSP yang berlaku;',
      'Peraturan perundang-undangan tentang Pengelolaan Keuangan dan Pengadaan Barang/Jasa di Satuan Pendidikan;',
    ],
    memperhatikan: [
      'Hasil Perencanaan Berbasis Data (PBD) dan Rapor Pendidikan sebagai dasar penyusunan RKAS Tahun 2026.',
    ],
    menetapkan: [
      'KESATU: Menetapkan Tim Pengelola Dana BOSP dan Tim Penyusun RKAS Tahun Anggaran 2026 sebagaimana tercantum dalam Lampiran Keputusan ini.',
      'KEDUA: Tim bertugas menyusun RKAS pada aplikasi ARKAS, melaksanakan penatausahaan, pembayaran, perpajakan, pencatatan barang milik sekolah, serta pelaporan realisasi penggunaan dana BOSP tepat waktu.',
      'KETIGA: Laporan penggunaan dana BOSP wajib diumumkan secara transparan pada papan informasi sekolah dan dilaporkan melalui sistem pelaporan resmi Kemendikdasmen.',
      'KEEMPAT: Keputusan ini berlaku untuk Tahun Anggaran 2026 sejak tanggal ditetapkan.',
    ],
    tembusan: [
      'Dinas Pendidikan Provinsi (Tim Manajemen BOSP);',
      'Ketua Yayasan / Komite Sekolah;',
      'Bendahara & Anggota Tim BOSP;',
      'Arsip.',
    ],
    lampiranTitle: 'SUSUNAN TIM PENGELOLA DANA BOSP & RKAS 2026',
    sampleLampiran: [
      { nama: '[Nama Kepala Sekolah]', nipNiy: '[NIP/NIY]', jabatan: 'Penanggung Jawab', keterangan: 'Otorisasi Belanja & Laporan' },
      { nama: '[Nama Bendahara BOSP]', nipNiy: '[NIP/NIY]', jabatan: 'Bendahara BOSP', keterangan: 'Pembukuan, Pajak & ARKAS' },
      { nama: '[Nama Perwakilan Komite/Guru]', nipNiy: '-', jabatan: 'Anggota', keterangan: 'Pengawasan & Penyusunan RKAS' },
    ],
  },
  {
    key: 'operator_dapodik_emis',
    bidang: 'manajemen',
    nomorKode: '800/013/SK-OP/2026',
    judul: 'SK Operator Sekolah (Dapodik / EMIS)',
    ringkasan: 'Penetapan tenaga administrasi pengelola Data Pokok Pendidikan dan aplikasi dinas terkait.',
    regulasiUtama: 'Permendikbudristek Satu Data Pendidikan',
    defaultPeriode: 'Tahun 2026',
    issuer: 'Kepala Sekolah',
    tentang: 'PENETAPAN OPERATOR SEKOLAH PENGELOLA DAPODIK/EMIS DAN APLIKASI PENDATAAN PENDIDIKAN TAHUN 2026',
    menimbang: [
      'a. bahwa akurasi dan kemutakhiran Data Pokok Pendidikan (Dapodik/EMIS) sangat menentukan validitas penerimaan bantuan BOSP, tunjangan guru, NISN siswa, serta kebijakan pendidikan;',
      'b. bahwa perlu menetapkan tenaga kependidikan/operator sekolah yang bertanggung jawab mengelola sistem pendataan resmi dan menjaga kerahasiaan akun satuan pendidikan;',
      'c. bahwa berdasarkan pertimbangan tersebut, perlu ditetapkan Keputusan Kepala Sekolah.',
    ],
    mengingat: [
      ...CORE_LAW_REFS,
      'Peraturan Presiden Nomor 39 Tahun 2019 tentang Satu Data Indonesia;',
      'Permendikbudristek Nomor 31 Tahun 2022 tentang Satu Data Pendidikan, Kebudayaan, Riset, dan Teknologi;',
    ],
    memperhatikan: [
      'Kebutuhan pemutakhiran data rombel, GTK, peserta didik (Buku Induk), serta sarpras Semester Genap 2025/2026 dan Semester Ganjil 2026/2027.',
    ],
    menetapkan: [
      'KESATU: Menetapkan Operator Sekolah (Dapodik/EMIS) dan Pengelola Aplikasi Dinas Tahun 2026 sebagaimana tercantum dalam Lampiran Keputusan ini.',
      'KEDUA: Operator bertugas melakukan pemutakhiran, verifikasi, validasi, serta sinkronisasi data peserta didik, GTK, kurikulum/JTM, dan sarana prasarana sesuai jadwal cut-off nasional.',
      'KETIGA: Operator wajib menjaga keamanan kata sandi akun, mencegah penyalahgunaan data pribadi, dan melaporkan setiap hasil sinkronisasi kepada Kepala Sekolah.',
      'KEEMPAT: Keputusan ini berlaku sejak tanggal ditetapkan selama Tahun 2026.',
    ],
    tembusan: [
      'Dinas Pendidikan Provinsi / Admin Dapodik;',
      'Yang bersangkutan;',
      'Arsip.',
    ],
    lampiranTitle: 'PENETAPAN OPERATOR SEKOLAH & PENGELOLA APLIKASI',
    sampleLampiran: [
      { nama: '[Nama Operator Utama]', nipNiy: '[NIP/NIY]', jabatan: 'Operator Dapodik / EMIS', keterangan: 'Pendataan Siswa, GTK, Rombel & Sarpras' },
      { nama: '[Nama Admin Pendamping]', nipNiy: '[NIP/NIY]', jabatan: 'Admin Verval PD / NISN', keterangan: 'Mutasi, Kelulusan & Buku Induk' },
    ],
  },
  {
    key: 'tim_manajemen_mutu_pbd',
    bidang: 'manajemen',
    nomorKode: '421.5/014/SK-PBD/2026',
    judul: 'SK Tim Manajemen Mutu / PBD (Rapor Pendidikan)',
    ringkasan: 'Tim penyusun Evaluasi Diri Sekolah (EDS), analisis Rapor Pendidikan, dan Perencanaan Berbasis Data.',
    regulasiUtama: 'PP No. 4 Tahun 2022 (SNP & Rapor Pendidikan)',
    defaultPeriode: 'Tahun 2026',
    issuer: 'Kepala Sekolah',
    tentang: 'PEMBENTUKAN TIM MANAJEMEN MUTU DAN PERENCANAAN BERBASIS DATA (PBD) TAHUN 2026',
    menimbang: [
      'a. bahwa peningkatan mutu pendidikan di satuan pendidikan harus dilakukan secara berkelanjutan melalui Evaluasi Diri Sekolah (EDS) dan analisis Rapor Pendidikan;',
      'b. bahwa hasil analisis Rapor Pendidikan perlu ditindaklanjuti menjadi rekomendasi program prioritas RKAS dan KSP melalui Perencanaan Berbasis Data (PBD);',
      'c. bahwa berdasarkan pertimbangan tersebut, perlu ditetapkan Keputusan Kepala Sekolah.',
    ],
    mengingat: [
      ...CORE_LAW_REFS,
      'Permendikbudristek Nomor 9 Tahun 2022 tentang Evaluasi Sistem Pendidikan oleh Pemerintah Pusat dan Pemerintah Daerah;',
      'Permendikdasmen Nomor 13 Tahun 2025 tentang Kurikulum Satuan Pendidikan;',
    ],
    memperhatikan: [
      'Rilis data Rapor Pendidikan satuan pendidikan dan target peningkatan mutu tahun 2026.',
    ],
    menetapkan: [
      'KESATU: Membentuk Tim Manajemen Mutu dan Perencanaan Berbasis Data (PBD) Tahun 2026 sebagaimana tercantum dalam Lampiran Keputusan ini.',
      'KEDUA: Tim bertugas mengunduh dan menganalisis capaian indikator Rapor Pendidikan, melakukan identifikasi-refleksi-benahi (IRB), serta menyusun rekomendasi perbaikan mutu bagi Tim TPK dan Tim BOSP/RKAS.',
      'KETIGA: Tim melaporkan kemajuan capaian mutu sekolah kepada Kepala Sekolah pada setiap akhir semester.',
      'KEEMPAT: Keputusan ini berlaku sejak tanggal ditetapkan.',
    ],
    tembusan: [
      'Pengawas Sekolah Pembina;',
      'Tim TPK & Tim BOSP/RKAS;',
      'Arsip.',
    ],
    lampiranTitle: 'SUSUNAN TIM MANAJEMEN MUTU / PBD 2026',
    sampleLampiran: [
      { nama: '[Nama Koordinator Mutu]', nipNiy: '[NIP/NIY]', jabatan: 'Ketua Tim PBD', keterangan: 'Analisis Rapor Pendidikan & IRB' },
      { nama: '[Nama Wakasek Kurikulum]', nipNiy: '[NIP/NIY]', jabatan: 'Anggota', keterangan: 'Indikator Literasi, Numerasi & Karakter' },
      { nama: '[Nama Bendahara BOSP]', nipNiy: '[NIP/NIY]', jabatan: 'Anggota', keterangan: 'Sinkronisasi Program Benahi ke ARKAS' },
    ],
  },
  {
    key: 'pengelola_sarpras_inventaris',
    bidang: 'manajemen',
    nomorKode: '028/015/SK-SARPRAS/2026',
    judul: 'SK Pengelola Sarpras, Lab, Perpus & Inventaris',
    ringkasan: 'Penetapan Kepala Perpustakaan, Kepala Laboratorium/Bengkel, dan pengurus barang/aset sekolah.',
    regulasiUtama: 'Permendikdasmen No. 11 Tahun 2025',
    defaultPeriode: '2026/2027 Semester Ganjil',
    issuer: 'Kepala Sekolah',
    tentang: 'PENETAPAN KEPALA PERPUSTAKAAN, KEPALA LABORATORIUM/BENGKEL, DAN PENGURUS BARANG/ASET SEKOLAH TAHUN 2026',
    menimbang: [
      'a. bahwa sarana dan prasarana pendidikan termasuk perpustakaan, laboratorium, dan bengkel praktik merupakan aset penting yang harus dikelola, dipelihara, dan diinventarisasi secara tertib;',
      'b. bahwa untuk optimalisasi pemanfaatan aset sekolah serta pemenuhan standar sarana prasarana, perlu ditetapkan Kepala Perpustakaan, Kepala Laboratorium, dan Pengurus Barang/Inventaris;',
      'c. bahwa berdasarkan pertimbangan tersebut, perlu ditetapkan Keputusan Kepala Sekolah.',
    ],
    mengingat: [
      ...CORE_LAW_REFS,
      'Permendikdasmen Nomor 11 Tahun 2025 tentang Pemenuhan Beban Kerja Guru (Tugas Tambahan);',
      'Permendikbudristek Nomor 22 Tahun 2023 tentang Standar Sarana dan Prasarana Pendidikan;',
    ],
    memperhatikan: [
      'Daftar aset tetap, ruang praktik jurusan TSM, DKV, KPR, serta perpustakaan sekolah tahun 2026.',
    ],
    menetapkan: [
      'KESATU: Menetapkan Pengelola Sarana Prasarana, Kepala Perpustakaan, Kepala Laboratorium/Bengkel, dan Pengurus Barang/Aset Tahun 2026 sebagaimana tercantum dalam Lampiran Keputusan ini.',
      'KEDUA: Para pengelola bertugas menyusun program pemeliharaan, mencatat kode inventaris barang masuk/keluar, mengatur jadwal pemakaian ruang praktik, dan mengajukan usulan perbaikan/pengadaan.',
      'KETIGA: Laporan kondisi aset dan buku inventaris wajib diperbarui minimal 1 (satu) kali setiap semester dan diserahkan kepada Kepala Sekolah.',
      'KEEMPAT: Keputusan ini berlaku sejak tanggal ditetapkan.',
    ],
    tembusan: [
      'Ketua Yayasan / Pengelola Aset;',
      'Bendahara BOSP;',
      'Yang bersangkutan;',
      'Arsip.',
    ],
    lampiranTitle: 'DAFTAR PENGELOLA SARPRAS, LAB, PERPUSTAKAAN & INVENTARIS',
    sampleLampiran: [
      { nama: '[Nama Guru 1]', nipNiy: '[NIP/NIY]', jabatan: 'Kepala Perpustakaan', keterangan: 'Layanan Literasi & Koleksi Buku' },
      { nama: '[Nama Guru 2]', nipNiy: '[NIP/NIY]', jabatan: 'Kepala Bengkel / Lab TSM-DKV-KPR', keterangan: 'Keselamatan & Alat Praktik' },
      { nama: '[Nama Staf TU]', nipNiy: '[NIP/NIY]', jabatan: 'Pengurus Barang / Inventaris', keterangan: 'Pencatatan KIB & Mutasi Aset' },
    ],
  },
  {
    key: 'tim_literasi_adiwiyata_uks',
    bidang: 'manajemen',
    nomorKode: '421.7/016/SK-GLS-UKS/2026',
    judul: 'SK Tim Literasi (GLS), Adiwiyata, atau UKS',
    ringkasan: 'Tim pelaksana program khusus sekolah: Gerakan Literasi Sekolah, Sekolah Sehat/UKS, dan peduli lingkungan.',
    regulasiUtama: 'Program Sekolah Sehat & GLS Kemendikdasmen',
    defaultPeriode: '2026/2027 Semester Ganjil',
    issuer: 'Kepala Sekolah',
    tentang: 'PEMBENTUKAN TIM PELAKSANA GERAKAN LITERASI SEKOLAH (GLS), SEKOLAH SEHAT/UKS, DAN ADIWIYATA TAHUN 2026',
    menimbang: [
      'a. bahwa untuk menumbuhkan budaya baca, meningkatkan derajat kesehatan peserta didik, serta membentuk kepedulian terhadap lingkungan sekolah yang bersih dan hijau, diperlukan tim pelaksana program khusus;',
      'b. bahwa pelaksanaan GLS, UKS/Sekolah Sehat, dan Adiwiyata harus berjalan secara terintegrasi bersama warga sekolah;',
      'c. bahwa berdasarkan pertimbangan tersebut, perlu ditetapkan Keputusan Kepala Sekolah.',
    ],
    mengingat: [
      ...CORE_LAW_REFS,
      'Permendikbud Nomor 23 Tahun 2015 tentang Penumbuhan Budi Pekerti;',
      'Surat Keputusan Bersama (SKB) 4 Menteri tentang Pembinaan dan Pengembangan Usaha Kesehatan Sekolah/Madrasah (UKS/M);',
      'Peraturan Menteri LHK tentang Gerakan Peduli dan Berbudaya Lingkungan Hidup di Sekolah (Adiwiyata);',
    ],
    memperhatikan: [
      'Program kerja kesiswaan, sarana prasarana, dan hasil evaluasi Rapor Pendidikan tahun 2026.',
    ],
    menetapkan: [
      'KESATU: Membentuk Tim Pelaksana Gerakan Literasi Sekolah (GLS), UKS/Sekolah Sehat, dan Adiwiyata Tahun 2026 sebagaimana tercantum dalam Lampiran Keputusan ini.',
      'KEDUA: Tim bertugas menyusun rencana kegiatan tahunan, pojok baca/kampanye literasi, layanan kesehatan dasar/PHBS, serta pengelolaan sampah dan penghijauan lingkungan sekolah.',
      'KETIGA: Tim melaporkan pelaksanaan kegiatan dan dokumentasi capaian kepada Kepala Sekolah setiap akhir semester.',
      'KEEMPAT: Keputusan ini berlaku sejak tanggal ditetapkan.',
    ],
    tembusan: [
      'Puskesmas Pembina / Instansi Terkait;',
      'Tim Pengelola Program GLS, UKS & Adiwiyata;',
      'Arsip.',
    ],
    lampiranTitle: 'SUSUNAN TIM GLS, UKS / SEKOLAH SEHAT & ADIWIYATA',
    sampleLampiran: [
      { nama: '[Nama Guru Bahasa/Perpus]', nipNiy: '[NIP/NIY]', jabatan: 'Koordinator GLS', keterangan: 'Gerakan 15 Menit Baca & Pojok Baca' },
      { nama: '[Nama Guru KPR/Penjas]', nipNiy: '[NIP/NIY]', jabatan: 'Koordinator UKS / Sekolah Sehat', keterangan: 'Layanan P3K & Kampanye Sehat' },
      { nama: '[Nama Pembina Lingkungan]', nipNiy: '[NIP/NIY]', jabatan: 'Koordinator Adiwiyata', keterangan: 'Kebersihan, Pilah Sampah & Taman' },
    ],
  },

  // =========================================================================
  // 4. BIDANG KEPEGAWAIAN — KHUSUS SEKOLAH SWASTA / YAYASAN (3 SK)
  // =========================================================================
  {
    key: 'pengangkatan_kepala_sekolah_yayasan',
    bidang: 'kepegawaian',
    nomorKode: '17/SK/YPS/A-1/IV/2026',
    judul: 'SK Pengangkatan Kepala Sekolah (Yayasan Sabilillah)',
    ringkasan:
      'Format resmi SK Yayasan Sabilillah untuk pengangkatan Kepala Sekolah SMK Sabilillah lengkap dengan biodata, masa jabatan, dan tembusan.',
    regulasiUtama: 'UU Sisdiknas, UU Guru/Dosen & AD Yayasan',
    defaultPeriode: 'Tahun 2026',
    issuer: 'Ketua Yayasan',
    tentang:
      'PENGANGKATAN KEPALA SEKOLAH SEKOLAH MENENGAH KEJURUAN "SMK SABILILLAH" GROGOL GONDANGWETAN PASURUAN',
    menimbang: [
      '1. Penyelenggaraan Pendidikan di Yayasan Sabilillah adalah bagian tidak terpisahkan dari integrasi pengabdian bersama kepada Allah SWT. Untuk itu harus dilandasi disiplin dan kemampuan kerja keras atas dasar ikhlas.',
      '2. Agar tercipta manajemen penyelenggaraan pendidikan yang optimal maka perlu setiap saat adanya penyegaran personalia, baik pimpinan unit pendidikan, karyawan maupun guru tenaga pengajar.',
    ],
    mengingat: [
      'Undang-undang Nomor 20 Tahun 2003 tentang Sistem Pendidikan Nasional',
      'Undang-undang Nomor 14 Tahun 2005 tentang Guru dan Dosen',
      'Peraturan Pemerintah Nomor 19 Tahun 2005 tentang Standar Nasional Pendidikan',
      'Peraturan Pemerintah Nomor 74 Tahun 2008 tentang Guru',
      'Peraturan Pemerintah Nomor 17 Tahun 2010 tentang Pengelolaan dan Penyelenggaraan Pendidikan',
      'Pasal 3 dan 4 Anggaran Dasar Yayasan Sabilillah tentang Tujuan dan Pengangkatan Pelaksana Pendidikan',
    ],
    memperhatikan: [
      '1. Rapat pengurus Yayasan Sabilillah dan Dewan guru SMK Sabilillah juga Komite Sekolah tanggal 27 April 2026.',
    ],
    menetapkan: [
      'Pertama :',
      '1. Terhitung mulai tanggal 27 April 2026, mengangkat sebagai Kepala Sekolah SMK Sabilillah Grogol Gondangwetan Pasuruan kepada :',
      'Nama : FACHRUR ROZI, S.Pd.I, M.Pd',
      'Tempat, Tanggal Lahir : Pasuruan, 18 Desember 1986',
      'Alamat : Kalirejo Gondangwetan Pasuruan',
      'Pendidikan Akhir : S2',
      'Tempat Bertugas : SMK Sabilillah',
      'Tugas Tambahan : Kepala Sekolah SMK Sabilillah',
      '2. Memberi hak dan kewajiban sesuai dengan peraturan yang berlaku.',
      'Kedua :',
      '1. Surat keputusan ini berlaku sejak tanggal ditetapkan dan untuk jangka 2 (Dua) tahun s/d 2028 selama yang bersangkutan masih aktif berada di lembaga ini.',
      '2. Apabila terdapat kekeliruan dalam keputusan ini, akan diadakan perbaikan sebagaimana mestinya.',
    ],
    tembusan: [
      'Kepala Cabang Dinas Pendidikan Wilayah Kab. Pasuruan',
      'Arsip',
    ],
    lampiranTitle: 'BIODATA & PENUGASAN KEPALA SEKOLAH SMK SABILILLAH',
    sampleLampiran: [
      {
        nama: 'FACHRUR ROZI, S.Pd.I, M.Pd',
        nipNiy: 'TMT: 27 April 2026',
        jabatan: 'Kepala Sekolah SMK Sabilillah',
        keterangan: 'TTL: Pasuruan, 18 Desember 1986 · Pendidikan: S2',
      },
      {
        nama: 'Domisili & Unit Tugas',
        nipNiy: 'Masa Tugas: s/d 2028',
        jabatan: 'Kalirejo Gondangwetan Pasuruan',
        keterangan: 'Tempat Bertugas: SMK Sabilillah (2 Tahun)',
      },
    ],
    defaultNamaYayasan: 'YAYASAN SABILILLAH',
    defaultNamaSekolah: 'SMK Sabilillah',
    defaultAlamatSekolah:
      'PON-PES, MADIN, TPQ, RA, MI MTs, SMK\nAKTENOTARIS : ABDUL ROZAK, SH. Nomor 04 Tanggal 01-08-2011\nSekretariat : Kalimalang Kalirejo Gondangwetan Pasuruan 67174 Jawa Timur. Telp : 081249021929',
    defaultTempatDitetapkan: 'Kalirejo',
    defaultTanggalDitetapkan: '27 April 2026',
    defaultNamaPenandatangan: 'Hj. MASKUROH',
    defaultNipPenandatangan: '',
    defaultLampiran2Title:
      'URAIAN TUGAS, WEWENANG & TANGGUNG JAWAB KEPALA SEKOLAH SMK SABILILLAH',
    defaultLampiran2Rows: [
      {
        nama: 'Kepemimpinan & Manajerial',
        nipNiy: '2026 – 2028',
        jabatan: 'Kepala Sekolah',
        keterangan: 'Menyusun rencana kerja sekolah, mengelola kurikulum, sarpras, serta mutu layanan pendidikan.',
      },
      {
        nama: 'Supervisi Akademik & GTK',
        nipNiy: 'Setiap Semester',
        jabatan: 'Kepala Sekolah',
        keterangan: 'Melaksanakan pembinaan, supervisi kelas, dan evaluasi kinerja pendidik serta tenaga kependidikan.',
      },
      {
        nama: 'Pelaporan & Koordinasi Yayasan',
        nipNiy: 'Berkala / Tahunan',
        jabatan: 'Kepala Sekolah',
        keterangan: 'Menyampaikan laporan pelaksanaan program kepada Pengurus Yayasan Sabilillah dan Dinas Pendidikan.',
      },
    ],
  },
  {
    key: 'pengangkatan_gty_pty',
    bidang: 'kepegawaian',
    nomorKode: '01/SK-GTY/YYS/2026',
    judul: 'SK Pengangkatan GTY / PTY (Ketua Yayasan)',
    ringkasan: 'Dasar legalitas Guru/Pegawai Tetap Yayasan untuk NUPTK dan syarat tunjangan profesi.',
    regulasiUtama: 'UU Yayasan & UU Guru/Dosen No. 14/2005',
    defaultPeriode: 'Tahun 2026',
    issuer: 'Ketua Yayasan',
    tentang: 'PENGANGKATAN GURU TETAP YAYASAN (GTY) / PEGAWAI TETAP YAYASAN (PTY) TAHUN 2026',
    menimbang: [
      'a. bahwa untuk memenuhi kebutuhan tenaga pendidik dan kependidikan tetap pada satuan pendidikan di bawah naungan Yayasan serta menjamin kepastian status kepegawaian;',
      'b. bahwa saudara/i yang namanya tercantum dalam Keputusan ini dinilai telah memenuhi kualifikasi akademik, kompetensi, dedikasi, dan masa pengabdian sebagai Guru/Pegawai Tetap Yayasan;',
      'c. bahwa berdasarkan pertimbangan tersebut, perlu menetapkan Keputusan Ketua Yayasan tentang Pengangkatan GTY/PTY.',
    ],
    mengingat: [
      'Undang-Undang Nomor 28 Tahun 2004 tentang Perubahan atas Undang-Undang Nomor 16 Tahun 2001 tentang Yayasan;',
      'Undang-Undang Nomor 20 Tahun 2003 tentang Sistem Pendidikan Nasional;',
      'Undang-Undang Nomor 14 Tahun 2005 tentang Guru dan Dosen;',
      'Anggaran Dasar dan Anggaran Rumah Tangga (AD/ART) Yayasan;',
    ],
    memperhatikan: [
      'Usulan tertulis Kepala Sekolah serta hasil penilaian kinerja tahunan dan kebutuhan formasi GTK di satuan pendidikan.',
    ],
    menetapkan: [
      'KESATU: Mengangkat nama yang tercantum dalam Lampiran Keputusan ini sebagai Guru Tetap Yayasan (GTY) / Pegawai Tetap Yayasan (PTY) terhitung mulai tanggal (TMT) yang ditetapkan.',
      'KEDUA: Yang bersangkutan wajib melaksanakan tugas pokok dan fungsi sesuai perjanjian kerja dan kode etik yayasan, serta berhak menerima penghasilan/hak kepegawaian sesuai kemampuan keuangan yayasan.',
      'KETIGA: Keputusan ini berlaku sebagai dasar legalitas status kepegawaian untuk pengajuan/pemutakhiran data Dapodik, NUPTK, dan administrasi tunjangan profesi sesuai ketentuan peraturan perundang-undangan.',
      'KEEMPAT: Keputusan ini berlaku sejak tanggal ditetapkan dan apabila terdapat kekeliruan akan diperbaiki sebagaimana mestinya.',
    ],
    tembusan: [
      'Dewan Pembina dan Pengawas Yayasan;',
      'Kepala Sekolah;',
      'Operator Dapodik / EMIS;',
      'Yang bersangkutan (Asli);',
      'Arsip.',
    ],
    lampiranTitle: 'DAFTAR PENGANGKATAN GTY / PTY YAYASAN TAHUN 2026',
    sampleLampiran: [
      { nama: '[Nama Pendidik]', nipNiy: '[NIY / NUPTK]', jabatan: 'Guru Tetap Yayasan (GTY)', keterangan: 'TMT: 01 Juli 2026 · Mapel/Jurusan' },
      { nama: '[Nama Pegawai]', nipNiy: '[NIY]', jabatan: 'Pegawai Tetap Yayasan (PTY)', keterangan: 'TMT: 01 Juli 2026 · Tenaga Administrasi' },
    ],
  },
  {
    key: 'kontrak_gtt_honorer',
    bidang: 'kepegawaian',
    nomorKode: '02/SK-GTT/YYS/2026',
    judul: 'SK Guru Tidak Tetap (GTT) / Tenaga Honorer',
    ringkasan: 'Penetapan masa kontrak kerja tahunan bagi tenaga pendidik dan kependidikan non-ASN.',
    regulasiUtama: 'UU No. 14/2005 & Permendikdasmen 11/2025',
    defaultPeriode: '2026/2027 Semester Ganjil',
    issuer: 'Ketua Yayasan',
    tentang: 'PENETAPAN MASA KONTRAK KERJA GURU TIDAK TETAP (GTT) / TENAGA HONORER NON-ASN TAHUN AJARAN 2026/2027',
    menimbang: [
      'a. bahwa guna memenuhi kebutuhan jam mengajar dan layanan ketatausahaan sekolah pada Tahun Ajaran 2026/2027, diperlukan tenaga pendidik dan kependidikan tidak tetap (GTT/PTT);',
      'b. bahwa penetapan masa kontrak kerja tahunan perlu dituangkan dalam Surat Keputusan resmi agar hak, kewajiban, serta evaluasi kinerja kedua belah pihak jelas dan terukur;',
      'c. bahwa berdasarkan pertimbangan tersebut, perlu ditetapkan Keputusan Ketua Yayasan / Kepala Sekolah tentang Pengangkatan GTT / Tenaga Honorer.',
    ],
    mengingat: [
      'Undang-Undang Nomor 20 Tahun 2003 tentang Sistem Pendidikan Nasional;',
      'Undang-Undang Nomor 14 Tahun 2005 tentang Guru dan Dosen;',
      'Permendikdasmen Nomor 11 Tahun 2025 tentang Pemenuhan Beban Kerja Guru;',
      'Peraturan Kepegawaian Yayasan dan/atau Sekolah;',
    ],
    memperhatikan: [
      'Hasil analisis kebutuhan guru dan tenaga kependidikan Tahun Ajaran 2026/2027.',
    ],
    menetapkan: [
      'KESATU: Menetapkan nama-nama yang tercantum dalam Lampiran Keputusan ini sebagai Guru Tidak Tetap (GTT) / Tenaga Honorer dengan masa kontrak kerja terhitung mulai 1 Juli 2026 sampai dengan 30 Juni 2027.',
      'KEDUA: Yang bersangkutan berkewajiban melaksanakan tugas mengajar/administrasi sesuai jadwal, menaati tata tertib sekolah, serta mengikuti evaluasi kinerja setiap akhir semester.',
      'KETIGA: Honorarium diberikan setiap bulan sesuai beban kerja dan kemampuan anggaran sekolah/RKAS yang berlaku.',
      'KEEMPAT: Keputusan ini berakhir dengan sendirinya pada akhir masa kontrak dan dapat diperpanjang berdasarkan hasil evaluasi kinerja dan kebutuhan sekolah.',
    ],
    tembusan: [
      'Kepala Sekolah & Bendahara BOSP;',
      'Operator Dapodik / EMIS;',
      'Yang bersangkutan;',
      'Arsip.',
    ],
    lampiranTitle: 'DAFTAR KONTRAK KERJA GTT / TENAGA HONORER 2026/2027',
    sampleLampiran: [
      { nama: '[Nama GTT 1]', nipNiy: '[NUPTK / -]', jabatan: 'Guru Tidak Tetap (GTT)', keterangan: 'Kontrak: 01 Jul 2026 – 30 Jun 2027' },
      { nama: '[Nama PTT 1]', nipNiy: '-', jabatan: 'Tenaga Administrasi / Honorer', keterangan: 'Kontrak: 01 Jul 2026 – 30 Jun 2027' },
    ],
  },
];

export function parseLampiranJson(raw: string): SkLampiranRow[] {
  if (!raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((row) => ({
      nama: String(row?.nama ?? ''),
      nipNiy: String(row?.nipNiy ?? ''),
      jabatan: String(row?.jabatan ?? ''),
      keterangan: String(row?.keterangan ?? ''),
    }));
  } catch {
    return [];
  }
}

export function buildDefaultDraftFromTemplate(
  template: SkTemplate,
  overridePeriode?: SkPeriode
): {
  templateKey: string;
  bidang: SkBidang;
  nomorSk: string;
  judul: string;
  tentang: string;
  periode: SkPeriode;
  status: 'draf' | 'diterbitkan';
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
  lampiranRows: SkLampiranRow[];
  lampiran2Title: string;
  lampiran2Rows: SkLampiranRow[];
} {
  const periode = overridePeriode?.trim() ? overridePeriode.trim() : template.defaultPeriode;
  const tanggal =
    periode === '2025/2026 Semester Genap'
      ? '05 Januari 2026'
      : periode === '2026/2027 Semester Ganjil'
        ? '13 Juli 2026'
        : '05 Januari 2026';

  return {
    templateKey: template.key,
    bidang: template.bidang,
    nomorSk: template.nomorKode,
    judul: template.judul,
    tentang: template.tentang,
    periode,
    status: 'draf',
    namaSekolah: template.defaultNamaSekolah ?? 'SMK Sabilillah',
    namaYayasan:
      template.defaultNamaYayasan ??
      (template.issuer === 'Ketua Yayasan'
        ? 'YAYASAN [NAMA YAYASAN]'
        : 'YAYASAN PENDIDIKAN [NAMA YAYASAN]'),
    alamatSekolah:
      template.defaultAlamatSekolah ??
      'Jl. [Alamat Lengkap Sekolah], Kec. [...], Kab./Kota [...], Telp. [...]',
    tempatDitetapkan: template.defaultTempatDitetapkan ?? 'Kalirejo',
    tanggalDitetapkan: template.defaultTanggalDitetapkan ?? tanggal,
    jabatanPenandatangan: template.issuer,
    namaPenandatangan:
      template.defaultNamaPenandatangan ??
      (template.issuer === 'Ketua Yayasan' ? 'Hj. MASKUROH' : '[Nama Kepala Sekolah]'),
    nipPenandatangan:
      template.defaultNipPenandatangan !== undefined
        ? template.defaultNipPenandatangan
        : template.issuer === 'Ketua Yayasan'
          ? ''
          : '[NIP / NIY]',
    menimbang: template.menimbang.join('\n'),
    mengingat: template.mengingat.join('\n'),
    memperhatikan: template.memperhatikan.join('\n'),
    menetapkan: template.menetapkan.join('\n'),
    tembusan: template.tembusan.join('\n'),
    lampiranTitle: template.lampiranTitle,
    lampiranRows: template.sampleLampiran.map((r) => ({ ...r })),
    lampiran2Title:
      template.defaultLampiran2Title ??
      `URAIAN TUGAS, JADWAL PELAKSANAAN & KETENTUAN TEKNIS — ${template.judul.toUpperCase()}`,
    lampiran2Rows: template.defaultLampiran2Rows
      ? template.defaultLampiran2Rows.map((r) => ({ ...r }))
      : [
          {
            nama: 'Koordinator / Penanggung Jawab',
            nipNiy: 'Tahap Perencanaan',
            jabatan: 'Penyusunan & Pengesahan',
            keterangan: 'Menyusun rencana kerja, membagi tugas, dan mengoordinasikan rapat awal.',
          },
          {
            nama: 'Pelaksana / Anggota Tim',
            nipNiy: 'Tahap Pelaksanaan',
            jabatan: 'Operasional Kegiatan',
            keterangan: 'Melaksanakan tugas sesuai pembagian pada Lampiran I dan mendokumentasikan bukti fisik.',
          },
          {
            nama: 'Sekretaris / Operator Data',
            nipNiy: 'Tahap Pelaporan',
            jabatan: 'Evaluasi & Arsip',
            keterangan: 'Menghimpun laporan akhir, daftar hadir, dan arsip digital untuk evaluasi Kepala Sekolah.',
          },
        ],
  };
}
