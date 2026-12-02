import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  BookOpenCheck,
  Clock,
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

  // PIN Security Lock
  const [pinUnlocked, setPinUnlocked] = useState(false);
  const [pinAttempt, setPinAttempt] = useState('');
  const [pinError, setPinError] = useState(false);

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

  // Open document in multi-tab editor
  const handleOpenDoc = (id: string) => {
    const target = documents.find((d) => d.id === id);
    if (!target) return;
    const updated = { ...target, lastOpenedAt: Date.now() };
    setDocuments((prev) => prev.map((d) => (d.id === id ? updated : d)));
    saveDocument(updated);
    setOpenTabs((prev) =>
      prev.some((t) => t.docId === id) ? prev : [...prev, { id: createDocId('tab'), docId: id }]
    );
    setActiveTabDocId(id);
  };

  // Open second document into Split Screen alongside active (or open primary first)
  const handleOpenSplitDoc = (id: string) => {
    const target = documents.find((d) => d.id === id);
    if (!target) return;
    const updated = { ...target, lastOpenedAt: Date.now() };
    setDocuments((prev) => prev.map((d) => (d.id === id ? updated : d)));
    saveDocument(updated);
    setOpenTabs((prev) =>
      prev.some((t) => t.docId === id) ? prev : [...prev, { id: createDocId('tab'), docId: id }]
    );

    if (activeTabDocId && activeTabDocId !== id) {
      setSplitDocId(id);
    } else {
      const other = workspaceDocs.find((d) => !d.trashed && d.id !== id);
      setActiveTabDocId(id);
      if (other) {
        setSplitDocId(other.id);
      }
    }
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
    const now = Date.now();
    const copy: InkDocument = {
      ...structuredClone(target),
      id: createDocId(target.kind),
      title: `${target.title} (Copy)`,
      createdAt: now,
      updatedAt: now,
      lastOpenedAt: now,
    };
    setDocuments((prev) => [copy, ...prev]);
    saveDocument(copy);
    notify(`Duplicated "${target.title}"`);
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
    const pdfBytes = doc.pdfDataKey ? await getPdfBytes(doc.pdfDataKey) : null;
    setExportModalState({ doc, pdfBytes });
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

  // Security PIN Lock Screen
  if (!loading && settings.pinLockEnabled && settings.pinCode.length === 4 && !pinUnlocked) {
    const pressDigit = (d: string) => {
      const next = (pinAttempt + d).slice(0, 4);
      setPinAttempt(next);
      setPinError(false);
      if (next.length === 4) {
        if (next === settings.pinCode) {
          setPinUnlocked(true);
          setPinAttempt('');
        } else {
          setPinError(true);
          setTimeout(() => setPinAttempt(''), 360);
        }
      }
    };
    return (
      <div className="min-h-screen bg-[var(--bg-main)] text-[var(--text-primary)] flex items-center justify-center p-6">
        <div className="w-full max-w-xs rounded-3xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-6 text-center space-y-5 shadow-2xl">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display font-bold text-lg">PRATIK&apos;S INK</h1>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              {pinError ? 'Incorrect PIN — try again' : 'Enter your 4-digit workspace PIN'}
            </p>
          </div>
          <div className="flex justify-center gap-3">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className={`w-3.5 h-3.5 rounded-full border ${
                  i < pinAttempt.length
                    ? pinError
                      ? 'bg-[var(--danger)] border-[var(--danger)]'
                      : 'bg-[var(--accent)] border-[var(--accent)]'
                    : 'border-[var(--border-strong)]'
                }`}
              />
            ))}
          </div>
          <div className="grid grid-cols-3 gap-2.5 pt-2">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((key, idx) =>
              key === '' ? (
                <div key={idx} />
              ) : (
                <button
                  key={key}
                  onClick={() => {
                    if (key === '⌫') setPinAttempt((p) => p.slice(0, -1));
                    else pressDigit(key);
                  }}
                  className="h-12 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] hover:border-[var(--accent)] font-display font-semibold text-base"
                >
                  {key}
                </button>
              )
            )}
          </div>
        </div>
      </div>
    );
  }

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
          onNotify={(m) => notify(m)}
        />
        {toast && (
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-medium shadow-xl flex items-center gap-3">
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
                <div className="w-8 h-8 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] flex items-center justify-center font-display font-extrabold text-xs shrink-0">
                  PI
                </div>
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

          {/* Bottom Storage & Profile */}
          <div className="p-3 border-t border-[var(--border-subtle)] space-y-2">
            <div className="px-2.5 py-1.5 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] flex items-center justify-between text-[11px]">
              <span className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                <HardDrive className="w-3.5 h-3.5 text-[var(--accent)]" />
                Local Storage
              </span>
              <span className="font-mono-tech">{storageMb}</span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                onClick={() => setActiveNav('settings')}
                className="flex items-center gap-2.5 min-w-0 flex-1 px-2 py-1.5 rounded-xl hover:bg-[var(--bg-elevated)] text-left"
              >
                <span className="w-7 h-7 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] font-display font-bold text-xs flex items-center justify-center shrink-0">
                  {(settings.userName || 'P').slice(0, 1).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{settings.userName}</div>
                  <div className="text-[11px] text-[var(--text-secondary)] truncate">
                    {settings.userEmail}
                  </div>
                </div>
              </button>

              <button
                onClick={() => setActiveNav('settings')}
                title="Settings"
                aria-label="Settings"
                className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl ${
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
        <span className="font-display font-bold text-sm tracking-tight">PRATIK&apos;S INK</span>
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
              <span className="font-display font-bold text-sm">PRATIK&apos;S INK</span>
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
              setSelectedFolderId(fid);
              setActiveNav('library');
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
            onSelectFolder={setSelectedFolderId}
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
        onClose={() => setExportModalState({ doc: null, pdfBytes: null })}
        onNotify={(m) => notify(m)}
      />

      {/* GLOBAL SEARCH MODAL */}
      <GlobalSearchModal
        open={searchOpen}
        documents={workspaceDocs}
        folders={workspaceFolders}
        flashcardDecks={flashcardDecks}
        recordings={recordings}
        recentSearches={recentSearches}
        onClose={() => setSearchOpen(false)}
        onSelectDoc={handleOpenDoc}
        onSelectFolder={(fid) => {
          setSelectedFolderId(fid);
          setActiveNav('library');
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

      {/* UNDOABLE TOAST FEEDBACK */}
      {toast && (
        <div className="fixed bottom-16 md:bottom-6 right-4 z-50 px-4 py-2.5 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-medium shadow-xl flex items-center gap-3">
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
    </div>
  );
}
