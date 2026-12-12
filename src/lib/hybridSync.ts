import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  where,
  writeBatch,
  limit,
} from 'firebase/firestore';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  auth,
  db,
  handleFirestoreError,
  isBootstrappedAdminEmail,
  isFirebaseConfigured,
  loginWithGoogle,
  logoutUser,
  OperationType,
} from './firebase';
import {
  clearOutboxType,
  getKitabList,
  getPeminjamanList,
  getPengaturan,
  getPendingSyncCount,
  getSantriList,
  getSyncOutbox,
  hasStoredLocalData,
  registerCloudSyncHook,
  saveKitabList,
  savePeminjamanList,
  savePengaturan,
  saveSantriList,
  subscribeOutboxChanges,
  SyncDataType,
} from './storage';
import { updateSyncSnapshot } from './syncStatus';
import { detectLoanChanges } from './notifications';
import {
  getActiveWorkspace,
  getActiveWorkspaceId,
  registerWorkspaceProfile,
  subscribeWorkspaceChanges,
} from './workspaces';
import { Kitab, Peminjaman, PengaturanMadrasah, Santri, WorkspaceProfile } from '../types';
import {
  normalizeKitabSortField,
  normalizeSantriSortField,
  normalizeSortOrder,
  sortKitabList,
  sortSantriList,
} from './sorting';

interface ServerState {
  version: number;
  santri?: Santri[];
  kitab?: Kitab[];
  peminjaman?: Peminjaman[];
  pengaturan?: PengaturanMadrasah | null;
}

const BATCH_CHUNK_SIZE = 400;

let isInitialized = false;
let isApplyingRemote = false;
let isFlushing = false;
let flushEpoch = 0;
let activeWsId = 'default';
let knownServerVersion = -1;
let initialLocalPullDone = false;
let currentFirebaseUser: User | null = null;

let eventSource: EventSource | null = null;
let firestoreUnsubs: Array<() => void> = [];
let localServerReachable = false;
let cloudConnected = false;

const isOnline = () => (typeof navigator === 'undefined' ? true : navigator.onLine);

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  if (!isOnline()) {
    return Promise.reject(new Error('Perangkat offline'));
  }
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error(message));
    }, ms);
    promise.then(
      (val) => {
        window.clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        window.clearTimeout(timer);
        reject(err);
      }
    );
  });
}

const refreshAggregateStatus = (pendingCountOverride?: number) => {
  const pendingCount = pendingCountOverride ?? getPendingSyncCount(activeWsId);
  const online = isOnline();

  let status: 'connected' | 'local-only' | 'syncing' | 'offline' | 'error' = 'local-only';
  if (!online) {
    status = 'offline';
  } else if (isFlushing) {
    status = 'syncing';
  } else if (cloudConnected || localServerReachable) {
    status = 'connected';
  } else {
    status = 'local-only';
  }

  updateSyncSnapshot({
    status,
    cloudConnected,
    localServerConnected: localServerReachable,
    pendingCount,
    cloudUserEmail: currentFirebaseUser?.email || null,
  });
};

// ---------------- SANITIZERS (match firestore.rules strictly) ----------------

const safeStr = (val: unknown, max: number, fallback = ''): string => {
  const s = typeof val === 'string' ? val : val == null ? fallback : String(val);
  const resolved = s.trim().length > 0 ? s : fallback;
  return resolved.slice(0, max);
};

const safeId = (val: unknown): string => {
  const s = safeStr(val, 128).replace(/[^a-zA-Z0-9_-]/g, '-');
  return s || `id-${Date.now()}`;
};

function sanitizeSantri(s: Santri, ownerUid: string): Record<string, unknown> {
  const out: Record<string, unknown> = {
    id: safeId(s.id),
    kk: safeStr(s.kk, 64, '-'),
    nama: safeStr(s.nama, 160, 'SANTRI'),
    kelas: safeStr(s.kelas, 80, '-'),
    kamar: safeStr(s.kamar, 80, '-'),
    status: s.status === 'nonaktif' ? 'nonaktif' : 'aktif',
    tglDaftar: safeStr(s.tglDaftar, 32, new Date().toISOString().split('T')[0]),
    ownerUid,
  };
  if (typeof s.nomor === 'number' && Number.isFinite(s.nomor) && s.nomor >= 0) {
    out.nomor = s.nomor;
  }
  if (typeof s.foto === 'string' && s.foto.trim().length > 0 && s.foto.length <= 150000) {
    out.foto = s.foto.trim();
  }
  return out;
}

