import React, { useState, useEffect, useRef, useDeferredValue } from 'react';
import { Kitab, PengaturanMadrasah, UserRole } from '../types';
import { saveKitabList, exportKitabToExcel, downloadKitabTemplate } from '../lib/storage';
import { askConfirm, showAlert } from '../lib/dialogs';
import { Pagination } from '../components/Pagination';
import { sound } from '../lib/audio';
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

  // Sorting state
  type KitabSortField = 'kode' | 'nama' | 'jilid' | 'cetakan' | 'kategori' | 'stokTersedia' | 'rak';
  const [sortField, setSortField] = useState<KitabSortField>('nama');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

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
    setSelectedLabelKitab(kitab);
  };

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
    let list = kitabList.filter((k) => {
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

    list.sort((a, b) => {
      let valA: any = a[sortField];
      let valB: any = b[sortField];

      if (sortField === 'stokTersedia') {
        valA = a.stokTersedia;
        valB = b.stokTersedia;
      } else {
        valA = String(valA || '').toLowerCase();
        valB = String(valB || '').toLowerCase();
      }

      if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
      if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });

    return list;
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

  const renderLabelCard = (kitab: Kitab, key?: number) => {
    const metaText = [kitab.jilid, kitab.cetakan].filter(Boolean).join(' • ');
    return (
      <div
        key={key}
        className="book-label-card w-64 bg-white p-4 rounded-xl border-2 border-dashed border-stone-400 text-center shadow-md text-stone-900"
      >
        <span className="text-[10px] font-bold tracking-wider text-emerald-900 uppercase block">
          {pengaturan.namaMadrasah}
        </span>
        <h4 className="font-extrabold text-xs mt-1 leading-snug">{kitab.nama}</h4>
        {metaText && <p className="text-[10px] text-stone-500 mt-0.5">{metaText}</p>}

        {labelQrUrl ? (
          <div className="my-2 flex justify-center">
            <img src={labelQrUrl} alt={`QR ${kitab.kode}`} className="w-24 h-24 border border-stone-300 p-1 bg-white" />
          </div>
        ) : (
          <div className="my-2 h-24 flex items-center justify-center text-[10px] text-stone-400">
            Menyiapkan QR...
          </div>
        )}

        <div className="font-mono text-sm font-black text-emerald-800 tracking-wider">
          [{kitab.kode}]
        </div>
        {kitab.rak && <div className="text-[9px] text-stone-500 mt-1">{kitab.rak}</div>}
      </div>
    );
  };

  return (
    <>
      <div className={selectedLabelKitab ? 'space-y-6 no-print' : 'space-y-6'}>
      {/* Top Banner */}
      <div className="glass-card p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-stone-900 tabular-nums">
            Database Kitab <span className="text-emerald-700 font-semibold">· {kitabList.length} Judul</span>
          </h2>
          <p className="text-xs text-stone-500 mt-0.5">
            Inventaris kitab: kode, judul, jilid, cetakan, dan stok sirkulasi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={downloadKitabTemplate}
            className="px-3.5 py-2 rounded-xl border border-emerald-900/15 bg-white/75 hover:bg-white text-stone-700 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
            title="Unduh Contoh Format Template Excel Kitab"
          >
            <Download className="w-3.5 h-3.5 text-emerald-700" />
            <span>Template</span>
          </button>

          {userRole !== 'pemantau' && (
            <button
              onClick={onOpenImport}
              className="px-3.5 py-2 rounded-xl border border-emerald-900/15 bg-white/75 hover:bg-white text-stone-800 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5 text-emerald-700" />
              <span>Impor</span>
            </button>
          )}

          <button
            onClick={exportKitabToExcel}
            className="px-3.5 py-2 rounded-xl border border-emerald-700/20 bg-emerald-50/80 hover:bg-emerald-100 text-emerald-900 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
            <span>Ekspor</span>
          </button>

          {userRole !== 'pemantau' && (
            <button
              onClick={openAddModal}
              className="px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition active:scale-95 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Kitab</span>
            </button>
          )}
        </div>
      </div>

      {/* Search Bar */}
      <div className="flex justify-between items-center gap-3">
        <div className="relative w-full max-w-md">
          <Search className="w-4 h-4 absolute left-3.5 top-2.5 text-stone-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari judul kitab, kode, jilid, cetakan, atau rak..."
            className="w-full pl-9 pr-3 py-2 text-xs glass-input"
          />
        </div>
        <span className="text-xs text-stone-500 hidden sm:inline tabular-nums">
          {sortedKitab.length} kitab ditemukan
        </span>
      </div>

      {/* Kitab Table */}
      <div
        ref={tableTopRef}
        className="glass-card overflow-hidden scroll-mt-20"
      >
        <div className="overflow-x-auto">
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

            <form onSubmit={handleSaveKitab} className="p-6 space-y-4">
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto no-print">
          <div className="w-full max-w-sm rounded-2xl bg-white shadow-2xl border border-stone-200 overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-stone-100 bg-stone-50">
              <h3 className="text-sm font-bold text-stone-900">Cetak Label QR Kitab</h3>
              <button
                onClick={() => setSelectedLabelKitab(null)}
                className="p-1 rounded-lg text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 bg-stone-100 flex flex-col items-center justify-center">
              {renderLabelCard(selectedLabelKitab)}

              <div className="mt-4 w-full max-w-64 flex items-center justify-between gap-3 bg-white px-3.5 py-2 rounded-xl border border-stone-200">
                <span className="text-xs font-semibold text-stone-700">Jumlah Cetak</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setLabelQuantity((q) => Math.max(1, q - 1))}
                    className="w-7 h-7 rounded-lg border border-stone-300 bg-stone-50 hover:bg-stone-100 font-bold text-sm text-stone-700 cursor-pointer"
                  >
                    -
                  </button>
                  <span className="w-7 text-center text-xs font-bold tabular-nums text-stone-900">
                    {labelQuantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setLabelQuantity((q) => Math.min(30, q + 1))}
                    className="w-7 h-7 rounded-lg border border-stone-300 bg-stone-50 hover:bg-stone-100 font-bold text-sm text-stone-700 cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>

              <p className="text-[11px] text-stone-500 mt-3 text-center">
                Dapat dicetak pada stiker thermal atau kertas label untuk ditempelkan pada punggung kitab.
              </p>
            </div>

            <div className="p-4 bg-stone-50 border-t border-stone-200 flex gap-2">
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
                <span>Cetak Label</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dedicated Printable QR Label Output (outside .no-print modal overlay) */}
      {selectedLabelKitab && (
        <div id="book-label-printable" className="print-only">
          <div className="book-label-grid">
            {Array.from({ length: labelQuantity }, (_, idx) => renderLabelCard(selectedLabelKitab, idx))}
          </div>
        </div>
      )}
    </>
  );
};
