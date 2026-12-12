import { Santri, Kitab, Peminjaman, PengaturanMadrasah, SesiKasir, ShiftKasir, UserKasir, UserRole, ActiveSession, WorkspaceProfile } from '../types';
import { INITIAL_SANTRI, INITIAL_KITAB, INITIAL_PEMINJAMAN, DEFAULT_PENGATURAN } from '../data/initialData';
import {
  getActiveWorkspaceId,
  registerWorkspaceProfile,
  sanitizeWorkspaceId,
  setActiveWorkspaceId,
} from './workspaces';
import {
  normalizeKitabSortField,
  normalizeSantriSortField,
  normalizeSortOrder,
  sortKitabList,
  sortSantriList,
} from './sorting';
import * as XLSX from '@e965/xlsx';

const BASE_KEYS = {
  SANTRI: 'maktabah_salaf_santri_v1',
  KITAB: 'maktabah_salaf_kitab_v1',
  PEMINJAMAN: 'maktabah_salaf_peminjaman_v1',
  PENGATURAN: 'maktabah_salaf_pengaturan_v1',
  LAST_SYNC: 'maktabah_salaf_last_sync',
  KASIR_SESSION: 'maktabah_salaf_kasir_session_v1',
  USER_ROLE: 'maktabah_salaf_user_role_v1',
  ACTIVE_SESSION: 'maktabah_salaf_active_session_v1',
  OUTBOX: 'maktabah_sync_outbox_v1',
};

const scopedKey = (baseKey: string, workspaceId: string = getActiveWorkspaceId()): string =>
  workspaceId === 'default' ? baseKey : `ws_${workspaceId}_${baseKey}`;

const STORAGE_KEYS = BASE_KEYS;

export type SyncDataType = 'santri' | 'kitab' | 'peminjaman' | 'pengaturan';

export interface SyncOutbox {
  dirty: Record<SyncDataType, boolean>;
  deleted: {
    santri: string[];
    kitab: string[];
    peminjaman: string[];
  };
  updatedAt: number;
}

const emptyOutbox = (): SyncOutbox => ({
  dirty: { santri: false, kitab: false, peminjaman: false, pengaturan: false },
  deleted: { santri: [], kitab: [], peminjaman: [] },
  updatedAt: 0,
});

const outboxListeners: Set<(pendingCount: number) => void> = new Set();

export const getSyncOutbox = (workspaceId: string = getActiveWorkspaceId()): SyncOutbox => {
  try {
    const raw = localStorage.getItem(scopedKey(BASE_KEYS.OUTBOX, workspaceId));
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        dirty: { ...emptyOutbox().dirty, ...(parsed?.dirty || {}) },
        deleted: {
          santri: Array.isArray(parsed?.deleted?.santri) ? parsed.deleted.santri : [],
          kitab: Array.isArray(parsed?.deleted?.kitab) ? parsed.deleted.kitab : [],
          peminjaman: Array.isArray(parsed?.deleted?.peminjaman) ? parsed.deleted.peminjaman : [],
        },
        updatedAt: Number(parsed?.updatedAt) || 0,
      };
    }
  } catch {
    // ignore parse error
  }
  return emptyOutbox();
};

const saveSyncOutbox = (outbox: SyncOutbox, workspaceId: string = getActiveWorkspaceId()): void => {
  localStorage.setItem(scopedKey(BASE_KEYS.OUTBOX, workspaceId), JSON.stringify(outbox));
  const count = countPendingInOutbox(outbox);
  outboxListeners.forEach((cb) => {
    try {
      cb(count);
    } catch {
      // ignore
    }
  });
};

const countPendingInOutbox = (outbox: SyncOutbox): number => {
  const dirtyCount = Object.values(outbox.dirty).filter(Boolean).length;
  const deletedCount =
    outbox.deleted.santri.length + outbox.deleted.kitab.length + outbox.deleted.peminjaman.length;
  return dirtyCount + deletedCount;
};

export const getPendingSyncCount = (workspaceId: string = getActiveWorkspaceId()): number =>
  countPendingInOutbox(getSyncOutbox(workspaceId));

export const subscribeOutboxChanges = (cb: (pendingCount: number) => void) => {
  outboxListeners.add(cb);
  cb(getPendingSyncCount());
  return () => {
    outboxListeners.delete(cb);
  };
};

