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
          {pengaturan.logoUrl && (
            <img
              src={pengaturan.logoUrl}
              alt="Logo Madrasah"
              className="w-20 h-20 object-contain flex-shrink-0"
            />
          )}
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
        <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-300 text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs no-print">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-200 text-amber-900">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-xs font-black">Mode Pemantau HP Pengurus & Asatidz Aktif</h4>
              <p className="text-[11px] text-amber-800 mt-0.5">
                Anda sedang memantau statistik & laporan realtime. Data tersinkron dari transaksi meja kasir madrasah.
              </p>
            </div>
          </div>
          {onOpenOverdueNotification && (
            <button
              onClick={onOpenOverdueNotification}
              className="px-3.5 py-2 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer self-start sm:self-auto"
            >
              <Bell className="w-4 h-4 text-amber-200" />
              <span>Papan Santri Terlambat ({overdueLoans.length})</span>
            </button>
          )}
        </div>
      )}

      {/* Top Banner & Export Actions */}
      <div className="bg-white rounded-2xl p-5 shadow-xs border border-stone-200 flex flex-col md:flex-row md:items-center justify-between gap-4 no-print">
        <div>
          <h2 className="text-base font-bold text-stone-900">
            Laporan & Rekapitulasi Sirkulasi Maktabah
          </h2>
          <p className="text-xs text-stone-500 mt-0.5">
            Analisis frekuensi peminjaman, statistik santri, dan laporan cetak / ekspor.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => exportPeminjamanToExcel('semua')}
            className="px-4 py-2.5 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-bold flex items-center gap-2 transition cursor-pointer shadow-xs"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
            <span>Ekspor Semua ke Excel (.xlsx)</span>
          </button>
          <button
            onClick={handlePrintPDF}
            className="px-4 py-2.5 rounded-xl bg-stone-900 hover:bg-black text-white text-xs font-bold flex items-center gap-2 transition active:scale-95 cursor-pointer shadow-md"
          >
            <Printer className="w-4 h-4 text-emerald-400" />
            <span>Cetak Dokumen Laporan / PDF</span>
          </button>
        </div>
      </div>

      {/* Key Metric Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Santri */}
        <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-xs flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center flex-shrink-0">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider block">
              Total Santri
            </span>
            <span className="text-xl font-black text-stone-900 leading-tight">
              {santriList.length}
            </span>
            <span className="text-[10px] text-stone-400 block">Identitas QR KK aktif</span>
          </div>
        </div>

        {/* Card 2: Koleksi Kitab */}
        <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-xs flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center flex-shrink-0">
            <BookOpen className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider block">
              Koleksi Kitab
            </span>
            <span className="text-xl font-black text-stone-900 leading-tight">
              {kitabList.length} Judul
            </span>
            <span className="text-[10px] text-emerald-700 font-semibold block">
              {totalBuku} Total Eksemplar
            </span>
          </div>
        </div>

        {/* Card 3: Peminjaman Aktif */}
        <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-xs flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center flex-shrink-0">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider block">
              Peminjaman Aktif
            </span>
            <span className="text-xl font-black text-stone-900 leading-tight">
              {activeLoans.length + overdueLoans.length}
            </span>
            <span className="text-[10px] text-stone-400 block">
              {completedLoans.length} sudah kembali
            </span>
          </div>
        </div>

        {/* Card 4: Keterlambatan */}
        <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-xs flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-red-50 text-red-700 flex items-center justify-center flex-shrink-0">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider block">
              Keterlambatan
            </span>
            <span className="text-xl font-black text-red-700 leading-tight">
              {overdueLoans.length} Santri
            </span>
            <span className="text-[10px] text-red-600 font-bold block">
              Denda: Rp {totalDenda.toLocaleString('id-ID')}
            </span>
          </div>
        </div>
      </div>

      {/* Two-Column Analytics: Top Books & Most Active Santri */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Kitab Terpopuler */}
        <div className="bg-white rounded-2xl p-5 shadow-xs border border-stone-200">
          <div className="flex items-center justify-between pb-3 border-b border-stone-100 mb-3">
            <h3 className="text-sm font-bold text-stone-900 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-emerald-700" />
              <span>Kitab Paling Sering Dipinjam Santri</span>
            </h3>
            <span className="text-[11px] text-stone-400">Peringkat Sirkulasi</span>
          </div>

          <div className="space-y-3">
            {topBooks.length === 0 ? (
              <p className="text-xs text-stone-400 text-center py-6">Belum ada riwayat peminjaman.</p>
            ) : (
              topBooks.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between p-2.5 rounded-xl bg-stone-50">
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-6 rounded-lg bg-emerald-800 text-white text-xs font-bold flex items-center justify-center">
                      {idx + 1}
                    </span>
                    <div>
                      <h4 className="font-bold text-xs text-stone-900">{item.nama}</h4>
                      <p className="text-[10px] text-stone-500">
                        {item.jilid} • {item.cetakan}
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-md bg-emerald-100 text-emerald-900 text-xs font-extrabold">
                    {item.count}x Dipinjam
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Santri Paling Aktif */}
        <div className="bg-white rounded-2xl p-5 shadow-xs border border-stone-200">
          <div className="flex items-center justify-between pb-3 border-b border-stone-100 mb-3">
            <h3 className="text-sm font-bold text-stone-900 flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-600" />
              <span>Santri Paling Aktif Membaca & Meminjam</span>
            </h3>
            <span className="text-[11px] text-stone-400">Apresiasi Mutala'ah</span>
          </div>

          <div className="space-y-3">
            {topBorrowers.length === 0 ? (
              <p className="text-xs text-stone-400 text-center py-6">Belum ada riwayat peminjaman.</p>
            ) : (
              topBorrowers.map((santri, idx) => (
                <div key={idx} className="flex items-center justify-between p-2.5 rounded-xl bg-stone-50">
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-6 rounded-lg bg-amber-600 text-white text-xs font-bold flex items-center justify-center">
                      {idx + 1}
                    </span>
                    <div>
                      <h4 className="font-bold text-xs text-stone-900">{santri.nama}</h4>
                      <p className="text-[10px] text-stone-500">Kamar: {santri.kamar}</p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-md bg-amber-100 text-amber-900 text-xs font-extrabold">
                    {santri.count} Kitab
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Summary Table for Official Print */}
      <div className="bg-white rounded-2xl shadow-xs border border-stone-200 p-5">
        <h3 className="text-sm font-bold text-stone-900 mb-3">
          Ringkasan Sirkulasi Terakhir ({peminjamanList.slice(0, 10).length} Transaksi Terbaru)
        </h3>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-600 font-semibold uppercase text-[10px]">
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
