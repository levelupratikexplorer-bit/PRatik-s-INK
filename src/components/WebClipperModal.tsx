import React, { useState } from 'react';
import { Globe, Loader2, Plus, X } from 'lucide-react';
import { AppSettings, InkDocument } from '../types/ink';
import { createDocId, makeBlankPage } from '../lib/db';

interface WebClipperModalProps {
  open: boolean;
  workspaceId: string;
  settings: AppSettings;
  onClose: () => void;
  onCreateDoc: (doc: InkDocument) => void;
  onNotify: (msg: string) => void;
}

export const WebClipperModal: React.FC<WebClipperModalProps> = ({
  open,
  workspaceId,
  settings,
  onClose,
  onCreateDoc,
  onNotify,
}) => {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<{
    title: string;
    sourceUrl: string;
    paragraphs: string[];
  } | null>(null);

  if (!open) return null;

  const handleFetch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;
    setLoading(true);
    setError(null);
    setPreview(null);
    try {
      const res = await fetch('/api/clip-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: url.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not clip this webpage.');
        return;
      }
      setPreview(data);
    } catch {
      setError('Network error while clipping article.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveAsNotebook = () => {
    if (!preview) return;
    const now = Date.now();
    const paper = {
      template: 'ruled' as const,
      backgroundColor: '#FFFFFF',
      lineColor: '#CBD5E1',
      lineSpacing: 30,
      lineOpacity: 0.65,
      size: 'A4' as const,
      orientation: 'portrait' as const,
    };
    const page = makeBlankPage(paper, 0);
    const bodyText = preview.paragraphs.slice(0, 8).join('\n\n');
    page.textBoxes = [
      {
        id: `tb-${now}-hdr`,
        x: 92,
        y: 52,
        width: 640,
        height: 54,
        text: `${preview.title}\nSource: ${preview.sourceUrl}`,
        fontSize: 16,
        color: '#4F6EF7',
        fontFamily: 'display',
        bold: true,
        rotation: 0,
      },
      {
        id: `tb-${now}-body`,
        x: 92,
        y: 124,
        width: 640,
        height: 920,
        text: bodyText || 'Clipped webpage reference.',
        fontSize: 14,
        color: '#0F172A',
        fontFamily: 'sans',
        rotation: 0,
      },
    ];
    page.recognizedText = `${preview.title} ${bodyText}`;

    const newDoc: InkDocument = {
      id: createDocId('clip'),
      kind: 'notebook',
      title: preview.title || 'Clipped Article',
      subject: 'Web Clip',
      tags: ['web-clip', 'reference'],
      folderId: null,
      workspaceId,
      starred: false,
      trashed: false,
      createdAt: now,
      updatedAt: now,
      lastOpenedAt: now,
      cover: {
        pattern: 'minimal',
        primaryColor: '#0F172A',
        accentColor: settings.accentColor,
        badgeText: 'WEB CLIP',
      },
      paperDefaults: paper,
      pages: [page],
    };
    onCreateDoc(newDoc);
    setUrl('');
    setPreview(null);
    onClose();
    onNotify(`Clipped "${preview.title}" into an editable notebook.`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-xl rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-[var(--accent)]" />
            <h3 className="font-display font-semibold text-base">Web & Article Clipper</h3>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-[var(--bg-elevated)]">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <form onSubmit={handleFetch} className="flex gap-2">
            <input
              type="text"
              autoFocus
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="Paste article URL (e.g. https://en.wikipedia.org/wiki/Fourier_transform)"
              className="flex-1 px-3 py-2 rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)] text-xs focus:outline-none focus:border-[var(--accent)]"
            />
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
            >
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {loading ? 'Clipping...' : 'Fetch Article'}
            </button>
          </form>

          {error && (
            <div className="p-3 rounded-lg bg-[var(--danger)]/10 border border-[var(--danger)]/30 text-xs text-[var(--danger)]">
              {error}
            </div>
          )}

          {preview && (
            <div className="rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] p-4 space-y-2 max-h-64 overflow-y-auto">
              <div className="text-sm font-semibold">{preview.title}</div>
              <div className="text-[11px] font-mono-tech text-[var(--accent)] truncate">
                {preview.sourceUrl}
              </div>
              <div className="text-xs text-[var(--text-secondary)] space-y-2 pt-2">
                {preview.paragraphs.slice(0, 5).map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-main)]">
          <button onClick={onClose} className="px-4 py-2 rounded-lg text-xs text-[var(--text-secondary)]">
            Cancel
          </button>
          <button
            disabled={!preview}
            onClick={handleSaveAsNotebook}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-fg)] disabled:opacity-40 flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            Save to Notebook
          </button>
        </div>
      </div>
    </div>
  );
};
