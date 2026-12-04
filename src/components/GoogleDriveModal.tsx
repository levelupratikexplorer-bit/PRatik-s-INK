import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  CloudDownload,
  CloudUpload,
  Copy,
  ExternalLink,
  FileText,
  FolderSync,
  HardDriveUpload,
  Loader2,
  LogOut,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { InkDocument } from '../types/ink';
import {
  DriveFileSummary,
  GoogleAccountProfile,
  deleteDriveFile,
  downloadDriveFileBlob,
  ensureInkDriveFolder,
  findDriveFileByName,
  getAccessToken,
  getFirebaseProjectId,
  listInkDriveFiles,
  overwriteDriveFile,
  uploadNewDriveFile,
} from '../lib/googleDrive';
import { exportFullBackup, getPdfBytes, restoreFullBackup, saveDocument, savePdfBytes } from '../lib/db';
import { buildDocumentPdfBlob, loadPdfDocument } from '../lib/pdfUtils';
import { GoogleSignInButton } from './PasswordProtectionModals';

interface GoogleDriveModalProps {
  open: boolean;
  initialTab?: 'save-doc' | 'vault';
  targetDoc?: InkDocument | null;
  googleUser: GoogleAccountProfile | null;
  needsAuth: boolean;
  signingIn: boolean;
  authError?: string | null;
  onGoogleSignIn: () => Promise<string | null>;
  onGoogleSignOut: () => Promise<void>;
  onClose: () => void;
  onDocSynced: (updatedDoc: InkDocument) => void;
  onImportedDoc: (newDoc: InkDocument) => void;
  onRestoredWorkspace: (data: {
    documents: InkDocument[];
    folders: any[];
    flashcardDecks?: any[];
    recordings?: any[];
    settings?: any;
  }) => void;
  onNotify: (msg: string) => void;
}

