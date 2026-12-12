import React, { useState, useEffect, useRef, useDeferredValue } from 'react';
import { FormatLabelKitab, Kitab, KitabSortField, PengaturanMadrasah, SortOrder, UserRole } from '../types';
import { saveKitabList, exportKitabToExcel, downloadKitabTemplate } from '../lib/storage';
import { askConfirm, showAlert } from '../lib/dialogs';
import { Pagination } from '../components/Pagination';
import { sound } from '../lib/audio';
import {
  getDefaultKitabSort,
  KITAB_SORT_OPTIONS,
  sortKitabList,
} from '../lib/sorting';
import {
  getLabelKitabPreset,
  LABEL_KITAB_PRESETS,
  normalizeFormatLabelKitab,
} from '../lib/printPresets';
import QRCode from 'qrcode';
import {
  BookOpen,
  Search,
  Plus,
  Edit2,
  Trash2,
  FileSpreadsheet,
  Upload,
  Download,
  Printer,
  QrCode,
  Layers,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  X,
} from 'lucide-react';

interface KitabViewProps {
  kitabList: Kitab[];
  pengaturan: PengaturanMadrasah;
  userRole?: UserRole;
  onOpenImport: () => void;
}

export const KitabView: React.FC<KitabViewProps> = ({
  kitabList,
  pengaturan,
  userRole = 'admin',
  onOpenImport,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingKitab, setEditingKitab] = useState<Kitab | null>(null);

  // Label printing state
  const [selectedLabelKitab, setSelectedLabelKitab] = useState<Kitab | null>(null);
  const [labelQrUrl, setLabelQrUrl] = useState<string>('');
  const [labelQuantity, setLabelQuantity] = useState<number>(1);
  const [selectedLabelFormat, setSelectedLabelFormat] = useState<FormatLabelKitab>(
    normalizeFormatLabelKitab(pengaturan.formatLabelKitab)
  );

  // Sorting state (defaults from Admin Pengaturan: Kode Kitab A->Z)
  const [sortField, setSortField] = useState<KitabSortField>(
    () => getDefaultKitabSort(pengaturan).field
  );
  const [sortOrder, setSortOrder] = useState<SortOrder>(
    () => getDefaultKitabSort(pengaturan).order
  );

  useEffect(() => {
    const nextDefault = getDefaultKitabSort(pengaturan);
    setSortField(nextDefault.field);
    setSortOrder(nextDefault.order);
  }, [pengaturan.sortKitabField, pengaturan.sortKitabOrder]);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const tableTopRef = useRef<HTMLDivElement>(null);
  const deferredSearchQuery = useDeferredValue(searchQuery);

  const handleSort = (field: KitabSortField) => {
    if (sortField === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  const renderSortIndicator = (field: KitabSortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-3 h-3 text-stone-400 opacity-60 group-hover:opacity-100 transition" />;
    }
    return sortOrder === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-emerald-700 font-bold" />
    ) : (
      <ArrowDown className="w-3 h-3 text-emerald-700 font-bold" />
    );
  };

  // Form State
  const [formKode, setFormKode] = useState('');
  const [formNama, setFormNama] = useState('');
  const [formNamaArab, setFormNamaArab] = useState('');
  const [formJilid, setFormJilid] = useState('Jilid 1');
  const [formCetakan, setFormCetakan] = useState('');
  const [formKategori, setFormKategori] = useState('Fiqih');
  const [formTotalStok, setFormTotalStok] = useState(10);
  const [formRak, setFormRak] = useState('Rak A-01');

  const openAddModal = () => {
    setEditingKitab(null);
    setFormKode(`KTB-${String(kitabList.length + 1).padStart(3, '0')}`);
    setFormNama('');
    setFormNamaArab('');
    setFormJilid('Jilid 1');
    setFormCetakan('');
    setFormKategori('Fiqih');
    setFormTotalStok(10);
    setFormRak('Rak A-01');
    setIsAddModalOpen(true);
  };

  const openEditModal = (kitab: Kitab) => {
    setEditingKitab(kitab);
    setFormKode(kitab.kode);
    setFormNama(kitab.nama);
    setFormNamaArab(kitab.namaArab || '');
    setFormJilid(kitab.jilid);
    setFormCetakan(kitab.cetakan);
    setFormKategori(kitab.kategori);
    setFormTotalStok(kitab.totalStok);
    setFormRak(kitab.rak || '');
    setIsAddModalOpen(true);
  };

  const handleSaveKitab = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formKode.trim() || !formNama.trim()) {
      showAlert('Kode Kitab dan Nama Kitab wajib diisi.', {
        title: 'Data Belum Lengkap',
        variant: 'warning',
      });
      return;
    }

    if (editingKitab) {
      // Calculate adjusted available stock
      const borrowedCount = editingKitab.totalStok - editingKitab.stokTersedia;
      const newAvailable = Math.max(0, formTotalStok - borrowedCount);

      const updated = kitabList.map((k) =>
        k.id === editingKitab.id
          ? {
              ...k,
              kode: formKode.trim().toUpperCase(),
              nama: formNama.trim(),
              namaArab: formNamaArab.trim() || undefined,
              jilid: formJilid.trim(),
              cetakan: formCetakan.trim(),
              kategori: formKategori.trim(),
              totalStok: formTotalStok,
              stokTersedia: newAvailable,
              rak: formRak.trim(),
            }
          : k
      );
      saveKitabList(updated);
      sound.playBeep();
    } else {
      const newKitab: Kitab = {
        id: `k-${Date.now()}`,
        kode: formKode.trim().toUpperCase(),
        nama: formNama.trim(),
        namaArab: formNamaArab.trim() || undefined,
        jilid: formJilid.trim(),
        cetakan: formCetakan.trim(),
        kategori: formKategori.trim(),
        totalStok: formTotalStok,
        stokTersedia: formTotalStok,
        rak: formRak.trim(),
      };
      saveKitabList([newKitab, ...kitabList]);
      sound.playSuccess();
    }

    setIsAddModalOpen(false);
  };

  const handleDeleteKitab = async (id: string, nama: string) => {
    const confirmed = await askConfirm({
      title: 'Hapus Data Kitab',
      message: `Kitab "${nama}" akan dihapus permanen dari daftar. Lanjutkan?`,
      confirmLabel: 'Ya, Hapus',
    });
    if (confirmed) {
      const updated = kitabList.filter((k) => k.id !== id);
      saveKitabList(updated);
      sound.playBeep();
      showAlert(`Kitab "${nama}" berhasil dihapus.`, {
        title: 'Terhapus',
        variant: 'success',
      });
    }
  };

  const handleOpenPrintLabel = (kitab: Kitab) => {
    setLabelQrUrl('');
    setLabelQuantity(1);
    setSelectedLabelFormat(normalizeFormatLabelKitab(pengaturan.formatLabelKitab));
    setSelectedLabelKitab(kitab);
  };

  useEffect(() => {
    setSelectedLabelFormat(normalizeFormatLabelKitab(pengaturan.formatLabelKitab));
  }, [pengaturan.formatLabelKitab]);

  useEffect(() => {
    if (!selectedLabelKitab) {
      setLabelQrUrl('');
      return;
    }

    let cancelled = false;
    QRCode.toDataURL(selectedLabelKitab.kode, { width: 240, margin: 1, errorCorrectionLevel: 'M' }, (err, url) => {
      if (!cancelled && !err && url) {
        setLabelQrUrl(url);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [selectedLabelKitab]);

  const handlePrintLabel = () => {
    if (!selectedLabelKitab || !labelQrUrl) return;
    sound.playBeep();
    window.print();
  };

  const sortedKitab = React.useMemo(() => {
    const filtered = kitabList.filter((k) => {
      if (!deferredSearchQuery.trim()) return true;
      const q = deferredSearchQuery.toLowerCase();
      return (
        k.nama.toLowerCase().includes(q) ||
        k.kode.toLowerCase().includes(q) ||
        k.jilid.toLowerCase().includes(q) ||
        k.cetakan.toLowerCase().includes(q) ||
        k.kategori.toLowerCase().includes(q) ||
        (k.rak && k.rak.toLowerCase().includes(q))
      );
    });

    return sortKitabList(filtered, sortField, sortOrder);
  }, [kitabList, deferredSearchQuery, sortField, sortOrder]);

  const totalPages = Math.max(1, Math.ceil(sortedKitab.length / pageSize));
  const activePage = Math.min(currentPage, totalPages);
  const pageStartIndex = (activePage - 1) * pageSize;
  const pageItems = React.useMemo(
    () => sortedKitab.slice(pageStartIndex, pageStartIndex + pageSize),
    [sortedKitab, pageStartIndex, pageSize]
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [deferredSearchQuery, sortField, sortOrder, pageSize]);

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  const handlePageChange = (nextPage: number) => {
    setCurrentPage(nextPage);
    tableTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const activeLabelPreset = getLabelKitabPreset(selectedLabelFormat);

  const renderLabelCard = (kitab: Kitab, key?: number, isForPrint: boolean = false) => {
    const metaText = [kitab.jilid, kitab.cetakan].filter(Boolean).join(' • ');
    const preset = activeLabelPreset;
    const isThermalSmall = preset.id === 'thermal-40x30';
    const isThermal50 = preset.id === 'thermal-50x30';
    const isThermal58Strip = preset.id === 'thermal-58mm';
    const isTomJerry103 = preset.id === 'tj-103';
    const isThermal60 = preset.id === 'thermal-60x40';

    // Horizontal compact layout ideal for Tom & Jerry 103, thermal 40x30, 50x30, and 58mm strip
    const useHorizontalLayout = isThermalSmall || isThermal50 || isTomJerry103 || isThermal58Strip;

    // Physical millimeter sizing guarantees 1:1 WYSIWYG printout on Indonesian label sheets & rolls
    const scaleFactor = isForPrint ? 1 : isThermalSmall ? 1.25 : 1.05;
    const cardWidth = isForPrint ? `${preset.widthMm}mm` : `${Math.round(preset.widthMm * 3.78 * scaleFactor)}px`;
    const cardHeight = isForPrint ? `${preset.heightMm}mm` : `${Math.round(preset.heightMm * 3.78 * scaleFactor)}px`;
    const qrBoxSize = isForPrint ? `${preset.qrSizeMm}mm` : `${Math.round(preset.qrSizeMm * 3.78 * scaleFactor)}px`;

    if (useHorizontalLayout) {
      return (
        <div
          key={key}
          className={`book-label-card bg-white text-stone-900 overflow-hidden flex items-center gap-2 ${
            isForPrint
              ? isThermal58Strip || preset.isSheetGrid
                ? 'border border-dashed border-stone-500 rounded-sm'
                : 'border border-transparent'
              : 'rounded-lg border-2 border-dashed border-stone-400 shadow-md'
          }`}
          style={{
            width: cardWidth,
            height: cardHeight,
            padding: isThermalSmall ? '1.8mm' : '2.2mm',
            boxSizing: 'border-box',
          }}
        >
          {/* QR Left */}
          <div
            className="shrink-0 flex items-center justify-center bg-white border border-stone-300"
            style={{ width: qrBoxSize, height: qrBoxSize, padding: '0.6mm' }}
          >
            {labelQrUrl ? (
              <img
                src={labelQrUrl}
                alt={`QR ${kitab.kode}`}
                className="w-full h-full object-contain"
              />
            ) : (
              <span className="text-[8px] text-stone-400">QR</span>
            )}
          </div>

          {/* Info Right */}
          <div className="flex-1 min-w-0 h-full flex flex-col justify-between text-left py-0.5">
            <div>
              <div
                className="font-bold uppercase tracking-wide text-emerald-900 truncate"
                style={{ fontSize: isThermalSmall ? '6.5px' : '7.5px', lineHeight: 1.15 }}
              >
                {pengaturan.namaMadrasah}
              </div>
              <h4
                className="font-extrabold text-stone-950 line-clamp-2 mt-0.5"
                style={{
                  fontSize: isThermalSmall ? '8px' : isTomJerry103 ? '9.5px' : '8.5px',
                  lineHeight: 1.15,
                }}
              >
                {kitab.nama}
              </h4>
              {metaText && (
                <p
                  className="text-stone-600 truncate mt-0.5"
                  style={{ fontSize: isThermalSmall ? '6.5px' : '7.5px', lineHeight: 1.15 }}
                >
                  {metaText}
                </p>
              )}
            </div>

            <div className="flex items-center justify-between gap-1 border-t border-stone-300 pt-0.5">
              <span
                className="font-mono font-black text-emerald-900 tracking-tight truncate"
                style={{ fontSize: isThermalSmall ? '8.5px' : '9.5px' }}
              >
                [{kitab.kode}]
              </span>
              {kitab.rak && (
                <span
                  className="text-stone-600 font-semibold truncate shrink-0"
                  style={{ fontSize: isThermalSmall ? '6.5px' : '7.5px' }}
                >
                  {kitab.rak}
                </span>
              )}
            </div>
          </div>
        </div>
      );
    }

    // Spacious balanced layout for A4 Grid (64x42 mm) & Thermal 60x40 mm
    return (
      <div
        key={key}
        className={`book-label-card bg-white text-stone-900 overflow-hidden flex flex-col justify-between ${
          isForPrint
            ? preset.isSheetGrid
              ? 'border border-dashed border-stone-500 rounded-sm'
              : 'border border-transparent'
            : 'rounded-xl border-2 border-dashed border-stone-400 shadow-md'
        }`}
        style={{
          width: cardWidth,
          height: cardHeight,
          padding: isThermal60 ? '2.5mm' : '2.8mm',
          boxSizing: 'border-box',
        }}
      >
        {/* Top Header */}
        <div className="border-b border-stone-300 pb-0.5 flex items-center justify-between gap-1">
          <span
            className="font-black tracking-wider text-emerald-900 uppercase truncate"
            style={{ fontSize: isThermal60 ? '7.5px' : '8px' }}
          >
            {pengaturan.namaMadrasah}
          </span>
          {kitab.rak && (
            <span
              className="font-bold text-stone-600 shrink-0 truncate max-w-[40%]"
              style={{ fontSize: '7.5px' }}
            >
              {kitab.rak}
            </span>
          )}
        </div>

        {/* Center Body: QR + Kitab Detail */}
        <div className="flex items-center gap-2 my-auto py-0.5 min-h-0">
          <div
            className="shrink-0 flex items-center justify-center bg-white border border-stone-300"
            style={{ width: qrBoxSize, height: qrBoxSize, padding: '0.8mm' }}
          >
            {labelQrUrl ? (
              <img
                src={labelQrUrl}
                alt={`QR ${kitab.kode}`}
                className="w-full h-full object-contain"
              />
            ) : (
              <span className="text-[8px] text-stone-400">QR</span>
            )}
          </div>
          <div className="flex-1 min-w-0 text-left">
            <h4
              className="font-extrabold text-stone-950 line-clamp-2"
              style={{ fontSize: isThermal60 ? '9.5px' : '10px', lineHeight: 1.2 }}
            >
              {kitab.nama}
            </h4>
            {metaText && (
              <p
                className="text-stone-600 truncate mt-0.5"
                style={{ fontSize: '8px', lineHeight: 1.2 }}
              >
                {metaText}
              </p>
            )}
            {kitab.kategori && (
              <p className="text-stone-500 truncate" style={{ fontSize: '7.5px' }}>
                {kitab.kategori}
              </p>
            )}
          </div>
        </div>

        {/* Bottom Code Strip */}
        <div className="border-t border-dashed border-stone-400 pt-0.5 flex items-center justify-center">
          <span
            className="font-mono font-black text-emerald-900 tracking-wider"
            style={{ fontSize: isThermal60 ? '10.5px' : '11px' }}
          >
            [{kitab.kode}]
          </span>
        </div>
      </div>
    );
  };

  return (
    <>
      <div className={selectedLabelKitab ? 'space-y-6 no-print' : 'space-y-6'}>
      {/* Top Banner */}
      <div className="glass-card p-4 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-stone-900 tabular-nums">
            Database Kitab <span className="text-emerald-700 font-semibold">· {kitabList.length} Judul</span>
          </h2>
          <p className="text-xs text-stone-500 mt-0.5">
            Inventaris kitab: kode, judul, jilid, cetakan, dan stok sirkulasi.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
          <button
            onClick={downloadKitabTemplate}
            className="min-h-[40px] px-3 sm:px-3.5 py-2 rounded-xl border border-emerald-900/15 bg-white/75 hover:bg-white text-stone-700 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap"
            title="Unduh Contoh Format Template Excel Kitab"
          >
            <Download className="w-3.5 h-3.5 text-emerald-700" />
            <span>Template</span>
          </button>

          {userRole !== 'pemantau' && (
            <button
              onClick={onOpenImport}
              className="min-h-[40px] px-3 sm:px-3.5 py-2 rounded-xl border border-emerald-900/15 bg-white/75 hover:bg-white text-stone-800 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5 text-emerald-700" />
              <span>Impor</span>
            </button>
          )}

          <button
            onClick={exportKitabToExcel}
            className="min-h-[40px] px-3 sm:px-3.5 py-2 rounded-xl border border-emerald-700/20 bg-emerald-50/80 hover:bg-emerald-100 text-emerald-900 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
            <span>Ekspor</span>
          </button>

          {userRole !== 'pemantau' && (
            <button
              onClick={openAddModal}
              className="col-span-2 sm:col-span-1 min-h-[40px] px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition active:scale-95 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Kitab</span>
            </button>
          )}
        </div>
      </div>

      {/* Search & Sort Bar */}
      <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3">
        <div className="relative w-full sm:max-w-md">
          <Search className="w-4 h-4 absolute left-3.5 top-2.5 text-stone-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari judul kitab, kode, jilid, cetakan, atau rak..."
            className="w-full pl-9 pr-3 py-2 text-xs glass-input"
          />
        </div>
        <div className="flex items-center justify-between sm:justify-end gap-2">
          <div className="flex items-center gap-1.5 flex-1 sm:flex-initial">
            <select
              value={sortField}
              onChange={(e) => setSortField(e.target.value as KitabSortField)}
              aria-label="Urutkan kitab berdasarkan"
              className="flex-1 sm:flex-initial px-2.5 py-2 text-xs font-semibold glass-input cursor-pointer"
            >
              {KITAB_SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  Urut: {opt.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
              className="min-h-[34px] px-2.5 py-1.5 rounded-xl border border-emerald-900/15 bg-white/80 hover:bg-white text-stone-700 text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
              title={sortOrder === 'asc' ? 'Urutan Naik (A-Z / Kecil-Besar)' : 'Urutan Turun (Z-A / Besar-Kecil)'}
            >
              {sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-emerald-700" /> : <ArrowDown className="w-3.5 h-3.5 text-emerald-700" />}
              <span>{sortOrder === 'asc' ? 'A-Z' : 'Z-A'}</span>
            </button>
          </div>
          <span className="text-xs text-stone-500 hidden lg:inline tabular-nums whitespace-nowrap">
            {sortedKitab.length} kitab
          </span>
        </div>
      </div>

      {/* Kitab Table (Desktop/Tablet) & Card List (Mobile) */}
      <div
        ref={tableTopRef}
        className="glass-card overflow-hidden scroll-mt-20"
      >
        {/* Mobile Cards */}
        <div className="md:hidden divide-y divide-stone-100">
          {sortedKitab.length === 0 ? (
            <div className="py-12 px-4 text-center text-xs text-stone-400">
              Tidak ditemukan kitab yang sesuai pencarian.
            </div>
          ) : (
            pageItems.map((kitab) => {
              const isAvailable = kitab.stokTersedia > 0;
              const meta = [kitab.jilid, kitab.cetakan, kitab.kategori, kitab.rak].filter(Boolean).join(' · ');
              return (
                <div key={kitab.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono text-[11px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 inline-block">
                        {kitab.kode}
                      </span>
                      <h3 className="font-bold text-stone-900 text-sm mt-1 leading-snug">
                        {kitab.nama}
                      </h3>
                      {kitab.namaArab && (
                        <div className="font-arabic text-stone-500 text-sm mt-0.5">
                          {kitab.namaArab}
                        </div>
                      )}
                      {meta && <div className="text-xs text-stone-500 mt-1">{meta}</div>}
                    </div>
                    <span
                      className={`shrink-0 px-2.5 py-1 rounded-full text-xs font-bold tabular-nums ${
                        isAvailable
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-red-100 text-red-800'
                      }`}
                    >
                      Stok: {kitab.stokTersedia}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      onClick={() => handleOpenPrintLabel(kitab)}
                      className="flex-1 min-h-[38px] px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-xl text-xs font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <QrCode className="w-3.5 h-3.5 text-stone-600" />
                      <span>Label QR</span>
                    </button>
                    {userRole !== 'pemantau' && (
                      <>
                        <button
                          onClick={() => openEditModal(kitab)}
                          className="min-h-[38px] px-3 py-1.5 border border-stone-300 hover:bg-stone-100 rounded-xl text-stone-600 text-xs font-semibold transition flex items-center justify-center gap-1 cursor-pointer"
                          title="Edit Kitab"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          onClick={() => handleDeleteKitab(kitab.id, kitab.nama)}
                          className="min-h-[38px] min-w-[38px] p-2 border border-stone-300 hover:bg-red-50 hover:text-red-700 rounded-xl text-stone-500 transition flex items-center justify-center cursor-pointer"
                          title="Hapus Kitab"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop & Tablet Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs tabular-nums">
            <thead className="bg-emerald-950/[0.03] border-b border-emerald-900/10 text-stone-600 font-semibold text-[11px] select-none">
              <tr>
                <th
                  onClick={() => handleSort('kode')}
                  className="py-3.5 px-4 cursor-pointer hover:bg-stone-100 transition group"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Kode Kitab</span>
                    {renderSortIndicator('kode')}
                  </div>
                </th>
                <th
                  onClick={() => handleSort('nama')}
                  className="py-3.5 px-4 cursor-pointer hover:bg-stone-100 transition group"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Nama & Judul Kitab</span>
                    {renderSortIndicator('nama')}
                  </div>
                </th>
                <th
                  onClick={() => handleSort('jilid')}
                  className="py-3.5 px-4 cursor-pointer hover:bg-stone-100 transition group"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Jilid</span>
                    {renderSortIndicator('jilid')}
                  </div>
                </th>
                <th
                  onClick={() => handleSort('cetakan')}
                  className="py-3.5 px-4 cursor-pointer hover:bg-stone-100 transition group"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Cetakan / Penerbit</span>
                    {renderSortIndicator('cetakan')}
                  </div>
                </th>
                <th
                  onClick={() => handleSort('kategori')}
                  className="py-3.5 px-4 cursor-pointer hover:bg-stone-100 transition group"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Fan Ilmu & Rak</span>
                    {renderSortIndicator('kategori')}
                  </div>
                </th>
                <th
                  onClick={() => handleSort('stokTersedia')}
                  className="py-3.5 px-4 text-center cursor-pointer hover:bg-stone-100 transition group"
                >
                  <div className="flex items-center justify-center gap-1.5">
                    <span>Stok</span>
                    {renderSortIndicator('stokTersedia')}
                  </div>
                </th>
                <th className="py-3.5 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {sortedKitab.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-stone-400">
                    Tidak ditemukan kitab yang sesuai pencarian.
                  </td>
                </tr>
              ) : (
                pageItems.map((kitab) => {
                  const isAvailable = kitab.stokTersedia > 0;

                  return (
                    <tr key={kitab.id} className="hover:bg-stone-50/70 transition">
                      <td className="py-3.5 px-4 font-mono font-bold text-emerald-800 text-xs">
                        <span className="bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          {kitab.kode}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-bold text-stone-900 text-xs">{kitab.nama}</div>
                        {kitab.namaArab && (
                          <div className="font-arabic text-stone-500 text-sm mt-0.5">
                            {kitab.namaArab}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="px-2 py-0.5 rounded-md bg-stone-100 font-medium text-stone-700">
                          {kitab.jilid}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-stone-700 font-medium">
                        {kitab.cetakan}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-medium text-stone-800">{kitab.kategori}</div>
                        {kitab.rak && (
                          <span className="text-[10px] text-stone-500 block">{kitab.rak}</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-full text-xs font-bold ${
                            isAvailable
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {kitab.stokTersedia}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleOpenPrintLabel(kitab)}
                            className="px-2.5 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg text-xs font-semibold transition flex items-center gap-1 cursor-pointer"
                            title="Cetak Barcode / Label Kitab"
                          >
                            <QrCode className="w-3.5 h-3.5 text-stone-600" />
                            <span>Label</span>
                          </button>
                          {userRole !== 'pemantau' && (
                            <>
                              <button
                                onClick={() => openEditModal(kitab)}
                                className="p-1.5 border border-stone-300 hover:bg-stone-100 rounded-lg text-stone-600 transition cursor-pointer"
                                title="Edit Kitab"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteKitab(kitab.id, kitab.nama)}
                                className="p-1.5 border border-stone-300 hover:bg-red-50 hover:text-red-700 rounded-lg text-stone-400 transition cursor-pointer"
                                title="Hapus Kitab"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          page={activePage}
          pageSize={pageSize}
          totalItems={sortedKitab.length}
          onPageChange={handlePageChange}
          onPageSizeChange={setPageSize}
          itemLabel="kitab"
        />
      </div>
      </div>

      {/* Add / Edit Kitab Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-emerald-950/55 backdrop-blur-sm p-4 overflow-y-auto no-print">
          <div className="w-full max-w-lg glass-modal overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-emerald-900/10 bg-emerald-950/[0.03]">
              <h3 className="text-base font-bold text-stone-900">
                {editingKitab ? 'Edit Data Kitab' : 'Tambah Kitab Baru'}
              </h3>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-200 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveKitab} className="p-4 sm:p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Kode Kitab *</label>
                  <input
                    type="text"
                    required
                    value={formKode}
                    onChange={(e) => setFormKode(e.target.value)}
                    placeholder="Contoh: FQ-01, FM-01"
                    className="w-full px-3.5 py-2 text-xs font-mono uppercase border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 bg-stone-50"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Jilid *</label>
                  <input
                    type="text"
                    required
                    value={formJilid}
                    onChange={(e) => setFormJilid(e.target.value)}
                    placeholder="Contoh: Jilid 1, Lengkap"
                    className="w-full px-3.5 py-2 text-xs border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 bg-stone-50"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">Nama / Judul Kitab *</label>
                <input
                  type="text"
                  required
                  value={formNama}
                  onChange={(e) => setFormNama(e.target.value)}
                  placeholder="Contoh: Fathul Qorib Al-Mujib"
                  className="w-full px-3.5 py-2 text-xs border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 bg-stone-50"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Nama Kitab Bahasa Arab (Opsional)
                </label>
                <input
                  type="text"
                  value={formNamaArab}
                  onChange={(e) => setFormNamaArab(e.target.value)}
                  placeholder="Contoh: فتح القريب المجيب"
                  className="w-full px-3.5 py-2 text-sm font-arabic border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 bg-stone-50 text-right"
                  dir="rtl"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Cetakan / Penerbit (Opsional)
                  </label>
                  <input
                    type="text"
                    value={formCetakan}
                    onChange={(e) => setFormCetakan(e.target.value)}
                    placeholder="Kosongkan jika tidak perlu (opsional)"
                    className="w-full px-3.5 py-2 text-xs border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 bg-stone-50"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Kategori Keilmuan</label>
                  <select
                    value={formKategori}
                    onChange={(e) => setFormKategori(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 bg-stone-50"
                  >
                    <option value="Fiqih">Fiqih</option>
                    <option value="Nahwu / Sharaf">Nahwu / Sharaf</option>
                    <option value="Hadits">Hadits</option>
                    <option value="Tafsir Al-Qur’an">Tafsir Al-Qur’an</option>
                    <option value="Tasawwuf & Akhlaq">Tasawwuf & Akhlaq</option>
                    <option value="Tauhid & Aqidah">Tauhid & Aqidah</option>
                    <option value="Tarikh & Sirah">Tarikh & Sirah</option>
                    <option value="Lainnya">Lainnya</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Jumlah Stok *</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={formTotalStok}
                    onChange={(e) => setFormTotalStok(Math.max(0, Number(e.target.value)))}
                    className="w-full px-3.5 py-2 text-xs border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 bg-stone-50"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Lokasi Rak Kitab</label>
                  <input
                    type="text"
                    value={formRak}
                    onChange={(e) => setFormRak(e.target.value)}
                    placeholder="Contoh: Rak A-01 (Fiqih)"
                    className="w-full px-3.5 py-2 text-xs border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 bg-stone-50"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-stone-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-stone-300 text-stone-700 text-xs font-semibold hover:bg-stone-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold shadow-md transition active:scale-95 cursor-pointer"
                >
                  Simpan Data Kitab
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Print Barcode / QR Label Modal (Screen Preview) */}
      {selectedLabelKitab && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto no-print">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl border border-stone-200 overflow-hidden flex flex-col max-h-[92vh]">
            <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-stone-100 bg-stone-50 shrink-0">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-stone-900 truncate">Cetak Label QR Kitab</h3>
                <p className="text-[11px] text-stone-500 truncate">{activeLabelPreset.dimensionsLabel}</p>
              </div>
              <button
                onClick={() => setSelectedLabelKitab(null)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-200 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 bg-stone-100 flex flex-col items-center overflow-y-auto flex-1 space-y-4">
              {/* Indonesian Label Paper Selector */}
              <div className="w-full bg-white p-3 rounded-xl border border-stone-200 space-y-1.5">
                <label className="block text-[11px] font-bold text-stone-700">
                  Ukuran Kertas / Stiker Label Indonesia
                </label>
                <select
                  value={selectedLabelFormat}
                  onChange={(e) => {
                    sound.playBeep();
                    setSelectedLabelFormat(e.target.value as FormatLabelKitab);
                  }}
                  className="w-full px-3 py-2 text-xs font-semibold border border-stone-300 rounded-lg bg-stone-50 focus:outline-none focus:ring-2 focus:ring-emerald-600 text-stone-900"
                >
                  {LABEL_KITAB_PRESETS.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {preset.label}
                    </option>
                  ))}
                </select>
                <p className="text-[10.5px] text-stone-500 leading-snug">
                  {activeLabelPreset.printerTypes}
                </p>
              </div>

              {/* Proportional Preview */}
              <div className="w-full flex flex-col items-center justify-center py-2">
                {renderLabelCard(selectedLabelKitab, undefined, false)}
                <span className="mt-2 text-[10px] font-mono text-stone-500">
                  Ukuran asli cetak: {activeLabelPreset.widthMm} × {activeLabelPreset.heightMm} mm
                </span>
              </div>

              {/* Quantity Stepper & Quick Presets */}
              <div className="w-full bg-white px-3.5 py-2.5 rounded-xl border border-stone-200 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-stone-700">Jumlah Cetak Label</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setLabelQuantity((q) => Math.max(1, q - 1))}
                      className="w-7 h-7 rounded-lg border border-stone-300 bg-stone-50 hover:bg-stone-100 font-bold text-sm text-stone-700 cursor-pointer"
                    >
                      -
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={60}
                      value={labelQuantity}
                      onChange={(e) =>
                        setLabelQuantity(Math.min(60, Math.max(1, Number(e.target.value) || 1)))
                      }
                      className="w-12 text-center text-xs font-bold tabular-nums text-stone-900 border border-stone-300 rounded-lg py-1"
                    />
                    <button
                      type="button"
                      onClick={() => setLabelQuantity((q) => Math.min(60, q + 1))}
                      className="w-7 h-7 rounded-lg border border-stone-300 bg-stone-50 hover:bg-stone-100 font-bold text-sm text-stone-700 cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-stone-100">
                  <span className="text-[10px] text-stone-500">Cepat:</span>
                  <div className="flex items-center gap-1.5">
                    {[1, 6, 12, 18].map((qty) => (
                      <button
                        key={qty}
                        type="button"
                        onClick={() => setLabelQuantity(qty)}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition cursor-pointer ${
                          labelQuantity === qty
                            ? 'bg-emerald-800 text-white'
                            : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                        }`}
                      >
                        {qty}x
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <p className="text-[11px] text-stone-500 text-center leading-snug">
                {activeLabelPreset.description}
              </p>
            </div>

            <div className="p-3.5 sm:p-4 bg-stone-50 border-t border-stone-200 flex gap-2 shrink-0">
              <button
                onClick={() => setSelectedLabelKitab(null)}
                className="flex-1 py-2 rounded-xl border border-stone-300 text-xs font-semibold text-stone-700 hover:bg-stone-100 cursor-pointer"
              >
                Tutup
              </button>
              <button
                onClick={handlePrintLabel}
                disabled={!labelQrUrl}
                className="flex-1 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 disabled:opacity-50 text-xs font-bold text-white shadow-sm flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Cetak {labelQuantity} Label</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dedicated Printable QR Label Output (outside .no-print modal overlay) */}
      {selectedLabelKitab && (
        <div
          id="book-label-printable"
          data-label-format={selectedLabelFormat}
          className="print-only"
        >
          <div className="book-label-grid">
            {Array.from({ length: labelQuantity }, (_, idx) =>
              renderLabelCard(selectedLabelKitab, idx, true)
            )}
          </div>
        </div>
      )}
    </>
  );
};
