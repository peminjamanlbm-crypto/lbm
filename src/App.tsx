import React, { useState, useEffect, useCallback } from 'react';
import {
  ActiveTab,
  Santri,
  Kitab,
  Peminjaman,
  PengaturanMadrasah,
  UserRole,
  ActiveSession,
} from './types';
import {
  loadSantriList,
  loadKitabList,
  loadPeminjamanList,
  loadPengaturan,
  saveSantriList,
  saveKitabList,
  subscribeRealtimeSync,
  getActiveUserRole,
  setActiveUserRole,
  getActiveSession,
  setActiveSession,
  logoutSession,
} from './lib/storage';
import { initializeLocalSync } from './lib/localSync';
import { sound } from './lib/audio';
import { KasirView } from './views/KasirView';
import { SirkulasiView } from './views/SirkulasiView';
import { SantriView } from './views/SantriView';
import { KitabView } from './views/KitabView';
import { LaporanView } from './views/LaporanView';
import { PengaturanView } from './views/PengaturanView';
import { LoginPage } from './views/LoginPage';
import { ScannerModal } from './components/ScannerModal';
import { ThermalReceipt } from './components/ThermalReceipt';
import { SantriCardModal } from './components/SantriCardModal';
import { OverdueNotificationModal } from './components/OverdueNotificationModal';
import { ImportModal } from './components/ImportModal';
import { AdminPinPromptModal } from './components/AdminPinPromptModal';
import { NotificationPermissionButton } from './components/NotificationPermissionButton';
import { LogoutConfirmModal } from './components/LogoutConfirmModal';
import {
  LoanChange,
  getNotificationPermission,
  registerServiceWorker,
  showLoanNotification,
  subscribeToPushNotifications,
} from './lib/notifications';
import { syncPwaIcons } from './lib/pwaIcons';
import {
  BookOpen,
  LayoutDashboard,
  Users,
  Layers,
  BarChart3,
  Settings,
  Bell,
  Printer,
  FileSpreadsheet,
  RotateCcw,
  Sparkles,
  Smartphone,
  ChevronRight,
  Menu,
  X,
  CreditCard,
  Shield,
  Key,
  Monitor,
  LogOut,
  UserCheck,
} from 'lucide-react';

const ROLE_TABS: Record<UserRole, ActiveTab[]> = {
  admin: ['kasir', 'sirkulasi', 'santri', 'kitab', 'laporan', 'pengaturan'],
  kasir: ['kasir', 'laporan'],
  pemantau: ['laporan'],
};

const canAccessTab = (role: UserRole, tab: ActiveTab) => ROLE_TABS[role].includes(tab);