function sanitizeKitab(k: Kitab, ownerUid: string): Record<string, unknown> {
  const out: Record<string, unknown> = {
    id: safeId(k.id),
    kode: safeStr(k.kode, 64, 'KTB'),
    nama: safeStr(k.nama, 200, 'Kitab'),
    jilid: safeStr(k.jilid, 64, '-'),
    cetakan: safeStr(k.cetakan, 120, ''),
    kategori: safeStr(k.kategori, 80, 'Umum'),
    totalStok: Math.max(0, Number(k.totalStok) || 0),
    stokTersedia: Math.max(0, Number(k.stokTersedia) || 0),
    ownerUid,
  };
  if (k.namaArab) out.namaArab = safeStr(k.namaArab, 200);
  if (k.rak) out.rak = safeStr(k.rak, 64);
  return out;
}

function sanitizePeminjaman(p: Peminjaman, ownerUid: string): Record<string, unknown> | null {
  const kitabList = Array.isArray(p.kitabList) && p.kitabList.length > 0 ? p.kitabList.slice(0, 20) : null;
  if (!kitabList) return null;

  const out: Record<string, unknown> = {
    id: safeId(p.id),
    kodeTransaksi: safeStr(p.kodeTransaksi, 64, `PJ-${Date.now()}`),
    santriId: safeId(p.santriId),
    santriNama: safeStr(p.santriNama, 160, 'Santri'),
    kitabList: kitabList.map((item) => ({
      kitabId: safeId(item.kitabId),
      kode: safeStr(item.kode, 64),
      nama: safeStr(item.nama, 200),
      jilid: safeStr(item.jilid, 64),
      cetakan: safeStr(item.cetakan, 120),
    })),
    tglPinjam: safeStr(p.tglPinjam, 32, new Date().toISOString().split('T')[0]),
    tglJatuhTempo: safeStr(p.tglJatuhTempo, 32, new Date().toISOString().split('T')[0]),
    status: p.status === 'kembali' || p.status === 'terlambat' ? p.status : 'dipinjam',
    dendaTazir: Math.max(0, Number(p.dendaTazir) || 0),
    petugas: safeStr(p.petugas, 120, 'Petugas'),
    ownerUid,
  };
  if (p.santriKk) out.santriKk = safeStr(p.santriKk, 64);
  if (p.santriKelas) out.santriKelas = safeStr(p.santriKelas, 80);
  if (p.santriKamar) out.santriKamar = safeStr(p.santriKamar, 80);
  if (p.tglKembali) out.tglKembali = safeStr(p.tglKembali, 32);
  if (p.catatan) out.catatan = safeStr(p.catatan, 500);
  if (p.poinTazir) out.poinTazir = safeStr(p.poinTazir, 300);
  if (p.statusDenda === 'lunas' || p.statusDenda === 'belum' || p.statusDenda === 'bebas') {
    out.statusDenda = p.statusDenda;
  }
  if (p.shiftNama) out.shiftNama = safeStr(p.shiftNama, 120);
  return out;
}

