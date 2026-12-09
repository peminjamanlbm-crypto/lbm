import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInAnonymously,
  signOut,
  onAuthStateChanged,
  User,
  Auth,
} from 'firebase/auth';
import {
  getFirestore,
  enableIndexedDbPersistence,
  doc,
  getDocFromServer,
  collection,
  onSnapshot,
  setDoc,
  getDoc,
  getDocs,
  deleteDoc,
  writeBatch,
  Firestore,
} from 'firebase/firestore';
import defaultConfig from '../../firebase-applet-config.json';
import { Santri, Kitab, Peminjaman, PengaturanMadrasah, AuthUser, UserRole } from '../types';

// Custom Firebase config storage key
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

// 1. Initialize Active Firebase App
const activeCustom = getCustomFirebaseConfig();
export const activeConfig = {
  ...defaultConfig,
  ...(activeCustom || {}),
  // Always guarantee firestoreDatabaseId falls back to defaultConfig if empty in custom
  firestoreDatabaseId:
    activeCustom?.firestoreDatabaseId?.trim() ||
    (defaultConfig as any).firestoreDatabaseId ||
    'ai-studio-maktabahsalafiya-4c1e9662-c3af-4681-931a-e9e6786e2403',
};

export const app: FirebaseApp = getApps().length === 0 ? initializeApp(activeConfig) : getApp();

// 2. Initialize Firestore with specific database ID
const targetDbId =
  activeConfig.firestoreDatabaseId && activeConfig.firestoreDatabaseId !== '(default)'
    ? activeConfig.firestoreDatabaseId
    : undefined;

export const db: Firestore = targetDbId ? getFirestore(app, targetDbId) : getFirestore(app);

// 3. Initialize Auth
export const auth: Auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Ensure anonymous or existing auth session so firestore.rules allow read/write
export async function ensureAuthenticatedSession(): Promise<User | null> {
  if (auth.currentUser) {
    return auth.currentUser;
  }
  try {
    const cred = await signInAnonymously(auth);
    return cred.user;
  } catch (err) {
    // Note: Anonymous auth may be disabled in some Firebase projects;
    // firestore.rules are structured to allow valid Maktabah document operations even without anonymous auth.
    return null;
  }
}

// Auto-trigger auth check immediately
ensureAuthenticatedSession().catch(() => {});

// 4. Offline Persistence Setup
try {
  enableIndexedDbPersistence(db).catch((err) => {
    if (err.code === 'failed-precondition') {
      console.warn('Firestore offline persistence: Multiple tabs open, persistence enabled in first tab only.');
    } else if (err.code === 'unimplemented') {
      console.warn('Firestore offline persistence: Browser does not support IndexedDB persistence.');
    }
  });
} catch (e) {
  console.warn('Error configuring offline persistence:', e);
}

// 5. Test Connection with Detailed Diagnosis
export interface TestConnectionResult {
  success: boolean;
  message: string;
  projectId?: string;
  databaseId?: string;
}

export async function testConnection(customConfig?: CustomFirebaseConfig): Promise<TestConnectionResult> {
  const defaultDbId = (defaultConfig as any).firestoreDatabaseId || 'ai-studio-maktabahsalafiya-4c1e9662-c3af-4681-931a-e9e6786e2403';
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
      targetFirestore =
        effectiveDbId && effectiveDbId !== '(default)'
          ? getFirestore(targetApp, effectiveDbId)
          : getFirestore(targetApp);
    }

    // Try reading from server first using getDocFromServer (per Firebase guideline)
    try {
      await getDocFromServer(doc(targetFirestore, 'test', 'connection'));
    } catch (readErr: any) {
      const readMsg = readErr?.message || String(readErr);
      if (readMsg.includes('offline') || readMsg.includes('Failed to get document because the client is offline')) {
        return {
          success: false,
          message: 'Perangkat sedang offline atau server Firestore tidak dapat dijangkau. Periksa koneksi internet Anda.',
          projectId: effectiveProjectId,
          databaseId: effectiveDbId,
        };
      }
      // If getDocFromServer threw because doc didn't exist or ping write needed, write a ping document
      await setDoc(doc(targetFirestore, 'test', 'ping'), {
        timestamp: Date.now(),
        clientTime: new Date().toISOString(),
      });
    }

    return {
      success: true,
      message: `Koneksi Cloud Firestore berhasil dan tersambung normal! (Project: ${effectiveProjectId}, DB: ${effectiveDbId})`,
      projectId: effectiveProjectId,
      databaseId: effectiveDbId,
    };
  } catch (error: any) {
    console.error('Test connection error:', error);
    let errorMsg = error?.message || String(error);
    if (errorMsg.includes('permission-denied') || errorMsg.includes('Missing or insufficient permissions')) {
      errorMsg = 'Izin akses ditolak oleh Security Rules. Aturan keamanan telah diperbarui, silakan muat ulang halaman.';
    } else if (errorMsg.includes('not-found') || errorMsg.includes('database does not exist')) {
      errorMsg = `Database Firestore tidak ditemukan. Pastikan nama Database ID tepat: ${defaultDbId}`;
    } else if (errorMsg.includes('API key not valid') || errorMsg.includes('api-key-not-valid')) {
      errorMsg = 'Web API Key Firebase tidak valid. Periksa kembali API Key dari Firebase Console.';
    }

    return {
      success: false,
      message: `Gagal menghubungi Firestore: ${errorMsg}`,
      projectId: effectiveProjectId,
      databaseId: effectiveDbId,
    };
  }
}

// 6. Hardened Error Handler adhering to FirestoreErrorInfo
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

// 7. Role Determination Logic
export function getSuperAdminEmail(): string {
  const custom = getCustomFirebaseConfig();
  return custom?.superAdminEmail?.trim().toLowerCase() || 'syaherkhofsoh@gmail.com';
}

export function determineUserRole(user: User, dbRole?: UserRole): UserRole {
  if (user.email && user.email.toLowerCase() === getSuperAdminEmail()) {
    return 'admin';
  }
  return dbRole || 'pemantau';
}

// 8. Authentication Helpers
export async function loginWithGoogle(): Promise<AuthUser | null> {
  const loginPromise = signInWithPopup(auth, googleProvider);
  const timeoutPromise = new Promise<never>((_, reject) => {
    setTimeout(() => {
      reject(
        new Error(
          'Waktu login Google habis (Timeout). Browser HP mungkin memblokir popup Google. Gunakan Login Cepat PIN Admin Madrasah.'
        )
      );
    }, 20000);
  });

  try {
    const result = await Promise.race([loginPromise, timeoutPromise]);
    const user = result.user;

    // Check or create user profile
    const userRef = doc(db, 'users', user.uid);
    const superAdmin = getSuperAdminEmail();
    let role: UserRole = 'pemantau';
    if (user.email && user.email.toLowerCase() === superAdmin) {
      role = 'admin';
    }

    try {
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        const data = snap.data();
        role = user.email && user.email.toLowerCase() === superAdmin ? 'admin' : (data.role as UserRole) || 'pemantau';
      } else {
        await setDoc(userRef, {
          uid: user.uid,
          email: user.email,
          displayName: user.displayName,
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
  } catch (error) {
    console.error('Login error:', error);
    throw error;
  }
}

export async function logoutUser(): Promise<void> {
  await signOut(auth);
  await ensureAuthenticatedSession().catch(() => {});
}
