import React, { useState } from 'react';
import {
  BookOpen,
  Check,
  CloudUpload,
  Columns2,
  Copy,
  Download,
  Edit3,
  FolderInput,
  FolderPlus,
  Info,
  Link2,
  Lock,
  Palette,
  Pin,
  Printer,
  RotateCcw,
  Share2,
  Star,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { CoverPatternId, FolderItem, InkDocument } from '../types/ink';

export const FOLDER_COLORS = [
  '#3B82F6', // Sky Blue
  '#10B981', // Emerald Green
  '#F59E0B', // Warm Amber
  '#EF4444', // Coral Red
  '#8B5CF6', // Violet
  '#14532D', // Forest
  '#EC4899', // Rose
  '#475569', // Slate
];

interface FolderSilhouetteCardProps {
  folder: FolderItem;
  itemCount: number;
  subfolderCount: number;
  isDragTarget: boolean;
  isSelected?: boolean;
  multiSelectMode?: boolean;
  onOpen: () => void;
  onToggleSelect?: () => void;
  onToggleStar: (e: React.MouseEvent) => void;
  onOpenMenu: (e: React.MouseEvent) => void;
  onDragStart: (e: React.DragEvent) => void;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: () => void;
  onDrop: (e: React.DragEvent) => void;
}

export const FolderSilhouetteCard: React.FC<FolderSilhouetteCardProps> = ({
  folder,
  itemCount,
  subfolderCount,
  isDragTarget,
  isSelected = false,
  multiSelectMode = false,
  onOpen,
  onToggleSelect,
  onToggleStar,
  onOpenMenu,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
}) => {
  const initial = (folder.icon || folder.name.slice(0, 1) || 'F').toUpperCase();
  const baseColor = folder.color || '#3B82F6';

  return (
    <div
      draggable={!multiSelectMode}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      onClick={() => (multiSelectMode && onToggleSelect ? onToggleSelect() : onOpen())}
      onContextMenu={(e) => {
        e.preventDefault();
        onOpenMenu(e);
      }}
      className={`group flex flex-col items-center cursor-pointer select-none p-2 rounded-2xl ink-transition ${
        isDragTarget
          ? 'bg-[var(--accent-soft)] ring-2 ring-[var(--accent)] scale-[1.04]'
          : isSelected
            ? 'bg-[var(--accent-soft)] ring-2 ring-[var(--accent)]'
            : 'hover:bg-[var(--bg-elevated)]/60'
      }`}
    >
      <div className="relative w-full aspect-[4/3] max-w-[168px] flex items-center justify-center">
        {/* Goodnotes/TouchNotes-inspired tactile folder silhouette */}
        <svg viewBox="0 0 160 124" className="w-full h-full drop-shadow-sm">
          {/* Folder back tab */}
          <path
            d="M 14 22 Q 14 14 22 14 L 58 14 Q 65 14 69 21 L 74 28 L 142 28 Q 148 28 148 36 L 148 104 Q 148 112 140 112 L 20 112 Q 12 112 12 104 Z"
            fill={baseColor}
            fillOpacity="0.82"
          />
          {/* Subtle inner sheet edge */}
          <rect x="22" y="32" width="116" height="12" rx="4" fill="#FFFFFF" fillOpacity="0.35" />
          {/* Folder front pocket */}
          <rect x="12" y="36" width="136" height="76" rx="14" fill={baseColor} />
        </svg>

        {/* Centered Initial Letter / Icon */}
        <span className="absolute inset-0 pt-5 flex items-center justify-center font-display font-bold text-2xl text-white/85 pointer-events-none">
          {initial}
        </span>

        {/* Top-right Star Badge */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onToggleStar(e);
          }}
          aria-label="Star folder"
          className={`absolute top-6 right-2.5 w-7 h-7 rounded-full flex items-center justify-center ink-transition ${
            folder.starred
              ? 'bg-white/95 text-amber-400 shadow-sm'
              : 'bg-black/15 text-white opacity-0 group-hover:opacity-100'
          }`}
        >
          <Star className={`w-3.5 h-3.5 ${folder.starred ? 'fill-amber-400 text-amber-400' : ''}`} />
        </button>

        {folder.pinned && (
          <span className="absolute top-6 left-2.5 px-1.5 py-0.5 rounded bg-black/35 text-white font-mono-tech text-[9px] font-bold">
            PIN
          </span>
        )}
        {folder.passwordHash && (
          <span
            title="Password Protected Folder"
            className="absolute bottom-2.5 right-3 w-6 h-6 rounded-full bg-black/40 text-white flex items-center justify-center"
          >
            <Lock className="w-3 h-3" />
          </span>
        )}
      </div>

      {/* Title + Chevron Menu Trigger */}
      <div className="mt-1.5 w-full flex items-center justify-center gap-1 px-1">
        <span className="text-xs font-semibold text-[var(--text-primary)] truncate text-center">
          {folder.name}
        </span>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onOpenMenu(e);
          }}
          className="px-1 py-0.5 rounded text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] shrink-0"
          aria-label={`Actions for folder ${folder.name}`}
        >
          ▾
        </button>
      </div>
      <div className="text-[11px] text-[var(--text-secondary)] font-mono-tech">
        {itemCount} {itemCount === 1 ? 'note' : 'notes'}
        {subfolderCount > 0 ? ` · ${subfolderCount} sub` : ''}
      </div>
    </div>
  );
};