function sanitizePengaturan(cfg: PengaturanMadrasah, ownerUid: string): Record<string, unknown> {
  const out: Record<string, unknown> = {
    namaMadrasah: safeStr(cfg.namaMadrasah, 160, 'MAKTABAH LBM MHMTQ'),
    pesantren: safeStr(cfg.pesantren, 160, 'Pondok Pesantren Hidayatul Mubtadiat Fi Tahfidzi Wal Qiroat'),
    lamaPinjamHari: Math.min(365, Math.max(1, Number(cfg.lamaPinjamHari) || 7)),
    maxPinjamBuku: Math.min(50, Math.max(1, Number(cfg.maxPinjamBuku) || 3)),
    dendaPerHari: Math.max(0, Number(cfg.dendaPerHari) || 0),
    formatStruk: cfg.formatStruk === '80mm' || cfg.formatStruk === 'a5' ? cfg.formatStruk : '58mm',
    ownerUid,
  };
  if (cfg.subJudul) out.subJudul = safeStr(cfg.subJudul, 200);
  if (cfg.subjudul) out.subjudul = safeStr(cfg.subjudul, 200);
  if (cfg.alamat) out.alamat = safeStr(cfg.alamat, 300);
  if (cfg.telepon) out.telepon = safeStr(cfg.telepon, 64);
  if (cfg.logoUrl && cfg.logoUrl.length <= 350000) out.logoUrl = cfg.logoUrl;
  if (cfg.namaPetugas) out.namaPetugas = safeStr(cfg.namaPetugas, 120);
  if (cfg.sanksiTazir) out.sanksiTazir = safeStr(cfg.sanksiTazir, 300);
  if (cfg.receiptPaperSize === '58mm' || cfg.receiptPaperSize === '80mm' || cfg.receiptPaperSize === 'a5') {
    out.receiptPaperSize = cfg.receiptPaperSize;
  }
  if (
    cfg.formatLabelKitab === 'a4-grid' ||
    cfg.formatLabelKitab === 'tj-103' ||
    cfg.formatLabelKitab === 'thermal-50x30' ||
    cfg.formatLabelKitab === 'thermal-40x30' ||
    cfg.formatLabelKitab === 'thermal-60x40' ||
    cfg.formatLabelKitab === 'thermal-58mm'
  ) {
    out.formatLabelKitab = cfg.formatLabelKitab;
  }
  out.sortKitabField = normalizeKitabSortField(cfg.sortKitabField);
  out.sortKitabOrder = normalizeSortOrder(cfg.sortKitabOrder);
  out.sortSantriField = normalizeSantriSortField(cfg.sortSantriField);
  out.sortSantriOrder = normalizeSortOrder(cfg.sortSantriOrder);
  out.tampilkanFotoKartu = cfg.tampilkanFotoKartu !== false;
  out.tampilkanFotoAplikasi = cfg.tampilkanFotoAplikasi !== false;
  if (typeof cfg.autoPrintReceipt === 'boolean') out.autoPrintReceipt = cfg.autoPrintReceipt;
  if (cfg.pesanKakiStruk) out.pesanKakiStruk = safeStr(cfg.pesanKakiStruk, 300);
  if (Array.isArray(cfg.daftarShift)) out.daftarShift = cfg.daftarShift.slice(0, 30);
  if (Array.isArray(cfg.daftarKasir)) out.daftarKasir = cfg.daftarKasir.slice(0, 50);
  if (cfg.pinAdmin) out.pinAdmin = safeStr(cfg.pinAdmin, 16);
  if (cfg.pinPengurus) out.pinPengurus = safeStr(cfg.pinPengurus, 16);
  return out;
}

// ---------------- LOCAL EXPRESS SERVER SYNC ----------------

function isServerEmpty(state: ServerState): boolean {
  return (
    (state.santri?.length ?? 0) === 0 &&
    (state.kitab?.length ?? 0) === 0 &&
    (state.peminjaman?.length ?? 0) === 0 &&
    !state.pengaturan
  );
}

async function putDataToLocalServer(workspaceId: string, type: SyncDataType, data: unknown): Promise<boolean> {
  if (!isOnline()) return false;
  try {
    const res = await fetch(`/api/data/${type}?workspace=${encodeURIComponent(workspaceId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) return false;
    const json = await res.json();
    if (workspaceId === activeWsId) {
      knownServerVersion = json.version;
    }
    localServerReachable = true;
    return true;
  } catch {
    localServerReachable = false;
    return false;
  }
}

async function seedLocalServer(workspaceId: string): Promise<boolean> {
  if (!hasStoredLocalData(workspaceId)) return false;
  try {
    const res = await fetch(`/api/seed?workspace=${encodeURIComponent(workspaceId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        santri: getSantriList(),
        kitab: getKitabList(),
        peminjaman: getPeminjamanList(),
        pengaturan: getPengaturan(),
      }),
    });
    if (!res.ok) return false;
    knownServerVersion = (await res.json()).version;
    return true;
  } catch {
    return false;
  }
}

