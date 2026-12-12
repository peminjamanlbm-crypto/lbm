import React, { useState } from 'react';
import { Santri, Kitab, Peminjaman, PengaturanMadrasah } from '../types';
import { exportPeminjamanToExcel } from '../lib/storage';
import {
  FileSpreadsheet,
  Printer,
  TrendingUp,
  BookOpen,
  Users,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  Award,
  Layers,
  Bell,
  Smartphone,
  ShieldCheck,
} from 'lucide-react';

interface LaporanViewProps {
  santriList: Santri[];
  kitabList: Kitab[];
  peminjamanList: Peminjaman[];
  pengaturan: PengaturanMadrasah;
  userRole?: string;
  onOpenOverdueNotification?: () => void;
}

export const LaporanView: React.FC<LaporanViewProps> = ({
  santriList,
  kitabList,
  peminjamanList,
  pengaturan,
  userRole = 'admin',
  onOpenOverdueNotification,
}) => {
  const [filterPeriode, setFilterPeriode] = useState<'semua' | 'bulan' | 'minggu'>('semua');

  // Stats calculation
  const totalBuku = kitabList.reduce((acc, k) => acc + k.totalStok, 0);
  const activeLoans = peminjamanList.filter((p) => p.status === 'dipinjam');
  const overdueLoans = peminjamanList.filter((p) => p.status === 'terlambat');
  const completedLoans = peminjamanList.filter((p) => p.status === 'kembali');
  const totalDenda = overdueLoans.reduce((acc, p) => acc + p.dendaTazir, 0);

  // Top books calculation
  const bookBorrowCountMap = new Map<string, { nama: string; jilid: string; cetakan: string; count: number }>();
  peminjamanList.forEach((loan) => {
    loan.kitabList.forEach((k) => {
      const existing = bookBorrowCountMap.get(k.kitabId);
      if (existing) {
        existing.count += 1;
      } else {
        bookBorrowCountMap.set(k.kitabId, {
          nama: k.nama,
          jilid: k.jilid,
          cetakan: k.cetakan,
          count: 1,
        });
      }
    });
  });
  const topBooks = Array.from(bookBorrowCountMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  // Top borrowers calculation
  const santriBorrowCountMap = new Map<string, { nama: string; kamar: string; count: number }>();
  peminjamanList.forEach((loan) => {
    const existing = santriBorrowCountMap.get(loan.santriId);
    if (existing) {
      existing.count += loan.kitabList.length;
    } else {
      santriBorrowCountMap.set(loan.santriId, {
        nama: loan.santriNama,
        kamar: loan.santriKamar,
        count: loan.kitabList.length,
      });
    }
  });
  const topBorrowers = Array.from(santriBorrowCountMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const handlePrintPDF = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Printable Report Header with Madrasah Letterhead (Shown during print) */}
      <div className="hidden print:block p-4 border-b-2 border-stone-800 mb-6">
        <div className="flex items-center justify-center gap-5">
          <img
            src={pengaturan.logoUrl || '/logo.png'}
            alt="Logo Madrasah"
            className="w-20 h-20 object-contain flex-shrink-0"
          />
          <div className="text-center">
            <h2 className="text-lg font-bold uppercase tracking-wider text-stone-700">{pengaturan.pesantren}</h2>
            <h1 className="text-2xl font-black text-emerald-950 uppercase">{pengaturan.namaMadrasah}</h1>
            <p className="text-xs text-stone-600">
              {pengaturan.alamat} • Telp: {pengaturan.telepon}
            </p>
          </div>
        </div>
        <div className="mt-3 py-1.5 border-t border-b border-stone-400 font-bold text-sm tracking-wider uppercase text-center">
          Laporan Rekapitulasi Sirkulasi Maktabah Kitab Salaf
        </div>
      </div>

      {/* Mode Pemantau Pengurus Banner */}
      {userRole === 'pemantau' && (
        <div className="glass-card p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print border-amber-500/30 bg-amber-50/70">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-100 text-amber-900">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-stone-900">Mode Pemantau Pengurus Aktif</h4>
              <p className="text-xs text-stone-600 mt-0.5">
                Tampilan baca-saja untuk statistik & laporan realtime dari meja kasir.
              </p>
            </div>
          </div>
          {onOpenOverdueNotification && (
            <button
              onClick={onOpenOverdueNotification}
              className="px-3.5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer self-start sm:self-auto whitespace-nowrap"
            >
              <Bell className="w-4 h-4 text-emerald-200" />
              <span className="tabular-nums">Santri Terlambat ({overdueLoans.length})</span>
            </button>
          )}
        </div>
      )}

      {/* Top Banner & Export Actions */}
      <div className="glass-card p-4 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 no-print">
        <div>
          <h2 className="text-base font-bold text-stone-900">
            Laporan & Rekapitulasi Sirkulasi
          </h2>
          <p className="text-xs text-stone-500 mt-0.5">
            Statistik peminjaman, santri aktif, dan cetak dokumen laporan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => exportPeminjamanToExcel('semua')}
            className="flex-1 sm:flex-initial justify-center px-4 py-2 rounded-xl border border-emerald-700/20 bg-emerald-50/80 hover:bg-emerald-100 text-emerald-900 text-xs font-bold flex items-center gap-2 transition cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
            <span>Ekspor Excel</span>
          </button>
          <button
            onClick={handlePrintPDF}
            className="flex-1 sm:flex-initial justify-center px-4 py-2 rounded-xl bg-emerald-900 hover:bg-emerald-950 text-white text-xs font-bold flex items-center gap-2 transition active:scale-95 cursor-pointer shadow-sm whitespace-nowrap"
          >
            <Printer className="w-4 h-4 text-emerald-200" />
            <span>Cetak Laporan / PDF</span>
          </button>
        </div>
      </div>

      {/* Key Metric Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 tabular-nums">
        <div className="glass-card p-4 sm:p-5 flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-emerald-100/70 text-emerald-800 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-medium text-stone-500 block">Total Santri</span>
            <span className="text-xl font-extrabold text-stone-900 leading-tight">{santriList.length}</span>
            <span className="text-[11px] text-stone-400 block">QR KK aktif</span>
          </div>
        </div>

        <div className="glass-card p-4 sm:p-5 flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-emerald-100/70 text-emerald-800 flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-medium text-stone-500 block">Koleksi Kitab</span>
            <span className="text-xl font-extrabold text-stone-900 leading-tight">{kitabList.length}</span>
            <span className="text-[11px] text-emerald-700 font-semibold block">{totalBuku} eksemplar</span>
          </div>
        </div>

        <div className="glass-card p-4 sm:p-5 flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-amber-100/70 text-amber-800 flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-medium text-stone-500 block">Dipinjam Aktif</span>
            <span className="text-xl font-extrabold text-stone-900 leading-tight">
              {activeLoans.length + overdueLoans.length}
            </span>
            <span className="text-[11px] text-stone-400 block">{completedLoans.length} selesai</span>
          </div>
        </div>

        <div className="glass-card p-4 sm:p-5 flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-red-100/70 text-red-700 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-medium text-stone-500 block">Terlambat</span>
            <span className="text-xl font-extrabold text-red-700 leading-tight">{overdueLoans.length}</span>
            <span className="text-[11px] text-red-600 font-semibold block truncate">
              Rp {totalDenda.toLocaleString('id-ID')}
            </span>
          </div>
        </div>
      </div>

      {/* Two-Column Analytics */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="glass-card p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-emerald-900/10 mb-3">
            <h3 className="text-sm font-bold text-stone-900 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>Kitab Paling Sering Dipinjam Santri</span>
            </h3>
            <span className="text-[11px] text-stone-400">Peringkat Sirkulasi</span>
          </div>

          <div className="space-y-3">
            {topBooks.length === 0 ? (
              <p className="text-xs text-stone-400 text-center py-6">Belum ada riwayat peminjaman.</p>
            ) : (
              topBooks.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-stone-50">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span className="w-6 h-6 rounded-lg bg-emerald-800 text-white text-xs font-bold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h4 className="font-bold text-xs text-stone-900 truncate">{item.nama}</h4>
                      <p className="text-[10px] text-stone-500 truncate">
                        {[item.jilid, item.cetakan].filter(Boolean).join(' • ')}
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-md bg-emerald-100 text-emerald-900 text-xs font-extrabold shrink-0 whitespace-nowrap">
                    {item.count}x Dipinjam
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Santri Paling Aktif */}
        <div className="glass-card p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-emerald-900/10 mb-3">
            <h3 className="text-sm font-bold text-stone-900 flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-600 shrink-0" />
              <span>Santri Paling Aktif Membaca & Meminjam</span>
            </h3>
            <span className="text-[11px] text-stone-400">Apresiasi Mutala'ah</span>
          </div>

          <div className="space-y-3">
            {topBorrowers.length === 0 ? (
              <p className="text-xs text-stone-400 text-center py-6">Belum ada riwayat peminjaman.</p>
            ) : (
              topBorrowers.map((santri, idx) => (
                <div key={idx} className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-stone-50">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span className="w-6 h-6 rounded-lg bg-amber-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h4 className="font-bold text-xs text-stone-900 truncate">{santri.nama}</h4>
                      <p className="text-[10px] text-stone-500 truncate">Kamar: {santri.kamar}</p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-md bg-amber-100 text-amber-900 text-xs font-extrabold shrink-0 whitespace-nowrap">
                    {santri.count} Kitab
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Summary Table for Official Print */}
      <div className="glass-card p-4 sm:p-6">
        <h3 className="text-sm font-bold text-stone-900 mb-3">
          Ringkasan Sirkulasi Terakhir ({peminjamanList.slice(0, 10).length} Transaksi Terbaru)
        </h3>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs tabular-nums">
            <thead className="bg-emerald-950/[0.03] border-b border-emerald-900/10 text-stone-600 font-semibold text-[11px]">
              <tr>
                <th className="py-2.5 px-3">Kode</th>
                <th className="py-2.5 px-3">Santri</th>
                <th className="py-2.5 px-3">Kamar</th>
                <th className="py-2.5 px-3">Kitab</th>
                <th className="py-2.5 px-3">Tgl Pinjam</th>
                <th className="py-2.5 px-3">Batas Waktu</th>
                <th className="py-2.5 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {peminjamanList.slice(0, 10).map((loan) => (
                <tr key={loan.id} className="hover:bg-stone-50">
                  <td className="py-2.5 px-3 font-mono font-bold">{loan.kodeTransaksi}</td>
                  <td className="py-2.5 px-3 font-semibold">{loan.santriNama}</td>
                  <td className="py-2.5 px-3">{loan.santriKamar}</td>
                  <td className="py-2.5 px-3 max-w-[200px] truncate">
                    {loan.kitabList.map((k) => k.nama).join(', ')}
                  </td>
                  <td className="py-2.5 px-3">{loan.tglPinjam}</td>
                  <td className="py-2.5 px-3">{loan.tglJatuhTempo}</td>
                  <td className="py-2.5 px-3 font-bold uppercase text-[10px]">
                    {loan.status}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Printable Signature Footnotes */}
        <div className="hidden print:grid grid-cols-2 pt-16 mt-8 border-t border-stone-300 text-center text-xs">
          <div>
            <p>Mengetahui,</p>
            <p className="font-bold mt-1">Kepala Madrasah / Pengasuh</p>
            <div className="h-16"></div>
            <p className="font-bold underline">( ............................................ )</p>
          </div>
          <div>
            <p>Kediri, {new Date().toLocaleDateString('id-ID')}</p>
            <p className="font-bold mt-1">Petugas Maktabah</p>
            <div className="h-16"></div>
            <p className="font-bold underline">( {pengaturan.namaPetugas} )</p>
          </div>
        </div>
      </div>
    </div>
  );
};