export const recordOutboxChange = (
  type: SyncDataType,
  removedIds: string[] = [],
  workspaceId: string = getActiveWorkspaceId()
): void => {
  const outbox = getSyncOutbox(workspaceId);
  outbox.dirty[type] = true;
  if (type !== 'pengaturan' && removedIds.length > 0) {
    const existing = new Set(outbox.deleted[type]);
    removedIds.forEach((id) => existing.add(id));
    outbox.deleted[type] = Array.from(existing);
  }
  outbox.updatedAt = Date.now();
  saveSyncOutbox(outbox, workspaceId);
};

export const clearOutboxType = (
  type: SyncDataType,
  workspaceId: string = getActiveWorkspaceId()
): void => {
  const outbox = getSyncOutbox(workspaceId);
  outbox.dirty[type] = false;
  if (type !== 'pengaturan') {
    outbox.deleted[type] = [];
  }
  saveSyncOutbox(outbox, workspaceId);
};

export const clearAllOutbox = (workspaceId: string = getActiveWorkspaceId()): void => {
  saveSyncOutbox(emptyOutbox(), workspaceId);
};

// True only when localStorage already holds real user data (not the bundled samples).
// Prevents a fresh device (phone) from seeding its sample data into an empty server.
export const hasStoredLocalData = (workspaceId: string = getActiveWorkspaceId()): boolean => {
  try {
    if (workspaceId !== 'default') {
      return (
        localStorage.getItem(scopedKey(BASE_KEYS.SANTRI, workspaceId)) !== null ||
        localStorage.getItem(scopedKey(BASE_KEYS.KITAB, workspaceId)) !== null ||
        localStorage.getItem(scopedKey(BASE_KEYS.PEMINJAMAN, workspaceId)) !== null ||
        localStorage.getItem(scopedKey(BASE_KEYS.PENGATURAN, workspaceId)) !== null
      );
    }
    const pairs: [string, unknown][] = [
      [scopedKey(BASE_KEYS.SANTRI, workspaceId), INITIAL_SANTRI],
      [scopedKey(BASE_KEYS.KITAB, workspaceId), INITIAL_KITAB],
      [scopedKey(BASE_KEYS.PEMINJAMAN, workspaceId), INITIAL_PEMINJAMAN],
    ];
    return pairs.some(([key, initial]) => {
      const raw = localStorage.getItem(key);
      return raw !== null && raw !== JSON.stringify(initial);
    });
  } catch {
    return false;
  }
};

export type CloudSyncHook = (type: SyncDataType, data: any) => void;
const cloudSyncHooks: CloudSyncHook[] = [];

export const registerCloudSyncHook = (hook: CloudSyncHook) => {
  cloudSyncHooks.push(hook);
  return () => {
    const idx = cloudSyncHooks.indexOf(hook);
    if (idx !== -1) cloudSyncHooks.splice(idx, 1);
  };
};

const runCloudSyncHooks = (type: SyncDataType, data: any) => {
  cloudSyncHooks.forEach((hook) => {
    try {
      hook(type, data);
    } catch (err) {
      console.warn('Cloud sync hook error:', err);
    }
  });
};

// ----------------- ACTIVE SESSION (LOGIN / LOGOUT) -----------------
export const getActiveSession = (): ActiveSession | null => {
  try {
    const data = localStorage.getItem(STORAGE_KEYS.ACTIVE_SESSION);
    if (data) {
      return JSON.parse(data);
    }
  } catch (e) {
    console.error('Error reading active session:', e);
  }
  return null;
};

export const setActiveSession = (session: ActiveSession | null) => {
  if (session) {
    localStorage.setItem(STORAGE_KEYS.ACTIVE_SESSION, JSON.stringify(session));
    setActiveUserRole(session.role);
  } else {
    localStorage.removeItem(STORAGE_KEYS.ACTIVE_SESSION);
  }
  notifySubscribers();
};

export const logoutSession = () => {
  localStorage.removeItem(STORAGE_KEYS.ACTIVE_SESSION);
  localStorage.removeItem(STORAGE_KEYS.KASIR_SESSION);
  localStorage.removeItem(STORAGE_KEYS.USER_ROLE);
  notifySubscribers();
};

// ----------------- USER ROLE -----------------
export const getActiveUserRole = (): UserRole => {
  try {
    const role = localStorage.getItem(STORAGE_KEYS.USER_ROLE);
    if (role === 'admin' || role === 'kasir' || role === 'pemantau') {
      return role;
    }
  } catch (e) {
    console.error('Error reading role:', e);
  }
  return 'kasir'; // Default least-privilege role
};

