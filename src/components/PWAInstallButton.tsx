import React, { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Smartphone, Download, Check, X } from 'lucide-react';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  // If already running as installed standalone app, hide button
  if (isInstalled) {
    return (
      <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-emerald-800 bg-emerald-50 rounded-full border border-emerald-200">
        <Check className="w-3.5 h-3.5 text-emerald-600" />
        <span>Terinstall (App Mode)</span>
      </div>
    );
  }

  return (
    <>
      {isInstallable && (
        <button
          id="pwa-install-btn"
          onClick={install}
          className="flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white shadow-sm hover:bg-emerald-800 transition active:scale-95 cursor-pointer"
          title="Install ke Komputer atau HP Android"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Pasang Aplikasi (PWA)</span>
        </button>
      )}

      {isIOS && (
        <button
          id="pwa-ios-btn"
          onClick={() => setShowIOSGuide(true)}
          className="flex items-center gap-1.5 rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50 transition cursor-pointer"
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span>Install di iOS / iPad</span>
        </button>
      )}

      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl border border-stone-200">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <h3 className="text-base font-bold text-stone-900">Pasang di iPhone / iPad</h3>
              <button
                onClick={() => setShowIOSGuide(false)}
                className="text-stone-400 hover:text-stone-700 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="mt-3 text-sm text-stone-600 leading-relaxed">
              1. Buka halaman ini di browser <strong>Safari</strong>.<br />
              2. Tekan tombol <strong>Share / Bagikan</strong> di bilah bawah.<br />
              3. Geser ke bawah lalu pilih <strong>Add to Home Screen (Tambah ke Layar Utama)</strong>.
            </p>
            <button
              onClick={() => setShowIOSGuide(false)}
              className="mt-5 w-full rounded-xl bg-emerald-800 py-2.5 text-sm font-semibold text-white hover:bg-emerald-900 transition"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
};
