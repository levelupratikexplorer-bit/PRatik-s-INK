import React, { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import {
  AppSettings,
  CoverPatternId,
  DocumentKind,
  FolderItem,
  InkDocument,
  PageOrientation,
  PageTemplateId,
  PaperSizeId,
} from '../types/ink';
import { PAPER_BACKGROUNDS, TEMPLATE_CATALOG } from '../lib/paperTemplates';
import { createDocId, makeBlankPage } from '../lib/db';
import { CoverArtwork } from './CoverArtwork';

interface NotebookCreateModalProps {
  open: boolean;
  initialKind?: DocumentKind;
  initialTemplate?: PageTemplateId;
  initialFolderId?: string | null;
  folders: FolderItem[];
  workspaceId: string;
  settings: AppSettings;
  onClose: () => void;
  onCreate: (doc: InkDocument) => void;
}

const COVER_COLORS = [
  { label: 'Sky Blue', color: '#38BDF8' },
  { label: 'Indigo', color: '#4F6EF7' },
  { label: 'Slate', color: '#1E293B' },
  { label: 'Obsidian', color: '#16181E' },
  { label: 'Forest Ink', color: '#1B2723' },
  { label: 'Plum Charcoal', color: '#25212E' },
];

const PATTERNS: { id: CoverPatternId; label: string }[] = [
  { id: 'architectural', label: 'Architectural' },
  { id: 'minimal', label: 'Minimal' },
  { id: 'grid', label: 'Grid' },
  { id: 'spine', label: 'Bound Spine' },
  { id: 'contour', label: 'Contour' },
  { id: 'monogram', label: 'Monogram' },
];

export const NotebookCreateModal: React.FC<NotebookCreateModalProps> = ({
  open,
  initialKind = 'notebook',
  initialTemplate,
  initialFolderId = null,
  folders,
  workspaceId,
  settings,
  onClose,
  onCreate,
}) => {
  const [kind, setKind] = useState<DocumentKind>(initialKind);
  const [title, setTitle] = useState('Untitled Notebook');
  const [subject, setSubject] = useState('General');
  const [tagsInput, setTagsInput] = useState('');
  const [folderId, setFolderId] = useState<string>(initialFolderId || '');
  const [pattern, setPattern] = useState<CoverPatternId>('architectural');
  const [coverColor, setCoverColor] = useState(settings.defaultCoverColor || '#38BDF8');
  const [accentColor, setAccentColor] = useState(settings.accentColor || '#4F6EF7');
  const [template, setTemplate] = useState<PageTemplateId>(
    initialTemplate || settings.defaultPaper
  );
  const [paperSize, setPaperSize] = useState<PaperSizeId>(settings.defaultSize);
  const [orientation, setOrientation] = useState<PageOrientation>(settings.defaultOrientation);
  const [paperBgIdx, setPaperBgIdx] = useState(0);

  useEffect(() => {
    if (!open) return;
    setKind(initialKind);
    setFolderId(initialFolderId || '');
    if (initialKind === 'drawing') {
      setTitle('Untitled Canvas');
      setTemplate(initialTemplate || 'dotted');
      setPaperSize('Infinite');
      setOrientation('landscape');
    } else if (initialKind === 'mindmap') {
      setTitle('Untitled Mind Map');
      setTemplate('blank');
    } else if (initialKind === 'textnote') {
      setTitle('Untitled Text Note');
      setTemplate('ruled');
    } else {
      setTitle('Untitled Notebook');
      setTemplate(initialTemplate || settings.defaultPaper);
      setPaperSize(settings.defaultSize);
      setOrientation(settings.defaultOrientation);
    }
  }, [open, initialKind, initialTemplate, initialFolderId, settings.defaultPaper, settings.defaultSize, settings.defaultOrientation]);

  if (!open) return null;

  const selectedBg = PAPER_BACKGROUNDS[paperBgIdx] || PAPER_BACKGROUNDS[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const now = Date.now();
    const paperDefaults = {
      template,
      backgroundColor: selectedBg.bg,
      lineColor: selectedBg.line,
      lineSpacing: template === 'college-ruled' || template === 'narrow-ruled' ? 24 : 30,
      lineOpacity: 0.68,
      size: paperSize,
      orientation,
    };

    const firstPage = makeBlankPage(paperDefaults, 0);
    if (kind === 'textnote') {
      firstPage.textBoxes.push({
        id: `tb-${now}`,
        x: 56,
        y: 64,
        width: 660,
        height: 420,
        text: `${title.trim() || 'Text Note'}\n\nStart writing structured notes, headings, and lists here...`,
        fontSize: 16,
        color: selectedBg.bg === '#FFFFFF' || selectedBg.bg === '#F7F5EF' ? '#0F172A' : '#F0F0F3',
        fontFamily: 'sans',
        rotation: 0,
      });
    }

    const newDoc: InkDocument = {
      id: createDocId(
        kind === 'drawing'
          ? 'drw'
          : kind === 'mindmap'
            ? 'mm'
            : kind === 'textnote'
              ? 'txt'
              : 'nb'
      ),
      kind,
      title: title.trim() || 'Untitled Notebook',
      subject: subject.trim() || 'General',
      tags: tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      folderId: folderId || null,
      workspaceId,
      starred: false,
      trashed: false,
      createdAt: now,
      updatedAt: now,
      lastOpenedAt: now,
      cover: {
        pattern,
        primaryColor: coverColor,
        accentColor,
        badgeText: subject.trim().slice(0, 12).toUpperCase() || kind.toUpperCase(),
      },
      paperDefaults,
      pages: [firstPage],
      ...(kind === 'mindmap'
        ? {
            mindMapData: {
              nodes: [
                {
                  id: 'n-root',
                  x: 420,
                  y: 250,
                  text: title.trim() || 'Central Topic',
                  parentId: null,
                  color: '#4F6EF7',
                  textColor: '#FFFFFF',
                  shape: 'pill',
                },
              ],
              edges: [],
            },
          }
        : {}),
    };
    onCreate(newDoc);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-3xl rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] overflow-hidden flex flex-col max-h-[92vh]"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)] shrink-0">
          <h2 className="font-display font-semibold text-base">Create New Document</h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto grid grid-cols-1 md:grid-cols-12 gap-6">
          <div className="md:col-span-4 flex flex-col items-center gap-3">
            <span className="text-xs font-medium text-[var(--text-secondary)] self-start">
              Live Cover Preview
            </span>
            <CoverArtwork
              title={title || 'Untitled Notebook'}
              subject={subject}
              kind={kind}
              cover={{
                pattern,
                primaryColor: coverColor,
                accentColor,
                badgeText: subject ? subject.slice(0, 12).toUpperCase() : kind.toUpperCase(),
              }}
              className="w-44 h-60 rounded-xl shadow-xl"
            />
            <span className="font-mono-tech text-[11px] text-[var(--text-secondary)]">
              {kind.toUpperCase()} · {paperSize} · {template}
            </span>
          </div>

          <div className="md:col-span-8 space-y-4">
            {/* Kind selector */}
            <div className="grid grid-cols-4 gap-1.5 text-xs">
              {(
                [
                  { id: 'notebook', label: 'Notebook' },
                  { id: 'drawing', label: 'Canvas' },
                  { id: 'textnote', label: 'Text Note' },
                  { id: 'mindmap', label: 'Mind Map' },
                ] as const
              ).map((k) => (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => setKind(k.id)}
                  className={`py-2 rounded-xl border font-medium ${
                    kind === k.id
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-main)]'
                  }`}
                >
                  {k.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs text-[var(--text-secondary)]">Title</span>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)] text-sm focus:outline-none focus:border-[var(--accent)]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-[var(--text-secondary)]">Subject / Category</span>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)] text-sm focus:outline-none focus:border-[var(--accent)]"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs text-[var(--text-secondary)]">Folder</span>
                <select
                  value={folderId}
                  onChange={(e) => setFolderId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)] text-sm"
                >
                  <option value="">No Folder (Root Library)</option>
                  {folders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-[var(--text-secondary)]">Tags (comma separated)</span>
                <input
                  type="text"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="lecture, semester-2"
                  className="w-full px-3 py-2 rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)] text-sm"
                />
              </label>
            </div>

            <div className="space-y-2">
              <span className="text-xs text-[var(--text-secondary)]">Cover Design &amp; Colour</span>
              <div className="flex flex-wrap gap-1.5">
                {PATTERNS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPattern(p.id)}
                    className={`px-2.5 py-1.5 rounded-md text-xs border ${
                      pattern === p.id
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-main)]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 pt-1">
                {COVER_COLORS.map((c) => (
                  <button
                    key={c.color}
                    type="button"
                    onClick={() => setCoverColor(c.color)}
                    title={c.label}
                    style={{ backgroundColor: c.color }}
                    className={`w-7 h-7 rounded-full border-2 flex items-center justify-center ${
                      coverColor === c.color ? 'border-[var(--accent)]' : 'border-black/15'
                    }`}
                  >
                    {coverColor === c.color && <Check className="w-3.5 h-3.5 text-white" />}
                  </button>
                ))}
              </div>
            </div>

            {kind !== 'mindmap' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs text-[var(--text-secondary)]">Paper Size</span>
                    <select
                      value={paperSize}
                      onChange={(e) => setPaperSize(e.target.value as PaperSizeId)}
                      className="w-full px-3 py-2 rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)] text-xs"
                    >
                      <option value="A4">A4 Standard</option>
                      <option value="Letter">US Letter</option>
                      <option value="Legal">Legal</option>
                      <option value="A5">A5 Compact</option>
                      <option value="Tablet">Tablet 16:10</option>
                      <option value="Infinite">Infinite Canvas</option>
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs text-[var(--text-secondary)]">Orientation</span>
                    <select
                      value={orientation}
                      onChange={(e) => setOrientation(e.target.value as PageOrientation)}
                      className="w-full px-3 py-2 rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)] text-xs"
                    >
                      <option value="portrait">Portrait</option>
                      <option value="landscape">Landscape</option>
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs text-[var(--text-secondary)]">Template</span>
                    <select
                      value={template}
                      onChange={(e) => setTemplate(e.target.value as PageTemplateId)}
                      className="w-full px-3 py-2 rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)] text-xs"
                    >
                      {TEMPLATE_CATALOG.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.title}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="flex flex-wrap gap-2">
                  {PAPER_BACKGROUNDS.map((bg, idx) => (
                    <button
                      key={bg.id}
                      type="button"
                      onClick={() => setPaperBgIdx(idx)}
                      className={`px-2.5 py-1.5 rounded-md border text-xs flex items-center gap-1.5 ${
                        paperBgIdx === idx
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-main)]'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/20"
                        style={{ backgroundColor: bg.bg }}
                      />
                      {bg.label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 px-5 py-4 border-t border-[var(--border-subtle)] bg-[var(--bg-main)] shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-5 py-2 rounded-xl text-xs font-semibold bg-[var(--accent)] text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
          >
            Create &amp; Open
          </button>
        </div>
      </form>
    </div>
  );
};
