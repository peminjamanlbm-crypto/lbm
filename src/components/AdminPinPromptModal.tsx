import React, { useState } from 'react';
import { Shield, Key, X, Check, AlertCircle } from 'lucide-react';
import { resolveAdminPin } from '../lib/adminPin';
import { sound } from '../lib/audio';

interface AdminPinPromptModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  title?: string;
  description?: string;
  pin?: string;
}

export const AdminPinPromptModal: React.FC<AdminPinPromptModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  title = 'Verifikasi Akses Admin',
  description = 'Masukkan PIN Admin untuk beralih ke hak akses Kepala Maktabah (Admin Penuh)',
  pin: settingsPin,
}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    sound.playBeep();
    const correctPin = resolveAdminPin(settingsPin);
    if (pin.trim() === correctPin) {
      sound.playSuccess();
      setError(false);
      setPin('');
      onSuccess();
      onClose();
    } else {
      setError(true);
      setTimeout(() => setError(false), 2500);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 no-print animate-fade-in">
      <div className="w-full max-w-sm rounded-2xl bg-white shadow-2xl border border-stone-200 overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-purple-950 text-white">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-purple-900 text-purple-200">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-white">{title}</h3>
              <p className="text-[10px] text-purple-300">Kepala Maktabah / Pengurus Inti</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-purple-300 hover:text-white hover:bg-purple-900 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 bg-stone-50/50">
          <p className="text-xs text-stone-600 leading-relaxed">{description}</p>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
                <Key className="w-3.5 h-3.5 text-purple-700" />
                <span>PIN Master Admin</span>
              </label>
              <span className="text-[10px] text-stone-400 font-mono">Bawaan: 123456</span>
            </div>

            <input
              type="password"
              value={pin}
              onChange={(e) => {
                setPin(e.target.value);
                if (error) setError(false);
              }}
              placeholder="Masukkan 6 digit PIN..."
              className="w-full px-3.5 py-2.5 text-sm font-mono tracking-widest text-center rounded-xl border border-stone-300 bg-white text-stone-900 focus:outline-none focus:ring-2 focus:ring-purple-600 focus:border-purple-600"
              autoFocus
            />

            {error && (
              <div className="p-2 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-1.5 animate-pulse">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>PIN salah! Coba lagi atau hubungi Kepala Maktabah.</span>
              </div>
            )}
          </div>

          <div className="pt-2 flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2 rounded-xl border border-stone-300 hover:bg-stone-100 text-stone-700 text-xs font-bold transition cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="flex-1 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold transition shadow-sm cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              <span>Buka Akses Admin</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
