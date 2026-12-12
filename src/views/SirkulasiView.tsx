import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Peminjaman, PengaturanMadrasah, UserRole } from '../types';
import {
  processReturnTransaction,
  extendLoanDays,
  exportPeminjamanToExcel,
  deletePeminjamanTransaction,
} from '../lib/storage';
import { showAlert, askConfirm } from '../lib/dialogs';
import { sound } from '../lib/audio';
import { Pagination } from '../components/Pagination';
import {
  Search,
  Filter,
  Download,
  Printer,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Calendar,
  Megaphone,
  RotateCcw,
  PlusCircle,
  FileSpreadsheet,
  Trash2,
} from 'lucide-react';

interface SirkulasiViewProps {
  peminjamanList: Peminjaman[];
  pengaturan: PengaturanMadrasah;
  userRole?: UserRole;
  onShowReceipt: (peminjaman: Peminjaman, type: 'pinjam' | 'kembali') => void;
  onOpenOverdueNotification: () => void;
}

export const SirkulasiView: React.FC<SirkulasiViewProps> = ({
  peminjamanList,
  pengaturan,
  userRole = 'admin',
  onShowReceipt,
  onOpenOverdueNotification,
}) => {
  const [activeFilter, setActiveFilter] = useState<'semua' | 'aktif' | 'terlambat' | 'selesai'>('semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const tableTopRef = useRef<HTMLDivElement>(null);
  const deferredSearchQuery = useDeferredValue(searchQuery);

  // Filter list based on tab and search query
  const displayList = useMemo(() => {
    const filteredByStatus = peminjamanList.filter((p) => {
      if (activeFilter === 'aktif') return p.status === 'dipinjam';
      if (activeFilter === 'terlambat') return p.status === 'terlambat';
      if (activeFilter === 'selesai') return p.status === 'kembali';
      return true;
    });

    if (!deferredSearchQuery.trim()) return filteredByStatus;
    const q = deferredSearchQuery.toLowerCase();
    return filteredByStatus.filter(
      (p) =>
        p.kodeTransaksi.toLowerCase().includes(q) ||
        p.santriNama.toLowerCase().includes(q) ||
        p.santriKk.includes(q) ||
        p.santriKamar.toLowerCase().includes(q) ||
        p.santriKelas.toLowerCase().includes(q) ||
        p.kitabList.some((k) => k.nama.toLowerCase().includes(q) || k.kode.toLowerCase().includes(q))
    );
  }, [peminjamanList, activeFilter, deferredSearchQuery]);

  const totalPages = Math.max(1, Math.ceil(displayList.length / pageSize));
  const activePage = Math.min(currentPage, totalPages);
  const pageStartIndex = (activePage - 1) * pageSize;
  const pageItems = useMemo(
    () => displayList.slice(pageStartIndex, pageStartIndex + pageSize),
    [displayList, pageStartIndex, pageSize]
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [activeFilter, deferredSearchQuery, pageSize]);

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  const handlePageChange = (nextPage: number) => {
    setCurrentPage(nextPage);
    tableTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleReturn = (loan: Peminjaman) => {
    const updated = processReturnTransaction(loan.id, true);
    if (updated) {
      sound.playReturn();
      onShowReceipt(updated, 'kembali');
    }
  };

  const handleExtend = (loan: Peminjaman) => {
    const updated = extendLoanDays(loan.id, 7);
    if (updated) {
      sound.playBeep();
      showAlert(
        `Peminjaman ${loan.kodeTransaksi} berhasil diperpanjang 7 hari (Jatuh tempo baru: ${updated.tglJatuhTempo}).`,
        { title: 'Perpanjangan Berhasil', variant: 'success' }
      );
    }
  };

  const handleDelete = async (loan: Peminjaman) => {
    const isActive = loan.status !== 'kembali';
    const confirmed = await askConfirm({
      title: 'Hapus Riwayat Peminjaman',
      message: isActive
        ? `Riwayat ${loan.kodeTransaksi} (${loan.santriNama}) masih aktif. Menghapusnya akan mengembalikan stok kitab yang dipinjam. Lanjutkan?`
        : `Riwayat ${loan.kodeTransaksi} (${loan.santriNama}) akan dihapus permanen dari tabel. Lanjutkan?`,
      confirmLabel: 'Ya, Hapus',
    });
    if (!confirmed) return;

    if (deletePeminjamanTransaction(loan.id)) {
      sound.playBeep();
      showAlert(`Riwayat ${loan.kodeTransaksi} berhasil dihapus.`, {
        title: 'Terhapus',
        variant: 'success',
      });
    } else {
      showAlert('Riwayat tidak ditemukan atau sudah dihapus.', {
        title: 'Gagal Menghapus',
        variant: 'error',
      });
    }
  };

  const overdueCount = peminjamanList.filter((p) => p.status === 'terlambat').length;

  return (
    <div className="space-y-6">
      {/* Top Stats & Action Bar */}
      <div className="glass-card p-4 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-stone-900">
            Sirkulasi & Riwayat Peminjaman
          </h2>
          <p className="text-xs text-stone-500 mt-0.5">
            Riwayat peminjaman, batas waktu, dan status pengembalian realtime.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {overdueCount > 0 && (
            <button
              onClick={onOpenOverdueNotification}
              className="flex-1 sm:flex-initial min-h-[40px] px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer shadow-sm whitespace-nowrap"
              title="Cetak Papan Pengumuman Santri Terlambat untuk Mading Asrama"
            >
              <Megaphone className="w-3.5 h-3.5" />
              <span className="tabular-nums">Mading Terlambat ({overdueCount})</span>
            </button>
          )}

          <button
            onClick={() => exportPeminjamanToExcel(activeFilter)}
            className="flex-1 sm:flex-initial min-h-[40px] px-3.5 py-2 rounded-xl border border-emerald-700/20 bg-emerald-50/80 hover:bg-emerald-100 text-emerald-900 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
            <span>Ekspor Excel</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs & Search */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="grid grid-cols-2 sm:flex bg-emerald-950/[0.06] p-1 rounded-2xl w-full md:w-auto gap-1 backdrop-blur-xs">
          <button
            onClick={() => setActiveFilter('semua')}
            className={`px-3 py-2 sm:py-1.5 rounded-xl text-xs font-bold transition cursor-pointer tabular-nums whitespace-nowrap ${
              activeFilter === 'semua' ? 'bg-white text-emerald-950 shadow-xs' : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Semua ({peminjamanList.length})
          </button>
          <button
            onClick={() => setActiveFilter('aktif')}
            className={`px-3 py-2 sm:py-1.5 rounded-xl text-xs font-bold transition cursor-pointer tabular-nums whitespace-nowrap ${
              activeFilter === 'aktif' ? 'bg-white text-emerald-950 shadow-xs' : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Dipinjam ({peminjamanList.filter((p) => p.status === 'dipinjam').length})
          </button>
          <button
            onClick={() => setActiveFilter('terlambat')}
            className={`px-3 py-2 sm:py-1.5 rounded-xl text-xs font-bold transition cursor-pointer tabular-nums whitespace-nowrap ${
              activeFilter === 'terlambat' ? 'bg-white text-red-800 shadow-xs' : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Terlambat ({overdueCount})
          </button>
          <button
            onClick={() => setActiveFilter('selesai')}
            className={`px-3 py-2 sm:py-1.5 rounded-xl text-xs font-bold transition cursor-pointer tabular-nums whitespace-nowrap ${
              activeFilter === 'selesai' ? 'bg-white text-emerald-950 shadow-xs' : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Selesai ({peminjamanList.filter((p) => p.status === 'kembali').length})
          </button>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 absolute left-3.5 top-2.5 text-stone-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari transaksi, santri, kamar..."
            className="w-full pl-9 pr-3 py-2 text-xs glass-input"
          />
        </div>
      </div>

      {/* Main Table (Desktop/Tablet) & Card List (Mobile) */}
      <div
        ref={tableTopRef}
        className="glass-card overflow-hidden scroll-mt-20"
      >
        {/* Mobile Cards */}
        <div className="md:hidden divide-y divide-stone-100">
          {displayList.length === 0 ? (
            <div className="py-12 px-4 text-center text-xs text-stone-400">
              Tidak ada data peminjaman yang sesuai dengan filter.
            </div>
          ) : (
            pageItems.map((item) => {
              const isLate = item.status === 'terlambat';
              const isReturned = item.status === 'kembali';

              return (
                <div key={item.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono text-[11px] font-bold text-stone-700 bg-stone-100 px-2 py-0.5 rounded border border-stone-200 inline-block">
                        {item.kodeTransaksi}
                      </span>
                      <h3 className="font-bold text-stone-900 text-sm mt-1 leading-snug">
                        {item.santriNama}
                      </h3>
                      <div className="text-xs text-stone-500">
                        {item.santriKelas} · <strong className="text-stone-700">{item.santriKamar}</strong>
                      </div>
                    </div>

                    {isReturned ? (
                      <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-stone-100 text-stone-700">
                        <CheckCircle2 className="w-3 h-3 text-stone-500" />
                        Selesai
                      </span>
                    ) : isLate ? (
                      <div className="text-right shrink-0">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-red-100 text-red-800">
                          <AlertTriangle className="w-3 h-3 text-red-600" />
                          Terlambat
                        </span>
                        <span className="block text-[11px] text-red-800 font-bold mt-1 tabular-nums">
                          Rp {item.dendaTazir.toLocaleString('id-ID')}
                        </span>
                      </div>
                    ) : (
                      <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                        <Clock className="w-3 h-3 text-emerald-600" />
                        Dipinjam
                      </span>
                    )}
                  </div>

                  <div className="text-xs text-stone-700 bg-stone-50/80 rounded-xl p-2.5 space-y-1">
                    {item.kitabList.map((k, i) => {
                      const detail = [k.jilid, k.cetakan].filter(Boolean).join(' • ');
                      return (
                        <div key={i}>
                          <span className="font-semibold">{k.nama}</span>
                          {detail && <span className="text-[11px] text-stone-500"> ({detail})</span>}
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-stone-600 tabular-nums">
                    <span>Keluar: <strong>{item.tglPinjam}</strong></span>
                    <span className={isLate ? 'text-red-700 font-bold' : ''}>
                      Batas: <strong>{item.tglJatuhTempo}</strong>
                    </span>
                    {item.tglKembali && (
                      <span className="text-emerald-700 font-medium">Kembali: {item.tglKembali}</span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {!isReturned && userRole !== 'pemantau' && (
                      <>
                        <button
                          onClick={() => handleReturn(item)}
                          className="flex-1 min-h-[38px] px-3 py-1.5 bg-blue-700 hover:bg-blue-800 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Proses Kembali</span>
                        </button>
                        <button
                          onClick={() => handleExtend(item)}
                          className="min-h-[38px] px-3 py-1.5 border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <PlusCircle className="w-3.5 h-3.5" />
                          <span>+7 Hr</span>
                        </button>
                      </>
                    )}
                    <button
                      onClick={() => onShowReceipt(item, isReturned ? 'kembali' : 'pinjam')}
                      className="min-h-[38px] px-3 py-1.5 border border-stone-300 hover:bg-stone-100 rounded-xl text-stone-700 text-xs font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Struk</span>
                    </button>
                    {userRole === 'admin' && (
                      <button
                        onClick={() => handleDelete(item)}
                        className="min-h-[38px] min-w-[38px] p-2 border border-red-200 hover:bg-red-50 hover:text-red-700 rounded-xl text-red-600 transition flex items-center justify-center cursor-pointer"
                        title="Hapus Riwayat Peminjaman (Admin)"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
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
            <thead className="bg-emerald-950/[0.03] border-b border-emerald-900/10 text-stone-600 font-semibold text-[11px]">
              <tr>
                <th className="py-3.5 px-4">No. Transaksi</th>
                <th className="py-3.5 px-4">Santri & Kamar</th>
                <th className="py-3.5 px-4">Kitab Dipinjam</th>
                <th className="py-3.5 px-4">Tgl Pinjam / Batas</th>
                <th className="py-3.5 px-4">Status & Sanksi</th>
                <th className="py-3.5 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {displayList.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-stone-400">
                    Tidak ada data peminjaman yang sesuai dengan filter.
                  </td>
                </tr>
              ) : (
                pageItems.map((item) => {
                  const isLate = item.status === 'terlambat';
                  const isReturned = item.status === 'kembali';

                  return (
                    <tr key={item.id} className="hover:bg-stone-50/70 transition">
                      <td className="py-3.5 px-4 font-mono font-bold text-stone-800">
                        {item.kodeTransaksi}
                        <span className="block text-[10px] font-normal text-stone-400">
                          Kasir: {item.petugas} {item.shiftNama ? `• ${item.shiftNama}` : ''}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-bold text-stone-900">{item.santriNama}</div>
                        <div className="text-[11px] text-stone-500">
                          {item.santriKelas} • <strong>{item.santriKamar}</strong>
                        </div>
                        <div className="font-mono text-[10px] text-stone-400">KK: {item.santriKk}</div>
                      </td>

                      <td className="py-3.5 px-4 max-w-[240px]">
                        <div className="space-y-1">
                          {item.kitabList.map((k, i) => (
                            <div key={i} className="text-stone-800">
                              <span className="font-semibold">{k.nama}</span>{' '}
                              {[k.jilid, k.cetakan].filter(Boolean).length > 0 && (
                                <span className="text-[10px] text-stone-500">
                                  ({[k.jilid, k.cetakan].filter(Boolean).join(' • ')})
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-[11px]">
                        <div className="text-stone-600">
                          Keluar: <strong>{item.tglPinjam}</strong>
                        </div>
                        <div className={`mt-0.5 ${isLate ? 'text-red-700 font-bold' : 'text-stone-600'}`}>
                          Batas: <strong>{item.tglJatuhTempo}</strong>
                        </div>
                        {item.tglKembali && (
                          <div className="text-emerald-700 text-[10px] font-medium mt-0.5">
                            Kembali: {item.tglKembali}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        {isReturned ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-stone-100 text-stone-700">
                            <CheckCircle2 className="w-3 h-3 text-stone-500" />
                            Selesai
                          </span>
                        ) : isLate ? (
                          <div>
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-red-100 text-red-800">
                              <AlertTriangle className="w-3 h-3 text-red-600" />
                              Terlambat
                            </span>
                            <span className="block text-[10px] text-red-800 font-bold mt-1">
                              Rp {item.dendaTazir.toLocaleString('id-ID')}
                            </span>
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            <Clock className="w-3 h-3 text-emerald-600" />
                            Sedang Dipinjam
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {!isReturned && userRole !== 'pemantau' && (
                            <>
                              <button
                                onClick={() => handleReturn(item)}
                                className="px-2.5 py-1.5 bg-blue-700 hover:bg-blue-800 text-white rounded-lg text-xs font-semibold shadow-xs transition active:scale-95 cursor-pointer"
                                title="Kembalikan Kitab"
                              >
                                Kembalikan
                              </button>
                              <button
                                onClick={() => handleExtend(item)}
                                className="p-1.5 border border-stone-300 hover:bg-stone-100 rounded-lg text-stone-600 transition cursor-pointer"
                                title="Perpanjang 7 Hari"
                              >
                                <PlusCircle className="w-4 h-4" />
                              </button>
                            </>
                          )}

                          <button
                            onClick={() => onShowReceipt(item, isReturned ? 'kembali' : 'pinjam')}
                            className="p-1.5 border border-stone-300 hover:bg-stone-100 rounded-lg text-stone-600 transition cursor-pointer"
                            title="Cetak Struk Kasir"
                          >
                            <Printer className="w-4 h-4" />
                          </button>

                          {userRole === 'admin' && (
                            <button
                              onClick={() => handleDelete(item)}
                              className="p-1.5 border border-red-200 hover:bg-red-50 rounded-lg text-red-600 transition cursor-pointer"
                              title="Hapus Riwayat (Admin)"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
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
          totalItems={displayList.length}
          onPageChange={handlePageChange}
          onPageSizeChange={setPageSize}
          itemLabel="riwayat"
        />
      </div>
    </div>
  );
};
