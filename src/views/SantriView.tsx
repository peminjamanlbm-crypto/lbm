import React, { useState, useMemo, useEffect, useRef, useDeferredValue } from 'react';
import { PengaturanMadrasah, Santri, SantriSortField, SortOrder, UserRole } from '../types';
import { saveSantriList, exportSantriToExcel, downloadSantriTemplate } from '../lib/storage';
import { askConfirm, showAlert } from '../lib/dialogs';
import { Pagination } from '../components/Pagination';
import { SantriAvatar } from '../components/SantriAvatar';
import { sound } from '../lib/audio';
import {
  getDefaultSantriSort,
  SANTRI_SORT_OPTIONS,
  sortSantriList,
} from '../lib/sorting';
import {
  Users,
  Search,
  Plus,
  Edit2,
  Trash2,
  CreditCard,
  FileSpreadsheet,
  Upload,
  Download,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Camera,
  X,
} from 'lucide-react';

interface SantriViewProps {
  santriList: Santri[];
  pengaturan: PengaturanMadrasah;
  userRole?: UserRole;
  onShowSantriCard: (santri: Santri) => void;
  onOpenImport: () => void;
}

export const SantriView: React.FC<SantriViewProps> = ({
  santriList,
  pengaturan,
  userRole = 'admin',
  onShowSantriCard,
  onOpenImport,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingSantri, setEditingSantri] = useState<Santri | null>(null);

  // Sorting State (defaults from Admin Pengaturan: Nama Santri A->Z)
  const [sortField, setSortField] = useState<SantriSortField>(
    () => getDefaultSantriSort(pengaturan).field
  );
  const [sortOrder, setSortOrder] = useState<SortOrder>(
    () => getDefaultSantriSort(pengaturan).order
  );

  useEffect(() => {
    const nextDefault = getDefaultSantriSort(pengaturan);
    setSortField(nextDefault.field);
    setSortOrder(nextDefault.order);
  }, [pengaturan.sortSantriField, pengaturan.sortSantriOrder]);

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const tableTopRef = useRef<HTMLDivElement>(null);
  const deferredSearchQuery = useDeferredValue(searchQuery);

  // Form State (Dengan Foto Opsional & Tanpa HP)
  const [formNomor, setFormNomor] = useState<number>(1);
  const [formKK, setFormKK] = useState('');
  const [formNama, setFormNama] = useState('');
  const [formKelas, setFormKelas] = useState('1 Tsanawiyah (MHM)');
  const [formKamar, setFormKamar] = useState('Az-Zahra D-01');
  const [formFoto, setFormFoto] = useState<string>('');

  const showFotoAplikasi = pengaturan.tampilkanFotoAplikasi !== false;

  const handleSort = (field: SantriSortField) => {
    if (sortField === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  const openAddModal = () => {
    setEditingSantri(null);
    setFormNomor(santriList.length + 1);
    setFormKK('');
    setFormNama('');
    setFormKelas('1 Tsanawiyah (MHM)');
    setFormKamar('Az-Zahra D-01');
    setFormFoto('');
    setIsAddModalOpen(true);
  };

  const openEditModal = (santri: Santri, index: number) => {
    setEditingSantri(santri);
    setFormNomor(santri.nomor || index + 1);
    setFormKK(santri.kk);
    setFormNama(santri.nama);
    setFormKelas(santri.kelas);
    setFormKamar(santri.kamar);
    setFormFoto(santri.foto || '');
    setIsAddModalOpen(true);
  };

  const handleSantriFotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showAlert('File foto harus berupa gambar (JPG, PNG, WebP).', {
        title: 'Format Tidak Didukung',
        variant: 'warning',
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 280;
        let width = img.width;
        let height = img.height;

        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        if (dataUrl.length > 145000) {
          setFormFoto(canvas.toDataURL('image/jpeg', 0.6));
        } else {
          setFormFoto(dataUrl);
        }
        sound.playBeep();
      };
      img.src = String(event.target?.result || '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSaveSantri = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formKK.trim() || !formNama.trim()) {
      showAlert('Nomor KK dan Nama Santri wajib diisi.', {
        title: 'Data Belum Lengkap',
        variant: 'warning',
      });
      return;
    }

    if (editingSantri) {
      // Update
      const updated = santriList.map((s) =>
        s.id === editingSantri.id
          ? {
              ...s,
              nomor: Number(formNomor) || undefined,
              kk: formKK.trim(),
              nama: formNama.trim().toUpperCase(),
              kelas: formKelas.trim(),
              kamar: formKamar.trim(),
              foto: formFoto.trim() || undefined,
            }
          : s
      );
      saveSantriList(updated);
      sound.playBeep();
    } else {
      // Create
      const newSantri: Santri = {
        id: `s-${Date.now()}`,
        nomor: Number(formNomor) || santriList.length + 1,
        kk: formKK.trim(),
        nama: formNama.trim().toUpperCase(),
        kelas: formKelas.trim(),
        kamar: formKamar.trim(),
        foto: formFoto.trim() || undefined,
        status: 'aktif',
        tglDaftar: new Date().toISOString().split('T')[0],
      };
      saveSantriList([newSantri, ...santriList]);
      sound.playSuccess();
    }

    setIsAddModalOpen(false);
  };

  const handleDeleteSantri = async (id: string, nama: string) => {
    const confirmed = await askConfirm({
      title: 'Hapus Data Santri',
      message: `Data santri "${nama}" akan dihapus permanen dari daftar. Lanjutkan?`,
      confirmLabel: 'Ya, Hapus',
    });
    if (confirmed) {
      const updated = santriList.filter((s) => s.id !== id);
      saveSantriList(updated);
      sound.playBeep();
      showAlert(`Data santri "${nama}" berhasil dihapus.`, {
        title: 'Terhapus',
        variant: 'success',
      });
    }
  };

  // Filtered and Sorted Santri
  const processedSantri = useMemo(() => {
    const filtered = santriList.filter((s) => {
      if (!deferredSearchQuery.trim()) return true;
      const q = deferredSearchQuery.toLowerCase();
      return (
        s.nama.toLowerCase().includes(q) ||
        s.kk.includes(q) ||
        s.kamar.toLowerCase().includes(q) ||
        s.kelas.toLowerCase().includes(q)
      );
    });

    return sortSantriList(filtered, sortField, sortOrder);
  }, [santriList, deferredSearchQuery, sortField, sortOrder]);

  const totalPages = Math.max(1, Math.ceil(processedSantri.length / pageSize));
  const activePage = Math.min(currentPage, totalPages);
  const pageStartIndex = (activePage - 1) * pageSize;
  const pageItems = useMemo(
    () => processedSantri.slice(pageStartIndex, pageStartIndex + pageSize),
    [processedSantri, pageStartIndex, pageSize]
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

  const renderSortIndicator = (field: SantriSortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-3 h-3 text-stone-400 opacity-60 group-hover:opacity-100 transition" />;
    }
    return sortOrder === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-emerald-700 font-bold" />
    ) : (
      <ArrowDown className="w-3 h-3 text-emerald-700 font-bold" />
    );
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="glass-card p-4 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-stone-900 tabular-nums">
            Database Santriwati <span className="text-emerald-700 font-semibold">· {santriList.length} Santriwati</span>
          </h2>
          <p className="text-xs text-stone-500 mt-0.5">
            Nomor urut, foto opsional, nama santriwati, kelas, kamar, dan nomor KK (berbasis QR Code kartu).
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
          <button
            onClick={downloadSantriTemplate}
            className="min-h-[40px] px-3 sm:px-3.5 py-2 rounded-xl border border-emerald-900/15 bg-white/75 hover:bg-white text-stone-700 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap"
            title="Unduh Contoh Format Template Excel untuk diisi massal"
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
            onClick={exportSantriToExcel}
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
              <span>Tambah Santriwati</span>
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
            placeholder="Cari nama, nomor KK, kelas, atau kamar..."
            className="w-full pl-9 pr-3 py-2 text-xs glass-input"
          />
        </div>
        <div className="flex items-center justify-between sm:justify-end gap-2">
          <div className="flex items-center gap-1.5 flex-1 sm:flex-initial">
            <select
              value={sortField}
              onChange={(e) => setSortField(e.target.value as SantriSortField)}
              aria-label="Urutkan santri berdasarkan"
              className="flex-1 sm:flex-initial px-2.5 py-2 text-xs font-semibold glass-input cursor-pointer"
            >
              {SANTRI_SORT_OPTIONS.map((opt) => (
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
            {processedSantri.length} santri
          </span>
        </div>
      </div>

      {/* Santri Table (Desktop/Tablet) & Card List (Mobile) */}
      <div
        ref={tableTopRef}
        className="glass-card overflow-hidden scroll-mt-20"
      >
        {/* Mobile Cards */}
        <div className="md:hidden divide-y divide-stone-100">
          {processedSantri.length === 0 ? (
            <div className="py-12 px-4 text-center text-xs text-stone-400">
              Tidak ditemukan santri yang sesuai pencarian.
            </div>
          ) : (
            pageItems.map((santri, idx) => {
              const globalIndex = pageStartIndex + idx;
              return (
                <div key={santri.id} className="p-4 space-y-2.5">
                  <div className="flex items-start gap-3">
                    {showFotoAplikasi && (
                      <SantriAvatar
                        foto={santri.foto}
                        nama={santri.nama}
                        className="w-11 h-13 shrink-0"
                        variant="portrait"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-bold text-stone-500 tabular-nums">
                          #{santri.nomor || globalIndex + 1}
                        </span>
                        <h3 className="font-extrabold text-stone-900 text-sm leading-snug truncate">
                          {santri.nama}
                        </h3>
                      </div>
                      <div className="text-xs text-stone-600 mt-0.5">
                        {santri.kelas} · <span className="font-semibold text-emerald-900">{santri.kamar}</span>
                      </div>
                      <div className="font-mono text-[11px] font-bold text-emerald-800 mt-1">
                        KK: {santri.kk}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      onClick={() => onShowSantriCard(santri)}
                      className="flex-1 min-h-[38px] px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 rounded-xl text-xs font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>Kartu QR</span>
                    </button>
                    {userRole !== 'pemantau' && (
                      <>
                        <button
                          onClick={() => openEditModal(santri, globalIndex)}
                          className="min-h-[38px] min-w-[38px] px-3 py-1.5 border border-stone-300 hover:bg-stone-100 rounded-xl text-stone-600 text-xs font-semibold transition flex items-center justify-center gap-1 cursor-pointer"
                          title="Edit Data Santri"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          onClick={() => handleDeleteSantri(santri.id, santri.nama)}
                          className="min-h-[38px] min-w-[38px] p-2 border border-stone-300 hover:bg-red-50 hover:text-red-700 rounded-xl text-stone-500 transition flex items-center justify-center cursor-pointer"
                          title="Hapus Santri"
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
                {/* No Header */}
                <th
                  onClick={() => handleSort('nomor')}
                  className="py-3.5 px-4 cursor-pointer hover:bg-stone-100 transition group"
                >
                  <div className="flex items-center gap-1.5">
                    <span>No</span>
                    {renderSortIndicator('nomor')}
                  </div>
                </th>

                {/* Nama Header */}
                <th
                  onClick={() => handleSort('nama')}
                  className="py-3.5 px-4 cursor-pointer hover:bg-stone-100 transition group"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Nama Santriwati</span>
                    {renderSortIndicator('nama')}
                  </div>
                </th>

                {/* KK Header */}
                <th
                  onClick={() => handleSort('kk')}
                  className="py-3.5 px-4 cursor-pointer hover:bg-stone-100 transition group"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Nomor KK (Scan QR)</span>
                    {renderSortIndicator('kk')}
                  </div>
                </th>

                {/* Kelas Header */}
                <th
                  onClick={() => handleSort('kelas')}
                  className="py-3.5 px-4 cursor-pointer hover:bg-stone-100 transition group"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Kelas Madrasah</span>
                    {renderSortIndicator('kelas')}
                  </div>
                </th>

                {/* Kamar Header */}
                <th
                  onClick={() => handleSort('kamar')}
                  className="py-3.5 px-4 cursor-pointer hover:bg-stone-100 transition group"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Kamar Asrama</span>
                    {renderSortIndicator('kamar')}
                  </div>
                </th>

                <th className="py-3.5 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {processedSantri.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-stone-400">
                    Tidak ditemukan santriwati yang sesuai pencarian.
                  </td>
                </tr>
              ) : (
                pageItems.map((santri, idx) => {
                  const globalIndex = pageStartIndex + idx;
                  return (
                  <tr key={santri.id} className="hover:bg-stone-50/70 transition">
                    {/* Nomor Urut */}
                    <td className="py-3.5 px-4">
                      <span className="w-7 h-7 rounded-lg bg-stone-100 text-stone-800 font-mono font-bold text-xs flex items-center justify-center border border-stone-200">
                        {santri.nomor || globalIndex + 1}
                      </span>
                    </td>

                    {/* Nama Santriwati (Dengan Foto/Placeholder bila diaktifkan Admin) */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        {showFotoAplikasi && (
                          <SantriAvatar
                            foto={santri.foto}
                            nama={santri.nama}
                            className="w-8 h-9 shrink-0"
                            variant="portrait"
                          />
                        )}
                        <div className="font-extrabold text-stone-900 text-xs tracking-tight">
                          {santri.nama}
                        </div>
                      </div>
                    </td>

                    {/* Nomor KK */}
                    <td className="py-3.5 px-4 font-mono font-bold text-emerald-800 text-xs">
                      <span className="bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                        {santri.kk}
                      </span>
                    </td>

                    {/* Kelas */}
                    <td className="py-3.5 px-4">
                      <span className="px-2.5 py-1 rounded-md bg-stone-100 font-semibold text-stone-700">
                        {santri.kelas}
                      </span>
                    </td>

                    {/* Kamar */}
                    <td className="py-3.5 px-4">
                      <span className="px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-900 font-bold border border-emerald-200">
                        {santri.kamar}
                      </span>
                    </td>

                    {/* Aksi */}
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => onShowSantriCard(santri)}
                          className="px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 rounded-lg text-xs font-semibold transition flex items-center gap-1 cursor-pointer"
                          title="Cetak Kartu Santri (QR)"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          <span>Kartu QR</span>
                        </button>
                        {userRole !== 'pemantau' && (
                          <>
                            <button
                              onClick={() => openEditModal(santri, globalIndex)}
                              className="p-1.5 border border-stone-300 hover:bg-stone-100 rounded-lg text-stone-600 transition cursor-pointer"
                              title="Edit Data Santri"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteSantri(santri.id, santri.nama)}
                              className="p-1.5 border border-stone-300 hover:bg-red-50 hover:text-red-700 rounded-lg text-stone-400 transition cursor-pointer"
                              title="Hapus Santri"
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
          totalItems={processedSantri.length}
          onPageChange={handlePageChange}
          onPageSizeChange={setPageSize}
          itemLabel="santri"
        />
      </div>

      {/* Add / Edit Santri Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-emerald-950/55 backdrop-blur-sm p-4 overflow-y-auto no-print">
          <div className="w-full max-w-lg glass-modal overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-emerald-900/10 bg-emerald-950/[0.03]">
              <h3 className="text-base font-bold text-stone-900">
                {editingSantri ? 'Edit Data Santriwati' : 'Tambah Santriwati Baru'}
              </h3>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-200 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSantri} className="p-4 sm:p-6 space-y-4 overflow-y-auto max-h-[82vh]">
              {/* Foto Santriwati Opsional + Placeholder Preview */}
              <div className="p-3.5 rounded-xl bg-emerald-50/50 border border-emerald-200/80 flex items-center gap-3.5">
                <SantriAvatar
                  foto={formFoto}
                  nama={formNama || 'Santriwati'}
                  className="w-14 h-17 shrink-0"
                  variant="portrait"
                />
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="text-xs font-bold text-stone-900 flex items-center gap-1.5">
                    <Camera className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Foto Santriwati (Opsional)</span>
                  </div>
                  <p className="text-[11px] text-stone-500 leading-snug">
                    {formFoto
                      ? 'Foto santriwati terpasang. Dapat diganti atau dihapus kapan saja.'
                      : 'Jika foto dikosongkan, sistem otomatis memakai placeholder santriwati berhijab.'}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <label
                      htmlFor="santri-foto-input"
                      className="px-3 py-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition"
                    >
                      <Upload className="w-3 h-3" />
                      <span>{formFoto ? 'Ganti Foto' : 'Unggah Foto'}</span>
                    </label>
                    <input
                      id="santri-foto-input"
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleSantriFotoUpload}
                      className="hidden"
                    />
                    {formFoto && (
                      <button
                        type="button"
                        onClick={() => setFormFoto('')}
                        className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-red-50 text-red-700 border border-red-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Pakai Placeholder</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-1">
                  <label className="block text-xs font-bold text-stone-700 mb-1">Nomor Urut</label>
                  <input
                    type="number"
                    min="1"
                    value={formNomor}
                    onChange={(e) => setFormNomor(Number(e.target.value))}
                    className="w-full px-3.5 py-2 text-xs font-mono font-bold border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 bg-stone-50"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Nomor KK (Kode QR Anggota) *
                  </label>
                  <input
                    type="text"
                    required
                    value={formKK}
                    onChange={(e) => setFormKK(e.target.value)}
                    placeholder="Contoh: 1603022501020005"
                    className="w-full px-3.5 py-2 text-xs font-mono border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 bg-stone-50"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">Nama Lengkap Santriwati *</label>
                <input
                  type="text"
                  required
                  value={formNama}
                  onChange={(e) => setFormNama(e.target.value)}
                  placeholder="Contoh: AISYAH PUTRI RAMADHANI"
                  className="w-full px-3.5 py-2 text-xs uppercase border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 bg-stone-50 font-semibold"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Kelas Madrasah</label>
                  <input
                    type="text"
                    value={formKelas}
                    onChange={(e) => setFormKelas(e.target.value)}
                    placeholder="Contoh: 3 Tsanawiyah (MHM)"
                    className="w-full px-3.5 py-2 text-xs border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 bg-stone-50"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Kamar Asrama Putri</label>
                  <input
                    type="text"
                    value={formKamar}
                    onChange={(e) => setFormKamar(e.target.value)}
                    placeholder="Contoh: Az-Zahra D-07"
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
                  Simpan Data Santriwati
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
