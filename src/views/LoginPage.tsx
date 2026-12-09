import React, { useState } from 'react';
import {
  Shield,
  UserCheck,
  Smartphone,
  Key,
  LogIn,
  Eye,
  EyeOff,
  BookOpen,
  CheckCircle2,
  Clock,
  User,
  Users,
  AlertCircle,
  HelpCircle,
} from 'lucide-react';
import { PengaturanMadrasah, UserRole, ActiveSession, UserKasir, ShiftKasir } from '../types';
import { sound } from '../lib/audio';
import { resolveAdminPin } from '../lib/adminPin';
import { DEFAULT_PENGURUS_PIN, resolvePengurusPin } from '../lib/pengurusPin';
import { setActiveSession, setActiveSesiKasir } from '../lib/storage';

interface LoginPageProps {
  pengaturan: PengaturanMadrasah;
  onLoginSuccess: (session: ActiveSession) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ pengaturan, onLoginSuccess }) => {
  const [selectedRole, setSelectedRole] = useState<UserRole>('kasir');

  // Kasir Role States
  const defaultCashiers: UserKasir[] =
    pengaturan.daftarKasir && pengaturan.daftarKasir.length > 0
      ? pengaturan.daftarKasir
      : [
          { id: 'usr-1', nama: 'Ust. Ahmad Zarkasyi', username: 'kasir1', pin: '1234', role: 'petugas' },
          { id: 'usr-2', nama: 'Ust. Muhammad Mansyur', username: 'kasir2', pin: '1234', role: 'petugas' },
          { id: 'usr-3', nama: 'Ust. M. Syukron', username: 'kasir3', pin: '1234', role: 'petugas' },
          { id: 'usr-4', nama: 'Ust. Zainul Arifin', username: 'kasir4', pin: '1234', role: 'petugas' },
          { id: 'usr-5', nama: 'Ust. Abdullah', username: 'kasir5', pin: '1234', role: 'petugas' },
        ];

  const defaultShifts: ShiftKasir[] =
    pengaturan.daftarShift && pengaturan.daftarShift.length > 0
      ? pengaturan.daftarShift
      : [
          { id: 'sh-1', namaShift: 'Shift Pagi (Dhuha)', jamMulai: '07:30', jamSelesai: '11:30' },
          { id: 'sh-2', namaShift: 'Shift Siang / Sore (Ashar)', jamMulai: '13:00', jamSelesai: '16:30' },
          { id: 'sh-3', namaShift: 'Shift Malam (Isya)', jamMulai: '19:30', jamSelesai: '22:00' },
        ];

  const [selectedKasirId, setSelectedKasirId] = useState<string>(defaultCashiers[0]?.id || 'usr-1');
  const [customKasirNama, setCustomKasirNama] = useState<string>('');
  const [isCustomKasir, setIsCustomKasir] = useState<boolean>(false);
  const [selectedShiftId, setSelectedShiftId] = useState<string>(defaultShifts[0]?.id || 'sh-1');
  const [kasirPin, setKasirPin] = useState<string>('');
  const [showKasirPin, setShowKasirPin] = useState<boolean>(false);

  // Pengurus Role States
  const [pengurusNama, setPengurusNama] = useState<string>('Bagian Keamanan Pondok (Kamtib)');
  const [customPengurusNama, setCustomPengurusNama] = useState<string>('');
  const [isCustomPengurus, setIsCustomPengurus] = useState<boolean>(false);
  const [pengurusPin, setPengurusPin] = useState<string>('');
  const [showPengurusPin, setShowPengurusPin] = useState<boolean>(false);

  // Admin Role States
  const [adminPinInput, setAdminPinInput] = useState<string>('');
  const [showAdminPin, setShowAdminPin] = useState<boolean>(false);

  // Error feedback
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Handlers
  const handleKasirSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    let cashierName = '';
    let cashierPinExpected = '1234';

    if (isCustomKasir) {
      if (!customKasirNama.trim()) {
        setErrorMessage('Silakan ketik nama petugas kasir.');
        sound.playWarning();
        return;
      }
      cashierName = customKasirNama.trim();
    } else {
      const found = defaultCashiers.find((c) => c.id === selectedKasirId);
      if (found) {
        cashierName = found.nama;
        cashierPinExpected = found.pin || '1234';
      } else {
        cashierName = defaultCashiers[0]?.nama || 'Petugas Kasir';
      }
    }

    // Verify PIN if entered
    if (kasirPin.trim() && kasirPin.trim() !== cashierPinExpected && kasirPin.trim() !== '1234') {
      setErrorMessage(`PIN Kasir salah! (PIN bawaan petugas: ${cashierPinExpected})`);
      sound.playWarning();
      return;
    }

    const shiftFound = defaultShifts.find((s) => s.id === selectedShiftId) || defaultShifts[0];

    const session: ActiveSession = {
      role: 'kasir',
      userName: cashierName,
      userId: isCustomKasir ? `custom-${Date.now()}` : selectedKasirId,
      shiftName: shiftFound.namaShift,
      loginTime: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
    };

    // Also sync to active kasir session for POS
    setActiveSesiKasir({
      user: {
        id: session.userId || 'usr-kasir',
        nama: session.userName,
        username: 'kasir',
        pin: kasirPin || '1234',
        role: 'petugas',
      },
      shift: shiftFound,
      waktuLogin: session.loginTime,
    });

    setActiveSession(session);
    sound.playSuccess();
    onLoginSuccess(session);
  };

  const handlePengurusSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const expectedPin = resolvePengurusPin(pengaturan.pinPengurus);
    if (pengurusPin.trim() !== expectedPin) {
      setErrorMessage('PIN Pengurus salah! Silakan periksa kembali.');
      sound.playWarning();
      return;
    }

    const finalName = isCustomPengurus
      ? customPengurusNama.trim() || 'Pengurus Pondok'
      : pengurusNama;

    const session: ActiveSession = {
      role: 'pemantau',
      userName: finalName,
      shiftName: 'Mode Pantau Asatidz & Asrama',
      loginTime: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
    };

    setActiveSession(session);
    sound.playSuccess();
    onLoginSuccess(session);
  };

  const handleAdminSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const validPin = resolveAdminPin(pengaturan.pinAdmin);
    if (adminPinInput.trim() !== validPin) {
      setErrorMessage('PIN Master Admin salah! Silakan periksa kembali.');
      sound.playWarning();
      return;
    }

    const session: ActiveSession = {
      role: 'admin',
      userName: pengaturan.namaPetugas || 'Kepala Maktabah',
      shiftName: 'Akses Penuh Administrator',
      loginTime: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
    };

    setActiveSession(session);
    sound.playSuccess();
    onLoginSuccess(session);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-950 via-stone-900 to-emerald-900 text-stone-100 flex flex-col justify-between p-4 sm:p-6 lg:p-8 font-sans selection:bg-emerald-600 selection:text-white">
      {/* Top Islamic Emblem & Welcome Header */}
      <div className="max-w-4xl w-full mx-auto text-center pt-2 sm:pt-6">
        {/* Institution Badge & Title */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 my-2">
          {pengaturan.logoUrl ? (
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white/95 p-2 shadow-xl border-2 border-emerald-500/40 flex items-center justify-center flex-shrink-0 backdrop-blur-xs">
              <img
                src={pengaturan.logoUrl}
                alt="Logo Madrasah"
                className="max-w-full max-h-full object-contain"
              />
            </div>
          ) : (
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-emerald-800 to-emerald-950 border-2 border-emerald-400/40 p-2 shadow-xl flex items-center justify-center flex-shrink-0 text-white">
              <div className="text-center leading-none">
                <span className="block text-[9px] font-bold font-arabic text-emerald-300">معهد</span>
                <span className="block text-xs font-black tracking-wider text-amber-300">SALAFI</span>
                <span className="block text-[8px] tracking-widest text-emerald-200">MAKTABAH</span>
              </div>
            </div>
          )}

          <div className="text-center sm:text-left">
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-black text-white uppercase tracking-tight drop-shadow-md">
              {pengaturan.namaMadrasah}
            </h1>
            <p className="text-xs sm:text-sm text-emerald-300 font-semibold tracking-wide mt-0.5">
              {pengaturan.pesantren}
            </p>
            <p className="text-[11px] text-stone-400 hidden sm:block mt-0.5">
              {pengaturan.alamat}
            </p>
          </div>
        </div>
      </div>

      {/* Main Login Card */}
      <div className="max-w-xl w-full mx-auto my-6 bg-white/95 text-stone-900 rounded-3xl shadow-2xl border border-emerald-500/30 overflow-hidden backdrop-blur-md">
        {/* Card Header & Role Switcher */}
        <div className="bg-stone-50 border-b border-stone-200 p-4 sm:p-5">
          <div className="text-center mb-3">
            <span className="text-[11px] uppercase tracking-widest font-black text-emerald-800 bg-emerald-100/80 px-3 py-1 rounded-full border border-emerald-300">
              Pilih Peran Masuk Sistem
            </span>
            <h2 className="text-base sm:text-lg font-black text-stone-900 mt-2">
              Masuk ke Aplikasi Sirkulasi Maktabah
            </h2>
            <p className="text-xs text-stone-500">
              Silakan pilih peran tugas Anda untuk membuka akses yang sesuai:
            </p>
          </div>

          {/* 3 Role Selection Buttons */}
          <div className="grid grid-cols-3 gap-2">
            {/* 1. Kasir Role Tab */}
            <button
              type="button"
              onClick={() => {
                sound.playBeep();
                setSelectedRole('kasir');
                setErrorMessage(null);
              }}
              className={`p-3 rounded-2xl border transition flex flex-col items-center justify-center gap-1.5 cursor-pointer text-center ${
                selectedRole === 'kasir'
                  ? 'bg-emerald-800 text-white border-emerald-900 shadow-md ring-2 ring-emerald-500'
                  : 'bg-white text-stone-700 hover:bg-stone-100 border-stone-200'
              }`}
            >
              <div
                className={`p-2 rounded-xl ${
                  selectedRole === 'kasir' ? 'bg-emerald-700 text-white' : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                <UserCheck className="w-5 h-5" />
              </div>
              <span className="text-xs font-black">Kasir Petugas</span>
              <span className={`text-[10px] ${selectedRole === 'kasir' ? 'text-emerald-200' : 'text-stone-500'}`}>
                Pilih User Kasir
              </span>
            </button>

            {/* 2. Pengurus Role Tab */}
            <button
              type="button"
              onClick={() => {
                sound.playBeep();
                setSelectedRole('pemantau');
                setErrorMessage(null);
              }}
              className={`p-3 rounded-2xl border transition flex flex-col items-center justify-center gap-1.5 cursor-pointer text-center ${
                selectedRole === 'pemantau'
                  ? 'bg-amber-700 text-white border-amber-800 shadow-md ring-2 ring-amber-400'
                  : 'bg-white text-stone-700 hover:bg-stone-100 border-stone-200'
              }`}
            >
              <div
                className={`p-2 rounded-xl ${
                  selectedRole === 'pemantau' ? 'bg-amber-600 text-white' : 'bg-amber-100 text-amber-800'
                }`}
              >
                <Smartphone className="w-5 h-5" />
              </div>
              <span className="text-xs font-black">Pengurus / Asatidz</span>
              <span className={`text-[10px] ${selectedRole === 'pemantau' ? 'text-amber-200' : 'text-stone-500'}`}>
                Mode Pantau HP
              </span>
            </button>

            {/* 3. Admin Role Tab */}
            <button
              type="button"
              onClick={() => {
                sound.playBeep();
                setSelectedRole('admin');
                setErrorMessage(null);
              }}
              className={`p-3 rounded-2xl border transition flex flex-col items-center justify-center gap-1.5 cursor-pointer text-center ${
                selectedRole === 'admin'
                  ? 'bg-purple-900 text-white border-purple-950 shadow-md ring-2 ring-purple-400'
                  : 'bg-white text-stone-700 hover:bg-stone-100 border-stone-200'
              }`}
            >
              <div
                className={`p-2 rounded-xl ${
                  selectedRole === 'admin' ? 'bg-purple-800 text-white' : 'bg-purple-100 text-purple-800'
                }`}
              >
                <Shield className="w-5 h-5" />
              </div>
              <span className="text-xs font-black">Admin Maktabah</span>
              <span className={`text-[10px] ${selectedRole === 'admin' ? 'text-purple-200' : 'text-stone-500'}`}>
                Akses Penuh PIN
              </span>
            </button>
          </div>
        </div>

        {/* Error Alert Message */}
        {errorMessage && (
          <div className="mx-6 mt-4 p-3 bg-red-50 border border-red-200 rounded-xl text-red-900 text-xs flex items-center gap-2 animate-fade-in">
            <AlertCircle className="w-4 h-4 text-red-700 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Card Body - Content changes based on selected role */}
        <div className="p-6">
          {/* ======================= ROLE 1: KASIR ======================= */}
          {selectedRole === 'kasir' && (
            <form onSubmit={handleKasirSubmit} className="space-y-4">
              <div className="bg-emerald-50/70 border border-emerald-200 p-3 rounded-2xl flex items-start gap-2.5 text-xs text-emerald-950">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <div className="leading-snug">
                  <strong>Peran Kasir Sirkulasi:</strong> Bertugas melayani peminjaman & pengembalian kitab santri, scan barcode kartu santri, serta mencetak struk thermal.
                </div>
              </div>

              {/* 1. Pilih User Kasir */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-stone-800 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <User className="w-4 h-4 text-emerald-700" />
                    <span>Pilih Petugas / User Kasir:</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setIsCustomKasir(!isCustomKasir);
                      setCustomKasirNama('');
                    }}
                    className="text-[11px] text-emerald-700 hover:text-emerald-900 font-semibold underline cursor-pointer"
                  >
                    {isCustomKasir ? 'Pilih dari Daftar Kasir' : '+ Tambah Nama Baru'}
                  </button>
                </label>

                {isCustomKasir ? (
                  <input
                    type="text"
                    value={customKasirNama}
                    onChange={(e) => setCustomKasirNama(e.target.value)}
                    placeholder="Ketik nama petugas kasir (contoh: Ust. Ahmad Fauzi)..."
                    className="w-full px-4 py-2.5 text-xs font-bold border border-emerald-400 bg-white rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 text-stone-900"
                    autoFocus
                  />
                ) : (
                  <select
                    value={selectedKasirId}
                    onChange={(e) => setSelectedKasirId(e.target.value)}
                    className="w-full px-4 py-2.5 text-xs font-bold border border-stone-300 bg-stone-50 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 text-stone-900 cursor-pointer"
                  >
                    {defaultCashiers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nama} {c.username ? `(${c.username})` : ''}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* 2. Pilih Shift Kerja Kasir */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-emerald-700" />
                  <span>Pilih Shift Kerja Sirkulasi:</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {defaultShifts.map((s) => (
                    <button
                      type="button"
                      key={s.id}
                      onClick={() => setSelectedShiftId(s.id)}
                      className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                        selectedShiftId === s.id
                          ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-500 text-emerald-950 font-bold'
                          : 'bg-stone-50 border-stone-200 text-stone-700 hover:bg-white'
                      }`}
                    >
                      <div className="text-xs font-bold truncate">{s.namaShift}</div>
                      <div className="text-[10px] text-stone-500 mt-0.5">
                        {s.jamMulai} - {s.jamSelesai}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* 3. PIN Kasir */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
                    <Key className="w-4 h-4 text-emerald-700" />
                    <span>PIN Sandi Kasir:</span>
                  </label>
                  <span className="text-[10px] text-stone-500 font-mono">Bawaan: 1234</span>
                </div>
                <div className="relative">
                  <input
                    type={showKasirPin ? 'text' : 'password'}
                    value={kasirPin}
                    onChange={(e) => setKasirPin(e.target.value)}
                    placeholder="Masukkan PIN (default: 1234)..."
                    className="w-full px-4 py-2.5 text-xs font-mono font-bold border border-stone-300 bg-stone-50 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 text-stone-900 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKasirPin(!showKasirPin)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
                  >
                    {showKasirPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                className="w-full py-3 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs sm:text-sm font-black tracking-wide shadow-lg transition active:scale-98 flex items-center justify-center gap-2 cursor-pointer mt-2"
              >
                <LogIn className="w-4 h-4" />
                <span>Masuk Kasir & Buka Shift Sirkulasi</span>
              </button>
            </form>
          )}

          {/* ======================= ROLE 2: PENGURUS ======================= */}
          {selectedRole === 'pemantau' && (
            <form onSubmit={handlePengurusSubmit} className="space-y-4">
              <div className="bg-amber-50 border border-amber-200 p-3 rounded-2xl flex items-start gap-2.5 text-xs text-amber-950">
                <Smartphone className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div className="leading-snug">
                  <strong>Mode Pantau Pengurus Asrama & Asatidz:</strong> Dikhususkan untuk dewan asatidz dan pengurus asrama / keamanan guna memantau santri yang menunggak kitab, mencetak pengumuman mading, serta memeriksa stok kitab secara aman tanpa risiko salah klik sirkulasi kasir.
                </div>
              </div>

              {/* Nama / Bagian Pengurus */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-stone-800 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-amber-700" />
                    <span>Nama / Bagian Pengurus:</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setIsCustomPengurus(!isCustomPengurus);
                      setCustomPengurusNama('');
                    }}
                    className="text-[11px] text-amber-700 hover:text-amber-900 font-semibold underline cursor-pointer"
                  >
                    {isCustomPengurus ? 'Pilih dari Daftar' : '+ Ketik Nama Sendiri'}
                  </button>
                </label>

                {isCustomPengurus ? (
                  <input
                    type="text"
                    value={customPengurusNama}
                    onChange={(e) => setCustomPengurusNama(e.target.value)}
                    placeholder="Contoh: Ust. Nuruddin / Pengurus Kamar D-07..."
                    className="w-full px-4 py-2.5 text-xs font-bold border border-amber-400 bg-white rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 text-stone-900"
                    autoFocus
                  />
                ) : (
                  <select
                    value={pengurusNama}
                    onChange={(e) => setPengurusNama(e.target.value)}
                    className="w-full px-4 py-2.5 text-xs font-bold border border-stone-300 bg-stone-50 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 text-stone-900 cursor-pointer"
                  >
                    <option value="Bagian Keamanan Pondok (Kamtib)">Bagian Keamanan Pondok (Kamtib)</option>
                    <option value="Pengurus Asrama Santri">Pengurus Asrama Santri</option>
                    <option value="Dewan Asatidz Madrasah">Dewan Asatidz Madrasah</option>
                    <option value="Lurah Pondok Pesantren">Lurah Pondok Pesantren</option>
                    <option value="Pembina Perpustakaan">Pembina Perpustakaan</option>
                  </select>
                )}
              </div>

              {/* PIN Pengurus */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
                    <Key className="w-4 h-4 text-amber-700" />
                    <span>PIN Akses Pengurus:</span>
                  </label>
                  <span className="text-[10px] text-stone-500 font-mono">Bawaan: {DEFAULT_PENGURUS_PIN}</span>
                </div>
                <div className="relative">
                  <input
                    type={showPengurusPin ? 'text' : 'password'}
                    value={pengurusPin}
                    onChange={(e) => setPengurusPin(e.target.value)}
                    placeholder={`Masukkan PIN Pengurus (default: ${DEFAULT_PENGURUS_PIN})...`}
                    className="w-full px-4 py-2.5 text-xs font-mono font-bold border border-stone-300 bg-stone-50 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 text-stone-900 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPengurusPin(!showPengurusPin)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
                  >
                    {showPengurusPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Feature Checklist for Pengurus */}
              <div className="bg-stone-50 border border-stone-200 rounded-xl p-3 text-xs space-y-1.5 text-stone-700">
                <div className="font-bold text-stone-900 text-[11px] uppercase tracking-wider">
                  Fitur yang Tersedia untuk Pengurus:
                </div>
                <div className="flex items-center gap-2 text-[11px]">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Lihat daftar santri yang terlambat & menunggak kitab</span>
                </div>
                <div className="flex items-center gap-2 text-[11px]">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Cetak lembaran pengumuman tunggakan untuk mading asrama</span>
                </div>
                <div className="flex items-center gap-2 text-[11px]">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Cari santri, cek stok kitab, dan pantau grafik laporan</span>
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                className="w-full py-3 bg-amber-700 hover:bg-amber-800 text-white rounded-xl text-xs sm:text-sm font-black tracking-wide shadow-lg transition active:scale-98 flex items-center justify-center gap-2 cursor-pointer mt-2"
              >
                <LogIn className="w-4 h-4" />
                <span>Masuk sebagai Pengurus (Mode Pantau)</span>
              </button>
            </form>
          )}

          {/* ======================= ROLE 3: ADMIN ======================= */}
          {selectedRole === 'admin' && (
            <form onSubmit={handleAdminSubmit} className="space-y-4">
              <div className="bg-purple-50 border border-purple-200 p-3 rounded-2xl flex items-start gap-2.5 text-xs text-purple-950">
                <Shield className="w-4 h-4 text-purple-700 shrink-0 mt-0.5" />
                <div className="leading-snug">
                  <strong>Hak Akses Penuh Administrator:</strong> Khusus Kepala Maktabah / Pengelola Sistem untuk mengubah tarif denda, pengaturan madrasah, tambah/edit data master santri & kitab, ekspor/impor Excel, dan pengaturan server lokal.
                </div>
              </div>

              {/* PIN Master Admin */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
                    <Key className="w-4 h-4 text-purple-700" />
                    <span>PIN Master Administrator:</span>
                  </label>
                  <span className="text-[10px] text-stone-500 font-mono">Bawaan: 123456</span>
                </div>
                <div className="relative">
                  <input
                    type={showAdminPin ? 'text' : 'password'}
                    value={adminPinInput}
                    onChange={(e) => setAdminPinInput(e.target.value)}
                    placeholder="Masukkan PIN Master Admin..."
                    className="w-full px-4 py-2.5 text-xs font-mono font-bold border border-stone-300 bg-stone-50 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-600 text-stone-900 pr-10"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => setShowAdminPin(!showAdminPin)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
                  >
                    {showAdminPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                className="w-full py-3 bg-purple-900 hover:bg-purple-950 text-white rounded-xl text-xs sm:text-sm font-black tracking-wide shadow-lg transition active:scale-98 flex items-center justify-center gap-2 cursor-pointer mt-2"
              >
                <LogIn className="w-4 h-4" />
                <span>Masuk sebagai Admin Penuh (Kepala Maktabah)</span>
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Footer Info */}
      <div className="text-center text-xs text-emerald-400/80 pb-2">
        <p className="text-[11px] text-stone-400">
          {pengaturan.namaMadrasah} • {pengaturan.pesantren}
        </p>
      </div>
    </div>
  );
};