export const GoogleDriveModal: React.FC<GoogleDriveModalProps> = ({
  open,
  initialTab = 'vault',
  targetDoc,
  googleUser,
  needsAuth,
  signingIn,
  authError,
  onGoogleSignIn,
  onGoogleSignOut,
  onClose,
  onDocSynced,
  onImportedDoc,
  onRestoredWorkspace,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<'save-doc' | 'vault'>(
    targetDoc ? 'save-doc' : initialTab
  );
  const [saveFormat, setSaveFormat] = useState<'pdf' | 'editable' | 'both'>('both');
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [driveFiles, setDriveFiles] = useState<DriveFileSummary[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Explicit confirmation dialog for mutating/destructive Google Drive API operations
  const [pendingConfirm, setPendingConfirm] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    danger?: boolean;
    onConfirm: () => Promise<void>;
  } | null>(null);

  useEffect(() => {
    if (open) {
      setActiveTab(targetDoc ? 'save-doc' : initialTab);
      setErrorMsg(null);
      setPendingConfirm(null);
    }
  }, [open, targetDoc, initialTab]);

  const refreshDriveFiles = useCallback(async () => {
    const token = getAccessToken();
    if (!token) return;
    setLoadingFiles(true);
    setErrorMsg(null);
    try {
      const { files } = await listInkDriveFiles(token);
      setDriveFiles(files);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not load Google Drive files.');
    } finally {
      setLoadingFiles(false);
    }
  }, []);

  useEffect(() => {
    if (open && !needsAuth && getAccessToken()) {
      refreshDriveFiles();
    }
  }, [open, needsAuth, refreshDriveFiles]);

  if (!open) return null;

  const ensureTokenOrPrompt = async (): Promise<string | null> => {
    const existing = getAccessToken();
    if (existing) return existing;
    return await onGoogleSignIn();
  };

  const safeTitle = (title: string) =>
    (title || 'pratiks-ink-note').replace(/[^a-z0-9-_ ]/gi, '').trim() || 'note';

  const executeSaveDoc = async (overwriteMode: 'overwrite' | 'new') => {
    if (!targetDoc) return;
    const token = await ensureTokenOrPrompt();
    if (!token) return;

    setBusyMessage("Preparing document for Google Drive...");
    setErrorMsg(null);
    try {
      const folder = await ensureInkDriveFolder(token);
      const baseName = safeTitle(targetDoc.title);
      const pdfBytes = targetDoc.pdfDataKey ? await getPdfBytes(targetDoc.pdfDataKey) : null;
      let latestDriveId = targetDoc.driveFileId;

      if (saveFormat === 'pdf' || saveFormat === 'both') {
        setBusyMessage('Rendering PDF pages...');
        const pdfBlob = await buildDocumentPdfBlob({
          doc: targetDoc,
          scaleFactor: 2,
          includeBackground: true,
          pdfBytes,
        });
        const pdfName = `${baseName}.pdf`;
        const existingPdf = await findDriveFileByName(token, folder.id, pdfName);
        if (existingPdf && overwriteMode === 'overwrite') {
          await overwriteDriveFile(token, existingPdf.id, {
            name: pdfName,
            mimeType: 'application/pdf',
            blob: pdfBlob,
          });
        } else {
          const uploadName =
            existingPdf && overwriteMode === 'new'
              ? `${baseName} (${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}).pdf`
              : pdfName;
          await uploadNewDriveFile(token, {
            name: uploadName,
            mimeType: 'application/pdf',
            blob: pdfBlob,
            folderId: folder.id,
            description: `PDF export of "${targetDoc.title}" from PRATIK'S INK`,
          });
        }
      }

      if (saveFormat === 'editable' || saveFormat === 'both') {
        setBusyMessage('Uploading editable PRATIK’S INK file...');
        const editableName = `${baseName}.pratikink.json`;
        const editableBlob = new Blob([JSON.stringify(targetDoc, null, 2)], {
          type: 'application/json',
        });
        const existingJson = await findDriveFileByName(token, folder.id, editableName);
        if (existingJson && overwriteMode === 'overwrite') {
          const updated = await overwriteDriveFile(token, existingJson.id, {
            name: editableName,
            mimeType: 'application/json',
            blob: editableBlob,
          });
          latestDriveId = updated.id;
        } else {
          const uploadName =
            existingJson && overwriteMode === 'new'
              ? `${baseName} (${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}).pratikink.json`
              : editableName;
          const uploaded = await uploadNewDriveFile(token, {
            name: uploadName,
            mimeType: 'application/json',
            blob: editableBlob,
            folderId: folder.id,
            description: `Editable PRATIK'S INK document: ${targetDoc.title}`,
          });
          latestDriveId = uploaded.id;
        }
      }

      const syncedDoc: InkDocument = {
        ...targetDoc,
        driveFileId: latestDriveId,
        driveSyncedAt: Date.now(),
      };
      onDocSynced(syncedDoc);
      onNotify(`Saved "${targetDoc.title}" to Google Drive.`);
      await refreshDriveFiles();
      setActiveTab('vault');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Upload to Google Drive failed.');
    } finally {
      setBusyMessage(null);
    }
  };

  const handleSaveDocClick = async () => {
    if (!targetDoc) return;
    const token = await ensureTokenOrPrompt();
    if (!token) return;
    setBusyMessage('Checking Google Drive folder...');
    setErrorMsg(null);
    try {
      const folder = await ensureInkDriveFolder(token);
      const baseName = safeTitle(targetDoc.title);
      const conflicts: string[] = [];
      if (saveFormat === 'pdf' || saveFormat === 'both') {
        const hit = await findDriveFileByName(token, folder.id, `${baseName}.pdf`);
        if (hit) conflicts.push(hit.name);
      }
      if (saveFormat === 'editable' || saveFormat === 'both') {
        const hit = await findDriveFileByName(token, folder.id, `${baseName}.pratikink.json`);
        if (hit) conflicts.push(hit.name);
      }
      setBusyMessage(null);

      if (conflicts.length > 0) {
        setPendingConfirm({
          title: 'Overwrite existing file in Google Drive?',
          description: `${conflicts.join(' and ')} already exists in your PRATIK'S INK Google Drive folder. Do you want to update the existing file(s)?`,
          confirmLabel: 'Overwrite in Drive',
          onConfirm: async () => {
            await executeSaveDoc('overwrite');
          },
        });
      } else {
        await executeSaveDoc('overwrite');
      }
    } catch (err) {
      setBusyMessage(null);
      setErrorMsg(err instanceof Error ? err.message : 'Could not inspect Google Drive folder.');
    }
  };

  const handleBackupWorkspaceClick = async () => {
    const token = await ensureTokenOrPrompt();
    if (!token) return;
    const backupName = 'PRATIKS-INK-Workspace-Backup.json';
    setBusyMessage('Checking existing Drive backup...');
    setErrorMsg(null);
    try {
      const folder = await ensureInkDriveFolder(token);
      const existing = await findDriveFileByName(token, folder.id, backupName);
      setBusyMessage(null);

      const performBackup = async () => {
        setBusyMessage('Uploading full workspace backup to Google Drive...');
        try {
          const jsonText = await exportFullBackup();
          const blob = new Blob([jsonText], { type: 'application/json' });
          if (existing) {
            await overwriteDriveFile(token, existing.id, {
              name: backupName,
              mimeType: 'application/json',
              blob,
            });
          } else {
            await uploadNewDriveFile(token, {
              name: backupName,
              mimeType: 'application/json',
              blob,
              folderId: folder.id,
              description: "Complete PRATIK'S INK offline workspace backup",
            });
          }
          onNotify('Complete workspace backup saved to Google Drive.');
          await refreshDriveFiles();
        } finally {
          setBusyMessage(null);
        }
      };

      if (existing) {
        setPendingConfirm({
          title: 'Overwrite Workspace Backup in Google Drive?',
          description: `This will replace the existing "${backupName}" file in your Google Drive with your current notebooks, folders, flashcards, and settings.`,
          confirmLabel: 'Overwrite Backup',
          onConfirm: performBackup,
        });
      } else {
        await performBackup();
      }
    } catch (err) {
      setBusyMessage(null);
      setErrorMsg(err instanceof Error ? err.message : 'Backup failed.');
    }
  };

  const handleImportDriveFile = async (file: DriveFileSummary) => {
    const token = await ensureTokenOrPrompt();
    if (!token) return;
    setBusyMessage(`Downloading "${file.name}" from Google Drive...`);
    setErrorMsg(null);
    try {
      const blob = await downloadDriveFileBlob(token, file.id);
      if (file.name.endsWith('.json') || file.mimeType === 'application/json') {
        const text = await blob.text();
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed.documents)) {
          const restored = await restoreFullBackup(text);
          onRestoredWorkspace(restored);
          onNotify(`Restored ${restored.documents.length} document(s) from Google Drive.`);
          onClose();
          return;
        }
        if (parsed.id && parsed.kind && Array.isArray(parsed.pages)) {
          const imported: InkDocument = {
            ...parsed,
            driveFileId: file.id,
            driveSyncedAt: Date.now(),
            updatedAt: Date.now(),
          };
          await saveDocument(imported);
          onImportedDoc(imported);
          onNotify(`Imported "${imported.title}" from Google Drive.`);
          onClose();
          return;
        }
      }

      if (file.mimeType === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
        const bytes = await blob.arrayBuffer();
        const proxy = await loadPdfDocument(bytes);
        const pdfKey = `pdfblob-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        await savePdfBytes(pdfKey, bytes);
        const now = Date.now();
        const paper = {
          template: 'blank' as const,
          backgroundColor: '#FFFFFF',
          lineColor: '#CBD5E1',
          lineSpacing: 28,
          lineOpacity: 0.5,
          size: 'A4' as const,
          orientation: 'portrait' as const,
        };
        const pages = Array.from({ length: proxy.numPages }, (_, idx) => ({
          id: `page-${now}-${idx}`,
          order: idx,
          paper: { ...paper },
          strokes: [],
          shapes: [],
          textBoxes: [],
          images: [],
          tapes: [],
          tables: [],
          updatedAt: now,
        }));
        const doc: InkDocument = {
          id: `pdf-${now}`,
          kind: 'pdf',
          title: file.name,
          subject: 'Google Drive PDF',
          tags: ['pdf', 'google-drive'],
          folderId: null,
          workspaceId: 'ws-personal',
          starred: false,
          trashed: false,
          createdAt: now,
          updatedAt: now,
          lastOpenedAt: now,
          cover: {
            pattern: 'monogram',
            primaryColor: '#1E293B',
            accentColor: '#38BDF8',
            badgeText: `PDF · ${proxy.numPages}P`,
          },
          paperDefaults: paper,
          pages,
          pdfDataKey: pdfKey,
          pdfPageCount: proxy.numPages,
          driveFileId: file.id,
          driveSyncedAt: now,
        };
        await saveDocument(doc);
        onImportedDoc(doc);
        onNotify(`Imported "${file.name}" from Google Drive.`);
        onClose();
        return;
      }

      onNotify('Unsupported file format for import.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to import file from Google Drive.');
    } finally {
      setBusyMessage(null);
    }
  };

  const handleRequestDeleteDriveFile = (file: DriveFileSummary) => {
    setPendingConfirm({
      title: `Delete "${file.name}" from Google Drive?`,
      description:
        'This permanently deletes this file from your Google Drive PRATIK\'S INK folder. Local copies on this device remain untouched.',
      confirmLabel: 'Delete from Drive',
      danger: true,
      onConfirm: async () => {
        const token = await ensureTokenOrPrompt();
        if (!token) return;
        setBusyMessage(`Deleting "${file.name}"...`);
        try {
          await deleteDriveFile(token, file.id);
          setDriveFiles((prev) => prev.filter((f) => f.id !== file.id));
          onNotify(`Deleted "${file.name}" from Google Drive.`);
        } catch (err) {
          setErrorMsg(err instanceof Error ? err.message : 'Could not delete file from Google Drive.');
        } finally {
          setBusyMessage(null);
        }
      },
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
              <Cloud className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display font-bold text-base truncate">
                Google Account &amp; Drive Sync
              </h3>
              <p className="text-[11px] text-[var(--text-secondary)] truncate">
                Save notebooks, PDFs, and full workspace backups to your Google Drive.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Google Auth Banner */}
        <div className="px-5 py-3.5 bg-[var(--bg-main)] border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
          {googleUser && !needsAuth ? (
            <>
              <div className="flex items-center gap-3 min-w-0">
                {googleUser.photoURL ? (
                  <img
                    src={googleUser.photoURL}
                    alt={googleUser.displayName || 'Google User'}
                    className="w-9 h-9 rounded-full object-cover border border-[var(--border-subtle)]"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-[var(--accent)] text-white flex items-center justify-center font-bold text-xs">
                    {(googleUser.displayName || googleUser.email || 'G').slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-xs font-semibold flex items-center gap-1.5 truncate">
                    <span>{googleUser.displayName || 'Google Account'}</span>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)] truncate">
                    {googleUser.email}
                  </div>
                </div>
              </div>
              <button
                onClick={onGoogleSignOut}
                className="px-3 py-1.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] hover:border-[var(--danger)]/40 text-xs font-medium flex items-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign out
              </button>
            </>
          ) : (
            <>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold">
                  {googleUser
                    ? `Reconnect ${googleUser.email || 'Google Account'}`
                    : 'Sign in with Google'}
                </div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  Connect your Google account to save documents directly into a PRATIK&apos;S INK Drive folder.
                </div>
              </div>
              <GoogleSignInButton
                onClick={onGoogleSignIn}
                loading={signingIn}
                label={googleUser ? 'Reconnect Google Drive' : 'Sign in with Google'}
              />
            </>
          )}
        </div>

        {/* Mode Tabs */}
        {targetDoc && (
          <div className="px-5 pt-3 flex items-center gap-2 border-b border-[var(--border-subtle)]">
            <button
              onClick={() => setActiveTab('save-doc')}
              className={`px-3 py-2 text-xs font-semibold border-b-2 -mb-px ${
                activeTab === 'save-doc'
                  ? 'border-[var(--accent)] text-[var(--accent)]'
                  : 'border-transparent text-[var(--text-secondary)]'
              }`}
            >
              Save &ldquo;{targetDoc.title}&rdquo;
            </button>
            <button
              onClick={() => setActiveTab('vault')}
              className={`px-3 py-2 text-xs font-semibold border-b-2 -mb-px ${
                activeTab === 'vault'
                  ? 'border-[var(--accent)] text-[var(--accent)]'
                  : 'border-transparent text-[var(--text-secondary)]'
              }`}
            >
              Drive Vault ({driveFiles.length})
            </button>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {(errorMsg || authError) && (
            <div className="px-3.5 py-3 rounded-xl bg-[var(--danger)]/10 border border-[var(--danger)]/30 text-xs text-[var(--danger)] space-y-2.5">
              <div className="font-medium leading-relaxed">{errorMsg || authError}</div>
              {(errorMsg || authError || '').toLowerCase().includes('domain') && (
                <div className="space-y-2 pt-1 border-t border-[var(--danger)]/20 text-[11px] text-[var(--text-secondary)]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      Project: <span className="font-mono-tech">{getFirebaseProjectId()}</span> · Domain:{' '}
                      <span className="font-mono-tech text-[var(--text-primary)]">
                        {typeof window !== 'undefined' ? window.location.hostname : ''}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (typeof window !== 'undefined' && navigator.clipboard) {
                          navigator.clipboard.writeText(window.location.hostname);
                          onNotify(`Copied "${window.location.hostname}"`);
                        }
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] font-medium inline-flex items-center gap-1"
                    >
                      <Copy className="w-3 h-3" />
                      Copy Domain
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={`https://console.firebase.google.com/project/${encodeURIComponent(getFirebaseProjectId())}/authentication/settings`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent)] font-medium inline-flex items-center gap-1"
                    >
                      <ExternalLink className="w-3 h-3" />
                      Firebase Authorized Domains
                    </a>
                    <a
                      href={`https://console.cloud.google.com/apis/credentials?project=${encodeURIComponent(getFirebaseProjectId())}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent)] font-medium inline-flex items-center gap-1"
                    >
                      <ExternalLink className="w-3 h-3" />
                      Google Cloud OAuth Origins
                    </a>
                  </div>
                </div>
              )}
            </div>
          )}

          {busyMessage && (
            <div className="px-3.5 py-3 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-medium flex items-center gap-2.5">
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              <span>{busyMessage}</span>
            </div>
          )}

          {activeTab === 'save-doc' && targetDoc ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] space-y-1">
                <div className="text-xs font-semibold">Document: {targetDoc.title}</div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  {targetDoc.pages.length} page(s) · Target folder: Google Drive / PRATIK&apos;S INK
                  {targetDoc.driveSyncedAt
                    ? ` · Last saved ${new Date(targetDoc.driveSyncedAt).toLocaleString()}`
                    : ''}
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  Choose Format to Save in Google Drive
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {[
                    {
                      id: 'pdf' as const,
                      title: 'PDF Document',
                      desc: 'Annotated multi-page PDF readable anywhere',
                    },
                    {
                      id: 'editable' as const,
                      title: 'Editable Notebook',
                      desc: 'Full lossless .pratikink.json backup',
                    },
                    {
                      id: 'both' as const,
                      title: 'Both PDF + Editable',
                      desc: 'Recommended for reading and restoring',
                    },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => setSaveFormat(opt.id)}
                      className={`p-3 rounded-xl border text-left ink-transition ${
                        saveFormat === opt.id
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-main)] hover:bg-[var(--bg-elevated)]'
                      }`}
                    >
                      <div className="text-xs font-semibold">{opt.title}</div>
                      <div className="text-[11px] text-[var(--text-secondary)] mt-1">{opt.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
                >
                  Cancel
                </button>
                <button
                  disabled={Boolean(busyMessage) || signingIn}
                  onClick={handleSaveDocClick}
                  className="px-4 py-2.5 rounded-xl bg-[var(--accent)] text-white text-xs font-semibold flex items-center gap-2 hover:opacity-95 disabled:opacity-50"
                >
                  <CloudUpload className="w-4 h-4" />
                  Save to Google Drive
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-semibold">PRATIK&apos;S INK Folder on Google Drive</h4>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    Import saved notebooks/PDFs or upload a complete workspace snapshot.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    disabled={loadingFiles || needsAuth}
                    onClick={refreshDriveFiles}
                    className="px-3 py-1.5 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] text-xs font-medium flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingFiles ? 'animate-spin' : ''}`} />
                    Refresh
                  </button>
                  <button
                    disabled={Boolean(busyMessage) || signingIn}
                    onClick={handleBackupWorkspaceClick}
                    className="px-3 py-1.5 rounded-xl bg-[var(--accent)] text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <HardDriveUpload className="w-3.5 h-3.5" />
                    Backup All to Drive
                  </button>
                </div>
              </div>

              {needsAuth ? (
                <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-main)] py-10 px-4 text-center space-y-3">
                  <FolderSync className="w-8 h-8 mx-auto text-[var(--accent)]" />
                  <p className="text-xs text-[var(--text-secondary)] max-w-sm mx-auto">
                    Sign in with Google above to browse your saved PRATIK&apos;S INK files and cloud backups.
                  </p>
                  <GoogleSignInButton onClick={onGoogleSignIn} loading={signingIn} />
                </div>
              ) : driveFiles.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-main)] py-10 px-4 text-center text-xs text-[var(--text-secondary)]">
                  {loadingFiles
                    ? 'Loading files from Google Drive...'
                    : 'No files saved in your PRATIK’S INK Google Drive folder yet.'}
                </div>
              ) : (
                <div className="space-y-2">
                  {driveFiles.map((file) => (
                    <div
                      key={file.id}
                      className="p-3 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <FileText className="w-4 h-4 text-[var(--accent)] shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">{file.name}</div>
                          <div className="text-[11px] text-[var(--text-secondary)]">
                            {file.modifiedTime
                              ? new Date(file.modifiedTime).toLocaleString()
                              : 'Synced'}
                            {file.size
                              ? ` · ${Math.max(1, Math.round(Number(file.size) / 1024))} KB`
                              : ''}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => handleImportDriveFile(file)}
                          className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] hover:border-[var(--accent)] text-[11px] font-medium flex items-center gap-1"
                          title="Import into PRATIK'S INK"
                        >
                          <CloudDownload className="w-3.5 h-3.5 text-[var(--accent)]" />
                          Import
                        </button>
                        {file.webViewLink && /^https?:\/\//i.test(file.webViewLink) && (
                          <a
                            href={file.webViewLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                            title="View in Google Drive"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <button
                          onClick={() => handleRequestDeleteDriveFile(file)}
                          className="p-1.5 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--danger)] hover:bg-[var(--danger)]/10"
                          title="Delete from Google Drive"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Explicit Confirmation Modal for Drive Overwrites / Deletions */}
      {pendingConfirm && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4"
          onClick={() => setPendingConfirm(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-5 space-y-4 shadow-2xl"
          >
            <h4 className="font-display font-bold text-sm">{pendingConfirm.title}</h4>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {pendingConfirm.description}
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setPendingConfirm(null)}
                className="px-4 py-2 rounded-xl text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  const action = pendingConfirm.onConfirm;
                  setPendingConfirm(null);
                  await action();
                }}
                className={`px-4 py-2 rounded-xl text-xs font-semibold text-white ${
                  pendingConfirm.danger ? 'bg-[var(--danger)]' : 'bg-[var(--accent)]'
                }`}
              >
                {pendingConfirm.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
