import { FormatLabelKitab, FormatStruk } from '../types';

export interface StrukPaperPreset {
  id: FormatStruk;
  label: string;
  shortLabel: string;
  paperSizeLabel: string;
  printableWidthMm: number;
  previewWidthPx: number;
  printerTypes: string;
  description: string;
  recommended?: boolean;
}

export interface LabelKitabPreset {
  id: FormatLabelKitab;
  label: string;
  shortLabel: string;
  dimensionsLabel: string;
  widthMm: number;
  heightMm: number;
  qrSizeMm: number;
  isSheetGrid: boolean;
  isContinuousStrip?: boolean;
  columnsPerSheet?: number;
  rowsPerSheet?: number;
  printerTypes: string;
  description: string;
  recommended?: boolean;
}

export const STRUK_PAPER_PRESETS: StrukPaperPreset[] = [
  {
    id: '58mm',
    label: 'Thermal 58 mm (Area Cetak 48 mm)',
    shortLabel: 'Thermal 58 mm',
    paperSizeLabel: '58 × ∞ mm',
    printableWidthMm: 48,
    previewWidthPx: 268,
    printerTypes: 'Printer Bluetooth / Kasir Mini (Eppos, Blueprint, Panda, Zjiang)',
    description: 'Ukuran paling umum di Indonesia. Lebar teks disetel 48 mm agar angka dan garis tidak terpotong di tepi kertas.',
    recommended: true,
  },
  {
    id: '80mm',
    label: 'Thermal 80 mm (Area Cetak 72 mm)',
    shortLabel: 'Thermal 80 mm',
    paperSizeLabel: '80 × ∞ mm',
    printableWidthMm: 72,
    previewWidthPx: 348,
    printerTypes: 'Printer POS Meja Kasir (Epson TM-T82, Xprinter 80mm, Codeshop)',
    description: 'Lebar lega 72 mm dengan huruf lebih besar dan kolom daftar kitab yang rapi tanpa banyak turun baris.',
  },
  {
    id: 'a5',
    label: 'Nota Kertas A5 Resmi (148 × 210 mm)',
    shortLabel: 'Nota A5',
    paperSizeLabel: '148 × 210 mm',
    printableWidthMm: 132,
    previewWidthPx: 500,
    printerTypes: 'Printer Inkjet / Laser Kantor (Epson L-Series, Canon, HP — kertas A5 / 1/2 A4)',
    description: 'Format bukti resmi ber-tabel untuk maktabah yang memakai printer tinta biasa dengan kertas A5 atau A4 dibagi dua.',
  },
];

