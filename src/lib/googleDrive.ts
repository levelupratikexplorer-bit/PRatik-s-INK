import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  User,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const SCOPES = ['https://www.googleapis.com/auth/drive.file'];

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
SCOPES.forEach((scope) => provider.addScope(scope));
provider.setCustomParameters({ prompt: 'select_account' });

let isSigningIn = false;
// Access token is cached strictly in JS memory (never localStorage or sessionStorage).
let cachedAccessToken: string | null = null;
let cachedProfile: GoogleAccountProfile | null = null;

export interface GoogleAccountProfile {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
  authProvider?: 'firebase' | 'gis';
}

export interface DriveFileSummary {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
}

interface GisTokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
}

interface GisGlobal {
  accounts?: {
    oauth2?: {
      initTokenClient: (config: {
        client_id: string;
        scope: string;
        prompt?: string;
        callback: (resp: GisTokenResponse) => void;
        error_callback?: (err: { type?: string; message?: string }) => void;
      }) => { requestAccessToken: (opts?: { prompt?: string }) => void };
      revoke?: (token: string, done?: () => void) => void;
    };
  };
}

let gisScriptPromise: Promise<void> | null = null;

function loadGoogleIdentityScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Sign-In is only available in a browser.'));
  }
  const win = window as unknown as { google?: GisGlobal };
  if (win.google?.accounts?.oauth2) {
    return Promise.resolve();
  }
  if (gisScriptPromise) return gisScriptPromise;

  gisScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => reject(new Error('Could not load Google Identity script.')),
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gisScriptPromise = null;
      reject(new Error('Could not load Google Sign-In script from accounts.google.com.'));
    };
    document.head.appendChild(script);
  });

  return gisScriptPromise;
}

function toProfile(user: User): GoogleAccountProfile {
  return {
    uid: user.uid,
    displayName: user.displayName,
    email: user.email,
    photoURL: user.photoURL,
    authProvider: 'firebase',
  };
}

async function fetchDriveUserProfile(token: string): Promise<GoogleAccountProfile> {
  try {
    const res = await fetch(
      'https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress,photoLink)',
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    if (res.ok) {
      const data = (await res.json()) as {
        user?: { displayName?: string; emailAddress?: string; photoLink?: string };
      };
      if (data.user) {
        return {
          uid: data.user.emailAddress || 'gis-user',
          displayName: data.user.displayName || data.user.emailAddress || 'Google Account',
          email: data.user.emailAddress || null,
          photoURL: data.user.photoLink || null,
          authProvider: 'gis',
        };
      }
    }
  } catch {
    // Ignore optional profile lookup failures; Drive token itself is still valid.
  }
  return {
    uid: 'gis-user',
    displayName: 'Google Account',
    email: null,
    photoURL: null,
    authProvider: 'gis',
  };
}

async function signInWithGisFallback(): Promise<{
  user: GoogleAccountProfile;
  accessToken: string;
}> {
  const clientId = (firebaseConfig as { oAuthClientId?: string }).oAuthClientId;
  if (!clientId) {
    throw new Error('Google OAuth Client ID is missing in firebase-applet-config.json.');
  }

  await loadGoogleIdentityScript();
  const win = window as unknown as { google?: GisGlobal };
  const oauth2 = win.google?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error('Google Identity Services could not initialize.');
  }

  const token = await new Promise<string>((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: clientId,
      scope: SCOPES.join(' '),
      prompt: 'select_account',
      callback: (resp: GisTokenResponse) => {
        if (resp.error || !resp.access_token) {
          reject(
            new Error(resp.error_description || resp.error || 'Google authorization failed.')
          );
          return;
        }
        resolve(resp.access_token);
      },
      error_callback: (err) => {
        reject(new Error(err.message || err.type || 'Google Sign-In popup could not open.'));
      },
    });
    client.requestAccessToken({ prompt: 'select_account' });
  });

  cachedAccessToken = token;
  const profile = await fetchDriveUserProfile(token);
  cachedProfile = profile;
  return { user: profile, accessToken: token };
}

