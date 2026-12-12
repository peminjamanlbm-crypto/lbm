import React, { useState } from 'react';
import { PengaturanMadrasah, SesiKasir, ShiftKasir, UserKasir } from '../types';
import { sound } from '../lib/audio';
import { UserCheck, Clock, KeyRound, LogIn, LogOut, X, Shield, CheckCircle2 } from 'lucide-react';

interface LoginKasirModalProps {
  isOpen: boolean;
  onClose: () => void;
  pengaturan: PengaturanMadrasah;
  activeSesi: SesiKasir | null;
  onLoginSuccess: (sesi: SesiKasir) => void;
  onLogout: () => void;
}

export const LoginKasirModal: React.FC<LoginKasirModalProps> = ({
  isOpen,
  onClose,
  pengaturan,
  activeSesi,
  onLoginSuccess,
  onLogout,
}) => {
  const shifts: ShiftKasir[] = pengaturan.daftarShift && pengaturan.daftarShift.length > 0
    ? pengaturan.daftarShift
    : [
        { id: 'sh-1', namaShift: 'Shift Pagi (Dhuha)', jamMulai: '07:30', jamSelesai: '11:30' },
        { id: 'sh-2', namaShift: 'Shift Siang / Sore (Ashar)', jamMulai: '13:00', jamSelesai: '16:30' },
        { id: 'sh-3', namaShift: 'Shift Malam (Isya)', jamMulai: '19:30', jamSelesai: '22:00' },
      ];

  const cashiers: UserKasir[] = pengaturan.daftarKasir && pengaturan.daftarKasir.length > 0
    ? pengaturan.daftarKasir
    : [
        { id: 'usr-1', nama: pengaturan.namaPetugas || 'Ustadzah Siti Aminah', username: 'kasir1', pin: '1234', role: 'petugas' },
        { id: 'usr-2', nama: 'Ustadzah Fatimah Az-Zahra', username: 'kasir2', pin: '1234', role: 'petugas' },
      ];

  const [selectedUserId, setSelectedUserId] = useState<string>(activeSesi?.user.id || cashiers[0]?.id || '');
  const [selectedShiftId, setSelectedShiftId] = useState<string>(activeSesi?.shift.id || shifts[0]?.id || '');
  const [enteredPin, setEnteredPin] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  if (!isOpen) return null;

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const user = cashiers.find((u) => u.id === selectedUserId);
    const shift = shifts.find((s) => s.id === selectedShiftId);

    if (!user || !shift) {
      setErrorMsg('Pilih petugas kasir dan shift yang valid.');
      return;
    }

    // Verify PIN if user has one configured
    if (user.pin && enteredPin.trim() !== user.pin) {
      setErrorMsg('PIN sandi kasir salah! Silakan coba lagi.');
      sound.playWarning();
      return;
    }

    const newSesi: SesiKasir = {
      user,
      shift,
      waktuLogin: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
    };

    onLoginSuccess(newSesi);
    sound.playSuccess();
    setEnteredPin('');
    onClose();
  };

  const handleDoLogout = () => {
    onLogout();
    sound.playBeep();
    setShowLogoutConfirm(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto no-print">
      <div className="w-full max-w-md max-h-[92vh] rounded-2xl bg-white shadow-2xl border border-stone-200 overflow-hidden flex flex-col">
        {/* Modal Top Header */}
        <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-4 border-b border-stone-100 bg-stone-50">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 bg-emerald-100 text-emerald-800 rounded-lg shrink-0">
              <UserCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-stone-900 leading-tight truncate">
                {activeSesi ? 'Status Sesi & Shift Kasir' : 'Buka Kasir / Login Petugas'}
              </h3>
              <p className="text-xs text-stone-500">Pencatatan shift & petugas sirkulasi maktabah</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-200 transition cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          {/* Active Session Card if logged in */}
          {activeSesi && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  Sesi Kasir Sedang Aktif
                </span>
                <span className="text-xs font-mono font-bold bg-white px-2 py-0.5 rounded border border-emerald-300">
                  Masuk: {activeSesi.waktuLogin} WIB
                </span>
              </div>
              <div className="text-sm font-black">{activeSesi.user.nama}</div>
              <div className="text-xs text-emerald-800 flex items-center gap-2">
                <Clock className="w-3.5 h-3.5" />
                <span>
                  {activeSesi.shift.namaShift} ({activeSesi.shift.jamMulai} - {activeSesi.shift.jamSelesai})
                </span>
              </div>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            {/* Cashier selection */}
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1.5 flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-emerald-800" />
                <span>Pilih Petugas Kasir</span>
              </label>
              <select
                value={selectedUserId}
                onChange={(e) => setSelectedUserId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs font-semibold border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 bg-stone-50"
              >
                {cashiers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.nama} ({u.role === 'kepala_maktabah' ? 'Kepala Maktabah' : 'Petugas Kasir'})
                  </option>
                ))}
              </select>
            </div>

            {/* Shift selection */}
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1.5 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-emerald-800" />
                <span>Pilih Jadwal Shift Tugas</span>
              </label>
              <div className="grid grid-cols-1 gap-2">
                {shifts.map((s) => {
                  const isSelected = selectedShiftId === s.id;
                  return (
                    <button
                      type="button"
                      key={s.id}
                      onClick={() => setSelectedShiftId(s.id)}
                      className={`px-3.5 py-2.5 rounded-xl border text-left transition flex items-center justify-between cursor-pointer ${
                        isSelected
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-950 font-bold ring-2 ring-emerald-500/20'
                          : 'border-stone-200 bg-white hover:bg-stone-50 text-stone-700'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-bold">{s.namaShift}</div>
                        <div className="text-[11px] text-stone-500">
                          Jam: {s.jamMulai} - {s.jamSelesai} WIB
                        </div>
                      </div>
                      {isSelected && <CheckCircle2 className="w-4 h-4 text-emerald-700" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* PIN Input */}
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1.5 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-emerald-800" />
                  PIN Kasir
                </span>
                <span className="text-[10px] text-stone-400 font-normal">Default: 1234</span>
              </label>
              <input
                type="password"
                maxLength={6}
                value={enteredPin}
                onChange={(e) => setEnteredPin(e.target.value)}
                placeholder="Masukkan PIN (misal: 1234)"
                className="w-full px-3.5 py-2.5 text-xs font-mono border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 bg-stone-50"
              />
            </div>

            {errorMsg && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                {errorMsg}
              </div>
            )}

            {/* Inline Logout Confirmation */}
            {showLogoutConfirm && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs space-y-2 animate-fade-in">
                <p className="font-bold text-red-900">Yakin ingin mengakhiri sesi shift kasir saat ini?</p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowLogoutConfirm(false)}
                    className="flex-1 py-1.5 px-3 bg-white border border-stone-300 rounded-lg font-bold text-stone-700 hover:bg-stone-50 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={handleDoLogout}
                    className="flex-1 py-1.5 px-3 bg-red-700 hover:bg-red-800 text-white rounded-lg font-bold cursor-pointer"
                  >
                    Ya, Akhiri Shift
                  </button>
                </div>
              </div>
            )}

            {/* Action buttons */}
            <div className="flex items-center gap-2 pt-2">
              {activeSesi && !showLogoutConfirm && (
                <button
                  type="button"
                  onClick={() => setShowLogoutConfirm(true)}
                  className="px-4 py-2.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Keluar Shift</span>
                </button>
              )}

              <button
                type="submit"
                className="flex-1 px-4 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition active:scale-95 cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>{activeSesi ? 'Ganti Shift / Petugas' : 'Buka Kasir Sekarang'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
