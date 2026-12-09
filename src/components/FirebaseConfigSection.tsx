import React, { useState, useEffect } from 'react';
import {
  Cloud,
  Save,
  RotateCcw,
  Check,
  AlertCircle,
  Key,
  Database,
  Globe,
  Mail,
  Shield,
  ExternalLink,
  Code,
  Copy,
  Layers,
  Sparkles,
} from 'lucide-react';
import { sound } from '../lib/audio';
import {
  getCustomFirebaseConfig,
  saveCustomFirebaseConfig,
  testConnection,
  TestConnectionResult,
  CustomFirebaseConfig,
  getSuperAdminEmail,
  getAdminPin,
  setAdminPin,
  DEFAULT_ADMIN_PIN,
  activeConfig,
} from '../lib/firebase';
import defaultConfig from '../../firebase-applet-config.json';

interface FirebaseConfigSectionProps {
  userRole?: string;
}

export const FirebaseConfigSection: React.FC<FirebaseConfigSectionProps> = ({ userRole = 'admin' }) => {
  const [apiKey, setApiKey] = useState('');
  const [authDomain, setAuthDomain] = useState('');
  const [projectId, setProjectId] = useState('');
  const [firestoreDatabaseId, setFirestoreDatabaseId] = useState('');
  const [superAdminEmail, setSuperAdminEmail] = useState('');
  const [jsonInput, setJsonInput] = useState('');
  const [showJsonInput, setShowJsonInput] = useState(false);
  const [adminPin, setAdminPinInput] = useState('');

  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<TestConnectionResult | null>(null);
  const [isSaved, setIsSaved] = useState(false);

  const defaultDbId =
    (defaultConfig as any).firestoreDatabaseId ||
    'ai-studio-maktabahsalafiya-4c1e9662-c3af-4681-931a-e9e6786e2403';

  // Load active custom config or default
  useEffect(() => {
    const custom = getCustomFirebaseConfig();
    if (custom) {
      setApiKey(custom.apiKey || '');
      setAuthDomain(custom.authDomain || '');
      setProjectId(custom.projectId || '');
      setFirestoreDatabaseId(custom.firestoreDatabaseId || defaultDbId);
      setSuperAdminEmail(custom.superAdminEmail || '');
    } else {
      setApiKey(defaultConfig.apiKey || '');
      setAuthDomain(defaultConfig.authDomain || '');
      setProjectId(defaultConfig.projectId || '');
      setFirestoreDatabaseId(defaultDbId);
      setSuperAdminEmail('syaherkhofsoh@gmail.com');
    }
    setAdminPinInput(getAdminPin());
  }, [defaultDbId]);

  const handleParseJSON = () => {
    try {
      sound.playBeep();
      const cleaned = jsonInput
        .replace(/const\s+firebaseConfig\s*=\s*/, '')
        .replace(/;/g, '')
        .trim();
      const parsed = JSON.parse(cleaned);

      if (parsed.apiKey) setApiKey(parsed.apiKey);
      if (parsed.authDomain) setAuthDomain(parsed.authDomain);
      if (parsed.projectId) setProjectId(parsed.projectId);
      if (parsed.firestoreDatabaseId) {
        setFirestoreDatabaseId(parsed.firestoreDatabaseId);
      } else {
        setFirestoreDatabaseId(defaultDbId);
      }

      sound.playSuccess();
      setShowJsonInput(false);
      setTestResult({
        success: true,
        message: 'JSON Firebase berhasil diurai ke dalam formulir! Silakan klik "Uji Koneksi Cloud" untuk memverifikasi.',
      });
    } catch (e) {
      alert('Format JSON tidak valid. Pastikan format JSON benar seperti yang disalin dari Firebase Console.');
    }
  };

  const handleTestConnection = async () => {
    setIsTesting(true);
    setTestResult(null);
    sound.playBeep();

    const configToTest: CustomFirebaseConfig = {
      apiKey: apiKey.trim(),
      authDomain: authDomain.trim(),
      projectId: projectId.trim(),
      firestoreDatabaseId: firestoreDatabaseId.trim() || defaultDbId,
    };

    try {
      const result = await testConnection(configToTest);
      if (result.success) {
        sound.playSuccess();
      } else {
        sound.playWarning();
      }
      setTestResult(result);
    } catch (err: any) {
      setTestResult({
        success: false,
        message: 'Koneksi gagal: ' + (err?.message || String(err)),
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleSave = () => {
    sound.playSuccess();

    if (adminPin.trim()) {
      setAdminPin(adminPin.trim());
    }

    const newConfig: CustomFirebaseConfig = {
      apiKey: apiKey.trim(),
      authDomain: authDomain.trim(),
      projectId: projectId.trim(),
      firestoreDatabaseId: firestoreDatabaseId.trim() || defaultDbId,
      superAdminEmail: superAdminEmail.trim() || undefined,
    };

    saveCustomFirebaseConfig(newConfig);
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 3000);

    alert('Konfigurasi Cloud Firebase Madrasah berhasil disimpan! Halaman akan dimuat ulang untuk mengaktifkan koneksi database.');
    window.location.reload();
  };

  const handleResetToDefault = () => {
    sound.playSuccess();
    saveCustomFirebaseConfig(null);
    setAdminPin(DEFAULT_ADMIN_PIN);
    setApiKey(defaultConfig.apiKey || '');
    setAuthDomain(defaultConfig.authDomain || '');
    setProjectId(defaultConfig.projectId || '');
    setFirestoreDatabaseId(defaultDbId);
    setTestResult({
      success: true,
      message: 'Konfigurasi telah dikembalikan ke Database Bawaan Terverifikasi. Halaman sedang dimuat ulang...',
    });
    setTimeout(() => {
      window.location.reload();
    }, 1000);
  };

  const isCustomActive = Boolean(getCustomFirebaseConfig());

  return (
    <div className="bg-white rounded-2xl p-6 shadow-xs border border-stone-200 space-y-5">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-stone-100 gap-2">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-emerald-100 text-emerald-800">
            <Cloud className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-stone-900">
              Integrasi Cloud Firestore & Multi-Device Realtime
            </h3>
            <p className="text-[11px] text-stone-500">
              Sinkronisasi data santri, kitab, dan sirkulasi kasir secara instan antar-perangkat (PC Madrasah & HP Pengurus).
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isCustomActive ? (
            <span className="px-2.5 py-1 rounded-full bg-blue-100 text-blue-800 text-[11px] font-bold border border-blue-200">
              Firebase Kustom
            </span>
          ) : (
            <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold border border-emerald-200 flex items-center gap-1">
              <Check className="w-3 h-3" />
              <span>Database Terverifikasi</span>
            </span>
          )}
        </div>
      </div>

      {/* Guide Info */}
      <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4 text-xs text-emerald-950 space-y-1.5">
        <div className="flex items-center gap-1.5 font-bold text-emerald-900">
          <Shield className="w-4 h-4 text-emerald-700" />
          <span>Informasi Koneksi Database Cloud Madrasah:</span>
        </div>
        <p className="text-[11px] text-emerald-900 leading-relaxed">
          Aplikasi ini telah terhubung ke cloud database resmi project <strong>{defaultConfig.projectId}</strong> (Database ID: <code className="bg-emerald-100 px-1 py-0.5 rounded font-mono text-[10px]">{defaultDbId}</code>). Seluruh data transaksi di PC Kasir langsung terhubung ke HP Pengurus.
        </p>
      </div>

      {/* PIN Master Admin */}
      <div className="p-4 rounded-xl border border-purple-200 bg-purple-50/40 space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-xs font-bold text-purple-950 flex items-center gap-1.5">
            <Key className="w-4 h-4 text-purple-700" />
            <span>PIN Akses Cepat Admin Madrasah (Bypass Login di HP):</span>
          </label>
          <span className="text-[10px] text-purple-700 font-mono">Bawaan: 123456</span>
        </div>
        <div className="flex items-center gap-3">
          <input
            type="text"
            value={adminPin}
            onChange={(e) => setAdminPinInput(e.target.value)}
            disabled={userRole !== 'admin'}
            placeholder="Misal: 123456"
            className="w-44 px-3 py-2 text-xs font-mono font-bold bg-white rounded-lg border border-purple-300 text-purple-900 focus:outline-none focus:ring-2 focus:ring-purple-500"
          />
          <p className="text-[11px] text-stone-600 flex-1">
            Gunakan PIN ini untuk beralih peran ke Admin penuh dari perangkat kasir atau HP pengurus tanpa login Google berbelit.
          </p>
        </div>
      </div>

      {/* JSON Fast Importer Toggle */}
      <div className="flex justify-between items-center">
        <button
          type="button"
          onClick={() => setShowJsonInput(!showJsonInput)}
          className="text-xs font-bold text-emerald-800 hover:text-emerald-950 flex items-center gap-1.5 cursor-pointer underline"
        >
          <Code className="w-4 h-4" />
          <span>{showJsonInput ? 'Tutup Salin/Tempel JSON' : 'Tempel JSON Konfigurasi dari Firebase Console'}</span>
        </button>
      </div>

      {showJsonInput && (
        <div className="p-4 rounded-xl border border-stone-200 bg-stone-50 space-y-2 animate-fade-in">
          <label className="text-xs font-bold text-stone-800 block">
            Salin seluruh kode `const firebaseConfig = &#123; ... &#125;;` lalu tempel di sini:
          </label>
          <textarea
            rows={4}
            value={jsonInput}
            onChange={(e) => setJsonInput(e.target.value)}
            placeholder='{ "apiKey": "AIzaSy...", "authDomain": "...", "projectId": "..." }'
            className="w-full p-2.5 text-xs font-mono bg-white rounded-lg border border-stone-300 text-stone-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleParseJSON}
              className="px-3.5 py-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold cursor-pointer"
            >
              Terapkan ke Formulir
            </button>
          </div>
        </div>
      )}

      {/* Configuration Input Fields */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Project ID */}
        <div className="space-y-1">
          <label className="text-xs font-bold text-stone-700 flex items-center gap-1">
            <Database className="w-3.5 h-3.5 text-stone-500" />
            <span>Project ID Firebase:</span>
          </label>
          <input
            type="text"
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            disabled={userRole !== 'admin'}
            placeholder="buoyant-surf-czp7b"
            className="w-full px-3 py-2 text-xs font-mono bg-stone-50 rounded-lg border border-stone-300 text-stone-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        {/* Database ID */}
        <div className="space-y-1">
          <label className="text-xs font-bold text-stone-700 flex items-center gap-1">
            <Layers className="w-3.5 h-3.5 text-stone-500" />
            <span>Firestore Database ID:</span>
          </label>
          <input
            type="text"
            value={firestoreDatabaseId}
            onChange={(e) => setFirestoreDatabaseId(e.target.value)}
            disabled={userRole !== 'admin'}
            placeholder={defaultDbId}
            className="w-full px-3 py-2 text-xs font-mono bg-stone-50 rounded-lg border border-stone-300 text-stone-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <p className="text-[10px] text-stone-500">
            Database resmi: <code className="font-mono text-emerald-800">{defaultDbId}</code>
          </p>
        </div>

        {/* Auth Domain */}
        <div className="space-y-1">
          <label className="text-xs font-bold text-stone-700 flex items-center gap-1">
            <Globe className="w-3.5 h-3.5 text-stone-500" />
            <span>Auth Domain:</span>
          </label>
          <input
            type="text"
            value={authDomain}
            onChange={(e) => setAuthDomain(e.target.value)}
            disabled={userRole !== 'admin'}
            placeholder="buoyant-surf-czp7b.firebaseapp.com"
            className="w-full px-3 py-2 text-xs font-mono bg-stone-50 rounded-lg border border-stone-300 text-stone-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        {/* API Key */}
        <div className="space-y-1">
          <label className="text-xs font-bold text-stone-700 flex items-center gap-1">
            <Key className="w-3.5 h-3.5 text-stone-500" />
            <span>Web API Key:</span>
          </label>
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            disabled={userRole !== 'admin'}
            placeholder="AIzaSy..."
            className="w-full px-3 py-2 text-xs font-mono bg-stone-50 rounded-lg border border-stone-300 text-stone-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        {/* Super Admin Email */}
        <div className="space-y-1 md:col-span-2">
          <label className="text-xs font-bold text-stone-700 flex items-center gap-1">
            <Mail className="w-3.5 h-3.5 text-stone-500" />
            <span>Email Super Admin Madrasah:</span>
          </label>
          <input
            type="email"
            value={superAdminEmail}
            onChange={(e) => setSuperAdminEmail(e.target.value)}
            disabled={userRole !== 'admin'}
            placeholder="syaherkhofsoh@gmail.com"
            className="w-full px-3 py-2 text-xs bg-stone-50 rounded-lg border border-stone-300 text-stone-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
      </div>

      {/* Test Result Message Box */}
      {testResult && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-fade-in ${
            testResult.success
              ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
              : 'bg-red-50 border-red-300 text-red-950'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {testResult.success ? (
              <Check className="w-5 h-5 text-emerald-700 flex-shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-5 h-5 text-red-700 flex-shrink-0 mt-0.5" />
            )}
            <div>
              <div className="font-bold">{testResult.message}</div>
              {testResult.success && (
                <div className="text-[11px] text-emerald-800 mt-0.5">
                  Status: Terhubung aktif • Siap kirim & terima data peminjaman realtime.
                </div>
              )}
            </div>
          </div>

          {!testResult.success && (
            <button
              type="button"
              onClick={handleResetToDefault}
              className="px-3 py-1.5 bg-red-800 hover:bg-red-900 text-white rounded-lg text-xs font-bold shadow-xs whitespace-nowrap transition cursor-pointer self-end sm:self-auto"
            >
              Gunakan Default Bawaan
            </button>
          )}
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-stone-100">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleTestConnection}
            disabled={isTesting}
            className="px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-900 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-xs"
          >
            <Database className="w-3.5 h-3.5 text-emerald-400" />
            <span>{isTesting ? 'Menguji Koneksi Cloud...' : 'Uji Koneksi Sekarang'}</span>
          </button>

          {isCustomActive && (
            <button
              type="button"
              onClick={handleResetToDefault}
              disabled={userRole !== 'admin'}
              className="px-3.5 py-2 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Kembalikan ke Default</span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={userRole !== 'admin'}
          className="px-5 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold shadow-md transition flex items-center gap-2 cursor-pointer disabled:opacity-50 active:scale-95"
        >
          {isSaved ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
          <span>{isSaved ? 'Tersimpan!' : 'Simpan & Aktifkan Firebase Madrasah'}</span>
        </button>
      </div>
    </div>
  );
};
