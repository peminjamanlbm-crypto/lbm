import React, { useState, useMemo, useEffect, useRef, useDeferredValue } from 'react';
import { Santri, PengaturanMadrasah, UserRole } from '../types';
import { saveSantriList, exportSantriToExcel, downloadSantriTemplate } from '../lib/storage';
import { askConfirm, showAlert } from '../lib/dialogs';
import { Pagination } from '../components/Pagination';
import { sound } from '../lib/audio';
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
  X,
} from 'lucide-react';

interface SantriViewProps {
  santriList: Santri[];
  pengaturan: PengaturanMadrasah;
  userRole?: UserRole;
  onShowSantriCard: (santri: Santri) => void;
  onOpenImport: () => void;
}

type SortField = 'nomor' | 'nama' | 'kk' | 'kelas' | 'kamar';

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

  // Sorting State
  const [sortField, setSortField] = useState<SortField>('nomor');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const tableTopRef = useRef<HTMLDivElement>(null);
  const deferredSearchQuery = useDeferredValue(searchQuery);

  // Form State (Tanpa Foto & Tanpa HP)
  const [formNomor, setFormNomor] = useState<number>(1);
  const [formKK, setFormKK] = useState('');
  const [formNama, setFormNama] = useState('');
  const [formKelas, setFormKelas] = useState('1 Tsanawiyah (MHM)');
  const [formKamar, setFormKamar] = useState('Darussalam D-01');

  const handleSort = (field: SortField) => {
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
    setFormKamar('Darussalam D-01');
    setIsAddModalOpen(true);
  };

  const openEditModal = (santri: Santri, index: number) => {
    setEditingSantri(santri);
    setFormNomor(santri.nomor || index + 1);
    setFormKK(santri.kk);
    setFormNama(santri.nama);
    setFormKelas(santri.kelas);
    setFormKamar(santri.kamar);
    setIsAddModalOpen(true);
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
    let list = santriList.filter((s) => {
      if (!deferredSearchQuery.trim()) return true;
      const q = deferredSearchQuery.toLowerCase();
      return (
        s.nama.toLowerCase().includes(q) ||
        s.kk.includes(q) ||
        s.kamar.toLowerCase().includes(q) ||
        s.kelas.toLowerCase().includes(q)
      );
    });

    list.sort((a, b) => {
      let valA: any = a[sortField];
      let valB: any = b[sortField];

      if (sortField === 'nomor') {
        valA = a.nomor || 0;
        valB = b.nomor || 0;
      } else {
        valA = String(valA || '').toLowerCase();
        valB = String(valB || '').toLowerCase();
      }

      if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
      if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });

    return list;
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

  const renderSortIndicator = (field: SortField) => {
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
      <div className="bg-white rounded-2xl p-5 shadow-xs border border-stone-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-stone-900">Database Siswa / Santri Pondok Pesantren</h2>
            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-800">
              {santriList.length} Santri
            </span>
          </div>
          <p className="text-xs text-stone-500 mt-0.5">
            Identitas terstruktur: Nomor Urut, Nama, Kelas, Kamar, dan Nomor KK (berbasis QR Code kartu).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Direct Download Excel Template */}
          <button
            onClick={downloadSantriTemplate}
            className="px-3.5 py-2 rounded-xl border border-blue-300 bg-blue-50 hover:bg-blue-100 text-blue-900 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
            title="Unduh Contoh Format Template Excel untuk diisi massal"
          >
            <Download className="w-3.5 h-3.5 text-blue-700" />
            <span>Template Excel</span>
          </button>

          {/* Import Excel */}
          {userRole !== 'pemantau' && (
            <button
              onClick={onOpenImport}
              className="px-3.5 py-2 rounded-xl border border-stone-300 bg-stone-50 hover:bg-stone-100 text-stone-800 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-stone-600" />
              <span>Impor Excel/CSV</span>
            </button>
          )}

          {/* Export Excel */}
          <button
            onClick={exportSantriToExcel}
            className="px-3.5 py-2 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
            <span>Ekspor Excel</span>
          </button>

          {/* Add Santri */}
          {userRole !== 'pemantau' && (
            <button
              onClick={openAddModal}
              className="px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Santri</span>
            </button>
          )}
        </div>
      </div>

      {/* Search Bar */}
      <div className="flex justify-between items-center">
        <div className="relative w-full max-w-md">
          <Search className="w-4 h-4 absolute left-3.5 top-2.5 text-stone-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari berdasarkan nama, nomor KK, kelas, kamar, atau WA..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 bg-white"
          />
        </div>
        <span className="text-xs text-stone-500 hidden sm:inline">
          Ditemukan {processedSantri.length} santri (Klik judul kolom untuk menyortir)
        </span>
      </div>

      {/* Santri Table (Tanpa Foto & Tanpa Alamat, dengan Nomor dan Clickable Sort Headers) */}
      <div
        ref={tableTopRef}
        className="bg-white rounded-2xl shadow-xs border border-stone-200 overflow-hidden scroll-mt-20"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-700 font-bold uppercase text-[11px] tracking-wider select-none">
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
                    <span>Nama Santri</span>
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
                    Tidak ditemukan santri yang sesuai pencarian.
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

                    {/* Nama Santri (Tanpa Foto) */}
                    <td className="py-3.5 px-4">
                      <div className="font-extrabold text-stone-900 text-xs tracking-tight">
                        {santri.nama}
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto no-print">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-stone-200 overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-stone-100 bg-stone-50">
              <h3 className="text-base font-bold text-stone-900">
                {editingSantri ? 'Edit Data Santri' : 'Tambah Santri Baru'}
              </h3>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-200 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSantri} className="p-6 space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-1">
                  <label className="block text-xs font-bold text-stone-700 mb-1">Nomor Urut</label>
                  <input
                    type="number"
                    min="1"
                    value={formNomor}
                    onChange={(e) => setFormNomor(Number(e.target.value))}
                    className="w-full px-3.5 py-2 text-xs font-mono font-bold border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 bg-stone-50"
                  />
                </div>
                <div className="col-span-2">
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
                <label className="block text-xs font-bold text-stone-700 mb-1">Nama Lengkap Santri *</label>
                <input
                  type="text"
                  required
                  value={formNama}
                  onChange={(e) => setFormNama(e.target.value)}
                  placeholder="Contoh: BERLIAN GALIH ANGGARA"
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
                  <label className="block text-xs font-bold text-stone-700 mb-1">Kamar Asrama</label>
                  <input
                    type="text"
                    value={formKamar}
                    onChange={(e) => setFormKamar(e.target.value)}
                    placeholder="Contoh: Darussalam D-07"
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
                  Simpan Data Santri
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