export function formatGoogleAuthError(err: unknown): string {
  const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: string }).code || '')
      : '';
  const rawMessage = err instanceof Error ? err.message : String(err || 'Google Sign-In failed.');

  if (
    code === 'auth/unauthorized-domain' ||
    code === 'auth/unauthorized-continue-uri' ||
    rawMessage.includes('unauthorized-domain') ||
    rawMessage.includes('redirect_uri_mismatch') ||
    rawMessage.includes('origin_mismatch')
  ) {
    return `Domain "${host}" is not authorized for Google Sign-In on Firebase project "${firebaseConfig.projectId}". Add "${host}" to Firebase Authentication -> Authorized domains and Google Cloud OAuth Authorized JavaScript origins.`;
  }

  if (code === 'auth/popup-blocked' || rawMessage.includes('popup_failed_to_open')) {
    return 'Google Sign-In popup was blocked by the browser. Please allow popups for this site and try again.';
  }

  if (code === 'auth/popup-closed-by-user' || rawMessage.includes('popup_closed')) {
    return 'Google Sign-In window was closed before completing login.';
  }

  if (code === 'auth/operation-not-allowed') {
    return `Google Sign-In provider is not enabled in Firebase Authentication for project "${firebaseConfig.projectId}".`;
  }

  return rawMessage;
}

export function getFirebaseProjectId(): string {
  return firebaseConfig.projectId;
}

export function initGoogleAuth(
  onAuthSuccess?: (user: GoogleAccountProfile, token: string) => void,
  onAuthFailure?: (cachedUser: GoogleAccountProfile | null) => void
) {
  if (typeof window !== 'undefined') {
    loadGoogleIdentityScript().catch(() => undefined);
  }
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      const profile = toProfile(user);
      cachedProfile = profile;
      if (cachedAccessToken) {
        onAuthSuccess?.(profile, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.(profile);
      }
    } else if (cachedAccessToken && cachedProfile?.authProvider === 'gis') {
      onAuthSuccess?.(cachedProfile, cachedAccessToken);
    } else if (!isSigningIn) {
      cachedAccessToken = null;
      cachedProfile = null;
      onAuthFailure?.(null);
    }
  });
}

export async function signInWithGoogle(): Promise<{
  user: GoogleAccountProfile;
  accessToken: string;
}> {
  try {
    isSigningIn = true;
    try {
      const result = await signInWithPopup(auth, provider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (!credential?.accessToken) {
        throw new Error('Google sign-in succeeded but no Drive access token was granted.');
      }
      cachedAccessToken = credential.accessToken;
      const profile = toProfile(result.user);
      cachedProfile = profile;
      return { user: profile, accessToken: cachedAccessToken };
    } catch (firebaseErr: unknown) {
      const code =
        typeof firebaseErr === 'object' && firebaseErr !== null && 'code' in firebaseErr
          ? String((firebaseErr as { code?: string }).code || '')
          : '';
      const msg = firebaseErr instanceof Error ? firebaseErr.message : '';
      const shouldFallbackToGis =
        code === 'auth/unauthorized-domain' ||
        code === 'auth/unauthorized-continue-uri' ||
        code === 'auth/operation-not-allowed' ||
        code === 'auth/internal-error' ||
        msg.includes('unauthorized-domain');

      if (!shouldFallbackToGis) {
        throw new Error(formatGoogleAuthError(firebaseErr));
      }

      try {
        return await signInWithGisFallback();
      } catch (gisErr) {
        const gisMsg = gisErr instanceof Error ? gisErr.message : String(gisErr || '');
        if (
          code === 'auth/unauthorized-domain' &&
          (gisMsg.includes('popup_closed') || gisMsg.includes('popup_failed_to_open'))
        ) {
          throw new Error(formatGoogleAuthError(firebaseErr));
        }
        throw new Error(formatGoogleAuthError(gisErr || firebaseErr));
      }
    }
  } finally {
    isSigningIn = false;
  }
}

export function getAccessToken(): string | null {
  return cachedAccessToken;
}

export function clearAccessToken(): void {
  cachedAccessToken = null;
}

export async function signOutGoogle(): Promise<void> {
  const tokenToRevoke = cachedAccessToken;
  cachedAccessToken = null;
  cachedProfile = null;
  if (typeof window !== 'undefined' && tokenToRevoke) {
    const win = window as unknown as { google?: GisGlobal };
    win.google?.accounts?.oauth2?.revoke?.(tokenToRevoke);
  }
  await signOut(auth);
}

async function driveFetch(url: string, token: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init?.headers || {}),
    },
  });
  if (res.status === 401) {
    cachedAccessToken = null;
    throw new Error('GOOGLE_AUTH_EXPIRED');
  }
  return res;
}

