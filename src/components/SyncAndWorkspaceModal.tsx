import React, { useEffect, useState } from 'react';
import {
  Cloud,
  CloudOff,
  Database,
  Plus,
  RefreshCw,
  CheckCircle2,
  Wifi,
  WifiOff,
  X,
  HardDrive,
  LogIn,
  LogOut,
  Layers,
  AlertCircle,
  Trash2,
} from 'lucide-react';
import { WorkspaceProfile } from '../types';
import {
  getActiveWorkspaceId,
  getWorkspaces,
  removeWorkspaceProfile,
  setActiveWorkspaceId,
  subscribeWorkspaceChanges,
} from '../lib/workspaces';
import { createNewAppAndDatabase } from '../lib/storage';
import { subscribeSyncSnapshot, SyncSnapshot } from '../lib/syncStatus';
import { connectCloudWithGoogle, disconnectCloudGoogle, flushPendingSync } from '../lib/hybridSync';
import { isFirebaseConfigured } from '../lib/firebase';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { sound } from '../lib/audio';
import { askConfirm, showAlert } from '../lib/dialogs';

interface SyncAndWorkspaceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onWorkspaceChanged?: () => void;
}

export const SyncAndWorkspaceModal: React.FC<SyncAndWorkspaceModalProps> = ({
  isOpen,
  onClose,
  onWorkspaceChanged,
}) => {
  const isOnline = useOnlineStatus();
  const [syncSnapshot, setSyncSnapshot] = useState<SyncSnapshot>(() => ({
    status: 'local-only',
    cloudConnected: false,
    localServerConnected: false,
    pendingCount: 0,
  }));
  const [workspaces, setWorkspaces] = useState<WorkspaceProfile[]>(() => getWorkspaces());
  const [activeWsId, setActiveWsId] = useState<string>(() => getActiveWorkspaceId());

  const [showNewForm, setShowNewForm] = useState(false);
  const [newAppName, setNewAppName] = useState('');
  const [newAppDesc, setNewAppDesc] = useState('');
  const [isConnecting, setIsConnecting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsubSync = subscribeSyncSnapshot((snap) => {
      setSyncSnapshot(snap);
    });
    const unsubWs = subscribeWorkspaceChanges((wsId) => {
      setActiveWsId(wsId);
      setWorkspaces(getWorkspaces());
    });
    return () => {
      unsubSync();
      unsubWs();
    };
  }, []);

  if (!isOpen) return null;

  const handleConnectGoogle = async () => {
    setAuthError(null);
    setIsConnecting(true);
    sound.playBeep();
    try {
      await connectCloudWithGoogle();
      sound.playSuccess();
    } catch (err: unknown) {
      sound.playWarning();
      setAuthError(err instanceof Error ? err.message : 'Gagal menghubungkan akun Google.');
    } finally {
      setIsConnecting(false);
    }
  };

  const handleDisconnectGoogle = async () => {
    sound.playBeep();
    await disconnectCloudGoogle();
  };

  const handleManualSync = async () => {
    sound.playBeep();
    await flushPendingSync();
    sound.playSuccess();
  };

  const handleCreateNewApp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAppName.trim()) {
      showAlert('Nama aplikasi / database baru wajib diisi.', {
        title: 'Nama Diperlukan',
        variant: 'warning',
      });
      return;
    }

    const created = createNewAppAndDatabase({
      name: newAppName.trim(),
      description: newAppDesc.trim() || undefined,
      seedSampleData: false,
    });
    setWorkspaces(getWorkspaces());
    setActiveWsId(created.id);
    setNewAppName('');
    setNewAppDesc('');
    setShowNewForm(false);
    sound.playSuccess();
    onWorkspaceChanged?.();
    if (isOnline) {
      void flushPendingSync();
    }
    showAlert(
      `Aplikasi & database baru "${created.name}" berhasil dibuat dengan data bersih (kosong) dan siap dipakai offline maupun online.`,
      { title: 'Aplikasi Baru Siap', variant: 'success' }
    );
  };

  const handleSwitchWorkspace = (wsId: string) => {
    if (wsId === activeWsId) return;
    sound.playBeep();
    setActiveWorkspaceId(wsId);
    setActiveWsId(wsId);
    onWorkspaceChanged?.();
  };

  const handleDeleteWorkspace = async (ws: WorkspaceProfile) => {
    if (ws.id === 'default') return;
    const ok = await askConfirm({
      title: 'Hapus Aplikasi / Database Lokal?',
      message: `Database lokal "${ws.name}" akan dihapus dari perangkat ini. Lanjutkan?`,
      confirmLabel: 'Ya, Hapus',
    });
    if (!ok) return;
    removeWorkspaceProfile(ws.id);
    setWorkspaces(getWorkspaces());
    setActiveWsId(getActiveWorkspaceId());
    onWorkspaceChanged?.();
    sound.playBeep();
  };

  const firebaseReady = isFirebaseConfigured();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-emerald-950/55 backdrop-blur-sm p-4 no-print">
      <div className="w-full max-w-xl glass-modal overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 sm:px-6 py-4 bg-emerald-950/95 text-white border-b border-emerald-400/15">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/10 text-emerald-300 flex items-center justify-center shrink-0">
              <Database className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-white truncate">
                Sinkronisasi & Database Aplikasi
              </h3>
              <p className="text-[11px] text-emerald-200/80">
                Handal offline · Otomatis sync cloud saat online
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-emerald-200 hover:text-white hover:bg-white/10 transition cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 space-y-5 overflow-y-auto text-stone-800">
          {/* Connectivity & Outbox */}
          <div className="glass-subtle p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold">
                {isOnline ? (
                  <span className="inline-flex items-center gap-1.5 text-emerald-900">
                    <Wifi className="w-4 h-4 text-emerald-700" />
                    Internet Tersambung
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-amber-900">
                    <WifiOff className="w-4 h-4 text-amber-700" />
                    Mode Offline Lokal
                  </span>
                )}
                <span className="text-stone-400">·</span>
                {syncSnapshot.pendingCount > 0 ? (
                  <span className="text-amber-800 tabular-nums">
                    {syncSnapshot.pendingCount} antrean update
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-stone-600">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    Semua tersimpan
                  </span>
                )}
              </div>

              {isOnline && (
                <button
                  type="button"
                  onClick={handleManualSync}
                  disabled={syncSnapshot.status === 'syncing'}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncSnapshot.status === 'syncing' ? 'animate-spin' : ''}`} />
                  <span>Sinkronkan</span>
                </button>
              )}
            </div>

            {/* 3 Storage Layers */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px]">
              <div className="p-3 rounded-xl bg-white/75 border border-emerald-900/10 flex items-center gap-2.5">
                <HardDrive className="w-4 h-4 text-emerald-700 shrink-0" />
                <div>
                  <div className="font-bold text-stone-900">Lokal</div>
                  <div className="text-emerald-700">Selalu Aktif</div>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-white/75 border border-emerald-900/10 flex items-center gap-2.5">
                <Layers
                  className={`w-4 h-4 shrink-0 ${
                    syncSnapshot.localServerConnected ? 'text-emerald-700' : 'text-stone-400'
                  }`}
                />
                <div>
                  <div className="font-bold text-stone-900">Server LAN</div>
                  <div className={syncSnapshot.localServerConnected ? 'text-emerald-700' : 'text-stone-500'}>
                    {syncSnapshot.localServerConnected ? 'Terhubung' : 'Siaga'}
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-white/75 border border-emerald-900/10 flex items-center gap-2.5">
                {syncSnapshot.cloudConnected ? (
                  <Cloud className="w-4 h-4 text-emerald-700 shrink-0" />
                ) : (
                  <CloudOff className="w-4 h-4 text-emerald-700/70 shrink-0" />
                )}
                <div>
                  <div className="font-bold text-stone-900">Cloud Firebase</div>
                  <div className={syncSnapshot.cloudConnected ? 'text-emerald-700' : 'text-stone-600'}>
                    {syncSnapshot.cloudConnected
                      ? 'Auto-Sync Aktif'
                      : firebaseReady
                      ? 'Siap Otomatis'
                      : 'Belum Siap'}
                  </div>
                </div>
              </div>
            </div>

            {firebaseReady && (
              <div className="pt-2.5 border-t border-emerald-900/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                {syncSnapshot.cloudUserEmail ? (
                  <>
                    <div className="text-xs text-stone-700 break-all">
                      Akun Cloud: <strong className="text-emerald-900">{syncSnapshot.cloudUserEmail}</strong>
                    </div>
                    <button
                      type="button"
                      onClick={handleDisconnectGoogle}
                      className="px-3 py-1.5 rounded-xl border border-stone-300 hover:bg-white text-stone-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer self-start sm:self-auto shrink-0"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Putus Tautan</span>
                    </button>
                  </>
                ) : (
                  <>
                    <div className="text-[11px] text-stone-600 leading-snug">
                      Tautkan akun Google untuk memperbarui Cloud Database otomatis saat internet aktif.
                    </div>
                    <button
                      type="button"
                      onClick={handleConnectGoogle}
                      disabled={isConnecting || !isOnline}
                      className="w-full sm:w-auto px-3.5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>{isConnecting ? 'Menghubungkan...' : 'Hubungkan Cloud Google'}</span>
                    </button>
                  </>
                )}
              </div>
            )}

            {authError && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                <span>{authError}</span>
              </div>
            )}
          </div>

          {/* Workspaces */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-stone-900">
                  Aplikasi & Database Terpisah
                </h4>
                <p className="text-xs text-stone-500">
                  Buat aplikasi baru dengan database kosong terisolasi.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  sound.playBeep();
                  setShowNewForm(!showNewForm);
                }}
                className="px-3.5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Aplikasi Baru</span>
              </button>
            </div>

            {showNewForm && (
              <form
                onSubmit={handleCreateNewApp}
                className="glass-subtle p-4 space-y-2.5"
              >
                <div className="text-xs font-bold text-emerald-950">
                  Buat Aplikasi & Database Baru
                </div>
                <input
                  type="text"
                  value={newAppName}
                  onChange={(e) => setNewAppName(e.target.value)}
                  placeholder="Nama Aplikasi / Cabang (misal: Maktabah Putri 1448H)..."
                  className="w-full px-3.5 py-2 text-xs font-semibold glass-input"
                  autoFocus
                />
                <input
                  type="text"
                  value={newAppDesc}
                  onChange={(e) => setNewAppDesc(e.target.value)}
                  placeholder="Keterangan singkat (opsional)..."
                  className="w-full px-3.5 py-2 text-xs glass-input"
                />
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowNewForm(false)}
                    className="px-3 py-1.5 rounded-xl border border-stone-300 text-xs font-semibold text-stone-700 bg-white hover:bg-stone-50 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold cursor-pointer"
                  >
                    Buat & Aktifkan
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-2">
              {workspaces.map((ws) => {
                const isActive = ws.id === activeWsId;
                return (
                  <div
                    key={ws.id}
                    className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 transition ${
                      isActive
                        ? 'bg-emerald-50/90 border-emerald-500/60'
                        : 'bg-white/75 border-emerald-900/10 hover:border-emerald-500/40'
                    }`}
                  >
                    <div
                      onClick={() => handleSwitchWorkspace(ws.id)}
                      className="flex-1 min-w-0 cursor-pointer"
                    >
                      <div className="text-xs font-bold text-stone-900 truncate flex items-center gap-2">
                        <span>{ws.name}</span>
                        {isActive && <span className="text-[11px] font-semibold text-emerald-700">· Aktif</span>}
                      </div>
                      <div className="text-[11px] text-stone-500 truncate mt-0.5 font-mono">
                        {ws.id}
                        {ws.description ? ` · ${ws.description}` : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {!isActive && (
                        <button
                          type="button"
                          onClick={() => handleSwitchWorkspace(ws.id)}
                          className="px-3 py-1.5 rounded-xl bg-white border border-emerald-900/15 hover:bg-emerald-800 hover:text-white text-xs font-bold text-stone-700 transition cursor-pointer"
                        >
                          Pakai
                        </button>
                      )}
                      {ws.id !== 'default' && (
                        <button
                          type="button"
                          onClick={() => handleDeleteWorkspace(ws)}
                          className="p-1.5 rounded-xl text-stone-400 hover:text-red-700 hover:bg-red-50 transition cursor-pointer"
                          title="Hapus workspace lokal"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3.5 bg-emerald-950/[0.03] border-t border-emerald-900/10 flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold cursor-pointer transition text-center"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
