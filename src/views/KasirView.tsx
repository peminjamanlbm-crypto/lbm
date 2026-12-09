import React, { useState } from 'react';
import { Santri, Kitab, Peminjaman, PengaturanMadrasah, UserRole } from '../types';
import { processLoanTransaction, processReturnTransaction, findSantriByKK, findKitabByKode, getActiveSession } from '../lib/storage';
import { showAlert } from '../lib/dialogs';
import { sound } from '../lib/audio';
import confetti from 'canvas-confetti';
import {
  QrCode,
  User,
  BookOpen,
  Plus,
  Trash2,
  CheckCircle2,
  Printer,
  RotateCcw,
  Search,
  AlertTriangle,
  Clock,
  ArrowRight,
  ShieldCheck,
  CreditCard,
  Lock,
  CalendarDays,
} from 'lucide-react';

const formatLocalDate = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getTodayString = () => formatLocalDate(new Date());

const addDaysToDateString = (value: string, days: number): string => {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  date.setDate(date.getDate() + days);
  return formatLocalDate(date);
};

interface KasirViewProps {
  santriList: Santri[];
  kitabList: Kitab[];
  peminjamanList: Peminjaman[];
  pengaturan: PengaturanMadrasah;
  userRole?: UserRole;
  onOpenScanner: (mode: 'santri' | 'kitab') => void;
  onShowReceipt: (peminjaman: Peminjaman, type: 'pinjam' | 'kembali') => void;
  onShowSantriCard: (santri: Santri) => void;
  scannedResult: { text: string; mode: 'santri' | 'kitab' } | null;
  clearScannedResult: () => void;
}

