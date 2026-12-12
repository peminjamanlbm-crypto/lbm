import React, { useState, useEffect } from 'react';
import {
  Cloud,
  Check,
  AlertCircle,
  Shield,
  Database,
  RefreshCw,
  LogIn,
  LogOut,
  RotateCcw,
} from 'lucide-react';
import { sound } from '../lib/audio';
import {
  getCustomFirebaseConfig,
  saveCustomFirebaseConfig,
  testConnection,
  TestConnectionResult,
  isFirebaseConfigured,
  activeConfig,
} from '../lib/firebase';
import { connectCloudWithGoogle, disconnectCloudGoogle } from '../lib/hybridSync';
import { subscribeSyncSnapshot, SyncSnapshot } from '../lib/syncStatus';

interface FirebaseConfigSectionProps {
  userRole?: string;
}

export const FirebaseConfigSection: React.FC<FirebaseConfigSectionProps> = ({ userRole = 'admin' }) => {
  const [isTesting, setIsTesting] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [testResult, setTestResult] = useState<TestConnectionResult | null>(null);
  const [syncSnapshot, setSyncSnapshot] = useState<SyncSnapshot>({
    status: 'local-only',
    cloudConnected: false,
    localServerConnected: false,
    pendingCount: 0,
  });

  useEffect(() => {
    return subscribeSyncSnapshot((snap) => setSyncSnapshot(snap));
  }, []);

  const isCustomActive = Boolean(getCustomFirebaseConfig());
  const configured = isFirebaseConfigured();

  const handleTestConnection = async () => {
    setIsTesting(true);
    setTestResult(null);
    sound.playBeep();
    try {
      const result = await testConnection();
      if (result.success) sound.playSuccess();
      else sound.playWarning();
      setTestResult(result);
    } catch (err: unknown) {
      setTestResult({
        success: false,
        message: 'Koneksi gagal: ' + (err instanceof Error ? err.message : String(err)),
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleConnectGoogle = async () => {
    setIsConnecting(true);
    sound.playBeep();
    try {
      await connectCloudWithGoogle();
      sound.playSuccess();
    } catch (err: unknown) {
      sound.playWarning();
      setTestResult({
        success: false,
        message: err instanceof Error ? err.message : 'Gagal menghubungkan akun Google.',
      });
    } finally {
      setIsConnecting(false);
    }
  };

  const handleDisconnectGoogle = async () => {
    sound.playBeep();
    await disconnectCloudGoogle();
  };

  const handleResetToAuto = () => {
    sound.playSuccess();
    saveCustomFirebaseConfig(null);
    window.location.reload();
  };

  return (
    <div className="glass-card p-4 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-emerald-900/10 gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-emerald-100/80 text-emerald-800 flex items-center justify-center shrink-0">
            <Cloud className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-stone-900">
              Koneksi Cloud Database Otomatis
            </h3>
            <p className="text-xs text-stone-500 mt-0.5">
              Konfigurasi & kredensial Firebase telah disiapkan otomatis tanpa perlu mengisi API key manual.
            </p>
          </div>
        </div>

        <div className="text-xs font-semibold text-emerald-800 flex items-center gap-1.5">
          <Check className="w-4 h-4 text-emerald-600" />
          <span>{configured ? 'Terkonfigurasi Otomatis' : 'Menunggu Setup'}</span>
        </div>
      </div>

      {/* Automatic Cloud Info Summary */}
      <div className="glass-subtle p-4 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
        <div>
          <span className="text-[11px] text-stone-500 block">Project Cloud</span>
          <span className="font-mono font-semibold text-emerald-950 truncate block mt-0.5">
            {activeConfig.projectId || '-'}
          </span>
        </div>
        <div>
          <span className="text-[11px] text-stone-500 block">Database ID</span>
          <span className="font-mono font-semibold text-emerald-950 truncate block mt-0.5">
            {activeConfig.firestoreDatabaseId || 'default'}
          </span>
        </div>
        <div>
          <span className="text-[11px] text-stone-500 block">Status Akun Cloud</span>
          <span className="font-semibold text-emerald-900 truncate block mt-0.5">
            {syncSnapshot.cloudUserEmail || 'Mode Lokal (Belum Tautkan Google)'}
          </span>
        </div>
      </div>

      {/* Test Result */}
      {testResult && (
        <div
          className={`p-3.5 rounded-2xl border text-xs flex items-start gap-2.5 ${
            testResult.success
              ? 'bg-emerald-50/90 border-emerald-200 text-emerald-950'
              : 'bg-red-50/90 border-red-200 text-red-950'
          }`}
        >
          {testResult.success ? (
            <Shield className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
          )}
          <div className="leading-relaxed">{testResult.message}</div>
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleTestConnection}
            disabled={isTesting}
            className="px-4 py-2 rounded-xl bg-emerald-950/90 hover:bg-emerald-950 text-white text-xs font-bold transition flex items-center gap-2 cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            {isTesting ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-300" />
            ) : (
              <Database className="w-3.5 h-3.5 text-emerald-300" />
            )}
            <span>{isTesting ? 'Menguji Koneksi...' : 'Uji Koneksi Cloud'}</span>
          </button>

          {isCustomActive && userRole === 'admin' && (
            <button
              type="button"
              onClick={handleResetToAuto}
              className="px-3.5 py-2 rounded-xl border border-emerald-900/15 hover:bg-emerald-50 text-stone-700 text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Gunakan Bawaan Otomatis</span>
            </button>
          )}
        </div>

        {syncSnapshot.cloudUserEmail ? (
          <button
            type="button"
            onClick={handleDisconnectGoogle}
            className="px-4 py-2 rounded-xl border border-stone-300 hover:bg-stone-100 text-stone-700 text-xs font-bold transition flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Putus Tautan Google</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={handleConnectGoogle}
            disabled={isConnecting}
            className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition flex items-center gap-2 cursor-pointer disabled:opacity-50 shadow-sm whitespace-nowrap"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>{isConnecting ? 'Menghubungkan...' : 'Hubungkan Cloud Google'}</span>
          </button>
        )}
      </div>
    </div>
  );
};
