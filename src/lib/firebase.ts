import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  User,
  Auth,
} from 'firebase/auth';
import {
  getFirestore,
  enableIndexedDbPersistence,
  doc,
  getDocFromServer,
  setDoc,
  getDoc,
  Firestore,
} from 'firebase/firestore';
import defaultConfig from '../../firebase-applet-config.json';
import { AuthUser, UserRole } from '../types';

const CUSTOM_FIREBASE_KEY = 'maktabah_custom_firebase_config_v1';
const ADMIN_PIN_KEY = 'maktabah_admin_pin_v1';
export const DEFAULT_ADMIN_PIN = '123456';

export interface CustomFirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
  firestoreDatabaseId?: string;
  superAdminEmail?: string;
}

export function getCustomFirebaseConfig(): CustomFirebaseConfig | null {
  try {
    const val = localStorage.getItem(CUSTOM_FIREBASE_KEY);
    if (val) {
      return JSON.parse(val);
    }
  } catch (e) {
    console.error('Error reading custom firebase config:', e);
  }
  return null;
}

export function saveCustomFirebaseConfig(config: CustomFirebaseConfig | null) {
  if (config) {
    localStorage.setItem(CUSTOM_FIREBASE_KEY, JSON.stringify(config));
  } else {
    localStorage.removeItem(CUSTOM_FIREBASE_KEY);
  }
}

export function getAdminPin(): string {
  try {
    return localStorage.getItem(ADMIN_PIN_KEY) || DEFAULT_ADMIN_PIN;
  } catch {
    return DEFAULT_ADMIN_PIN;
  }
}

export function setAdminPin(newPin: string) {
  localStorage.setItem(ADMIN_PIN_KEY, newPin.trim());
}

const activeCustom = getCustomFirebaseConfig();
const hasValidCustom = Boolean(activeCustom?.apiKey?.trim() && activeCustom?.projectId?.trim());

export const activeConfig = {
  ...defaultConfig,
  ...(hasValidCustom ? activeCustom : {}),
  firestoreDatabaseId:
    (hasValidCustom ? activeCustom?.firestoreDatabaseId?.trim() : '') ||
    (defaultConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId ||
    '',
};

export function isFirebaseConfigured(): boolean {
  return Boolean(activeConfig.apiKey && activeConfig.projectId && activeConfig.firestoreDatabaseId);
}

export const app: FirebaseApp = getApps().length === 0 ? initializeApp(activeConfig) : getApp();

export const db: Firestore = activeConfig.firestoreDatabaseId
  ? getFirestore(app, activeConfig.firestoreDatabaseId)
  : getFirestore(app);

export const auth: Auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Enable offline IndexedDB persistence for Firestore
try {
  enableIndexedDbPersistence(db).catch((err) => {
    if (err.code === 'failed-precondition') {
      console.warn('Firestore offline persistence: Multiple tabs open, enabled in first tab.');
    } else if (err.code === 'unimplemented') {
      console.warn('Firestore offline persistence: Browser does not support IndexedDB.');
    }
  });
} catch (e) {
  console.warn('Error configuring Firestore offline persistence:', e);
}

// Startup connection check (per Firebase integration guidelines)
export async function validateFirestoreConnection(): Promise<boolean> {
  if (!isFirebaseConfigured()) return false;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return false;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firestore offline or unreachable — local-first mode active.');
    }
    return false;
  }
}

if (typeof window !== 'undefined') {
  void validateFirestoreConnection();
}

export interface TestConnectionResult {
  success: boolean;
  message: string;
  projectId?: string;
  databaseId?: string;
}

