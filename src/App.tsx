import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  BookOpenCheck,
  Clock,
  Cloud,
  FileText,
  Folder,
  GitBranch,
  HardDrive,
  Home,
  LayoutTemplate,
  Lock,
  Menu,
  Mic,
  PanelLeftClose,
  PanelLeftOpen,
  PenTool,
  Plus,
  Search,
  Settings,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  ActiveNavSection,
  AppNotification,
  AppSettings,
  AudioRecordingItem,
  DocumentKind,
  FlashcardDeck,
  FolderItem,
  InkDocument,
  OpenTab,
  PageTemplateId,
  WorkspaceItem,
} from './types/ink';
import {
  DEFAULT_SETTINGS,
  DEFAULT_WORKSPACES,
  createDocId,
  deleteAudioRecording,
  deleteDocumentPermanently,
  deleteFlashcardDeck,
  deleteFolder,
  estimateStorageUsage,
  getPdfBytes,
  loadInitialWorkspaceData,
  makeBlankPage,
  saveAudioRecording,
  saveDocument,
  saveFlashcardDeck,
  saveFolder,
  saveNotifications,
  savePdfBytes,
  saveRecentSearches,
  saveSettings,
} from './lib/db';
import { loadPdfDocument } from './lib/pdfUtils';
import { TemplateCatalogItem } from './lib/paperTemplates';
import { HomeDashboard } from './components/HomeDashboard';
import { DocumentLibraryView } from './components/DocumentLibraryView';
import { TemplatesGallery } from './components/TemplatesGallery';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { SettingsView } from './components/SettingsView';
import { NotebookCreateModal } from './components/NotebookCreateModal';
import { SplitWorkspaceShell } from './components/SplitWorkspaceShell';
import { FlashcardsView } from './components/FlashcardsView';
import { RecordingsView } from './components/RecordingsView';
import { WebClipperModal } from './components/WebClipperModal';
import { ExportModal } from './components/ExportModal';
import { DocumentCardThumbnail } from './components/DocumentCardThumbnail';
import { ContextTarget } from './components/LibraryContextDialogs';
import {
  GoogleSignInButton,
  PasswordLockModal,
  PasswordModalRequest,
  WorkspaceLockScreen,
} from './components/PasswordProtectionModals';
import { GoogleDriveModal } from './components/GoogleDriveModal';
import { BrandLogo } from './components/BrandLogo';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import {
  GoogleAccountProfile,
  getAccessToken,
  initGoogleAuth,
  signInWithGoogle,
  signOutGoogle,
} from './lib/googleDrive';

interface ToastState {
  message: string;
  undoLabel?: string;
  onUndo?: () => void;
}

