import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  FilePlus2,
  FileText,
  FileUp,
  FolderPlus,
  GitBranch,
  Globe,
  Grid,
  LayoutGrid,
  List,
  PenTool,
  Plus,
  RotateCcw,
  Search,
  Star,
  Tag,
  Trash2,
  Type,
  X,
} from 'lucide-react';
import {
  AppSettings,
  CoverPatternId,
  DocumentKind,
  FolderItem,
  InkDocument,
} from '../types/ink';
import { DocumentCardThumbnail } from './DocumentCardThumbnail';
import {
  AppearanceEditModal,
  ContextTarget,
  DocumentInfoModal,
  FOLDER_COLORS,
  FolderSilhouetteCard,
  ItemContextMenu,
} from './LibraryContextDialogs';

interface DocumentLibraryViewProps {
  mode: 'library' | 'workspace' | 'recent' | 'starred' | 'folders' | 'pdfs' | 'drawings' | 'trash';
  documents: InkDocument[];
  folders: FolderItem[];
  settings: AppSettings;
  selectedFolderId: string | null;
  onSelectFolder: (id: string | null) => void;
  onOpenDoc: (id: string) => void;
  onOpenSplitDoc: (id: string) => void;
  onCreateKind: (kind: DocumentKind) => void;
  onCreateBlankNote: () => void;
  onOpenFlashcards: () => void;
  onImportPdf: () => void;
  onOpenWebClipper: () => void;
  onCreateFolder: (name: string, parentId?: string | null, color?: string) => void;
  onUpdateFolder: (folder: FolderItem) => void;
  onDuplicateFolder: (folder: FolderItem) => void;
  onDeleteFolder: (folderId: string) => void;
  onMoveDocToFolder: (docId: string, folderId: string | null) => void;
  onBulkMoveDocsToFolder: (docIds: string[], folderId: string | null) => void;
  onUpdateDoc: (doc: InkDocument) => void;
  onDuplicateDoc: (docId: string) => void;
  onToggleStar: (docId: string) => void;
  onTrashDoc: (docId: string) => void;
  onBulkTrashDocs: (docIds: string[]) => void;
  onRestoreDoc: (docId: string) => void;
  onDeleteForever: (docId: string) => void;
  onExportDoc: (doc: InkDocument) => void;
  onSaveToGoogleDrive?: (doc: InkDocument) => void;
  onManagePassword?: (target: ContextTarget) => void;
  unlockedDocIds?: string[];
  onNotify: (msg: string) => void;
}