function applyServerState(state: ServerState): void {
  const outbox = getSyncOutbox(activeWsId);
  isApplyingRemote = true;
  try {
    // Preserve un-synced local outbox edits so offline changes aren't overwritten before upload!
    if (Array.isArray(state.santri) && !outbox.dirty.santri) {
      saveSantriList(state.santri, true);
    }
    if (Array.isArray(state.kitab) && !outbox.dirty.kitab) {
      saveKitabList(state.kitab, true);
    }
    if (Array.isArray(state.peminjaman) && !outbox.dirty.peminjaman) {
      if (initialLocalPullDone) {
        const changes = detectLoanChanges(getPeminjamanList(), state.peminjaman);
        if (changes.length > 0) {
          window.dispatchEvent(new CustomEvent('maktabah:loan-change', { detail: changes }));
        }
      }
      savePeminjamanList(state.peminjaman, true);
    }
    if (state.pengaturan && !outbox.dirty.pengaturan) {
      savePengaturan(state.pengaturan, true);
    }
  } finally {
    isApplyingRemote = false;
  }
}

async function pullLocalServerState(workspaceId: string): Promise<void> {
  if (!isOnline()) return;
  try {
    const res = await fetch(`/api/state?workspace=${encodeURIComponent(workspaceId)}`, { cache: 'no-store' });
    const ct = res.headers.get('content-type') || '';
    if (!res.ok || !ct.includes('application/json')) return;
    localServerReachable = true;
    const state: ServerState = await res.json();
    if (workspaceId !== activeWsId) return;

    if (isServerEmpty(state)) {
      const seeded = await seedLocalServer(workspaceId);
      if (!seeded) knownServerVersion = state.version;
      initialLocalPullDone = true;
      refreshAggregateStatus();
      return;
    }

    if (state.version === knownServerVersion) {
      initialLocalPullDone = true;
      refreshAggregateStatus();
      return;
    }

    applyServerState(state);
    knownServerVersion = state.version;
    initialLocalPullDone = true;
    refreshAggregateStatus();
  } catch {
    localServerReachable = false;
    refreshAggregateStatus();
  }
}

async function hasLocalApiServer(): Promise<boolean> {
  if (!isOnline()) return false;
  try {
    const res = await fetch('/api/health', { cache: 'no-store' });
    const ct = res.headers.get('content-type') || '';
    if (!res.ok || !ct.includes('application/json')) return false;
    const data = await res.json();
    return Boolean(data?.ok);
  } catch {
    return false;
  }
}

function connectLocalServerSSE(workspaceId: string): void {
  if (eventSource) {
    eventSource.close();
    eventSource = null;
  }
  knownServerVersion = -1;
  initialLocalPullDone = false;

  void hasLocalApiServer().then((available) => {
    if (!available || workspaceId !== activeWsId) {
      localServerReachable = false;
      refreshAggregateStatus();
      return;
    }

    if (typeof EventSource === 'undefined') {
      void pullLocalServerState(workspaceId);
      return;
    }

    const es = new EventSource(`/api/events?workspace=${encodeURIComponent(workspaceId)}`);
    es.addEventListener('open', () => {
      localServerReachable = true;
      void pullLocalServerState(workspaceId);
    });
    es.addEventListener('changed', () => {
      void pullLocalServerState(workspaceId);
    });
    es.onerror = () => {
      localServerReachable = false;
      refreshAggregateStatus();
    };
    eventSource = es;
    void pullLocalServerState(workspaceId);
  });
}

// ---------------- CLOUD FIRESTORE SYNC ----------------

function isFirestorePermissionError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes('permission-denied') || msg.includes('Missing or insufficient permissions');
}

