export interface Santri {
  id: string;
  nomor?: number; // Nomor urut santri
  kk: string; // Nomor KK / QR Code
  nama: string;
  kelas: string; // e.g. 1 Tsanawiyah, 2 Aliyah, Alfiyah
  kamar: string; // e.g. Az-Zahra D-07, Khadijah B-04
  foto?: string; // Opsional: foto santriwati (data URL / URL); kosong -> placeholder
  status: 'aktif' | 'nonaktif';
  tglDaftar: string;
}

export interface Kitab {
  id: string;
  kode: string; // e.g. KTB-001, FQ-01
  nama: string;
  namaArab?: string;
  jilid: string; // e.g. Jilid 1, Lengkap
  cetakan: string; // e.g. Darul Kutub Ilmiyah, Al-Hidayah, Toha Putra
  kategori: string; // Fiqih, Nahwu, Hadits, Tafsir, Tasawwuf, dll.
  totalStok: number;
  stokTersedia: number;
  rak?: string;
}

export interface ItemPeminjaman {
  kitabId: string;
  kode: string;
  nama: string;
  jilid: string;
  cetakan: string;
}

export interface Peminjaman {
  id: string;
  kodeTransaksi: string; // e.g. PJ-20260922-001
  santriId: string;
  santriKk: string;
  santriNama: string;
  santriKelas: string;
  santriKamar: string;
  kitabList: ItemPeminjaman[];
  tglPinjam: string; // YYYY-MM-DD
  tglJatuhTempo: string; // YYYY-MM-DD
  tglKembali?: string; // YYYY-MM-DD
  status: 'dipinjam' | 'kembali' | 'terlambat';
  catatan?: string;
  dendaTazir: number; // nominal denda uang (Rp)
  poinTazir?: string; // jenis ta'zir salaf: misal "Membaca Al-Qur'an 1 Juz"
  statusDenda?: 'lunas' | 'belum' | 'bebas';
  petugas: string;
  shiftNama?: string;
}

export interface ShiftKasir {
  id: string;
  namaShift: string; // e.g. Shift Pagi, Shift Sore, Shift Malam
  jamMulai: string;  // e.g. 07:30
  jamSelesai: string; // e.g. 12:00
}

export interface UserKasir {
  id: string;
  nama: string;
  username: string;
  pin: string;
  role: 'petugas' | 'kepala_maktabah';
}

export interface SesiKasir {
  user: UserKasir;
  shift: ShiftKasir;
  waktuLogin: string;
}

export type FormatStruk = '58mm' | '80mm' | 'a5';

export type FormatLabelKitab =
  | 'a4-grid'
  | 'tj-103'
  | 'thermal-50x30'
  | 'thermal-40x30'
  | 'thermal-60x40'
  | 'thermal-58mm';

export type SortOrder = 'asc' | 'desc';
export type KitabSortField = 'kode' | 'nama' | 'jilid' | 'cetakan' | 'kategori' | 'stokTersedia' | 'rak';
export type SantriSortField = 'nama' | 'nomor' | 'kk' | 'kelas' | 'kamar';

export interface PengaturanMadrasah {
  namaMadrasah: string;
  subJudul: string;
  subjudul?: string;
  pesantren: string;
  alamat: string;
  telepon: string;
  logoUrl?: string; // Logo madrasah custom base64 / image URL
  namaPetugas: string;
  lamaPinjamHari: number;
  maxPinjamBuku: number;
  dendaPerHari: number;
  sanksiTazir: string;
  formatStruk: FormatStruk;
  receiptPaperSize?: FormatStruk;
  formatLabelKitab?: FormatLabelKitab;
  sortKitabField?: KitabSortField;
  sortKitabOrder?: SortOrder;
  sortSantriField?: SantriSortField;
  sortSantriOrder?: SortOrder;
  tampilkanFotoKartu?: boolean;
  tampilkanFotoAplikasi?: boolean;
  autoPrintReceipt: boolean;
  pesanKakiStruk?: string;
  daftarShift?: ShiftKasir[];
  daftarKasir?: UserKasir[];
  pinAdmin?: string;
  pinPengurus?: string;
}

export type ActiveTab = 'kasir' | 'sirkulasi' | 'santri' | 'kitab' | 'laporan' | 'pengaturan';

export type UserRole = 'admin' | 'kasir' | 'pemantau';

export interface AuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL?: string | null;
  role: UserRole;
}

export interface ActiveSession {
  role: UserRole;
  userName: string;
  userId?: string;
  shiftName?: string;
  loginTime: string;
}

export interface WorkspaceProfile {
  id: string;
  name: string;
  description?: string;
  createdAt: string;
  updatedAt?: string;
}