export async function testConnection(customConfig?: CustomFirebaseConfig): Promise<TestConnectionResult> {
  const defaultDbId = (defaultConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId || '';
  let targetApp = app;
  let targetFirestore = db;
  let effectiveProjectId = activeConfig.projectId;
  let effectiveDbId = activeConfig.firestoreDatabaseId || defaultDbId;

  try {
    if (customConfig && customConfig.projectId && customConfig.apiKey) {
      effectiveProjectId = customConfig.projectId.trim();
      effectiveDbId = customConfig.firestoreDatabaseId?.trim() || defaultDbId;
      const testAppName = `test-app-${Date.now()}`;
      targetApp = initializeApp(
        {
          apiKey: customConfig.apiKey.trim(),
          authDomain: customConfig.authDomain?.trim() || `${effectiveProjectId}.firebaseapp.com`,
          projectId: effectiveProjectId,
        },
        testAppName
      );
      targetFirestore = effectiveDbId
        ? getFirestore(targetApp, effectiveDbId)
        : getFirestore(targetApp);
    }

    await getDocFromServer(doc(targetFirestore, 'test', 'connection'));

    return {
      success: true,
      message: `Koneksi Cloud Firestore berhasil! (Project: ${effectiveProjectId}, DB: ${effectiveDbId})`,
      projectId: effectiveProjectId,
      databaseId: effectiveDbId,
    };
  } catch (error: unknown) {
    const readMsg = error instanceof Error ? error.message : String(error);
    if (readMsg.includes('offline') || readMsg.includes('Failed to get document because the client is offline')) {
      return {
        success: false,
        message: 'Perangkat sedang offline atau server Firestore tidak dapat dijangkau. Aplikasi tetap berjalan lokal.',
        projectId: effectiveProjectId,
        databaseId: effectiveDbId,
      };
    }

    let errorMsg = readMsg;
    if (errorMsg.includes('permission-denied') || errorMsg.includes('Missing or insufficient permissions')) {
      errorMsg = 'Izin akses ditolak oleh Security Rules. Silakan login Google terlebih dahulu.';
    } else if (errorMsg.includes('not-found') || errorMsg.includes('database does not exist')) {
      errorMsg = `Database Firestore tidak ditemukan. Pastikan Database ID tepat: ${effectiveDbId}`;
    } else if (errorMsg.includes('API key not valid') || errorMsg.includes('api-key-not-valid')) {
      errorMsg = 'Web API Key Firebase tidak valid.';
    }

    return {
      success: false,
      message: `Gagal menghubungi Firestore: ${errorMsg}`,
      projectId: effectiveProjectId,
      databaseId: effectiveDbId,
    };
  }
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function getSuperAdminEmail(): string {
  const custom = getCustomFirebaseConfig();
  return custom?.superAdminEmail?.trim().toLowerCase() || 'peminjamanlbm@gmail.com';
}

export function isBootstrappedAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.toLowerCase();
  return (
    normalized === getSuperAdminEmail() ||
    normalized === 'peminjamanlbm@gmail.com' ||
    normalized === 'syaherkhofsoh@gmail.com'
  );
}

export function determineUserRole(user: User, dbRole?: UserRole): UserRole {
  if (isBootstrappedAdminEmail(user.email)) {
    return 'admin';
  }
  return dbRole || 'pemantau';
}

export async function loginWithGoogle(): Promise<AuthUser | null> {
  const loginPromise = signInWithPopup(auth, googleProvider);
  const timeoutPromise = new Promise<never>((_, reject) => {
    setTimeout(() => {
      reject(
        new Error(
          'Waktu login Google habis (Timeout). Browser HP mungkin memblokir popup Google. Anda tetap bisa memakai mode lokal dengan PIN.'
        )
      );
    }, 25000);
  });

  const result = await Promise.race([loginPromise, timeoutPromise]);
  const user = result.user;

  const userRef = doc(db, 'users', user.uid);
  const isSuper = isBootstrappedAdminEmail(user.email);
  let role: UserRole = isSuper ? 'admin' : 'pemantau';

  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data();
      role = isSuper ? 'admin' : ((data.role as UserRole) || 'pemantau');
    } else {
      await setDoc(userRef, {
        uid: user.uid,
        email: user.email || '',
        displayName: user.displayName || '',
        role,
        createdAt: new Date().toISOString(),
      });
    }
  } catch (e) {
    console.warn('Could not sync user profile to Firestore:', e);
  }

  return {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    photoURL: user.photoURL,
    role,
  };
}

export async function logoutUser(): Promise<void> {
  await signOut(auth);
}
