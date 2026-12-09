// Connectivity & sync state for the local-first hybrid sync engine
export type SyncStatus = 'connected' | 'local-only' | 'syncing' | 'offline' | 'error';
type SyncStatusCallback = (status: SyncStatus, lastSyncTime?: Date) => void;

export interface SyncSnapshot {
  status: SyncStatus;
  lastSyncTime?: Date;
  cloudConnected: boolean;
  localServerConnected: boolean;
  pendingCount: number;
  cloudUserEmail?: string | null;
  lastError?: string | null;
}

type SyncSnapshotCallback = (snapshot: SyncSnapshot) => void;

const syncStatusListeners: Set<SyncStatusCallback> = new Set();
const syncSnapshotListeners: Set<SyncSnapshotCallback> = new Set();

let currentSnapshot: SyncSnapshot = {
  status: typeof navigator !== 'undefined' && navigator.onLine ? 'local-only' : 'offline',
  lastSyncTime: undefined,
  cloudConnected: false,
  localServerConnected: false,
  pendingCount: 0,
  cloudUserEmail: null,
  lastError: null,
};

const emitSync = () => {
  syncStatusListeners.forEach((cb) => cb(currentSnapshot.status, currentSnapshot.lastSyncTime));
  syncSnapshotListeners.forEach((cb) => cb({ ...currentSnapshot }));
};

export const subscribeSyncStatus = (callback: SyncStatusCallback) => {
  syncStatusListeners.add(callback);
  callback(currentSnapshot.status, currentSnapshot.lastSyncTime);
  return () => {
    syncStatusListeners.delete(callback);
  };
};

export const subscribeSyncSnapshot = (callback: SyncSnapshotCallback) => {
  syncSnapshotListeners.add(callback);
  callback({ ...currentSnapshot });
  return () => {
    syncSnapshotListeners.delete(callback);
  };
};

export const getSyncSnapshot = (): SyncSnapshot => ({ ...currentSnapshot });

export const updateSyncSnapshot = (patch: Partial<SyncSnapshot>) => {
  const nextStatus = patch.status ?? currentSnapshot.status;
  currentSnapshot = {
    ...currentSnapshot,
    ...patch,
    lastSyncTime: nextStatus === 'connected' ? new Date() : patch.lastSyncTime ?? currentSnapshot.lastSyncTime,
  };
  emitSync();
};

export const setSyncStatus = (status: SyncStatus) => {
  updateSyncSnapshot({ status });
};

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    updateSyncSnapshot({
      status:
        currentSnapshot.cloudConnected || currentSnapshot.localServerConnected
          ? 'connected'
          : 'local-only',
      lastError: null,
    });
  });
  window.addEventListener('offline', () => {
    updateSyncSnapshot({
      status: 'offline',
      cloudConnected: false,
      localServerConnected: false,
    });
  });
}