export const setActiveUserRole = (role: UserRole) => {
  localStorage.setItem(STORAGE_KEYS.USER_ROLE, role);
  notifySubscribers();
};

// Real-time broadcast channel across browser tabs / windows
const broadcastChannel = typeof window !== 'undefined' && 'BroadcastChannel' in window 
  ? new BroadcastChannel('maktabah_sync_channel') 
  : null;

type ListenerCallback = () => void;
const listeners: Set<ListenerCallback> = new Set();

export const subscribeToStorageChanges = (callback: ListenerCallback) => {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
};

const notifySubscribers = () => {
  listeners.forEach(cb => {
    try {
      cb();
    } catch (err) {
      console.error('Listener callback error:', err);
    }
  });

  if (broadcastChannel) {
    broadcastChannel.postMessage({ type: 'DATA_CHANGED', timestamp: Date.now() });
  }
};

// Listen to broadcast channel messages from other tabs
if (broadcastChannel) {
  broadcastChannel.onmessage = (event) => {
    if (event.data?.type === 'DATA_CHANGED') {
      listeners.forEach(cb => {
        try {
          cb();
        } catch (err) {
          console.error('Remote listener callback error:', err);
        }
      });
    }
  };
}

// ----------------- PENGATURAN -----------------
export const getPengaturan = (): PengaturanMadrasah => {
  const key = scopedKey(STORAGE_KEYS.PENGATURAN);
  try {
    const data = localStorage.getItem(key);
    if (data) {
      const parsed = JSON.parse(data);
      let migrated = false;
      if (parsed.namaMadrasah === 'MAKTABAH MADRASAH SALAFIYAH') {
        parsed.namaMadrasah = DEFAULT_PENGATURAN.namaMadrasah;
        migrated = true;
      }
      if (parsed.pesantren === 'Pondok Pesantren Hidayatul Mubtadi-ien') {
        parsed.pesantren = DEFAULT_PENGATURAN.pesantren;
        migrated = true;
      }
      if (migrated) {
        localStorage.setItem(key, JSON.stringify(parsed));
      }
      return {
        ...DEFAULT_PENGATURAN,
        ...parsed,
        formatStruk:
          parsed.formatStruk === '80mm' || parsed.formatStruk === 'a5' ? parsed.formatStruk : '58mm',
        formatLabelKitab: parsed.formatLabelKitab || DEFAULT_PENGATURAN.formatLabelKitab,
        sortKitabField: normalizeKitabSortField(parsed.sortKitabField),
        sortKitabOrder: normalizeSortOrder(parsed.sortKitabOrder),
        sortSantriField: normalizeSantriSortField(parsed.sortSantriField),
        sortSantriOrder: normalizeSortOrder(parsed.sortSantriOrder),
        tampilkanFotoKartu: parsed.tampilkanFotoKartu !== false,
        tampilkanFotoAplikasi: parsed.tampilkanFotoAplikasi !== false,
        logoUrl: parsed.logoUrl || DEFAULT_PENGATURAN.logoUrl,
        daftarShift: parsed.daftarShift && parsed.daftarShift.length > 0 ? parsed.daftarShift : DEFAULT_PENGATURAN.daftarShift,
        daftarKasir: parsed.daftarKasir && parsed.daftarKasir.length > 0 ? parsed.daftarKasir : DEFAULT_PENGATURAN.daftarKasir,
      };
    }
  } catch (e) {
    console.error('Error reading pengaturan:', e);
  }
  return DEFAULT_PENGATURAN;
};

export const savePengaturan = (pengaturan: PengaturanMadrasah, fromRemote: boolean = false) => {
  const wsId = getActiveWorkspaceId();
  const normalized: PengaturanMadrasah =
    pengaturan.pesantren === 'Pondok Pesantren Hidayatul Mubtadi-ien'
      ? { ...pengaturan, pesantren: DEFAULT_PENGATURAN.pesantren }
      : pengaturan;
  localStorage.setItem(scopedKey(STORAGE_KEYS.PENGATURAN, wsId), JSON.stringify(normalized));
  notifySubscribers();
  if (!fromRemote) {
    recordOutboxChange('pengaturan', [], wsId);
    runCloudSyncHooks('pengaturan', normalized);
  }
};

