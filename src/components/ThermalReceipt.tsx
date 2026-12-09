import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Peminjaman, PengaturanMadrasah } from '../types';
import { Printer, X, CheckCircle2 } from 'lucide-react';
import { sound } from '../lib/audio';

interface ThermalReceiptProps {
  peminjaman: Peminjaman;
  pengaturan: PengaturanMadrasah;
  type: 'pinjam' | 'kembali';
  isOpen: boolean;
  onClose: () => void;
}

export const ThermalReceipt: React.FC<ThermalReceiptProps> = ({
  peminjaman,
  pengaturan,
  type,
  isOpen,
  onClose,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  useEffect(() => {
    if (!isOpen || !peminjaman) return;

    // Generate QR code payload for verification
    const qrPayload = JSON.stringify({
      trx: peminjaman.kodeTransaksi,
      santri: peminjaman.santriNama,
      kk: peminjaman.santriKk,
      status: peminjaman.status,
    });

    QRCode.toDataURL(qrPayload, { width: 140, margin: 1 }, (err, url) => {
      if (!err && url) {
        setQrDataUrl(url);
      }
    });
  }, [peminjaman, isOpen]);

  const handlePrint = () => {
    sound.playBeep();
    window.print();
  };

  if (!isOpen || !peminjaman) return null;

  const isWidth58mm = pengaturan.formatStruk === '58mm';

  // Common receipt content component to ensure preview and printout are identical
  const renderReceiptBody = (isForPrint: boolean) => (
    <div
      className={`bg-white text-black font-mono leading-tight ${
        isForPrint ? '' : 'p-4 sm:p-5 border border-stone-300 shadow-sm'
      }`}
      style={{
        width: isForPrint ? (isWidth58mm ? '54mm' : '72mm') : isWidth58mm ? '280px' : '360px',
        margin: '0 auto',
        fontSize: isWidth58mm ? '10px' : '11px',
      }}
    >
      {/* Header */}
      <div className="text-center pb-2 border-b border-dashed border-stone-800">
        {pengaturan.logoUrl && (
          <div className="flex justify-center mb-1">
            <img
              src={pengaturan.logoUrl}
              alt="Logo Madrasah"
              className="w-12 h-12 object-contain grayscale"
            />
          </div>
        )}
        <h4 className="font-black text-sm tracking-wide uppercase">{pengaturan.namaMadrasah}</h4>
        <p className="text-[11px] font-bold">{pengaturan.subJudul}</p>
        <p className="text-[10px] text-stone-700 mt-0.5 uppercase">{pengaturan.pesantren}</p>
        <p className="text-[9px] text-stone-600 mt-0.5">{pengaturan.alamat}</p>
        <p className="text-[9px] text-stone-600">Telp: {pengaturan.telepon}</p>
      </div>

      {/* Title / Badge */}
      <div className="text-center py-1.5 border-b border-dashed border-stone-800 my-1">
        <span className="font-black uppercase tracking-wider text-[11px] px-2 py-0.5 border border-black inline-block">
          {type === 'pinjam' ? '*** BUKTI PEMINJAMAN ***' : '*** BUKTI PENGEMBALIAN ***'}
        </span>
      </div>

      {/* Transaction Metadata */}
      <div className="py-2 text-[10px] space-y-1 border-b border-dashed border-stone-800">
        <div className="flex justify-between">
          <span>No. Transaksi</span>
          <span className="font-bold">{peminjaman.kodeTransaksi}</span>
        </div>
        <div className="flex justify-between">
          <span>Tgl Pinjam</span>
          <span>{peminjaman.tglPinjam}</span>
        </div>
        <div className="flex justify-between">
          <span>Jatuh Tempo</span>
          <span className="font-bold">{peminjaman.tglJatuhTempo}</span>
        </div>
        {peminjaman.tglKembali && (
          <div className="flex justify-between">
            <span>Tgl Kembali</span>
            <span className="font-bold">{peminjaman.tglKembali}</span>
          </div>
        )}
        <div className="flex justify-between">
          <span>Petugas</span>
          <span>{peminjaman.petugas}</span>
        </div>
        {peminjaman.shiftNama && (
          <div className="flex justify-between">
            <span>Shift Kasir</span>
            <span className="font-bold">{peminjaman.shiftNama}</span>
          </div>
        )}
      </div>

      {/* Santri Info */}
      <div className="py-2 text-[10px] space-y-0.5 border-b border-dashed border-stone-800 bg-stone-50 p-1.5 my-1">
        <div className="font-black text-[11px] uppercase">{peminjaman.santriNama}</div>
        <div className="text-stone-700 font-mono">No. KK : {peminjaman.santriKk}</div>
        <div className="flex justify-between text-stone-700">
          <span>Kelas: {peminjaman.santriKelas}</span>
          <span>Kamar: {peminjaman.santriKamar}</span>
        </div>
      </div>

      {/* Kitab List */}
      <div className="py-2 border-b border-dashed border-stone-800">
        <div className="text-[10px] font-bold pb-1 flex justify-between">
          <span>KITAB YANG {type === 'pinjam' ? 'DIPINJAM' : 'DIKEMBALIKAN'}:</span>
          <span>({peminjaman.kitabList.length} Judul)</span>
        </div>
        <div className="space-y-1.5 mt-1">
          {peminjaman.kitabList.map((kitab, i) => (
            <div key={i} className="text-[10px] pl-1">
              <div className="font-bold flex justify-between">
                <span>{i + 1}. {kitab.nama}</span>
                <span className="text-[9px] text-stone-700">[{kitab.kode}]</span>
              </div>
              <div className="text-[9px] text-stone-600 pl-3">
                {kitab.jilid} • {kitab.cetakan}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Denda & Ta'zir section if applicable */}
      {peminjaman.dendaTazir > 0 && (
        <div className="py-2 border-b border-dashed border-stone-800 p-1.5 my-1 bg-amber-50">
          <div className="flex justify-between text-[11px] font-black">
            <span>Denda Keterlambatan:</span>
            <span>Rp {peminjaman.dendaTazir.toLocaleString('id-ID')}</span>
          </div>
          <div className="flex justify-between text-[10px] mt-0.5">
            <span>Status Pembayaran:</span>
            <span className="font-bold uppercase underline">{peminjaman.statusDenda}</span>
          </div>
          {peminjaman.poinTazir && (
            <div className="text-[9px] mt-1 italic">
              *{peminjaman.poinTazir}
            </div>
          )}
        </div>
      )}

      {/* Rules / Pesantren Notes */}
      <div className="py-2 text-[9px] border-b border-dashed border-stone-800 space-y-0.5">
        <p className="font-bold">Ketentuan Maktabah Madrasah:</p>
        <p>1. Wajib menjaga kesucian & keutuhan kitab salaf.</p>
        <p>2. Dilarang mencoret, melipat, atau memindahtangankan kitab.</p>
        <p>3. Pengembalian melewati batas waktu dikenakan ta'zir.</p>
      </div>

      {/* QR Code Validation */}
      {qrDataUrl && (
        <div className="pt-2 pb-1 flex flex-col items-center justify-center text-center">
          <img src={qrDataUrl} alt="QR Validasi" className="w-16 h-16 border border-stone-400 p-0.5" />
          <span className="text-[8px] mt-1">Scan untuk verifikasi keabsahan data</span>
        </div>
      )}

      {/* Signatures */}
      <div className="pt-2.5 flex justify-between text-[9px] text-center">
        <div className="w-[45%]">
          <p>Peminjam,</p>
          <div className="h-7"></div>
          <p className="font-bold">({peminjaman.santriNama.split(' ')[0]})</p>
        </div>
        <div className="w-[45%]">
          <p>Petugas Kasir,</p>
          <div className="h-7"></div>
          <p className="font-bold">({peminjaman.petugas.split(' ')[1] || peminjaman.petugas})</p>
        </div>
      </div>

      <div className="text-center pt-2 text-[8px] text-stone-600">
        *** Jazakumullah Ahsanal Jaza ***
      </div>
    </div>
  );

  return (
    <>
      {/* 1. SCREEN MODAL DIALOG (HIDDEN ON PRINT) */}
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto no-print animate-fade-in">
        <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl border border-stone-200 overflow-hidden flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-stone-100 bg-stone-50">
            <div className="flex items-center gap-2">
              <div className={`p-2 rounded-lg ${type === 'pinjam' ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'}`}>
                <Printer className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-stone-900 leading-tight">
                  {type === 'pinjam' ? 'Struk Kasir Peminjaman Kitab' : 'Struk Bukti Pengembalian Kitab'}
                </h3>
                <p className="text-xs text-stone-500">Format Thermal {pengaturan.formatStruk}</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-200 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Receipt Preview Canvas */}
          <div className="p-4 bg-stone-100 flex justify-center max-h-[70vh] overflow-y-auto">
            {renderReceiptBody(false)}
          </div>

          {/* Action Buttons */}
          <div className="p-4 bg-stone-50 border-t border-stone-200 flex gap-2">
            <button
              onClick={onClose}
              className="flex-1 py-2.5 px-4 rounded-xl border border-stone-300 text-stone-700 font-semibold text-sm hover:bg-stone-100 transition cursor-pointer"
            >
              Tutup
            </button>
            <button
              onClick={handlePrint}
              className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-semibold text-sm shadow-md transition flex items-center justify-center gap-2 active:scale-95 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak Struk Kasir</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. DEDICATED PRINTABLE THERMAL RECEIPT (OUTSIDE NO-PRINT, VISIBLE ONLY ON PRINT) */}
      <div id="thermal-receipt-printable" className="print-only">
        {renderReceiptBody(true)}
      </div>
    </>
  );
};