export type ContextTarget =
  | { kind: 'doc'; doc: InkDocument; x: number; y: number }
  | { kind: 'folder'; folder: FolderItem; x: number; y: number };

interface ItemContextMenuProps {
  target: ContextTarget | null;
  onClose: () => void;
  onOpenDoc: (id: string) => void;
  onOpenSplitDoc: (id: string) => void;
  onOpenFolder: (id: string) => void;
  onCreateSubfolder: (parentId: string) => void;
  onRename: (target: ContextTarget) => void;
  onMove: (target: ContextTarget) => void;
  onCopyToClipboardItem: (doc: InkDocument) => void;
  onDuplicateDoc: (id: string) => void;
  onDuplicateFolder: (folder: FolderItem) => void;
  onTogglePinDoc: (id: string) => void;
  onTogglePinFolder: (id: string) => void;
  onToggleStarDoc: (id: string) => void;
  onToggleStarFolder: (id: string) => void;
  onEditAppearance: (target: ContextTarget) => void;
  onEditTags: (doc: InkDocument) => void;
  onShareDoc: (doc: InkDocument) => void;
  onExportDoc: (doc: InkDocument) => void;
  onPrintDoc: (doc: InkDocument) => void;
  onViewInfo: (target: ContextTarget) => void;
  onAddShortcut: (target: ContextTarget) => void;
  onSaveToGoogleDrive?: (doc: InkDocument) => void;
  onManagePassword?: (target: ContextTarget) => void;
  onTrashOrDelete: (target: ContextTarget) => void;
  onRestoreDoc?: (id: string) => void;
}

