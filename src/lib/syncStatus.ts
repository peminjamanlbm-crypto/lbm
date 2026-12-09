// Connectivity state for the active sync engine (local server only)
export type SyncStatus = 'connected' | 'offline' | 'syncing' | 'error';
type SyncStatusCallback = (status: SyncStatus, lastSyncTime?: Date) => void;

const syncStatusListeners: Set<SyncStatusCallback> = new Set();
let currentSyncStatus: SyncStatus =
  typeof navigator !== 'undefined' && navigator.onLine ? 'connected' : 'offline';
let lastSyncTimestamp: Date | undefined =
  typeof navigator !== 'undefined' && navigator.onLine ? new Date() : undefined;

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

export const setSyncStatus = (status: SyncStatus) => notifySyncStatus(status);

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    notifySyncStatus('syncing');
  });
  window.addEventListener('offline', () => {
    notifySyncStatus('offline');
  });
}
