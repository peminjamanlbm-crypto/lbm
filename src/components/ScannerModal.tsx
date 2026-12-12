import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode, CameraDevice } from 'html5-qrcode';
import {
  X,
  Camera,
  RefreshCw,
  Keyboard,
  QrCode,
  BookOpen,
  User,
  Zap,
  AlertCircle,
  Upload,
  CheckCircle2,
  HelpCircle,
} from 'lucide-react';
import { sound } from '../lib/audio';
import { showAlert } from '../lib/dialogs';

interface ScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScanResult: (decodedText: string, mode: 'santri' | 'kitab') => void;
  initialMode?: 'santri' | 'kitab';
  title?: string;
}

export const ScannerModal: React.FC<ScannerModalProps> = ({
  isOpen,
  onClose,
  onScanResult,
  initialMode = 'santri',
  title,
}) => {
  const [scanMode, setScanMode] = useState<'santri' | 'kitab'>(initialMode);
  const [manualCode, setManualCode] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [isInitializing, setIsInitializing] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [availableCameras, setAvailableCameras] = useState<CameraDevice[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>('');
  const [activeFacingMode, setActiveFacingMode] = useState<'environment' | 'user'>('environment');

  // Stable HTML element ID for the isolated viewfinder DOM node
  const [viewfinderId] = useState(() => `qr-viewfinder-${Math.random().toString(36).substring(2, 9)}`);

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const isStartingRef = useRef(false);
  const isStoppingRef = useRef(false);
  const manualInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setScanMode(initialMode);
  }, [initialMode, isOpen]);

  // Clean-up when modal closes
  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      setCameraError(null);
      setManualCode('');
      return;
    }

    // Auto-focus manual input for quick barcode hardware scanners
    const timer = setTimeout(() => {
      manualInputRef.current?.focus();
    }, 200);

    return () => {
      clearTimeout(timer);
      stopCamera();
    };
  }, [isOpen]);

  // Safe camera stopper with mutual exclusion locks
  const stopCamera = async () => {
    if (isStoppingRef.current) return;
    isStoppingRef.current = true;

    try {
      if (scannerRef.current) {
        if (scannerRef.current.isScanning) {
          try {
            await scannerRef.current.stop();
          } catch (stopErr) {
            console.warn('Silent notice stopping scanner:', stopErr);
          }
        }
        try {
          await scannerRef.current.clear();
        } catch (clearErr) {
          console.warn('Silent notice clearing scanner container:', clearErr);
        }
        scannerRef.current = null;
      }
    } catch (err) {
      console.warn('Safe stop scanner error:', err);
    } finally {
      setCameraActive(false);
      setIsInitializing(false);
      isStoppingRef.current = false;
    }
  };

  // Safe camera starter
  const startCamera = async (facing: 'environment' | 'user' = 'environment', specificDeviceId?: string) => {
    if (isStartingRef.current) return;
    isStartingRef.current = true;
    setIsInitializing(true);
    setCameraError(null);

    // Stop existing stream if any
    await stopCamera();

    try {
      // Check if MediaDevices API exists (e.g. mobile Safari / Chrome)
      if (typeof navigator === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error(
          'Kamera tidak didukung oleh browser ini atau halaman tidak berjalan di koneksi aman (HTTPS). Silakan ketik nomor secara manual atau unggah foto kartu.'
        );
      }

      // Check if DOM container element exists
      const containerEl = document.getElementById(viewfinderId);
      if (!containerEl) {
        throw new Error('Elemen kamera tidak ditemukan di layar.');
      }

      // Create new Html5Qrcode instance
      const qrScanner = new Html5Qrcode(viewfinderId);
      scannerRef.current = qrScanner;

      // Query available cameras to populate list if not yet done
      try {
        const devices = await Html5Qrcode.getCameras();
        if (devices && devices.length > 0) {
          setAvailableCameras(devices);
          if (!selectedCameraId && !specificDeviceId) {
            // Find back camera if available
            const backCam = devices.find(
              (d) =>
                d.label.toLowerCase().includes('back') ||
                d.label.toLowerCase().includes('rear') ||
                d.label.toLowerCase().includes('belakang') ||
                d.label.toLowerCase().includes('environment')
            );
            if (backCam) {
              setSelectedCameraId(backCam.id);
            } else {
              setSelectedCameraId(devices[0].id);
            }
          }
        }
      } catch (camListErr) {
        console.warn('Could not enumerate cameras list:', camListErr);
      }

      // Determine camera configuration
      let cameraConfig: any = { facingMode: facing };
      if (specificDeviceId) {
        cameraConfig = { deviceId: { exact: specificDeviceId } };
      } else if (selectedCameraId) {
        cameraConfig = { deviceId: { exact: selectedCameraId } };
      }

      // Start scanning
      await qrScanner.start(
        cameraConfig,
        {
          fps: 15,
          qrbox: (viewfinderWidth, viewfinderHeight) => {
            // Responsive qrbox: 70% of smaller dimension, min 160px, max 240px
            const edge = Math.floor(Math.min(viewfinderWidth, viewfinderHeight) * 0.72);
            const size = Math.max(160, Math.min(240, edge));
            return { width: size, height: size };
          },
          aspectRatio: 1.0,
        },
        async (decodedText) => {
          if (!decodedText || !decodedText.trim()) return;
          sound.playBeep();
          await stopCamera();
          onScanResult(decodedText.trim(), scanMode);
          onClose();
        },
        () => {
          // Frame scan error - ignore normal scan attempts
        }
      );

      setCameraActive(true);
      setActiveFacingMode(facing);
    } catch (err: any) {
      console.error('Camera startup failure:', err);

      // If failed with specific camera, try fallback to generic facingMode
      if (specificDeviceId || selectedCameraId) {
        try {
          const fallbackScanner = new Html5Qrcode(viewfinderId);
          scannerRef.current = fallbackScanner;
          await fallbackScanner.start(
            { facingMode: 'environment' },
            {
              fps: 15,
              qrbox: (w, h) => {
                const s = Math.max(160, Math.floor(Math.min(w, h) * 0.7));
                return { width: s, height: s };
              },
            },
            async (text) => {
              sound.playBeep();
              await stopCamera();
              onScanResult(text.trim(), scanMode);
              onClose();
            },
            () => {}
          );
          setCameraActive(true);
          return;
        } catch (fallbackErr) {
          console.error('Fallback camera error:', fallbackErr);
        }
      }

      let errorMsg = 'Izin kamera ditolak atau kamera sedang digunakan aplikasi lain.';
      if (err.name === 'NotAllowedError' || err.message?.includes('Permission')) {
        errorMsg = 'Akses kamera belum diizinkan oleh peramban HP. Silakan izinkan kamera di ikon gembok bilah alamat URL, atau gunakan input manual / unggah foto di bawah.';
      } else if (err.name === 'NotFoundError' || err.message?.includes('No camera')) {
        errorMsg = 'Kamera tidak terdeteksi pada perangkat ini. Silakan gunakan scanner barcode USB atau input manual.';
      } else if (err.message) {
        errorMsg = `Kendala kamera: ${err.message}. Silakan gunakan input manual di bawah.`;
      }

      setCameraError(errorMsg);
      setCameraActive(false);
    } finally {
      setIsInitializing(false);
      isStartingRef.current = false;
    }
  };

  const handleToggleCamera = () => {
    if (cameraActive) {
      stopCamera();
    } else {
      startCamera(activeFacingMode);
    }
  };

  const handleSwitchCameraFacing = () => {
    const nextFacing = activeFacingMode === 'environment' ? 'user' : 'environment';
    startCamera(nextFacing);
  };

  const handleSelectCameraDevice = (deviceId: string) => {
    setSelectedCameraId(deviceId);
    startCamera(activeFacingMode, deviceId);
  };

  // Decode from file/photo upload alternative
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      await stopCamera();
      const qrScanner = new Html5Qrcode(viewfinderId);
      const decodedText = await qrScanner.scanFile(file, true);
      if (decodedText) {
        sound.playBeep();
        onScanResult(decodedText.trim(), scanMode);
        onClose();
      } else {
        showAlert('Tidak ditemukan kode barcode/QR pada foto yang dipilih.', {
          title: 'Kode Tidak Terbaca',
          variant: 'warning',
        });
      }
    } catch (uploadErr) {
      showAlert('Gagal mendeteksi barcode dari foto. Pastikan gambar jelas dan tidak blur.', {
        title: 'Deteksi Gagal',
        variant: 'error',
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    sound.playBeep();
    stopCamera();
    onScanResult(manualCode.trim(), scanMode);
    setManualCode('');
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto no-print animate-fade-in">
      <div className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl bg-white shadow-2xl border border-stone-200 flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-4 border-b border-stone-100 bg-stone-50 sticky top-0 z-20">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 bg-emerald-100 text-emerald-800 rounded-xl shadow-xs shrink-0">
              <QrCode className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-stone-900 leading-tight truncate">
                {title || (scanMode === 'santri' ? 'Scan QR / Kartu Santri' : 'Scan Barcode Kitab')}
              </h3>
              <p className="text-xs text-stone-500">Kamera HP, Scanner USB, atau Foto</p>
            </div>
          </div>
          <button
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-200 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Selector Tabs */}
        <div className="p-3 bg-stone-100 flex gap-2">
          <button
            type="button"
            onClick={() => setScanMode('santri')}
            className={`flex-1 py-2 px-3 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition cursor-pointer ${
              scanMode === 'santri'
                ? 'bg-emerald-800 text-white shadow-xs'
                : 'bg-white text-stone-700 hover:bg-stone-50 border border-stone-200'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>Kartu Santri (KK)</span>
          </button>
          <button
            type="button"
            onClick={() => setScanMode('kitab')}
            className={`flex-1 py-2 px-3 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition cursor-pointer ${
              scanMode === 'kitab'
                ? 'bg-emerald-800 text-white shadow-xs'
                : 'bg-white text-stone-700 hover:bg-stone-50 border border-stone-200'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Barcode / Kode Kitab</span>
          </button>
        </div>

        {/* Camera Viewport Area */}
        <div className="p-4 flex flex-col items-center">
          {/* 
            CRITICAL DOM ISOLATION:
            The div with id={viewfinderId} MUST be completely empty of any React children!
            This prevents React 18/19 from throwing "removeChild" exception when Html5Qrcode mutates inner DOM,
            which was previously causing the mobile screen to crash and turn completely blank white.
          */}
          <div
            className={`relative w-full max-w-[260px] sm:max-w-[280px] aspect-square rounded-2xl overflow-hidden bg-stone-950 flex items-center justify-center border-2 shadow-inner transition ${
              cameraActive ? 'border-emerald-500' : 'border-stone-300'
            }`}
          >
            {/* Dedicated clean container for Html5Qrcode DOM rendering */}
            <div id={viewfinderId} className="w-full h-full" />

            {/* React Overlay when camera is inactive or loading */}
            {!cameraActive && (
              <div className="absolute inset-0 bg-stone-900 flex flex-col items-center justify-center p-4 text-center z-10">
                <div className="w-14 h-14 rounded-2xl bg-stone-800 text-emerald-400 flex items-center justify-center mb-3 shadow-inner">
                  <Camera className="w-7 h-7" />
                </div>
                <h4 className="text-xs font-bold text-white">Kamera Belum Aktif</h4>
                <p className="text-[11px] text-stone-400 mt-1 max-w-[200px]">
                  Tekan tombol di bawah untuk membuka kamera HP atau webcam PC.
                </p>

                <button
                  type="button"
                  onClick={() => startCamera(activeFacingMode)}
                  disabled={isInitializing}
                  className="mt-3.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition active:scale-95 shadow-md flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>{isInitializing ? 'Menghubungkan Kamera...' : 'Aktifkan Kamera'}</span>
                </button>
              </div>
            )}
          </div>

          {/* Camera controls */}
          {cameraActive && (
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={handleSwitchCameraFacing}
                className="px-3 py-1.5 rounded-lg border border-stone-300 bg-white text-stone-700 text-xs font-semibold hover:bg-stone-50 flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <RefreshCw className="w-3.5 h-3.5 text-emerald-700" />
                <span>Putar Kamera ({activeFacingMode === 'environment' ? 'Belakang' : 'Depan'})</span>
              </button>

              <button
                type="button"
                onClick={stopCamera}
                className="px-3 py-1.5 rounded-lg bg-stone-200 text-stone-800 text-xs font-semibold hover:bg-stone-300 cursor-pointer"
              >
                Matikan Kamera
              </button>
            </div>
          )}

          {/* Device Selector for Multi-Camera Smartphones */}
          {availableCameras.length > 1 && (
            <div className="mt-2 text-xs text-stone-600 flex items-center gap-1.5">
              <span>Lensa Kamera:</span>
              <select
                value={selectedCameraId}
                onChange={(e) => handleSelectCameraDevice(e.target.value)}
                className="text-[11px] py-1 px-2 border border-stone-300 rounded-md bg-stone-50 font-medium"
              >
                {availableCameras.map((cam, idx) => (
                  <option key={cam.id} value={cam.id}>
                    {cam.label || `Kamera ${idx + 1}`}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Camera Error Message with Helpful Tips */}
          {cameraError && (
            <div className="mt-3 text-xs text-amber-900 bg-amber-50 p-3 rounded-xl border border-amber-200 text-left w-full space-y-1 animate-fade-in">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span className="font-semibold">{cameraError}</span>
              </div>
              <p className="text-[11px] text-amber-800 pl-6">
                Tips: Gunakan form ketik manual di bawah atau pilih foto barcode dari galeri HP.
              </p>
            </div>
          )}

          {/* Quick Scanner & Manual Input Form */}
          <div className="w-full mt-4 pt-4 border-t border-stone-200 space-y-3">
            <form onSubmit={handleManualSubmit} className="flex flex-col gap-2">
              <label className="text-xs font-semibold text-stone-700 flex flex-wrap items-center justify-between gap-1">
                <span className="flex items-center gap-1">
                  <Keyboard className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  <span>
                    {scanMode === 'santri' ? 'Ketik / Scan Nomor KK Santri:' : 'Ketik / Scan Kode Kitab:'}
                  </span>
                </span>
                <span className="text-[10px] text-stone-400">Scanner USB otomatis terisi</span>
              </label>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  ref={manualInputRef}
                  type="text"
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value)}
                  placeholder={
                    scanMode === 'santri'
                      ? 'Contoh: 1603022501020005...'
                      : 'Contoh: FQ-01, FM-01...'
                  }
                  className="flex-1 min-w-0 px-3.5 py-2.5 sm:py-2 text-sm font-mono border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-transparent bg-stone-50"
                  autoFocus
                />
                <button
                  type="submit"
                  disabled={!manualCode.trim()}
                  className="px-4 py-2.5 sm:py-2 bg-emerald-800 hover:bg-emerald-900 disabled:opacity-50 text-white rounded-xl text-sm font-semibold transition active:scale-95 cursor-pointer shadow-xs whitespace-nowrap"
                >
                  Proses
                </button>
              </div>
            </form>

            {/* Alternative: Upload Photo of QR/Barcode */}
            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-xs text-emerald-800 hover:text-emerald-950 font-bold flex items-center gap-1.5 cursor-pointer underline"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Pilih Foto Barcode dari Galeri HP</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                className="hidden"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
