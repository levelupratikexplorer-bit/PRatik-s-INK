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

export interface DriveFileSummary {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export function initGoogleAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: (cachedUser: User | null) => void
) {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.(user);
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.(null);
    }
  });
}

export async function signInWithGoogle(): Promise<{ user: User; accessToken: string }> {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Google sign-in succeeded but no Drive access token was granted.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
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
  cachedAccessToken = null;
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
