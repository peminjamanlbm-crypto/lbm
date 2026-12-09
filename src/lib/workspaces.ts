import { WorkspaceProfile } from '../types';

const WORKSPACES_KEY = 'maktabah_workspaces_v1';
const ACTIVE_WORKSPACE_KEY = 'maktabah_active_workspace_v1';

export const DEFAULT_WORKSPACE: WorkspaceProfile = {
  id: 'default',
  name: 'Maktabah Utama (LBM MHMTQ)',
  description: 'Database utama aplikasi sirkulasi kitab',
  createdAt: '2026-01-01T00:00:00.000Z',
};

type WorkspaceChangeListener = (workspaceId: string) => void;
const listeners: Set<WorkspaceChangeListener> = new Set();

export const subscribeWorkspaceChanges = (cb: WorkspaceChangeListener) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};

const notifyWorkspaceChange = (workspaceId: string) => {
  listeners.forEach((cb) => {
    try {
      cb(workspaceId);
    } catch (err) {
      console.warn('[workspaces] listener error:', err);
    }
  });
};

export const sanitizeWorkspaceId = (raw: string): string => {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return cleaned || 'default';
};

export const getWorkspaces = (): WorkspaceProfile[] => {
  try {
    const raw = localStorage.getItem(WORKSPACES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const hasDefault = parsed.some((w) => w?.id === 'default');
        return hasDefault ? parsed : [DEFAULT_WORKSPACE, ...parsed];
      }
    }
  } catch (err) {
    console.warn('[workspaces] read error:', err);
  }
  return [DEFAULT_WORKSPACE];
};

export const saveWorkspaces = (list: WorkspaceProfile[]): void => {
  const hasDefault = list.some((w) => w.id === 'default');
  const next = hasDefault ? list : [DEFAULT_WORKSPACE, ...list];
  localStorage.setItem(WORKSPACES_KEY, JSON.stringify(next));
};

export const getActiveWorkspaceId = (): string => {
  try {
    const id = localStorage.getItem(ACTIVE_WORKSPACE_KEY);
    if (id && /^[a-zA-Z0-9_-]+$/.test(id)) {
      return id;
    }
  } catch {
    // ignore
  }
  return 'default';
};

export const getActiveWorkspace = (): WorkspaceProfile => {
  const id = getActiveWorkspaceId();
  const list = getWorkspaces();
  return list.find((w) => w.id === id) || DEFAULT_WORKSPACE;
};

export const setActiveWorkspaceId = (workspaceId: string): void => {
  const safeId = sanitizeWorkspaceId(workspaceId);
  localStorage.setItem(ACTIVE_WORKSPACE_KEY, safeId);
  notifyWorkspaceChange(safeId);
};

export const registerWorkspaceProfile = (profile: WorkspaceProfile): WorkspaceProfile => {
  const list = getWorkspaces();
  const idx = list.findIndex((w) => w.id === profile.id);
  const updated = idx >= 0 ? list.map((w, i) => (i === idx ? { ...w, ...profile } : w)) : [...list, profile];
  saveWorkspaces(updated);
  return profile;
};

export const removeWorkspaceProfile = (workspaceId: string): void => {
  if (workspaceId === 'default') return;
  const next = getWorkspaces().filter((w) => w.id !== workspaceId);
  saveWorkspaces(next);
  if (getActiveWorkspaceId() === workspaceId) {
    setActiveWorkspaceId('default');
  }
};
