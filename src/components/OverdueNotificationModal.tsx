import React, { useState, useMemo } from 'react';
import { Peminjaman, PengaturanMadrasah } from '../types';
import {
  AlertCircle,
  Printer,
  X,
  Clock,
  BookOpen,
  Filter,
  CheckCircle2,
  Building2,
  Check,
  Megaphone,
  AlertTriangle,
  FileSpreadsheet,
} from 'lucide-react';
import { sound } from '../lib/audio';

interface OverdueNotificationModalProps {
  overdueList: Peminjaman[];
  pengaturan: PengaturanMadrasah;
  isOpen: boolean;
  onClose: () => void;
  onProcessReturn: (peminjaman: Peminjaman) => void;
}

export const OverdueNotificationModal: React.FC<OverdueNotificationModalProps> = ({
  overdueList,
  pengaturan,
  isOpen,
  onClose,
  onProcessReturn,
}) => {
  const [filterKamar, setFilterKamar] = useState<string>('semua');

  // List of unique kamars in overdue
  const kamarList = useMemo(() => {
    const kamars = new Set<string>();
    overdueList.forEach((p) => {
      if (p.santriKamar) kamars.add(p.santriKamar);
    });
    return Array.from(kamars);
  }, [overdueList]);

  // Filtered overdue list
  const filteredOverdue = useMemo(() => {
    if (filterKamar === 'semua') return overdueList;
    return overdueList.filter((p) => p.santriKamar === filterKamar);
  }, [overdueList, filterKamar]);

  // Statistics
  const totalSantriMenunggak = filteredOverdue.length;
  const totalKitabMenunggak = filteredOverdue.reduce((acc, p) => acc + p.kitabList.length, 0);
  const totalDendaMenunggak = filteredOverdue.reduce((acc, p) => acc + p.dendaTazir, 0);

  if (!isOpen) return null;

  const handlePrint = () => {
    sound.playBeep();
    window.print();
  };

  // Helper date formatter
  const todayFormatted = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  const calculateDaysLate = (dueDateStr: string): number => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dueDate = new Date(dueDateStr);
    dueDate.setHours(0, 0, 0, 0);
    const diff = Math.ceil((today.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24));
    return Math.max(1, diff);
  };

  return (
    <>
      {/* ================= SCREEN MODAL ================= */}
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto no-print animate-fade-in">
        <div className="w-full max-w-5xl rounded-2xl bg-white shadow-2xl border border-stone-200 overflow-hidden flex flex-col max-h-[92vh]">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-red-200 bg-gradient-to-r from-red-50 to-amber-50">
            <div className="flex items-start sm:items-center gap-3 min-w-0">
              <div className="p-2.5 bg-red-100 text-red-800 rounded-xl shadow-xs shrink-0">
                <Megaphone className="w-5 h-5 sm:w-6 sm:h-6 animate-bounce" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm sm:text-base font-extrabold text-stone-900 leading-tight">
                    Papan Pengumuman Tunggakan Santri (Mading Asrama & Madrasah)
                  </h3>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-red-600 text-white tracking-wide whitespace-nowrap">
                    {totalSantriMenunggak} Santri Menunggak
                  </span>
                </div>
                <p className="text-xs text-stone-600 mt-1">
                  Cetak maklumat resmi tunggakan kitab untuk dipajang di papan pengumuman/mading asrama agar santri segera melunasi tanggungan.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
              <button
                onClick={handlePrint}
                className="flex-1 sm:flex-initial px-4 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-bold shadow-md hover:shadow-lg transition flex items-center justify-center gap-2 active:scale-95 cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-4 h-4 shrink-0" />
                <span>Cetak Pengumuman (Print A4)</span>
              </button>
              <button
                onClick={onClose}
                className="p-2 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-200 transition cursor-pointer shrink-0"
                title="Tutup"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Body Content */}
          <div className="p-3.5 sm:p-6 overflow-y-auto flex-1 space-y-5 bg-stone-50/50">
            {/* Context Note Box */}
            <div className="bg-amber-50 border border-amber-200/80 rounded-xl p-3.5 flex items-start gap-3 text-xs text-amber-950">
              <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              <div className="leading-relaxed">
                <span className="font-bold text-amber-900">Petunjuk Disiplin Penertiban Tunggakan:</span> Santri pondok pesantren tidak membawa HP. Lembaran ini dicetak pada kertas A4 lalu ditempelkan pada <strong>Papan Pengumuman / Mading Asrama Santri</strong> dan <strong>Mading Gedung Madrasah</strong> agar santri yang bersangkutan segera mengembalikan kitab ke kantor Maktabah serta pengurus kamar ikut menertibkan anggotanya.
              </div>
            </div>

            {/* Filter and Quick Stats Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-stone-200">
              <div className="flex items-center gap-2 text-xs text-stone-700 font-semibold">
                <Filter className="w-4 h-4 text-emerald-700" />
                <span>Filter Kamar Asrama:</span>
                <select
                  value={filterKamar}
                  onChange={(e) => setFilterKamar(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-stone-300 text-xs font-bold text-stone-800 focus:outline-none focus:ring-2 focus:ring-emerald-600 bg-stone-50 cursor-pointer"
                >
                  <option value="semua">Semua Kamar Asrama ({overdueList.length} Santri)</option>
                  {kamarList.map((kmr) => {
                    const count = overdueList.filter((p) => p.santriKamar === kmr).length;
                    return (
                      <option key={kmr} value={kmr}>
                        {kmr} ({count} santri)
                      </option>
                    );
                  })}
                </select>
              </div>

              {/* Stats badges */}
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                <span className="px-2.5 py-1 rounded-lg bg-red-100 text-red-900 font-bold border border-red-200">
                  {totalSantriMenunggak} Santri Menunggak
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 font-bold border border-amber-200">
                  {totalKitabMenunggak} Kitab Tertunggak
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-stone-100 text-stone-800 font-bold border border-stone-300">
                  Rp {totalDendaMenunggak.toLocaleString('id-ID')} Total Denda
                </span>
              </div>
            </div>

            {/* Document Preview Box (Looks exactly like the physical paper) */}
            <div className="bg-white rounded-xl border-2 border-stone-300 shadow-md p-4 sm:p-8 space-y-4 max-w-4xl mx-auto font-serif">
              {/* Kop Surat Dokumen */}
              <div className="text-center pb-4 border-b-4 border-double border-stone-900">
                <img
                  src={pengaturan.logoUrl || '/logo.png'}
                  alt="Logo Madrasah"
                  className="w-16 h-16 mx-auto object-contain mb-2"
                />
                <div className="text-xs font-sans font-bold tracking-widest text-stone-600 uppercase">
                  {pengaturan.pesantren}
                </div>
                <h1 className="text-xl sm:text-2xl font-sans font-black text-stone-950 uppercase tracking-tight">
                  {pengaturan.namaMadrasah}
                </h1>
                <div className="text-xs text-stone-600 font-sans mt-0.5">
                  {pengaturan.alamat} • Telp Kantor: {pengaturan.telepon}
                </div>
              </div>

              {/* Bismillah & Title */}
              <div className="text-center pt-2 space-y-1">
                <div className="text-base font-arabic font-bold text-stone-800">
                  بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
                </div>
                <div className="text-sm font-arabic font-bold text-red-900 tracking-wide">
                  إِعْلَانُ تَرَاكُمِ اسْتِعَارَةِ كُتُبِ المَكْتَبَةِ لِلطَّلَبَةِ
                </div>
                <h2 className="text-base sm:text-lg font-sans font-black text-red-950 uppercase tracking-wide underline underline-offset-4">
                  PENGUMUMAN TUNGGAKAN PINJAMAN KITAB SANTRI
                </h2>
                <div className="text-xs font-sans font-bold text-stone-700 uppercase">
                  MAKLUMAT RESMI PENERTIBAN TUNGGAKAN MADING ASRAMA & MADRASAH
                </div>
                <div className="text-[11px] font-sans text-stone-500">
                  Nomor: 04/MKT-TGK/PP-TH/{new Date().getFullYear()} • Diterbitkan: {todayFormatted}
                </div>
              </div>

              {/* Narrative Notice text */}
              <div className="text-xs font-sans text-stone-800 leading-relaxed text-justify bg-stone-50 p-4 rounded-lg border border-stone-200 space-y-1.5">
                <p>
                  Diumumkan kepada segenap santri, asatidz, serta Pengurus Kamar dan Asrama, bahwa nama-nama santri di bawah ini tercatat memiliki <strong>TUNGGAKAN PEMINJAMAN KITAB MAKTABAH</strong> yang telah <strong>MELEWATI BATAS WAKTU (JATUH TEMPO)</strong>.
                </p>
                <p>
                  Mengingat kitab-kitab maktabah adalah amanah waqaf untuk kemaslahatan bersama santri thalabul 'ilmi, maka santri yang bersangkutan diwajibkan <strong>SEGERA MENGEMBALIKAN KITAB HARI INI</strong> ke kantor Maktabah serta menyelesaikan kewajiban denda/ta'zir. Teman sekamar dan Pengurus Kamar dimohon untuk ikut menegur, mengingatkan, dan menertibkan anggotanya.
                </p>
              </div>

              {/* Table of overdue santri */}
              {filteredOverdue.length === 0 ? (
                <div className="py-10 text-center font-sans">
                  <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto mb-2" />
                  <div className="text-sm font-bold text-stone-800">
                    Alhamdulillah! Tidak Ada Santri Menunggak pada Kategori Kamar Ini
                  </div>
                </div>
              ) : (
                <div className="overflow-x-auto border border-stone-900 rounded-lg">
                  <table className="w-full text-left font-sans text-xs border-collapse">
                    <thead className="bg-stone-900 text-white font-bold text-[11px]">
                      <tr>
                        <th className="p-2 border-r border-stone-700 text-center w-8">No</th>
                        <th className="p-2 border-r border-stone-700">Nama Santri</th>
                        <th className="p-2 border-r border-stone-700 text-center">No. KK</th>
                        <th className="p-2 border-r border-stone-700 text-center">Kamar</th>
                        <th className="p-2 border-r border-stone-700">Kelas</th>
                        <th className="p-2 border-r border-stone-700">Kitab yang Ditunggak</th>
                        <th className="p-2 border-r border-stone-700 text-center">Jatuh Tempo</th>
                        <th className="p-2 border-r border-stone-700 text-center">Telat</th>
                        <th className="p-2 border-r border-stone-700 text-right">Denda & Ta'zir</th>
                        <th className="p-2 text-center no-print">Aksi Kasir</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-300">
                      {filteredOverdue.map((loan, idx) => {
                        const daysLate = calculateDaysLate(loan.tglJatuhTempo);
                        return (
                          <tr key={loan.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-red-50/40'}>
                            <td className="p-2 text-center font-bold font-mono border-r border-stone-300">
                              {idx + 1}
                            </td>
                            <td className="p-2 font-black text-stone-950 border-r border-stone-300">
                              {loan.santriNama}
                            </td>
                            <td className="p-2 text-center font-mono font-bold text-stone-700 border-r border-stone-300 text-[11px]">
                              {loan.santriKk}
                            </td>
                            <td className="p-2 text-center font-bold text-emerald-950 bg-emerald-50/60 border-r border-stone-300">
                              {loan.santriKamar}
                            </td>
                            <td className="p-2 text-stone-700 border-r border-stone-300">
                              {loan.santriKelas}
                            </td>
                            <td className="p-2 text-stone-800 border-r border-stone-300">
                              <ul className="list-disc list-inside space-y-0.5">
                                {loan.kitabList.map((k, kIdx) => (
                                  <li key={kIdx} className="truncate max-w-[190px]">
                                    <strong>{k.nama}</strong> ({k.jilid})
                                  </li>
                                ))}
                              </ul>
                            </td>
                            <td className="p-2 text-center font-mono font-semibold text-stone-600 border-r border-stone-300 whitespace-nowrap">
                              {loan.tglJatuhTempo}
                            </td>
                            <td className="p-2 text-center font-bold text-red-700 border-r border-stone-300 whitespace-nowrap">
                              {daysLate} Hari
                            </td>
                            <td className="p-2 text-right font-mono font-bold text-red-950 border-r border-stone-300 whitespace-nowrap">
                              Rp {loan.dendaTazir.toLocaleString('id-ID')}
                            </td>
                            <td className="p-2 text-center no-print">
                              <button
                                onClick={() => {
                                  onProcessReturn(loan);
                                  onClose();
                                }}
                                className="px-2.5 py-1 bg-emerald-800 hover:bg-emerald-900 text-white rounded text-[10px] font-bold shadow-xs active:scale-95 transition cursor-pointer"
                                title="Jika santri langsung datang mengembalikan kitab"
                              >
                                Kembalikan
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Summary Box */}
              <div className="p-3 bg-stone-100 rounded-lg border border-stone-300 font-sans text-xs flex flex-wrap items-center justify-between gap-3">
                <div>
                  <strong>REKAPITULASI TUNGGAKAN:</strong> Menampilkan {totalSantriMenunggak} santri dengan {totalKitabMenunggak} judul kitab yang belum kembali.
                </div>
                <div className="font-mono font-bold text-red-900">
                  Total Akumulasi Denda: Rp {totalDendaMenunggak.toLocaleString('id-ID')}
                </div>
              </div>

              {/* Warning box */}
              <div className="text-[11px] font-sans text-red-900 font-semibold bg-red-50 p-3.5 rounded-lg border border-red-300">
                <strong>PERINGATAN KERAS BAGIAN KEAMANAN / KAMTIB:</strong>
                <p className="mt-1 text-stone-700 leading-snug">
                  Bagi santri yang namanya tertera pada daftar tunggakan di atas dan tidak menyelesaikan pengembalian dalam waktu <strong>1 x 24 jam</strong> sejak pengumuman ini dipajang di mading, maka namanya akan diserahkan kepada <strong>Bagian Keamanan Pusat Pesantren</strong> untuk dipanggil melalui pengeras suara asrama dan dikenakan ta'zir disiplin pesantren.
                </p>
              </div>

              {/* Signature section */}
              <div className="pt-4 font-sans text-xs grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-8 text-center">
                <div>
                  <div className="text-stone-500 text-[11px]">Mengetahui,</div>
                  <div className="font-bold text-stone-800 mt-0.5">Pengurus Bagian Keamanan Pondok</div>
                  <div className="h-14 sm:h-16"></div>
                  <div className="font-bold text-stone-900 border-t border-stone-400 inline-block px-8 pt-1">
                    ( ............................................ )
                  </div>
                </div>

                <div>
                  <div className="text-stone-500 text-[11px]">Kediri, {todayFormatted}</div>
                  <div className="font-bold text-stone-800 mt-0.5">Kepala Maktabah / Perpustakaan</div>
                  <div className="h-14 sm:h-16"></div>
                  <div className="font-bold text-stone-900 border-t border-stone-400 inline-block px-8 pt-1">
                    {pengaturan.namaPetugas || '( Kepala Maktabah )'}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Footer Action Bar */}
          <div className="p-4 bg-stone-100 border-t border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-stone-600">
              *Klik tombol <strong>Cetak Pengumuman</strong> untuk mencetak dokumen kertas A4 siap tempel di mading.
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
              <button
                onClick={onClose}
                className="flex-1 sm:flex-initial px-4 py-2 rounded-xl bg-stone-200 hover:bg-stone-300 text-stone-800 font-semibold text-xs transition cursor-pointer text-center"
              >
                Tutup
              </button>
              <button
                onClick={handlePrint}
                className="flex-1 sm:flex-initial px-5 py-2.5 rounded-xl bg-red-800 hover:bg-red-900 text-white font-bold text-xs shadow-md transition flex items-center justify-center gap-2 active:scale-95 cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-4 h-4 shrink-0" />
                <span>Cetak Pengumuman (Print A4)</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ================= PRINT-ONLY DOCUMENT (FORMATTED EXCLUSIVELY FOR A4 PAPER) ================= */}
      <div id="papan-pengumuman-printable" className="print-only">
        {/* Kop Surat Resmi Madrasah & Pesantren */}
        <div style={{ textAlign: 'center', paddingBottom: '10px', borderBottom: '3px double #000', marginBottom: '14px' }}>
          <div style={{ marginBottom: '6px' }}>
            <img
              src={pengaturan.logoUrl || '/logo.png'}
              alt="Logo Madrasah"
              style={{ width: '56px', height: '56px', objectFit: 'contain', margin: '0 auto' }}
            />
          </div>
          <div style={{ fontSize: '11px', fontWeight: 'bold', letterSpacing: '2px', textTransform: 'uppercase', color: '#333' }}>
            {pengaturan.pesantren}
          </div>
          <div style={{ fontSize: '18px', fontWeight: '900', textTransform: 'uppercase', margin: '2px 0', color: '#000' }}>
            {pengaturan.namaMadrasah}
          </div>
          <div style={{ fontSize: '10px', color: '#444' }}>
            {pengaturan.alamat} • Telp Kantor: {pengaturan.telepon}
          </div>
        </div>

        {/* Title Section */}
        <div style={{ textAlign: 'center', marginBottom: '12px' }}>
          <div style={{ fontSize: '13px', fontWeight: 'bold', fontFamily: 'serif', marginBottom: '2px' }}>
            بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
          </div>
          <div style={{ fontSize: '12px', fontWeight: 'bold', fontFamily: 'serif', color: '#900', marginBottom: '3px' }}>
            إِعْلَانُ تَرَاكُمِ اسْتِعَارَةِ كُتُبِ المَكْتَبَةِ لِلطَّلَبَةِ
          </div>
          <div style={{ fontSize: '15px', fontWeight: '900', textTransform: 'uppercase', textDecoration: 'underline', letterSpacing: '0.5px' }}>
            PENGUMUMAN TUNGGAKAN PINJAMAN KITAB SANTRI
          </div>
          <div style={{ fontSize: '11px', fontWeight: 'bold', marginTop: '3px', textTransform: 'uppercase' }}>
            MAKLUMAT RESMI PENERTIBAN TUNGGAKAN MADING ASRAMA & MADRASAH
          </div>
          <div style={{ fontSize: '10px', color: '#555', marginTop: '2px' }}>
            Nomor: 04/MKT-TGK/PP-TH/{new Date().getFullYear()} • Tanggal Diterbitkan: {todayFormatted}
          </div>
        </div>

        {/* Narrative announcement text */}
        <div style={{ fontSize: '10px', lineHeight: '1.5', textAlign: 'justify', marginBottom: '12px', padding: '6px 8px', border: '1px solid #999', background: '#fcfcfc' }}>
          Diumumkan kepada segenap santri, asatidz, serta Pengurus Kamar dan Asrama, bahwa nama-nama santri di bawah ini tercatat memiliki <strong>TUNGGAKAN PEMINJAMAN KITAB MAKTABAH</strong> yang telah <strong>MELEWATI BATAS WAKTU (JATUH TEMPO)</strong>. Mengingat kitab-kitab maktabah adalah amanah waqaf untuk kemaslahatan bersama santri thalabul 'ilmi, maka santri yang bersangkutan diwajibkan <strong>SEGERA MENGEMBALIKAN KITAB HARI INI</strong> ke kantor Maktabah serta menyelesaikan kewajiban denda/ta'zir. Teman sekamar dan Pengurus Kamar dimohon untuk ikut menegur, mengingatkan, dan menertibkan anggotanya.
        </div>

        {/* Tunggakan Table */}
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '9.5px', marginBottom: '12px' }}>
          <thead>
            <tr style={{ background: '#000', color: '#fff' }}>
              <th style={{ border: '1px solid #000', padding: '4px', textAlign: 'center', width: '24px' }}>No</th>
              <th style={{ border: '1px solid #000', padding: '4px', textAlign: 'left' }}>Nama Santri</th>
              <th style={{ border: '1px solid #000', padding: '4px', textAlign: 'center', width: '70px' }}>No. KK</th>
              <th style={{ border: '1px solid #000', padding: '4px', textAlign: 'center' }}>Kamar</th>
              <th style={{ border: '1px solid #000', padding: '4px', textAlign: 'left' }}>Kelas</th>
              <th style={{ border: '1px solid #000', padding: '4px', textAlign: 'left' }}>Kitab yang Ditunggak</th>
              <th style={{ border: '1px solid #000', padding: '4px', textAlign: 'center', width: '68px' }}>Tgl Jatuh Tempo</th>
              <th style={{ border: '1px solid #000', padding: '4px', textAlign: 'center', width: '45px' }}>Telat</th>
              <th style={{ border: '1px solid #000', padding: '4px', textAlign: 'right', width: '75px' }}>Denda Ta'zir</th>
            </tr>
          </thead>
          <tbody>
            {filteredOverdue.map((loan, idx) => {
              const daysLate = calculateDaysLate(loan.tglJatuhTempo);
              return (
                <tr key={loan.id} style={{ background: idx % 2 === 0 ? '#fff' : '#f9f9f9' }}>
                  <td style={{ border: '1px solid #333', padding: '4px', textAlign: 'center', fontWeight: 'bold' }}>
                    {idx + 1}
                  </td>
                  <td style={{ border: '1px solid #333', padding: '4px', fontWeight: 'bold' }}>
                    {loan.santriNama}
                  </td>
                  <td style={{ border: '1px solid #333', padding: '4px', textAlign: 'center', fontFamily: 'monospace' }}>
                    {loan.santriKk}
                  </td>
                  <td style={{ border: '1px solid #333', padding: '4px', textAlign: 'center', fontWeight: 'bold' }}>
                    {loan.santriKamar}
                  </td>
                  <td style={{ border: '1px solid #333', padding: '4px' }}>
                    {loan.santriKelas}
                  </td>
                  <td style={{ border: '1px solid #333', padding: '4px' }}>
                    {loan.kitabList.map((k) => `${k.nama} (${k.jilid})`).join('; ')}
                  </td>
                  <td style={{ border: '1px solid #333', padding: '4px', textAlign: 'center', fontFamily: 'monospace' }}>
                    {loan.tglJatuhTempo}
                  </td>
                  <td style={{ border: '1px solid #333', padding: '4px', textAlign: 'center', fontWeight: 'bold', color: '#900' }}>
                    {daysLate} Hari
                  </td>
                  <td style={{ border: '1px solid #333', padding: '4px', textAlign: 'right', fontWeight: 'bold' }}>
                    Rp {loan.dendaTazir.toLocaleString('id-ID')}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* Ringkasan Tunggakan */}
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '9.5px', padding: '5px 8px', border: '1px solid #666', background: '#f5f5f5', marginBottom: '12px' }}>
          <div>
            <strong>TOTAL TUNGGAKAN:</strong> {totalSantriMenunggak} Santri • {totalKitabMenunggak} Judul Kitab
          </div>
          <div>
            <strong>Akumulasi Denda:</strong> Rp {totalDendaMenunggak.toLocaleString('id-ID')}
          </div>
        </div>

        {/* Warning Note */}
        <div style={{ fontSize: '9px', border: '1px solid #990000', padding: '6px 8px', marginBottom: '16px', background: '#fffafa' }}>
          <strong style={{ color: '#900' }}>PERINGATAN KERAS BAGIAN KEAMANAN / KAMTIB:</strong>
          <div style={{ marginTop: '2px' }}>
            Bagi santri yang namanya tertera pada daftar tunggakan di atas dan tidak mengembalikan kitab dalam waktu 1x24 jam sejak pengumuman ini dipajang di mading, maka namanya akan diserahkan kepada Bagian Keamanan Pusat Pesantren untuk dipanggil melalui pengeras suara pondok dan dikenakan ta'zir disiplin pesantren.
          </div>
        </div>

        {/* Signatures */}
        <div style={{ display: 'flex', justifyContent: 'space-between', textAlign: 'center', fontSize: '10px' }}>
          <div style={{ width: '42%' }}>
            <div>Mengetahui,</div>
            <div style={{ fontWeight: 'bold', marginTop: '2px' }}>Pengurus Bagian Keamanan Pondok</div>
            <div style={{ height: '45px' }}></div>
            <div style={{ borderTop: '1px solid #000', display: 'inline-block', minWidth: '160px', paddingTop: '3px' }}>
              ( ............................................ )
            </div>
          </div>

          <div style={{ width: '42%' }}>
            <div>Kediri, {todayFormatted}</div>
            <div style={{ fontWeight: 'bold', marginTop: '2px' }}>Kepala Maktabah / Perpustakaan</div>
            <div style={{ height: '45px' }}></div>
            <div style={{ borderTop: '1px solid #000', display: 'inline-block', minWidth: '160px', paddingTop: '3px' }}>
              {pengaturan.namaPetugas || '( Kepala Maktabah )'}
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