export const DocumentLibraryView: React.FC<DocumentLibraryViewProps> = ({
  mode,
  documents,
  folders,
  settings,
  selectedFolderId,
  onSelectFolder,
  onOpenDoc,
  onOpenSplitDoc,
  onCreateKind,
  onCreateBlankNote,
  onOpenFlashcards,
  onImportPdf,
  onOpenWebClipper,
  onCreateFolder,
  onUpdateFolder,
  onDuplicateFolder,
  onDeleteFolder,
  onMoveDocToFolder,
  onBulkMoveDocsToFolder,
  onUpdateDoc,
  onDuplicateDoc,
  onToggleStar,
  onTrashDoc,
  onBulkTrashDocs,
  onRestoreDoc,
  onDeleteForever,
  onExportDoc,
  onSaveToGoogleDrive,
  onManagePassword,
  unlockedDocIds = [],
  onNotify,
}) => {
  const [segmentFilter, setSegmentFilter] = useState<'all' | 'favorites' | 'recents'>('all');
  const [sortBy, setSortBy] = useState<'date' | 'name' | 'type'>('date');
  const [sortAsc, setSortAsc] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list' | 'compact'>(
    settings.libraryViewMode || 'grid'
  );
  const [thumbSize, setThumbSize] = useState<'small' | 'medium' | 'large'>(
    settings.thumbnailSize || 'medium'
  );
  const [query, setQuery] = useState('');
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);

  // Popovers & Modals
  const [showNewPopover, setShowNewPopover] = useState(false);
  const [showNewFolderModal, setShowNewFolderModal] = useState<{ open: boolean; parentId: string | null }>({
    open: false,
    parentId: null,
  });
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderColor, setNewFolderColor] = useState(FOLDER_COLORS[0]);
  const [dragTargetFolderId, setDragTargetFolderId] = useState<string | null>(null);
  const [contextTarget, setContextTarget] = useState<ContextTarget | null>(null);
  const [infoTarget, setInfoTarget] = useState<ContextTarget | null>(null);
  const [appearanceTarget, setAppearanceTarget] = useState<ContextTarget | null>(null);
  const [renameTarget, setRenameTarget] = useState<{ target: ContextTarget; name: string } | null>(null);
  const [moveTarget, setMoveTarget] = useState<{ target: ContextTarget | 'bulk' } | null>(null);
  const [tagsTarget, setTagsTarget] = useState<{ doc: InkDocument; value: string } | null>(null);
  const [showCoversOnly, setShowCoversOnly] = useState(false);

  const sectionMeta: Record<DocumentLibraryViewProps['mode'], { title: string; subtitle: string }> = {
    library: {
      title: 'Documents',
      subtitle: 'Notebooks, PDFs, canvases, and study folders.',
    },
    workspace: {
      title: 'Workspace',
      subtitle: 'All active study documents and folders.',
    },
    recent: {
      title: 'Recents',
      subtitle: 'Ordered by your most recent writing and reading sessions.',
    },
    starred: {
      title: 'Favorites',
      subtitle: 'Starred and pinned items for one-tap access.',
    },
    folders: {
      title: 'Folders',
      subtitle: 'Organize notes into nested folders. Drag any note onto a folder.',
    },
    pdfs: {
      title: 'PDF Library',
      subtitle: 'Imported PDF textbooks, papers, and annotated documents.',
    },
    drawings: {
      title: 'Drawings & Canvases',
      subtitle: 'Infinite-canvas visual diagrams and sketches.',
    },
    trash: {
      title: 'Trash',
      subtitle: 'Deleted notes can be restored or permanently removed.',
    },
  };

  // Breadcrumb trail for nested folders
  const folderBreadcrumbs = useMemo(() => {
    const trail: FolderItem[] = [];
    let curId = selectedFolderId;
    const seen = new Set<string>();
    while (curId && !seen.has(curId)) {
      seen.add(curId);
      const found = folders.find((f) => f.id === curId);
      if (!found) break;
      trail.unshift(found);
      curId = found.parentId || null;
    }
    return trail;
  }, [folders, selectedFolderId]);

  const showFolderHierarchy = mode === 'library' || mode === 'workspace' || mode === 'folders';

  // Folders visible at the current hierarchy level
  const visibleFolders = useMemo(() => {
    if (!showFolderHierarchy) return [];
    const q = query.trim().toLowerCase();
    return folders
      .filter((f) => {
        if (q) return f.name.toLowerCase().includes(q);
        return (f.parentId || null) === (selectedFolderId || null);
      })
      .filter((f) => (segmentFilter === 'favorites' ? Boolean(f.starred || f.pinned) : true))
      .sort((a, b) => {
        if (Boolean(b.pinned) !== Boolean(a.pinned)) return b.pinned ? 1 : -1;
        return sortAsc ? a.name.localeCompare(b.name) : b.createdAt - a.createdAt;
      });
  }, [folders, query, segmentFilter, selectedFolderId, showFolderHierarchy, sortAsc]);

  // Documents visible in this view/folder
  const filteredDocs = useMemo(() => {
    let list = documents;
    if (mode === 'trash') {
      list = list.filter((d) => d.trashed);
    } else {
      list = list.filter((d) => !d.trashed);
      if (mode === 'starred') list = list.filter((d) => d.starred || d.pinned);
      if (mode === 'pdfs') list = list.filter((d) => d.kind === 'pdf');
      if (mode === 'drawings') list = list.filter((d) => d.kind === 'drawing');

      if (showFolderHierarchy && !query.trim()) {
        list = list.filter((d) => (d.folderId || null) === (selectedFolderId || null));
      }

      if (segmentFilter === 'favorites') {
        list = list.filter((d) => d.starred || d.pinned);
      }
    }

    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (d) =>
          d.title.toLowerCase().includes(q) ||
          d.subject.toLowerCase().includes(q) ||
          d.tags.some((t) => t.toLowerCase().includes(q))
      );
    }

    return [...list].sort((a, b) => {
      if (Boolean(b.pinned) !== Boolean(a.pinned)) return b.pinned ? 1 : -1;
      let cmp = 0;
      if (mode === 'recent' || segmentFilter === 'recents') {
        cmp = b.lastOpenedAt - a.lastOpenedAt;
      } else if (sortBy === 'name') {
        cmp = a.title.localeCompare(b.title);
      } else if (sortBy === 'type') {
        cmp = a.kind.localeCompare(b.kind);
      } else {
        cmp = b.updatedAt - a.updatedAt;
      }
      return sortAsc ? -cmp : cmp;
    });
  }, [documents, mode, query, segmentFilter, selectedFolderId, showFolderHierarchy, sortAsc, sortBy]);

  const gridColsClass = useMemo(() => {
    if (thumbSize === 'small') return 'grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6';
    if (thumbSize === 'large') return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4';
    return 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5';
  }, [thumbSize]);

  const formatDate = (ts: number) =>
    new Date(ts).toLocaleDateString('en-US', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

  const handleToggleSelectDoc = (id: string) => {
    setSelectedDocIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="space-y-5 pb-20">
      {/* HEADER + TOP TOOLBAR (Goodnotes-inspired Clean Header) */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {selectedFolderId && (
              <button
                onClick={() => {
                  const cur = folders.find((f) => f.id === selectedFolderId);
                  onSelectFolder(cur?.parentId || null);
                }}
                className="w-9 h-9 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] flex items-center justify-center shrink-0"
                title="Back to parent folder"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div className="min-w-0">
              <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight truncate">
                {selectedFolderId
                  ? folderBreadcrumbs[folderBreadcrumbs.length - 1]?.name || sectionMeta[mode].title
                  : sectionMeta[mode].title}
              </h1>
              {folderBreadcrumbs.length > 0 ? (
                <div className="flex items-center gap-1 text-xs text-[var(--text-secondary)] mt-0.5 flex-wrap">
                  <button
                    onClick={() => onSelectFolder(null)}
                    className="hover:text-[var(--accent)] font-medium"
                  >
                    Library
                  </button>
                  {folderBreadcrumbs.map((bc) => (
                    <React.Fragment key={bc.id}>
                      <ChevronRight className="w-3 h-3" />
                      <button
                        onClick={() => onSelectFolder(bc.id)}
                        className="hover:text-[var(--accent)] font-medium"
                      >
                        {bc.name}
                      </button>
                    </React.Fragment>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">{sectionMeta[mode].subtitle}</p>
              )}
            </div>
          </div>

          {/* Segmented Sort + Filter + Multi-Select + View Mode */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Segment Filter: All | Favorites | Recents */}
            {mode !== 'trash' && (
              <div className="inline-flex items-center p-0.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)]">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'favorites', label: 'Favorites' },
                    { id: 'recents', label: 'Recents' },
                  ] as const
                ).map((seg) => (
                  <button
                    key={seg.id}
                    onClick={() => setSegmentFilter(seg.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium ink-transition ${
                      segmentFilter === seg.id
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {seg.label}
                  </button>
                ))}
              </div>
            )}

            {/* Sort Tabs: Date | Name | Type */}
            <div className="inline-flex items-center p-0.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)]">
              {(['date', 'name', 'type'] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => {
                    if (sortBy === s) setSortAsc((v) => !v);
                    else setSortBy(s);
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium capitalize flex items-center gap-1 ink-transition ${
                    sortBy === s
                      ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] font-semibold'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {s}
                  {sortBy === s && <ArrowUpDown className="w-3 h-3 opacity-70" />}
                </button>
              ))}
            </div>

            {/* Multi-select Toggle */}
            <button
              onClick={() => {
                setMultiSelectMode((v) => !v);
                setSelectedDocIds([]);
              }}
              title="Multi-Select Mode"
              className={`w-9 h-9 rounded-xl border flex items-center justify-center ink-transition ${
                multiSelectMode
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
            </button>

            {/* View Toggle */}
            <div className="inline-flex items-center p-0.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)]">
              <button
                onClick={() => setViewMode('grid')}
                title="Grid View"
                className={`p-1.5 rounded-lg ${
                  viewMode === 'grid' ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'text-[var(--text-secondary)]'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('compact')}
                title="Compact Grid"
                className={`p-1.5 rounded-lg ${
                  viewMode === 'compact' ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'text-[var(--text-secondary)]'
                }`}
              >
                <Grid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('list')}
                title="List View"
                className={`p-1.5 rounded-lg ${
                  viewMode === 'list' ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'text-[var(--text-secondary)]'
                }`}
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* SEARCH + THUMBNAIL SIZE + COVER/PAGE TOGGLE BAR */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-3.5 h-3.5 text-[var(--text-secondary)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                selectedFolderId
                  ? 'Search inside this folder...'
                  : 'Filter by title, subject, or tag...'
              }
              className="w-full pl-9 pr-8 py-2 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-xs focus:outline-none focus:border-[var(--accent)]"
            />
            {query && (
              <button
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-secondary)]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs">
            <button
              onClick={() => setShowCoversOnly((v) => !v)}
              className={`px-3 py-1.5 rounded-xl border text-xs font-medium ${
                showCoversOnly
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-secondary)] text-[var(--text-secondary)]'
              }`}
            >
              {showCoversOnly ? 'Covers View' : 'Page 1 Preview'}
            </button>

            <div className="hidden sm:inline-flex items-center p-0.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[11px]">
              {(['small', 'medium', 'large'] as const).map((sz) => (
                <button
                  key={sz}
                  onClick={() => setThumbSize(sz)}
                  className={`px-2 py-1 rounded-lg capitalize ${
                    thumbSize === sz ? 'bg-[var(--bg-elevated)] font-semibold' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {sz[0].toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* BULK MULTI-SELECT ACTION BAR */}
      {multiSelectMode && (
        <div className="sticky top-2 z-20 px-4 py-2.5 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--accent)]/50 shadow-xl flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold">
            {selectedDocIds.length} item{selectedDocIds.length === 1 ? '' : 's'} selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setSelectedDocIds(filteredDocs.map((d) => d.id))}
              className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)]"
            >
              Select All
            </button>
            <button
              disabled={selectedDocIds.length === 0}
              onClick={() => setMoveTarget({ target: 'bulk' })}
              className="px-3 py-1.5 rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)] disabled:opacity-40"
            >
              Move to Folder
            </button>
            <button
              disabled={selectedDocIds.length === 0}
              onClick={() => {
                selectedDocIds.forEach((id) => onToggleStar(id));
                onNotify('Updated favorites.');
              }}
              className="px-3 py-1.5 rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)] disabled:opacity-40"
            >
              Toggle Favorite
            </button>
            <button
              disabled={selectedDocIds.length === 0}
              onClick={() => {
                onBulkTrashDocs(selectedDocIds);
                setSelectedDocIds([]);
                setMultiSelectMode(false);
              }}
              className="px-3 py-1.5 rounded-lg bg-[var(--danger)] text-white font-semibold disabled:opacity-40"
            >
              Delete ({selectedDocIds.length})
            </button>
            <button
              onClick={() => {
                setMultiSelectMode(false);
                setSelectedDocIds([]);
              }}
              className="p-1.5 text-[var(--text-secondary)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* GRID / COMPACT / LIST CONTENT */}
      {viewMode === 'list' ? (
        <div className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)]">
          {visibleFolders.map((f) => (
            <div
              key={f.id}
              onDragOver={(e) => {
                e.preventDefault();
                setDragTargetFolderId(f.id);
              }}
              onDragLeave={() => setDragTargetFolderId(null)}
              onDrop={(e) => {
                e.preventDefault();
                setDragTargetFolderId(null);
                const docId = e.dataTransfer.getData('text/doc-id');
                if (docId) onMoveDocToFolder(docId, f.id);
              }}
              onClick={() => onSelectFolder(f.id)}
              onContextMenu={(e) => {
                e.preventDefault();
                setContextTarget({ kind: 'folder', folder: f, x: e.clientX, y: e.clientY });
              }}
              className={`px-4 py-3 flex items-center justify-between gap-3 cursor-pointer hover:bg-[var(--bg-elevated)] ${
                dragTargetFolderId === f.id ? 'bg-[var(--accent-soft)]' : ''
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className="w-8 h-8 rounded-lg flex items-center justify-center font-display font-bold text-white text-sm shrink-0"
                  style={{ backgroundColor: f.color }}
                >
                  {(f.icon || f.name.slice(0, 1)).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">{f.name}</div>
                  <div className="text-[11px] text-[var(--text-secondary)] font-mono-tech">
                    Folder · {documents.filter((d) => !d.trashed && d.folderId === f.id).length} items
                  </div>
                </div>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setContextTarget({ kind: 'folder', folder: f, x: e.clientX, y: e.clientY });
                }}
                className="px-2 py-1 rounded hover:bg-[var(--bg-main)] text-[var(--text-secondary)]"
              >
                ▾
              </button>
            </div>
          ))}

          {filteredDocs.map((doc) => {
            const checked = selectedDocIds.includes(doc.id);
            return (
              <div
                key={doc.id}
                draggable={!multiSelectMode}
                onDragStart={(e) => {
                  e.dataTransfer.setData('text/doc-id', doc.id);
                }}
                onClick={() => (multiSelectMode ? handleToggleSelectDoc(doc.id) : onOpenDoc(doc.id))}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setContextTarget({ kind: 'doc', doc, x: e.clientX, y: e.clientY });
                }}
                className="px-4 py-3 flex items-center justify-between gap-3 cursor-pointer hover:bg-[var(--bg-elevated)]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {multiSelectMode && (
                    <span
                      className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                        checked ? 'bg-[var(--accent)] border-[var(--accent)] text-white' : 'border-[var(--border-subtle)]'
                      }`}
                    >
                      {checked && <Check className="w-3 h-3" />}
                    </span>
                  )}
                  <DocumentCardThumbnail
                    doc={doc}
                    isUnlocked={unlockedDocIds.includes(doc.id)}
                    showCoverOnly={showCoversOnly}
                    className="w-11 h-14 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate flex items-center gap-2">
                      {doc.title}
                      {doc.starred && <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400 shrink-0" />}
                    </div>
                    <div className="text-[11px] text-[var(--text-secondary)] font-mono-tech mt-0.5">
                      {doc.kind.toUpperCase()} · {doc.pages.length}p · {formatDate(doc.updatedAt)}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {mode === 'trash' ? (
                    <>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onRestoreDoc(doc.id);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)] text-xs flex items-center gap-1"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Restore
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteForever(doc.id);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-[var(--danger)] text-white text-xs"
                      >
                        Delete
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setContextTarget({ kind: 'doc', doc, x: e.clientX, y: e.clientY });
                      }}
                      className="px-2 py-1 rounded hover:bg-[var(--bg-main)] text-[var(--text-secondary)]"
                    >
                      ▾
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className={`grid ${gridColsClass} gap-4 sm:gap-5`}>
          {/* FIRST SLOT: DASHED "+ New..." CARD (Goodnotes Pattern) */}
          {mode !== 'trash' && (
            <div className="relative flex flex-col items-center">
              <button
                onClick={() => setShowNewPopover((v) => !v)}
                className="w-full aspect-[3/4] max-w-[185px] rounded-2xl border-2 border-dashed border-[var(--accent)]/55 bg-[var(--accent-soft)]/30 hover:bg-[var(--accent-soft)]/60 flex flex-col items-center justify-center gap-2 text-[var(--accent)] ink-transition"
              >
                <Plus className="w-7 h-7" />
              </button>
              <span className="mt-2 text-xs font-semibold text-[var(--accent)]">New...</span>

              {showNewPopover && (
                <div className="absolute left-0 top-12 z-40 w-56 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] shadow-2xl py-2 text-xs">
                  <QuickCreateOption
                    icon={BookOpen}
                    label="New Notebook"
                    onClick={() => {
                      setShowNewPopover(false);
                      onCreateKind('notebook');
                    }}
                  />
                  <QuickCreateOption
                    icon={FilePlus2}
                    label="Quick Blank Note"
                    onClick={() => {
                      setShowNewPopover(false);
                      onCreateBlankNote();
                    }}
                  />
                  <QuickCreateOption
                    icon={PenTool}
                    label="Drawing / Infinite Canvas"
                    onClick={() => {
                      setShowNewPopover(false);
                      onCreateKind('drawing');
                    }}
                  />
                  <QuickCreateOption
                    icon={Type}
                    label="Text Document"
                    onClick={() => {
                      setShowNewPopover(false);
                      onCreateKind('textnote');
                    }}
                  />
                  <QuickCreateOption
                    icon={GitBranch}
                    label="Mind Map"
                    onClick={() => {
                      setShowNewPopover(false);
                      onCreateKind('mindmap');
                    }}
                  />
                  <QuickCreateOption
                    icon={BookOpen}
                    label="Flashcard Study Deck"
                    onClick={() => {
                      setShowNewPopover(false);
                      onOpenFlashcards();
                    }}
                  />
                  <div className="my-1 border-t border-[var(--border-subtle)]" />
                  <QuickCreateOption
                    icon={FileUp}
                    label="Import PDF"
                    onClick={() => {
                      setShowNewPopover(false);
                      onImportPdf();
                    }}
                  />
                  <QuickCreateOption
                    icon={Globe}
                    label="Clip Web Article"
                    onClick={() => {
                      setShowNewPopover(false);
                      onOpenWebClipper();
                    }}
                  />
                  <QuickCreateOption
                    icon={FolderPlus}
                    label="New Folder"
                    onClick={() => {
                      setShowNewPopover(false);
                      setShowNewFolderModal({ open: true, parentId: selectedFolderId });
                    }}
                  />
                </div>
              )}
            </div>
          )}

          {/* FOLDERS (with Drag-to-Folder & Nested Navigation) */}
          {visibleFolders.map((folder) => {
            const count = documents.filter((d) => !d.trashed && d.folderId === folder.id).length;
            const subCount = folders.filter((f) => f.parentId === folder.id).length;
            return (
              <FolderSilhouetteCard
                key={folder.id}
                folder={folder}
                itemCount={count}
                subfolderCount={subCount}
                isDragTarget={dragTargetFolderId === folder.id}
                multiSelectMode={multiSelectMode}
                onOpen={() => onSelectFolder(folder.id)}
                onToggleStar={() => onUpdateFolder({ ...folder, starred: !folder.starred })}
                onOpenMenu={(e) =>
                  setContextTarget({ kind: 'folder', folder, x: e.clientX, y: e.clientY })
                }
                onDragStart={(e) => {
                  e.dataTransfer.setData('text/folder-id', folder.id);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragTargetFolderId(folder.id);
                }}
                onDragLeave={() => setDragTargetFolderId(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragTargetFolderId(null);
                  const droppedDocId = e.dataTransfer.getData('text/doc-id');
                  const droppedBulk = e.dataTransfer.getData('text/bulk-doc-ids');
                  const droppedFolderId = e.dataTransfer.getData('text/folder-id');
                  if (droppedBulk) {
                    const ids = JSON.parse(droppedBulk) as string[];
                    onBulkMoveDocsToFolder(ids, folder.id);
                  } else if (droppedDocId) {
                    onMoveDocToFolder(droppedDocId, folder.id);
                  } else if (droppedFolderId && droppedFolderId !== folder.id) {
                    const moved = folders.find((f) => f.id === droppedFolderId);
                    if (moved) {
                      onUpdateFolder({ ...moved, parentId: folder.id });
                      onNotify(`Moved folder "${moved.name}" inside "${folder.name}".`);
                    }
                  }
                }}
              />
            );
          })}

          {/* DOCUMENT CARDS (Live Page 1 Preview + Drag + 18-item Context Menu) */}
          {filteredDocs.map((doc) => {
            const checked = selectedDocIds.includes(doc.id);
            return (
              <div
                key={doc.id}
                draggable={!multiSelectMode || checked}
                onDragStart={(e) => {
                  if (multiSelectMode && selectedDocIds.length > 0) {
                    e.dataTransfer.setData('text/bulk-doc-ids', JSON.stringify(selectedDocIds));
                  } else {
                    e.dataTransfer.setData('text/doc-id', doc.id);
                  }
                }}
                onClick={() => (multiSelectMode ? handleToggleSelectDoc(doc.id) : onOpenDoc(doc.id))}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setContextTarget({ kind: 'doc', doc, x: e.clientX, y: e.clientY });
                }}
                className={`group flex flex-col items-center cursor-pointer p-2 rounded-2xl ink-transition ${
                  checked ? 'bg-[var(--accent-soft)] ring-2 ring-[var(--accent)]' : 'hover:bg-[var(--bg-elevated)]/55'
                }`}
              >
                <div className="relative w-full aspect-[3/4] max-w-[185px]">
                  <DocumentCardThumbnail
                    doc={doc}
                    isUnlocked={unlockedDocIds.includes(doc.id)}
                    showCoverOnly={showCoversOnly}
                    onToggleStar={() => onToggleStar(doc.id)}
                    className="w-full h-full"
                  />
                  {multiSelectMode && (
                    <span
                      className={`absolute top-2 left-2 z-20 w-6 h-6 rounded-full border-2 flex items-center justify-center ${
                        checked
                          ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
                          : 'bg-white/85 border-slate-400'
                      }`}
                    >
                      {checked && <Check className="w-3.5 h-3.5" />}
                    </span>
                  )}
                </div>

                {/* Title + v Dropdown Chevron */}
                <div className="mt-2 w-full flex items-center justify-center gap-1 px-1">
                  <span className="text-xs font-semibold text-[var(--text-primary)] truncate text-center">
                    {doc.title}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setContextTarget({ kind: 'doc', doc, x: e.clientX, y: e.clientY });
                    }}
                    className="px-1 py-0.5 rounded text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] shrink-0"
                    aria-label={`More options for ${doc.title}`}
                  >
                    ▾
                  </button>
                </div>
                {viewMode !== 'compact' && (
                  <div className="text-[11px] text-[var(--text-secondary)] font-mono-tech">
                    {formatDate(doc.updatedAt)}
                  </div>
                )}

                {mode === 'trash' && (
                  <div className="mt-2 flex items-center gap-1.5">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onRestoreDoc(doc.id);
                      }}
                      className="px-2 py-1 rounded bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[11px]"
                    >
                      Restore
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteForever(doc.id);
                      }}
                      className="px-2 py-1 rounded bg-[var(--danger)] text-white text-[11px]"
                    >
                      Delete
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* EMPTY STATE */}
      {visibleFolders.length === 0 && filteredDocs.length === 0 && mode === 'trash' && (
        <div className="py-16 text-center rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)]">
          <Trash2 className="w-8 h-8 text-[var(--text-secondary)] mx-auto mb-2" />
          <p className="text-sm font-semibold">Trash is empty</p>
        </div>
      )}

      {/* 18-ITEM CONTEXT MENU */}
      <ItemContextMenu
        target={contextTarget}
        onClose={() => setContextTarget(null)}
        onOpenDoc={onOpenDoc}
        onOpenSplitDoc={onOpenSplitDoc}
        onOpenFolder={(fid) => onSelectFolder(fid)}
        onCreateSubfolder={(pid) => setShowNewFolderModal({ open: true, parentId: pid })}
        onRename={(t) =>
          setRenameTarget({ target: t, name: t.kind === 'doc' ? t.doc.title : t.folder.name })
        }
        onMove={(t) => setMoveTarget({ target: t })}
        onCopyToClipboardItem={(d) => onNotify(`Copied link reference to "${d.title}".`)}
        onDuplicateDoc={onDuplicateDoc}
        onDuplicateFolder={onDuplicateFolder}
        onTogglePinDoc={(id) => {
          const d = documents.find((x) => x.id === id);
          if (d) onUpdateDoc({ ...d, pinned: !d.pinned });
        }}
        onTogglePinFolder={(fid) => {
          const f = folders.find((x) => x.id === fid);
          if (f) onUpdateFolder({ ...f, pinned: !f.pinned });
        }}
        onToggleStarDoc={onToggleStar}
        onToggleStarFolder={(fid) => {
          const f = folders.find((x) => x.id === fid);
          if (f) onUpdateFolder({ ...f, starred: !f.starred });
        }}
        onEditAppearance={(t) => setAppearanceTarget(t)}
        onEditTags={(d) => setTagsTarget({ doc: d, value: d.tags.join(', ') })}
        onShareDoc={(d) => onExportDoc(d)}
        onExportDoc={onExportDoc}
        onSaveToGoogleDrive={onSaveToGoogleDrive}
        onManagePassword={onManagePassword}
        onPrintDoc={(d) => {
          onOpenDoc(d.id);
          setTimeout(() => window.print(), 350);
        }}
        onViewInfo={(t) => setInfoTarget(t)}
        onAddShortcut={(t) => {
          if (t.kind === 'doc') {
            onUpdateDoc({ ...t.doc, pinned: true });
            onNotify(`Pinned shortcut for "${t.doc.title}".`);
          } else {
            onUpdateFolder({ ...t.folder, pinned: true });
            onNotify(`Pinned shortcut for "${t.folder.name}".`);
          }
        }}
        onTrashOrDelete={(t) => {
          if (t.kind === 'doc') {
            if (t.doc.trashed) onDeleteForever(t.doc.id);
            else onTrashDoc(t.doc.id);
          } else {
            onDeleteFolder(t.folder.id);
          }
        }}
        onRestoreDoc={onRestoreDoc}
      />

      {/* VIEW INFORMATION MODAL */}
      <DocumentInfoModal
        target={infoTarget}
        folders={folders}
        documents={documents}
        onClose={() => setInfoTarget(null)}
      />

      {/* APPEARANCE / COVER MODAL */}
      <AppearanceEditModal
        target={appearanceTarget}
        onClose={() => setAppearanceTarget(null)}
        onSaveDocCover={(docId, primaryColor, accentColor, pattern: CoverPatternId) => {
          const d = documents.find((x) => x.id === docId);
          if (d) {
            onUpdateDoc({
              ...d,
              cover: { ...d.cover, primaryColor, accentColor, pattern },
              updatedAt: Date.now(),
            });
            onNotify('Updated notebook cover.');
          }
        }}
        onSaveFolderStyle={(folderId, color, icon) => {
          const f = folders.find((x) => x.id === folderId);
          if (f) {
            onUpdateFolder({ ...f, color, icon });
            onNotify('Updated folder style.');
          }
        }}
      />

      {/* NEW FOLDER MODAL */}
      {showNewFolderModal.open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
          onClick={() => setShowNewFolderModal({ open: false, parentId: null })}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              if (!newFolderName.trim()) return;
              onCreateFolder(newFolderName.trim(), showNewFolderModal.parentId, newFolderColor);
              setNewFolderName('');
              setShowNewFolderModal({ open: false, parentId: null });
            }}
            className="w-full max-w-sm rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] shadow-2xl p-5 space-y-4"
          >
            <h3 className="font-display font-bold text-base">
              {showNewFolderModal.parentId ? 'Create Subfolder' : 'Create Folder'}
            </h3>
            <input
              type="text"
              autoFocus
              required
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="e.g. Calculus & Linear Algebra"
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] text-sm focus:outline-none focus:border-[var(--accent)]"
            />
            <div className="flex flex-wrap gap-2">
              {FOLDER_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setNewFolderColor(c)}
                  style={{ backgroundColor: c }}
                  className={`w-7 h-7 rounded-full border-2 ${
                    newFolderColor === c ? 'border-[var(--text-primary)] scale-110' : 'border-transparent'
                  }`}
                />
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewFolderModal({ open: false, parentId: null })}
                className="px-4 py-2 rounded-xl text-xs text-[var(--text-secondary)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold"
              >
                Create Folder
              </button>
            </div>
          </form>
        </div>
      )}

      {/* RENAME MODAL */}
      {renameTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
          onClick={() => setRenameTarget(null)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              const trimmed = renameTarget.name.trim();
              if (!trimmed) return;
              if (renameTarget.target.kind === 'doc') {
                onUpdateDoc({ ...renameTarget.target.doc, title: trimmed, updatedAt: Date.now() });
              } else {
                onUpdateFolder({ ...renameTarget.target.folder, name: trimmed });
              }
              setRenameTarget(null);
            }}
            className="w-full max-w-sm rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] shadow-2xl p-5 space-y-4"
          >
            <h3 className="font-display font-bold text-base">Rename</h3>
            <input
              type="text"
              autoFocus
              value={renameTarget.name}
              onChange={(e) => setRenameTarget({ ...renameTarget, name: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] text-sm focus:outline-none focus:border-[var(--accent)]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                className="px-3 py-1.5 text-xs text-[var(--text-secondary)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold"
              >
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MOVE TARGET MODAL */}
      {moveTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
          onClick={() => setMoveTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] shadow-2xl p-5 space-y-3"
          >
            <h3 className="font-display font-bold text-base">Move to Folder</h3>
            <div className="space-y-1.5 max-h-64 overflow-y-auto">
              <button
                onClick={() => {
                  if (moveTarget.target === 'bulk') {
                    onBulkMoveDocsToFolder(selectedDocIds, null);
                    setSelectedDocIds([]);
                    setMultiSelectMode(false);
                  } else if (moveTarget.target.kind === 'doc') {
                    onMoveDocToFolder(moveTarget.target.doc.id, null);
                  } else {
                    onUpdateFolder({ ...moveTarget.target.folder, parentId: null });
                  }
                  setMoveTarget(null);
                }}
                className="w-full px-3 py-2.5 rounded-xl bg-[var(--bg-main)] hover:bg-[var(--bg-elevated)] text-left text-xs font-medium"
              >
                Root Library (No Folder)
              </button>
              {folders.map((f) => (
                <button
                  key={f.id}
                  onClick={() => {
                    if (moveTarget.target === 'bulk') {
                      onBulkMoveDocsToFolder(selectedDocIds, f.id);
                      setSelectedDocIds([]);
                      setMultiSelectMode(false);
                    } else if (moveTarget.target.kind === 'doc') {
                      onMoveDocToFolder(moveTarget.target.doc.id, f.id);
                    } else if (moveTarget.target.folder.id !== f.id) {
                      onUpdateFolder({ ...moveTarget.target.folder, parentId: f.id });
                    }
                    setMoveTarget(null);
                  }}
                  className="w-full px-3 py-2.5 rounded-xl bg-[var(--bg-main)] hover:bg-[var(--bg-elevated)] text-left text-xs font-medium flex items-center gap-2"
                >
                  <span className="w-3 h-3 rounded-full" style={{ backgroundColor: f.color }} />
                  {f.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* EDIT TAGS MODAL */}
      {tagsTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
          onClick={() => setTagsTarget(null)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              const nextTags = tagsTarget.value
                .split(',')
                .map((t) => t.trim())
                .filter(Boolean);
              onUpdateDoc({ ...tagsTarget.doc, tags: nextTags, updatedAt: Date.now() });
              setTagsTarget(null);
              onNotify('Updated document tags.');
            }}
            className="w-full max-w-sm rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] shadow-2xl p-5 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Tag className="w-4 h-4 text-[var(--accent)]" />
              <h3 className="font-display font-bold text-base">Edit Tags</h3>
            </div>
            <input
              type="text"
              autoFocus
              value={tagsTarget.value}
              onChange={(e) => setTagsTarget({ ...tagsTarget, value: e.target.value })}
              placeholder="exam, lecture, important"
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTagsTarget(null)}
                className="px-3 py-1.5 text-xs text-[var(--text-secondary)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold"
              >
                Save Tags
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

const QuickCreateOption: React.FC<{
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
}> = ({ icon: Icon, label, onClick }) => (
  <button
    onClick={onClick}
    className="w-full px-3.5 py-2 text-left hover:bg-[var(--bg-elevated)] flex items-center gap-2.5"
  >
    <Icon className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
    <span>{label}</span>
  </button>
);
