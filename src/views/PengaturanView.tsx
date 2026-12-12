import React, { useState, useEffect } from 'react';
import { PengaturanMadrasah, ShiftKasir, UserKasir, UserRole } from '../types';
import {
  savePengaturan,
  backupFullDataAsJSON,
  restoreDataFromJSON,
  resetToDefaultData,
  resetToEmptyDatabase,
  createNewAppAndDatabase,
  getPendingSyncCount,
  subscribeOutboxChanges,
} from '../lib/storage';
import {
  getActiveWorkspace,
  getWorkspaces,
  setActiveWorkspaceId,
  subscribeWorkspaceChanges,
} from '../lib/workspaces';
import { flushPendingSync } from '../lib/hybridSync';
import { FirebaseConfigSection } from '../components/FirebaseConfigSection';
import { getAdminPin, setAdminPin } from '../lib/adminPin';
import { DEFAULT_PENGURUS_PIN } from '../lib/pengurusPin';
import { askConfirm, showAlert } from '../lib/dialogs';
import { sound } from '../lib/audio';
import {
  LABEL_KITAB_PRESETS,
  normalizeFormatLabelKitab,
  normalizeFormatStruk,
  STRUK_PAPER_PRESETS,
} from '../lib/printPresets';
import {
  KITAB_SORT_OPTIONS,
  normalizeKitabSortField,
  normalizeSantriSortField,
  normalizeSortOrder,
  SANTRI_SORT_OPTIONS,
} from '../lib/sorting';
import {
  Settings,
  Building,
  Clock,
  Printer,
  QrCode,
  ArrowUpDown,
  Database,
  Save,
  RotateCcw,
  Download,
  Upload,
  Check,
  Shield,
  Image as ImageIcon,
  Trash2,
  Plus,
  KeyRound,
  UserCheck,
  Eye,
  EyeOff,
  Lock,
  Cloud,
  RefreshCw,
  Camera,
} from 'lucide-react';

interface PengaturanViewProps {
  pengaturan: PengaturanMadrasah;
  userRole?: UserRole;
  onUpdatePengaturan: (newSettings: PengaturanMadrasah) => void;
  onRefreshAllData: () => void;
}