export const LABEL_KITAB_PRESETS: LabelKitabPreset[] = [
  {
    id: 'a4-grid',
    label: 'Kertas Stiker / HVS A4 Potong (64 × 42 mm)',
    shortLabel: 'A4 Grid (64×42 mm)',
    dimensionsLabel: '64 × 42 mm · 3×6 per A4',
    widthMm: 64,
    heightMm: 42,
    qrSizeMm: 19,
    isSheetGrid: true,
    columnsPerSheet: 3,
    rowsPerSheet: 6,
    printerTypes: 'Printer Inkjet / Laser Biasa (Kertas HVS / Stiker Chromo A4)',
    description: 'Paling fleksibel untuk printer biasa. Muat hingga 18 label per lembar A4 dengan garis bantu potong yang rapi.',
    recommended: true,
  },
  {
    id: 'tj-103',
    label: 'Stiker Label Tom & Jerry No. 103 (64 × 32 mm)',
    shortLabel: 'Tom & Jerry 103 (64×32 mm)',
    dimensionsLabel: '64 × 32 mm · Standar ATK',
    widthMm: 64,
    heightMm: 32,
    qrSizeMm: 21,
    isSheetGrid: true,
    columnsPerSheet: 3,
    rowsPerSheet: 4,
    printerTypes: 'Kertas Stiker Label Tom & Jerry No. 103 (Printer Inkjet / Laser)',
    description: 'Standar stiker label perpustakaan paling populer di toko ATK Indonesia. Tata letak mendatar agar muat pas tanpa terpotong.',
  },
  {
    id: 'thermal-50x30',
    label: 'Roll Stiker Thermal 50 × 30 mm',
    shortLabel: 'Thermal 50×30 mm',
    dimensionsLabel: '50 × 30 mm · Roll Label',
    widthMm: 50,
    heightMm: 30,
    qrSizeMm: 19,
    isSheetGrid: false,
    printerTypes: 'Printer Label Thermal (Xprinter 365B, Blueprint BP-TR110, Codeshop CB-160BT)',
    description: 'Ukuran standar nasional stiker barcode/QR kitab di Indonesia. Setiap label dicetak pas 1 stiker per lembar roll.',
  },
  {
    id: 'thermal-40x30',
    label: 'Roll Stiker Thermal 40 × 30 mm (Punggung Kitab)',
    shortLabel: 'Thermal 40×30 mm',
    dimensionsLabel: '40 × 30 mm · Roll Mini',
    widthMm: 40,
    heightMm: 30,
    qrSizeMm: 16,
    isSheetGrid: false,
    printerTypes: 'Printer Label Thermal 40×30 mm (Untuk Kitab Tipis / Punggung Buku)',
    description: 'Ukuran ringkas khusus punggung kitab kuning atau buku jilid tipis agar stiker tidak menekuk melewati sisi sampul.',
  },
  {
    id: 'thermal-60x40',
    label: 'Roll Stiker Thermal 60 × 40 mm (Kitab Besar)',
    shortLabel: 'Thermal 60×40 mm',
    dimensionsLabel: '60 × 40 mm · Roll Besar',
    widthMm: 60,
    heightMm: 40,
    qrSizeMm: 22,
    isSheetGrid: false,
    printerTypes: 'Printer Label Thermal / Resi 60×40 mm',
    description: 'Area cetak lega dengan nama madrasah, judul kitab, jilid, rak, dan kode QR besar yang cepat terbaca scanner.',
  },
  {
    id: 'thermal-58mm',
    label: 'Kertas Kasir Thermal 58 mm (Cetak Memanjang)',
    shortLabel: 'Thermal Kasir 58 mm',
    dimensionsLabel: '48 × 26 mm · Roll 58 mm',
    widthMm: 48,
    heightMm: 26,
    qrSizeMm: 18,
    isSheetGrid: false,
    isContinuousStrip: true,
    printerTypes: 'Printer Kasir Bluetooth 58 mm (Hemat: Cukup Pakai Printer Struk)',
    description: 'Alternatif praktis jika belum punya printer stiker label: cetak berurutan ke bawah di kertas kasir 58 mm lalu gunting dan tempel.',
  },
];

export const normalizeFormatStruk = (value?: string): FormatStruk => {
  if (value === '80mm' || value === 'a5') return value;
  return '58mm';
};

export const normalizeFormatLabelKitab = (value?: string): FormatLabelKitab => {
  if (
    value === 'a4-grid' ||
    value === 'tj-103' ||
    value === 'thermal-50x30' ||
    value === 'thermal-40x30' ||
    value === 'thermal-60x40' ||
    value === 'thermal-58mm'
  ) {
    return value;
  }
  return 'a4-grid';
};

export const getStrukPaperPreset = (format?: string): StrukPaperPreset => {
  const normalized = normalizeFormatStruk(format);
  return STRUK_PAPER_PRESETS.find((p) => p.id === normalized) || STRUK_PAPER_PRESETS[0];
};

export const getLabelKitabPreset = (format?: string): LabelKitabPreset => {
  const normalized = normalizeFormatLabelKitab(format);
  return LABEL_KITAB_PRESETS.find((p) => p.id === normalized) || LABEL_KITAB_PRESETS[0];
};