export const ItemContextMenu: React.FC<ItemContextMenuProps> = ({
  target,
  onClose,
  onOpenDoc,
  onOpenSplitDoc,
  onOpenFolder,
  onCreateSubfolder,
  onRename,
  onMove,
  onCopyToClipboardItem,
  onDuplicateDoc,
  onDuplicateFolder,
  onTogglePinDoc,
  onTogglePinFolder,
  onToggleStarDoc,
  onToggleStarFolder,
  onEditAppearance,
  onEditTags,
  onShareDoc,
  onExportDoc,
  onPrintDoc,
  onViewInfo,
  onAddShortcut,
  onSaveToGoogleDrive,
  onManagePassword,
  onTrashOrDelete,
  onRestoreDoc,
}) => {
  if (!target) return null;

  const left = Math.min(window.innerWidth - 235, Math.max(12, target.x));
  const top = Math.min(window.innerHeight - 420, Math.max(12, target.y));

  return (
    <div className="fixed inset-0 z-50" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ left, top }}
        className="fixed w-56 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] shadow-2xl py-1.5 text-xs max-h-[82vh] overflow-y-auto"
      >
        {target.kind === 'doc' ? (
          <>
            <MenuRow
              icon={BookOpen}
              label="Open"
              onClick={() => {
                onOpenDoc(target.doc.id);
                onClose();
              }}
            />
            <MenuRow
              icon={Columns2}
              label="Open in Split Screen"
              onClick={() => {
                onOpenSplitDoc(target.doc.id);
                onClose();
              }}
            />
            <MenuRow
              icon={Edit3}
              label="Rename"
              onClick={() => {
                onRename(target);
                onClose();
              }}
            />
            <MenuRow
              icon={FolderInput}
              label="Move"
              onClick={() => {
                onMove(target);
                onClose();
              }}
            />
            <MenuRow
              icon={Copy}
              label="Copy"
              onClick={() => {
                onCopyToClipboardItem(target.doc);
                onClose();
              }}
            />
            <MenuRow
              icon={Copy}
              label="Duplicate"
              onClick={() => {
                onDuplicateDoc(target.doc.id);
                onClose();
              }}
            />
            <div className="my-1 border-t border-[var(--border-subtle)]" />
            <MenuRow
              icon={Pin}
              label={target.doc.pinned ? 'Unpin' : 'Pin'}
              onClick={() => {
                onTogglePinDoc(target.doc.id);
                onClose();
              }}
            />
            <MenuRow
              icon={Star}
              label={target.doc.starred ? 'Remove from Favorites' : 'Add to Favorites'}
              onClick={() => {
                onToggleStarDoc(target.doc.id);
                onClose();
              }}
            />
            <MenuRow
              icon={Palette}
              label="Change Cover"
              onClick={() => {
                onEditAppearance(target);
                onClose();
              }}
            />
            <MenuRow
              icon={Palette}
              label="Change Colour"
              onClick={() => {
                onEditAppearance(target);
                onClose();
              }}
            />
            <MenuRow
              icon={Tag}
              label="Add Tags"
              onClick={() => {
                onEditTags(target.doc);
                onClose();
              }}
            />
            <div className="my-1 border-t border-[var(--border-subtle)]" />
            <MenuRow
              icon={Share2}
              label="Share"
              onClick={() => {
                onShareDoc(target.doc);
                onClose();
              }}
            />
            <MenuRow
              icon={Download}
              label="Export"
              onClick={() => {
                onExportDoc(target.doc);
                onClose();
              }}
            />
            {onSaveToGoogleDrive && (
              <MenuRow
                icon={CloudUpload}
                label="Save to Google Drive"
                onClick={() => {
                  onSaveToGoogleDrive(target.doc);
                  onClose();
                }}
              />
            )}
            {onManagePassword && (
              <MenuRow
                icon={Lock}
                label={target.doc.passwordHash ? 'Manage Password Lock' : 'Lock with Password'}
                onClick={() => {
                  onManagePassword(target);
                  onClose();
                }}
              />
            )}
            <MenuRow
              icon={Printer}
              label="Print"
              onClick={() => {
                onPrintDoc(target.doc);
                onClose();
              }}
            />
            <MenuRow
              icon={Info}
              label="View Information"
              onClick={() => {
                onViewInfo(target);
                onClose();
              }}
            />
            <MenuRow
              icon={Link2}
              label="Add Shortcut"
              onClick={() => {
                onAddShortcut(target);
                onClose();
              }}
            />
            <div className="my-1 border-t border-[var(--border-subtle)]" />
            {target.doc.trashed && onRestoreDoc ? (
              <MenuRow
                icon={RotateCcw}
                label="Restore Note"
                onClick={() => {
                  onRestoreDoc(target.doc.id);
                  onClose();
                }}
              />
            ) : null}
            <MenuRow
              icon={Trash2}
              label={target.doc.trashed ? 'Delete Permanently' : 'Delete'}
              danger
              onClick={() => {
                onTrashOrDelete(target);
                onClose();
              }}
            />
          </>
        ) : (
          <>
            <MenuRow
              icon={BookOpen}
              label="Open Folder"
              onClick={() => {
                onOpenFolder(target.folder.id);
                onClose();
              }}
            />
            <MenuRow
              icon={FolderPlus}
              label="New Subfolder"
              onClick={() => {
                onCreateSubfolder(target.folder.id);
                onClose();
              }}
            />
            <MenuRow
              icon={Edit3}
              label="Rename"
              onClick={() => {
                onRename(target);
                onClose();
              }}
            />
            <MenuRow
              icon={FolderInput}
              label="Move Folder"
              onClick={() => {
                onMove(target);
                onClose();
              }}
            />
            <MenuRow
              icon={Copy}
              label="Duplicate Folder"
              onClick={() => {
                onDuplicateFolder(target.folder);
                onClose();
              }}
            />
            <div className="my-1 border-t border-[var(--border-subtle)]" />
            <MenuRow
              icon={Pin}
              label={target.folder.pinned ? 'Unpin Folder' : 'Pin Folder'}
              onClick={() => {
                onTogglePinFolder(target.folder.id);
                onClose();
              }}
            />
            <MenuRow
              icon={Star}
              label={target.folder.starred ? 'Remove from Favorites' : 'Add to Favorites'}
              onClick={() => {
                onToggleStarFolder(target.folder.id);
                onClose();
              }}
            />
            <MenuRow
              icon={Palette}
              label="Change Colour & Icon"
              onClick={() => {
                onEditAppearance(target);
                onClose();
              }}
            />
            {onManagePassword && (
              <MenuRow
                icon={Lock}
                label={target.folder.passwordHash ? 'Manage Folder Password' : 'Lock Folder with Password'}
                onClick={() => {
                  onManagePassword(target);
                  onClose();
                }}
              />
            )}
            <MenuRow
              icon={Info}
              label="View Information"
              onClick={() => {
                onViewInfo(target);
                onClose();
              }}
            />
            <MenuRow
              icon={Link2}
              label="Add Shortcut"
              onClick={() => {
                onAddShortcut(target);
                onClose();
              }}
            />
            <div className="my-1 border-t border-[var(--border-subtle)]" />
            <MenuRow
              icon={Trash2}
              label="Delete Folder"
              danger
              onClick={() => {
                onTrashOrDelete(target);
                onClose();
              }}
            />
          </>
        )}
      </div>
    </div>
  );
};

