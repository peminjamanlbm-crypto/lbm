import React from 'react';
import { LogOut, X, AlertTriangle, Shield, User, Clock } from 'lucide-react';
import { ActiveSession } from '../types';
import { sound } from '../lib/audio';

interface LogoutConfirmModalProps {
  isOpen: boolean;
  session: ActiveSession | null;
  onConfirm: () => void;
  onCancel: () => void;
}

export const LogoutConfirmModal: React.FC<LogoutConfirmModalProps> = ({
  isOpen,
  session,
  onConfirm,
  onCancel,
}) => {
  if (!isOpen || !session) return null;

  const handleConfirm = () => {
    sound.playSuccess();
    onConfirm();
  };

  const handleCancel = () => {
    sound.playBeep();
    onCancel();
  };

  const getRoleLabel = () => {
    if (session.role === 'admin') return 'Administrator (Kepala Maktabah)';
    if (session.role === 'kasir') return `Petugas Kasir (${session.shiftName || 'Meja Sirkulasi'})`;
    return 'Pengurus / Dewan Asatidzah (Mode Pantau)';
  };

  const getRoleBadgeClass = () => {
    if (session.role === 'admin') return 'bg-purple-100 text-purple-900 border-purple-200';
    if (session.role === 'kasir') return 'bg-emerald-100 text-emerald-900 border-emerald-200';
    return 'bg-amber-100 text-amber-900 border-amber-200';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto no-print animate-fade-in">
      {/* Modal Dialog Card */}
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-stone-200 overflow-hidden flex flex-col text-stone-900 transform transition-all duration-200 scale-100">
        {/* Top Accent Strip */}
        <div className="h-1.5 bg-gradient-to-r from-red-600 via-amber-500 to-red-600" />

        {/* Modal Header */}
        <div className="p-4 sm:p-6 pb-3 sm:pb-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-red-100 text-red-700 flex items-center justify-center shrink-0 shadow-xs border border-red-200">
              <LogOut className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-extrabold text-stone-900 leading-tight">
                Konfirmasi Keluar Akun
              </h3>
              <p className="text-xs text-stone-500 mt-0.5">
                Sistem Sirkulasi LBM MHMTQ
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCancel}
            className="p-1.5 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body Content */}
        <div className="px-4 sm:px-6 py-2 space-y-4">
          <p className="text-xs text-stone-600 leading-relaxed">
            Apakah Anda yakin ingin mengakhiri sesi dan keluar dari sistem? Seluruh transaksi yang telah tersimpan tetap aman di database.
          </p>

          {/* Active Session Identity Card */}
          <div className="bg-stone-50 border border-stone-200 rounded-2xl p-3.5 sm:p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs pb-2 border-b border-stone-200">
              <span className="text-stone-500 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-stone-400" />
                <span>Nama Pengguna</span>
              </span>
              <strong className="text-stone-900 font-bold">{session.userName}</strong>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs pb-2 border-b border-stone-200">
              <span className="text-stone-500 flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-stone-400" />
                <span>Hak Akses Peran</span>
              </span>
              <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${getRoleBadgeClass()}`}>
                {getRoleLabel()}
              </span>
            </div>

            {session.loginTime && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-stone-500 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-stone-400" />
                  <span>Waktu Masuk</span>
                </span>
                <span className="text-stone-700 font-mono text-[11px]">Pukul {session.loginTime} WIB</span>
              </div>
            )}
          </div>

          <div className="text-[11px] text-stone-500 italic bg-amber-50/70 p-2.5 rounded-xl border border-amber-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>Setelah keluar, Anda akan diarahkan kembali ke Halaman Login Maktabah.</span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="p-4 sm:p-6 pt-4 bg-stone-50/80 border-t border-stone-100 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={handleCancel}
            className="flex-1 sm:flex-initial px-5 py-2.5 rounded-xl border border-stone-300 hover:bg-stone-200 text-stone-700 text-xs font-bold transition cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="flex-1 sm:flex-initial px-5 py-2.5 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-bold shadow-md transition flex items-center justify-center gap-2 cursor-pointer active:scale-95"
          >
            <LogOut className="w-4 h-4" />
            <span>Ya, Keluar Akun</span>
          </button>
        </div>
      </div>
    </div>
  );
};
