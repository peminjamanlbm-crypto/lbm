import React, { useState } from 'react';
import {
  Shield,
  UserCheck,
  Smartphone,
  Key,
  LogIn,
  Eye,
  EyeOff,
  CheckCircle2,
  Clock,
  User,
  Users,
  AlertCircle,
  Cloud,
  CloudOff,
  Database,
  RefreshCw,
} from 'lucide-react';
import { PengaturanMadrasah, UserRole, ActiveSession, UserKasir, ShiftKasir } from '../types';
import { sound } from '../lib/audio';
import { resolveAdminPin } from '../lib/adminPin';
import { DEFAULT_PENGURUS_PIN, resolvePengurusPin } from '../lib/pengurusPin';
import { setActiveSession, setActiveSesiKasir } from '../lib/storage';
import { SyncSnapshot } from '../lib/syncStatus';

interface LoginPageProps {
  pengaturan: PengaturanMadrasah;
  onLoginSuccess: (session: ActiveSession) => void;
  isOnline?: boolean;
  syncSnapshot?: SyncSnapshot;
  activeWorkspaceName?: string;
  onOpenSyncModal?: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  pengaturan,
  onLoginSuccess,
  isOnline = true,
  syncSnapshot,
  activeWorkspaceName = 'Maktabah Utama',
  onOpenSyncModal,
}) => {
  const [selectedRole, setSelectedRole] = useState<UserRole>(() => {
    if (typeof window !== 'undefined') {
      const paramRole = new URLSearchParams(window.location.search).get('role');
      if (paramRole === 'kasir' || paramRole === 'pemantau' || paramRole === 'admin') {
        return paramRole;
      }
    }
    return 'kasir';
  });

  // Kasir Role States
  const defaultCashiers: UserKasir[] =
    pengaturan.daftarKasir && pengaturan.daftarKasir.length > 0
      ? pengaturan.daftarKasir
      : [
          { id: 'usr-1', nama: 'Ustadzah Siti Aminah', username: 'kasir1', pin: '1234', role: 'petugas' },
          { id: 'usr-2', nama: 'Ustadzah Fatimah Az-Zahra', username: 'kasir2', pin: '1234', role: 'petugas' },
          { id: 'usr-3', nama: 'Ustadzah Khadijah', username: 'kasir3', pin: '1234', role: 'petugas' },
          { id: 'usr-4', nama: 'Ustadzah Aisyah', username: 'kasir4', pin: '1234', role: 'petugas' },
          { id: 'usr-5', nama: 'Ustadzah Maryam', username: 'kasir5', pin: '1234', role: 'petugas' },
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

  const [errorMessage, setErrorMessage] = useState<string | null>(null);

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
      shiftName: 'Mode Pantau Asatidzah & Asrama Putri',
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
    <div className="min-h-screen relative overflow-hidden bg-gradient-to-br from-[#022c22] via-[#043d2e] to-[#065f46] text-stone-100 flex flex-col justify-between p-4 sm:p-6 lg:p-8 font-sans selection:bg-emerald-500 selection:text-white">
      {/* Subtle Ambient Emerald Light Orbs */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-emerald-400/15 blur-3xl" />
        <div className="absolute bottom-0 right-0 w-[28rem] h-[28rem] rounded-full bg-teal-300/10 blur-3xl" />
      </div>

      {/* Center Content */}
      <div className="relative z-10 max-w-lg w-full mx-auto my-auto py-3 sm:py-4 space-y-5 sm:space-y-6">
        {/* Institution Header */}
        <div className="flex flex-col items-center text-center gap-2.5 sm:gap-3">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white/95 p-1.5 shadow-xl border border-white/70 flex items-center justify-center backdrop-blur-md">
            <img
              src={pengaturan.logoUrl || '/logo.png'}
              alt="Logo Madrasah"
              onError={(e) => {
                const img = e.currentTarget;
                if (!img.dataset.fallback) {
                  img.dataset.fallback = '1';
                  img.src = '/logo.png';
                }
              }}
              className="w-full h-full object-contain"
            />
          </div>

          <div className="px-1">
            <h1 className="text-lg sm:text-2xl font-extrabold text-white tracking-tight text-balance">
              {pengaturan.namaMadrasah}
            </h1>
            <p className="text-xs sm:text-sm text-emerald-200/85 font-medium mt-1 leading-relaxed text-balance max-w-md mx-auto">
              {pengaturan.pesantren}
            </p>
          </div>
        </div>

        {/* Minimalist Frosted Glass Login Card */}
        <div className="bg-white/88 backdrop-blur-2xl text-stone-900 rounded-2xl sm:rounded-3xl shadow-[0_24px_64px_-12px_rgba(2,44,34,0.45)] border border-white/75 overflow-hidden">
          {/* Role Switcher */}
          <div className="p-4 sm:p-5 sm:pb-4 border-b border-emerald-950/8 bg-emerald-50/40">
            <div className="grid grid-cols-3 gap-2 p-1 rounded-2xl bg-emerald-950/[0.06]">
              <button
                type="button"
                onClick={() => {
                  sound.playBeep();
                  setSelectedRole('kasir');
                  setErrorMessage(null);
                }}
                className={`py-2.5 px-2 rounded-xl text-xs font-bold transition flex flex-col items-center gap-1 cursor-pointer ${
                  selectedRole === 'kasir'
                    ? 'bg-emerald-800 text-white shadow-sm'
                    : 'text-stone-600 hover:text-emerald-950'
                }`}
              >
                <UserCheck className="w-4 h-4" />
                <span>Kasir</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  sound.playBeep();
                  setSelectedRole('pemantau');
                  setErrorMessage(null);
                }}
                className={`py-2.5 px-2 rounded-xl text-xs font-bold transition flex flex-col items-center gap-1 cursor-pointer ${
                  selectedRole === 'pemantau'
                    ? 'bg-emerald-800 text-white shadow-sm'
                    : 'text-stone-600 hover:text-emerald-950'
                }`}
              >
                <Smartphone className="w-4 h-4" />
                <span>Pengurus</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  sound.playBeep();
                  setSelectedRole('admin');
                  setErrorMessage(null);
                }}
                className={`py-2.5 px-2 rounded-xl text-xs font-bold transition flex flex-col items-center gap-1 cursor-pointer ${
                  selectedRole === 'admin'
                    ? 'bg-emerald-950 text-white shadow-sm'
                    : 'text-stone-600 hover:text-emerald-950'
                }`}
              >
                <Shield className="w-4 h-4" />
                <span>Admin</span>
              </button>
            </div>
          </div>

          {/* Error Alert */}
          {errorMessage && (
            <div className="mx-6 mt-5 p-3 bg-red-50/90 border border-red-200 rounded-xl text-red-900 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-700 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Form Body */}
          <div className="p-4 sm:p-6">
            {selectedRole === 'kasir' && (
              <form onSubmit={handleKasirSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-stone-800 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <User className="w-4 h-4 text-emerald-700" />
                      <span>Petugas Kasir</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomKasir(!isCustomKasir);
                        setCustomKasirNama('');
                      }}
                      className="text-[11px] text-emerald-700 hover:text-emerald-900 font-semibold cursor-pointer"
                    >
                      {isCustomKasir ? 'Pilih dari daftar' : '+ Nama baru'}
                    </button>
                  </label>

                  {isCustomKasir ? (
                    <input
                      type="text"
                      value={customKasirNama}
                      onChange={(e) => setCustomKasirNama(e.target.value)}
                      placeholder="Ketik nama petugas kasir..."
                      className="w-full px-3.5 py-2.5 text-xs font-semibold glass-input text-stone-900"
                      autoFocus
                    />
                  ) : (
                    <select
                      value={selectedKasirId}
                      onChange={(e) => setSelectedKasirId(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-xs font-semibold glass-input text-stone-900 cursor-pointer"
                    >
                      {defaultCashiers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nama} {c.username ? `(${c.username})` : ''}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-emerald-700" />
                    <span>Shift Kerja</span>
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {defaultShifts.map((s) => (
                      <button
                        type="button"
                        key={s.id}
                        onClick={() => setSelectedShiftId(s.id)}
                        className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                          selectedShiftId === s.id
                            ? 'bg-emerald-50 border-emerald-600 text-emerald-950 font-bold'
                            : 'bg-white/60 border-emerald-900/10 text-stone-700 hover:bg-white'
                        }`}
                      >
                        <div className="text-xs font-bold truncate">{s.namaShift}</div>
                        <div className="text-[10px] text-stone-500 mt-0.5 tabular-nums">
                          {s.jamMulai} - {s.jamSelesai}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
                      <Key className="w-4 h-4 text-emerald-700" />
                      <span>PIN Kasir</span>
                    </label>
                    <span className="text-[11px] text-stone-500 font-mono">Bawaan: 1234</span>
                  </div>
                  <div className="relative">
                    <input
                      type={showKasirPin ? 'text' : 'password'}
                      value={kasirPin}
                      onChange={(e) => setKasirPin(e.target.value)}
                      placeholder="Masukkan PIN kasir..."
                      className="w-full px-3.5 py-2.5 text-xs font-mono font-bold glass-input text-stone-900 pr-10"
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

                <button
                  type="submit"
                  className="w-full py-3 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs sm:text-sm font-bold shadow-md transition active:scale-98 flex items-center justify-center gap-2 cursor-pointer mt-2"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Masuk Kasir</span>
                </button>
              </form>
            )}

            {selectedRole === 'pemantau' && (
              <form onSubmit={handlePengurusSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-stone-800 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-emerald-700" />
                      <span>Nama / Bagian Pengurus</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomPengurus(!isCustomPengurus);
                        setCustomPengurusNama('');
                      }}
                      className="text-[11px] text-emerald-700 hover:text-emerald-900 font-semibold cursor-pointer"
                    >
                      {isCustomPengurus ? 'Pilih dari daftar' : '+ Ketik nama'}
                    </button>
                  </label>

                  {isCustomPengurus ? (
                    <input
                      type="text"
                      value={customPengurusNama}
                      onChange={(e) => setCustomPengurusNama(e.target.value)}
                      placeholder="Contoh: Ustadzah Aminah / Kamar Az-Zahra D-07..."
                      className="w-full px-3.5 py-2.5 text-xs font-semibold glass-input text-stone-900"
                      autoFocus
                    />
                  ) : (
                    <select
                      value={pengurusNama}
                      onChange={(e) => setPengurusNama(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-xs font-semibold glass-input text-stone-900 cursor-pointer"
                    >
                      <option value="Bagian Keamanan Pondok (Kamtib)">Bagian Keamanan Pondok (Kamtib)</option>
                      <option value="Pengurus Asrama Putri">Pengurus Asrama Putri</option>
                      <option value="Dewan Asatidzah Madrasah">Dewan Asatidzah Madrasah</option>
                      <option value="Lurah Pondok Pesantren Putri">Lurah Pondok Pesantren Putri</option>
                      <option value="Pembina Perpustakaan">Pembina Perpustakaan</option>
                    </select>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
                      <Key className="w-4 h-4 text-emerald-700" />
                      <span>PIN Akses Pengurus</span>
                    </label>
                    <span className="text-[11px] text-stone-500 font-mono">Bawaan: {DEFAULT_PENGURUS_PIN}</span>
                  </div>
                  <div className="relative">
                    <input
                      type={showPengurusPin ? 'text' : 'password'}
                      value={pengurusPin}
                      onChange={(e) => setPengurusPin(e.target.value)}
                      placeholder="Masukkan PIN pengurus..."
                      className="w-full px-3.5 py-2.5 text-xs font-mono font-bold glass-input text-stone-900 pr-10"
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

                <div className="glass-subtle p-3 text-xs space-y-1.5 text-stone-700">
                  <div className="flex items-center gap-2 text-[11px]">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    <span>Pantau santri menunggak, statistik, & cetak pengumuman mading</span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px]">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    <span>Akses baca-saja agar aman dari kesalahan input transaksi</span>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-3 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs sm:text-sm font-bold shadow-md transition active:scale-98 flex items-center justify-center gap-2 cursor-pointer mt-2"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Masuk Mode Pantau</span>
                </button>
              </form>
            )}

            {selectedRole === 'admin' && (
              <form onSubmit={handleAdminSubmit} className="space-y-4">
                <p className="text-xs text-stone-600 leading-relaxed">
                  Akses penuh Kepala Maktabah untuk mengelola tarif ta'zir, master santri & kitab, impor Excel, dan database aplikasi.
                </p>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
                      <Key className="w-4 h-4 text-emerald-800" />
                      <span>PIN Master Admin</span>
                    </label>
                    <span className="text-[11px] text-stone-500 font-mono">Bawaan: 123456</span>
                  </div>
                  <div className="relative">
                    <input
                      type={showAdminPin ? 'text' : 'password'}
                      value={adminPinInput}
                      onChange={(e) => setAdminPinInput(e.target.value)}
                      placeholder="Masukkan PIN Admin..."
                      className="w-full px-3.5 py-2.5 text-xs font-mono font-bold glass-input text-stone-900 pr-10"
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

                <button
                  type="submit"
                  className="w-full py-3 bg-emerald-950 hover:bg-black text-white rounded-xl text-xs sm:text-sm font-bold shadow-md transition active:scale-98 flex items-center justify-center gap-2 cursor-pointer mt-2"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Masuk sebagai Admin</span>
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Centered Workspace & Sync Button (below login card, not above logo) */}
        <div className="flex justify-center px-2">
          <button
            type="button"
            onClick={onOpenSyncModal}
            className={`inline-flex max-w-full items-center gap-2 px-3.5 sm:px-4 py-2.5 rounded-2xl backdrop-blur-md border text-xs font-semibold transition cursor-pointer ${
              !isOnline || syncSnapshot?.status === 'offline'
                ? 'bg-amber-500/20 hover:bg-amber-500/28 border-amber-300/35 text-amber-50'
                : 'bg-white/10 hover:bg-white/16 border-white/15 text-emerald-50'
            }`}
            title="Kelola Sinkronisasi & Buat Aplikasi / Database Baru"
          >
            {!isOnline || syncSnapshot?.status === 'offline' ? (
              <>
                <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
                <CloudOff className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              </>
            ) : syncSnapshot?.status === 'syncing' ? (
              <RefreshCw className="w-3.5 h-3.5 text-emerald-300 animate-spin shrink-0" />
            ) : syncSnapshot?.cloudConnected ? (
              <>
                <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                <Cloud className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              </>
            ) : (
              <>
                <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                <Database className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              </>
            )}
            <span className="truncate max-w-[130px] sm:max-w-[220px]">{activeWorkspaceName}</span>
            <span className="text-emerald-300/70 shrink-0">·</span>
            <span className="text-[11px] font-bold whitespace-nowrap shrink-0">
              {!isOnline || syncSnapshot?.status === 'offline'
                ? 'Offline'
                : syncSnapshot?.status === 'syncing'
                ? 'Online · Sync...'
                : syncSnapshot?.cloudConnected
                ? 'Online · Cloud'
                : 'Online · Lokal'}
            </span>
            {syncSnapshot && syncSnapshot.pendingCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-amber-400 text-emerald-950 text-[10px] font-bold tabular-nums shrink-0">
                {syncSnapshot.pendingCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Quiet Footer */}
      <div className="relative z-10 text-center text-[11px] text-emerald-200/75 px-3 leading-relaxed text-balance">
        {pengaturan.namaMadrasah} · {pengaturan.pesantren}
      </div>
    </div>
  );
};