// ----------------- SESI KASIR -----------------
export const getActiveSesiKasir = (): SesiKasir | null => {
  try {
    const data = localStorage.getItem(STORAGE_KEYS.KASIR_SESSION);
    if (data) {
      return JSON.parse(data);
    }
  } catch (e) {
    console.error('Error reading active cashier session:', e);
  }
  return null;
};

export const setActiveSesiKasir = (sesi: SesiKasir | null) => {
  if (sesi) {
    localStorage.setItem(STORAGE_KEYS.KASIR_SESSION, JSON.stringify(sesi));
  } else {
    localStorage.removeItem(STORAGE_KEYS.KASIR_SESSION);
  }
  notifySubscribers();
};

// ----------------- SANTRI -----------------
export const getSantriList = (): Santri[] => {
  const wsId = getActiveWorkspaceId();
  const key = scopedKey(STORAGE_KEYS.SANTRI, wsId);
  try {
    const data = localStorage.getItem(key);
    if (data) {
      return JSON.parse(data);
    }
  } catch (e) {
    console.error('Error reading santri:', e);
  }
  const initial = wsId === 'default' ? INITIAL_SANTRI : [];
  localStorage.setItem(key, JSON.stringify(initial));
  return initial;
};

export const saveSantriList = (list: Santri[], fromRemote: boolean = false) => {
  const wsId = getActiveWorkspaceId();
  const key = scopedKey(STORAGE_KEYS.SANTRI, wsId);
  let removedIds: string[] = [];
  if (!fromRemote) {
    try {
      const prevRaw = localStorage.getItem(key);
      if (prevRaw) {
        const prevList: Santri[] = JSON.parse(prevRaw);
        const nextIds = new Set(list.map((s) => s.id));
        removedIds = prevList.filter((s) => !nextIds.has(s.id)).map((s) => s.id);
      }
    } catch {
      // ignore
    }
  }
  localStorage.setItem(key, JSON.stringify(list));
  notifySubscribers();
  if (!fromRemote) {
    recordOutboxChange('santri', removedIds, wsId);
    runCloudSyncHooks('santri', list);
  }
};

export const findSantriByKK = (kk: string): Santri | undefined => {
  const list = getSantriList();
  const cleanKK = kk.trim().toLowerCase();
  return list.find(s => s.kk.toLowerCase() === cleanKK || s.id.toLowerCase() === cleanKK);
};

// ----------------- KITAB -----------------
export const getKitabList = (): Kitab[] => {
  const wsId = getActiveWorkspaceId();
  const key = scopedKey(STORAGE_KEYS.KITAB, wsId);
  try {
    const data = localStorage.getItem(key);
    if (data) {
      return JSON.parse(data);
    }
  } catch (e) {
    console.error('Error reading kitab:', e);
  }
  const initial = wsId === 'default' ? INITIAL_KITAB : [];
  localStorage.setItem(key, JSON.stringify(initial));
  return initial;
};

export const saveKitabList = (list: Kitab[], fromRemote: boolean = false) => {
  const wsId = getActiveWorkspaceId();
  const key = scopedKey(STORAGE_KEYS.KITAB, wsId);
  let removedIds: string[] = [];
  if (!fromRemote) {
    try {
      const prevRaw = localStorage.getItem(key);
      if (prevRaw) {
        const prevList: Kitab[] = JSON.parse(prevRaw);
        const nextIds = new Set(list.map((k) => k.id));
        removedIds = prevList.filter((k) => !nextIds.has(k.id)).map((k) => k.id);
      }
    } catch {
      // ignore
    }
  }
  localStorage.setItem(key, JSON.stringify(list));
  notifySubscribers();
  if (!fromRemote) {
    recordOutboxChange('kitab', removedIds, wsId);
    runCloudSyncHooks('kitab', list);
  }
};

export const findKitabByKode = (kode: string): Kitab | undefined => {
  const list = getKitabList();
  const cleanKode = kode.trim().toLowerCase();
  return list.find(k => k.kode.toLowerCase() === cleanKode || k.id.toLowerCase() === cleanKode);
};

// ----------------- PEMINJAMAN -----------------
export const getPeminjamanList = (): Peminjaman[] => {
  const wsId = getActiveWorkspaceId();
  const key = scopedKey(STORAGE_KEYS.PEMINJAMAN, wsId);
  try {
    const data = localStorage.getItem(key);
    if (data) {
      const list: Peminjaman[] = JSON.parse(data);
      return recalculateOverdueStatus(list);
    }
  } catch (e) {
    console.error('Error reading peminjaman:', e);
  }
  const initial = wsId === 'default' ? INITIAL_PEMINJAMAN : [];
  localStorage.setItem(key, JSON.stringify(initial));
  return recalculateOverdueStatus(initial);
};

