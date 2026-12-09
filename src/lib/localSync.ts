import {
  getSantriList,
  getKitabList,
  getPeminjamanList,
  getPengaturan,
  saveSantriList,
  saveKitabList,
  savePeminjamanList,
  savePengaturan,
  registerCloudSyncHook,
  hasStoredLocalData,
} from './storage';
import { setSyncStatus } from './syncStatus';
import { detectLoanChanges } from './notifications';
import { Santri, Kitab, Peminjaman, PengaturanMadrasah } from '../types';

type DataType = 'santri' | 'kitab' | 'peminjaman' | 'pengaturan';

interface ServerState {
  version: number;
  santri?: Santri[];
  kitab?: Kitab[];
  peminjaman?: Peminjaman[];
  pengaturan?: PengaturanMadrasah | null;
}

let isSyncInitialized = false;
let isApplyingRemote = false;
let knownVersion = -1;
let initialPullDone = false;
let pushChain: Promise<void> = Promise.resolve();
// Hold outgoing changes until the first server read completes, so a stale
// local list cannot overwrite data that already exists on the server.
let syncReady: Promise<void> = Promise.resolve();

function isServerEmpty(state: ServerState): boolean {
  return (
    (state.santri?.length ?? 0) === 0 &&
    (state.kitab?.length ?? 0) === 0 &&
    (state.peminjaman?.length ?? 0) === 0 &&
    !state.pengaturan
  );
}

async function putData(type: DataType, data: unknown): Promise<void> {
  const res = await fetch(`/api/data/${type}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    throw new Error(`PUT /api/data/${type} failed (HTTP ${res.status})`);
  }
  knownVersion = (await res.json()).version;
}

function pushToServer(type: DataType, data: unknown): void {
  if (isApplyingRemote) return;
  pushChain = pushChain.then(() => syncReady).then(() => putData(type, data)).catch((err) => {
    console.warn('[localSync] push failed:', err);
    setSyncStatus(navigator.onLine ? 'error' : 'offline');
  });
}

async function seedServer(): Promise<boolean> {
  if (!hasStoredLocalData()) return false;

  const res = await fetch('/api/seed', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      santri: getSantriList(),
      kitab: getKitabList(),
      peminjaman: getPeminjamanList(),
      pengaturan: getPengaturan(),
    }),
  });

  if (res.status === 409) return false;
  if (!res.ok) {
    throw new Error(`PUT /api/seed failed (HTTP ${res.status})`);
  }
  knownVersion = (await res.json()).version;
  return true;
}

function applyServerState(state: ServerState): void {
  isApplyingRemote = true;
  try {
    if (Array.isArray(state.santri)) saveSantriList(state.santri);
    if (Array.isArray(state.kitab)) saveKitabList(state.kitab);
    if (Array.isArray(state.peminjaman)) {
      if (initialPullDone) {
        const changes = detectLoanChanges(getPeminjamanList(), state.peminjaman);
        if (changes.length > 0) {
          window.dispatchEvent(new CustomEvent('maktabah:loan-change', { detail: changes }));
        }
      }
      savePeminjamanList(state.peminjaman);
    }
    if (state.pengaturan) savePengaturan(state.pengaturan);
  } finally {
    isApplyingRemote = false;
  }
}

async function pullState(): Promise<void> {
  try {
    const res = await fetch('/api/state', { cache: 'no-store' });
    if (!res.ok) {
      throw new Error(`GET /api/state failed (HTTP ${res.status})`);
    }
    const state: ServerState = await res.json();

    if (isServerEmpty(state)) {
      const seeded = await seedServer();
      if (!seeded) {
        knownVersion = state.version;
      }
      initialPullDone = true;
      setSyncStatus('connected');
      return;
    }

    if (state.version === knownVersion) {
      initialPullDone = true;
      setSyncStatus('connected');
      return;
    }

    applyServerState(state);
    knownVersion = state.version;
    initialPullDone = true;
    setSyncStatus('connected');
  } catch (err) {
    console.warn('[localSync] server unreachable:', err);
    setSyncStatus(navigator.onLine ? 'error' : 'offline');
  }
}

/**
 * Initialize realtime sync with the local Express server (SSE + JSON storage).
 * Drop-in replacement for initializeCloudSync() when running without Firebase.
 */
export function initializeLocalSync(): () => void {
  if (isSyncInitialized) return () => {};
  isSyncInitialized = true;

  setSyncStatus('syncing');

  const unregister = registerCloudSyncHook((type, data) => {
    pushToServer(type, data);
  });

  const events = new EventSource('/api/events');

  events.addEventListener('open', () => {
    setSyncStatus('connected');
    void pullState();
  });

  events.addEventListener('changed', () => {
    void pullState();
  });

  events.onerror = () => {
    setSyncStatus(navigator.onLine ? 'error' : 'offline');
  };

  syncReady = pullState();

  return () => {
    events.close();
    unregister();
    isSyncInitialized = false;
  };
}
