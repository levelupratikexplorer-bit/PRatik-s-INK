import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Bell,
  BookOpen,
  FilePlus2,
  FileUp,
  FolderPlus,
  GitBranch,
  Globe,
  LayoutTemplate,
  PenTool,
  Plus,
  Search,
} from 'lucide-react';
import {
  AppNotification,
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
  FolderSilhouetteCard,
  ItemContextMenu,
} from './LibraryContextDialogs';

interface HomeDashboardProps {
  documents: InkDocument[];
  folders: FolderItem[];
  settings: AppSettings;
  notifications: AppNotification[];
  onOpenDoc: (id: string) => void;
  onOpenSplitDoc: (id: string) => void;
  onOpenFolder: (folderId: string) => void;
  onCreateKind: (kind: DocumentKind) => void;
  onCreateBlankNote: () => void;
  onImportPdf: () => void;
  onOpenWebClipper: () => void;
  onBrowseTemplates: () => void;
  onOpenSearch: () => void;
  onMoveDocToFolder: (docId: string, folderId: string | null) => void;
  onUpdateDoc: (doc: InkDocument) => void;
  onUpdateFolder: (folder: FolderItem) => void;
  onDuplicateFolder: (folder: FolderItem) => void;
  onDeleteFolder: (folderId: string) => void;
  onToggleStar: (id: string) => void;
  onDuplicateDoc: (id: string) => void;
  onTrashDoc: (id: string) => void;
  onExportDoc: (doc: InkDocument) => void;
  onSaveToGoogleDrive?: (doc: InkDocument) => void;
  onManagePassword?: (target: ContextTarget) => void;
  unlockedDocIds?: string[];
  onMarkNotificationsRead: () => void;
  onOpenSettings: () => void;
  onNotify: (msg: string) => void;
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  documents,
  folders,
  settings,
  notifications,
  onOpenDoc,
  onOpenSplitDoc,
  onOpenFolder,
  onCreateKind,
  onCreateBlankNote,
  onImportPdf,
  onOpenWebClipper,
  onBrowseTemplates,
  onOpenSearch,
  onMoveDocToFolder,
  onUpdateDoc,
  onUpdateFolder,
  onDuplicateFolder,
  onDeleteFolder,
  onToggleStar,
  onDuplicateDoc,
  onTrashDoc,
  onExportDoc,
  onSaveToGoogleDrive,
  onManagePassword,
  unlockedDocIds = [],
  onMarkNotificationsRead,
  onOpenSettings,
  onNotify,
}) => {
  const [segmentFilter, setSegmentFilter] = useState<'all' | 'favorites' | 'recents'>('all');
  const [sortBy, setSortBy] = useState<'modified' | 'name' | 'type'>('modified');
  const [showNotifs, setShowNotifs] = useState(false);
  const [dragTargetFolderId, setDragTargetFolderId] = useState<string | null>(null);
  const [contextTarget, setContextTarget] = useState<ContextTarget | null>(null);
  const [infoTarget, setInfoTarget] = useState<ContextTarget | null>(null);
  const [appearanceTarget, setAppearanceTarget] = useState<ContextTarget | null>(null);

  const activeDocs = useMemo(() => documents.filter((d) => !d.trashed), [documents]);
  const unreadCount = notifications.filter((n) => !n.read).length;

  const rootFolders = useMemo(() => {
    const base = folders.filter((f) => !f.parentId);
    if (segmentFilter === 'favorites') return base.filter((f) => f.starred || f.pinned);
    return base;
  }, [folders, segmentFilter]);

  const displayedDocs = useMemo(() => {
    let list = [...activeDocs];
    if (segmentFilter === 'favorites') {
      list = list.filter((d) => d.starred || d.pinned);
    }
    list.sort((a, b) => {
      if (Boolean(b.pinned) !== Boolean(a.pinned)) return b.pinned ? 1 : -1;
      if (segmentFilter === 'recents') return b.lastOpenedAt - a.lastOpenedAt;
      if (sortBy === 'name') return a.title.localeCompare(b.title);
      if (sortBy === 'type') return a.kind.localeCompare(b.kind);
      return b.updatedAt - a.updatedAt;
    });
    return list;
  }, [activeDocs, segmentFilter, sortBy]);

  const formatDate = (ts: number) => {
    const diffH = Math.floor((Date.now() - ts) / 3600000);
    if (diffH < 1) return 'Just now';
    if (diffH < 24) return `${diffH}h ago`;
    return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  return (
    <div className="space-y-6 pb-24">
      {/* TOP BAR (Notewise + Goodnotes Clean Home) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight">Home</h1>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Welcome back, {settings.userName || 'Pratik'} · {activeDocs.length} notes ·{' '}
            {folders.length} folders
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onOpenSearch}
            className="flex-1 sm:flex-initial sm:w-56 px-3.5 py-2 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] hover:border-[var(--accent)]/60 text-xs text-[var(--text-secondary)] flex items-center justify-between gap-2 ink-transition"
          >
            <span className="flex items-center gap-2 truncate">
              <Search className="w-3.5 h-3.5 shrink-0" />
              Search workspace...
            </span>
            <span className="font-mono-tech text-[10px] opacity-70 hidden sm:inline">⌘K</span>
          </button>

          <div className="relative">
            <button
              onClick={() => {
                setShowNotifs((v) => !v);
                if (!showNotifs) onMarkNotificationsRead();
              }}
              className="w-10 h-10 flex items-center justify-center rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] relative"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4 text-[var(--text-secondary)]" />
              {unreadCount > 0 && (
                <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-[var(--accent)]" />
              )}
            </button>
            {showNotifs && (
              <div className="absolute right-0 top-12 w-72 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] shadow-2xl p-3 z-40 space-y-2">
                <div className="text-xs font-semibold pb-1 border-b border-[var(--border-subtle)]">
                  Activity
                </div>
                {notifications.length === 0 ? (
                  <p className="text-xs text-[var(--text-secondary)] py-4 text-center">No notifications</p>
                ) : (
                  <div className="space-y-1.5 max-h-56 overflow-y-auto">
                    {notifications.map((n) => (
                      <div key={n.id} className="p-2 rounded-lg bg-[var(--bg-main)] text-xs">
                        <div className="font-medium">{n.title}</div>
                        <div className="text-[11px] text-[var(--text-secondary)]">{n.detail}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <button
            onClick={onOpenSettings}
            className="w-10 h-10 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] flex items-center justify-center font-display font-bold text-xs text-[var(--accent)]"
            title="Profile & Settings"
          >
            {(settings.userName || 'P').slice(0, 1).toUpperCase()}
          </button>
        </div>
      </div>

      {/* SEGMENTED FILTER BAR (All | Favorites | Recents) + SORT */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)]">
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
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium ink-transition ${
                segmentFilter === seg.id
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {seg.label}
            </button>
          ))}
        </div>

        <button
          onClick={() =>
            setSortBy((s) => (s === 'modified' ? 'name' : s === 'name' ? 'type' : 'modified'))
          }
          className="px-3 py-1.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1.5"
        >
          <ArrowUpDown className="w-3.5 h-3.5" />
          <span>
            {sortBy === 'modified' ? 'Last modified' : sortBy === 'name' ? 'Title' : 'Type'}
          </span>
        </button>
      </div>

      {/* QUICK CREATE STRIP */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {[
          { label: 'Notebook', icon: BookOpen, onClick: () => onCreateKind('notebook') },
          { label: 'Blank Note', icon: FilePlus2, onClick: onCreateBlankNote },
          { label: 'Drawing', icon: PenTool, onClick: () => onCreateKind('drawing') },
          { label: 'Mind Map', icon: GitBranch, onClick: () => onCreateKind('mindmap') },
          { label: 'Import PDF', icon: FileUp, onClick: onImportPdf },
          { label: 'Clip Web URL', icon: Globe, onClick: onOpenWebClipper },
          { label: 'Templates', icon: LayoutTemplate, onClick: onBrowseTemplates },
        ].map((qa) => {
          const Icon = qa.icon;
          return (
            <button
              key={qa.label}
              onClick={qa.onClick}
              className="px-3.5 py-2 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] hover:border-[var(--accent)]/60 hover:bg-[var(--bg-elevated)] text-xs font-medium flex items-center gap-2 whitespace-nowrap shrink-0 ink-transition"
            >
              <Icon className="w-3.5 h-3.5 text-[var(--accent)]" />
              {qa.label}
            </button>
          );
        })}
      </div>

      {/* UNIFIED GOODNOTES / NOTEWISE WORKSPACE GRID (Folders + Notes with Live Page 1 Previews) */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-5">
        {/* + New... dashed card */}
        <div className="flex flex-col items-center">
          <button
            onClick={() => onCreateKind('notebook')}
            className="w-full aspect-[3/4] max-w-[185px] rounded-2xl border-2 border-dashed border-[var(--accent)]/50 bg-[var(--accent-soft)]/25 hover:bg-[var(--accent-soft)]/50 flex flex-col items-center justify-center gap-2 text-[var(--accent)] ink-transition"
          >
            <Plus className="w-7 h-7" />
          </button>
          <span className="mt-2 text-xs font-semibold text-[var(--accent)]">New Notebook</span>
        </div>

        {/* Root Folders (with Drag-to-Folder Drop Support!) */}
        {segmentFilter !== 'recents' &&
          rootFolders.map((folder) => {
            const count = activeDocs.filter((d) => d.folderId === folder.id).length;
            const subCount = folders.filter((f) => f.parentId === folder.id).length;
            return (
              <FolderSilhouetteCard
                key={folder.id}
                folder={folder}
                itemCount={count}
                subfolderCount={subCount}
                isDragTarget={dragTargetFolderId === folder.id}
                onOpen={() => onOpenFolder(folder.id)}
                onToggleStar={() => onUpdateFolder({ ...folder, starred: !folder.starred })}
                onOpenMenu={(e) =>
                  setContextTarget({ kind: 'folder', folder, x: e.clientX, y: e.clientY })
                }
                onDragStart={(e) => e.dataTransfer.setData('text/folder-id', folder.id)}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragTargetFolderId(folder.id);
                }}
                onDragLeave={() => setDragTargetFolderId(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragTargetFolderId(null);
                  const droppedDocId = e.dataTransfer.getData('text/doc-id');
                  if (droppedDocId) onMoveDocToFolder(droppedDocId, folder.id);
                }}
              />
            );
          })}

        {/* Recent / Filtered Documents */}
        {displayedDocs.slice(0, 14).map((doc) => (
          <div
            key={doc.id}
            draggable
            onDragStart={(e) => e.dataTransfer.setData('text/doc-id', doc.id)}
            onClick={() => onOpenDoc(doc.id)}
            onContextMenu={(e) => {
              e.preventDefault();
              setContextTarget({ kind: 'doc', doc, x: e.clientX, y: e.clientY });
            }}
            className="group flex flex-col items-center cursor-pointer p-2 rounded-2xl hover:bg-[var(--bg-elevated)]/55 ink-transition"
          >
            <DocumentCardThumbnail
              doc={doc}
              isUnlocked={unlockedDocIds.includes(doc.id)}
              onToggleStar={() => onToggleStar(doc.id)}
              className="w-full aspect-[3/4] max-w-[185px]"
            />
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
            <div className="text-[11px] text-[var(--text-secondary)] font-mono-tech">
              {formatDate(doc.lastOpenedAt)}
            </div>
          </div>
        ))}
      </section>

      {/* FLOATING "+ New note" PILL (Notewise bottom-right FAB, Screenshot 164649) */}
      <button
        onClick={onCreateBlankNote}
        className="fixed bottom-18 md:bottom-6 right-5 z-20 px-4 py-3 rounded-2xl bg-[var(--accent)] text-[var(--accent-fg)] shadow-xl hover:bg-[var(--accent-hover)] text-xs font-semibold flex items-center gap-2 ink-transition"
      >
        <Plus className="w-4 h-4" />
        New note
      </button>

      {/* 18-ITEM CONTEXT MENU */}
      <ItemContextMenu
        target={contextTarget}
        onClose={() => setContextTarget(null)}
        onOpenDoc={onOpenDoc}
        onOpenSplitDoc={onOpenSplitDoc}
        onOpenFolder={onOpenFolder}
        onCreateSubfolder={() => onOpenFolder(contextTarget?.kind === 'folder' ? contextTarget.folder.id : '')}
        onRename={(t) => {
          const cur = t.kind === 'doc' ? t.doc.title : t.folder.name;
          if (t.kind === 'doc') onOpenDoc(t.doc.id);
          else onNotify(`Rename "${cur}" inside Library Folders view.`);
        }}
        onMove={() => onOpenFolder(contextTarget?.kind === 'folder' ? contextTarget.folder.id : '')}
        onCopyToClipboardItem={(d) => onNotify(`Copied reference to "${d.title}".`)}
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
        onEditTags={(d) => onNotify(`Tags: ${d.tags.join(', ') || 'None'}`)}
        onShareDoc={onExportDoc}
        onExportDoc={onExportDoc}
        onSaveToGoogleDrive={onSaveToGoogleDrive}
        onManagePassword={onManagePassword}
        onPrintDoc={(d) => {
          onOpenDoc(d.id);
          setTimeout(() => window.print(), 350);
        }}
        onViewInfo={(t) => setInfoTarget(t)}
        onAddShortcut={(t) => {
          if (t.kind === 'doc') onUpdateDoc({ ...t.doc, pinned: true });
          else onUpdateFolder({ ...t.folder, pinned: true });
          onNotify('Pinned shortcut to top.');
        }}
        onTrashOrDelete={(t) => {
          if (t.kind === 'doc') onTrashDoc(t.doc.id);
          else onDeleteFolder(t.folder.id);
        }}
      />

      <DocumentInfoModal
        target={infoTarget}
        folders={folders}
        documents={documents}
        onClose={() => setInfoTarget(null)}
      />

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
          }
        }}
        onSaveFolderStyle={(folderId, color, icon) => {
          const f = folders.find((x) => x.id === folderId);
          if (f) onUpdateFolder({ ...f, color, icon });
        }}
      />
    </div>
  );
};
