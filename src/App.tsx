import React, { useState, useEffect, useCallback, useRef } from 'react';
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
import { initializeHybridSync } from './lib/hybridSync';
import { subscribeSyncSnapshot, SyncSnapshot } from './lib/syncStatus';
import { getActiveWorkspace, subscribeWorkspaceChanges } from './lib/workspaces';
import { useOnlineStatus } from './hooks/useOnlineStatus';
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
import { PWAInstallButton } from './components/PWAInstallButton';
import { SyncAndWorkspaceModal } from './components/SyncAndWorkspaceModal';
import {
  LoanChange,
  getNotificationPermission,
  registerServiceWorker,
  showLoanNotification,
  subscribeToPushNotifications,
} from './lib/notifications';
import { syncPwaIcons } from './lib/pwaIcons';
import {
  LayoutDashboard,
  Users,
  Layers,
  BarChart3,
  Settings,
  Bell,
  RotateCcw,
  Menu,
  X,
  Key,
  LogOut,
  CloudOff,
  WifiOff,
  RefreshCw,
  Database,
  ChevronDown,
} from 'lucide-react';

const ROLE_TABS: Record<UserRole, ActiveTab[]> = {
  admin: ['kasir', 'sirkulasi', 'santri', 'kitab', 'laporan', 'pengaturan'],
  kasir: ['kasir', 'laporan'],
  pemantau: ['laporan'],
};

const canAccessTab = (role: UserRole, tab: ActiveTab) => ROLE_TABS[role].includes(tab);

