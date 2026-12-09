import React, { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Smartphone, Download, Check, X } from 'lucide-react';

interface PWAInstallButtonProps {
  variant?: 'pill' | 'menu-item';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'pill' }) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState<'ios' | 'android' | 'desktop' | null>(null);

  if (isInstalled) {
    if (variant === 'menu-item') {
      return (
        <div className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50/70 rounded-xl">
          <Check className="w-4 h-4 text-emerald-600" />
          <span>Aplikasi Sudah Terpasang</span>
        </div>
      );
    }
    return null;
  }

  return (
    <>
      {isInstallable && (
        <button
          id="pwa-install-btn"
          type="button"
          onClick={install}
          className={
            variant === 'menu-item'
              ? 'w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-emerald-900 hover:bg-emerald-50 transition cursor-pointer text-left'
              : 'flex items-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/20 px-3 py-1.5 text-xs font-semibold text-white transition active:scale-95 cursor-pointer whitespace-nowrap'
          }
          title="Pasang Aplikasi ke Perangkat (Appweb PWA)"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Pasang Aplikasi</span>
        </button>
      )}

      {!isInstallable && !isIOS && (
        <button
          id={isAndroid ? 'pwa-android-btn' : 'pwa-desktop-btn'}
          type="button"
          onClick={() => setShowGuide(isAndroid ? 'android' : 'desktop')}
          className={
            variant === 'menu-item'
              ? 'w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-emerald-900 hover:bg-emerald-50 transition cursor-pointer text-left'
              : 'flex items-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/20 px-3 py-1.5 text-xs font-semibold text-white transition cursor-pointer whitespace-nowrap'
          }
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span>Pasang Appweb</span>
        </button>
      )}

      {isIOS && (
        <button
          id="pwa-ios-btn"
          type="button"
          onClick={() => setShowGuide('ios')}
          className={
            variant === 'menu-item'
              ? 'w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-emerald-900 hover:bg-emerald-50 transition cursor-pointer text-left'
              : 'flex items-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/20 px-3 py-1.5 text-xs font-semibold text-white transition cursor-pointer whitespace-nowrap'
          }
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span>Pasang di iOS</span>
        </button>
      )}

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-emerald-950/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm glass-modal p-6">
            <div className="flex items-center justify-between pb-3 border-b border-emerald-900/10">
              <div className="flex items-center gap-2.5">
                <img
                  src="/icons/icon-192.png"
                  alt="Ikon Aplikasi"
                  className="w-8 h-8 rounded-lg border border-emerald-900/10 object-contain bg-white"
                />
                <h3 className="text-base font-bold text-stone-900">
                  {showGuide === 'android'
                    ? 'Pasang Appweb Android'
                    : showGuide === 'ios'
                    ? 'Pasang di iPhone / iPad'
                    : 'Pasang Appweb di PC / Laptop'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(null)}
                className="text-stone-400 hover:text-stone-700 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {showGuide === 'android' ? (
              <p className="mt-3 text-sm text-stone-600 leading-relaxed">
                1. Buka link aplikasi langsung di browser <strong>Google Chrome</strong> Android saat online.<br />
                2. Ketuk menu titik tiga <strong>(⋮)</strong> di pojok kanan atas.<br />
                3. Pilih <strong>Instal aplikasi</strong> atau <strong>Tambahkan ke layar utama</strong> agar bisa dijalankan offline.
              </p>
            ) : showGuide === 'ios' ? (
              <p className="mt-3 text-sm text-stone-600 leading-relaxed">
                1. Buka link aplikasi langsung di browser <strong>Safari</strong> saat online.<br />
                2. Tekan tombol <strong>Share / Bagikan</strong> di bilah bawah.<br />
                3. Pilih <strong>Add to Home Screen (Tambah ke Layar Utama)</strong>.
              </p>
            ) : (
              <p className="mt-3 text-sm text-stone-600 leading-relaxed">
                1. Buka link aplikasi (hasil Publish) di tab penuh <strong>Chrome</strong> atau <strong>Edge</strong> saat online.<br />
                2. Klik ikon <strong>Instal (⊕)</strong> di ujung kanan kolom alamat URL, atau buka menu <strong>(⋮) → Simpan &amp; bagikan → Instal sebagai aplikasi</strong>.<br />
                3. Setelah terpasang, appweb dapat dibuka dari Desktop meski PC/Laptop sedang offline.
              </p>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(null)}
              className="mt-5 w-full rounded-xl bg-emerald-800 py-2.5 text-sm font-semibold text-white hover:bg-emerald-900 transition cursor-pointer"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
};
