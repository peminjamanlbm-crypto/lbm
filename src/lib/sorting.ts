import {
  Kitab,
  KitabSortField,
  PengaturanMadrasah,
  Santri,
  SantriSortField,
  SortOrder,
} from '../types';

export const DEFAULT_KITAB_SORT_FIELD: KitabSortField = 'kode';
export const DEFAULT_KITAB_SORT_ORDER: SortOrder = 'asc';
export const DEFAULT_SANTRI_SORT_FIELD: SantriSortField = 'nama';
export const DEFAULT_SANTRI_SORT_ORDER: SortOrder = 'asc';

export const KITAB_SORT_OPTIONS: { value: KitabSortField; label: string }[] = [
  { value: 'kode', label: 'Kode Kitab (Default)' },
  { value: 'nama', label: 'Judul Kitab (A–Z)' },
  { value: 'kategori', label: 'Fan Ilmu / Kategori' },
  { value: 'rak', label: 'Lokasi Rak' },
  { value: 'jilid', label: 'Jilid' },
  { value: 'cetakan', label: 'Cetakan / Penerbit' },
  { value: 'stokTersedia', label: 'Jumlah Stok Tersedia' },
];

export const SANTRI_SORT_OPTIONS: { value: SantriSortField; label: string }[] = [
  { value: 'nama', label: 'Nama Santri (Default)' },
  { value: 'nomor', label: 'Nomor Urut' },
  { value: 'kelas', label: 'Kelas' },
  { value: 'kamar', label: 'Kamar' },
  { value: 'kk', label: 'Nomor KK / QR' },
];

export const normalizeKitabSortField = (value?: string): KitabSortField => {
  if (
    value === 'kode' ||
    value === 'nama' ||
    value === 'jilid' ||
    value === 'cetakan' ||
    value === 'kategori' ||
    value === 'stokTersedia' ||
    value === 'rak'
  ) {
    return value;
  }
  return DEFAULT_KITAB_SORT_FIELD;
};

export const normalizeSantriSortField = (value?: string): SantriSortField => {
  if (
    value === 'nama' ||
    value === 'nomor' ||
    value === 'kk' ||
    value === 'kelas' ||
    value === 'kamar'
  ) {
    return value;
  }
  return DEFAULT_SANTRI_SORT_FIELD;
};

export const normalizeSortOrder = (value?: string): SortOrder =>
  value === 'desc' ? 'desc' : 'asc';

const compareNatural = (a: string, b: string): number =>
  a.localeCompare(b, 'id', { numeric: true, sensitivity: 'base' });

export const sortKitabList = (
  list: Kitab[],
  field: KitabSortField = DEFAULT_KITAB_SORT_FIELD,
  order: SortOrder = DEFAULT_KITAB_SORT_ORDER
): Kitab[] => {
  const dir = order === 'desc' ? -1 : 1;
  return [...list].sort((a, b) => {
    let cmp = 0;
    if (field === 'stokTersedia') {
      cmp = (a.stokTersedia || 0) - (b.stokTersedia || 0);
    } else {
      cmp = compareNatural(String(a[field] || ''), String(b[field] || ''));
    }
    if (cmp !== 0) return cmp * dir;
    // Secondary tie-breaker: natural code, then title
    const codeCmp = compareNatural(a.kode || '', b.kode || '');
    if (codeCmp !== 0) return codeCmp;
    return compareNatural(a.nama || '', b.nama || '');
  });
};

export const sortSantriList = (
  list: Santri[],
  field: SantriSortField = DEFAULT_SANTRI_SORT_FIELD,
  order: SortOrder = DEFAULT_SANTRI_SORT_ORDER
): Santri[] => {
  const dir = order === 'desc' ? -1 : 1;
  return [...list].sort((a, b) => {
    let cmp = 0;
    if (field === 'nomor') {
      cmp = (a.nomor || 0) - (b.nomor || 0);
    } else {
      cmp = compareNatural(String(a[field] || ''), String(b[field] || ''));
    }
    if (cmp !== 0) return cmp * dir;
    // Secondary tie-breaker: santri name, then nomor
    const nameCmp = compareNatural(a.nama || '', b.nama || '');
    if (nameCmp !== 0) return nameCmp;
    return (a.nomor || 0) - (b.nomor || 0);
  });
};

export const getDefaultKitabSort = (
  pengaturan?: Partial<PengaturanMadrasah>
): { field: KitabSortField; order: SortOrder } => ({
  field: normalizeKitabSortField(pengaturan?.sortKitabField),
  order: normalizeSortOrder(pengaturan?.sortKitabOrder),
});

export const getDefaultSantriSort = (
  pengaturan?: Partial<PengaturanMadrasah>
): { field: SantriSortField; order: SortOrder } => ({
  field: normalizeSantriSortField(pengaturan?.sortSantriField),
  order: normalizeSortOrder(pengaturan?.sortSantriOrder),
});