export async function ensureInkDriveFolder(token: string): Promise<{ id: string; name: string }> {
  const folderName = "PRATIK'S INK";
  const query = encodeURIComponent(
    `name = 'PRATIK\\'S INK' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
  );
  const listRes = await driveFetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name)&pageSize=5`,
    token
  );
  if (!listRes.ok) {
    throw new Error(`Could not query Google Drive folders (${listRes.status})`);
  }
  const data = (await listRes.json()) as { files?: Array<{ id: string; name: string }> };
  if (data.files && data.files.length > 0) {
    return data.files[0];
  }

  const createRes = await driveFetch('https://www.googleapis.com/drive/v3/files?fields=id,name', token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: folderName,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });
  if (!createRes.ok) {
    throw new Error(`Could not create PRATIK'S INK folder in Google Drive (${createRes.status})`);
  }
  return (await createRes.json()) as { id: string; name: string };
}

export async function listInkDriveFiles(token: string): Promise<{
  folderId: string;
  files: DriveFileSummary[];
}> {
  const folder = await ensureInkDriveFolder(token);
  const q = encodeURIComponent(`'${folder.id}' in parents and trashed = false`);
  const fields = encodeURIComponent('files(id,name,mimeType,size,modifiedTime,webViewLink)');
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=${fields}&orderBy=modifiedTime desc&pageSize=100`,
    token
  );
  if (!res.ok) {
    throw new Error(`Could not list Google Drive files (${res.status})`);
  }
  const data = (await res.json()) as { files?: DriveFileSummary[] };
  return { folderId: folder.id, files: data.files || [] };
}

export async function findDriveFileByName(
  token: string,
  folderId: string,
  fileName: string
): Promise<DriveFileSummary | null> {
  const escaped = fileName.replace(/'/g, "\\'");
  const q = encodeURIComponent(
    `'${folderId}' in parents and name = '${escaped}' and trashed = false`
  );
  const fields = encodeURIComponent('files(id,name,mimeType,size,modifiedTime,webViewLink)');
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=${fields}&pageSize=1`,
    token
  );
  if (!res.ok) return null;
  const data = (await res.json()) as { files?: DriveFileSummary[] };
  return data.files?.[0] || null;
}

export async function uploadNewDriveFile(
  token: string,
  params: {
    name: string;
    mimeType: string;
    blob: Blob;
    folderId: string;
    description?: string;
  }
): Promise<DriveFileSummary> {
  const metadata = {
    name: params.name,
    parents: [params.folderId],
    description: params.description || "Saved from PRATIK'S INK",
  };
  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', params.blob, params.name);

  const fields = encodeURIComponent('id,name,mimeType,size,modifiedTime,webViewLink');
  const res = await driveFetch(
    `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=${fields}`,
    token,
    {
      method: 'POST',
      body: form,
    }
  );
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Google Drive upload failed (${res.status}): ${errText.slice(0, 120)}`);
  }
  return (await res.json()) as DriveFileSummary;
}

export async function overwriteDriveFile(
  token: string,
  fileId: string,
  params: {
    name: string;
    mimeType: string;
    blob: Blob;
  }
): Promise<DriveFileSummary> {
  const metadata = {
    name: params.name,
    mimeType: params.mimeType,
  };
  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', params.blob, params.name);

  const fields = encodeURIComponent('id,name,mimeType,size,modifiedTime,webViewLink');
  const res = await driveFetch(
    `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(fileId)}?uploadType=multipart&fields=${fields}`,
    token,
    {
      method: 'PATCH',
      body: form,
    }
  );
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Google Drive update failed (${res.status}): ${errText.slice(0, 120)}`);
  }
  return (await res.json()) as DriveFileSummary;
}

export async function downloadDriveFileBlob(token: string, fileId: string): Promise<Blob> {
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    token
  );
  if (!res.ok) {
    throw new Error(`Could not download file from Google Drive (${res.status})`);
  }
  return await res.blob();
}

export async function deleteDriveFile(token: string, fileId: string): Promise<void> {
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    token,
    { method: 'DELETE' }
  );
  if (!res.ok) {
    throw new Error(`Could not delete file from Google Drive (${res.status})`);
  }
}