export const PengaturanView: React.FC<PengaturanViewProps> = ({
  pengaturan,
  userRole = 'admin',
  onUpdatePengaturan,
  onRefreshAllData,
}) => {
  const [formData, setFormData] = useState<PengaturanMadrasah>(() => ({
    ...pengaturan,
    formatStruk: normalizeFormatStruk(pengaturan.formatStruk),
    formatLabelKitab: normalizeFormatLabelKitab(pengaturan.formatLabelKitab),
    sortKitabField: normalizeKitabSortField(pengaturan.sortKitabField),
    sortKitabOrder: normalizeSortOrder(pengaturan.sortKitabOrder),
    sortSantriField: normalizeSantriSortField(pengaturan.sortSantriField),
    sortSantriOrder: normalizeSortOrder(pengaturan.sortSantriOrder),
    tampilkanFotoKartu: pengaturan.tampilkanFotoKartu !== false,
    tampilkanFotoAplikasi: pengaturan.tampilkanFotoAplikasi !== false,
    pinAdmin: pengaturan.pinAdmin || getAdminPin(),
    pinPengurus: pengaturan.pinPengurus || DEFAULT_PENGURUS_PIN,
  }));
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [showAdminPin, setShowAdminPin] = useState(false);
  const [showPengurusPin, setShowPengurusPin] = useState(false);

  // New Shift form state
  const [newShiftNama, setNewShiftNama] = useState('');
  const [newShiftMulai, setNewShiftMulai] = useState('07:30');
  const [newShiftSelesai, setNewShiftSelesai] = useState('11:30');

  // New Cashier form state
  const [newKasirNama, setNewKasirNama] = useState('');
  const [newKasirUsername, setNewKasirUsername] = useState('');
  const [newKasirPin, setNewKasirPin] = useState('1234');
  const [newKasirRole, setNewKasirRole] = useState<'petugas' | 'kepala_maktabah'>('petugas');

  // New App & Database state
  const [newAppName, setNewAppName] = useState('');
  const [newAppDesc, setNewAppDesc] = useState('');
  const [newAppSeedSample, setNewAppSeedSample] = useState(false);
  const [workspaces, setWorkspaces] = useState(() => getWorkspaces());
  const [activeWs, setActiveWs] = useState(() => getActiveWorkspace());
  const [pendingSyncCount, setPendingSyncCount] = useState(() => getPendingSyncCount());
  const [isSyncingNow, setIsSyncingNow] = useState(false);

  useEffect(() => {
    setFormData({
      ...pengaturan,
      formatStruk: normalizeFormatStruk(pengaturan.formatStruk),
      formatLabelKitab: normalizeFormatLabelKitab(pengaturan.formatLabelKitab),
      sortKitabField: normalizeKitabSortField(pengaturan.sortKitabField),
      sortKitabOrder: normalizeSortOrder(pengaturan.sortKitabOrder),
      sortSantriField: normalizeSantriSortField(pengaturan.sortSantriField),
      sortSantriOrder: normalizeSortOrder(pengaturan.sortSantriOrder),
      tampilkanFotoKartu: pengaturan.tampilkanFotoKartu !== false,
      tampilkanFotoAplikasi: pengaturan.tampilkanFotoAplikasi !== false,
      pinAdmin: pengaturan.pinAdmin || getAdminPin(),
      pinPengurus: pengaturan.pinPengurus || DEFAULT_PENGURUS_PIN,
    });
    setWorkspaces(getWorkspaces());
    setActiveWs(getActiveWorkspace());
    setPendingSyncCount(getPendingSyncCount());
  }, [pengaturan]);

  useEffect(() => {
    const unsubOutbox = subscribeOutboxChanges((count) => setPendingSyncCount(count));
    const unsubWs = subscribeWorkspaceChanges(() => {
      setWorkspaces(getWorkspaces());
      setActiveWs(getActiveWorkspace());
      setPendingSyncCount(getPendingSyncCount());
    });
    return () => {
      unsubOutbox();
      unsubWs();
    };
  }, []);

  const handleChange = (field: keyof PengaturanMadrasah, value: any) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  // Process & resize uploaded logo to base64
  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (!file.type.startsWith('image/')) {
        showAlert('File harus berupa gambar (PNG, JPG, JPEG, SVG, WebP).', {
          title: 'Format Tidak Didukung',
          variant: 'warning',
        });
        return;
      }

      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
          // Resize image to max 400x400 to keep it crisp and lightweight for localStorage
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;
          const maxDim = 400;

          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            const base64Url = canvas.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.9);
            handleChange('logoUrl', base64Url);
            sound.playBeep();
          }
        };
        img.src = event.target?.result as string;
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveLogo = async () => {
    const confirmed = await askConfirm({
      title: 'Kembalikan Logo Resmi',
      message: 'Logo madrasah akan dikembalikan ke logo resmi bawaan (/logo.png). Lanjutkan?',
      confirmLabel: 'Ya, Kembalikan',
    });
    if (confirmed) {
      handleChange('logoUrl', '/logo.png');
      sound.playBeep();
      showAlert('Logo madrasah dikembalikan ke logo resmi bawaan.', {
        title: 'Logo Dikembalikan',
        variant: 'success',
      });
    }
  };

  // Add new shift
  const handleAddShift = () => {
    if (!newShiftNama.trim()) {
      showAlert('Nama shift wajib diisi.', { title: 'Data Belum Lengkap', variant: 'warning' });
      return;
    }
    const newShift: ShiftKasir = {
      id: `sh-${Date.now()}`,
      namaShift: newShiftNama.trim(),
      jamMulai: newShiftMulai,
      jamSelesai: newShiftSelesai,
    };
    const current = formData.daftarShift || [];
    handleChange('daftarShift', [...current, newShift]);
    setNewShiftNama('');
    sound.playBeep();
  };

  const handleDeleteShift = (id: string) => {
    const current = formData.daftarShift || [];
    handleChange('daftarShift', current.filter((s) => s.id !== id));
    sound.playBeep();
  };

  // Add new cashier
  const handleAddKasir = () => {
    if (!newKasirNama.trim() || !newKasirUsername.trim()) {
      showAlert('Nama petugas dan username wajib diisi.', {
        title: 'Data Belum Lengkap',
        variant: 'warning',
      });
      return;
    }
    const newKasir: UserKasir = {
      id: `usr-${Date.now()}`,
      nama: newKasirNama.trim(),
      username: newKasirUsername.trim().toLowerCase(),
      pin: newKasirPin.trim() || '1234',
      role: newKasirRole,
    };
    const current = formData.daftarKasir || [];
    handleChange('daftarKasir', [...current, newKasir]);
    setNewKasirNama('');
    setNewKasirUsername('');
    setNewKasirPin('1234');
    sound.playBeep();
  };

  const handleDeleteKasir = (id: string) => {
    const current = formData.daftarKasir || [];
    if (current.length <= 1) {
      showAlert('Minimal harus ada 1 petugas kasir terdaftar.', {
        title: 'Tidak Dapat Dihapus',
        variant: 'warning',
      });
      return;
    }
    handleChange('daftarKasir', current.filter((u) => u.id !== id));
    sound.playBeep();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (userRole !== 'admin') {
      showAlert('Hanya Admin yang dapat menyimpan pengaturan dan PIN.', {
        title: 'Akses Ditolak',
        variant: 'warning',
      });
      return;
    }

    const pinAdmin = (formData.pinAdmin || '').trim();
    const pinPengurus = (formData.pinPengurus || '').trim();
    const pinPattern = /^\d{4,12}$/;

    if (!pinPattern.test(pinAdmin)) {
      showAlert('PIN Admin harus berupa 4–12 digit angka.', {
        title: 'PIN Admin Tidak Valid',
        variant: 'warning',
      });
      return;
    }
    if (!pinPattern.test(pinPengurus)) {
      showAlert('PIN Pengurus harus berupa 4–12 digit angka.', {
        title: 'PIN Pengurus Tidak Valid',
        variant: 'warning',
      });
      return;
    }

    const formatStruk = normalizeFormatStruk(formData.formatStruk);
    const formatLabelKitab = normalizeFormatLabelKitab(formData.formatLabelKitab);
    const payload: PengaturanMadrasah = {
      ...formData,
      formatStruk,
      receiptPaperSize: formatStruk,
      formatLabelKitab,
      sortKitabField: normalizeKitabSortField(formData.sortKitabField),
      sortKitabOrder: normalizeSortOrder(formData.sortKitabOrder),
      sortSantriField: normalizeSantriSortField(formData.sortSantriField),
      sortSantriOrder: normalizeSortOrder(formData.sortSantriOrder),
      tampilkanFotoKartu: formData.tampilkanFotoKartu !== false,
      tampilkanFotoAplikasi: formData.tampilkanFotoAplikasi !== false,
      pinAdmin,
      pinPengurus,
    };
    setFormData(payload);
    savePengaturan(payload);
    setAdminPin(pinAdmin);
    onUpdatePengaturan(payload);
    sound.playSuccess();
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3000);
  };

  const handleRestoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const jsonText = event.target?.result as string;
          const ok = restoreDataFromJSON(jsonText);
          if (ok) {
            sound.playSuccess();
            showAlert('Semua data cadangan berhasil dipulihkan ke sistem.', {
              title: 'Pemulihan Berhasil',
              variant: 'success',
            });
            onRefreshAllData();
          } else {
            showAlert('File cadangan tidak valid atau rusak. Pastikan file berasal dari menu unduh cadangan.', {
              title: 'Pemulihan Gagal',
              variant: 'error',
            });
          }
        } catch (err) {
          showAlert('Terjadi kesalahan saat membaca file cadangan.', {
            title: 'Pemulihan Gagal',
            variant: 'error',
          });
        }
      };
      reader.readAsText(file);
    }
  };

  const handleResetData = async () => {
    const confirmed = await askConfirm({
      title: 'Reset Seluruh Database?',
      message:
        'Seluruh data akan diganti dengan data contoh awal Pondok Pesantren Hidayatul Mubtadiat Fi Tahfidzi Wal Qiroat. Semua data santri, kitab, dan peminjaman yang Anda tambahkan akan hilang dan tidak dapat dikembalikan.',
      confirmLabel: 'Ya, Reset Database',
      cancelLabel: 'Batal, Aman',
    });
    if (confirmed) {
      resetToDefaultData();
      sound.playBeep();
      onRefreshAllData();
      showAlert('Database berhasil direset ke data contoh awal.', {
        title: 'Reset Berhasil',
        variant: 'success',
      });
    }
  };

  const handleResetEmptyDatabase = async () => {
    const confirmed = await askConfirm({
      title: 'Kosongkan Database Aktif (Mulai Nol)?',
      message:
        'Semua data santri, kitab, dan riwayat peminjaman di database aktif akan dikosongkan menjadi 0 sehingga Anda bisa mulai mengisi data asli dari awal.',
      confirmLabel: 'Ya, Kosongkan Database',
      cancelLabel: 'Batal',
    });
    if (confirmed) {
      resetToEmptyDatabase();
      sound.playSuccess();
      onRefreshAllData();
      setPendingSyncCount(getPendingSyncCount());
      showAlert('Database aktif kini kosong (0 data) dan siap diisi data baru.', {
        title: 'Database Baru Bersih Siap',
        variant: 'success',
      });
    }
  };

  const handleCreateNewWorkspace = () => {
    if (!newAppName.trim()) {
      showAlert('Masukkan nama aplikasi / madrasah / cabang untuk database baru.', {
        title: 'Nama Diperlukan',
        variant: 'warning',
      });
      return;
    }
    const created = createNewAppAndDatabase({
      name: newAppName.trim(),
      description: newAppDesc.trim() || undefined,
      seedSampleData: newAppSeedSample,
    });
    setWorkspaces(getWorkspaces());
    setActiveWs(created);
    setNewAppName('');
    setNewAppDesc('');
    setPendingSyncCount(getPendingSyncCount());
    onRefreshAllData();
    sound.playSuccess();
    showAlert(
      `Aplikasi baru "${created.name}" dengan database baru (${created.id}) berhasil dibuat dan diaktifkan.`,
      { title: 'Aplikasi & Database Baru Aktif', variant: 'success' }
    );
  };

  const handleSwitchWorkspace = (id: string) => {
    setActiveWorkspaceId(id);
    setWorkspaces(getWorkspaces());
    setActiveWs(getActiveWorkspace());
    setPendingSyncCount(getPendingSyncCount());
    onRefreshAllData();
    sound.playBeep();
  };

  const handleSyncNow = async () => {
    setIsSyncingNow(true);
    sound.playBeep();
    try {
      await flushPendingSync();
      setPendingSyncCount(getPendingSyncCount());
      sound.playSuccess();
    } finally {
      setIsSyncingNow(false);
    }
  };

  return (
    <div className="space-y-6">
      {userRole !== 'admin' && (
        <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-300 text-amber-900 flex flex-wrap items-center justify-between gap-3 shadow-xs">
          <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
            <div className="p-2 rounded-xl bg-amber-200 text-amber-800 shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h4 className="text-xs font-black">Akses Pengaturan Dibatasi (Hanya Admin)</h4>
              <p className="text-[11px] text-amber-800 mt-0.5 leading-relaxed">
                Konfigurasi lembaga, tarif ta'zir, dan reset database hanya dapat diubah oleh <strong>Admin Utama</strong>. Anda saat ini aktif sebagai <strong>{userRole === 'kasir' ? 'Kasir (PC Madrasah)' : 'Pemantau (HP Pengurus)'}</strong>.
              </p>
            </div>
          </div>
          <span className="hidden sm:inline px-3 py-1 bg-amber-200 text-amber-900 rounded-lg text-xs font-bold font-mono shrink-0">
            HANYA BACA
          </span>
        </div>
      )}

      {/* Top Banner */}
      <div className="glass-card p-4 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-stone-900">
            Pengaturan Sistem Maktabah
          </h2>
          <p className="text-xs text-stone-500 mt-0.5">
            Logo lembaga, identitas madrasah, shift kasir, kebijakan ta'zir, cadangan data, dan cloud.
          </p>
        </div>

        {saveSuccess && (
          <div className="px-3 py-1.5 rounded-xl bg-emerald-100 border border-emerald-300 text-emerald-900 text-xs font-bold flex items-center gap-1.5 animate-bounce">
            <Check className="w-4 h-4 text-emerald-700" />
            <span>Pengaturan Berhasil Disimpan!</span>
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* SECTION: IMPORT LOGO RESMI MADRASAH */}
        <div className="glass-card p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-stone-100">
            <div className="flex items-center gap-2 min-w-0">
              <ImageIcon className="w-5 h-5 text-emerald-800 shrink-0" />
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-stone-900">
                  Logo Resmi Madrasah / Pondok Pesantren
                </h3>
                <p className="text-[11px] text-stone-500">
                  Logo ini otomatis tampil di <strong>Header Aplikasi</strong>, <strong>Struk Kasir Thermal</strong>, <strong>Kop Laporan PDF</strong>, dan <strong>Kartu Anggota Santri</strong>.
                </p>
              </div>
            </div>

            {formData.logoUrl && formData.logoUrl !== '/logo.png' && (
              <button
                type="button"
                onClick={handleRemoveLogo}
                className="px-3 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold flex items-center gap-1.5 border border-red-200 transition cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Kembalikan Logo Resmi</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            {/* Upload Area */}
            <div className="lg:col-span-5">
              <div
                onClick={() => document.getElementById('logo-file-input')?.click()}
                className="border-2 border-dashed border-emerald-600/40 hover:border-emerald-600 bg-emerald-50/40 hover:bg-emerald-50/80 rounded-2xl p-6 flex flex-col items-center justify-center text-center cursor-pointer transition group"
              >
                <input
                  id="logo-file-input"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
                <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center mb-3 group-hover:scale-105 transition">
                  <Upload className="w-6 h-6" />
                </div>
                <div className="text-xs font-bold text-stone-900">
                  {formData.logoUrl ? 'Klik untuk Mengganti Logo' : 'Klik untuk Unggah / Import Logo'}
                </div>
                <p className="text-[11px] text-stone-500 mt-1">
                  Format PNG, JPG, atau SVG (Ukuran optimal 400x400 px, latar transparan disarankan)
                </p>
              </div>
            </div>

            {/* Live Previews */}
            <div className="lg:col-span-7 bg-stone-50 p-4 rounded-xl border border-stone-200">
              <div className="text-[11px] font-bold text-stone-600 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5" />
                <span>Pratinjau Otomatis di Berbagai Bagian:</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {/* 1. App Header Preview */}
                <div className="bg-emerald-950 p-2.5 rounded-xl text-center border border-emerald-900">
                  <span className="text-[9px] font-bold text-emerald-300 block mb-1">Header Aplikasi</span>
                  <div className="w-10 h-10 mx-auto rounded-lg bg-white p-1 flex items-center justify-center shadow-xs">
                    <img src={formData.logoUrl || '/logo.png'} alt="Logo" className="max-w-full max-h-full object-contain" />
                  </div>
                </div>

                {/* 2. Receipt Preview */}
                <div className="bg-white p-2.5 rounded-xl text-center border border-stone-300 font-mono">
                  <span className="text-[9px] font-bold text-stone-600 block mb-1">Struk Kasir</span>
                  <div className="w-10 h-10 mx-auto bg-stone-100 p-1 flex items-center justify-center border border-dashed border-stone-300">
                    <img src={formData.logoUrl || '/logo.png'} alt="Logo" className="max-w-full max-h-full object-contain grayscale" />
                  </div>
                </div>

                {/* 3. Report Kop Preview */}
                <div className="bg-white p-2.5 rounded-xl text-center border border-stone-300">
                  <span className="text-[9px] font-bold text-stone-600 block mb-1">Kop Laporan PDF</span>
                  <div className="w-10 h-10 mx-auto bg-stone-50 p-1 flex items-center justify-center border border-stone-200">
                    <img src={formData.logoUrl || '/logo.png'} alt="Logo" className="max-w-full max-h-full object-contain" />
                  </div>
                </div>

                {/* 4. Santri Card Preview */}
                <div className="bg-blue-50 p-2.5 rounded-xl text-center border border-blue-200">
                  <span className="text-[9px] font-bold text-blue-800 block mb-1">Kartu Santri</span>
                  <div className="w-10 h-10 mx-auto rounded-full bg-white p-1 flex items-center justify-center border border-blue-300 shadow-xs">
                    <img src={formData.logoUrl || '/logo.png'} alt="Logo" className="max-w-full max-h-full object-contain" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Section 1: Identitas Madrasah */}
        <div className="glass-card p-4 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-stone-100">
            <Building className="w-5 h-5 text-emerald-800" />
            <h3 className="text-sm font-bold text-stone-900">
              1. Identitas Madrasah & Pondok Pesantren
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Nama Madrasah / Maktabah
              </label>
              <input
                type="text"
                required
                value={formData.namaMadrasah}
                onChange={(e) => handleChange('namaMadrasah', e.target.value)}
                className="w-full px-3.5 py-2 text-xs border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 bg-stone-50"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Nama Lembaga / Pondok Pesantren
              </label>
              <input
                type="text"
                required
                value={formData.pesantren}
                onChange={(e) => handleChange('pesantren', e.target.value)}
                className="w-full px-3.5 py-2 text-xs border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 bg-stone-50"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Subjudul / Motto Maktabah
              </label>
              <input
                type="text"
                value={formData.subJudul}
                onChange={(e) => handleChange('subJudul', e.target.value)}
                className="w-full px-3.5 py-2 text-xs border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 bg-stone-50"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Nama Petugas Kasir Default
              </label>
              <input
                type="text"
                required
                value={formData.namaPetugas}
                onChange={(e) => handleChange('namaPetugas', e.target.value)}
                className="w-full px-3.5 py-2 text-xs border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 bg-stone-50"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Alamat Madrasah / Pesantren
              </label>
              <input
                type="text"
                value={formData.alamat}
                onChange={(e) => handleChange('alamat', e.target.value)}
                className="w-full px-3.5 py-2 text-xs border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 bg-stone-50"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Nomor Telepon Kantor Madrasah
              </label>
              <input
                type="text"
                value={formData.telepon}
                onChange={(e) => handleChange('telepon', e.target.value)}
                className="w-full px-3.5 py-2 text-xs border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 bg-stone-50"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Pengaturan Shift Kasir */}
        <div className="glass-card p-4 sm:p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-stone-100">
            <div className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-emerald-800 shrink-0" />
              <div>
                <h3 className="text-sm font-bold text-stone-900">
                  2. Jadwal & Shift Tugas Kasir Maktabah
                </h3>
                <p className="text-[11px] text-stone-500">
                  Atur pembagian jam shift kasir sirkulasi santri (Pagi/Siang/Malam).
                </p>
              </div>
            </div>
          </div>

          {/* List of Shifts */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {(formData.daftarShift || []).map((shift) => (
              <div
                key={shift.id}
                className="p-3.5 rounded-xl border border-stone-200 bg-stone-50 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-stone-900 truncate">{shift.namaShift}</div>
                  <div className="text-[11px] text-emerald-700 font-mono mt-0.5">
                    {shift.jamMulai} - {shift.jamSelesai} WIB
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteShift(shift.id)}
                  className="p-1.5 rounded-lg text-stone-400 hover:text-red-700 hover:bg-red-50 transition cursor-pointer shrink-0"
                  title="Hapus Shift"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          {/* Add Shift Mini Form */}
          <div className="p-3.5 rounded-xl bg-emerald-50/50 border border-emerald-200 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="flex-1 w-full sm:w-auto">
              <input
                type="text"
                placeholder="Nama Shift Baru (contoh: Shift Subuh / Khusus Ujian)"
                value={newShiftNama}
                onChange={(e) => setNewShiftNama(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full sm:w-auto">
              <input
                type="time"
                value={newShiftMulai}
                onChange={(e) => setNewShiftMulai(e.target.value)}
                className="flex-1 sm:flex-initial min-w-0 px-2.5 py-2 text-xs font-mono border border-stone-300 rounded-lg bg-white"
              />
              <span className="text-xs text-stone-500 shrink-0">-</span>
              <input
                type="time"
                value={newShiftSelesai}
                onChange={(e) => setNewShiftSelesai(e.target.value)}
                className="flex-1 sm:flex-initial min-w-0 px-2.5 py-2 text-xs font-mono border border-stone-300 rounded-lg bg-white"
              />
              <button
                type="button"
                onClick={handleAddShift}
                className="w-full sm:w-auto min-h-[38px] px-3.5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1 cursor-pointer transition whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Shift</span>
              </button>
            </div>
          </div>
        </div>

        {/* Section 3: Daftar Akun / Petugas Kasir */}
        <div className="glass-card p-4 sm:p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-stone-100">
            <div className="flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-emerald-800" />
              <div>
                <h3 className="text-sm font-bold text-stone-900">
                  3. Daftar Akun & Petugas Kasir Maktabah
                </h3>
                <p className="text-[11px] text-stone-500">
                  Petugas yang bertugas mencatat peminjaman dan pengembalian kitab santri.
                </p>
              </div>
            </div>
          </div>

          {/* List of Cashiers */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {(formData.daftarKasir || []).map((usr) => (
              <div
                key={usr.id}
                className="p-3.5 rounded-xl border border-stone-200 bg-stone-50 flex items-center justify-between"
              >
                <div>
                  <div className="text-xs font-bold text-stone-900">{usr.nama}</div>
                  <div className="text-[10px] text-stone-500 flex items-center gap-2 mt-0.5">
                    <span>User: <strong>{usr.username}</strong></span>
                    <span>•</span>
                    <span className="font-mono">PIN: {usr.pin}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteKasir(usr.id)}
                  className="p-1.5 rounded-lg text-stone-400 hover:text-red-700 hover:bg-red-50 transition cursor-pointer"
                  title="Hapus Petugas"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          {/* Add Cashier Mini Form */}
          <div className="p-3.5 rounded-xl bg-emerald-50/50 border border-emerald-200 grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <input
              type="text"
              placeholder="Nama Petugas (misal: Ustadzah Aisyah)"
              value={newKasirNama}
              onChange={(e) => setNewKasirNama(e.target.value)}
              className="px-3 py-2 text-xs border border-stone-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
            <input
              type="text"
              placeholder="Username (misal: aisyah)"
              value={newKasirUsername}
              onChange={(e) => setNewKasirUsername(e.target.value)}
              className="px-3 py-2 text-xs border border-stone-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
            <input
              type="password"
              maxLength={6}
              placeholder="PIN Kasir (misal: 1234)"
              value={newKasirPin}
              onChange={(e) => setNewKasirPin(e.target.value)}
              className="px-3 py-2 text-xs font-mono border border-stone-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
            <button
              type="button"
              onClick={handleAddKasir}
              className="px-3 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1 cursor-pointer transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Petugas</span>
            </button>
          </div>
        </div>

        {/* Section 4: Kebijakan Peminjaman & Ta'zir */}
        <div className="glass-card p-4 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-stone-100">
            <Shield className="w-5 h-5 text-emerald-800" />
            <h3 className="text-sm font-bold text-stone-900">
              4. Kebijakan Sirkulasi & Sanksi Ta'zir Salaf
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Maksimal Lama Pinjam (Hari)
              </label>
              <input
                type="number"
                min="1"
                required
                value={formData.lamaPinjamHari}
                onChange={(e) => handleChange('lamaPinjamHari', Number(e.target.value))}
                className="w-full px-3.5 py-2 text-xs border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 bg-stone-50"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Maksimal Kitab per Santri
              </label>
              <input
                type="number"
                min="1"
                max="10"
                required
                value={formData.maxPinjamBuku}
                onChange={(e) => handleChange('maxPinjamBuku', Number(e.target.value))}
                className="w-full px-3.5 py-2 text-xs border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 bg-stone-50"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Denda Ta'zir Uang per Hari (Rp)
              </label>
              <input
                type="number"
                min="0"
                step="500"
                required
                value={formData.dendaPerHari}
                onChange={(e) => handleChange('dendaPerHari', Number(e.target.value))}
                className="w-full px-3.5 py-2 text-xs border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 bg-stone-50"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              Bunyi Ketentuan Ta'zir / Sanksi Pesantren
            </label>
            <input
              type="text"
              value={formData.sanksiTazir}
              onChange={(e) => handleChange('sanksiTazir', e.target.value)}
              placeholder="Contoh: Membaca Surat Yasin 3x di Makam Masyayikh / Denda Rp 1.000 per hari"
              className="w-full px-3.5 py-2 text-xs border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 bg-stone-50"
            />
          </div>
        </div>

        {/* Section 5: Pengaturan Kertas Cetak Struk Nota & Label QR Kitab (Standar Indonesia) */}
        <div className="glass-card p-4 sm:p-6 space-y-6">
          <div className="flex items-start sm:items-center gap-2.5 pb-3 border-b border-stone-100">
            <Printer className="w-5 h-5 text-emerald-800 shrink-0 mt-0.5 sm:mt-0" />
            <div>
              <h3 className="text-sm font-bold text-stone-900">
                5. Pengaturan Kertas Cetak Struk Nota &amp; Label QR Kitab (Standar Indonesia)
              </h3>
              <p className="text-[11px] text-stone-500 mt-0.5">
                Pilih ukuran kertas dan stiker label umum di Indonesia agar hasil cetakan pas, tajam, dan tidak terpotong.
              </p>
            </div>
          </div>

          {/* 5A. Kertas Struk Nota Kasir */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
                <Printer className="w-4 h-4 text-emerald-700" />
                <span>A. Ukuran Kertas Struk Nota Kasir</span>
              </label>
              <span className="text-[11px] font-mono text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-lg border border-emerald-200">
                Aktif: {STRUK_PAPER_PRESETS.find((p) => p.id === normalizeFormatStruk(formData.formatStruk))?.shortLabel}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {STRUK_PAPER_PRESETS.map((preset) => {
                const selected = normalizeFormatStruk(formData.formatStruk) === preset.id;
                return (
                  <label
                    key={preset.id}
                    className={`p-3.5 rounded-xl border-2 cursor-pointer transition flex flex-col justify-between gap-2 ${
                      selected
                        ? 'border-emerald-700 bg-emerald-50/70 shadow-xs'
                        : 'border-stone-200 bg-stone-50/60 hover:border-stone-300'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <input
                        type="radio"
                        name="formatStruk"
                        value={preset.id}
                        checked={selected}
                        onChange={() => handleChange('formatStruk', preset.id)}
                        className="mt-0.5 accent-emerald-800 cursor-pointer shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-stone-900 leading-snug">
                          {preset.label}
                        </div>
                        <div className="text-[10px] font-mono font-semibold text-emerald-800 mt-0.5">
                          Kertas: {preset.paperSizeLabel} · Area cetak {preset.printableWidthMm} mm
                        </div>
                        <p className="text-[10.5px] text-stone-600 mt-1 leading-snug">
                          {preset.printerTypes}
                        </p>
                      </div>
                    </div>
                    <p className="text-[10px] text-stone-500 border-t border-stone-200/80 pt-1.5 leading-snug">
                      {preset.description}
                    </p>
                  </label>
                );
              })}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
              <div className="flex items-center gap-2.5 p-3 rounded-xl bg-stone-50 border border-stone-200">
                <input
                  type="checkbox"
                  id="autoPrintReceipt"
                  checked={formData.autoPrintReceipt}
                  onChange={(e) => handleChange('autoPrintReceipt', e.target.checked)}
                  className="w-4 h-4 rounded text-emerald-800 focus:ring-emerald-600 cursor-pointer shrink-0"
                />
                <label htmlFor="autoPrintReceipt" className="text-xs font-bold text-stone-700 cursor-pointer leading-snug">
                  Tampilkan Dialog Cetak Struk Otomatis Saat Selesai Transaksi
                </label>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Pesan Do'a / Catatan Kaki di Struk Nota
                </label>
                <input
                  type="text"
                  value={formData.pesanKakiStruk || ''}
                  onChange={(e) => handleChange('pesanKakiStruk', e.target.value)}
                  placeholder="Contoh: Semoga Berkah Ilmu & Manfaat. Harap menjaga kitab dengan adab santriwati."
                  className="w-full px-3.5 py-2 text-xs border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 bg-stone-50"
                />
              </div>
            </div>
          </div>

          {/* 5B. Kertas & Stiker Label QR Code Kitab */}
          <div className="space-y-3 pt-4 border-t border-stone-100">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
                <QrCode className="w-4 h-4 text-emerald-700" />
                <span>B. Ukuran Kertas &amp; Stiker Label QR Code Kitab</span>
              </label>
              <span className="text-[11px] font-mono text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-lg border border-emerald-200">
                Aktif: {LABEL_KITAB_PRESETS.find((p) => p.id === normalizeFormatLabelKitab(formData.formatLabelKitab))?.shortLabel}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {LABEL_KITAB_PRESETS.map((preset) => {
                const selected = normalizeFormatLabelKitab(formData.formatLabelKitab) === preset.id;
                return (
                  <label
                    key={preset.id}
                    className={`p-3.5 rounded-xl border-2 cursor-pointer transition flex flex-col justify-between gap-2 ${
                      selected
                        ? 'border-emerald-700 bg-emerald-50/70 shadow-xs'
                        : 'border-stone-200 bg-stone-50/60 hover:border-stone-300'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <input
                        type="radio"
                        name="formatLabelKitab"
                        value={preset.id}
                        checked={selected}
                        onChange={() => handleChange('formatLabelKitab', preset.id)}
                        className="mt-0.5 accent-emerald-800 cursor-pointer shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-stone-900 leading-snug">
                          {preset.label}
                        </div>
                        <div className="text-[10px] font-mono font-semibold text-emerald-800 mt-0.5">
                          {preset.dimensionsLabel} · QR {preset.qrSizeMm} mm
                        </div>
                        <p className="text-[10.5px] text-stone-600 mt-1 leading-snug">
                          {preset.printerTypes}
                        </p>
                      </div>
                    </div>
                    <p className="text-[10px] text-stone-500 border-t border-stone-200/80 pt-1.5 leading-snug">
                      {preset.description}
                    </p>
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        {/* Section 6: Urutan Default Data & Tampilan Foto Santriwati */}
        <div className="glass-card p-4 sm:p-6 space-y-5">
          <div className="flex items-start sm:items-center gap-2.5 pb-3 border-b border-stone-100">
            <ArrowUpDown className="w-5 h-5 text-emerald-800 shrink-0 mt-0.5 sm:mt-0" />
            <div>
              <h3 className="text-sm font-bold text-stone-900">
                6. Urutan Default Data &amp; Tampilan Foto Santriwati (Pengaturan Admin)
              </h3>
              <p className="text-[11px] text-stone-500 mt-0.5">
                Tentukan urutan awal Database Kitab &amp; Santriwati serta pengaturan tampil atau tidaknya foto santriwati di Kartu Anggota dan di dalam Aplikasi.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Urutan Default Kitab */}
            <div className="rounded-xl border border-emerald-900/15 bg-emerald-50/40 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-stone-900">Urutan Default Database Kitab</span>
                <span className="text-[10px] font-mono font-bold text-emerald-800 bg-white px-2 py-0.5 rounded border border-emerald-200">
                  {KITAB_SORT_OPTIONS.find((o) => o.value === normalizeKitabSortField(formData.sortKitabField))?.label}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                    Urutkan Berdasarkan
                  </label>
                  <select
                    value={normalizeKitabSortField(formData.sortKitabField)}
                    onChange={(e) => handleChange('sortKitabField', e.target.value)}
                    className="w-full px-3 py-2 text-xs font-semibold border border-stone-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    {KITAB_SORT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                    Arah Urutan
                  </label>
                  <select
                    value={normalizeSortOrder(formData.sortKitabOrder)}
                    onChange={(e) => handleChange('sortKitabOrder', e.target.value)}
                    className="w-full px-3 py-2 text-xs font-semibold border border-stone-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    <option value="asc">Naik (A → Z / Kecil → Besar)</option>
                    <option value="desc">Turun (Z → A / Besar → Kecil)</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Urutan Default Santriwati */}
            <div className="rounded-xl border border-emerald-900/15 bg-emerald-50/40 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-stone-900">Urutan Default Database Santriwati</span>
                <span className="text-[10px] font-mono font-bold text-emerald-800 bg-white px-2 py-0.5 rounded border border-emerald-200">
                  {SANTRI_SORT_OPTIONS.find((o) => o.value === normalizeSantriSortField(formData.sortSantriField))?.label}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                    Urutkan Berdasarkan
                  </label>
                  <select
                    value={normalizeSantriSortField(formData.sortSantriField)}
                    onChange={(e) => handleChange('sortSantriField', e.target.value)}
                    className="w-full px-3 py-2 text-xs font-semibold border border-stone-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    {SANTRI_SORT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                    Arah Urutan
                  </label>
                  <select
                    value={normalizeSortOrder(formData.sortSantriOrder)}
                    onChange={(e) => handleChange('sortSantriOrder', e.target.value)}
                    className="w-full px-3 py-2 text-xs font-semibold border border-stone-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    <option value="asc">Naik (A → Z / Kecil → Besar)</option>
                    <option value="desc">Turun (Z → A / Besar → Kecil)</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Tampilan Foto Santriwati (Kartu & Aplikasi) */}
          <div className="pt-4 border-t border-stone-100 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Camera className="w-4 h-4 text-emerald-800" />
                <span className="text-xs font-bold text-stone-900">
                  Tampilan Foto Santriwati (Otomatis Placeholder Berhijab Jika Foto Kosong)
                </span>
              </div>
              <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-lg border border-emerald-200">
                Pondok Putri
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label
                htmlFor="toggle-foto-kartu"
                className={`p-3.5 rounded-xl border-2 cursor-pointer transition flex items-start gap-3 ${
                  formData.tampilkanFotoKartu !== false
                    ? 'border-emerald-700 bg-emerald-50/70'
                    : 'border-stone-200 bg-stone-50/70 hover:border-stone-300'
                }`}
              >
                <input
                  id="toggle-foto-kartu"
                  type="checkbox"
                  checked={formData.tampilkanFotoKartu !== false}
                  onChange={(e) => handleChange('tampilkanFotoKartu', e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded accent-emerald-800 cursor-pointer shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-stone-900">
                    Tampilkan Foto di Kartu Anggota Santriwati
                  </div>
                  <p className="text-[11px] text-stone-600 mt-0.5 leading-snug">
                    Menampilkan pas foto (atau placeholder santriwati berhijab jika kosong) pada pratinjau dan hasil cetak Kartu QR Anggota.
                  </p>
                </div>
              </label>

              <label
                htmlFor="toggle-foto-aplikasi"
                className={`p-3.5 rounded-xl border-2 cursor-pointer transition flex items-start gap-3 ${
                  formData.tampilkanFotoAplikasi !== false
                    ? 'border-emerald-700 bg-emerald-50/70'
                    : 'border-stone-200 bg-stone-50/70 hover:border-stone-300'
                }`}
              >
                <input
                  id="toggle-foto-aplikasi"
                  type="checkbox"
                  checked={formData.tampilkanFotoAplikasi !== false}
                  onChange={(e) => handleChange('tampilkanFotoAplikasi', e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded accent-emerald-800 cursor-pointer shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-stone-900">
                    Tampilkan Foto di Dalam Aplikasi (Database &amp; Kasir)
                  </div>
                  <p className="text-[11px] text-stone-600 mt-0.5 leading-snug">
                    Menampilkan avatar foto/placeholder santriwati pada daftar Database Santriwati, pencarian Kasir, dan kartu identitas kasir.
                  </p>
                </div>
              </label>
            </div>
          </div>
        </div>

        {/* Section 7: Keamanan PIN Akses */}
        <div className="glass-card p-4 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-stone-100">
            <KeyRound className="w-5 h-5 text-emerald-800" />
            <h3 className="text-sm font-bold text-stone-900">
              7. Keamanan PIN Akses Aplikasi
            </h3>
          </div>

          <p className="text-xs text-stone-600 leading-relaxed">
            PIN disimpan bersama pengaturan madrasah sehingga otomatis berlaku di semua perangkat yang tersinkronisasi. Gunakan 4–12 digit angka dan simpan dengan tombol <strong>Simpan Semua Pengaturan</strong>.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* PIN Admin */}
            <div className="space-y-2 rounded-xl border border-purple-200 bg-purple-50/50 p-4">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="pin-admin-input" className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
                  <Shield className="w-4 h-4 text-purple-700" />
                  <span>PIN Admin (Kepala Maktabah)</span>
                </label>
                <button
                  type="button"
                  onClick={() => setShowAdminPin(!showAdminPin)}
                  className="p-1 rounded-lg text-stone-500 hover:text-stone-800 hover:bg-purple-100 transition cursor-pointer"
                  title={showAdminPin ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
                >
                  {showAdminPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <input
                id="pin-admin-input"
                type={showAdminPin ? 'text' : 'password'}
                value={formData.pinAdmin || ''}
                onChange={(e) => handleChange('pinAdmin', e.target.value.replace(/\D/g, '').slice(0, 12))}
                inputMode="numeric"
                autoComplete="off"
                placeholder="Contoh: 123456"
                className="w-full px-3.5 py-2 text-sm font-mono font-bold tracking-widest border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-600 bg-white text-stone-900"
              />
              <p className="text-[10px] text-stone-500 leading-snug">
                Dipakai untuk login Admin dan beralih dari mode pantau ke Admin. Ganti PIN secara berkala agar tidak diketahui santri.
              </p>
            </div>

            {/* PIN Pengurus */}
            <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/50 p-4">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="pin-pengurus-input" className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-amber-700" />
                  <span>PIN Pengurus (Mode Pantau)</span>
                </label>
                <button
                  type="button"
                  onClick={() => setShowPengurusPin(!showPengurusPin)}
                  className="p-1 rounded-lg text-stone-500 hover:text-stone-800 hover:bg-amber-100 transition cursor-pointer"
                  title={showPengurusPin ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
                >
                  {showPengurusPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <input
                id="pin-pengurus-input"
                type={showPengurusPin ? 'text' : 'password'}
                value={formData.pinPengurus || ''}
                onChange={(e) => handleChange('pinPengurus', e.target.value.replace(/\D/g, '').slice(0, 12))}
                inputMode="numeric"
                autoComplete="off"
                placeholder={`Bawaan: ${DEFAULT_PENGURUS_PIN}`}
                className="w-full px-3.5 py-2 text-sm font-mono font-bold tracking-widest border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white text-stone-900"
              />
              <p className="text-[10px] text-stone-500 leading-snug">
                Wajib diisi saat Pengurus / Asatidzah masuk ke Mode Pantau di halaman login. Bagikan hanya kepada pengurus asrama yang berwenang.
              </p>
            </div>
          </div>
        </div>

        {/* Save Button Bar */}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={userRole !== 'admin'}
            className="w-full sm:w-auto px-8 py-3 bg-emerald-800 hover:bg-emerald-900 disabled:opacity-50 text-white font-extrabold text-sm rounded-xl shadow-lg transition active:scale-98 flex items-center justify-center gap-2 cursor-pointer"
            title={userRole !== 'admin' ? 'Hanya Admin yang dapat menyimpan pengaturan' : 'Simpan semua perubahan'}
          >
            <Save className="w-4 h-4" />
            <span>
              {userRole !== 'admin' ? 'Hanya Admin yang Dapat Menyimpan' : 'Simpan Semua Pengaturan'}
            </span>
          </button>
        </div>
      </form>

      {/* Section 8: Cadangan & Pemulihan Database */}
      <div className="glass-card p-4 sm:p-6 space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-stone-100">
          <Database className="w-5 h-5 text-emerald-800" />
          <h3 className="text-sm font-bold text-stone-900">
            8. Cadangan & Pemulihan Database Offline-First
          </h3>
        </div>

        <p className="text-xs text-stone-600 leading-relaxed">
          Semua data tersimpan aman secara <strong>offline-first</strong> di browser dan tersinkronisasi realtime antar tab/jendela. Anda dapat mengunduh salinan cadangan berkala agar data tidak hilang.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          {/* Backup */}
          <button
            onClick={backupFullDataAsJSON}
            className="p-3.5 rounded-xl border border-blue-200 bg-blue-50/60 hover:bg-blue-100 text-blue-900 text-xs font-bold flex flex-col items-center justify-center gap-2 transition cursor-pointer text-center"
          >
            <Download className="w-5 h-5 text-blue-700" />
            <span>Unduh Cadangan Database (.json)</span>
          </button>

          {/* Restore */}
          <div
            onClick={() => {
              if (userRole !== 'admin') {
                showAlert('Hanya Admin yang dapat memulihkan database dari file.', {
                  title: 'Akses Ditolak',
                  variant: 'warning',
                });
                return;
              }
              document.getElementById('restore-file-input')?.click();
            }}
            className={`p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/60 hover:bg-emerald-100 text-emerald-900 text-xs font-bold flex flex-col items-center justify-center gap-2 transition cursor-pointer text-center ${
              userRole !== 'admin' ? 'opacity-50 cursor-not-allowed' : ''
            }`}
          >
            <input
              id="restore-file-input"
              type="file"
              accept=".json"
              onChange={handleRestoreFile}
              className="hidden"
              disabled={userRole !== 'admin'}
            />
            <Upload className="w-5 h-5 text-emerald-700" />
            <span>Pulihkan Data dari File (.json)</span>
          </div>

          {/* Reset */}
          <button
            onClick={() => {
              if (userRole !== 'admin') {
                showAlert('Hanya Admin yang dapat mereset database.', {
                  title: 'Akses Ditolak',
                  variant: 'warning',
                });
                return;
              }
              handleResetData();
            }}
            disabled={userRole !== 'admin'}
            className="p-3.5 rounded-xl border border-red-200 bg-red-50/60 hover:bg-red-100 disabled:opacity-50 text-red-900 text-xs font-bold flex flex-col items-center justify-center gap-2 transition cursor-pointer text-center"
          >
            <RotateCcw className="w-5 h-5 text-red-700" />
            <span>Reset ke Data Contoh Default</span>
          </button>
        </div>

        <div className="pt-2">
          <button
            type="button"
            onClick={() => {
              if (userRole !== 'admin') {
                showAlert('Hanya Admin yang dapat mengosongkan database.', {
                  title: 'Akses Ditolak',
                  variant: 'warning',
                });
                return;
              }
              void handleResetEmptyDatabase();
            }}
            disabled={userRole !== 'admin'}
            className="w-full p-3 rounded-xl border border-amber-300 bg-amber-50/70 hover:bg-amber-100 disabled:opacity-50 text-amber-950 text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Trash2 className="w-4 h-4 text-amber-700" />
            <span>Mulai Database Bersih (Kosongkan Data Contoh Menjadi 0)</span>
          </button>
        </div>
      </div>

      {/* Section 9: Aplikasi Baru dengan Database Baru & Auto-Sync */}
      <div className="glass-card p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-emerald-900/10 gap-2">
          <div className="flex items-center gap-2">
            <Cloud className="w-5 h-5 text-emerald-800" />
            <div>
              <h3 className="text-sm font-bold text-stone-900">
                9. Aplikasi Baru, Database Baru & Sinkronisasi Otomatis
              </h3>
              <p className="text-[11px] text-stone-500">
                Aplikasi berjalan penuh secara lokal tanpa internet, lalu otomatis memperbarui database cloud saat internet tersambung.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleSyncNow()}
            disabled={isSyncingNow}
            className="px-3.5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 self-start sm:self-auto"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncingNow ? 'animate-spin' : ''}`} />
            <span>
              {isSyncingNow
                ? 'Menyinkronkan...'
                : pendingSyncCount > 0
                ? `Sinkronkan (${pendingSyncCount} Antrean)`
                : 'Sinkronkan Database Sekarang'}
            </span>
          </button>
        </div>

        {/* Active Workspace Banner */}
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div>
            <span className="text-emerald-800 font-bold">Aplikasi / Database Aktif:</span>{' '}
            <strong className="text-emerald-950">{activeWs.name}</strong>{' '}
            <code className="bg-emerald-100 px-1.5 py-0.5 rounded font-mono text-[10px] text-emerald-900">
              {activeWs.id}
            </code>
          </div>
          <div className="text-[11px] text-emerald-800">
            {workspaces.length} database tersimpan di perangkat ini
          </div>
        </div>

        {/* Workspace Switcher */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {workspaces.map((ws) => (
            <button
              type="button"
              key={ws.id}
              onClick={() => handleSwitchWorkspace(ws.id)}
              className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                ws.id === activeWs.id
                  ? 'bg-emerald-900 text-white border-emerald-950 shadow-sm'
                  : 'bg-stone-50 hover:bg-stone-100 text-stone-800 border-stone-200'
              }`}
            >
              <div className="text-xs font-extrabold truncate">{ws.name}</div>
              <div
                className={`text-[10px] font-mono mt-0.5 truncate ${
                  ws.id === activeWs.id ? 'text-emerald-200' : 'text-stone-500'
                }`}
              >
                ID: {ws.id}
              </div>
            </button>
          ))}
        </div>

        {/* Create New App & Database Form */}
        <div className="glass-subtle p-4 space-y-3">
          <div className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
            <Plus className="w-4 h-4 text-emerald-700" />
            <span>Buat Aplikasi Baru dengan Database Baru</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              value={newAppName}
              onChange={(e) => setNewAppName(e.target.value)}
              disabled={userRole !== 'admin'}
              placeholder="Nama Aplikasi / Madrasah Baru (misal: Maktabah Putri)"
              className="px-3.5 py-2 text-xs glass-input"
            />
            <input
              type="text"
              value={newAppDesc}
              onChange={(e) => setNewAppDesc(e.target.value)}
              disabled={userRole !== 'admin'}
              placeholder="Keterangan / Tahun Ajaran (opsional)"
              className="px-3.5 py-2 text-xs glass-input"
            />
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-xs text-stone-700 cursor-pointer">
              <input
                type="checkbox"
                checked={newAppSeedSample}
                onChange={(e) => setNewAppSeedSample(e.target.checked)}
                disabled={userRole !== 'admin'}
                className="w-4 h-4 rounded text-emerald-700"
              />
              <span>Sertakan data contoh awal (jika tidak dicentang, mulai dengan database 0 / kosong)</span>
            </label>
            <button
              type="button"
              onClick={handleCreateNewWorkspace}
              disabled={userRole !== 'admin'}
              className="px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer self-start sm:self-auto whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Buat Aplikasi & Database Baru</span>
            </button>
          </div>
        </div>
      </div>

      {/* Section 9: Cloud Firebase Configuration */}
      <FirebaseConfigSection userRole={userRole} />
    </div>
  );
};