export const savePeminjamanList = (list: Peminjaman[], fromRemote: boolean = false) => {
  const wsId = getActiveWorkspaceId();
  const key = scopedKey(STORAGE_KEYS.PEMINJAMAN, wsId);
  let removedIds: string[] = [];
  if (!fromRemote) {
    try {
      const prevRaw = localStorage.getItem(key);
      if (prevRaw) {
        const prevList: Peminjaman[] = JSON.parse(prevRaw);
        const nextIds = new Set(list.map((p) => p.id));
        removedIds = prevList.filter((p) => !nextIds.has(p.id)).map((p) => p.id);
      }
    } catch {
      // ignore
    }
  }
  localStorage.setItem(key, JSON.stringify(list));
  notifySubscribers();
  if (!fromRemote) {
    recordOutboxChange('peminjaman', removedIds, wsId);
    runCloudSyncHooks('peminjaman', list);
  }
};

// Recalculates overdue status and denda based on current date
export const recalculateOverdueStatus = (list: Peminjaman[]): Peminjaman[] => {
  const pengaturan = getPengaturan();
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return list.map(item => {
    if (item.status === 'kembali') return item;

    const dueDate = new Date(item.tglJatuhTempo);
    dueDate.setHours(0, 0, 0, 0);

    const diffTime = today.getTime() - dueDate.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays > 0) {
      const denda = diffDays * pengaturan.dendaPerHari;
      return {
        ...item,
        status: 'terlambat' as const,
        dendaTazir: denda,
        poinTazir: `Terlambat ${diffDays} hari. ${pengaturan.sanksiTazir}`,
        statusDenda: item.statusDenda === 'lunas' ? 'lunas' : 'belum',
      };
    } else {
      return {
        ...item,
        status: 'dipinjam' as const,
        dendaTazir: 0,
      };
    }
  });
};

// ----------------- TRANSAKSI ACTIONS -----------------

