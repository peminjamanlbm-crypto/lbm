import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import {
  Share2,
  Copy,
  Check,
  QrCode,
  Monitor,
  Smartphone,
  Shield,
  ExternalLink,
  MessageCircle,
  Download,
  Info,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { sound } from '../lib/audio';

interface ShareRoleLinkModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ShareRoleLinkModal: React.FC<ShareRoleLinkModalProps> = ({ isOpen, onClose }) => {
  const [copiedType, setCopiedType] = useState<'kasir' | 'pemantau' | 'admin' | null>(null);
  const [activeQrRole, setActiveQrRole] = useState<'kasir' | 'pemantau' | 'admin' | null>(null);
  const [qrCodeDataUrls, setQrCodeDataUrls] = useState<Record<string, string>>({});

  const baseUrl = typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
  const adminUrl = baseUrl; // Main link is admin!
  const kasirUrl = `${baseUrl}?role=kasir`;
  const pemantauUrl = `${baseUrl}?role=pemantau`;

  // Generate QR codes for all three links
  useEffect(() => {
    if (!isOpen) return;

    const urls = {
      admin: adminUrl,
      kasir: kasirUrl,
      pemantau: pemantauUrl,
    };

    Object.entries(urls).forEach(([key, url]) => {
      QRCode.toDataURL(url, {
        width: 240,
        margin: 1.5,
        errorCorrectionLevel: 'M',
        color: {
          dark: key === 'admin' ? '#581c87' : key === 'kasir' ? '#064e3b' : '#78350f',
          light: '#ffffff',
        },
      }, (err, dataUrl) => {
        if (!err && dataUrl) {
          setQrCodeDataUrls((prev) => ({ ...prev, [key]: dataUrl }));
        }
      });
    });
  }, [isOpen, baseUrl, adminUrl, kasirUrl, pemantauUrl]);

  if (!isOpen) return null;

  const handleCopy = (url: string, type: 'kasir' | 'pemantau' | 'admin') => {
    sound.playBeep();
    navigator.clipboard.writeText(url);
    setCopiedType(type);
    setTimeout(() => {
      setCopiedType(null);
    }, 2500);
  };

  const handleShareWhatsApp = (url: string, roleName: 'kasir' | 'pemantau') => {
    sound.playBeep();
    let text = '';
    if (roleName === 'kasir') {
      text = encodeURIComponent(
        `*Assalamu'alaikum Wr. Wb.*\n\nBerikut tautan *Akses Kasir Sirkulasi Meja Madrasah*:\n🔗 ${url}\n\n*Petunjuk Petugas:*\n1. Buka tautan di komputer/laptop meja sirkulasi maktabah.\n2. Siap scan barcode QR KK santri dan cetak struk thermal.\n3. Data otomatis tersinkronisasi ke cloud dan HP pengurus.\n\n_LBM MHMTQ_`
      );
    } else {
      text = encodeURIComponent(
        `*Assalamu'alaikum Wr. Wb.*\n\nBerikut tautan *Pemantau Laporan Maktabah untuk Pengurus & Asatidzah*:\n🔗 ${url}\n\n*Fitur Pemantauan:*\n1. Buka di HP Android/iPhone pengurus pondok.\n2. Cek santriwati yang terlambat mengembalikan kitab & sanksi ta'zir.\n3. Lihat ketersediaan stok kitab dan laporan grafik realtime.\n4. Mode aman (Hanya Baca / Read-Only).\n\n_LBM MHMTQ_`
      );
    }
    window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 no-print animate-fade-in">
      <div className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl border border-stone-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 sm:px-6 py-4 bg-emerald-950 text-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 rounded-xl bg-emerald-900 text-emerald-300 shrink-0">
              <Share2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-extrabold text-white leading-tight">
                Bagi Link Akses: Kasir & Pemantau Pengurus
              </h3>
              <p className="text-xs text-emerald-300 mt-0.5">
                Link Utama adalah Admin. Buat & bagikan tautan instan untuk Kasir PC & HP Pengurus
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-emerald-400 hover:text-white hover:bg-emerald-900 transition cursor-pointer shrink-0"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 space-y-5 overflow-y-auto bg-stone-50/60">
          {/* Explanation banner */}
          <div className="p-4 rounded-xl bg-purple-50 border border-purple-200 text-purple-900 text-xs leading-relaxed flex items-start gap-3">
            <Info className="w-5 h-5 text-purple-700 flex-shrink-0 mt-0.5" />
            <div>
              <strong className="font-bold text-purple-950">Konsep Distribusi Akses Maktabah:</strong>
              <p className="mt-1 text-purple-900">
                • <strong>Link Utama</strong> (tanpa parameter) adalah milik <strong>Admin Utama (Kepala Maktabah)</strong> dengan kendali penuh.<br />
                • Admin cukup <strong>menyalin atau mengirimkan link</strong> di bawah ini kepada petugas kasir atau pengurus pondok.<br />
                • Penerima link <strong>langsung masuk ke tugasnya masing-masing</strong> tanpa perlu registrasi rumit, dan seluruh data <strong>tersinkron otomatis secara realtime</strong> via Cloud.
              </p>
            </div>
          </div>

          {/* 1. KASIR LINK */}
          <div className="p-4 sm:p-5 rounded-2xl border-2 border-emerald-300 bg-white shadow-xs space-y-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <span className="p-2 rounded-xl bg-emerald-100 text-emerald-800 shrink-0">
                  <Monitor className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-sm font-black text-stone-900">
                      1. Link Kasir (PC Meja Sirkulasi Madrasah)
                    </h4>
                    <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-bold font-mono">
                      KHUSUS KASIR
                    </span>
                  </div>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Untuk dibuka di PC / Laptop meja perpustakaan: Scan barcode KK santri, proses pinjam/kembali, cetak struk thermal 58mm/80mm.
                  </p>
                </div>
              </div>
            </div>

            {/* URL bar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="text"
                readOnly
                value={kasirUrl}
                className="flex-1 min-w-0 px-3.5 py-2 text-xs bg-stone-100 rounded-xl border border-stone-200 text-stone-700 font-mono select-all focus:outline-none"
              />
              <button
                onClick={() => handleCopy(kasirUrl, 'kasir')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shadow-xs shrink-0 ${
                  copiedType === 'kasir'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-emerald-100 hover:bg-emerald-200 text-emerald-900'
                }`}
              >
                {copiedType === 'kasir' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copiedType === 'kasir' ? 'Tersalin!' : 'Salin Link'}</span>
              </button>
            </div>

            {/* Quick Actions */}
            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-stone-100">
              <button
                onClick={() => handleShareWhatsApp(kasirUrl, 'kasir')}
                className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Kirim via WhatsApp ke Kasir</span>
              </button>

              <button
                onClick={() => setActiveQrRole(activeQrRole === 'kasir' ? null : 'kasir')}
                className="px-3.5 py-1.5 rounded-xl border border-emerald-300 hover:bg-emerald-50 text-emerald-900 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
              >
                <QrCode className="w-3.5 h-3.5 text-emerald-700" />
                <span>{activeQrRole === 'kasir' ? 'Tutup QR Code' : 'Tampilkan QR Code'}</span>
                {activeQrRole === 'kasir' ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>

              <a
                href={kasirUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-xl text-stone-600 hover:text-stone-900 hover:bg-stone-100 text-xs font-medium transition flex items-center gap-1 sm:ml-auto"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Buka Preview Kasir</span>
              </a>
            </div>

            {/* QR Code Reveal Panel */}
            {activeQrRole === 'kasir' && (
              <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200 flex flex-col sm:flex-row items-center gap-4 animate-fade-in">
                {qrCodeDataUrls.kasir ? (
                  <img
                    src={qrCodeDataUrls.kasir}
                    alt="QR Code Kasir"
                    className="w-36 h-36 rounded-lg border border-emerald-200 bg-white p-1 shadow-sm"
                  />
                ) : (
                  <div className="w-36 h-36 bg-emerald-100 rounded-lg animate-pulse" />
                )}
                <div className="text-xs text-stone-600 space-y-1 text-center sm:text-left">
                  <h5 className="font-bold text-stone-900">Scan QR Code untuk Membuka Mode Kasir</h5>
                  <p>
                    Arahkan kamera smartphone atau tablet petugas kasir ke QR Code ini untuk membuka halaman transaksi kasir secara langsung.
                  </p>
                  <div className="pt-1">
                    <span className="inline-block px-2.5 py-1 rounded bg-emerald-100 text-emerald-900 font-mono text-[11px] font-semibold">
                      Mode: Kasir Sirkulasi
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 2. PEMANTAU PENGURUS LINK */}
          <div className="p-4 sm:p-5 rounded-2xl border-2 border-amber-300 bg-white shadow-xs space-y-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <span className="p-2 rounded-xl bg-amber-100 text-amber-800 shrink-0">
                  <Smartphone className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-sm font-black text-stone-900">
                      2. Link Pemantau Pengurus (HP / Laporan & Santri Terlambat)
                    </h4>
                    <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10px] font-bold font-mono">
                      LAPORAN & HP
                    </span>
                  </div>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Untuk dibagikan ke HP Pengurus Pondok, Asatidzah, Kamtib: Rekapitulasi peminjaman, santriwati telat, mading peringatan, stok kitab. Mode Hanya-Baca (Read-Only).
                  </p>
                </div>
              </div>
            </div>

            {/* URL bar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="text"
                readOnly
                value={pemantauUrl}
                className="flex-1 min-w-0 px-3.5 py-2 text-xs bg-stone-100 rounded-xl border border-stone-200 text-stone-700 font-mono select-all focus:outline-none"
              />
              <button
                onClick={() => handleCopy(pemantauUrl, 'pemantau')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shadow-xs shrink-0 ${
                  copiedType === 'pemantau'
                    ? 'bg-amber-600 text-white'
                    : 'bg-amber-100 hover:bg-amber-200 text-amber-900'
                }`}
              >
                {copiedType === 'pemantau' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copiedType === 'pemantau' ? 'Tersalin!' : 'Salin Link'}</span>
              </button>
            </div>

            {/* Quick Actions */}
            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-stone-100">
              <button
                onClick={() => handleShareWhatsApp(pemantauUrl, 'pemantau')}
                className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Kirim via WhatsApp ke Grup Pengurus</span>
              </button>

              <button
                onClick={() => setActiveQrRole(activeQrRole === 'pemantau' ? null : 'pemantau')}
                className="px-3.5 py-1.5 rounded-xl border border-amber-300 hover:bg-amber-50 text-amber-900 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
              >
                <QrCode className="w-3.5 h-3.5 text-amber-700" />
                <span>{activeQrRole === 'pemantau' ? 'Tutup QR Code' : 'Tampilkan QR Code'}</span>
                {activeQrRole === 'pemantau' ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>

              <a
                href={pemantauUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-xl text-stone-600 hover:text-stone-900 hover:bg-stone-100 text-xs font-medium transition flex items-center gap-1 sm:ml-auto"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Buka Preview Pengurus</span>
              </a>
            </div>

            {/* QR Code Reveal Panel */}
            {activeQrRole === 'pemantau' && (
              <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200 flex flex-col sm:flex-row items-center gap-4 animate-fade-in">
                {qrCodeDataUrls.pemantau ? (
                  <img
                    src={qrCodeDataUrls.pemantau}
                    alt="QR Code Pemantau"
                    className="w-36 h-36 rounded-lg border border-amber-200 bg-white p-1 shadow-sm"
                  />
                ) : (
                  <div className="w-36 h-36 bg-amber-100 rounded-lg animate-pulse" />
                )}
                <div className="text-xs text-stone-600 space-y-1 text-center sm:text-left">
                  <h5 className="font-bold text-stone-900">Scan QR Code untuk Membuka Mode Pemantau HP</h5>
                  <p>
                    Pengurus pondok / asatidz cukup scan QR code ini dengan kamera HP mereka untuk langsung melihat laporan dan statistik maktabah.
                  </p>
                  <div className="pt-1">
                    <span className="inline-block px-2.5 py-1 rounded bg-amber-100 text-amber-900 font-mono text-[11px] font-semibold">
                      Mode: Pantau / Read-Only (Aman)
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 3. LINK ADMIN UTAMA */}
          <div className="p-4 sm:p-5 rounded-2xl border border-purple-200 bg-white shadow-xs space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <span className="p-2 rounded-xl bg-purple-100 text-purple-800 shrink-0">
                  <Shield className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-sm font-black text-stone-900">
                      3. Link Admin Utama (Kepala Maktabah / Pengurus Inti)
                    </h4>
                    <span className="px-2 py-0.5 rounded-md bg-purple-100 text-purple-800 text-[10px] font-bold font-mono">
                      LINK UTAMA
                    </span>
                  </div>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Link utama aplikasi tanpa parameter adalah hak akses Admin. Dilindungi PIN master dan otentikasi Kepala Maktabah.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="text"
                readOnly
                value={adminUrl}
                className="flex-1 min-w-0 px-3.5 py-2 text-xs bg-stone-100 rounded-xl border border-stone-200 text-stone-700 font-mono select-all focus:outline-none"
              />
              <button
                onClick={() => handleCopy(adminUrl, 'admin')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shadow-xs shrink-0 ${
                  copiedType === 'admin'
                    ? 'bg-purple-700 text-white'
                    : 'bg-purple-100 hover:bg-purple-200 text-purple-900'
                }`}
              >
                {copiedType === 'admin' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copiedType === 'admin' ? 'Tersalin!' : 'Salin Link Admin'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-stone-100 border-t border-stone-200 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <p className="text-[11px] text-stone-500">
            Tautan dapat dibagikan kapan saja tanpa batas waktu kedaluwarsa.
          </p>
          <button
            onClick={onClose}
            className="w-full sm:w-auto px-5 py-2 rounded-xl bg-emerald-950 hover:bg-emerald-900 text-white text-xs font-bold shadow-md transition cursor-pointer text-center shrink-0"
          >
            Selesai & Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
