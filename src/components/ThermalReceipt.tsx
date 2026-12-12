import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { FormatStruk, Peminjaman, PengaturanMadrasah } from '../types';
import { Printer, X } from 'lucide-react';
import { sound } from '../lib/audio';
import {
  getStrukPaperPreset,
  normalizeFormatStruk,
  STRUK_PAPER_PRESETS,
} from '../lib/printPresets';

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
  const [selectedFormat, setSelectedFormat] = useState<FormatStruk>(
    normalizeFormatStruk(pengaturan.formatStruk)
  );

  useEffect(() => {
    setSelectedFormat(normalizeFormatStruk(pengaturan.formatStruk));
  }, [pengaturan.formatStruk, isOpen]);

  useEffect(() => {
    if (!isOpen || !peminjaman) return;

    const qrPayload = JSON.stringify({
      trx: peminjaman.kodeTransaksi,
      santri: peminjaman.santriNama,
      kk: peminjaman.santriKk,
      status: peminjaman.status,
    });

    QRCode.toDataURL(qrPayload, { width: 160, margin: 1 }, (err, url) => {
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

  const activePreset = getStrukPaperPreset(selectedFormat);
  const is58mm = selectedFormat === '58mm';
  const isA5 = selectedFormat === 'a5';

  // Ideal A5 official receipt layout (148 x 210 mm, printable content 132mm)
  const renderA5ReceiptBody = (isForPrint: boolean) => (
    <div
      className={`bg-white text-black leading-snug ${
        isForPrint ? '' : 'p-6 border border-stone-300 shadow-md rounded-lg'
      }`}
      style={{
        width: isForPrint ? `${activePreset.printableWidthMm}mm` : `${activePreset.previewWidthPx}px`,
        margin: '0 auto',
        fontSize: '11px',
      }}
    >
      {/* Official Kop */}
      <div className="flex items-center justify-between gap-3 pb-3 border-b-2 border-stone-900">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src={pengaturan.logoUrl || '/logo.png'}
            alt="Logo Madrasah"
            className="w-12 h-12 object-contain shrink-0"
          />
          <div className="min-w-0">
            <h4 className="font-black text-sm tracking-wide uppercase text-stone-950 leading-tight">
              {pengaturan.namaMadrasah}
            </h4>
            {pengaturan.pesantren && (
              <p className="text-[10.5px] font-bold text-stone-800 uppercase leading-tight mt-0.5">
                {pengaturan.pesantren}
              </p>
            )}
            <p className="text-[9.5px] text-stone-600 mt-0.5">
              {[pengaturan.alamat, pengaturan.telepon && pengaturan.telepon !== '-' ? `Telp. ${pengaturan.telepon}` : '']
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
        </div>
        <div className="text-right shrink-0 border border-stone-800 px-2.5 py-1.5 rounded">
          <div className="text-[9px] font-bold uppercase tracking-wider text-stone-600">
            Nota Sirkulasi
          </div>
          <div className="text-[11px] font-black uppercase text-stone-950">
            {type === 'pinjam' ? 'PEMINJAMAN' : 'PENGEMBALIAN'}
          </div>
        </div>
      </div>

      {/* Metadata + Santri Info Grid */}
      <div className="grid grid-cols-2 gap-3 my-3 text-[10.5px]">
        <div className="border border-stone-400 rounded p-2.5 space-y-1">
          <div className="text-[9.5px] font-bold uppercase text-stone-600 border-b border-stone-200 pb-0.5 mb-1">
            Data Transaksi
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-stone-600">No. Nota</span>
            <span className="font-mono font-bold text-stone-950">{peminjaman.kodeTransaksi}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-stone-600">Tgl Pinjam</span>
            <span className="font-mono">{peminjaman.tglPinjam}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-stone-600">Jatuh Tempo</span>
            <span className="font-mono font-bold">{peminjaman.tglJatuhTempo}</span>
          </div>
          {peminjaman.tglKembali && (
            <div className="flex justify-between gap-2">
              <span className="text-stone-600">Tgl Kembali</span>
              <span className="font-mono font-bold">{peminjaman.tglKembali}</span>
            </div>
          )}
          <div className="flex justify-between gap-2">
            <span className="text-stone-600">Petugas</span>
            <span className="font-semibold text-right">
              {peminjaman.petugas}
              {peminjaman.shiftNama ? ` (${peminjaman.shiftNama})` : ''}
            </span>
          </div>
        </div>

        <div className="border border-stone-400 rounded p-2.5 space-y-1 bg-stone-50">
          <div className="text-[9.5px] font-bold uppercase text-stone-600 border-b border-stone-200 pb-0.5 mb-1">
            Identitas Santri
          </div>
          <div className="font-black text-xs uppercase text-stone-950 leading-snug">
            {peminjaman.santriNama}
          </div>
          <div className="font-mono text-[10px] text-stone-700">No. KK: {peminjaman.santriKk}</div>
          <div className="flex justify-between gap-2 pt-0.5">
            <span>Kelas: <strong>{peminjaman.santriKelas}</strong></span>
            <span>Kamar: <strong>{peminjaman.santriKamar}</strong></span>
          </div>
        </div>
      </div>

      {/* Kitab Table */}
      <table className="w-full border-collapse text-[10.5px] mb-3">
        <thead>
          <tr className="bg-stone-100 border-y border-stone-800 text-left">
            <th className="py-1.5 px-2 font-bold w-8 text-center">No</th>
            <th className="py-1.5 px-2 font-bold w-24">Kode</th>
            <th className="py-1.5 px-2 font-bold">Judul Kitab</th>
            <th className="py-1.5 px-2 font-bold">Jilid / Cetakan</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-300 border-b border-stone-800">
          {peminjaman.kitabList.map((kitab, i) => (
            <tr key={i}>
              <td className="py-1.5 px-2 text-center font-mono">{i + 1}</td>
              <td className="py-1.5 px-2 font-mono font-bold text-stone-900">{kitab.kode}</td>
              <td className="py-1.5 px-2 font-bold text-stone-950">{kitab.nama}</td>
              <td className="py-1.5 px-2 text-stone-700">
                {[kitab.jilid, kitab.cetakan].filter(Boolean).join(' · ') || '-'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Denda / Ta'zir */}
      {peminjaman.dendaTazir > 0 && (
        <div className="mb-3 p-2.5 border border-stone-800 bg-amber-50 rounded text-[10.5px]">
          <div className="flex justify-between font-black">
            <span>Denda Keterlambatan ({peminjaman.statusDenda?.toUpperCase()})</span>
            <span className="font-mono">Rp {peminjaman.dendaTazir.toLocaleString('id-ID')}</span>
          </div>
          {peminjaman.poinTazir && (
            <div className="text-[9.5px] italic mt-0.5 text-stone-700">*{peminjaman.poinTazir}</div>
          )}
        </div>
      )}

      {/* Footer: Ketentuan + QR + Tanda Tangan */}
      <div className="grid grid-cols-12 gap-3 pt-2 border-t border-dashed border-stone-500 items-end">
        <div className="col-span-6 text-[9px] text-stone-700 space-y-0.5">
          <p className="font-bold text-stone-900 uppercase">Ketentuan Maktabah:</p>
          <p>1. Wajib menjaga kesucian &amp; keutuhan kitab salaf.</p>
          <p>2. Dilarang mencoret, melipat, atau memindahtangankan kitab.</p>
          <p>3. Keterlambatan dikenakan sanksi ta'zir pesantren.</p>
          {pengaturan.pesanKakiStruk && (
            <p className="pt-1 font-semibold italic text-stone-800">“{pengaturan.pesanKakiStruk}”</p>
          )}
        </div>

        <div className="col-span-2 flex flex-col items-center">
          {qrDataUrl && (
            <img src={qrDataUrl} alt="QR Validasi" className="w-14 h-14 border border-stone-400 p-0.5" />
          )}
          <span className="text-[7.5px] text-stone-600 mt-0.5">Validasi QR</span>
        </div>

        <div className="col-span-4 flex justify-between gap-2 text-center text-[9.5px]">
          <div className="flex-1">
            <p>Peminjam,</p>
            <div className="h-9" />
            <p className="font-bold border-t border-stone-400 pt-0.5">
              {peminjaman.santriNama.split(' ')[0]}
            </p>
          </div>
          <div className="flex-1">
            <p>Petugas,</p>
            <div className="h-9" />
            <p className="font-bold border-t border-stone-400 pt-0.5">
              {peminjaman.petugas.split(' ')[1] || peminjaman.petugas}
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  // Ideal 58mm (48mm printable) & 80mm (72mm printable) thermal receipt layout
  const renderThermalReceiptBody = (isForPrint: boolean) => (
    <div
      className={`bg-white text-black font-mono leading-tight ${
        isForPrint ? '' : 'p-3.5 sm:p-4 border border-stone-300 shadow-sm'
      }`}
      style={{
        width: isForPrint ? `${activePreset.printableWidthMm}mm` : `${activePreset.previewWidthPx}px`,
        margin: '0 auto',
        fontSize: is58mm ? '9.5px' : '11px',
      }}
    >
      {/* Header */}
      <div className="text-center pb-2 border-b border-dashed border-stone-800">
        <div className="flex justify-center mb-1">
          <img
            src={pengaturan.logoUrl || '/logo.png'}
            alt="Logo Madrasah"
            className={`${is58mm ? 'w-10 h-10' : 'w-12 h-12'} object-contain grayscale`}
          />
        </div>
        <h4 className={`font-black ${is58mm ? 'text-xs' : 'text-sm'} tracking-wide uppercase`}>
          {pengaturan.namaMadrasah}
        </h4>
        {pengaturan.subJudul && (
          <p className={`${is58mm ? 'text-[9.5px]' : 'text-[11px]'} font-bold`}>
            {pengaturan.subJudul}
          </p>
        )}
        <p className={`${is58mm ? 'text-[9px]' : 'text-[10px]'} text-stone-700 mt-0.5 uppercase`}>
          {pengaturan.pesantren}
        </p>
        {pengaturan.alamat && (
          <p className={`${is58mm ? 'text-[8.5px]' : 'text-[9px]'} text-stone-600 mt-0.5`}>
            {pengaturan.alamat}
          </p>
        )}
        {pengaturan.telepon && pengaturan.telepon !== '-' && (
          <p className={`${is58mm ? 'text-[8.5px]' : 'text-[9px]'} text-stone-600`}>
            Telp: {pengaturan.telepon}
          </p>
        )}
      </div>

      {/* Title / Badge */}
      <div className="text-center py-1.5 border-b border-dashed border-stone-800 my-1">
        <span
          className={`font-black uppercase tracking-wider ${
            is58mm ? 'text-[9.5px] px-1.5' : 'text-[11px] px-2'
          } py-0.5 border border-black inline-block`}
        >
          {type === 'pinjam' ? '*** BUKTI PEMINJAMAN ***' : '*** BUKTI PENGEMBALIAN ***'}
        </span>
      </div>

      {/* Transaction Metadata */}
      <div className={`py-1.5 ${is58mm ? 'text-[9px]' : 'text-[10px]'} space-y-0.5 border-b border-dashed border-stone-800`}>
        <div className="flex justify-between gap-2">
          <span>No. Nota</span>
          <span className="font-bold text-right shrink-0">{peminjaman.kodeTransaksi}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span>Tgl Pinjam</span>
          <span className="shrink-0">{peminjaman.tglPinjam}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span>Jatuh Tempo</span>
          <span className="font-bold shrink-0">{peminjaman.tglJatuhTempo}</span>
        </div>
        {peminjaman.tglKembali && (
          <div className="flex justify-between gap-2">
            <span>Tgl Kembali</span>
            <span className="font-bold shrink-0">{peminjaman.tglKembali}</span>
          </div>
        )}
        <div className="flex justify-between gap-2">
          <span>Petugas</span>
          <span className="text-right truncate">{peminjaman.petugas}</span>
        </div>
        {peminjaman.shiftNama && (
          <div className="flex justify-between gap-2">
            <span>Shift</span>
            <span className="font-bold text-right truncate">{peminjaman.shiftNama}</span>
          </div>
        )}
      </div>

      {/* Santri Info */}
      <div className={`py-1.5 ${is58mm ? 'text-[9px]' : 'text-[10px]'} space-y-0.5 border-b border-dashed border-stone-800 bg-stone-50 px-1.5 my-1`}>
        <div className={`font-black ${is58mm ? 'text-[10px]' : 'text-[11px]'} uppercase leading-snug`}>
          {peminjaman.santriNama}
        </div>
        <div className="text-stone-700 font-mono">KK: {peminjaman.santriKk}</div>
        <div className="flex justify-between gap-2 text-stone-700">
          <span className="truncate">Kls: {peminjaman.santriKelas}</span>
          <span className="truncate">Kmr: {peminjaman.santriKamar}</span>
        </div>
      </div>

      {/* Kitab List */}
      <div className="py-1.5 border-b border-dashed border-stone-800">
        <div className={`${is58mm ? 'text-[9px]' : 'text-[10px]'} font-bold pb-1 flex justify-between gap-1`}>
          <span>KITAB {type === 'pinjam' ? 'DIPINJAM' : 'DIKEMBALIKAN'}:</span>
          <span className="shrink-0">({peminjaman.kitabList.length})</span>
        </div>
        <div className="space-y-1 mt-0.5">
          {peminjaman.kitabList.map((kitab, i) => (
            <div key={i} className={`${is58mm ? 'text-[9px]' : 'text-[10px]'} pl-0.5`}>
              <div className="font-bold flex justify-between gap-1.5">
                <span className="leading-snug">{i + 1}. {kitab.nama}</span>
                <span className="text-[8.5px] text-stone-700 shrink-0">[{kitab.kode}]</span>
              </div>
              {(kitab.jilid || kitab.cetakan) && (
                <div className="text-[8.5px] text-stone-600 pl-2.5">
                  {[kitab.jilid, kitab.cetakan].filter(Boolean).join(' • ')}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Denda & Ta'zir section */}
      {peminjaman.dendaTazir > 0 && (
        <div className="py-1.5 border-b border-dashed border-stone-800 px-1.5 my-1 bg-amber-50">
          <div className={`flex justify-between ${is58mm ? 'text-[10px]' : 'text-[11px]'} font-black`}>
            <span>Denda Ta'zir:</span>
            <span>Rp {peminjaman.dendaTazir.toLocaleString('id-ID')}</span>
          </div>
          <div className="flex justify-between text-[9px] mt-0.5">
            <span>Status:</span>
            <span className="font-bold uppercase underline">{peminjaman.statusDenda}</span>
          </div>
          {peminjaman.poinTazir && (
            <div className="text-[8.5px] mt-0.5 italic">*{peminjaman.poinTazir}</div>
          )}
        </div>
      )}

      {/* Rules / Pesantren Notes */}
      <div className={`py-1.5 ${is58mm ? 'text-[8px]' : 'text-[9px]'} border-b border-dashed border-stone-800 space-y-0.5`}>
        <p className="font-bold">Ketentuan Maktabah:</p>
        <p>1. Jaga kesucian &amp; keutuhan kitab.</p>
        <p>2. Dilarang mencoret / memindahtangankan.</p>
        <p>3. Terlambat dikenakan ta'zir pesantren.</p>
      </div>

      {/* QR Code Validation */}
      {qrDataUrl && (
        <div className="pt-2 pb-1 flex flex-col items-center justify-center text-center">
          <img
            src={qrDataUrl}
            alt="QR Validasi"
            className={`${is58mm ? 'w-14 h-14' : 'w-16 h-16'} border border-stone-400 p-0.5`}
          />
          <span className="text-[7.5px] mt-0.5">Scan untuk verifikasi nota</span>
        </div>
      )}

      {/* Signatures */}
      <div className="pt-2 flex justify-between text-[8.5px] text-center">
        <div className="w-[46%]">
          <p>Peminjam,</p>
          <div className="h-6" />
          <p className="font-bold truncate">({peminjaman.santriNama.split(' ')[0]})</p>
        </div>
        <div className="w-[46%]">
          <p>Petugas,</p>
          <div className="h-6" />
          <p className="font-bold truncate">
            ({peminjaman.petugas.split(' ')[1] || peminjaman.petugas})
          </p>
        </div>
      </div>

      <div className="text-center pt-2 border-t border-dashed border-stone-400 mt-2 space-y-0.5">
        {pengaturan.pesanKakiStruk && (
          <p className="text-[8px] text-stone-700 leading-snug">{pengaturan.pesanKakiStruk}</p>
        )}
        <p className="text-[7.5px] text-stone-500">*** Jazakumullah Ahsanal Jaza ***</p>
      </div>
    </div>
  );

  const renderReceiptContent = (isForPrint: boolean) =>
    isA5 ? renderA5ReceiptBody(isForPrint) : renderThermalReceiptBody(isForPrint);

  return (
    <>
      {/* 1. SCREEN MODAL DIALOG (HIDDEN ON PRINT) */}
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto no-print animate-fade-in">
        <div
          className={`w-full ${
            isA5 ? 'max-w-2xl' : 'max-w-md'
          } rounded-2xl bg-white shadow-2xl border border-stone-200 overflow-hidden flex flex-col max-h-[92vh] transition-all`}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-stone-100 bg-stone-50 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`p-2 rounded-lg shrink-0 ${
                  type === 'pinjam' ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'
                }`}
              >
                <Printer className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-bold text-stone-900 leading-tight truncate">
                  {type === 'pinjam' ? 'Struk Nota Peminjaman' : 'Struk Nota Pengembalian'}
                </h3>
                <p className="text-[11px] text-stone-500 truncate">
                  {activePreset.label}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-200 transition cursor-pointer shrink-0"
              aria-label="Tutup dialog cetak struk"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Quick Indonesian Paper Format Switcher */}
          <div className="px-4 sm:px-5 py-2.5 bg-emerald-50/60 border-b border-emerald-900/10 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <span className="text-[11px] font-bold text-stone-700">Ukuran Kertas:</span>
            <div className="flex items-center gap-1.5 flex-wrap">
              {STRUK_PAPER_PRESETS.map((preset) => {
                const active = selectedFormat === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      sound.playBeep();
                      setSelectedFormat(preset.id);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                      active
                        ? 'bg-emerald-800 text-white shadow-xs'
                        : 'bg-white text-stone-700 border border-stone-300 hover:bg-stone-100'
                    }`}
                  >
                    {preset.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Receipt Preview Canvas */}
          <div className="p-4 bg-stone-100 overflow-auto flex-1">
            <div className="min-w-max flex justify-center">{renderReceiptContent(false)}</div>
          </div>

          {/* Action Buttons */}
          <div className="p-3.5 sm:p-4 bg-stone-50 border-t border-stone-200 flex gap-2 shrink-0">
            <button
              onClick={onClose}
              className="flex-1 py-2.5 px-4 rounded-xl border border-stone-300 text-stone-700 font-semibold text-xs sm:text-sm hover:bg-stone-100 transition cursor-pointer"
            >
              Tutup
            </button>
            <button
              onClick={handlePrint}
              className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-semibold text-xs sm:text-sm shadow-md transition flex items-center justify-center gap-2 active:scale-95 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak Struk Nota</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. DEDICATED PRINTABLE RECEIPT (VISIBLE ONLY ON PRINT) */}
      <div
        id="thermal-receipt-printable"
        data-receipt-format={selectedFormat}
        className="print-only"
      >
        {renderReceiptContent(true)}
      </div>
    </>
  );
};
