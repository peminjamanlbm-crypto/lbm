import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Santri, PengaturanMadrasah } from '../types';
import { Printer, X, ShieldCheck, Download } from 'lucide-react';
import { sound } from '../lib/audio';

interface SantriCardModalProps {
  santri: Santri;
  pengaturan: PengaturanMadrasah;
  isOpen: boolean;
  onClose: () => void;
}

export const SantriCardModal: React.FC<SantriCardModalProps> = ({
  santri,
  pengaturan,
  isOpen,
  onClose,
}) => {
  const [qrUrl, setQrUrl] = useState<string>('');

  useEffect(() => {
    if (!isOpen || !santri) return;
    // Encode the Santri's KK number directly into the QR code
    QRCode.toDataURL(
      santri.kk,
      { width: 180, margin: 1, errorCorrectionLevel: 'M' },
      (err, url) => {
        if (!err && url) {
          setQrUrl(url);
        }
      }
    );
  }, [santri, isOpen]);

  const handlePrint = () => {
    sound.playBeep();
    window.print();
  };

  if (!isOpen || !santri) return null;

  const renderCardContent = () => (
    <div
      className="w-full max-w-[480px] aspect-[1.586/1] bg-white rounded-2xl shadow-xl border border-stone-300 relative overflow-hidden p-5 flex flex-col justify-between text-stone-800 select-none mx-auto"
      style={{
        backgroundImage: 'radial-gradient(#065f460d 1.5px, transparent 1.5px)',
        backgroundSize: '16px 16px',
      }}
    >
      {/* Header: Logo, Madrasah Title */}
      <div className="flex items-center justify-between border-b-2 border-emerald-600/30 pb-2">
        <div className="flex items-center gap-3">
          {/* Logo Madrasah or Default Salaf Emblem */}
          {pengaturan.logoUrl ? (
            <div className="w-12 h-12 rounded-xl bg-white border border-emerald-200 p-1 flex items-center justify-center flex-shrink-0 shadow-xs">
              <img
                src={pengaturan.logoUrl}
                alt="Logo Madrasah"
                className="max-w-full max-h-full object-contain"
              />
            </div>
          ) : (
            <div className="w-12 h-12 rounded-xl border-2 border-emerald-800 flex items-center justify-center bg-emerald-50 text-emerald-900 p-1 flex-shrink-0 shadow-xs">
              <div className="text-center leading-none">
                <span className="block text-[8px] font-bold font-arabic">معهد</span>
                <span className="block text-[9px] font-black">SALAFI</span>
                <span className="block text-[6px]">MAKTABAH</span>
              </div>
            </div>
          )}

          <div>
            <div className="font-arabic text-emerald-900 text-xs font-bold tracking-wide">
              مَعْهَدُ لِيَرْبُوْيَا الإِسْلَامِي السَّلَفِي كَدِيْرِي
            </div>
            <h4 className="text-xs sm:text-sm font-black text-emerald-950 tracking-wider uppercase">
              {pengaturan.namaMadrasah}
            </h4>
            <p className="text-[9px] text-emerald-800 font-medium leading-none mt-0.5">
              {pengaturan.pesantren} • Telp: {pengaturan.telepon}
            </p>
          </div>
        </div>

        {/* Santri Number Badge */}
        <div className="text-right">
          <span className="block text-[8px] uppercase tracking-wider text-stone-400 font-bold">
            Nomor
          </span>
          <span className="text-xs font-mono font-black text-emerald-900 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
            #{santri.nomor || 1}
          </span>
        </div>
      </div>

      {/* Body: Santri Identity & QR Code */}
      <div className="flex items-center justify-between gap-4 py-2">
        <div className="flex-1 space-y-1.5">
          <div>
            <span className="text-[9px] font-semibold text-stone-400 uppercase tracking-wider block">
              Nama Lengkap Santri
            </span>
            <div className="text-sm sm:text-base font-black text-stone-900 tracking-tight leading-tight">
              {santri.nama}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <span className="text-[9px] text-stone-400 uppercase block font-semibold">Kelas</span>
              <span className="font-bold text-stone-800 bg-stone-100 px-2 py-0.5 rounded inline-block text-[11px]">
                {santri.kelas}
              </span>
            </div>
            <div>
              <span className="text-[9px] text-stone-400 uppercase block font-semibold">Kamar</span>
              <span className="font-bold text-emerald-900 bg-emerald-50 px-2 py-0.5 rounded inline-block text-[11px] border border-emerald-200">
                {santri.kamar}
              </span>
            </div>
          </div>

          <div>
            <span className="text-[9px] text-stone-400 uppercase block font-semibold">
              No. KK Santri / Barcode
            </span>
            <span className="font-mono font-bold text-emerald-800 text-xs tracking-wider">
              {santri.kk}
            </span>
          </div>
        </div>

        {/* QR Code Container */}
        <div className="flex flex-col items-center flex-shrink-0 bg-white p-2 rounded-xl border border-stone-200 shadow-sm">
          {qrUrl ? (
            <img src={qrUrl} alt="QR Santri" className="w-24 h-24 sm:w-28 sm:h-28 object-contain" />
          ) : (
            <div className="w-24 h-24 sm:w-28 sm:h-28 bg-stone-100 animate-pulse rounded-lg" />
          )}
          <span className="text-[8px] font-mono text-stone-400 mt-1 uppercase font-semibold">
            SCAN DI MEJA KASIR
          </span>
        </div>
      </div>

      {/* Footer: Security & Watermark */}
      <div className="border-t border-dashed border-stone-300 pt-1.5 flex items-center justify-between text-[8px] text-stone-400">
        <span>Kartu Sah Peminjaman Maktabah</span>
        <span className="font-mono">Pondok Pesantren Salafiyah</span>
      </div>
    </div>
  );

  return (
    <>
      {/* 1. SCREEN MODAL DIALOG (HIDDEN ON PRINT) */}
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto no-print animate-fade-in">
        <div className="w-full max-w-xl rounded-2xl bg-white shadow-2xl border border-stone-200 overflow-hidden flex flex-col">
          {/* Modal Top Bar */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-stone-100 bg-stone-50">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-emerald-100 text-emerald-800 rounded-lg">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-stone-900 leading-tight">
                  Kartu Tanda Anggota Santri Berbasis QR Code
                </h3>
                <p className="text-xs text-stone-500">
                  {pengaturan.namaMadrasah} - {pengaturan.pesantren}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-200 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Card Preview Container */}
          <div className="p-6 bg-stone-100 flex flex-col items-center justify-center">
            {renderCardContent()}
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-between p-4 border-t border-stone-200 bg-stone-50">
            <div className="text-xs text-stone-500">
              Cetak langsung ke printer PVC card atau kertas tebal A4 / laminating.
            </div>
            <div className="flex gap-2">
              <button
                onClick={onClose}
                className="px-4 py-2 border border-stone-300 text-stone-700 rounded-xl text-xs font-semibold hover:bg-stone-100 transition cursor-pointer"
              >
                Tutup
              </button>
              <button
                onClick={handlePrint}
                className="px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold shadow-md transition flex items-center gap-1.5 active:scale-95 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Cetak Kartu Santri</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 2. DEDICATED PRINTABLE CARD (OUTSIDE NO-PRINT, VISIBLE ONLY ON PRINT) */}
      <div id="card-printable" className="print-only">
        {renderCardContent()}
      </div>
    </>
  );
};
