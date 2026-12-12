import React, { useState } from 'react';
import { Santri, Kitab } from '../types';
import { parseExcelOrCsvFile, downloadSantriTemplate, downloadKitabTemplate } from '../lib/storage';
import { Upload, Download, FileSpreadsheet, Check, AlertCircle, X, Users, BookOpen } from 'lucide-react';
import { sound } from '../lib/audio';

interface ImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportSantri: (newSantri: Santri[]) => void;
  onImportKitab: (newKitab: Kitab[]) => void;
  defaultType?: 'santri' | 'kitab';
}

export const ImportModal: React.FC<ImportModalProps> = ({
  isOpen,
  onClose,
  onImportSantri,
  onImportKitab,
  defaultType = 'santri',
}) => {
  const [importType, setImportType] = useState<'santri' | 'kitab'>(defaultType);
  const [isDragging, setIsDragging] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [parsedRows, setParsedRows] = useState<any[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  if (!isOpen) return null;

  const handleFileProcess = async (file: File) => {
    setErrorMessage(null);
    setFileName(file.name);
    setIsProcessing(true);

    try {
      const rows = await parseExcelOrCsvFile(file);
      if (!rows || rows.length === 0) {
        setErrorMessage('File kosong atau format tidak sesuai.');
        setParsedRows([]);
        setIsProcessing(false);
        return;
      }
      setParsedRows(rows);
      sound.playBeep();
    } catch (err: any) {
      console.error('File parsing error:', err);
      setErrorMessage('Gagal membaca file Excel/CSV. Pastikan format file valid (.xlsx, .xls, .csv).');
      setParsedRows([]);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      handleFileProcess(file);
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFileProcess(e.target.files[0]);
    }
  };

  const handleExecuteImport = () => {
    if (parsedRows.length === 0) return;

    if (importType === 'santri') {
      const santriList: Santri[] = parsedRows.map((row, idx) => {
        // Flexible key matching for diverse column names
        const nomor = Number(row['Nomor'] || row['No'] || row['no'] || (idx + 1));
        const kk = String(row['Nomor KK'] || row['KK'] || row['No KK'] || row['No. KK'] || row['kk'] || Date.now() + idx).trim();
        const nama = String(row['Nama Santriwati'] || row['Nama Santri'] || row['Nama'] || row['nama'] || `Santriwati Baru ${idx + 1}`).trim();
        const kelas = String(row['Kelas'] || row['kelas'] || '1 Tsanawiyah').trim();
        const kamar = String(row['Kamar'] || row['kamar'] || 'Az-Zahra').trim();

        return {
          id: `s-${Date.now()}-${idx}`,
          nomor: isNaN(nomor) ? (idx + 1) : nomor,
          kk,
          nama: nama.toUpperCase(),
          kelas,
          kamar,
          status: 'aktif',
          tglDaftar: new Date().toISOString().split('T')[0],
        };
      });

      onImportSantri(santriList);
      sound.playSuccess();
      onClose();
    } else {
      const kitabList: Kitab[] = parsedRows.map((row, idx) => {
        const kode = String(row['Kode Kitab'] || row['Kode'] || row['kode'] || `KTB-${String(idx + 1).padStart(3, '0')}`).trim();
        const nama = String(row['Nama Kitab'] || row['Nama'] || row['Judul'] || row['nama'] || 'Kitab Baru').trim();
        const namaArab = String(row['Nama Arab'] || row['Arab'] || '').trim();
        const jilid = String(row['Jilid'] || row['jilid'] || 'Jilid 1').trim();
        const cetakan = String(row['Cetakan'] ?? row['Penerbit'] ?? row['cetakan'] ?? '').trim();
        const kategori = String(row['Kategori'] || row['kategori'] || 'Fiqih').trim();
        const rawStok = row['Total Stok'] ?? row['Stok'] ?? row['stok'];
        const parsedStok =
          rawStok === '' || rawStok === undefined || rawStok === null ? NaN : Number(rawStok);
        const totalStok = Number.isFinite(parsedStok) && parsedStok >= 0 ? parsedStok : 10;
        const rak = String(row['Rak'] || row['Lokasi'] || row['rak'] || 'Rak Umum').trim();

        return {
          id: `k-${Date.now()}-${idx}`,
          kode: kode.toUpperCase(),
          nama,
          namaArab: namaArab || undefined,
          jilid,
          cetakan,
          kategori,
          totalStok,
          stokTersedia: totalStok,
          rak,
        };
      });

      onImportKitab(kitabList);
      sound.playSuccess();
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto no-print">
      <div className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl border border-stone-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 sm:px-6 py-4 border-b border-stone-100 bg-stone-50">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 bg-emerald-100 text-emerald-800 rounded-lg shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-stone-900 leading-tight">
                Import Massal Data Excel / CSV
              </h3>
              <p className="text-xs text-stone-500">Migrasi awal database santri atau kitab dengan mudah</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-200 transition cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Type Toggle */}
        <div className="p-4 bg-stone-100 border-b border-stone-200 flex flex-col sm:flex-row gap-3 items-center justify-between">
          <div className="flex bg-white p-1 rounded-xl border border-stone-200 shadow-xs w-full sm:w-auto">
            <button
              onClick={() => {
                setImportType('santri');
                setParsedRows([]);
                setFileName(null);
              }}
              className={`flex-1 sm:flex-initial py-2 px-4 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                importType === 'santri'
                  ? 'bg-emerald-800 text-white shadow-xs'
                  : 'text-stone-600 hover:bg-stone-50'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Import Database Santri</span>
            </button>
            <button
              onClick={() => {
                setImportType('kitab');
                setParsedRows([]);
                setFileName(null);
              }}
              className={`flex-1 sm:flex-initial py-2 px-4 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                importType === 'kitab'
                  ? 'bg-emerald-800 text-white shadow-xs'
                  : 'text-stone-600 hover:bg-stone-50'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Import Database Kitab</span>
            </button>
          </div>

          {/* Download Template button */}
          <button
            onClick={importType === 'santri' ? downloadSantriTemplate : downloadKitabTemplate}
            className="w-full sm:w-auto text-xs font-semibold text-emerald-800 hover:text-emerald-950 flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            <span>Unduh Contoh Template {importType === 'santri' ? 'Santri' : 'Kitab'} (.xlsx)</span>
          </button>
        </div>

        {/* Upload Dropzone */}
        <div className="p-4 sm:p-6 flex-1 overflow-y-auto space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`border-2 border-dashed rounded-2xl p-5 sm:p-8 text-center transition flex flex-col items-center justify-center cursor-pointer ${
              isDragging
                ? 'border-emerald-500 bg-emerald-50/50 scale-[0.99]'
                : 'border-stone-300 bg-stone-50/60 hover:bg-stone-100/50 hover:border-emerald-400'
            }`}
            onClick={() => document.getElementById('file-upload-input')?.click()}
          >
            <input
              id="file-upload-input"
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileInput}
              className="hidden"
            />
            <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center mb-3">
              <Upload className="w-7 h-7" />
            </div>
            <h4 className="text-sm font-bold text-stone-800">
              Tarik file Excel / CSV ke sini, atau klik untuk memilih file
            </h4>
            <p className="text-xs text-stone-500 mt-1">
              Mendukung format <strong>.xlsx, .xls, .csv</strong>
            </p>
            {fileName && (
              <div className="mt-3 px-3 py-1 rounded-md bg-emerald-100 text-emerald-900 text-xs font-mono font-medium flex items-center gap-1.5">
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>{fileName}</span>
              </div>
            )}
          </div>

          {errorMessage && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Preview of Parsed Rows */}
          {parsedRows.length > 0 && (
            <div className="mt-4 border border-stone-200 rounded-xl overflow-hidden bg-white">
              <div className="px-4 py-2.5 bg-stone-50 border-b border-stone-200 flex justify-between items-center text-xs">
                <span className="font-bold text-stone-700">
                  Pratinjau Data Siap Diimpor ({parsedRows.length} baris):
                </span>
                <span className="text-emerald-700 font-semibold flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" />
                  Format valid
                </span>
              </div>
              <div className="max-h-48 overflow-x-auto overflow-y-auto text-xs">
                <table className="w-full text-left">
                  <thead className="bg-stone-100 text-stone-600 border-b border-stone-200">
                    <tr>
                      <th className="p-2">#</th>
                      {Object.keys(parsedRows[0]).slice(0, 5).map((col) => (
                        <th key={col} className="p-2 truncate font-semibold">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {parsedRows.slice(0, 5).map((row, idx) => (
                      <tr key={idx} className="hover:bg-stone-50">
                        <td className="p-2 font-mono text-stone-400">{idx + 1}</td>
                        {Object.keys(parsedRows[0]).slice(0, 5).map((col) => (
                          <td key={col} className="p-2 truncate max-w-[150px]">
                            {String(row[col])}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {parsedRows.length > 5 && (
                <div className="p-2 text-center text-[11px] text-stone-400 bg-stone-50 border-t border-stone-100">
                  ... dan {parsedRows.length - 5} baris lainnya akan diimpor sekaligus.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-stone-50 border-t border-stone-200 flex justify-between items-center gap-2 sm:gap-3">
          <button
            onClick={onClose}
            className="flex-1 sm:flex-initial px-4 py-2.5 rounded-xl border border-stone-300 text-stone-700 font-semibold text-xs hover:bg-stone-100 transition cursor-pointer text-center"
          >
            Batal
          </button>
          <button
            onClick={handleExecuteImport}
            disabled={parsedRows.length === 0 || isProcessing}
            className="flex-1 sm:flex-initial px-6 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 disabled:opacity-50 text-white font-bold text-xs shadow-md transition flex items-center justify-center gap-2 active:scale-95 cursor-pointer whitespace-nowrap"
          >
            <Check className="w-4 h-4" />
            <span>Impor {parsedRows.length > 0 ? `${parsedRows.length} Data` : 'Sekarang'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
