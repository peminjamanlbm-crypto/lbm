import {
  collection,
  doc,
  onSnapshot,
  setDoc,
  writeBatch,
  getDocs,
  getDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from './firebase';
import {
  getSantriList,
  saveSantriList,
  getKitabList,
  saveKitabList,
  getPeminjamanList,
  savePeminjamanList,
  getPengaturan,
  savePengaturan,
  registerCloudSyncHook,
} from './storage';
import { Santri, Kitab, Peminjaman, PengaturanMadrasah, AuthUser, UserRole } from '../types';

let isSyncInitialized = false;
let isApplyingRemoteChange = false;

// Connectivity state listeners
export type SyncStatus = 'connected' | 'offline' | 'syncing' | 'error';
type SyncStatusCallback = (status: SyncStatus, lastSyncTime?: Date) => void;
const syncStatusListeners: Set<SyncStatusCallback> = new Set();
// Default to connected if browser is online
let currentSyncStatus: SyncStatus = typeof navigator !== 'undefined' && navigator.onLine ? 'connected' : 'offline';
let lastSyncTimestamp: Date | undefined = typeof navigator !== 'undefined' && navigator.onLine ? new Date() : undefined;

export const subscribeSyncStatus = (callback: SyncStatusCallback) => {
  syncStatusListeners.add(callback);
  callback(currentSyncStatus, lastSyncTimestamp);
  return () => {
    syncStatusListeners.delete(callback);
  };
};

const notifySyncStatus = (status: SyncStatus) => {
  currentSyncStatus = status;
  if (status === 'connected') {
    lastSyncTimestamp = new Date();
  }
  syncStatusListeners.forEach((cb) => cb(status, lastSyncTimestamp));
};

// Allows the active sync engine (cloud or local server) to report its status
export const setSyncStatus = (status: SyncStatus) => notifySyncStatus(status);

// Register hook to automatically upload local changes to cloud
const registerFirestoreSyncHook = () =>
  registerCloudSyncHook(async (type, data) => {
    if (isApplyingRemoteChange) return;
    try {
      if (type === 'pengaturan') {
        await pushPengaturanToCloud(data);
      } else if (type === 'santri') {
        const list = data as Santri[];
        for (const s of list) {
          await pushSantriToCloud(s);
        }
      } else if (type === 'kitab') {
        const list = data as Kitab[];
        for (const k of list) {
          await pushKitabToCloud(k);
        }
      } else if (type === 'peminjaman') {
        const list = data as Peminjaman[];
        for (const p of list) {
          await pushPeminjamanToCloud(p);
        }
      }
    } catch (err) {
      console.warn('Background sync error (will sync when online):', err);
    }
  });

// Monitor online / offline network events
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    notifySyncStatus('syncing');
  });
  window.addEventListener('offline', () => {
    notifySyncStatus('offline');
  });
}

/**
 * Initialize 2-Way Real-time Firestore Sync with Automatic Offline Buffer
 */