const MenuRow: React.FC<{
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  danger?: boolean;
  onClick: () => void;
}> = ({ icon: Icon, label, danger, onClick }) => (
  <button
    onClick={onClick}
    className={`w-full px-3.5 py-2 text-left flex items-center gap-2.5 hover:bg-[var(--bg-elevated)] ${
      danger ? 'text-[var(--danger)]' : 'text-[var(--text-primary)]'
    }`}
  >
    <Icon className="w-3.5 h-3.5 shrink-0 opacity-85" />
    <span className="truncate">{label}</span>
  </button>
);

export const DocumentInfoModal: React.FC<{
  target: ContextTarget | null;
  folders: FolderItem[];
  documents: InkDocument[];
  onClose: () => void;
}> = ({ target, folders, documents, onClose }) => {
  if (!target) return null;

  const isDoc = target.kind === 'doc';
  const folderName = isDoc
    ? folders.find((f) => f.id === target.doc.folderId)?.name || 'Root Library'
    : folders.find((f) => f.id === target.folder.parentId)?.name || 'Root Library';

  const approxSizeKb = isDoc
    ? Math.max(4, Math.round(JSON.stringify(target.doc).length / 1024))
    : 2;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] shadow-2xl p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-display font-bold text-base">
            {isDoc ? 'Document Information' : 'Folder Information'}
          </h3>
          <button onClick={onClose} className="p-1.5 rounded-lg text-[var(--text-secondary)]">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2.5 text-xs">
          <InfoRow label="Name" value={isDoc ? target.doc.title : target.folder.name} />
          <InfoRow
            label="Type"
            value={isDoc ? target.doc.kind.toUpperCase() : 'Folder'}
          />
          <InfoRow label="Location" value={folderName} />
          {isDoc ? (
            <>
              <InfoRow label="Pages" value={String(target.doc.pages.length)} />
              <InfoRow label="Subject" value={target.doc.subject || 'General'} />
              <InfoRow label="Tags" value={target.doc.tags.join(', ') || 'None'} />
              <InfoRow label="Estimated Size" value={`${approxSizeKb} KB`} />
              <InfoRow label="Created" value={new Date(target.doc.createdAt).toLocaleString()} />
              <InfoRow label="Modified" value={new Date(target.doc.updatedAt).toLocaleString()} />
            </>
          ) : (
            <>
              <InfoRow
                label="Notes Inside"
                value={String(documents.filter((d) => !d.trashed && d.folderId === target.folder.id).length)}
              />
              <InfoRow
                label="Subfolders"
                value={String(folders.filter((f) => f.parentId === target.folder.id).length)}
              />
              <InfoRow label="Created" value={new Date(target.folder.createdAt).toLocaleString()} />
            </>
          )}
        </div>
      </div>
    </div>
  );
};

