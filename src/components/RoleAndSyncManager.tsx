import React, { useState, useEffect } from 'react';
import { UserRole, AuthUser } from '../types';
import {
  getActiveUserRole,
  setActiveUserRole,
} from '../lib/storage';
import {
  subscribeSyncStatus,
  SyncStatus,
} from '../lib/syncStatus';
import { resolveAdminPin } from '../lib/adminPin';
import {
  Shield,
  Monitor,
  Smartphone,
  Cloud,
  CloudOff,
  RefreshCw,
  ChevronDown,
  X,
  Check,
  Wifi,
  WifiOff,
  Key,
  Share2,
} from 'lucide-react';
import { sound } from '../lib/audio';
import { ShareRoleLinkModal } from './ShareRoleLinkModal';

interface RoleAndSyncManagerProps {
  currentRole: UserRole;
  onRoleChange: (newRole: UserRole) => void;
  adminPin?: string;
}

export const RoleAndSyncManager: React.FC<RoleAndSyncManagerProps> = ({
  currentRole,
  onRoleChange,
  adminPin: settingsAdminPin,
}) => {
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('connected');
  const [lastSync, setLastSync] = useState<Date | undefined>();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);

  // Quick PIN modal or state
  const [inputPin, setInputPin] = useState('');
  const [showPinInput, setShowPinInput] = useState(false);
  const [pinError, setPinError] = useState(false);

  useEffect(() => {
    const unsubSync = subscribeSyncStatus((status, time) => {
      setSyncStatus(status);
      if (time) setLastSync(time);
    });

    return () => {
      unsubSync();
    };
  }, []);

  const handleSelectRole = (role: UserRole) => {
    sound.playBeep();
    if (role === currentRole) {
      setIsModalOpen(false);
      return;
    }
    // Escalating to admin requires the admin PIN (use the PIN field in this modal)
    if (role === 'admin') {
      setShowPinInput(true);
      return;
    }
    setActiveUserRole(role);
    onRoleChange(role);
    setIsModalOpen(false);
  };

  const handleQuickPinLogin = () => {
    sound.playBeep();
    const correctPin = resolveAdminPin(settingsAdminPin);
    if (inputPin.trim() === correctPin) {
      sound.playSuccess();
      setActiveUserRole('admin');
      onRoleChange('admin');
      setInputPin('');
      setShowPinInput(false);
      setIsModalOpen(false);
    } else {
      setPinError(true);
      setTimeout(() => setPinError(false), 2500);
    }
  };

  const getRoleBadge = (role: UserRole) => {
    switch (role) {
      case 'admin':
        return {
          label: 'Admin Inti',
          subLabel: 'Kepala Maktabah',
          icon: Shield,
          color: 'bg-purple-900/90 text-purple-200 border-purple-700',
        };
      case 'kasir':
        return {
          label: 'Kasir',
          subLabel: 'PC Madrasah',
          icon: Monitor,
          color: 'bg-emerald-900/90 text-emerald-200 border-emerald-700',
        };
      case 'pemantau':
        return {
          label: 'User Pantau',
          subLabel: 'HP Pengurus',
          icon: Smartphone,
          color: 'bg-amber-900/90 text-amber-200 border-amber-700',
        };
    }
  };

  const activeBadge = getRoleBadge(currentRole);
  const IconComponent = activeBadge.icon;

  return (
    <>
      {/* Header Button Trigger */}
      <div className="flex items-center gap-2">
        {/* Sync Status Pill */}
        <div
          onClick={() => setIsModalOpen(true)}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-semibold border cursor-pointer transition select-none ${
            syncStatus === 'connected'
              ? 'bg-emerald-950/80 text-emerald-300 border-emerald-800 hover:bg-emerald-900/80'
              : syncStatus === 'syncing'
              ? 'bg-blue-950/80 text-blue-300 border-blue-800 animate-pulse'
              : 'bg-amber-950/80 text-amber-300 border-amber-800'
          }`}
          title="Klik untuk membuka status sinkronisasi & pergantian role"
        >
          {syncStatus === 'connected' && <Cloud className="w-3.5 h-3.5 text-emerald-400" />}
          {syncStatus === 'syncing' && <RefreshCw className="w-3.5 h-3.5 text-blue-400 animate-spin" />}
          {syncStatus === 'offline' && <CloudOff className="w-3.5 h-3.5 text-amber-400" />}
          <span className="hidden sm:inline text-[11px]">
            {syncStatus === 'connected'
              ? 'Sync Server'
              : syncStatus === 'syncing'
              ? 'Sinkron...'
              : 'Offline Buffer'}
          </span>
        </div>

        {/* Role Selector Trigger */}
        <button
          onClick={() => {
            sound.playBeep();
            setIsModalOpen(true);
          }}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold transition shadow-xs cursor-pointer active:scale-95 ${activeBadge.color}`}
          title="Klik untuk ganti hak akses / role (Admin, Kasir, Pemantau HP)"
        >
          <IconComponent className="w-3.5 h-3.5" />
          <div className="text-left leading-tight hidden xs:block">
            <span>{activeBadge.label}</span>
          </div>
          <ChevronDown className="w-3 h-3 opacity-70" />
        </button>

        {/* Share Link Button for Admin */}
        {currentRole === 'admin' && (
          <button
            onClick={() => {
              sound.playBeep();
              setIsShareModalOpen(true);
            }}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-purple-100 hover:bg-purple-200 text-purple-900 border border-purple-300 text-xs font-bold transition shadow-xs cursor-pointer"
            title="Bagikan link langsung untuk Kasir atau Pemantau HP"
          >
            <Share2 className="w-3.5 h-3.5 text-purple-700" />
            <span className="hidden md:inline">Bagi Link Role</span>
          </button>
        )}
      </div>

      {/* Share Links Modal */}
      <ShareRoleLinkModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
      />

      {/* Modal Dialog for Role Selection and Cloud Sync Details */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 no-print animate-fade-in">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-stone-200 overflow-hidden flex flex-col">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 bg-emerald-950 text-white">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-900 text-emerald-300">
                  <Cloud className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-white">
                    Sinkronisasi Server & 3 Role Pengguna
                  </h3>
                  <p className="text-[11px] text-emerald-300">
                    PC Madrasah & HP Pengurus Tersinkron Otomatis (Server Lokal)
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-emerald-400 hover:text-white hover:bg-emerald-900 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-5 bg-stone-50/50 text-stone-800">
              {/* Cloud Sync Status Card */}
              <div className="p-4 rounded-xl border bg-white shadow-xs space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-stone-500 uppercase tracking-wider">
                    Status Sinkronisasi Data
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${
                      syncStatus === 'connected'
                        ? 'bg-emerald-100 text-emerald-900'
                        : syncStatus === 'syncing'
                        ? 'bg-blue-100 text-blue-900 animate-pulse'
                        : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {syncStatus === 'connected' && <Wifi className="w-3.5 h-3.5 text-emerald-700" />}
                    {syncStatus === 'offline' && <WifiOff className="w-3.5 h-3.5 text-amber-700" />}
                    {syncStatus === 'connected' ? 'Aktif & Tersinkron' : 'Mode Offline (Buffer Lokal)'}
                  </span>
                </div>

                <p className="text-xs text-stone-600 leading-relaxed">
                  {syncStatus === 'connected' ? (
                    <>
                      Data di <strong>Komputer Madrasah</strong> dan <strong>HP Pengurus</strong> terhubung ke server lokal madrasah. Setiap transaksi peminjaman langsung terupdate secara *real-time*.
                    </>
                  ) : (
                    <>
                      Internet sedang tidak aktif. Anda tetap bisa bertransaksi di PC kasir; data tersimpan di memori aman komputer dan akan <strong>otomatis tersinkron ke server lokal madrasah</strong> begitu tersambung hotspot/wifi.
                    </>
                  )}
                </p>

                {lastSync && (
                  <div className="text-[11px] text-stone-400 font-mono">
                    Sinkronisasi terakhir: {lastSync.toLocaleTimeString('id-ID')}
                  </div>
                )}
              </div>

              {/* 3 Role Options */}
              <div className="space-y-2">
                <label className="block text-xs font-extrabold text-stone-700 uppercase tracking-wider">
                  Pilih Peran Pengguna pada Perangkat Ini:
                </label>

                <div className="grid grid-cols-1 gap-2.5">
                  {/* 1. Admin */}
                  <div
                    onClick={() => handleSelectRole('admin')}
                    className={`p-3.5 rounded-xl border-2 cursor-pointer transition flex items-start gap-3.5 ${
                      currentRole === 'admin'
                        ? 'bg-purple-50/80 border-purple-600 shadow-sm'
                        : 'bg-white border-stone-200 hover:border-purple-300'
                    }`}
                  >
                    <div
                      className={`p-2.5 rounded-xl ${
                        currentRole === 'admin'
                          ? 'bg-purple-600 text-white'
                          : 'bg-purple-100 text-purple-800'
                      }`}
                    >
                      <Shield className="w-5 h-5" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-black text-stone-900">
                          1. Admin (Kepala Maktabah / Pengurus Inti)
                        </h4>
                        {currentRole === 'admin' && (
                          <span className="p-0.5 rounded-full bg-purple-600 text-white">
                            <Check className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-stone-600 mt-0.5 leading-snug">
                        Akses penuh: Kasir sirkulasi, kelola santri, kelola katalog kitab, pengaturan madrasah, tarif denda, dan laporan lengkap.
                      </p>
                    </div>
                  </div>

                  {/* 2. Kasir */}
                  <div
                    onClick={() => handleSelectRole('kasir')}
                    className={`p-3.5 rounded-xl border-2 cursor-pointer transition flex items-start gap-3.5 ${
                      currentRole === 'kasir'
                        ? 'bg-emerald-50/80 border-emerald-600 shadow-sm'
                        : 'bg-white border-stone-200 hover:border-emerald-300'
                    }`}
                  >
                    <div
                      className={`p-2.5 rounded-xl ${
                        currentRole === 'kasir'
                          ? 'bg-emerald-700 text-white'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      <Monitor className="w-5 h-5" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-black text-stone-900">
                          2. Kasir (Komputer Meja Sirkulasi Madrasah)
                        </h4>
                        {currentRole === 'kasir' && (
                          <span className="p-0.5 rounded-full bg-emerald-600 text-white">
                            <Check className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-stone-600 mt-0.5 leading-snug">
                        Didesain untuk operasional meja kasir: Scan barcode KK, proses pinjam & kembali, cetak struk thermal, dan cetak papan pengumuman mading.
                      </p>
                    </div>
                  </div>

                  {/* 3. User Pemantau */}
                  <div
                    onClick={() => handleSelectRole('pemantau')}
                    className={`p-3.5 rounded-xl border-2 cursor-pointer transition flex items-start gap-3.5 ${
                      currentRole === 'pemantau'
                        ? 'bg-amber-50/80 border-amber-600 shadow-sm'
                        : 'bg-white border-stone-200 hover:border-amber-300'
                    }`}
                  >
                    <div
                      className={`p-2.5 rounded-xl ${
                        currentRole === 'pemantau'
                          ? 'bg-amber-600 text-white'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      <Smartphone className="w-5 h-5" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-black text-stone-900">
                          3. User Pemantau (HP Pengurus, Keamanan, Wali Kelas)
                        </h4>
                        {currentRole === 'pemantau' && (
                          <span className="p-0.5 rounded-full bg-amber-600 text-white">
                            <Check className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-stone-600 mt-0.5 leading-snug">
                        <strong>Mode Pantau (Read-Only)</strong>: Khusus dibuka di HP pengurus untuk mengecek laporan, melihat santri yang terlambat, dan stok kitab tanpa khawatir salah pencet transaksi.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Local Admin PIN Section */}
              <div className="pt-3 border-t border-stone-200 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs gap-2">
                  <div>
                    <span className="font-bold text-stone-800 block">Akses Admin Lokal:</span>
                    <span className="text-[11px] text-stone-500">
                      Masukkan PIN untuk membuka akses penuh (tanpa internet)
                    </span>
                  </div>

                  <button
                    onClick={() => setShowPinInput(!showPinInput)}
                    className="px-3 py-1.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer self-start sm:self-auto"
                  >
                    <Key className="w-3.5 h-3.5" />
                    <span>Login PIN Admin</span>
                  </button>
                </div>

                {/* PIN Input Box */}
                {showPinInput && (
                  <div className="p-3.5 rounded-xl bg-purple-50 border border-purple-200 space-y-2 animate-fade-in">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-purple-950">
                        Masukkan PIN Master Admin:
                      </label>
                      <span className="text-[10px] text-purple-700">Default: 123456</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="password"
                        value={inputPin}
                        onChange={(e) => setInputPin(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleQuickPinLogin()}
                        placeholder="Ketik 6 digit PIN admin..."
                        className="flex-1 px-3 py-2 text-xs font-mono font-bold bg-white rounded-lg border border-purple-300 text-purple-900 focus:outline-none focus:ring-2 focus:ring-purple-500"
                        autoFocus
                      />
                      <button
                        onClick={handleQuickPinLogin}
                        className="px-4 py-2 rounded-lg bg-purple-800 hover:bg-purple-900 text-white text-xs font-bold cursor-pointer transition shadow-xs"
                      >
                        Buka Akses Admin
                      </button>
                    </div>
                    {pinError && (
                      <p className="text-[11px] text-red-600 font-semibold animate-pulse">
                        PIN salah! Silakan coba lagi atau cek di menu Pengaturan.
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-stone-100 border-t border-stone-200 flex items-center justify-between">
              <button
                onClick={() => {
                  setIsModalOpen(false);
                  setIsShareModalOpen(true);
                }}
                className="text-xs font-bold text-emerald-800 hover:text-emerald-950 flex items-center gap-1.5 cursor-pointer underline"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Bagikan Link Kasir / HP Pengurus</span>
              </button>

              <button
                onClick={() => setIsModalOpen(false)}
                className="px-5 py-2 rounded-xl bg-emerald-900 hover:bg-emerald-950 text-white text-xs font-bold shadow-md transition cursor-pointer"
              >
                Simpan & Gunakan
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
