import { Santri, Kitab, Peminjaman, PengaturanMadrasah } from '../types';

export const DEFAULT_LOGO_URL = '/logo.png';

export const DEFAULT_PENGATURAN: PengaturanMadrasah = {
  namaMadrasah: 'MAKTABAH LBM MHMTQ',
  subJudul: 'Sistem Sirkulasi Peminjaman Kitab Salaf',
  pesantren: 'Pondok Pesantren Hidayatul Mubtadiat Fi Tahfidzi Wal Qiroat',
  alamat: 'Kediri, Jawa Timur',
  telepon: '-',
  namaPetugas: 'Kepala Maktabah',
  lamaPinjamHari: 7,
  maxPinjamBuku: 3,
  dendaPerHari: 1000,
  sanksiTazir: "Membaca Surat Yasin 3x / Denda Rp 1.000 per hari",
  formatStruk: '58mm',
  formatLabelKitab: 'a4-grid',
  sortKitabField: 'kode',
  sortKitabOrder: 'asc',
  sortSantriField: 'nama',
  sortSantriOrder: 'asc',
  tampilkanFotoKartu: true,
  tampilkanFotoAplikasi: true,
  autoPrintReceipt: true,
  pesanKakiStruk: 'Semoga Berkah Ilmu & Manfaat. Harap menjaga kitab dengan adab santriwati.',
  logoUrl: DEFAULT_LOGO_URL,
  daftarShift: [
    { id: 'sh-1', namaShift: 'Shift Pagi (Dhuha)', jamMulai: '07:30', jamSelesai: '11:30' },
    { id: 'sh-2', namaShift: 'Shift Siang / Sore (Ashar)', jamMulai: '13:00', jamSelesai: '16:30' },
    { id: 'sh-3', namaShift: 'Shift Malam (Isya)', jamMulai: '19:30', jamSelesai: '22:00' },
  ],
  daftarKasir: [
    { id: 'usr-1', nama: 'Ustadzah Siti Aminah', username: 'kasir1', pin: '1234', role: 'petugas' },
    { id: 'usr-2', nama: 'Ustadzah Fatimah Az-Zahra', username: 'kasir2', pin: '1234', role: 'petugas' },
    { id: 'usr-3', nama: 'Ustadzah Khadijah', username: 'kasir3', pin: '1234', role: 'petugas' },
    { id: 'usr-4', nama: 'Ustadzah Aisyah', username: 'kasir4', pin: '1234', role: 'petugas' },
    { id: 'usr-5', nama: 'Ustadzah Maryam', username: 'kasir5', pin: '1234', role: 'petugas' },
  ],
  pinAdmin: '123456',
  pinPengurus: '654321',
};

export const INITIAL_SANTRI: Santri[] = [
  {
    id: 'snt-1',
    nomor: 1,
    kk: '1603022501020005',
    nama: 'AISYAH PUTRI RAMADHANI',
    kelas: '3 Tsanawiyah',
    kamar: 'Az-Zahra D-07',
    status: 'aktif',
    tglDaftar: '2026-01-10',
  },
  {
    id: 'snt-2',
    nomor: 2,
    kk: '3506121405010002',
    nama: 'FATIMAH AZ-ZAHRA',
    kelas: '2 Aliyah',
    kamar: 'Khadijah B-12',
    status: 'aktif',
    tglDaftar: '2026-01-10',
  },
];

export const INITIAL_KITAB: Kitab[] = [
  {
    id: 'ktb-1',
    kode: 'FQ-01',
    nama: 'Fathul Qorib Al-Mujib',
    namaArab: 'فتح القريب المجيب',
    jilid: 'Jilid 1',
    cetakan: 'Darul Kutub Ilmiyah',
    kategori: 'Fiqih',
    totalStok: 10,
    stokTersedia: 10,
    rak: 'Rak A-01',
  },
  {
    id: 'ktb-2',
    kode: 'FM-01',
    nama: "Fathul Mu'in",
    namaArab: 'فتح المعين',
    jilid: 'Jilid 1',
    cetakan: 'Al-Hidayah',
    kategori: 'Fiqih',
    totalStok: 8,
    stokTersedia: 8,
    rak: 'Rak A-02',
  },
  {
    id: 'ktb-3',
    kode: 'IA-01',
    nama: 'Syarah Ibnu Aqil (Alfiyah)',
    namaArab: 'شرح ابن عقيل على ألفية ابن مالك',
    jilid: 'Lengkap',
    cetakan: 'Toha Putra',
    kategori: 'Nahwu',
    totalStok: 6,
    stokTersedia: 6,
    rak: 'Rak B-01',
  },
];

export const INITIAL_PEMINJAMAN: Peminjaman[] = [];