export const KasirView: React.FC<KasirViewProps> = ({
  santriList,
  kitabList,
  peminjamanList,
  pengaturan,
  userRole = 'admin',
  onOpenScanner,
  onShowReceipt,
  onShowSantriCard,
  scannedResult,
  clearScannedResult,
}) => {
  const [kasirMode, setKasirMode] = useState<'pinjam' | 'kembali'>('pinjam');

  // Peminjaman state
  const [selectedSantri, setSelectedSantri] = useState<Santri | null>(null);
  const [cartKitabs, setCartKitabs] = useState<Kitab[]>([]);
  const [santriSearchQuery, setSantriSearchQuery] = useState('');
  const [kitabSearchQuery, setKitabSearchQuery] = useState('');
  const [catatanPinjam, setCatatanPinjam] = useState('');
  const [tglPinjam, setTglPinjam] = useState(getTodayString);

  // Pengembalian state
  const [returnSearchQuery, setReturnSearchQuery] = useState('');
  const [selectedReturnLoan, setSelectedReturnLoan] = useState<Peminjaman | null>(null);
  const [dendaLunasCheck, setDendaLunasCheck] = useState(true);
  const [tglKembali, setTglKembali] = useState(getTodayString);

  const todayString = getTodayString();

  // Handle scanned results from scanner modal
  React.useEffect(() => {
    if (!scannedResult) return;

    if (scannedResult.mode === 'santri') {
      const found = santriList.find(
        (s) => s.kk === scannedResult.text || s.id === scannedResult.text || s.nama.toLowerCase().includes(scannedResult.text.toLowerCase())
      );
      if (found) {
        setSelectedSantri(found);
        sound.playBeep();
      } else {
        showAlert(`Santri dengan No. KK / Barcode "${scannedResult.text}" tidak ditemukan.`, {
          title: 'Santri Tidak Ditemukan',
          variant: 'error',
        });
      }
    } else if (scannedResult.mode === 'kitab') {
      const found = kitabList.find(
        (k) => k.kode.toLowerCase() === scannedResult.text.toLowerCase() || k.id === scannedResult.text
      );
      if (found) {
        handleAddKitabToCart(found);
      } else {
        showAlert(`Kitab dengan kode "${scannedResult.text}" tidak ditemukan.`, {
          title: 'Kitab Tidak Ditemukan',
          variant: 'error',
        });
      }
    }

    clearScannedResult();
  }, [scannedResult, santriList, kitabList]);

  // Active loans for currently selected santri
  const activeLoansForSantri = selectedSantri
    ? peminjamanList.filter((p) => p.santriId === selectedSantri.id && p.status !== 'kembali')
    : [];

  const handleAddKitabToCart = (kitab: Kitab) => {
    if (cartKitabs.some((k) => k.id === kitab.id)) {
      showAlert('Kitab ini sudah ada di keranjang peminjaman.', {
        title: 'Kitab Sudah Dipilih',
        variant: 'warning',
      });
      return;
    }
    if (cartKitabs.length >= pengaturan.maxPinjamBuku) {
      showAlert(`Maksimal peminjaman adalah ${pengaturan.maxPinjamBuku} kitab per santri.`, {
        title: 'Batas Peminjaman',
        variant: 'warning',
      });
      return;
    }
    if (kitab.stokTersedia <= 0) {
      showAlert(`Stok kitab "${kitab.nama}" sedang habis.`, {
        title: 'Stok Habis',
        variant: 'error',
      });
      return;
    }

    setCartKitabs([...cartKitabs, kitab]);
    sound.playBeep();
  };

  const handleRemoveFromCart = (kitabId: string) => {
    setCartKitabs(cartKitabs.filter((k) => k.id !== kitabId));
  };

  // Submit Loan Transaction
  const handleCheckoutLoan = () => {
    if (!selectedSantri) {
      showAlert('Silakan scan atau pilih santri terlebih dahulu.', {
        title: 'Santri Belum Dipilih',
        variant: 'warning',
      });
      return;
    }
    if (cartKitabs.length === 0) {
      showAlert('Silakan scan atau masukkan minimal 1 kitab ke keranjang.', {
        title: 'Keranjang Kosong',
        variant: 'warning',
      });
      return;
    }
    if (!tglPinjam) {
      showAlert('Silakan pilih tanggal pinjam terlebih dahulu.', {
        title: 'Tanggal Pinjam Belum Diisi',
        variant: 'warning',
      });
      return;
    }
    if (tglPinjam > todayString) {
      showAlert('Tanggal pinjam tidak boleh melebihi hari ini.', {
        title: 'Tanggal Tidak Valid',
        variant: 'warning',
      });
      return;
    }

    const newLoan = processLoanTransaction(selectedSantri, cartKitabs, catatanPinjam, tglPinjam);

    sound.playSuccess();
    confetti({
      particleCount: 70,
      spread: 60,
      origin: { y: 0.6 },
    });

    // Reset form
    setCartKitabs([]);
    setCatatanPinjam('');
    setTglPinjam(getTodayString());

    // Open receipt modal
    if (pengaturan.autoPrintReceipt) {
      onShowReceipt(newLoan, 'pinjam');
    }
  };

  // Filter santri search results
  const filteredSantri = santriSearchQuery.trim()
    ? santriList.filter(
        (s) =>
          s.nama.toLowerCase().includes(santriSearchQuery.toLowerCase()) ||
          s.kk.includes(santriSearchQuery) ||
          s.kamar.toLowerCase().includes(santriSearchQuery.toLowerCase())
      )
    : [];

  // Filter kitab search results
  const filteredKitab = kitabSearchQuery.trim()
    ? kitabList.filter(
        (k) =>
          k.nama.toLowerCase().includes(kitabSearchQuery.toLowerCase()) ||
          k.kode.toLowerCase().includes(kitabSearchQuery.toLowerCase()) ||
          k.cetakan.toLowerCase().includes(kitabSearchQuery.toLowerCase())
      )
    : [];

  // Filter active loans for return search
  const filteredReturnLoans = peminjamanList.filter((p) => {
    if (p.status === 'kembali') return false;
    if (!returnSearchQuery.trim()) return true;
    const q = returnSearchQuery.toLowerCase();
    return (
      p.santriNama.toLowerCase().includes(q) ||
      p.santriKk.includes(q) ||
      p.kodeTransaksi.toLowerCase().includes(q) ||
      p.santriKamar.toLowerCase().includes(q) ||
      p.kitabList.some((k) => k.kode.toLowerCase().includes(q) || k.nama.toLowerCase().includes(q))
    );
  });

  const handleExecuteReturn = (loan: Peminjaman) => {
    if (!tglKembali) {
      showAlert('Silakan pilih tanggal pengembalian terlebih dahulu.', {
        title: 'Tanggal Kembali Belum Diisi',
        variant: 'warning',
      });
      return;
    }
    if (tglKembali > todayString) {
      showAlert('Tanggal pengembalian tidak boleh melebihi hari ini.', {
        title: 'Tanggal Tidak Valid',
        variant: 'warning',
      });
      return;
    }
    if (tglKembali < loan.tglPinjam) {
      showAlert(`Tanggal pengembalian tidak boleh sebelum tanggal pinjam (${loan.tglPinjam}).`, {
        title: 'Tanggal Tidak Valid',
        variant: 'warning',
      });
      return;
    }

    const updated = processReturnTransaction(loan.id, dendaLunasCheck, tglKembali);
    if (updated) {
      sound.playReturn();
      setSelectedReturnLoan(null);
      setTglKembali(getTodayString());
      onShowReceipt(updated, 'kembali');
    }
  };

  return (
    <div className="space-y-6">
      {userRole === 'pemantau' && (
        <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-300 text-amber-900 flex items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-amber-200 text-amber-800">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-xs font-black">Mode Pemantau HP Aktif (Hanya Baca / Read-Only)</h4>
              <p className="text-[11px] text-amber-800 mt-0.5">
                Perangkat ini dalam mode Pemantau (HP Pengurus). Transaksi peminjaman & pengembalian hanya dapat diproses dari <strong>Kasir (PC Madrasah)</strong> atau <strong>Admin</strong>.
              </p>
            </div>
          </div>
          <span className="hidden sm:inline px-3 py-1 bg-amber-200 text-amber-900 rounded-lg text-xs font-bold font-mono">
            HANYA PANTAU
          </span>
        </div>
      )}

      {/* Top Banner / Mode Toggle */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-4 rounded-2xl shadow-xs border border-stone-200">
        <div className="flex bg-stone-100 p-1 rounded-xl border border-stone-200 w-full sm:w-auto">
          <button
            onClick={() => setKasirMode('pinjam')}
            className={`flex-1 sm:flex-initial py-2.5 px-6 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
              kasirMode === 'pinjam'
                ? 'bg-emerald-800 text-white shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>1. Transaksi Peminjaman Kitab</span>
          </button>
          <button
            onClick={() => setKasirMode('kembali')}
            className={`flex-1 sm:flex-initial py-2.5 px-6 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
              kasirMode === 'kembali'
                ? 'bg-blue-800 text-white shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <RotateCcw className="w-4 h-4" />
            <span>2. Transaksi Pengembalian & Kasir</span>
          </button>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          <button
            onClick={() => onOpenScanner(kasirMode === 'pinjam' ? 'santri' : 'kitab')}
            className="flex-1 sm:flex-initial px-4 py-2.5 bg-stone-900 hover:bg-black text-white rounded-xl text-xs font-bold shadow-md flex items-center justify-center gap-2 transition active:scale-95 cursor-pointer"
          >
            <QrCode className="w-4 h-4 text-emerald-400" />
            <span>Buka Scanner Kamera / USB</span>
          </button>
        </div>
      </div>

      {kasirMode === 'pinjam' ? (
        /* ======================== MODE PEMINJAMAN ======================== */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Santri & Kitab Selection (7 cols) */}
          <div className="lg:col-span-7 space-y-6">
            {/* Step 1: Santri Identification */}
            <div className="bg-white rounded-2xl p-5 shadow-xs border border-stone-200">
              <div className="flex items-center justify-between pb-3 border-b border-stone-100">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-xs">
                    1
                  </div>
                  <h3 className="text-sm font-bold text-stone-900">Identifikasi Santri (Scan QR KK)</h3>
                </div>
                <button
                  onClick={() => onOpenScanner('santri')}
                  className="text-xs font-semibold text-emerald-800 hover:text-emerald-950 flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 cursor-pointer"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>Scan Kartu Santri</span>
                </button>
              </div>

              {selectedSantri ? (
                /* Selected Santri Card Box */
                <div className="mt-4 p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 relative">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-14 rounded-lg bg-emerald-800 text-white flex flex-col items-center justify-center shadow-xs">
                        <User className="w-5 h-5 mb-0.5" />
                        <span className="text-[8px] font-bold">SANTRI</span>
                      </div>
                      <div>
                        <h4 className="text-base font-extrabold text-emerald-950 leading-tight">
                          {selectedSantri.nama}
                        </h4>
                        <div className="mt-1 flex flex-wrap gap-2 text-xs">
                          <span className="bg-white px-2 py-0.5 rounded-md font-semibold text-emerald-800 border border-emerald-200">
                            {selectedSantri.kelas}
                          </span>
                          <span className="bg-white px-2 py-0.5 rounded-md font-semibold text-emerald-800 border border-emerald-200">
                            {selectedSantri.kamar}
                          </span>
                        </div>
                        <p className="text-[11px] font-mono text-emerald-800/80 mt-1">
                          No. KK: <strong>{selectedSantri.kk}</strong>
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5 items-end">
                      <button
                        onClick={() => onShowSantriCard(selectedSantri)}
                        className="text-[11px] font-semibold text-blue-700 hover:text-blue-900 flex items-center gap-1 bg-white px-2 py-1 rounded-lg border border-blue-200 cursor-pointer"
                        title="Lihat Kartu Anggota Digital"
                      >
                        <CreditCard className="w-3 h-3" />
                        <span>Lihat Kartu</span>
                      </button>
                      <button
                        onClick={() => setSelectedSantri(null)}
                        className="text-[11px] text-stone-500 hover:text-red-700 underline cursor-pointer"
                      >
                        Ganti Santri
                      </button>
                    </div>
                  </div>

                  {/* Warning if santri has overdue or active loans */}
                  {activeLoansForSantri.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-emerald-200/60 flex items-center justify-between text-xs">
                      <span className="text-stone-600">
                        Tanggungan aktif: <strong>{activeLoansForSantri.length} transaksi</strong>
                      </span>
                      {activeLoansForSantri.some((p) => p.status === 'terlambat') && (
                        <span className="text-red-700 font-bold flex items-center gap-1 bg-red-100 px-2 py-0.5 rounded-md">
                          <AlertTriangle className="w-3 h-3" />
                          Ada pinjaman terlambat!
                        </span>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                /* Search / Quick Pick Santri */
                <div className="mt-3 space-y-3">
                  <div className="relative">
                    <Search className="w-4 h-4 absolute left-3.5 top-3 text-stone-400" />
                    <input
                      type="text"
                      value={santriSearchQuery}
                      onChange={(e) => setSantriSearchQuery(e.target.value)}
                      placeholder="Ketik Nama, Nomor KK, atau Kamar santri..."
                      className="w-full pl-10 pr-4 py-2.5 text-xs border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 bg-stone-50"
                    />
                  </div>

                  {filteredSantri.length > 0 ? (
                    <div className="max-h-48 overflow-y-auto divide-y divide-stone-100 border border-stone-200 rounded-xl">
                      {filteredSantri.map((s) => (
                        <div
                          key={s.id}
                          onClick={() => {
                            setSelectedSantri(s);
                            setSantriSearchQuery('');
                            sound.playBeep();
                          }}
                          className="p-2.5 hover:bg-emerald-50/60 cursor-pointer flex justify-between items-center transition"
                        >
                          <div>
                            <span className="font-bold text-xs text-stone-800">{s.nama}</span>
                            <div className="text-[11px] text-stone-500 flex gap-2">
                              <span>{s.kelas}</span>
                              <span>•</span>
                              <span>{s.kamar}</span>
                            </div>
                          </div>
                          <span className="font-mono text-[10px] text-stone-400">{s.kk}</span>
                        </div>
                      ))}
                    </div>
                  ) : santriSearchQuery.trim() ? (
                    <p className="text-xs text-stone-400 text-center py-2">
                      Tidak ada santri yang cocok dengan "{santriSearchQuery}".
                    </p>
                  ) : (
                    /* Fast Quick Suggestions */
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <span className="text-[11px] text-stone-400 w-full mb-0.5">Santri Terdaftar Cepat:</span>
                      {santriList.slice(0, 4).map((s) => (
                        <button
                          key={s.id}
                          onClick={() => {
                            setSelectedSantri(s);
                            sound.playBeep();
                          }}
                          className="px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-emerald-100 text-stone-700 text-xs font-medium border border-stone-200 transition cursor-pointer"
                        >
                          {s.nama.split(' ')[0]} ({s.kamar.split(' ')[0]})
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Step 2: Kitab Selection */}
            <div className="bg-white rounded-2xl p-5 shadow-xs border border-stone-200">
              <div className="flex items-center justify-between pb-3 border-b border-stone-100">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-xs">
                    2
                  </div>
                  <h3 className="text-sm font-bold text-stone-900">Pilih / Scan Kitab</h3>
                </div>
                <button
                  onClick={() => onOpenScanner('kitab')}
                  className="text-xs font-semibold text-emerald-800 hover:text-emerald-950 flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 cursor-pointer"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>Scan Kode Kitab</span>
                </button>
              </div>

              <div className="mt-3 space-y-3">
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3.5 top-3 text-stone-400" />
                  <input
                    type="text"
                    value={kitabSearchQuery}
                    onChange={(e) => setKitabSearchQuery(e.target.value)}
                    placeholder="Cari Judul Kitab (contoh: Fathul Qorib, Alfiyah, Ihya...)"
                    className="w-full pl-10 pr-4 py-2.5 text-xs border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 bg-stone-50"
                  />
                </div>

                {/* Kitab list catalog quick grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-64 overflow-y-auto pt-1">
                  {(filteredKitab.length > 0 ? filteredKitab : kitabList).map((kitab) => {
                    const isAlreadyInCart = cartKitabs.some((k) => k.id === kitab.id);
                    const isOutOfStock = kitab.stokTersedia <= 0;

                    return (
                      <div
                        key={kitab.id}
                        className={`p-3 rounded-xl border flex flex-col justify-between transition ${
                          isAlreadyInCart
                            ? 'bg-emerald-50/50 border-emerald-300'
                            : isOutOfStock
                            ? 'bg-stone-50 border-stone-200 opacity-60'
                            : 'bg-white border-stone-200 hover:border-emerald-300 hover:shadow-xs'
                        }`}
                      >
                        <div>
                          <div className="flex justify-between items-start gap-1">
                            <span className="font-mono text-[10px] font-bold text-emerald-800 px-1.5 py-0.5 rounded bg-emerald-100">
                              {kitab.kode}
                            </span>
                            <span
                              className={`text-[10px] font-semibold ${
                                isOutOfStock ? 'text-red-600' : 'text-stone-500'
                              }`}
                            >
                              Stok: {kitab.stokTersedia}/{kitab.totalStok}
                            </span>
                          </div>
                          <h4 className="font-bold text-xs text-stone-900 mt-1 line-clamp-1">
                            {kitab.nama}
                          </h4>
                          <p className="text-[10px] text-stone-500">
                            {kitab.jilid} • {kitab.cetakan}
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={isAlreadyInCart || isOutOfStock}
                          onClick={() => handleAddKitabToCart(kitab)}
                          className={`mt-2 w-full py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition ${
                            isAlreadyInCart
                              ? 'bg-emerald-200 text-emerald-900 cursor-default'
                              : isOutOfStock
                              ? 'bg-stone-200 text-stone-400 cursor-not-allowed'
                              : 'bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer active:scale-95'
                          }`}
                        >
                          {isAlreadyInCart ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Di Keranjang</span>
                            </>
                          ) : (
                            <>
                              <Plus className="w-3.5 h-3.5" />
                              <span>Pilih Kitab</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Checkout Summary & Cart (5 cols) */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white rounded-2xl p-5 shadow-xs border border-stone-200 flex flex-col justify-between h-full">
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-stone-100">
                  <h3 className="text-sm font-bold text-stone-900 flex items-center gap-2">
                    <span>Keranjang Peminjaman</span>
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                      {cartKitabs.length} / {pengaturan.maxPinjamBuku} Kitab
                    </span>
                  </h3>
                  {cartKitabs.length > 0 && (
                    <button
                      onClick={() => setCartKitabs([])}
                      className="text-[11px] text-red-600 hover:text-red-800 font-medium cursor-pointer"
                    >
                      Kosongkan
                    </button>
                  )}
                </div>

                {/* Cart items list */}
                {cartKitabs.length === 0 ? (
                  <div className="py-12 text-center text-stone-400">
                    <BookOpen className="w-10 h-10 mx-auto mb-2 opacity-40 text-stone-400" />
                    <p className="text-xs font-medium">Belum ada kitab yang dipilih</p>
                    <p className="text-[11px] text-stone-400 mt-1">
                      Scan kode barcode kitab atau pilih dari katalog di sebelah kiri.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-stone-100 mt-2 space-y-2">
                    {cartKitabs.map((kitab, index) => (
                      <div key={kitab.id} className="pt-2 flex items-start justify-between gap-2">
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[10px] text-stone-500 font-bold">
                              #{index + 1}
                            </span>
                            <h4 className="font-bold text-xs text-stone-900">{kitab.nama}</h4>
                          </div>
                          <p className="text-[10px] text-stone-500 pl-4">
                            {kitab.jilid} • {kitab.cetakan} • <span className="font-mono">{kitab.kode}</span>
                          </p>
                        </div>
                        <button
                          onClick={() => handleRemoveFromCart(kitab.id)}
                          className="p-1 rounded-md text-stone-400 hover:text-red-600 transition cursor-pointer"
                          title="Hapus dari keranjang"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Additional Note */}
                <div className="mt-4 pt-4 border-t border-stone-100">
                  <label className="text-xs font-semibold text-stone-700 block mb-1">
                    Catatan Peminjaman (Opsional):
                  </label>
                  <input
                    type="text"
                    value={catatanPinjam}
                    onChange={(e) => setCatatanPinjam(e.target.value)}
                    placeholder="Contoh: Untuk musyawarah/bahtsul masail..."
                    className="w-full px-3 py-2 text-xs border border-stone-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-600 bg-stone-50"
                  />
                </div>

                {/* Loan date */}
                <div className="mt-4 pt-4 border-t border-stone-100">
                  <label
                    htmlFor="tgl-pinjam"
                    className="text-xs font-semibold text-stone-700 flex items-center gap-1.5 mb-1"
                  >
                    <CalendarDays className="w-3.5 h-3.5 text-emerald-700" />
                    Tanggal Pinjam:
                  </label>
                  <input
                    id="tgl-pinjam"
                    type="date"
                    value={tglPinjam}
                    max={todayString}
                    onChange={(e) => setTglPinjam(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-stone-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-600 bg-stone-50 font-medium"
                  />
                  <p className="text-[10px] text-stone-400 mt-1">
                    Bawaan hari ini. Bisa diubah bila mencatat transaksi tertunda.
                  </p>
                </div>

                {/* Policy preview box */}
                <div className="mt-4 p-3 rounded-xl bg-stone-50 border border-stone-200 text-[11px] text-stone-600 space-y-1">
                  <div className="flex justify-between">
                    <span>Lama Peminjaman:</span>
                    <strong className="text-stone-900">{pengaturan.lamaPinjamHari} Hari</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Jatuh Tempo:</span>
                    <strong className="text-emerald-800">
                      {addDaysToDateString(tglPinjam || todayString, pengaturan.lamaPinjamHari)}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Denda / Sanksi Ta'zir:</span>
                    <span>Rp {pengaturan.dendaPerHari.toLocaleString('id-ID')} / hari</span>
                  </div>
                  <div className="flex justify-between pt-1 border-t border-stone-200">
                    <span>Petugas Kasir:</span>
                    <strong className="text-emerald-900">{getActiveSession()?.userName || pengaturan.namaPetugas}</strong>
                  </div>
                </div>
              </div>

              {/* Checkout Button */}
              <div className="pt-4 border-t border-stone-100 mt-4">
                <button
                  type="button"
                  disabled={userRole === 'pemantau' || !selectedSantri || cartKitabs.length === 0}
                  onClick={handleCheckoutLoan}
                  className="w-full py-3.5 px-4 bg-emerald-800 hover:bg-emerald-900 disabled:opacity-50 text-white font-extrabold text-sm rounded-xl shadow-lg transition active:scale-98 flex items-center justify-center gap-2 cursor-pointer"
                  title={userRole === 'pemantau' ? 'Mode Pemantau HP: Hanya kasir/admin yang dapat bertransaksi' : 'Selesaikan transaksi'}
                >
                  <Printer className="w-4 h-4" />
                  <span>
                    {userRole === 'pemantau'
                      ? 'Mode Pantau (Hanya Kasir/Admin yang Bisa Transaksi)'
                      : 'Selesaikan & Cetak Struk Kasir'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* ======================== MODE PENGEMBALIAN ======================== */
        <div className="space-y-6">
          <div className="bg-white rounded-2xl p-6 shadow-xs border border-stone-200">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-100">
              <div>
                <h3 className="text-base font-bold text-stone-900">
                  Kasir Pengembalian Kitab & Cek Tanggungan
                </h3>
                <p className="text-xs text-stone-500">
                  Scan kartu santri atau cari nama untuk menyelesaikan peminjaman dan mencetak bukti pengembalian.
                </p>
              </div>
              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 absolute left-3.5 top-3 text-stone-400" />
                <input
                  type="text"
                  value={returnSearchQuery}
                  onChange={(e) => setReturnSearchQuery(e.target.value)}
                  placeholder="Scan KK atau cari nama/kamar/kode..."
                  className="w-full pl-10 pr-4 py-2 text-xs border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600 bg-stone-50"
                  autoFocus
                />
              </div>
            </div>

            {/* Return date selection */}
            <div className="mt-4 flex flex-col sm:flex-row sm:items-center gap-2 px-3 py-2.5 rounded-xl bg-blue-50 border border-blue-200">
              <label
                htmlFor="tgl-kembali"
                className="text-xs font-bold text-blue-900 flex items-center gap-1.5"
              >
                <CalendarDays className="w-4 h-4 text-blue-700" />
                Tanggal Pengembalian:
              </label>
              <input
                id="tgl-kembali"
                type="date"
                value={tglKembali}
                max={todayString}
                onChange={(e) => setTglKembali(e.target.value)}
                className="px-3 py-1.5 text-xs font-medium border border-blue-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <span className="text-[11px] text-blue-800">
                Bawaan hari ini. Denda dihitung dari tanggal ini.
              </span>
            </div>

            {/* List of active loans ready for return */}
            <div className="mt-4 divide-y divide-stone-100">
              {filteredReturnLoans.length === 0 ? (
                <div className="py-12 text-center text-stone-400">
                  <CheckCircle2 className="w-10 h-10 mx-auto mb-2 text-emerald-500" />
                  <p className="text-sm font-semibold text-stone-700">Tidak ada peminjaman aktif</p>
                  <p className="text-xs text-stone-400 mt-0.5">
                    Semua santri telah menyelesaikan pengembalian kitab.
                  </p>
                </div>
              ) : (
                filteredReturnLoans.map((loan) => {
                  const isLate = loan.status === 'terlambat';

                  return (
                    <div
                      key={loan.id}
                      className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-stone-50/80 px-2 rounded-xl transition"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-stone-700 bg-stone-100 px-2 py-0.5 rounded border border-stone-200">
                            {loan.kodeTransaksi}
                          </span>
                          <h4 className="font-bold text-sm text-stone-900">{loan.santriNama}</h4>
                          <span className="text-xs text-stone-500">({loan.santriKamar})</span>
                          {isLate ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-800 flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3" />
                              Terlambat
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                              Masih Aktif
                            </span>
                          )}
                        </div>

                        <div className="text-xs text-stone-600">
                          <strong>Kitab:</strong>{' '}
                          {loan.kitabList.map((k) => `${k.nama} (${k.jilid})`).join(', ')}
                        </div>

                        <div className="flex items-center gap-4 text-[11px] text-stone-500">
                          <span>Pinjam: {loan.tglPinjam}</span>
                          <span>•</span>
                          <span className={isLate ? 'text-red-700 font-bold' : ''}>
                            Batas Kembali: {loan.tglJatuhTempo}
                          </span>
                          {isLate && (
                            <>
                              <span>•</span>
                              <span className="text-red-800 font-bold">
                                Denda Ta'zir: Rp {loan.dendaTazir.toLocaleString('id-ID')}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {userRole !== 'pemantau' && (
                          <button
                            onClick={() => handleExecuteReturn(loan)}
                            className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white rounded-xl text-xs font-bold shadow-sm transition active:scale-95 flex items-center gap-1.5 cursor-pointer"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Proses Pengembalian</span>
                          </button>
                        )}
                        <button
                          onClick={() => onShowReceipt(loan, 'pinjam')}
                          className="p-2 border border-stone-300 hover:bg-stone-100 rounded-xl text-stone-600 transition cursor-pointer"
                          title="Cetak Ulang Struk Peminjaman"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