async function ensureCloudWorkspaceDoc(workspaceId: string, user: User): Promise<void> {
  const wsRef = doc(db, 'workspaces', workspaceId);
  const wsProfile = getActiveWorkspace();
  const path = `workspaces/${workspaceId}`;
  try {
    const snap = await getDoc(wsRef);
    if (!snap.exists()) {
      await setDoc(wsRef, {
        id: workspaceId,
        name: wsProfile.name.slice(0, 120),
        description: (wsProfile.description || '').slice(0, 300),
        ownerUid: user.uid,
        ownerEmail: user.email || '',
        memberEmails: user.email ? [user.email.toLowerCase()] : [],
        createdAt: wsProfile.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    }
  } catch (err) {
    if (isFirestorePermissionError(err)) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
    throw err;
  }
}

async function syncUserWorkspacesFromCloud(user: User): Promise<void> {
  try {
    const wsCol = collection(db, 'workspaces');
    const q = isBootstrappedAdminEmail(user.email)
      ? query(wsCol, limit(50))
      : query(wsCol, where('ownerUid', '==', user.uid), limit(50));
    const snap = await getDocs(q);
    snap.forEach((docSnap) => {
      const data = docSnap.data() as WorkspaceProfile;
      if (data?.id && data?.name) {
        registerWorkspaceProfile({
          id: data.id,
          name: data.name,
          description: data.description,
          createdAt: data.createdAt || new Date().toISOString(),
          updatedAt: data.updatedAt,
        });
      }
    });
  } catch (err) {
    console.warn('[hybridSync] workspace list sync note:', err);
  }
}

async function commitBatchedOps(
  ops: Array<{ kind: 'set'; ref: ReturnType<typeof doc>; data: Record<string, unknown> } | { kind: 'delete'; ref: ReturnType<typeof doc> }>,
  path: string
): Promise<void> {
  for (let i = 0; i < ops.length; i += BATCH_CHUNK_SIZE) {
    const slice = ops.slice(i, i + BATCH_CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const op of slice) {
      if (op.kind === 'set') {
        batch.set(op.ref, op.data);
      } else {
        batch.delete(op.ref);
      }
    }
    try {
      await batch.commit();
    } catch (err) {
      if (isFirestorePermissionError(err)) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
      throw err;
    }
  }
}

async function pushTypeToFirestore(
  workspaceId: string,
  type: SyncDataType,
  user: User,
  deletedIds: string[] = []
): Promise<void> {
  const basePath = `workspaces/${workspaceId}/${type}`;
  if (type === 'pengaturan') {
    const data = sanitizePengaturan(getPengaturan(), user.uid);
    try {
      await setDoc(doc(db, 'workspaces', workspaceId, 'pengaturan', 'global'), data);
    } catch (err) {
      if (isFirestorePermissionError(err)) {
        handleFirestoreError(err, OperationType.WRITE, `${basePath}/global`);
      }
      throw err;
    }
    return;
  }

  const ops: Array<
    | { kind: 'set'; ref: ReturnType<typeof doc>; data: Record<string, unknown> }
    | { kind: 'delete'; ref: ReturnType<typeof doc> }
  > = [];

  for (const delId of deletedIds) {
    const safeDelId = safeId(delId);
    ops.push({ kind: 'delete', ref: doc(db, 'workspaces', workspaceId, type, safeDelId) });
  }

  if (type === 'santri') {
    for (const item of getSantriList()) {
      const sanitized = sanitizeSantri(item, user.uid);
      ops.push({ kind: 'set', ref: doc(db, 'workspaces', workspaceId, 'santri', String(sanitized.id)), data: sanitized });
    }
  } else if (type === 'kitab') {
    for (const item of getKitabList()) {
      const sanitized = sanitizeKitab(item, user.uid);
      ops.push({ kind: 'set', ref: doc(db, 'workspaces', workspaceId, 'kitab', String(sanitized.id)), data: sanitized });
    }
  } else if (type === 'peminjaman') {
    for (const item of getPeminjamanList()) {
      const sanitized = sanitizePeminjaman(item, user.uid);
      if (sanitized) {
        ops.push({
          kind: 'set',
          ref: doc(db, 'workspaces', workspaceId, 'peminjaman', String(sanitized.id)),
          data: sanitized,
        });
      }
    }
  }

  if (ops.length > 0) {
    await commitBatchedOps(ops, basePath);
  }
}

function clearFirestoreListeners(): void {
  firestoreUnsubs.forEach((u) => {
    try {
      u();
    } catch {
      // ignore
    }
  });
  firestoreUnsubs = [];
  cloudConnected = false;
}

async function attachFirestoreSync(workspaceId: string, user: User): Promise<void> {
  clearFirestoreListeners();
  if (!isFirebaseConfigured() || !isOnline()) {
    refreshAggregateStatus();
    return;
  }

  try {
    await ensureCloudWorkspaceDoc(workspaceId, user);
    await syncUserWorkspacesFromCloud(user);
    await flushPendingSync();

    // Seed cloud once if workspace collections are completely empty and local has data
    const santriSnap = await getDocs(query(collection(db, 'workspaces', workspaceId, 'santri'), limit(1)));
    const kitabSnap = await getDocs(query(collection(db, 'workspaces', workspaceId, 'kitab'), limit(1)));
    if (santriSnap.empty && kitabSnap.empty && hasStoredLocalData(workspaceId)) {
      await pushTypeToFirestore(workspaceId, 'santri', user);
      await pushTypeToFirestore(workspaceId, 'kitab', user);
      await pushTypeToFirestore(workspaceId, 'peminjaman', user);
      await pushTypeToFirestore(workspaceId, 'pengaturan', user);
    }

    const santriPath = `workspaces/${workspaceId}/santri`;
    firestoreUnsubs.push(
      onSnapshot(
        query(collection(db, santriPath), limit(2000)),
        (snapshot) => {
          if (workspaceId !== activeWsId) return;
          cloudConnected = true;
          if (!getSyncOutbox(workspaceId).dirty.santri && (!snapshot.empty || workspaceId !== 'default')) {
            isApplyingRemote = true;
            try {
              const items: Santri[] = [];
              snapshot.forEach((d) => items.push(d.data() as Santri));
              const cfg = getPengaturan();
              saveSantriList(
                sortSantriList(
                  items,
                  normalizeSantriSortField(cfg.sortSantriField),
                  normalizeSortOrder(cfg.sortSantriOrder)
                ),
                true
              );
            } finally {
              isApplyingRemote = false;
            }
          }
          refreshAggregateStatus();
        },
        (error) => {
          cloudConnected = false;
          refreshAggregateStatus();
          if (isFirestorePermissionError(error)) {
            console.warn('[cloudSync] Santri listener permission notice:', error.message);
          }
        }
      )
    );

    const kitabPath = `workspaces/${workspaceId}/kitab`;
    firestoreUnsubs.push(
      onSnapshot(
        query(collection(db, kitabPath), limit(2000)),
        (snapshot) => {
          if (workspaceId !== activeWsId) return;
          cloudConnected = true;
          if (!getSyncOutbox(workspaceId).dirty.kitab && (!snapshot.empty || workspaceId !== 'default')) {
            isApplyingRemote = true;
            try {
              const items: Kitab[] = [];
              snapshot.forEach((d) => items.push(d.data() as Kitab));
              const cfg = getPengaturan();
              saveKitabList(
                sortKitabList(
                  items,
                  normalizeKitabSortField(cfg.sortKitabField),
                  normalizeSortOrder(cfg.sortKitabOrder)
                ),
                true
              );
            } finally {
              isApplyingRemote = false;
            }
          }
          refreshAggregateStatus();
        },
        (error) => {
          cloudConnected = false;
          refreshAggregateStatus();
          if (isFirestorePermissionError(error)) {
            console.warn('[cloudSync] Kitab listener permission notice:', error.message);
          }
        }
      )
    );

    const peminjamanPath = `workspaces/${workspaceId}/peminjaman`;
    firestoreUnsubs.push(
      onSnapshot(
        query(collection(db, peminjamanPath), limit(2000)),
        (snapshot) => {
          if (workspaceId !== activeWsId) return;
          cloudConnected = true;
          if (!getSyncOutbox(workspaceId).dirty.peminjaman) {
            isApplyingRemote = true;
            try {
              const items: Peminjaman[] = [];
              snapshot.forEach((d) => items.push(d.data() as Peminjaman));
              items.sort((a, b) => new Date(b.tglPinjam).getTime() - new Date(a.tglPinjam).getTime());
              if (items.length > 0 || workspaceId !== 'default') {
                const changes = detectLoanChanges(getPeminjamanList(), items);
                if (changes.length > 0) {
                  window.dispatchEvent(new CustomEvent('maktabah:loan-change', { detail: changes }));
                }
                savePeminjamanList(items, true);
              }
            } finally {
              isApplyingRemote = false;
            }
          }
          refreshAggregateStatus();
        },
        (error) => {
          cloudConnected = false;
          refreshAggregateStatus();
          if (isFirestorePermissionError(error)) {
            console.warn('[cloudSync] Peminjaman listener permission notice:', error.message);
          }
        }
      )
    );

    const configRef = doc(db, 'workspaces', workspaceId, 'pengaturan', 'global');
    firestoreUnsubs.push(
      onSnapshot(
        configRef,
        (docSnap) => {
          if (workspaceId !== activeWsId) return;
          cloudConnected = true;
          if (docSnap.exists() && !getSyncOutbox(workspaceId).dirty.pengaturan) {
            isApplyingRemote = true;
            try {
              savePengaturan(docSnap.data() as PengaturanMadrasah, true);
            } finally {
              isApplyingRemote = false;
            }
          }
          refreshAggregateStatus();
        },
        (error) => {
          cloudConnected = false;
          refreshAggregateStatus();
          if (isFirestorePermissionError(error)) {
            console.warn('[cloudSync] Pengaturan listener permission notice:', error.message);
          }
        }
      )
    );

    cloudConnected = true;
    refreshAggregateStatus();
  } catch (err) {
    console.warn('[hybridSync] Cloud attach failed, continuing local-first:', err);
    cloudConnected = false;
    refreshAggregateStatus();
  }
}

// ---------------- FLUSH OFFLINE OUTBOX WHEN ONLINE ----------------

export async function flushPendingSync(): Promise<void> {
  if (!isOnline()) {
    isFlushing = false;
    refreshAggregateStatus();
    return;
  }
  if (isFlushing) return;

  const wsId = activeWsId;
  const outbox = getSyncOutbox(wsId);
  const hasAny =
    outbox.dirty.santri ||
    outbox.dirty.kitab ||
    outbox.dirty.peminjaman ||
    outbox.dirty.pengaturan ||
    outbox.deleted.santri.length > 0 ||
    outbox.deleted.kitab.length > 0 ||
    outbox.deleted.peminjaman.length > 0;

  if (!hasAny) {
    await pullLocalServerState(wsId);
    refreshAggregateStatus();
    return;
  }

  const myEpoch = flushEpoch;
  isFlushing = true;
  refreshAggregateStatus();

  try {
    const types: SyncDataType[] = ['pengaturan', 'santri', 'kitab', 'peminjaman'];
    for (const type of types) {
      if (!isOnline() || myEpoch !== flushEpoch) break;

      const needsType =
        outbox.dirty[type] || (type !== 'pengaturan' && outbox.deleted[type].length > 0);
      if (!needsType) continue;

      const payload =
        type === 'pengaturan'
          ? getPengaturan()
          : type === 'santri'
          ? getSantriList()
          : type === 'kitab'
          ? getKitabList()
          : getPeminjamanList();

      // 1. Push to local Express server if reachable
      const localOk = await putDataToLocalServer(wsId, type, payload);

      // 2. Push to Cloud Firestore if authenticated (bounded timeout so offline IndexedDB never hangs spinner)
      let cloudOk = false;
      if (currentFirebaseUser && isFirebaseConfigured() && isOnline() && myEpoch === flushEpoch) {
        try {
          await withTimeout(
            ensureCloudWorkspaceDoc(wsId, currentFirebaseUser),
            10000,
            'Timeout koneksi cloud saat sinkronisasi'
          );
          const deletedIds = type === 'pengaturan' ? [] : outbox.deleted[type];
          await withTimeout(
            pushTypeToFirestore(wsId, type, currentFirebaseUser, deletedIds),
            12000,
            'Timeout menyimpan data ke cloud'
          );
          cloudConnected = true;
          cloudOk = true;
        } catch (err) {
          console.warn(`[hybridSync] Firestore flush failed for ${type}:`, err);
          cloudConnected = false;
        }
      }

      // Clear outbox when synced to Cloud (or to Local Server if Cloud isn't linked yet)
      const cloudRequired = Boolean(currentFirebaseUser && isFirebaseConfigured());
      if (myEpoch === flushEpoch && (cloudOk || (!cloudRequired && localOk))) {
        clearOutboxType(type, wsId);
      }
    }
  } finally {
    if (myEpoch === flushEpoch) {
      isFlushing = false;
    }
    refreshAggregateStatus();
  }
}

export async function connectCloudWithGoogle(): Promise<boolean> {
  const user = await loginWithGoogle();
  if (!user) return false;
  if (auth.currentUser) {
    currentFirebaseUser = auth.currentUser;
    await attachFirestoreSync(activeWsId, auth.currentUser);
  }
  return true;
}

export async function disconnectCloudGoogle(): Promise<void> {
  clearFirestoreListeners();
  currentFirebaseUser = null;
  await logoutUser();
  refreshAggregateStatus();
}

export async function addWorkspaceMemberEmail(email: string): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !currentFirebaseUser) return;
  const wsRef = doc(db, 'workspaces', activeWsId);
  const path = `workspaces/${activeWsId}`;
  try {
    const snap = await getDoc(wsRef);
    const existingEmails: string[] = snap.exists() && Array.isArray(snap.data().memberEmails)
      ? snap.data().memberEmails
      : [];
    if (!existingEmails.includes(cleanEmail)) {
      await setDoc(
        wsRef,
        {
          memberEmails: [...existingEmails, cleanEmail].slice(0, 25),
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// ---------------- LIFECYCLE INITIALIZER ----------------

export function initializeHybridSync(): () => void {
  if (isInitialized) return () => {};
  isInitialized = true;
  activeWsId = getActiveWorkspaceId();

  const unsubs: Array<() => void> = [];

  // Keep pending outbox badge updated
  unsubs.push(
    subscribeOutboxChanges((count) => {
      refreshAggregateStatus(count);
    })
  );

  // Immediately push local saves when online (and flush queue on reconnect)
  unsubs.push(
    registerCloudSyncHook(() => {
      if (isApplyingRemote) return;
      if (isOnline()) {
        void flushPendingSync();
      } else {
        refreshAggregateStatus();
      }
    })
  );

  // Auto-sync immediately when internet returns or tab regains focus
  const handleOnline = () => {
    refreshAggregateStatus();
    connectLocalServerSSE(activeWsId);
    if (currentFirebaseUser && isFirebaseConfigured()) {
      void attachFirestoreSync(activeWsId, currentFirebaseUser);
    }
    void flushPendingSync();
  };
  const handleOffline = () => {
    flushEpoch += 1;
    isFlushing = false;
    cloudConnected = false;
    localServerReachable = false;
    refreshAggregateStatus();
  };
  const handleResumeOnline = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    if (isOnline() && getPendingSyncCount(activeWsId) > 0) {
      void flushPendingSync();
    } else {
      refreshAggregateStatus();
    }
  };
  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);
  window.addEventListener('focus', handleResumeOnline);
  document.addEventListener('visibilitychange', handleResumeOnline);
  unsubs.push(() => {
    window.removeEventListener('online', handleOnline);
    window.removeEventListener('offline', handleOffline);
    window.removeEventListener('focus', handleResumeOnline);
    document.removeEventListener('visibilitychange', handleResumeOnline);
  });

  // React to workspace switches ("Aplikasi Baru / Database Baru")
  unsubs.push(
    subscribeWorkspaceChanges((nextWsId) => {
      activeWsId = nextWsId;
      connectLocalServerSSE(nextWsId);
      if (currentFirebaseUser && isFirebaseConfigured() && isOnline()) {
        void attachFirestoreSync(nextWsId, currentFirebaseUser);
      } else {
        refreshAggregateStatus();
      }
    })
  );

  // Subscribe to Firebase Auth session (persists across reloads & offline sessions)
  if (isFirebaseConfigured()) {
    unsubs.push(
      onAuthStateChanged(auth, (user) => {
        currentFirebaseUser = user;
        if (user && isOnline()) {
          void attachFirestoreSync(activeWsId, user);
        } else {
          clearFirestoreListeners();
          refreshAggregateStatus();
        }
      })
    );
  }

  // Periodic retry while online if offline outbox still has pending mutations
  const retryTimer = window.setInterval(() => {
    if (isOnline() && getPendingSyncCount(activeWsId) > 0 && !isFlushing) {
      void flushPendingSync();
    }
  }, 15000);
  unsubs.push(() => window.clearInterval(retryTimer));

  // Initial local server connection
  connectLocalServerSSE(activeWsId);
  refreshAggregateStatus();

  return () => {
    unsubs.forEach((u) => u());
    if (eventSource) {
      eventSource.close();
      eventSource = null;
    }
    clearFirestoreListeners();
    isInitialized = false;
  };
}