export default function App() {
  const [currentSession, setCurrentSession] = useState<ActiveSession | null>(() => getActiveSession());
  const [currentRole, setCurrentRole] = useState<UserRole>(() => currentSession?.role || getActiveUserRole());
  const [activeTab, setActiveTab] = useState<ActiveTab>('kasir');
  const [santriList, setSantriList] = useState<Santri[]>([]);
  const [kitabList, setKitabList] = useState<Kitab[]>([]);
  const [peminjamanList, setPeminjamanList] = useState<Peminjaman[]>([]);
  const [pengaturan, setPengaturan] = useState<PengaturanMadrasah>(loadPengaturan());

  // Mobile navigation drawer toggle
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Modals state
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [scannerMode, setScannerMode] = useState<'santri' | 'kitab'>('santri');
  const [scannedResult, setScannedResult] = useState<{ text: string; mode: 'santri' | 'kitab' } | null>(null);

  // Admin PIN Modal
  const [isAdminPinModalOpen, setIsAdminPinModalOpen] = useState(false);

  // Receipt Modal State
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);
  const [receiptData, setReceiptData] = useState<{ loan: Peminjaman; type: 'pinjam' | 'kembali' } | null>(null);

  // Santri Card Modal State
  const [selectedCardSantri, setSelectedCardSantri] = useState<Santri | null>(null);

  // Overdue notification modal
  const [isOverdueModalOpen, setIsOverdueModalOpen] = useState(false);

  // Import Modal State
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importDefaultType, setImportDefaultType] = useState<'santri' | 'kitab'>('santri');

  // Professional Logout Modal State
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

  // Load all initial data from local storage
  const refreshAllState = useCallback(() => {
    setSantriList(loadSantriList());
    setKitabList(loadKitabList());
    setPeminjamanList(loadPeminjamanList());
    setPengaturan(loadPengaturan());
  }, []);

  useEffect(() => {
    // Check if URL specifies a role parameter (e.g., ?role=kasir or ?role=pemantau or ?role=admin)
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const paramRole = urlParams.get('role');
      if (paramRole === 'kasir') {
        setCurrentRole('kasir');
        setActiveUserRole('kasir');
        setActiveTab('kasir');
      } else if (paramRole === 'pemantau') {
        setCurrentRole('pemantau');
        setActiveUserRole('pemantau');
        setActiveTab('laporan');
      } else if (paramRole === 'admin') {
        setCurrentRole('admin');
        setActiveUserRole('admin');
      } else {
        // LINK UTAMA TANPA PARAMETER = ADMIN UTAMA (KEPALA MAKTABAH)
        setCurrentRole('admin');
        setActiveUserRole('admin');
      }
    } catch (e) {
      console.warn('URL param parse note:', e);
    }

    refreshAllState();

    // Subscribe to cross-tab / window realtime synchronization
    const unsubscribeLocal = subscribeRealtimeSync(() => {
      refreshAllState();
    });

    // Initialize realtime sync with the local server
    const unsubscribeCloud = initializeLocalSync();

    return () => {
      unsubscribeLocal();
      unsubscribeCloud();
    };
  }, [refreshAllState]);

  // Tab navigation handler with role permission check
  const handleTabClick = (tab: ActiveTab) => {
    sound.playBeep();
    if (!canAccessTab(currentRole, tab)) return;
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  // Register the service worker so notifications can be shown as a PWA
  useEffect(() => {
    registerServiceWorker();
  }, []);

  // Keep the PWA install icon identical to the madrasah logo used in the app
  useEffect(() => {
    void syncPwaIcons(pengaturan.logoUrl);
  }, [pengaturan.logoUrl]);

  // Refresh the Web Push subscription for the pengurus device when permission is already granted
  useEffect(() => {
    if (currentRole !== 'pemantau') return;
    if (getNotificationPermission() === 'granted') {
      void subscribeToPushNotifications();
    }
  }, [currentRole]);

  // Notify the pengurus device when another device records a loan or return
  useEffect(() => {
    if (currentRole !== 'pemantau') return;

    const handleLoanChange = (event: Event) => {
      const changes = (event as CustomEvent<LoanChange[]>).detail;
      if (!Array.isArray(changes) || changes.length === 0) return;

      changes.forEach((change) => {
        void showLoanNotification(change);
      });
      if (changes.some((change) => change.kind === 'pinjam')) {
        sound.playSuccess();
      } else {
        sound.playReturn();
      }
    };

    window.addEventListener('maktabah:loan-change', handleLoanChange);
    return () => window.removeEventListener('maktabah:loan-change', handleLoanChange);
  }, [currentRole]);

  // Keep the active tab within the role's allowed tabs (e.g. after role change)
  useEffect(() => {
    if (!canAccessTab(currentRole, activeTab)) {
      setActiveTab(currentRole === 'pemantau' ? 'laporan' : 'kasir');
      setMobileMenuOpen(false);
    }
  }, [currentRole, activeTab]);

  const handleAdminPinSuccess = () => {
    setCurrentRole('admin');
    setActiveUserRole('admin');
  };

  // Handle scanned QR/Barcode code
  const handleScanSuccess = (decodedText: string) => {
    setIsScannerOpen(false);
    setScannedResult({ text: decodedText.trim(), mode: scannerMode });

    // Switch to Kasir view if not already there
    if (activeTab !== 'kasir') {
      setActiveTab('kasir');
    }
  };

  const handleOpenScanner = (mode: 'santri' | 'kitab') => {
    setScannerMode(mode);
    setIsScannerOpen(true);
  };

  const handleShowReceipt = (peminjaman: Peminjaman, type: 'pinjam' | 'kembali') => {
    setReceiptData({ loan: peminjaman, type });
    setIsReceiptOpen(true);
  };

  const handleShowSantriCard = (santri: Santri) => {
    setSelectedCardSantri(santri);
  };

  const handleImportSantri = (newSantri: Santri[]) => {
    const combined = [...newSantri, ...santriList];
    saveSantriList(combined);
    setSantriList(combined);
  };

  const handleImportKitab = (newKitab: Kitab[]) => {
    const combined = [...newKitab, ...kitabList];
    saveKitabList(combined);
    setKitabList(combined);
  };

  // Overdue count calculation
  const overdueList = peminjamanList.filter((p) => p.status === 'terlambat');

  const handleLogout = () => {
    sound.playBeep();
    setIsLogoutModalOpen(true);
  };

  // If not logged in, render the dedicated LoginPage
  if (!currentSession) {
    return (
      <LoginPage
        pengaturan={pengaturan}
        onLoginSuccess={(session) => {
          setCurrentSession(session);
          setCurrentRole(session.role);
          if (session.role === 'pemantau') {
            setActiveTab('laporan');
          } else if (session.role === 'kasir') {
            setActiveTab('kasir');
          } else {
            setActiveTab('kasir');
          }
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-stone-100/90 text-stone-900 flex flex-col font-sans">
      {/* Top Application Header */}
      <header className="bg-emerald-950 text-white shadow-lg sticky top-0 z-40 border-b border-emerald-900 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 sm:h-20">
            {/* Left: Identity Logo & Madrasah Title */}
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-800 p-0.5 shadow-md flex items-center justify-center flex-shrink-0">
                {pengaturan.logoUrl ? (
                  <div className="w-full h-full rounded-[14px] bg-white p-1 flex items-center justify-center overflow-hidden">
                    <img
                      src={pengaturan.logoUrl}
                      alt="Logo Madrasah"
                      className="max-w-full max-h-full object-contain"
                    />
                  </div>
                ) : (
                  <div className="w-full h-full rounded-[14px] bg-emerald-900 flex flex-col items-center justify-center text-emerald-100">
                    <span className="font-arabic text-[11px] leading-none">مكتبة</span>
                    <BookOpen className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-300 mt-0.5" />
                  </div>
                )}
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-base sm:text-lg font-black tracking-tight text-white leading-tight">
                    {pengaturan.namaMadrasah}
                  </h1>
                </div>
                <div className="flex items-center gap-2 text-xs text-emerald-300/90 font-medium">
                  <span className="truncate max-w-[200px] sm:max-w-none">{pengaturan.pesantren}</span>
                  <span className="text-emerald-600">•</span>
                  <span className="hidden sm:inline font-arabic text-emerald-400">
                    نِظَامُ إِعَارَةِ الكُتُبِ
                  </span>
                </div>
              </div>
            </div>

            {/* Right: Overdue Alarm, User Badge & Logout */}
            <div className="flex items-center gap-2 sm:gap-3">
              {/* Overdue Notification Bell */}
              <button
                onClick={() => setIsOverdueModalOpen(true)}
                className={`relative p-2 rounded-xl transition cursor-pointer ${
                  overdueList.length > 0
                    ? 'bg-red-900/80 text-red-200 hover:bg-red-800 border border-red-700 shadow-sm animate-pulse'
                    : 'bg-emerald-900/60 text-emerald-300 hover:bg-emerald-800/80 border border-emerald-800'
                }`}
                title="Papan Pengumuman Santri Terlambat (Mading Asrama)"
              >
                <Bell className="w-5 h-5" />
                {overdueList.length > 0 && (
                  <span className="absolute -top-1 -right-1 bg-red-600 text-white font-bold text-[10px] w-5 h-5 rounded-full flex items-center justify-center border-2 border-emerald-950">
                    {overdueList.length}
                  </span>
                )}
              </button>

              {/* Active User Badge & Logout Button */}
              {currentSession && (
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <div className="hidden sm:flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl bg-emerald-900/90 border border-emerald-700/80 text-xs shadow-xs">
                    <div
                      className={`w-2 h-2 rounded-full ${
                        currentRole === 'admin'
                          ? 'bg-amber-400'
                          : currentRole === 'kasir'
                          ? 'bg-emerald-400'
                          : 'bg-sky-400'
                      }`}
                    />
                    <div className="leading-tight text-left">
                      <div className="font-bold text-white truncate max-w-[100px] lg:max-w-[150px]">
                        {currentSession.userName}
                      </div>
                      <div className="text-[9px] text-emerald-300 font-medium">
                        {currentRole === 'admin'
                          ? 'Admin'
                          : currentRole === 'kasir'
                          ? `${currentSession.shiftName || 'Kasir'}`
                          : 'Pengurus'}
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={handleLogout}
                    className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 bg-red-950/70 hover:bg-red-900 text-red-200 hover:text-white rounded-xl text-xs font-bold transition border border-red-800/80 cursor-pointer shadow-xs active:scale-95"
                    title={`Keluar / Logout (${currentSession.userName})`}
                  >
                    <LogOut className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-red-400" />
                    <span className="hidden sm:inline">Logout</span>
                  </button>
                </div>
              )}

              {/* Mobile Drawer Menu Button */}
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="lg:hidden p-2 rounded-xl bg-emerald-900 text-emerald-200 hover:bg-emerald-800 cursor-pointer"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {/* Desktop Navigation Tabs */}
          <nav className="hidden lg:flex items-center gap-1 border-t border-emerald-900/80 pt-1 pb-2">
            {canAccessTab(currentRole, 'kasir') && (
              <button
                onClick={() => handleTabClick('kasir')}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
                  activeTab === 'kasir'
                    ? 'bg-white text-emerald-950 shadow-sm'
                    : 'text-emerald-200 hover:text-white hover:bg-emerald-900/70'
                }`}
              >
                <LayoutDashboard className="w-4 h-4" />
                <span>Kasir Peminjaman & Kembali</span>
              </button>
            )}

            {canAccessTab(currentRole, 'sirkulasi') && (
              <button
                onClick={() => handleTabClick('sirkulasi')}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer relative ${
                  activeTab === 'sirkulasi'
                    ? 'bg-white text-emerald-950 shadow-sm'
                    : 'text-emerald-200 hover:text-white hover:bg-emerald-900/70'
                }`}
              >
                <RotateCcw className="w-4 h-4" />
                <span>Riwayat Sirkulasi Realtime</span>
                {overdueList.length > 0 && (
                  <span className="w-2 h-2 rounded-full bg-red-500 animate-ping"></span>
                )}
              </button>
            )}

            {canAccessTab(currentRole, 'santri') && (
              <button
                onClick={() => handleTabClick('santri')}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
                  activeTab === 'santri'
                    ? 'bg-white text-emerald-950 shadow-sm'
                    : 'text-emerald-200 hover:text-white hover:bg-emerald-900/70'
                }`}
              >
                <Users className="w-4 h-4" />
                <span>Database Siswa / Santri ({santriList.length})</span>
              </button>
            )}

            {canAccessTab(currentRole, 'kitab') && (
              <button
                onClick={() => handleTabClick('kitab')}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
                  activeTab === 'kitab'
                    ? 'bg-white text-emerald-950 shadow-sm'
                    : 'text-emerald-200 hover:text-white hover:bg-emerald-900/70'
                }`}
              >
                <Layers className="w-4 h-4" />
                <span>Database Kitab ({kitabList.length})</span>
              </button>
            )}

            {canAccessTab(currentRole, 'laporan') && (
              <button
                onClick={() => handleTabClick('laporan')}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
                  activeTab === 'laporan'
                    ? 'bg-white text-emerald-950 shadow-sm'
                    : 'text-emerald-200 hover:text-white hover:bg-emerald-900/70'
                }`}
              >
                <BarChart3 className="w-4 h-4" />
                <span>Laporan (Excel / PDF)</span>
              </button>
            )}

            {canAccessTab(currentRole, 'pengaturan') && (
              <button
                onClick={() => handleTabClick('pengaturan')}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ml-auto ${
                  activeTab === 'pengaturan'
                    ? 'bg-white text-emerald-950 shadow-sm'
                    : 'text-emerald-200 hover:text-white hover:bg-emerald-900/70'
                }`}
              >
                <Settings className="w-4 h-4" />
                <span>Pengaturan Madrasah</span>
              </button>
            )}
          </nav>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-emerald-900 bg-emerald-950/98 px-4 pt-3 pb-5 space-y-2">
            {canAccessTab(currentRole, 'kasir') && (
              <button
                onClick={() => handleTabClick('kasir')}
                className={`w-full px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2.5 ${
                  activeTab === 'kasir' ? 'bg-white text-emerald-950' : 'text-emerald-100 hover:bg-emerald-900'
                }`}
              >
                <LayoutDashboard className="w-4 h-4" />
                <span>Kasir Peminjaman & Kembali</span>
              </button>
            )}

            {canAccessTab(currentRole, 'sirkulasi') && (
              <button
                onClick={() => handleTabClick('sirkulasi')}
                className={`w-full px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2.5 ${
                  activeTab === 'sirkulasi' ? 'bg-white text-emerald-950' : 'text-emerald-100 hover:bg-emerald-900'
                }`}
              >
                <RotateCcw className="w-4 h-4" />
                <span>Riwayat Sirkulasi Realtime</span>
              </button>
            )}

            {canAccessTab(currentRole, 'santri') && (
              <button
                onClick={() => handleTabClick('santri')}
                className={`w-full px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2.5 ${
                  activeTab === 'santri' ? 'bg-white text-emerald-950' : 'text-emerald-100 hover:bg-emerald-900'
                }`}
              >
                <Users className="w-4 h-4" />
                <span>Database Santri (QR KK)</span>
              </button>
            )}

            {canAccessTab(currentRole, 'kitab') && (
              <button
                onClick={() => handleTabClick('kitab')}
                className={`w-full px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2.5 ${
                  activeTab === 'kitab' ? 'bg-white text-emerald-950' : 'text-emerald-100 hover:bg-emerald-900'
                }`}
              >
                <Layers className="w-4 h-4" />
                <span>Database Kitab Salaf</span>
              </button>
            )}

            {canAccessTab(currentRole, 'laporan') && (
              <button
                onClick={() => handleTabClick('laporan')}
                className={`w-full px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2.5 ${
                  activeTab === 'laporan' ? 'bg-white text-emerald-950' : 'text-emerald-100 hover:bg-emerald-900'
                }`}
              >
                <BarChart3 className="w-4 h-4" />
                <span>Laporan & Ekspor</span>
              </button>
            )}

            {canAccessTab(currentRole, 'pengaturan') && (
              <button
                onClick={() => handleTabClick('pengaturan')}
                className={`w-full px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2.5 ${
                  activeTab === 'pengaturan' ? 'bg-white text-emerald-950' : 'text-emerald-100 hover:bg-emerald-900'
                }`}
              >
                <Settings className="w-4 h-4" />
                <span>Pengaturan Madrasah</span>
              </button>
            )}

            {/* Mobile Drawer Logout Action */}
            {currentSession && (
              <div className="pt-3 mt-2 border-t border-emerald-900/80">
                <div className="px-2 py-1 text-xs text-emerald-300 mb-1.5 flex items-center justify-between">
                  <span>
                    Masuk: <strong>{currentSession.userName}</strong>
                  </span>
                  <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-emerald-900 text-emerald-200">
                    {currentRole === 'admin'
                      ? 'Admin'
                      : currentRole === 'kasir'
                      ? `${currentSession.shiftName || 'Kasir'}`
                      : 'Pengurus'}
                  </span>
                </div>
                <button
                  onClick={handleLogout}
                  className="w-full px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 bg-red-900/80 hover:bg-red-800 text-red-100 border border-red-700 cursor-pointer shadow-xs active:scale-95"
                >
                  <LogOut className="w-4 h-4 text-red-300" />
                  <span>Keluar dari Akun (Logout)</span>
                </button>
              </div>
            )}
          </div>
        )}
      </header>

      {/* Role Indicator Banner */}
      <div className="no-print border-b shadow-2xs">
        {currentRole === 'admin' && (
          <div className="bg-purple-950 text-purple-100 text-xs px-4 py-2.5 border-b border-purple-900">
            <div className="max-w-7xl mx-auto w-full flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5">
                <span className="p-1 rounded-md bg-purple-900 text-purple-200 flex-shrink-0">
                  <Shield className="w-4 h-4" />
                </span>
                <span className="leading-snug">
                  <strong>Admin Aktif: {currentSession?.userName || 'Kepala Maktabah'}</strong> — Anda memiliki kendali penuh atas transaksi sirkulasi, database santri/kitab, dan pengaturan.
                </span>
              </div>
            </div>
          </div>
        )}

        {currentRole === 'kasir' && (
          <div className="bg-emerald-950 text-emerald-100 text-xs px-4 py-2.5 border-b border-emerald-900">
            <div className="max-w-7xl mx-auto w-full flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5">
                <span className="p-1 rounded-md bg-emerald-900 text-emerald-200 flex-shrink-0">
                  <Monitor className="w-4 h-4" />
                </span>
                <span className="leading-snug">
                  <strong>Petugas Kasir Aktif: {currentSession?.userName || 'Kasir'} ({currentSession?.shiftName || 'Shift'})</strong> — Siap melayani peminjaman, pengembalian, & cetak struk.
                </span>
              </div>
            </div>
          </div>
        )}

        {currentRole === 'pemantau' && (
          <div className="bg-amber-950 text-amber-100 text-xs px-4 py-2.5 border-b border-amber-900">
            <div className="max-w-7xl mx-auto w-full flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5">
                <span className="p-1 rounded-md bg-amber-900 text-amber-200 flex-shrink-0">
                  <Smartphone className="w-4 h-4" />
                </span>
                <span className="leading-snug">
                  <strong>Pengurus Aktif: {currentSession?.userName || 'Pengurus & Asatidz'}</strong> — Mode pantau laporan, statistik & santri terlambat (Hanya-Baca, aman dari salah transaksi).
                </span>
              </div>
              <div className="flex items-center gap-2 flex-wrap self-start sm:self-auto">
                <NotificationPermissionButton role={currentRole} />
                <button
                  onClick={() => {
                    setIsAdminPinModalOpen(true);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-amber-900 hover:bg-amber-800 text-amber-100 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer border border-amber-700"
                >
                  <Key className="w-3.5 h-3.5 text-amber-300" />
                  <span>Beralih ke Admin (PIN)</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Main Container Content */}
      <main className={`flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 ${isOverdueModalOpen || isReceiptOpen || selectedCardSantri ? 'no-print' : ''}`}>
        {activeTab === 'kasir' && (
          <KasirView
            santriList={santriList}
            kitabList={kitabList}
            peminjamanList={peminjamanList}
            pengaturan={pengaturan}
            userRole={currentRole}
            onOpenScanner={handleOpenScanner}
            onShowReceipt={handleShowReceipt}
            onShowSantriCard={handleShowSantriCard}
            scannedResult={scannedResult}
            clearScannedResult={() => setScannedResult(null)}
          />
        )}

        {activeTab === 'sirkulasi' && (
          <SirkulasiView
            peminjamanList={peminjamanList}
            pengaturan={pengaturan}
            userRole={currentRole}
            onShowReceipt={handleShowReceipt}
            onOpenOverdueNotification={() => setIsOverdueModalOpen(true)}
          />
        )}

        {activeTab === 'santri' && (
          <SantriView
            santriList={santriList}
            pengaturan={pengaturan}
            userRole={currentRole}
            onShowSantriCard={handleShowSantriCard}
            onOpenImport={() => {
              setImportDefaultType('santri');
              setIsImportModalOpen(true);
            }}
          />
        )}

        {activeTab === 'kitab' && (
          <KitabView
            kitabList={kitabList}
            pengaturan={pengaturan}
            userRole={currentRole}
            onOpenImport={() => {
              setImportDefaultType('kitab');
              setIsImportModalOpen(true);
            }}
          />
        )}

        {activeTab === 'laporan' && (
          <LaporanView
            santriList={santriList}
            kitabList={kitabList}
            peminjamanList={peminjamanList}
            pengaturan={pengaturan}
            userRole={currentRole}
            onOpenOverdueNotification={() => setIsOverdueModalOpen(true)}
          />
        )}

        {activeTab === 'pengaturan' && (
          <PengaturanView
            pengaturan={pengaturan}
            userRole={currentRole}
            onUpdatePengaturan={(newS) => setPengaturan(newS)}
            onRefreshAllData={refreshAllState}
          />
        )}
      </main>

      {/* Modals */}
      {/* 1. Barcode & QR Code Scanner Modal */}
      <ScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onScanResult={(text, mode) => {
          setIsScannerOpen(false);
          setScannedResult({ text, mode });
          if (activeTab !== 'kasir') {
            setActiveTab('kasir');
          }
        }}
        initialMode={scannerMode}
      />

      {/* 2. Thermal POS Printer Receipt Modal */}
      {receiptData && (
        <ThermalReceipt
          isOpen={isReceiptOpen}
          onClose={() => setIsReceiptOpen(false)}
          peminjaman={receiptData.loan}
          pengaturan={pengaturan}
          type={receiptData.type}
        />
      )}

      {/* 3. Santri Card PVC QR Code Modal */}
      {selectedCardSantri && (
        <SantriCardModal
          isOpen={Boolean(selectedCardSantri)}
          onClose={() => setSelectedCardSantri(null)}
          santri={selectedCardSantri}
          pengaturan={pengaturan}
        />
      )}

      {/* 4. Papan Pengumuman Santri Terlambat Modal (Cetak Mading) */}
      <OverdueNotificationModal
        isOpen={isOverdueModalOpen}
        onClose={() => setIsOverdueModalOpen(false)}
        overdueList={overdueList}
        pengaturan={pengaturan}
        onProcessReturn={(loan) => {
          handleShowReceipt(loan, 'kembali');
        }}
      />

      {/* 5. Mass Excel/CSV Import Modal */}
      <ImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onImportSantri={handleImportSantri}
        onImportKitab={handleImportKitab}
        defaultType={importDefaultType}
      />

      {/* 6. Admin PIN Prompt Modal */}
      <AdminPinPromptModal
        isOpen={isAdminPinModalOpen}
        onClose={() => {
          setIsAdminPinModalOpen(false);
        }}
        onSuccess={handleAdminPinSuccess}
        pin={pengaturan.pinAdmin}
      />

      {/* 7. Professional Logout Confirmation Modal */}
      <LogoutConfirmModal
        isOpen={isLogoutModalOpen}
        session={currentSession}
        onCancel={() => setIsLogoutModalOpen(false)}
        onConfirm={() => {
          setIsLogoutModalOpen(false);
          logoutSession();
          setCurrentSession(null);
        }}
      />

      {/* Footer (Hidden on print) */}
      <footer className="mt-auto py-4 border-t border-stone-200 bg-white text-stone-500 text-xs no-print">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left">
          <div>
            <span className="font-bold text-stone-700">{pengaturan.namaMadrasah}</span> •{' '}
            <span>{pengaturan.pesantren}</span>
          </div>
          <div className="flex items-center gap-3 text-stone-400">
            <span>Offline-First PWA</span>
            <span>•</span>
            <span>Thermal POS 58/80mm Ready</span>
            <span>•</span>
            <span className="font-mono">v2.1</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