const InfoRow: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="flex items-center justify-between gap-4 py-1.5 border-b border-[var(--border-subtle)]">
    <span className="text-[var(--text-secondary)]">{label}</span>
    <span className="font-medium text-right truncate max-w-[240px]">{value}</span>
  </div>
);

export const AppearanceEditModal: React.FC<{
  target: ContextTarget | null;
  onClose: () => void;
  onSaveDocCover: (docId: string, primaryColor: string, accentColor: string, pattern: CoverPatternId) => void;
  onSaveFolderStyle: (folderId: string, color: string, icon: string) => void;
}> = ({ target, onClose, onSaveDocCover, onSaveFolderStyle }) => {
  const [color, setColor] = useState(
    target?.kind === 'doc' ? target.doc.cover.primaryColor : target?.folder.color || '#3B82F6'
  );
  const [accent, setAccent] = useState(
    target?.kind === 'doc' ? target.doc.cover.accentColor : '#FFFFFF'
  );
  const [pattern, setPattern] = useState<CoverPatternId>(
    target?.kind === 'doc' ? target.doc.cover.pattern : 'architectural'
  );
  const [icon, setIcon] = useState(target?.kind === 'folder' ? target.folder.icon || '' : '');

  if (!target) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] shadow-2xl p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-display font-bold text-base">
            {target.kind === 'doc' ? 'Customize Cover & Colour' : 'Folder Colour & Badge'}
          </h3>
          <button onClick={onClose} className="p-1 text-[var(--text-secondary)]">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2">
          <span className="text-xs text-[var(--text-secondary)]">Primary Colour</span>
          <div className="flex flex-wrap gap-2">
            {FOLDER_COLORS.concat(['#1E293B', '#0F172A']).map((c) => (
              <button
                key={c}
                onClick={() => setColor(c)}
                style={{ backgroundColor: c }}
                className={`w-8 h-8 rounded-full border-2 flex items-center justify-center ${
                  color === c ? 'border-[var(--text-primary)] scale-110' : 'border-transparent'
                }`}
              >
                {color === c && <Check className="w-3.5 h-3.5 text-white" />}
              </button>
            ))}
          </div>
        </div>

        {target.kind === 'doc' ? (
          <>
            <div className="space-y-2">
              <span className="text-xs text-[var(--text-secondary)]">Cover Pattern</span>
              <div className="grid grid-cols-3 gap-1.5 text-xs">
                {(['architectural', 'minimal', 'grid', 'spine', 'contour', 'monogram'] as CoverPatternId[]).map((p) => (
                  <button
                    key={p}
                    onClick={() => setPattern(p)}
                    className={`py-1.5 rounded-lg border capitalize ${
                      pattern === p ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-[var(--border-subtle)]'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <span className="text-xs text-[var(--text-secondary)]">Accent Trim</span>
              <div className="flex gap-2">
                {['#4F6EF7', '#38BDF8', '#10B981', '#F59E0B', '#B7A3FF'].map((ac) => (
                  <button
                    key={ac}
                    onClick={() => setAccent(ac)}
                    style={{ backgroundColor: ac }}
                    className={`w-6 h-6 rounded-full border-2 ${
                      accent === ac ? 'border-[var(--text-primary)] scale-110' : 'border-transparent'
                    }`}
                  />
                ))}
              </div>
            </div>
          </>
        ) : (
          <label className="block space-y-1">
            <span className="text-xs text-[var(--text-secondary)]">Badge Character / Emoji</span>
            <input
              type="text"
              maxLength={2}
              value={icon}
              onChange={(e) => setIcon(e.target.value)}
              placeholder={target.folder.name.slice(0, 1).toUpperCase()}
              className="w-full px-3 py-2 rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)] text-sm"
            />
          </label>
        )}

        <button
          onClick={() => {
            if (target.kind === 'doc') onSaveDocCover(target.doc.id, color, accent, pattern);
            else onSaveFolderStyle(target.folder.id, color, icon);
            onClose();
          }}
          className="w-full py-2.5 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold"
        >
          Apply Changes
        </button>
      </div>
    </div>
  );
};