export default function App() {
  const [loading, setLoading] = useState(true);
  const [documents, setDocuments] = useState<InkDocument[]>([]);
  const [folders, setFolders] = useState<FolderItem[]>([]);
  const [flashcardDecks, setFlashcardDecks] = useState<FlashcardDeck[]>([]);
  const [recordings, setRecordings] = useState<AudioRecordingItem[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [workspaces, setWorkspaces] = useState<WorkspaceItem[]>(DEFAULT_WORKSPACES);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>('ws-personal');

  const [activeNav, setActiveNav] = useState<ActiveNavSection>('library');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);

  // Multi-tab & split-screen editor state
  const [openTabs, setOpenTabs] = useState<OpenTab[]>([]);
  const [activeTabDocId, setActiveTabDocId] = useState<string | null>(null);
  const [splitDocId, setSplitDocId] = useState<string | null>(null);

  // Modals & Utilities
  const [createModalState, setCreateModalState] = useState<{
    open: boolean;
    kind: DocumentKind;
    template?: PageTemplateId;
    folderId?: string | null;
  }>({ open: false, kind: 'notebook' });
  const [searchOpen, setSearchOpen] = useState(false);
  const [webClipperOpen, setWebClipperOpen] = useState(false);
  const [exportModalState, setExportModalState] = useState<{
    doc: InkDocument | null;
    pdfBytes: ArrayBuffer | null;
  }>({ doc: null, pdfBytes: null });

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [storageMb, setStorageMb] = useState<string>('0.0 MB');
  const [confirmDialog, setConfirmDialog] = useState<{
    title: string;
    detail: string;
    onConfirm: () => void;
  } | null>(null);

  // Workspace & Document/Folder Password Protection (session unlocks kept in memory only)
  const [pinUnlocked, setPinUnlocked] = useState(false);
  const [unlockedDocIds, setUnlockedDocIds] = useState<string[]>([]);
  const [unlockedFolderIds, setUnlockedFolderIds] = useState<string[]>([]);
  const [passwordModalRequest, setPasswordModalRequest] = useState<PasswordModalRequest | null>(null);

  // Google Sign-In & Drive State (OAuth access token kept in memory inside googleDrive.ts)
  const [googleUser, setGoogleUser] = useState<GoogleAccountProfile | null>(null);
  const [googleNeedsAuth, setGoogleNeedsAuth] = useState(true);
  const [signingInGoogle, setSigningInGoogle] = useState(false);
  const [googleAuthError, setGoogleAuthError] = useState<string | null>(null);
  const [driveModalState, setDriveModalState] = useState<{
    open: boolean;
    tab: 'save-doc' | 'vault';
    targetDoc: InkDocument | null;
  }>({ open: false, tab: 'vault', targetDoc: null });

  const pdfInputRef = useRef<HTMLInputElement>(null);

  const notify = (message: string, undoAction?: { label?: string; onUndo: () => void }) => {
    setToast({
      message,
      undoLabel: undoAction?.label || (undoAction ? 'Undo' : undefined),
      onUndo: undoAction?.onUndo,
    });
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.onUndo ? 5000 : 3200);
    return () => clearTimeout(t);
  }, [toast]);

  // Load IndexedDB state on mount
  useEffect(() => {
    loadInitialWorkspaceData().then((data) => {
      setDocuments(data.documents);
      setFolders(data.folders);
      setFlashcardDecks(data.flashcardDecks);
      setRecordings(data.recordings);
      setSettings(data.settings);
      setRecentSearches(data.recentSearches);
      setNotifications(data.notifications);
      setWorkspaces(data.workspaces);
      setLoading(false);
    });
  }, []);

  // Apply theme & accent CSS variables
  useEffect(() => {
    const root = document.documentElement;
    const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
    const isDark = settings.theme === 'dark' || (settings.theme === 'system' && prefersDark);
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');

    if (settings.accentColor) {
      root.style.setProperty('--accent', settings.accentColor);
      root.style.setProperty('--accent-hover', settings.accentColor);
    }
  }, [settings.theme, settings.accentColor]);

  // Refresh storage usage whenever documents/recordings change
  useEffect(() => {
    estimateStorageUsage().then((est) => {
      setStorageMb(`${(est.usedBytes / (1024 * 1024)).toFixed(1)} MB`);
    });
  }, [documents.length, recordings.length]);

  // Initialize Firebase Google Auth state listener
  useEffect(() => {
    const unsubscribe = initGoogleAuth(
      (user) => {
        setGoogleUser(user);
        setGoogleNeedsAuth(false);
      },
      (cachedUser) => {
        setGoogleUser(cachedUser);
        setGoogleNeedsAuth(true);
      }
    );
    return () => unsubscribe();
  }, []);

  // Auto-lock workspace & sensitive notes after configured inactivity timeout
  useEffect(() => {
    const mins = settings.autoLockMinutes || 0;
    const hasWorkspaceLock =
      settings.pinLockEnabled &&
      (Boolean(settings.appPasswordHash) || settings.pinCode.length === 4);
    if (!hasWorkspaceLock || !pinUnlocked || mins <= 0) return;

    let timer: number | null = null;
    const resetTimer = () => {
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        setPinUnlocked(false);
        setUnlockedDocIds([]);
        setUnlockedFolderIds([]);
      }, mins * 60 * 1000);
    };
    const events = ['pointerdown', 'keydown', 'wheel', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
    resetTimer();
    return () => {
      if (timer) window.clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [settings.autoLockMinutes, settings.pinLockEnabled, settings.appPasswordHash, settings.pinCode, pinUnlocked]);

  // Cmd+K / Ctrl+K quick search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
      if (e.key === 'Escape') {
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const workspaceDocs = useMemo(
    () => documents.filter((d) => d.workspaceId === activeWorkspaceId || !d.workspaceId),
    [documents, activeWorkspaceId]
  );

  const workspaceFolders = useMemo(
    () => folders.filter((f) => f.workspaceId === activeWorkspaceId || !f.workspaceId),
    [folders, activeWorkspaceId]
  );

  const requireDocUnlocked = (doc: InkDocument, onProceed: () => void) => {
    if (doc.passwordHash && doc.passwordSalt && !unlockedDocIds.includes(doc.id)) {
      setPasswordModalRequest({
        mode: 'unlock',
        targetKind: 'doc',
        targetId: doc.id,
        targetTitle: doc.title,
        hasPassword: true,
        passwordHash: doc.passwordHash,
        passwordSalt: doc.passwordSalt,
        passwordHint: doc.passwordHint,
        onUnlocked: () => {
          setUnlockedDocIds((prev) => (prev.includes(doc.id) ? prev : [...prev, doc.id]));
          onProceed();
        },
      });
      return;
    }
    onProceed();
  };

  const requireFolderUnlocked = (folderId: string | null, onProceed: () => void) => {
    if (!folderId) {
      onProceed();
      return;
    }
    const folder = folders.find((f) => f.id === folderId);
    if (folder?.passwordHash && folder.passwordSalt && !unlockedFolderIds.includes(folder.id)) {
      setPasswordModalRequest({
        mode: 'unlock',
        targetKind: 'folder',
        targetId: folder.id,
        targetTitle: folder.name,
        hasPassword: true,
        passwordHash: folder.passwordHash,
        passwordSalt: folder.passwordSalt,
        passwordHint: folder.passwordHint,
        onUnlocked: () => {
          setUnlockedFolderIds((prev) =>
            prev.includes(folder.id) ? prev : [...prev, folder.id]
          );
          onProceed();
        },
      });
      return;
    }
    onProceed();
  };

  const handleOpenFolderSafe = (folderId: string | null) => {
    requireFolderUnlocked(folderId, () => {
      setSelectedFolderId(folderId);
    });
  };

  // Open document in multi-tab editor (gated by document password if protected)
  const handleOpenDoc = (id: string) => {
    const target = documents.find((d) => d.id === id);
    if (!target) return;
    requireDocUnlocked(target, () => {
      const updated = { ...target, lastOpenedAt: Date.now() };
      setDocuments((prev) => prev.map((d) => (d.id === id ? updated : d)));
      saveDocument(updated);
      setOpenTabs((prev) =>
        prev.some((t) => t.docId === id) ? prev : [...prev, { id: createDocId('tab'), docId: id }]
      );
      setActiveTabDocId(id);
    });
  };

  // Open second document into Split Screen alongside active (gated by document password)
  const handleOpenSplitDoc = (id: string) => {
    const target = documents.find((d) => d.id === id);
    if (!target) return;
    requireDocUnlocked(target, () => {
      const updated = { ...target, lastOpenedAt: Date.now() };
      setDocuments((prev) => prev.map((d) => (d.id === id ? updated : d)));
      saveDocument(updated);
      setOpenTabs((prev) =>
        prev.some((t) => t.docId === id) ? prev : [...prev, { id: createDocId('tab'), docId: id }]
      );

      if (activeTabDocId && activeTabDocId !== id) {
        setSplitDocId(id);
      } else {
        const other = workspaceDocs.find((d) => !d.trashed && d.id !== id && !d.passwordHash);
        setActiveTabDocId(id);
        if (other) {
          setSplitDocId(other.id);
        }
      }
    });
  };

  const handleCloseTab = (docId: string) => {
    setOpenTabs((prev) => {
      const remaining = prev.filter((t) => t.docId !== docId);
      if (splitDocId === docId) setSplitDocId(null);
      if (activeTabDocId === docId) {
        setActiveTabDocId(remaining.length > 0 ? remaining[remaining.length - 1].docId : null);
      }
      return remaining;
    });
  };

  const handlePinTab = (docId: string) => {
    setOpenTabs((prev) =>
      prev.map((t) => (t.docId === docId ? { ...t, pinned: !t.pinned } : t))
    );
  };

  const handleUpdateDoc = (updated: InkDocument) => {
    setDocuments((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
    saveDocument(updated);
  };

  const handleCreateDoc = (doc: InkDocument) => {
    setDocuments((prev) => [doc, ...prev]);
    saveDocument(doc);
    setOpenTabs((prev) => [...prev, { id: createDocId('tab'), docId: doc.id }]);
    setActiveTabDocId(doc.id);
    notify(`Created "${doc.title}"`);
  };

  const handleQuickBlankNote = () => {
    const now = Date.now();
    const isDarkTheme = settings.theme === 'dark';
    const paper = {
      template: 'ruled' as PageTemplateId,
      backgroundColor: isDarkTheme ? '#181A20' : '#FFFFFF',
      lineColor: isDarkTheme ? '#3A3F4B' : '#CBD5E1',
      lineSpacing: 30,
      lineOpacity: 0.7,
      size: settings.defaultSize,
      orientation: settings.defaultOrientation,
    };
    const doc: InkDocument = {
      id: createDocId('note'),
      kind: 'notebook',
      title: `Quick Note · ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`,
      subject: 'Quick Note',
      tags: ['quick-note'],
      folderId: selectedFolderId,
      workspaceId: activeWorkspaceId,
      starred: false,
      trashed: false,
      createdAt: now,
      updatedAt: now,
      lastOpenedAt: now,
      cover: {
        pattern: 'minimal',
        primaryColor: settings.defaultCoverColor || '#38BDF8',
        accentColor: settings.accentColor,
        badgeText: 'NOTE',
      },
      paperDefaults: paper,
      pages: [makeBlankPage(paper, 0)],
    };
    handleCreateDoc(doc);
  };

  const handleCreateKind = (kind: DocumentKind) => {
    if (kind === 'mindmap') {
      const now = Date.now();
      const doc: InkDocument = {
        id: createDocId('mm'),
        kind: 'mindmap',
        title: `Mind Map · ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`,
        subject: 'Mind Map',
        tags: ['mind-map'],
        folderId: selectedFolderId,
        workspaceId: activeWorkspaceId,
        starred: false,
        trashed: false,
        createdAt: now,
        updatedAt: now,
        lastOpenedAt: now,
        cover: {
          pattern: 'contour',
          primaryColor: '#8B5CF6',
          accentColor: '#EDE9FE',
          badgeText: 'MIND MAP',
        },
        paperDefaults: {
          template: 'blank',
          backgroundColor: '#FFFFFF',
          lineColor: '#CBD5E1',
          lineSpacing: 30,
          lineOpacity: 0.6,
          size: 'Infinite',
          orientation: 'landscape',
        },
        pages: [],
        mindMapData: {
          nodes: [
            {
              id: 'root',
              x: 420,
              y: 260,
              text: 'Central Topic',
              parentId: null,
              color: '#4F6EF7',
              textColor: '#FFFFFF',
              shape: 'rounded',
            },
            {
              id: 'n1',
              x: 190,
              y: 160,
              text: 'Key Concept A',
              parentId: 'root',
              color: '#E0F2FE',
              textColor: '#0F172A',
              shape: 'pill',
            },
            {
              id: 'n2',
              x: 660,
              y: 160,
              text: 'Key Concept B',
              parentId: 'root',
              color: '#DCFCE7',
              textColor: '#0F172A',
              shape: 'pill',
            },
          ],
          edges: [
            { id: 'e1', fromId: 'root', toId: 'n1', style: 'curved', arrow: true },
            { id: 'e2', fromId: 'root', toId: 'n2', style: 'curved', arrow: true },
          ],
        },
      };
      handleCreateDoc(doc);
      return;
    }

    setCreateModalState({
      open: true,
      kind,
      template: kind === 'drawing' ? 'blank' : settings.defaultPaper,
      folderId: selectedFolderId,
    });
  };

  const handleUseTemplate = (item: TemplateCatalogItem) => {
    const now = Date.now();
    const paper = {
      template: item.id,
      backgroundColor: item.defaultBg,
      lineColor: item.defaultLineColor,
      lineSpacing: item.defaultSpacing,
      lineOpacity: 0.72,
      size: item.defaultSize,
      orientation: item.defaultOrientation,
    };
    const doc: InkDocument = {
      id: createDocId('tpl'),
      kind: 'notebook',
      title: item.title,
      subject: item.category,
      tags: [item.id],
      folderId: selectedFolderId,
      workspaceId: activeWorkspaceId,
      starred: false,
      trashed: false,
      createdAt: now,
      updatedAt: now,
      lastOpenedAt: now,
      cover: {
        pattern: 'architectural',
        primaryColor: settings.defaultCoverColor || '#38BDF8',
        accentColor: settings.accentColor,
        badgeText: item.category.slice(0, 10).toUpperCase(),
      },
      paperDefaults: paper,
      pages: [makeBlankPage(paper, 0)],
    };
    handleCreateDoc(doc);
  };

  const handlePdfImportFile = async (file: File) => {
    try {
      const bytes = await file.arrayBuffer();
      const proxy = await loadPdfDocument(bytes);
      const pdfKey = createDocId('pdfblob');
      await savePdfBytes(pdfKey, bytes);

      const now = Date.now();
      const paper = {
        template: 'blank' as PageTemplateId,
        backgroundColor: '#FFFFFF',
        lineColor: '#D6DBE4',
        lineSpacing: 28,
        lineOpacity: 0.5,
        size: 'A4' as const,
        orientation: 'portrait' as const,
      };
      const pages = Array.from({ length: proxy.numPages }, (_, idx) => makeBlankPage(paper, idx));
      const newPdfDoc: InkDocument = {
        id: createDocId('pdf'),
        kind: 'pdf',
        title: file.name,
        subject: 'Imported PDF',
        tags: ['pdf'],
        folderId: selectedFolderId,
        workspaceId: activeWorkspaceId,
        starred: false,
        trashed: false,
        createdAt: now,
        updatedAt: now,
        lastOpenedAt: now,
        cover: {
          pattern: 'monogram',
          primaryColor: '#1E293B',
          accentColor: '#94A3B8',
          badgeText: `PDF · ${proxy.numPages}P`,
        },
        paperDefaults: paper,
        pages,
        pdfDataKey: pdfKey,
        pdfPageCount: proxy.numPages,
      };
      handleCreateDoc(newPdfDoc);
    } catch {
      notify('Could not parse this PDF file.');
    }
  };

  const handleMoveDocToFolder = (docId: string, folderId: string | null) => {
    const target = documents.find((d) => d.id === docId);
    if (!target) return;
    const prevFolderId = target.folderId;
    if (prevFolderId === folderId) return;
    const folderName = folderId
      ? folders.find((f) => f.id === folderId)?.name || 'Folder'
      : 'Documents';
    handleUpdateDoc({ ...target, folderId, updatedAt: Date.now() });
    notify(`Moved "${target.title}" to ${folderName}`, {
      label: 'Undo',
      onUndo: () => {
        handleUpdateDoc({ ...target, folderId: prevFolderId, updatedAt: Date.now() });
      },
    });
  };

  const handleBulkMoveDocsToFolder = (docIds: string[], folderId: string | null) => {
    const prevMap = new Map<string, string | null>();
    docIds.forEach((id) => {
      const d = documents.find((doc) => doc.id === id);
      if (d) prevMap.set(id, d.folderId);
    });
    const now = Date.now();
    setDocuments((prev) =>
      prev.map((d) => {
        if (!docIds.includes(d.id)) return d;
        const nextDoc = { ...d, folderId, updatedAt: now };
        saveDocument(nextDoc);
        return nextDoc;
      })
    );
    const folderName = folderId
      ? folders.find((f) => f.id === folderId)?.name || 'Folder'
      : 'Root';
    notify(`Moved ${docIds.length} item(s) to ${folderName}`, {
      label: 'Undo',
      onUndo: () => {
        setDocuments((prev) =>
          prev.map((d) => {
            if (!prevMap.has(d.id)) return d;
            const reverted = { ...d, folderId: prevMap.get(d.id) ?? null, updatedAt: Date.now() };
            saveDocument(reverted);
            return reverted;
          })
        );
      },
    });
  };

  const handleCreateFolder = (
    name: string,
    parentId: string | null = selectedFolderId,
    color = settings.accentColor
  ) => {
    const folder: FolderItem = {
      id: createDocId('fld'),
      name,
      color,
      parentId,
      icon: name.slice(0, 1).toUpperCase(),
      workspaceId: activeWorkspaceId,
      createdAt: Date.now(),
    };
    setFolders((prev) => [...prev, folder]);
    saveFolder(folder);
    notify(`Created folder "${name}"`);
  };

  const handleUpdateFolder = (folder: FolderItem) => {
    setFolders((prev) => prev.map((f) => (f.id === folder.id ? folder : f)));
    saveFolder(folder);
  };

  const handleDuplicateFolder = (folder: FolderItem) => {
    const copy: FolderItem = {
      ...structuredClone(folder),
      id: createDocId('fld'),
      name: `${folder.name} (Copy)`,
      createdAt: Date.now(),
    };
    setFolders((prev) => [...prev, copy]);
    saveFolder(copy);
    notify(`Duplicated folder "${folder.name}"`);
  };

  const handleDeleteFolder = (folderId: string) => {
    const target = folders.find((f) => f.id === folderId);
    if (!target) return;
    setConfirmDialog({
      title: 'Delete Folder',
      detail: `Delete folder "${target.name}"? Documents inside will move to Root.`,
      onConfirm: async () => {
        await deleteFolder(folderId);
        setFolders((prev) =>
          prev
            .filter((f) => f.id !== folderId)
            .map((f) => (f.parentId === folderId ? { ...f, parentId: target.parentId ?? null } : f))
        );
        setDocuments((prev) =>
          prev.map((d) => {
            if (d.folderId !== folderId) return d;
            const moved = { ...d, folderId: target.parentId ?? null };
            saveDocument(moved);
            return moved;
          })
        );
        if (selectedFolderId === folderId) setSelectedFolderId(target.parentId ?? null);
        setConfirmDialog(null);
        notify(`Deleted folder "${target.name}"`);
      },
    });
  };

  const handleToggleStar = (id: string) => {
    const target = documents.find((d) => d.id === id);
    if (!target) return;
    handleUpdateDoc({ ...target, starred: !target.starred });
  };

  const handleDuplicateDoc = (id: string) => {
    const target = documents.find((d) => d.id === id);
    if (!target) return;
    requireDocUnlocked(target, () => {
      const now = Date.now();
      const copy: InkDocument = {
        ...structuredClone(target),
        id: createDocId(target.kind),
        title: `${target.title} (Copy)`,
        driveFileId: undefined,
        driveSyncedAt: undefined,
        createdAt: now,
        updatedAt: now,
        lastOpenedAt: now,
      };
      setDocuments((prev) => [copy, ...prev]);
      saveDocument(copy);
      notify(`Duplicated "${target.title}"`);
    });
  };

  const handleTrashDoc = (id: string) => {
    const target = documents.find((d) => d.id === id);
    if (!target) return;
    handleUpdateDoc({ ...target, trashed: true, trashedAt: Date.now() });
    if (activeTabDocId === id || splitDocId === id) {
      handleCloseTab(id);
    }
    notify(`Moved "${target.title}" to Trash`);
  };

  const handleBulkTrashDocs = (ids: string[]) => {
    const now = Date.now();
    setDocuments((prev) =>
      prev.map((d) => {
        if (!ids.includes(d.id)) return d;
        const trashed = { ...d, trashed: true, trashedAt: now };
        saveDocument(trashed);
        return trashed;
      })
    );
    notify(`Moved ${ids.length} item(s) to Trash`);
  };

  const handleRestoreDoc = (id: string) => {
    const target = documents.find((d) => d.id === id);
    if (!target) return;
    handleUpdateDoc({ ...target, trashed: false, trashedAt: undefined });
    notify(`Restored "${target.title}"`);
  };

  const handleDeleteForever = (id: string) => {
    const target = documents.find((d) => d.id === id);
    if (!target) return;
    setConfirmDialog({
      title: 'Delete Forever',
      detail: `Permanently delete "${target.title}"? This cannot be undone.`,
      onConfirm: async () => {
        await deleteDocumentPermanently(target);
        setDocuments((prev) => prev.filter((d) => d.id !== id));
        setConfirmDialog(null);
        notify('Document permanently deleted.');
      },
    });
  };

  const handleEmptyTrash = () => {
    const trashed = documents.filter((d) => d.trashed);
    if (trashed.length === 0) return;
    setConfirmDialog({
      title: 'Empty Trash',
      detail: `Permanently remove ${trashed.length} item(s) from Trash?`,
      onConfirm: async () => {
        for (const d of trashed) {
          await deleteDocumentPermanently(d);
        }
        setDocuments((prev) => prev.filter((d) => !d.trashed));
        setConfirmDialog(null);
        notify('Trash emptied.');
      },
    });
  };

  const handleOpenExportDoc = async (doc: InkDocument) => {
    requireDocUnlocked(doc, async () => {
      const pdfBytes = doc.pdfDataKey ? await getPdfBytes(doc.pdfDataKey) : null;
      setExportModalState({ doc, pdfBytes });
    });
  };

  const handleOpenGoogleDriveForDoc = (doc: InkDocument) => {
    requireDocUnlocked(doc, () => {
      setDriveModalState({ open: true, tab: 'save-doc', targetDoc: doc });
    });
  };

  const handleManagePasswordForTarget = (target: ContextTarget) => {
    if (target.kind === 'doc') {
      setPasswordModalRequest({
        mode: 'manage',
        targetKind: 'doc',
        targetId: target.doc.id,
        targetTitle: target.doc.title,
        hasPassword: Boolean(target.doc.passwordHash),
        passwordHash: target.doc.passwordHash,
        passwordSalt: target.doc.passwordSalt,
        passwordHint: target.doc.passwordHint,
      });
    } else {
      setPasswordModalRequest({
        mode: 'manage',
        targetKind: 'folder',
        targetId: target.folder.id,
        targetTitle: target.folder.name,
        hasPassword: Boolean(target.folder.passwordHash),
        passwordHash: target.folder.passwordHash,
        passwordSalt: target.folder.passwordSalt,
        passwordHint: target.folder.passwordHint,
      });
    }
  };

  const handleManageWorkspacePassword = () => {
    setPasswordModalRequest({
      mode: 'setup-workspace',
      targetKind: 'workspace',
      targetId: 'workspace',
      targetTitle: "PRATIK'S INK Workspace",
      hasPassword: Boolean(settings.appPasswordHash),
      passwordHash: settings.appPasswordHash,
      passwordSalt: settings.appPasswordSalt,
      passwordHint: settings.appPasswordHint,
    });
  };

  const handleSavePassword = ({
    targetKind,
    targetId,
    hash,
    salt,
    hint,
  }: {
    targetKind: 'doc' | 'folder' | 'workspace';
    targetId: string;
    hash: string;
    salt: string;
    hint?: string;
  }) => {
    if (targetKind === 'workspace') {
      const next: AppSettings = {
        ...settings,
        lockMode: 'password',
        pinLockEnabled: true,
        appPasswordHash: hash,
        appPasswordSalt: salt,
        appPasswordHint: hint,
      };
      setSettings(next);
      saveSettings(next);
      setPinUnlocked(true);
      notify('Workspace password protection enabled.');
      return;
    }
    if (targetKind === 'doc') {
      const doc = documents.find((d) => d.id === targetId);
      if (doc) {
        handleUpdateDoc({
          ...doc,
          passwordHash: hash,
          passwordSalt: salt,
          passwordHint: hint,
          updatedAt: Date.now(),
        });
        setUnlockedDocIds((prev) => prev.filter((id) => id !== targetId));
        if (activeTabDocId === targetId || splitDocId === targetId) {
          handleCloseTab(targetId);
        }
        notify(`Password protection applied to "${doc.title}".`);
      }
      return;
    }
    const folder = folders.find((f) => f.id === targetId);
    if (folder) {
      handleUpdateFolder({
        ...folder,
        passwordHash: hash,
        passwordSalt: salt,
        passwordHint: hint,
      });
      setUnlockedFolderIds((prev) => prev.filter((id) => id !== targetId));
      if (selectedFolderId === targetId) setSelectedFolderId(null);
      notify(`Password protection applied to folder "${folder.name}".`);
    }
  };

  const handleRemovePassword = (
    targetKind: 'doc' | 'folder' | 'workspace',
    targetId: string
  ) => {
    if (targetKind === 'workspace') {
      const next: AppSettings = {
        ...settings,
        pinLockEnabled: false,
        appPasswordHash: undefined,
        appPasswordSalt: undefined,
        appPasswordHint: undefined,
      };
      setSettings(next);
      saveSettings(next);
      notify('Workspace password protection removed.');
      return;
    }
    if (targetKind === 'doc') {
      const doc = documents.find((d) => d.id === targetId);
      if (doc) {
        handleUpdateDoc({
          ...doc,
          passwordHash: undefined,
          passwordSalt: undefined,
          passwordHint: undefined,
          updatedAt: Date.now(),
        });
        notify(`Removed password lock from "${doc.title}".`);
      }
      return;
    }
    const folder = folders.find((f) => f.id === targetId);
    if (folder) {
      handleUpdateFolder({
        ...folder,
        passwordHash: undefined,
        passwordSalt: undefined,
        passwordHint: undefined,
      });
      notify(`Removed password lock from folder "${folder.name}".`);
    }
  };

  const handleGoogleSignInAction = async (): Promise<string | null> => {
    setSigningInGoogle(true);
    setGoogleAuthError(null);
    try {
      const res = await signInWithGoogle();
      setGoogleUser(res.user);
      setGoogleNeedsAuth(false);
      const nextSettings: AppSettings = {
        ...settings,
        userName: res.user.displayName || settings.userName,
        userEmail: res.user.email || settings.userEmail,
        syncEnabled: true,
      };
      setSettings(nextSettings);
      saveSettings(nextSettings);
      notify(`Signed in with Google (${res.user.email || 'Connected'})`);
      return res.accessToken;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In was cancelled or failed.';
      setGoogleAuthError(msg);
      notify(msg);
      if (!driveModalState.open && activeNav !== 'settings') {
        setDriveModalState({ open: true, tab: 'vault', targetDoc: null });
      }
      return null;
    } finally {
      setSigningInGoogle(false);
    }
  };

  const handleGoogleSignOutAction = async () => {
    await signOutGoogle();
    setGoogleUser(null);
    setGoogleNeedsAuth(true);
    setGoogleAuthError(null);
    notify('Signed out of Google Drive.');
  };

  const handleSaveDeck = (deck: FlashcardDeck) => {
    setFlashcardDecks((prev) => {
      const exists = prev.some((d) => d.id === deck.id);
      return exists ? prev.map((d) => (d.id === deck.id ? deck : d)) : [deck, ...prev];
    });
    saveFlashcardDeck(deck);
  };

  const handleDeleteDeck = (deckId: string) => {
    setFlashcardDecks((prev) => prev.filter((d) => d.id !== deckId));
    deleteFlashcardDeck(deckId);
    notify('Flashcard deck deleted.');
  };

  const handleSaveRec = (rec: AudioRecordingItem) => {
    setRecordings((prev) => {
      const exists = prev.some((r) => r.id === rec.id);
      return exists ? prev.map((r) => (r.id === rec.id ? rec : r)) : [rec, ...prev];
    });
    saveAudioRecording(rec);
  };

  const handleDeleteRec = (recId: string) => {
    setRecordings((prev) => prev.filter((r) => r.id !== recId));
    deleteAudioRecording(recId);
    notify('Recording deleted.');
  };

  const handleCreateNoteFromTranscript = (title: string, content: string) => {
    const now = Date.now();
    const paper = {
      template: 'ruled' as PageTemplateId,
      backgroundColor: '#FFFFFF',
      lineColor: '#CBD5E1',
      lineSpacing: 30,
      lineOpacity: 0.72,
      size: settings.defaultSize,
      orientation: settings.defaultOrientation,
    };
    const page = makeBlankPage(paper, 0);
    page.textBoxes.push({
      id: createDocId('tb'),
      x: 72,
      y: 80,
      width: 650,
      height: 520,
      text: `${title}\n\n${content}`,
      fontSize: 16,
      color: '#0F172A',
      fontFamily: 'sans',
      rotation: 0,
    });
    const doc: InkDocument = {
      id: createDocId('tr'),
      kind: 'notebook',
      title,
      subject: 'Audio Transcript',
      tags: ['transcript', 'audio'],
      folderId: selectedFolderId,
      workspaceId: activeWorkspaceId,
      starred: false,
      trashed: false,
      createdAt: now,
      updatedAt: now,
      lastOpenedAt: now,
      cover: {
        pattern: 'minimal',
        primaryColor: '#0EA5E9',
        accentColor: '#E0F2FE',
        badgeText: 'TRANSCRIPT',
      },
      paperDefaults: paper,
      pages: [page],
    };
    handleCreateDoc(doc);
  };

  const hasWorkspaceLock =
    settings.pinLockEnabled &&
    (Boolean(settings.appPasswordHash) || settings.pinCode.length === 4);

  // Security Lock Screen (Password or 4-Digit PIN)
  if (!loading && hasWorkspaceLock && !pinUnlocked) {
    return (
      <WorkspaceLockScreen
        settings={settings}
        onUnlockSuccess={() => setPinUnlocked(true)}
      />
    );
  }

  // Filter out locked page contents from Global Search until unlocked
  const searchableDocs = workspaceDocs.map((d) =>
    d.passwordHash && !unlockedDocIds.includes(d.id)
      ? { ...d, pages: [], mindMapData: undefined }
      : d
  );

  // Primary navigation groups matching clean Goodnotes / Notewise sidebar
  const navItems: {
    id: ActiveNavSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'library', label: 'Documents', icon: BookOpen },
    { id: 'home', label: 'Home', icon: Home },
    { id: 'starred', label: 'Favorites', icon: Star },
    { id: 'recent', label: 'Recents', icon: Clock },
    { id: 'folders', label: 'Folders', icon: Folder },
    { id: 'pdfs', label: 'PDFs', icon: FileText },
    { id: 'drawings', label: 'Drawings', icon: PenTool },
    { id: 'mindmaps', label: 'Mind Maps', icon: GitBranch },
    { id: 'flashcards', label: 'Flashcards', icon: BookOpenCheck },
    { id: 'recordings', label: 'Recordings', icon: Mic },
    { id: 'templates', label: 'Marketplace', icon: LayoutTemplate },
    { id: 'trash', label: 'Trash', icon: Trash2 },
  ];

  // Shared global overlays (Password Lock Modal, Google Drive Vault/Save Modal, Undoable Toast)
  const renderSharedOverlays = () => (
    <>
      <PasswordLockModal
        key={passwordModalRequest ? `${passwordModalRequest.targetId}-${passwordModalRequest.mode}` : 'pwd-closed'}
        request={passwordModalRequest}
        onClose={() => setPasswordModalRequest(null)}
        onSavePassword={handleSavePassword}
        onRemovePassword={handleRemovePassword}
      />

      <GoogleDriveModal
        open={driveModalState.open}
        initialTab={driveModalState.tab}
        targetDoc={driveModalState.targetDoc}
        googleUser={googleUser}
        needsAuth={googleNeedsAuth || !getAccessToken()}
        signingIn={signingInGoogle}
        authError={googleAuthError}
        onGoogleSignIn={handleGoogleSignInAction}
        onGoogleSignOut={handleGoogleSignOutAction}
        onClose={() => setDriveModalState({ open: false, tab: 'vault', targetDoc: null })}
        onDocSynced={(synced) => {
          handleUpdateDoc(synced);
        }}
        onImportedDoc={(newDoc) => {
          setDocuments((prev) => [newDoc, ...prev.filter((d) => d.id !== newDoc.id)]);
          setOpenTabs((prev) =>
            prev.some((t) => t.docId === newDoc.id)
              ? prev
              : [...prev, { id: createDocId('tab'), docId: newDoc.id }]
          );
          setActiveTabDocId(newDoc.id);
        }}
        onRestoredWorkspace={(data) => {
          setDocuments(data.documents);
          setFolders(data.folders);
          if (data.flashcardDecks) setFlashcardDecks(data.flashcardDecks);
          if (data.recordings) setRecordings(data.recordings);
          if (data.settings) setSettings(data.settings);
          setUnlockedDocIds([]);
          setUnlockedFolderIds([]);
        }}
        onNotify={(m) => notify(m)}
      />

      <OfflineIndicator />

      {toast && (
        <div className="fixed bottom-16 md:bottom-6 right-4 z-[70] px-4 py-2.5 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-medium shadow-xl flex items-center gap-3">
          <span>{toast.message}</span>
          {toast.onUndo && (
            <button
              onClick={() => {
                toast.onUndo?.();
                setToast(null);
              }}
              className="text-[var(--accent)] font-semibold hover:underline"
            >
              {toast.undoLabel || 'Undo'}
            </button>
          )}
        </div>
      )}
    </>
  );

  // If a document tab is active, render SplitWorkspaceShell (Multi-tab + Split Screen + Scratchpad + Calculator)
  if (activeTabDocId && documents.some((d) => d.id === activeTabDocId)) {
    return (
      <>
        <SplitWorkspaceShell
          documents={workspaceDocs}
          openTabs={openTabs}
          activeTabDocId={activeTabDocId}
          splitDocId={splitDocId}
          settings={settings}
          onSelectTab={(docId) => setActiveTabDocId(docId)}
          onCloseTab={handleCloseTab}
          onPinTab={handlePinTab}
          onOpenDocInTab={handleOpenDoc}
          onSetSplitDocId={setSplitDocId}
          onUpdateDoc={handleUpdateDoc}
          onUpdateSettings={(next) => {
            setSettings(next);
            saveSettings(next);
          }}
          onBackToLibrary={() => setActiveTabDocId(null)}
          onSaveFlashcardDeck={handleSaveDeck}
          onCreateMindMapDoc={handleCreateDoc}
          onSaveRecording={handleSaveRec}
          onSaveToGoogleDrive={handleOpenGoogleDriveForDoc}
          onManageDocPassword={(d) =>
            handleManagePasswordForTarget({ kind: 'doc', doc: d, x: 0, y: 0 })
          }
          onNotify={(m) => notify(m)}
        />
        {renderSharedOverlays()}
      </>
    );
  }

  const mindMapDocs = workspaceDocs.filter((d) => !d.trashed && d.kind === 'mindmap');

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[var(--bg-main)] text-[var(--text-primary)]">
      {/* HIDDEN GLOBAL PDF IMPORTER */}
      <input
        ref={pdfInputRef}
        type="file"
        accept="application/pdf"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handlePdfImportFile(f);
          e.target.value = '';
        }}
      />

      {/* COLLAPSIBLE GOODNOTES-STYLE LEFT SIDEBAR */}
      {!sidebarCollapsed && (
        <aside className="hidden md:flex md:w-64 lg:w-[252px] flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-secondary)] shrink-0 sticky top-0 h-screen">
          <div className="p-4 border-b border-[var(--border-subtle)] space-y-3">
            {/* Sidebar Toggle + Brand */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <BrandLogo size={34} />
                <div className="min-w-0">
                  <div className="font-display font-bold text-sm tracking-tight truncate">
                    PRATIK&apos;S INK
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)] truncate">
                    Write Anywhere
                  </div>
                </div>
              </div>
              <button
                onClick={() => setSidebarCollapsed(true)}
                title="Collapse sidebar"
                className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>
            </div>

            {/* Workspace Selector */}
            <select
              value={activeWorkspaceId}
              onChange={(e) => setActiveWorkspaceId(e.target.value)}
              aria-label="Workspace selector"
              className="w-full px-2.5 py-2 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] text-xs font-medium focus:outline-none focus:border-[var(--accent)]"
            >
              {workspaces.map((ws) => (
                <option key={ws.id} value={ws.id}>
                  {ws.name}
                </option>
              ))}
            </select>

            {/* Quick Search Trigger */}
            <button
              onClick={() => setSearchOpen(true)}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] hover:border-[var(--accent)]/60 text-xs text-[var(--text-secondary)] flex items-center justify-between ink-transition"
            >
              <span className="flex items-center gap-2">
                <Search className="w-3.5 h-3.5" />
                Search
              </span>
              <span className="font-mono-tech text-[10px]">⌘K</span>
            </button>
          </div>

          {/* Primary Navigation Items */}
          <nav className="flex-1 overflow-y-auto p-2.5 space-y-0.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeNav === item.id;
              const badgeCount =
                item.id === 'trash'
                  ? workspaceDocs.filter((d) => d.trashed).length
                  : item.id === 'flashcards'
                  ? flashcardDecks.length
                  : item.id === 'recordings'
                  ? recordings.length
                  : 0;

              return (
                <button
                  key={item.id}
                  onClick={() => {
                    if (item.id === 'folders' || item.id === 'library') {
                      setSelectedFolderId(null);
                    }
                    setActiveNav(item.id);
                  }}
                  className={`w-full px-3 py-2 rounded-xl text-xs font-medium flex items-center justify-between gap-2 ink-transition ${
                    active
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate whitespace-nowrap">{item.label}</span>
                  </span>
                  {badgeCount > 0 && (
                    <span className="font-mono-tech text-[10px] opacity-80">{badgeCount}</span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Resume Open Tabs shortcut */}
          {openTabs.length > 0 && (
            <div className="px-3 pb-2">
              <button
                onClick={() => setActiveTabDocId(openTabs[openTabs.length - 1].docId)}
                className="w-full px-3 py-2 rounded-xl bg-[var(--accent)] text-white text-xs font-semibold flex items-center justify-between shadow-sm hover:opacity-95"
              >
                <span className="truncate">Resume Editor ({openTabs.length})</span>
                <span className="font-mono-tech text-[10px]">OPEN</span>
              </button>
            </div>
          )}

          {/* Bottom Google Drive, Lock, Storage & Profile */}
          <div className="p-3 border-t border-[var(--border-subtle)] space-y-2">
            {/* Google Sign-In / Google Drive Quick Card */}
            {googleUser && !googleNeedsAuth ? (
              <button
                onClick={() => setDriveModalState({ open: true, tab: 'vault', targetDoc: null })}
                className="w-full px-2.5 py-2 rounded-xl bg-[var(--accent-soft)]/60 border border-[var(--accent)]/25 hover:border-[var(--accent)] flex items-center justify-between text-[11px] font-semibold text-[var(--accent)] ink-transition"
              >
                <span className="flex items-center gap-1.5 truncate">
                  <Cloud className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Google Drive Sync</span>
                </span>
                <span className="font-mono-tech text-[10px]">VAULT</span>
              </button>
            ) : (
              <GoogleSignInButton
                onClick={handleGoogleSignInAction}
                loading={signingInGoogle}
                label="Sign in with Google"
                className="w-full py-2 text-[11px]"
              />
            )}

            <PWAInstallButton
              className="w-full py-2 text-[11px]"
              onInstalled={() => notify("PRATIK'S INK installed on your device.")}
            />

            <div className="px-2.5 py-1.5 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] flex items-center justify-between text-[11px]">
              <span className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                <HardDrive className="w-3.5 h-3.5 text-[var(--accent)]" />
                Local Storage
              </span>
              <span className="font-mono-tech">{storageMb}</span>
            </div>

            <div className="flex items-center justify-between gap-1.5">
              <button
                onClick={() => setActiveNav('settings')}
                className="flex items-center gap-2 min-w-0 flex-1 px-2 py-1.5 rounded-xl hover:bg-[var(--bg-elevated)] text-left"
              >
                {googleUser?.photoURL ? (
                  <img
                    src={googleUser.photoURL}
                    alt={settings.userName}
                    className="w-7 h-7 rounded-full object-cover shrink-0"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="w-7 h-7 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] font-display font-bold text-xs flex items-center justify-center shrink-0">
                    {(settings.userName || 'P').slice(0, 1).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{settings.userName}</div>
                  <div className="text-[11px] text-[var(--text-secondary)] truncate">
                    {settings.userEmail}
                  </div>
                </div>
              </button>

              <button
                onClick={() => {
                  if (hasWorkspaceLock) {
                    setPinUnlocked(false);
                    setUnlockedDocIds([]);
                    setUnlockedFolderIds([]);
                  } else {
                    handleManageWorkspacePassword();
                  }
                }}
                title={hasWorkspaceLock ? 'Lock Workspace Now' : 'Set Workspace Password'}
                aria-label={hasWorkspaceLock ? 'Lock Workspace Now' : 'Set Workspace Password'}
                className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--accent)]"
              >
                <Lock className="w-4 h-4" />
              </button>

              <button
                onClick={() => setActiveNav('settings')}
                title="Settings"
                aria-label="Settings"
                className={`min-h-[34px] min-w-[34px] flex items-center justify-center rounded-xl ${
                  activeNav === 'settings'
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
                }`}
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </div>
        </aside>
      )}

      {/* MOBILE TOP BAR (< md) */}
      <header className="md:hidden sticky top-0 z-30 h-13 px-4 border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)]/95 backdrop-blur flex items-center justify-between">
        <button
          onClick={() => setMobileDrawerOpen(true)}
          className="min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2">
          <BrandLogo size={26} />
          <span className="font-display font-bold text-sm tracking-tight">PRATIK&apos;S INK</span>
        </div>
        <button
          onClick={() => setSearchOpen(true)}
          className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center"
          aria-label="Search"
        >
          <Search className="w-4 h-4" />
        </button>
      </header>

      {/* MOBILE SLIDE-OVER DRAWER */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/65"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div className="relative w-72 max-w-[82vw] bg-[var(--bg-secondary)] h-full border-r border-[var(--border-subtle)] flex flex-col z-10">
            <div className="p-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <BrandLogo size={28} />
                <span className="font-display font-bold text-sm">PRATIK&apos;S INK</span>
              </div>
              <button
                onClick={() => setMobileDrawerOpen(false)}
                className="p-2 rounded-lg text-[var(--text-secondary)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeNav === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveNav(item.id);
                      setMobileDrawerOpen(false);
                    }}
                    className={`w-full px-3 py-2.5 rounded-xl text-sm font-medium flex items-center gap-3 ${
                      active
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </button>
                );
              })}
              <button
                onClick={() => {
                  setActiveNav('settings');
                  setMobileDrawerOpen(false);
                }}
                className={`w-full px-3 py-2.5 rounded-xl text-sm font-medium flex items-center gap-3 ${
                  activeNav === 'settings'
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                <Settings className="w-4 h-4" />
                Settings
              </button>
            </nav>
            <div className="p-3 border-t border-[var(--border-subtle)] space-y-2">
              {googleUser && !googleNeedsAuth ? (
                <button
                  onClick={() => {
                    setMobileDrawerOpen(false);
                    setDriveModalState({ open: true, tab: 'vault', targetDoc: null });
                  }}
                  className="w-full px-3 py-2.5 rounded-xl bg-[var(--accent-soft)]/70 border border-[var(--accent)]/30 text-xs font-semibold text-[var(--accent)] flex items-center justify-between"
                >
                  <span className="flex items-center gap-2 truncate">
                    <Cloud className="w-4 h-4 shrink-0" />
                    <span className="truncate">Google Drive Sync</span>
                  </span>
                  <span className="font-mono-tech text-[10px]">VAULT</span>
                </button>
              ) : (
                <GoogleSignInButton
                  onClick={() => {
                    setMobileDrawerOpen(false);
                    handleGoogleSignInAction();
                  }}
                  loading={signingInGoogle}
                  label="Sign in with Google"
                  className="w-full py-2"
                />
              )}
              <PWAInstallButton
                className="w-full py-2"
                onInstalled={() => {
                  setMobileDrawerOpen(false);
                  notify("PRATIK'S INK installed on your device.");
                }}
              />
              <button
                onClick={() => {
                  setMobileDrawerOpen(false);
                  if (hasWorkspaceLock) {
                    setPinUnlocked(false);
                    setUnlockedDocIds([]);
                    setUnlockedFolderIds([]);
                  } else {
                    handleManageWorkspacePassword();
                  }
                }}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] text-xs font-medium flex items-center gap-2 text-[var(--text-secondary)]"
              >
                <Lock className="w-4 h-4" />
                {hasWorkspaceLock ? 'Lock Workspace Now' : 'Set Workspace Password'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MAIN CONTENT VIEWPORT */}
      <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-8 max-w-[1440px] mx-auto w-full">
        {/* Top sidebar expand button when collapsed on desktop */}
        {sidebarCollapsed && (
          <div className="hidden md:flex items-center justify-between mb-4">
            <button
              onClick={() => setSidebarCollapsed(false)}
              className="px-3 py-1.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-xs font-medium flex items-center gap-2 hover:border-[var(--accent)]"
            >
              <PanelLeftOpen className="w-4 h-4" />
              Show Sidebar
            </button>
            <div className="flex items-center gap-2">
              <PWAInstallButton
                className="py-1.5"
                onInstalled={() => notify("PRATIK'S INK installed on your device.")}
              />
              <button
                onClick={() => setDriveModalState({ open: true, tab: 'vault', targetDoc: null })}
                className="px-3 py-1.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-xs font-medium flex items-center gap-1.5 hover:border-[var(--accent)]"
              >
                <Cloud className="w-3.5 h-3.5 text-[var(--accent)]" />
                Google Drive
              </button>
              <button
                onClick={() => setSearchOpen(true)}
                className="px-3 py-1.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-xs font-medium flex items-center gap-1.5"
              >
                <Search className="w-3.5 h-3.5" />
                Search
              </button>
              <button
                onClick={() => setActiveNav('settings')}
                className="p-2 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)]"
                title="Settings"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {loading ? (
          <div className="space-y-4">
            <div className="h-10 w-64 rounded-xl bg-[var(--bg-secondary)]" />
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-36 rounded-2xl bg-[var(--bg-secondary)]" />
              ))}
            </div>
          </div>
        ) : activeNav === 'home' ? (
          <HomeDashboard
            documents={workspaceDocs}
            folders={workspaceFolders}
            settings={settings}
            notifications={notifications}
            onOpenDoc={handleOpenDoc}
            onOpenSplitDoc={handleOpenSplitDoc}
            onOpenFolder={(fid) => {
              requireFolderUnlocked(fid, () => {
                setSelectedFolderId(fid);
                setActiveNav('library');
              });
            }}
            onCreateKind={handleCreateKind}
            onCreateBlankNote={handleQuickBlankNote}
            onImportPdf={() => pdfInputRef.current?.click()}
            onOpenWebClipper={() => setWebClipperOpen(true)}
            onBrowseTemplates={() => setActiveNav('templates')}
            onOpenSearch={() => setSearchOpen(true)}
            onMoveDocToFolder={handleMoveDocToFolder}
            onUpdateDoc={handleUpdateDoc}
            onUpdateFolder={handleUpdateFolder}
            onDuplicateFolder={handleDuplicateFolder}
            onDeleteFolder={handleDeleteFolder}
            onToggleStar={handleToggleStar}
            onDuplicateDoc={handleDuplicateDoc}
            onTrashDoc={handleTrashDoc}
            onExportDoc={handleOpenExportDoc}
            onSaveToGoogleDrive={handleOpenGoogleDriveForDoc}
            onManagePassword={handleManagePasswordForTarget}
            unlockedDocIds={unlockedDocIds}
            onMarkNotificationsRead={() => {
              const updated = notifications.map((n) => ({ ...n, read: true }));
              setNotifications(updated);
              saveNotifications(updated);
            }}
            onOpenSettings={() => setActiveNav('settings')}
            onNotify={(m) => notify(m)}
          />
        ) : activeNav === 'mindmaps' ? (
          <div className="space-y-6 pb-24">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight">
                  Mind Maps
                </h1>
                <p className="text-xs text-[var(--text-secondary)] mt-1">
                  Visual brainstorming, hierarchical branches, and AI concept graphs.
                </p>
              </div>
              <button
                onClick={() => handleCreateKind('mindmap')}
                className="px-4 py-2.5 rounded-xl bg-[var(--accent)] text-white text-xs font-semibold flex items-center gap-2 shadow-sm hover:opacity-95"
              >
                <Plus className="w-4 h-4" />
                New Mind Map
              </button>
            </div>

            {mindMapDocs.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50 py-14 text-center space-y-3">
                <p className="text-sm font-medium text-[var(--text-secondary)]">
                  No mind maps yet.
                </p>
                <button
                  onClick={() => handleCreateKind('mindmap')}
                  className="px-4 py-2 rounded-xl bg-[var(--accent)] text-white text-xs font-semibold"
                >
                  Create your first Mind Map
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
                {mindMapDocs.map((doc) => (
                  <div
                    key={doc.id}
                    onClick={() => handleOpenDoc(doc.id)}
                    className="group cursor-pointer flex flex-col items-center text-center"
                  >
                    <DocumentCardThumbnail
                      doc={doc}
                      isUnlocked={unlockedDocIds.includes(doc.id)}
                      onToggleStar={(e) => {
                        e.stopPropagation();
                        handleToggleStar(doc.id);
                      }}
                      className="w-full max-w-[190px] group-hover:-translate-y-0.5 ink-transition"
                    />
                    <div className="mt-2.5 w-full max-w-[190px]">
                      <div className="text-[13px] font-semibold truncate">{doc.title}</div>
                      <div className="text-[11px] text-[var(--text-secondary)]">
                        {doc.mindMapData?.nodes.length || 0} nodes
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : activeNav === 'flashcards' ? (
          <FlashcardsView
            decks={flashcardDecks}
            onSaveDeck={handleSaveDeck}
            onDeleteDeck={handleDeleteDeck}
            onNotify={(m) => notify(m)}
          />
        ) : activeNav === 'recordings' ? (
          <RecordingsView
            recordings={recordings}
            documents={workspaceDocs}
            onSaveRecording={handleSaveRec}
            onDeleteRecording={handleDeleteRec}
            onCreateNoteFromTranscript={handleCreateNoteFromTranscript}
            onNotify={(m) => notify(m)}
          />
        ) : activeNav === 'templates' ? (
          <TemplatesGallery onUseTemplate={handleUseTemplate} />
        ) : activeNav === 'settings' ? (
          <SettingsView
            settings={settings}
            trashedCount={documents.filter((d) => d.trashed).length}
            lockedCount={
              documents.filter((d) => !d.trashed && Boolean(d.passwordHash)).length +
              folders.filter((f) => Boolean(f.passwordHash)).length
            }
            googleUser={googleUser}
            googleNeedsAuth={googleNeedsAuth || !getAccessToken()}
            signingInGoogle={signingInGoogle}
            googleAuthError={googleAuthError}
            onGoogleSignIn={handleGoogleSignInAction}
            onGoogleSignOut={handleGoogleSignOutAction}
            onOpenGoogleDriveVault={() =>
              setDriveModalState({ open: true, tab: 'vault', targetDoc: null })
            }
            onManageWorkspacePassword={handleManageWorkspacePassword}
            onLockWorkspaceNow={() => {
              setPinUnlocked(false);
              setUnlockedDocIds([]);
              setUnlockedFolderIds([]);
            }}
            onUpdateSettings={(next) => {
              setSettings(next);
              saveSettings(next);
            }}
            onRestoreBackupData={(data) => {
              setDocuments(data.documents);
              setFolders(data.folders);
              const restoredDecks = (data as { flashcardDecks?: FlashcardDeck[] }).flashcardDecks || data.flashcards;
              if (restoredDecks) setFlashcardDecks(restoredDecks);
              if (data.recordings) setRecordings(data.recordings);
              if (data.settings) setSettings(data.settings);
            }}
            onEmptyTrash={handleEmptyTrash}
            onNotify={(m) => notify(m)}
          />
        ) : (
          <DocumentLibraryView
            mode={
              activeNav === 'search'
                ? 'library'
                : (activeNav as
                    | 'library'
                    | 'workspace'
                    | 'recent'
                    | 'starred'
                    | 'folders'
                    | 'pdfs'
                    | 'drawings'
                    | 'trash')
            }
            documents={workspaceDocs}
            folders={workspaceFolders}
            settings={settings}
            selectedFolderId={selectedFolderId}
            onSelectFolder={handleOpenFolderSafe}
            onOpenDoc={handleOpenDoc}
            onOpenSplitDoc={handleOpenSplitDoc}
            onCreateKind={handleCreateKind}
            onCreateBlankNote={handleQuickBlankNote}
            onOpenFlashcards={() => setActiveNav('flashcards')}
            onImportPdf={() => pdfInputRef.current?.click()}
            onOpenWebClipper={() => setWebClipperOpen(true)}
            onCreateFolder={handleCreateFolder}
            onUpdateFolder={handleUpdateFolder}
            onDuplicateFolder={handleDuplicateFolder}
            onDeleteFolder={handleDeleteFolder}
            onMoveDocToFolder={handleMoveDocToFolder}
            onBulkMoveDocsToFolder={handleBulkMoveDocsToFolder}
            onUpdateDoc={handleUpdateDoc}
            onDuplicateDoc={handleDuplicateDoc}
            onToggleStar={handleToggleStar}
            onTrashDoc={handleTrashDoc}
            onBulkTrashDocs={handleBulkTrashDocs}
            onRestoreDoc={handleRestoreDoc}
            onDeleteForever={handleDeleteForever}
            onExportDoc={handleOpenExportDoc}
            onSaveToGoogleDrive={handleOpenGoogleDriveForDoc}
            onManagePassword={handleManagePasswordForTarget}
            unlockedDocIds={unlockedDocIds}
            onNotify={(m) => notify(m)}
          />
        )}
      </main>

      {/* MOBILE BOTTOM NAVIGATION (< md) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-14 bg-[var(--bg-secondary)]/95 backdrop-blur border-t border-[var(--border-subtle)] grid grid-cols-5 items-center">
        {[
          { id: 'library' as const, label: 'Documents', icon: BookOpen },
          { id: 'home' as const, label: 'Home', icon: Home },
          { id: 'starred' as const, label: 'Favorites', icon: Star },
          { id: 'flashcards' as const, label: 'Cards', icon: BookOpenCheck },
          { id: 'templates' as const, label: 'Templates', icon: LayoutTemplate },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeNav === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveNav(tab.id)}
              className={`h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                active ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* NOTEBOOK / DRAWING CREATION MODAL */}
      <NotebookCreateModal
        open={createModalState.open}
        initialKind={createModalState.kind}
        initialTemplate={createModalState.template}
        initialFolderId={createModalState.folderId}
        folders={workspaceFolders}
        workspaceId={activeWorkspaceId}
        settings={settings}
        onClose={() => setCreateModalState((s) => ({ ...s, open: false }))}
        onCreate={handleCreateDoc}
      />

      {/* WEB ARTICLE CLIPPER MODAL */}
      <WebClipperModal
        open={webClipperOpen}
        workspaceId={activeWorkspaceId}
        settings={settings}
        onClose={() => setWebClipperOpen(false)}
        onCreateDoc={handleCreateDoc}
        onNotify={(m) => notify(m)}
      />

      {/* EXPORT MODAL (FROM LIBRARY CONTEXT MENU) */}
      <ExportModal
        open={Boolean(exportModalState.doc)}
        doc={exportModalState.doc}
        currentPageIndex={0}
        pdfBytes={exportModalState.pdfBytes}
        onSaveToGoogleDrive={handleOpenGoogleDriveForDoc}
        onClose={() => setExportModalState({ doc: null, pdfBytes: null })}
        onNotify={(m) => notify(m)}
      />

      {/* GLOBAL SEARCH MODAL */}
      <GlobalSearchModal
        open={searchOpen}
        documents={searchableDocs}
        folders={workspaceFolders}
        flashcardDecks={flashcardDecks}
        recordings={recordings}
        recentSearches={recentSearches}
        onClose={() => setSearchOpen(false)}
        onSelectDoc={handleOpenDoc}
        onSelectFolder={(fid) => {
          requireFolderUnlocked(fid, () => {
            setSelectedFolderId(fid);
            setActiveNav('library');
          });
        }}
        onSelectFlashcards={() => setActiveNav('flashcards')}
        onSelectRecordings={() => setActiveNav('recordings')}
        onRecordSearch={(term) => {
          const next = [term, ...recentSearches.filter((t) => t !== term)].slice(0, 8);
          setRecentSearches(next);
          saveRecentSearches(next);
        }}
      />

      {/* DESTRUCTIVE CONFIRMATION DIALOG */}
      {confirmDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-5 space-y-4 shadow-2xl">
            <h3 className="font-display font-semibold text-base">{confirmDialog.title}</h3>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {confirmDialog.detail}
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setConfirmDialog(null)}
                className="px-4 py-2 rounded-xl text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
              >
                Cancel
              </button>
              <button
                onClick={confirmDialog.onConfirm}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--danger)] text-white"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      {renderSharedOverlays()}
    </div>
  );
}