export function initializeCloudSync(): () => void {
  if (isSyncInitialized) return () => {};
  isSyncInitialized = true;

  notifySyncStatus('syncing');

  const unsubs: (() => void)[] = [];

  try {
    // Upload local changes to Firestore while this mode is active
    unsubs.push(registerFirestoreSyncHook());

    // 1. Initial Seed to Cloud if Firestore is fresh
    checkAndSeedInitialData().catch((err) => {
      console.warn('Initial seed check note:', err);
    });

    // 2. Listen to Santri collection
    const santriCol = collection(db, 'santri');
    const unsubSantri = onSnapshot(
      santriCol,
      (snapshot) => {
        if (!snapshot.empty) {
          isApplyingRemoteChange = true;
          const remoteSantri: Santri[] = [];
          snapshot.forEach((docSnap) => {
            remoteSantri.push(docSnap.data() as Santri);
          });
          remoteSantri.sort((a, b) => (a.nomor || 0) - (b.nomor || 0));
          saveSantriList(remoteSantri);
          isApplyingRemoteChange = false;
        }
        notifySyncStatus('connected');
      },
      (error) => {
        console.warn('Firestore Santri snapshot note (will use local cache if offline):', error);
        notifySyncStatus(navigator.onLine ? 'connected' : 'offline');
      }
    );
    unsubs.push(unsubSantri);

    // 3. Listen to Kitab collection
    const kitabCol = collection(db, 'kitab');
    const unsubKitab = onSnapshot(
      kitabCol,
      (snapshot) => {
        if (!snapshot.empty) {
          isApplyingRemoteChange = true;
          const remoteKitab: Kitab[] = [];
          snapshot.forEach((docSnap) => {
            remoteKitab.push(docSnap.data() as Kitab);
          });
          remoteKitab.sort((a, b) => a.kode.localeCompare(b.kode));
          saveKitabList(remoteKitab);
          isApplyingRemoteChange = false;
        }
        notifySyncStatus('connected');
      },
      (error) => {
        console.warn('Firestore Kitab snapshot note:', error);
        notifySyncStatus(navigator.onLine ? 'connected' : 'offline');
      }
    );
    unsubs.push(unsubKitab);

    // 4. Listen to Peminjaman collection
    const peminjamanCol = collection(db, 'peminjaman');
    const unsubPeminjaman = onSnapshot(
      peminjamanCol,
      (snapshot) => {
        if (!snapshot.empty) {
          isApplyingRemoteChange = true;
          const remotePeminjaman: Peminjaman[] = [];
          snapshot.forEach((docSnap) => {
            remotePeminjaman.push(docSnap.data() as Peminjaman);
          });
          remotePeminjaman.sort((a, b) => new Date(b.tglPinjam).getTime() - new Date(a.tglPinjam).getTime());
          savePeminjamanList(remotePeminjaman);
          isApplyingRemoteChange = false;
        }
        notifySyncStatus('connected');
      },
      (error) => {
        console.warn('Firestore Peminjaman snapshot note:', error);
        notifySyncStatus(navigator.onLine ? 'connected' : 'offline');
      }
    );
    unsubs.push(unsubPeminjaman);

    // 5. Listen to Pengaturan
    const configDocRef = doc(db, 'pengaturan', 'global');
    const unsubConfig = onSnapshot(
      configDocRef,
      (docSnap) => {
        if (docSnap.exists()) {
          isApplyingRemoteChange = true;
          savePengaturan(docSnap.data() as PengaturanMadrasah);
          isApplyingRemoteChange = false;
        }
        notifySyncStatus('connected');
      },
      (error) => {
        console.warn('Firestore Pengaturan snapshot note:', error);
        notifySyncStatus(navigator.onLine ? 'connected' : 'offline');
      }
    );
    unsubs.push(unsubConfig);
  } catch (error) {
    console.error('Initialization error:', error);
    notifySyncStatus('error');
  }

  return () => {
    isSyncInitialized = false;
    unsubs.forEach((u) => u());
  };
}

/**
 * Seed initial data if Firestore collections are empty
 */
async function checkAndSeedInitialData() {
  try {
    const santriSnap = await getDocs(collection(db, 'santri'));
    if (santriSnap.empty) {
      console.log('Seeding initial santri to Firestore...');
      const localSantri = getSantriList();
      for (const s of localSantri) {
        await setDoc(doc(db, 'santri', s.id), s);
      }
    }

    const kitabSnap = await getDocs(collection(db, 'kitab'));
    if (kitabSnap.empty) {
      console.log('Seeding initial kitab to Firestore...');
      const localKitab = getKitabList();
      for (const k of localKitab) {
        await setDoc(doc(db, 'kitab', k.id), k);
      }
    }

    const peminjamanSnap = await getDocs(collection(db, 'peminjaman'));
    if (peminjamanSnap.empty) {
      console.log('Seeding initial peminjaman to Firestore...');
      const localPeminjaman = getPeminjamanList();
      for (const p of localPeminjaman) {
        await setDoc(doc(db, 'peminjaman', p.id), p);
      }
    }

    const configSnap = await getDoc(doc(db, 'pengaturan', 'global'));
    if (!configSnap.exists()) {
      console.log('Seeding initial pengaturan to Firestore...');
      const localPengaturan = getPengaturan();
      await setDoc(doc(db, 'pengaturan', 'global'), localPengaturan);
    }
  } catch (err) {
    console.warn('Seed note (might be offline or permissions initialized later):', err);
  }
}

/**
 * Push functions to Firestore with offline buffer
 */
export async function pushSantriToCloud(santri: Santri) {
  if (isApplyingRemoteChange) return;
  try {
    await setDoc(doc(db, 'santri', santri.id), santri);
  } catch (err) {
    console.warn('Push santri to cloud queued/offline:', err);
  }
}

export async function pushKitabToCloud(kitab: Kitab) {
  if (isApplyingRemoteChange) return;
  try {
    await setDoc(doc(db, 'kitab', kitab.id), kitab);
  } catch (err) {
    console.warn('Push kitab to cloud queued/offline:', err);
  }
}

export async function pushPeminjamanToCloud(peminjaman: Peminjaman) {
  if (isApplyingRemoteChange) return;
  try {
    await setDoc(doc(db, 'peminjaman', peminjaman.id), peminjaman);
  } catch (err) {
    console.warn('Push peminjaman to cloud queued/offline:', err);
  }
}

export async function pushPengaturanToCloud(pengaturan: PengaturanMadrasah) {
  if (isApplyingRemoteChange) return;
  try {
    await setDoc(doc(db, 'pengaturan', 'global'), pengaturan);
  } catch (err) {
    console.warn('Push pengaturan to cloud queued/offline:', err);
  }
}