const formatLocalDate = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const parseDateOnly = (value?: string): Date | null => {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const parsed = new Date(`${value}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

// Create a new loan transaction
export const processLoanTransaction = (
  santri: Santri,
  selectedKitabs: Kitab[],
  catatan: string = '',
  tanggalPinjam?: string
): Peminjaman => {
  const pengaturan = getPengaturan();
  const now = new Date();

  // Format Date string YYYY-MM-DD (tanggal pilihan kasir, default hari ini)
  const loanDate = parseDateOnly(tanggalPinjam) ?? now;
  const tglPinjam = formatLocalDate(loanDate);

  const dueDate = new Date(loanDate);
  dueDate.setDate(dueDate.getDate() + pengaturan.lamaPinjamHari);
  const tglJatuhTempo = formatLocalDate(dueDate);

  const transactionCode = `PJ-${tglPinjam.replace(/-/g, '')}-${String(Math.floor(100 + Math.random() * 900))}`;

  const activeSesi = getActiveSesiKasir();
  const activeSession = getActiveSession();
  const petugasNama = activeSesi?.user?.nama || activeSession?.userName || pengaturan.namaPetugas;
  const shiftNama = activeSesi?.shift?.namaShift || activeSession?.shiftName;

  const newPeminjaman: Peminjaman = {
    id: `pj-${Date.now()}`,
    kodeTransaksi: transactionCode,
    santriId: santri.id,
    santriKk: santri.kk,
    santriNama: santri.nama,
    santriKelas: santri.kelas,
    santriKamar: santri.kamar,
    kitabList: selectedKitabs.map(k => ({
      kitabId: k.id,
      kode: k.kode,
      nama: k.nama,
      jilid: k.jilid,
      cetakan: k.cetakan,
    })),
    tglPinjam,
    tglJatuhTempo,
    status: 'dipinjam',
    catatan,
    dendaTazir: 0,
    statusDenda: 'bebas',
    petugas: petugasNama,
    shiftNama: shiftNama,
  };

  // 1. Save peminjaman
  const loans = getPeminjamanList();
  loans.unshift(newPeminjaman);
  savePeminjamanList(loans);

  // 2. Reduce book stock
  const kitabs = getKitabList();
  const updatedKitabs = kitabs.map(k => {
    const isBorrowed = selectedKitabs.some(item => item.id === k.id);
    if (isBorrowed) {
      return {
        ...k,
        stokTersedia: Math.max(0, k.stokTersedia - 1),
      };
    }
    return k;
  });
  saveKitabList(updatedKitabs);

  return newPeminjaman;
};

// Process Return Transaction
export const processReturnTransaction = (
  peminjamanId: string,
  dendaLunas: boolean = true,
  tanggalKembali?: string
): Peminjaman | null => {
  const loans = getPeminjamanList();
  const loanIdx = loans.findIndex(p => p.id === peminjamanId);
  if (loanIdx === -1) return null;

  const targetLoan = loans[loanIdx];
  const pengaturan = getPengaturan();
  const now = new Date();
  const returnDate = parseDateOnly(tanggalKembali)
    ?? new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const tglKembali = formatLocalDate(returnDate);

  // Denda dihitung dari tanggal kembali yang dipilih, bukan dari jam sistem.
  const dueDate = parseDateOnly(targetLoan.tglJatuhTempo);
  const lateDays = dueDate
    ? Math.max(0, Math.ceil((returnDate.getTime() - dueDate.getTime()) / 86400000))
    : 0;
  const dendaTazir = lateDays * pengaturan.dendaPerHari;

  const updatedLoan: Peminjaman = {
    ...targetLoan,
    status: 'kembali',
    tglKembali,
    dendaTazir,
    poinTazir: lateDays > 0 ? `Terlambat ${lateDays} hari. ${pengaturan.sanksiTazir}` : undefined,
    statusDenda: dendaTazir > 0 ? (dendaLunas ? 'lunas' : 'belum') : 'bebas',
  };

  loans[loanIdx] = updatedLoan;
  savePeminjamanList(loans);

  // Restore book stock
  const kitabs = getKitabList();
  const updatedKitabs = kitabs.map(k => {
    const matched = targetLoan.kitabList.some(item => item.kitabId === k.id);
    if (matched) {
      return {
        ...k,
        stokTersedia: Math.min(k.totalStok, k.stokTersedia + 1),
      };
    }
    return k;
  });
  saveKitabList(updatedKitabs);

  return updatedLoan;
};

// Delete a loan history entry; active loans return their copies to stock.
export const deletePeminjamanTransaction = (peminjamanId: string): boolean => {
  const loans = getPeminjamanList();
  const targetLoan = loans.find((p) => p.id === peminjamanId);
  if (!targetLoan) return false;

  savePeminjamanList(loans.filter((p) => p.id !== peminjamanId));

  if (targetLoan.status !== 'kembali') {
    const kitabs = getKitabList();
    const updatedKitabs = kitabs.map((k) => {
      const matched = targetLoan.kitabList.some((item) => item.kitabId === k.id);
      if (!matched) return k;
      return {
        ...k,
        stokTersedia: Math.min(k.totalStok, k.stokTersedia + 1),
      };
    });
    saveKitabList(updatedKitabs);
  }

  return true;
};

// Extend Loan (Perpanjang Peminjaman)
export const extendLoanDays = (peminjamanId: string, additionalDays: number = 7): Peminjaman | null => {
  const loans = getPeminjamanList();
  const loanIdx = loans.findIndex(p => p.id === peminjamanId);
  if (loanIdx === -1) return null;

  const target = loans[loanIdx];
  const currentDue = new Date(target.tglJatuhTempo);
  currentDue.setDate(currentDue.getDate() + additionalDays);

  const updated: Peminjaman = {
    ...target,
    tglJatuhTempo: currentDue.toISOString().split('T')[0],
    status: 'dipinjam',
    catatan: (target.catatan ? target.catatan + ' | ' : '') + `Diperpanjang +${additionalDays} hari`,
  };

  loans[loanIdx] = updated;
  savePeminjamanList(loans);
  return updated;
};

// ----------------- BACKUP & RESTORE -----------------

export const exportDatabaseToJSON = (): string => {
  const data = {
    appName: 'LBM MHMTQ',
    exportedAt: new Date().toISOString(),
    version: '1.0',
    pengaturan: getPengaturan(),
    santri: getSantriList(),
    kitab: getKitabList(),
    peminjaman: getPeminjamanList(),
  };
  return JSON.stringify(data, null, 2);
};

export const importDatabaseFromJSON = (jsonString: string): boolean => {
  try {
    const data = JSON.parse(jsonString);
    if (data.santri && Array.isArray(data.santri)) {
      saveSantriList(data.santri);
    }
    if (data.kitab && Array.isArray(data.kitab)) {
      saveKitabList(data.kitab);
    }
    if (data.peminjaman && Array.isArray(data.peminjaman)) {
      savePeminjamanList(data.peminjaman);
    }
    if (data.pengaturan) {
      savePengaturan(data.pengaturan);
    }
    return true;
  } catch (e) {
    console.error('Import error:', e);
    return false;
  }
};

// Reset to factory sample data
export const resetToInitialData = () => {
  saveSantriList(INITIAL_SANTRI);
  saveKitabList(INITIAL_KITAB);
  savePeminjamanList(INITIAL_PEMINJAMAN);
  savePengaturan(DEFAULT_PENGATURAN);
};

// Reset active workspace to a completely clean empty database
export const resetToEmptyDatabase = () => {
  saveSantriList([]);
  saveKitabList([]);
  savePeminjamanList([]);
};

// Create a brand new app workspace with its own isolated local + cloud database
export const createNewAppAndDatabase = (options: {
  name: string;
  description?: string;
  seedSampleData?: boolean;
}): WorkspaceProfile => {
  const cleanName = options.name.trim() || 'Aplikasi Maktabah Baru';
  const slug = sanitizeWorkspaceId(cleanName).slice(0, 24);
  const id = `app-${slug}-${Date.now().toString(36)}`;
  const now = new Date().toISOString();

  const profile: WorkspaceProfile = registerWorkspaceProfile({
    id,
    name: cleanName,
    description: options.description?.trim() || 'Database maktabah terpisah',
    createdAt: now,
    updatedAt: now,
  });

  const santriData = options.seedSampleData ? INITIAL_SANTRI : [];
  const kitabData = options.seedSampleData ? INITIAL_KITAB : [];
  const peminjamanData = options.seedSampleData ? INITIAL_PEMINJAMAN : [];
  const pengaturanData: PengaturanMadrasah = {
    ...DEFAULT_PENGATURAN,
    namaMadrasah: cleanName.toUpperCase(),
    subJudul: options.description?.trim() || DEFAULT_PENGATURAN.subJudul,
  };

  localStorage.setItem(scopedKey(BASE_KEYS.SANTRI, id), JSON.stringify(santriData));
  localStorage.setItem(scopedKey(BASE_KEYS.KITAB, id), JSON.stringify(kitabData));
  localStorage.setItem(scopedKey(BASE_KEYS.PEMINJAMAN, id), JSON.stringify(peminjamanData));
  localStorage.setItem(scopedKey(BASE_KEYS.PENGATURAN, id), JSON.stringify(pengaturanData));

  recordOutboxChange('santri', [], id);
  recordOutboxChange('kitab', [], id);
  recordOutboxChange('peminjaman', [], id);
  recordOutboxChange('pengaturan', [], id);

  setActiveWorkspaceId(id);
  notifySubscribers();
  return profile;
};

// Aliases for component convenience
export const loadSantriList = getSantriList;
export const loadKitabList = getKitabList;
export const loadPeminjamanList = getPeminjamanList;
export const loadPengaturan = getPengaturan;
export const subscribeRealtimeSync = subscribeToStorageChanges;
export const backupFullDataAsJSON = () => {
  const jsonStr = exportDatabaseToJSON();
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Backup_LBM_MHMTQ_${new Date().toISOString().split('T')[0]}.json`;
  a.click();
  URL.revokeObjectURL(url);
};
export const restoreDataFromJSON = importDatabaseFromJSON;
export const resetToDefaultData = resetToInitialData;

// ----------------- EXCEL / CSV EXPORT & IMPORT -----------------

export const exportSantriToExcel = () => {
  const cfg = getPengaturan();
  const santriList = sortSantriList(
    getSantriList(),
    normalizeSantriSortField(cfg.sortSantriField),
    normalizeSortOrder(cfg.sortSantriOrder)
  );
  const rows = santriList.map((s, idx) => ({
    No: s.nomor || (idx + 1),
    'Nomor KK / QR': s.kk,
    'Nama Santri': s.nama,
    Kelas: s.kelas,
    Kamar: s.kamar,
    Status: s.status,
    'Tgl Terdaftar': s.tglDaftar,
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Data Santri');
  XLSX.writeFile(workbook, `Data_Santri_Madrasah_${new Date().toISOString().split('T')[0]}.xlsx`);
};

export const exportKitabToExcel = () => {
  const cfg = getPengaturan();
  const kitabList = sortKitabList(
    getKitabList(),
    normalizeKitabSortField(cfg.sortKitabField),
    normalizeSortOrder(cfg.sortKitabOrder)
  );
  const rows = kitabList.map((k, idx) => ({
    No: idx + 1,
    'Kode Kitab': k.kode,
    'Nama Kitab': k.nama,
    'Nama Arab': k.namaArab || '-',
    Jilid: k.jilid,
    Cetakan: k.cetakan,
    Kategori: k.kategori,
    'Total Stok': k.totalStok,
    'Tersedia': k.stokTersedia,
    'Lokasi Rak': k.rak || '-',
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Data Kitab');
  XLSX.writeFile(workbook, `Data_Kitab_Madrasah_${new Date().toISOString().split('T')[0]}.xlsx`);
};

export const exportPeminjamanToExcel = (filter: 'semua' | 'aktif' | 'terlambat' | 'selesai' = 'semua') => {
  let list = getPeminjamanList();
  if (filter === 'aktif') list = list.filter(p => p.status === 'dipinjam');
  if (filter === 'terlambat') list = list.filter(p => p.status === 'terlambat');
  if (filter === 'selesai') list = list.filter(p => p.status === 'kembali');

  const rows = list.map((p, idx) => ({
    No: idx + 1,
    'No Transaksi': p.kodeTransaksi,
    'Nama Santri': p.santriNama,
    'Nomor KK': p.santriKk,
    Kelas: p.santriKelas,
    Kamar: p.santriKamar,
    'Daftar Kitab': p.kitabList.map(k => `${k.nama} (${k.jilid})`).join('; '),
    'Tgl Pinjam': p.tglPinjam,
    'Jatuh Tempo': p.tglJatuhTempo,
    'Tgl Kembali': p.tglKembali || '-',
    Status: p.status.toUpperCase(),
    'Denda (Rp)': p.dendaTazir,
    'Catatan / Ta’zir': p.poinTazir || p.catatan || '-',
    Petugas: p.petugas,
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Laporan Peminjaman');
  XLSX.writeFile(workbook, `Laporan_Peminjaman_${filter}_${new Date().toISOString().split('T')[0]}.xlsx`);
};

// Parse file (Excel or CSV) into rows
export const parseExcelOrCsvFile = async (file: File): Promise<Record<string, any>[]> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const json = XLSX.utils.sheet_to_json(worksheet, { defval: '' });
        resolve(json as Record<string, any>[]);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = (err) => reject(err);
    reader.readAsArrayBuffer(file);
  });
};

// Generate Template Excel files
export const downloadSantriTemplate = () => {
  const template = [
    {
      Nomor: 1,
      'Nomor KK': '1603022501020005',
      'Nama Santri': 'AISYAH PUTRI RAMADHANI',
      Kelas: '3 Tsanawiyah',
      Kamar: 'Az-Zahra D-07',
    },
    {
      Nomor: 2,
      'Nomor KK': '3506121405010002',
      'Nama Santri': 'FATIMAH AZ-ZAHRA',
      Kelas: '2 Aliyah',
      Kamar: 'Khadijah B-12',
    },
  ];
  const ws = XLSX.utils.json_to_sheet(template);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template Santri');
  XLSX.writeFile(wb, 'Template_Import_Santri.xlsx');
};

export const downloadKitabTemplate = () => {
  const template = [
    {
      'Kode Kitab': 'FQ-01',
      'Nama Kitab': 'Fathul Qorib Al-Mujib',
      'Nama Arab': 'فتح القريب المجيب',
      Jilid: 'Jilid 1',
      Cetakan: '',
      Kategori: 'Fiqih',
      Stok: 10,
      Rak: 'Rak A-01',
    },
    {
      'Kode Kitab': 'FM-01',
      'Nama Kitab': "Fathul Mu'in",
      'Nama Arab': 'فتح المعين',
      Jilid: 'Jilid 1',
      Cetakan: '',
      Kategori: 'Fiqih',
      Stok: 8,
      Rak: 'Rak A-02',
    },
  ];
  const ws = XLSX.utils.json_to_sheet(template);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template Kitab');
  XLSX.writeFile(wb, 'Template_Import_Kitab.xlsx');
};