export default function App() {
  const [currentSession, setCurrentSession] = useState<ActiveSession | null>(() => getActiveSession());
  const [currentRole, setCurrentRole] = useState<UserRole>(() => {
    if (typeof window !== 'undefined') {
      const paramRole = new URLSearchParams(window.location.search).get('role');
      if (paramRole === 'kasir' || paramRole === 'pemantau') {
        return paramRole;
      }
    }
    return currentSession?.role || getActiveUserRole();
  });
  const [activeTab, setActiveTab] = useState<ActiveTab>(() =>
    currentRole === 'pemantau' ? 'laporan' : 'kasir'
  );
  const [santriList, setSantriList] = useState<Santri[]>([]);
  const [kitabList, setKitabList] = useState<Kitab[]>([]);
  const [peminjamanList, setPeminjamanList] = useState<Peminjaman[]>([]);
  const [pengaturan, setPengaturan] = useState<PengaturanMadrasah>(loadPengaturan());

  // Navigation & popover toggles
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement>(null);

  // Modals state
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [scannerMode, setScannerMode] = useState<'santri' | 'kitab'>('santri');
  const [scannedResult, setScannedResult] = useState<{ text: string; mode: 'santri' | 'kitab' } | null>(null);
  const [isAdminPinModalOpen, setIsAdminPinModalOpen] = useState(false);
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);
  const [receiptData, setReceiptData] = useState<{ loan: Peminjaman; type: 'pinjam' | 'kembali' } | null>(null);
  const [selectedCardSantri, setSelectedCardSantri] = useState<Santri | null>(null);
  const [isOverdueModalOpen, setIsOverdueModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importDefaultType, setImportDefaultType] = useState<'santri' | 'kitab'>('santri');
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);

  const isOnline = useOnlineStatus();
  const [syncSnapshot, setSyncSnapshot] = useState<SyncSnapshot>({
    status: 'local-only',
    cloudConnected: false,
    localServerConnected: false,
    pendingCount: 0,
  });
  const [activeWorkspaceName, setActiveWorkspaceName] = useState(() => getActiveWorkspace().name);

  const refreshAllState = useCallback(() => {
    setSantriList(loadSantriList());
    setKitabList(loadKitabList());
    setPeminjamanList(loadPeminjamanList());
    setPengaturan(loadPengaturan());
  }, []);

  useEffect(() => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const paramRole = urlParams.get('role');
      const savedSession = getActiveSession();

      if (paramRole === 'kasir') {
        if (savedSession && savedSession.role !== 'kasir') {
          logoutSession();
          setCurrentSession(null);
        }
        setCurrentRole('kasir');
        setActiveUserRole('kasir');
        setActiveTab('kasir');
      } else if (paramRole === 'pemantau') {
        if (savedSession && savedSession.role !== 'pemantau') {
          logoutSession();
          setCurrentSession(null);
        }
        setCurrentRole('pemantau');
        setActiveUserRole('pemantau');
        setActiveTab('laporan');
      } else if (paramRole === 'admin') {
        if (savedSession && savedSession.role !== 'admin') {
          logoutSession();
          setCurrentSession(null);
        }
        setCurrentRole('admin');
        setActiveUserRole('admin');
      } else if (savedSession) {
        // Pertahankan role asli sesi yang tersimpan saat aplikasi ditutup & dibuka kembali
        setCurrentRole(savedSession.role);
        setActiveUserRole(savedSession.role);
        setActiveTab(savedSession.role === 'pemantau' ? 'laporan' : 'kasir');
      }
    } catch (e) {
      console.warn('URL param parse note:', e);
    }

    refreshAllState();

    const unsubscribeLocal = subscribeRealtimeSync(() => {
      refreshAllState();
    });
    const unsubscribeSyncSnap = subscribeSyncSnapshot((snap) => {
      setSyncSnapshot(snap);
    });
    const unsubscribeWorkspace = subscribeWorkspaceChanges(() => {
      setActiveWorkspaceName(getActiveWorkspace().name);
      refreshAllState();
    });
    const unsubscribeCloud = initializeHybridSync();

    return () => {
      unsubscribeLocal();
      unsubscribeSyncSnap();
      unsubscribeWorkspace();
      unsubscribeCloud();
    };
  }, [refreshAllState]);

  useEffect(() => {
    if (!accountMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [accountMenuOpen]);

  const effectiveRole: UserRole = currentSession ? currentSession.role : currentRole;

  const handleTabClick = (tab: ActiveTab) => {
    sound.playBeep();
    if (!canAccessTab(effectiveRole, tab)) return;
    setActiveTab(tab);
    setMobileMenuOpen(false);
    setAccountMenuOpen(false);
  };

  useEffect(() => {
    registerServiceWorker();
  }, []);

  useEffect(() => {
    void syncPwaIcons(pengaturan.logoUrl);
  }, [pengaturan.logoUrl]);

  useEffect(() => {
    if (effectiveRole !== 'pemantau') return;
    if (getNotificationPermission() === 'granted') {
      void subscribeToPushNotifications();
    }
  }, [effectiveRole]);

  useEffect(() => {
    if (effectiveRole !== 'pemantau') return;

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
  }, [effectiveRole]);

  useEffect(() => {
    if (!canAccessTab(effectiveRole, activeTab)) {
      setActiveTab(effectiveRole === 'pemantau' ? 'laporan' : 'kasir');
      setMobileMenuOpen(false);
    }
  }, [effectiveRole, activeTab]);

  const handleAdminPinSuccess = () => {
    setCurrentRole('admin');
    setActiveUserRole('admin');
    if (currentSession) {
      const upgraded: ActiveSession = {
        ...currentSession,
        role: 'admin',
        shiftName: 'Akses Penuh Administrator',
      };
      setCurrentSession(upgraded);
      setActiveSession(upgraded);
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

  const overdueList = peminjamanList.filter((p) => p.status === 'terlambat');

  const handleLogout = () => {
    sound.playBeep();
    setAccountMenuOpen(false);
    setMobileMenuOpen(false);
    setIsLogoutModalOpen(true);
  };

  if (!currentSession) {
    return (
      <>
        <LoginPage
          pengaturan={pengaturan}
          isOnline={isOnline}
          syncSnapshot={syncSnapshot}
          activeWorkspaceName={activeWorkspaceName}
          onOpenSyncModal={() => setIsSyncModalOpen(true)}
          onLoginSuccess={(session) => {
            setCurrentSession(session);
            setCurrentRole(session.role);
            setActiveTab(session.role === 'pemantau' ? 'laporan' : 'kasir');
          }}
        />
        <SyncAndWorkspaceModal
          isOpen={isSyncModalOpen}
          onClose={() => setIsSyncModalOpen(false)}
          onWorkspaceChanged={refreshAllState}
        />
      </>
    );
  }

  const navItems: Array<{ id: ActiveTab; label: string; icon: React.ReactNode }> = [
    { id: 'kasir', label: 'Kasir', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'sirkulasi', label: 'Sirkulasi', icon: <RotateCcw className="w-4 h-4" /> },
    { id: 'santri', label: 'Santri', icon: <Users className="w-4 h-4" /> },
    { id: 'kitab', label: 'Kitab', icon: <Layers className="w-4 h-4" /> },
    { id: 'laporan', label: 'Laporan', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'pengaturan', label: 'Pengaturan', icon: <Settings className="w-4 h-4" /> },
  ];

  const roleLabel =
    effectiveRole === 'admin'
      ? 'Admin'
      : effectiveRole === 'kasir'
      ? currentSession.shiftName || 'Kasir'
      : 'Pengurus';

  const effectiveOffline = !isOnline || syncSnapshot.status === 'offline';
  const isActivelySyncing = !effectiveOffline && syncSnapshot.status === 'syncing';

  return (
    <div className="min-h-screen app-emerald-canvas text-stone-900 flex flex-col font-sans">
      {/* Sleek Single-Row Emerald Glass Header */}
      <header className="glass-header text-white sticky top-0 z-40 no-print">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-2 sm:gap-4 h-16">
            {/* Zone 1: Minimalist Brand Identity */}
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1 lg:flex-initial">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white/95 border border-white/30 p-0.5 flex items-center justify-center shrink-0 overflow-hidden shadow-sm">
                <img
                  src={pengaturan.logoUrl || '/logo.png'}
                  alt="Logo Madrasah"
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (!img.dataset.fallback) {
                      img.dataset.fallback = '1';
                      img.src = '/logo.png';
                    }
                  }}
                  className="w-full h-full object-contain"
                />
              </div>
              <h1 className="text-xs sm:text-sm md:text-base font-bold tracking-tight text-white whitespace-nowrap truncate max-w-[145px] sm:max-w-[230px] lg:max-w-[220px]">
                {pengaturan.namaMadrasah}
              </h1>
            </div>

            {/* Zone 2: Clean Frosted Navigation Strip (Desktop) */}
            <nav className="hidden lg:flex items-center gap-1 p-1 rounded-2xl bg-white/8 border border-white/10">
              {navItems
                .filter((item) => canAccessTab(effectiveRole, item.id))
                .map((item) => {
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleTabClick(item.id)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? 'bg-white text-emerald-950 shadow-sm'
                          : 'text-emerald-100/85 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </button>
                  );
                })}
            </nav>

            {/* Zone 3: Minimal Actions (2 buttons on desktop + mobile toggle) */}
            <div className="flex items-center gap-2 shrink-0">
              {/* 1. Overdue Bell */}
              <button
                type="button"
                onClick={() => setIsOverdueModalOpen(true)}
                className={`relative w-9 h-9 rounded-xl flex items-center justify-center transition cursor-pointer border ${
                  overdueList.length > 0
                    ? 'bg-red-500/25 text-red-100 hover:bg-red-500/35 border-red-400/40'
                    : 'bg-white/10 text-emerald-100 hover:bg-white/18 border-white/12'
                }`}
                title="Daftar Santri Terlambat"
              >
                <Bell className="w-4 h-4" />
                {overdueList.length > 0 && (
                  <span className="absolute -top-1 -right-1 bg-red-600 text-white font-bold text-[10px] min-w-4 h-4 px-1 rounded-full flex items-center justify-center tabular-nums">
                    {overdueList.length}
                  </span>
                )}
              </button>

              {/* 2. Unified Account, Sync & Workspace Menu */}
              <div className="relative" ref={accountMenuRef}>
                <button
                  type="button"
                  onClick={() => {
                    sound.playBeep();
                    setAccountMenuOpen((prev) => !prev);
                  }}
                  className={`flex items-center gap-1.5 sm:gap-2 h-9 px-2.5 sm:px-3 rounded-xl border text-xs font-semibold text-white transition cursor-pointer whitespace-nowrap ${
                    effectiveOffline
                      ? 'bg-amber-500/20 hover:bg-amber-500/30 border-amber-300/40'
                      : 'bg-white/10 hover:bg-white/18 border-white/15'
                  }`}
                  title={
                    effectiveOffline
                      ? 'Offline — Data tersimpan di perangkat, otomatis sinkron saat internet tersambung'
                      : 'Online — Akun, Sinkronisasi & Database'
                  }
                >
                  {effectiveOffline ? (
                    <>
                      <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
                      <CloudOff className="w-3.5 h-3.5 text-amber-200 shrink-0 hidden sm:inline" />
                      <span className="text-[11px] font-bold text-amber-100">Offline</span>
                    </>
                  ) : isActivelySyncing ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 text-emerald-300 animate-spin shrink-0" />
                      <span className="text-[11px] font-bold text-emerald-100">Sync...</span>
                    </>
                  ) : (
                    <>
                      <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                      <span className="text-[11px] font-bold text-emerald-100">Online</span>
                      <span className="hidden md:inline text-emerald-200/70">·</span>
                      <span className="hidden md:inline truncate max-w-[100px] text-white/95">
                        {currentSession.userName}
                      </span>
                    </>
                  )}
                  {syncSnapshot.pendingCount > 0 && (
                    <span className="px-1.5 rounded-full bg-amber-400 text-emerald-950 text-[10px] font-bold tabular-nums">
                      {syncSnapshot.pendingCount}
                    </span>
                  )}
                  <ChevronDown className="w-3.5 h-3.5 text-emerald-200/80 shrink-0" />
                </button>

                {accountMenuOpen && (
                  <div className="absolute right-0 mt-2.5 w-72 max-w-[calc(100vw-1.5rem)] glass-modal p-3 text-stone-800 space-y-2 z-50 animate-dialog-in">
                    {/* User & Role Header */}
                    <div className="px-3 py-2.5 rounded-2xl bg-emerald-50/75 border border-emerald-900/8">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-xs font-bold text-stone-900 truncate">
                          {currentSession.userName}
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            effectiveOffline
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-emerald-100 text-emerald-900'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              effectiveOffline ? 'bg-amber-500' : 'bg-emerald-500'
                            }`}
                          />
                          {effectiveOffline ? 'Offline' : 'Online'}
                        </span>
                      </div>
                      <div className="text-[11px] text-emerald-800 mt-0.5">
                        {roleLabel} · {activeWorkspaceName}
                      </div>
                    </div>

                    {/* Sync & New DB Action */}
                    <button
                      type="button"
                      onClick={() => {
                        sound.playBeep();
                        setAccountMenuOpen(false);
                        setIsSyncModalOpen(true);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold text-stone-800 hover:bg-emerald-50 transition cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        <Database className="w-4 h-4 text-emerald-700" />
                        <span>Sync Cloud & Aplikasi Baru</span>
                      </span>
                      <span className="text-[11px] font-medium text-emerald-700">
                        {effectiveOffline
                          ? 'Offline'
                          : isActivelySyncing
                          ? 'Sync...'
                          : syncSnapshot.cloudConnected
                          ? 'Cloud Aktif'
                          : 'Lokal'}
                      </span>
                    </button>

                    {/* Role-specific quick actions */}
                    {effectiveRole === 'pemantau' && (
                      <div className="space-y-1.5 px-1">
                        <NotificationPermissionButton role={effectiveRole} />
                        <button
                          type="button"
                          onClick={() => {
                            setAccountMenuOpen(false);
                            setIsAdminPinModalOpen(true);
                          }}
                          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-semibold text-stone-700 hover:bg-emerald-50 transition cursor-pointer"
                        >
                          <Key className="w-4 h-4 text-emerald-700" />
                          <span>Masuk Mode Admin (PIN)</span>
                        </button>
                      </div>
                    )}

                    <PWAInstallButton variant="menu-item" />

                    <div className="border-t border-emerald-900/10 pt-1.5">
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-red-700 hover:bg-red-50 transition cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Keluar / Ganti Akun</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Mobile Drawer Toggle */}
              <button
                type="button"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="lg:hidden w-9 h-9 rounded-xl bg-white/10 hover:bg-white/18 border border-white/15 flex items-center justify-center text-emerald-100 cursor-pointer"
                aria-label="Menu Navigasi"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile / Tablet Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-white/10 bg-emerald-950/95 backdrop-blur-xl px-3 sm:px-6 pt-3 pb-4 grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {navItems
              .filter((item) => canAccessTab(effectiveRole, item.id))
              .map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleTabClick(item.id)}
                  className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition cursor-pointer ${
                    activeTab === item.id
                      ? 'bg-white text-emerald-950 shadow-sm'
                      : 'text-emerald-100 bg-white/5 hover:bg-white/12'
                  }`}
                >
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </button>
              ))}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main
        className={`flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 lg:py-8 ${
          isOverdueModalOpen || isReceiptOpen || selectedCardSantri ? 'no-print' : ''
        }`}
      >
        {activeTab === 'kasir' && (
          <KasirView
            santriList={santriList}
            kitabList={kitabList}
            peminjamanList={peminjamanList}
            pengaturan={pengaturan}
            userRole={effectiveRole}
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
            userRole={effectiveRole}
            onShowReceipt={handleShowReceipt}
            onOpenOverdueNotification={() => setIsOverdueModalOpen(true)}
          />
        )}

        {activeTab === 'santri' && (
          <SantriView
            santriList={santriList}
            pengaturan={pengaturan}
            userRole={effectiveRole}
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
            userRole={effectiveRole}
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
            userRole={effectiveRole}
            onOpenOverdueNotification={() => setIsOverdueModalOpen(true)}
          />
        )}

        {activeTab === 'pengaturan' && (
          <PengaturanView
            pengaturan={pengaturan}
            userRole={effectiveRole}
            onUpdatePengaturan={(newS) => setPengaturan(newS)}
            onRefreshAllData={refreshAllState}
          />
        )}
      </main>

      {/* Modals */}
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

      {receiptData && (
        <ThermalReceipt
          isOpen={isReceiptOpen}
          onClose={() => setIsReceiptOpen(false)}
          peminjaman={receiptData.loan}
          pengaturan={pengaturan}
          type={receiptData.type}
        />
      )}

      {selectedCardSantri && (
        <SantriCardModal
          isOpen={Boolean(selectedCardSantri)}
          onClose={() => setSelectedCardSantri(null)}
          santri={selectedCardSantri}
          pengaturan={pengaturan}
        />
      )}

      <OverdueNotificationModal
        isOpen={isOverdueModalOpen}
        onClose={() => setIsOverdueModalOpen(false)}
        overdueList={overdueList}
        pengaturan={pengaturan}
        onProcessReturn={(loan) => {
          handleShowReceipt(loan, 'kembali');
        }}
      />

      <ImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onImportSantri={handleImportSantri}
        onImportKitab={handleImportKitab}
        defaultType={importDefaultType}
      />

      <AdminPinPromptModal
        isOpen={isAdminPinModalOpen}
        onClose={() => {
          setIsAdminPinModalOpen(false);
        }}
        onSuccess={handleAdminPinSuccess}
        pin={pengaturan.pinAdmin}
      />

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

      <SyncAndWorkspaceModal
        isOpen={isSyncModalOpen}
        onClose={() => setIsSyncModalOpen(false)}
        onWorkspaceChanged={refreshAllState}
      />

      {/* Non-intrusive Offline Mode Notice (Auto-hides when back online) */}
      {effectiveOffline && (
        <div className="fixed bottom-3 left-3 right-3 sm:bottom-4 sm:left-4 sm:right-auto sm:max-w-md z-40 no-print flex items-center justify-between gap-2 rounded-xl bg-amber-950/92 text-amber-50 border border-amber-400/35 px-3.5 py-2.5 text-xs font-semibold shadow-lg backdrop-blur-md">
          <div className="flex items-center gap-2 min-w-0">
            <WifiOff className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span className="leading-snug">Mode Offline — Data aman lokal &amp; otomatis sinkron saat online</span>
          </div>
          {syncSnapshot.pendingCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-emerald-950 text-[10px] font-bold tabular-nums shrink-0">
              {syncSnapshot.pendingCount}
            </span>
          )}
        </div>
      )}

      {/* Quiet Footer */}
      <footer className="mt-auto py-4 border-t border-emerald-900/10 bg-white/40 backdrop-blur-md text-stone-500 text-xs no-print">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left">
          <div className="text-balance">
            <span className="font-semibold text-stone-700">{pengaturan.namaMadrasah}</span> ·{' '}
            <span>{pengaturan.pesantren}</span>
          </div>
          <div className="text-stone-400 shrink-0">
            {effectiveOffline ? 'Offline Mode · Tersimpan Lokal' : 'Online · Offline-First Ready'} · Thermal POS 58/80mm
          </div>
        </div>
      </footer>
    </div>
  );
}
