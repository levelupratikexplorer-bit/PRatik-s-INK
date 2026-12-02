import React, { useState } from 'react';
import { Check, CloudUpload, Download, FileText, Image as ImageIcon, Printer, Share2, X } from 'lucide-react';
import { InkDocument } from '../types/ink';
import { exportDocumentPages } from '../lib/pdfUtils';

interface ExportModalProps {
  open: boolean;
  doc: InkDocument | null;
  currentPageIndex: number;
  pdfBytes?: ArrayBuffer | null;
  onSaveToGoogleDrive?: (doc: InkDocument) => void;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  doc,
  currentPageIndex,
  pdfBytes,
  onSaveToGoogleDrive,
  onClose,
  onNotify,
}) => {
  const [format, setFormat] = useState<'pdf' | 'png' | 'jpeg' | 'json'>('pdf');
  const [rangeMode, setRangeMode] = useState<'current' | 'all' | 'custom'>('all');
  const [customRange, setCustomRange] = useState('1-2');
  const [quality, setQuality] = useState<1 | 2 | 3>(2);
  const [includeBg, setIncludeBg] = useState(true);
  const [exporting, setExporting] = useState(false);

  if (!open || !doc) return null;

  const parseIndices = (): number[] => {
    const total = doc.pages.length;
    if (rangeMode === 'current') return [Math.min(currentPageIndex, total - 1)];
    if (rangeMode === 'all') return Array.from({ length: total }, (_, i) => i);
    const indices = new Set<number>();
    customRange.split(',').forEach((part) => {
      const trimmed = part.trim();
      if (trimmed.includes('-')) {
        const [a, b] = trimmed.split('-').map((n) => parseInt(n.trim(), 10));
        if (!isNaN(a) && !isNaN(b)) {
          for (let i = Math.max(1, a); i <= Math.min(total, b); i++) indices.add(i - 1);
        }
      } else {
        const n = parseInt(trimmed, 10);
        if (!isNaN(n) && n >= 1 && n <= total) indices.add(n - 1);
      }
    });
    return indices.size > 0 ? Array.from(indices).sort((a, b) => a - b) : [0];
  };

  const handleExport = async () => {
    try {
      setExporting(true);
      const pageIndices = parseIndices();
      await exportDocumentPages({
        doc,
        format,
        pageIndices,
        scaleFactor: quality,
        includeBackground: includeBg,
        pdfBytes,
      });
      onNotify(`Exported "${doc.title}" as ${format.toUpperCase()}`);
      onClose();
    } catch {
      onNotify('Export failed. Please try again.');
    } finally {
      setExporting(false);
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: doc.title,
          text: `${doc.title} — ${doc.pages.length} page(s) in PRATIK'S INK`,
        });
        return;
      } catch {
        // User cancelled or unsupported
      }
    }
    await navigator.clipboard?.writeText(`${doc.title} (${doc.pages.length} pages) — PRATIK'S INK`);
    onNotify('Document summary copied to clipboard for sharing.');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-lg rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
          <div>
            <h3 className="font-display font-semibold text-base">Export & Share</h3>
            <p className="text-xs text-[var(--text-secondary)] truncate max-w-[320px]">{doc.title}</p>
          </div>
          <button
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Format selector */}
          <div className="space-y-2">
            <span className="text-xs font-medium text-[var(--text-secondary)]">Export Format</span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  { id: 'pdf', label: 'PDF', sub: 'Vector / Pages', icon: FileText },
                  { id: 'png', label: 'PNG', sub: 'Lossless', icon: ImageIcon },
                  { id: 'jpeg', label: 'JPEG', sub: 'Compact', icon: ImageIcon },
                  { id: 'json', label: 'Editable', sub: '.pratikink', icon: Download },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = format === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setFormat(item.id)}
                    className={`p-3 rounded-lg border text-left ink-transition ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-main)] hover:bg-[var(--bg-elevated)]'
                    }`}
                  >
                    <Icon className={`w-4 h-4 mb-1.5 ${active ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)]'}`} />
                    <div className="text-xs font-semibold">{item.label}</div>
                    <div className="text-[11px] text-[var(--text-secondary)]">{item.sub}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Page range */}
          {format !== 'json' && (
            <div className="space-y-2">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                Page Range ({doc.pages.length} total)
              </span>
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'current', label: `Current (Page ${currentPageIndex + 1})` },
                  { id: 'all', label: 'Entire Document' },
                  { id: 'custom', label: 'Selected Pages' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => setRangeMode(opt.id as 'current' | 'all' | 'custom')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border ink-transition whitespace-nowrap ${
                      rangeMode === opt.id
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                        : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {rangeMode === 'custom' && (
                <input
                  type="text"
                  value={customRange}
                  onChange={(e) => setCustomRange(e.target.value)}
                  placeholder="e.g. 1-3, 5"
                  className="mt-2 w-full px-3 py-2 rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)] text-xs font-mono-tech focus:outline-none focus:border-[var(--accent)]"
                />
              )}
            </div>
          )}

          {/* Quality & background */}
          {format !== 'json' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <span className="text-xs font-medium text-[var(--text-secondary)]">Render Resolution</span>
                <div className="flex gap-1.5 bg-[var(--bg-main)] p-1 rounded-lg border border-[var(--border-subtle)]">
                  {[
                    { val: 1 as const, label: 'Standard' },
                    { val: 2 as const, label: 'High' },
                    { val: 3 as const, label: 'Print' },
                  ].map((q) => (
                    <button
                      key={q.val}
                      onClick={() => setQuality(q.val)}
                      className={`flex-1 py-1.5 text-xs font-medium rounded-md ink-transition ${
                        quality === q.val
                          ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {q.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-medium text-[var(--text-secondary)]">Paper Template</span>
                <button
                  onClick={() => setIncludeBg((v) => !v)}
                  className="w-full px-3 py-2 rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)] flex items-center justify-between text-xs"
                >
                  <span>Include paper background</span>
                  <span
                    className={`w-4 h-4 rounded flex items-center justify-center ${
                      includeBg ? 'bg-[var(--accent)] text-[var(--accent-fg)]' : 'border border-[var(--border-subtle)]'
                    }`}
                  >
                    {includeBg && <Check className="w-3 h-3" />}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Quick Share / Print / Google Drive row */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              onClick={handleShare}
              className="flex-1 py-2.5 px-3 rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] text-xs font-medium flex items-center justify-center gap-2"
            >
              <Share2 className="w-3.5 h-3.5 text-[var(--accent)]" />
              Share Summary
            </button>
            <button
              onClick={() => window.print()}
              className="flex-1 py-2.5 px-3 rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] text-xs font-medium flex items-center justify-center gap-2"
            >
              <Printer className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
              Print Page
            </button>
            {onSaveToGoogleDrive && (
              <button
                onClick={() => {
                  onClose();
                  onSaveToGoogleDrive(doc);
                }}
                className="w-full sm:w-auto flex-1 py-2.5 px-3 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent)]/30 hover:bg-[var(--accent)]/15 text-xs font-semibold text-[var(--accent)] flex items-center justify-center gap-2"
              >
                <CloudUpload className="w-3.5 h-3.5" />
                Save to Google Drive
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 px-5 py-4 border-t border-[var(--border-subtle)] bg-[var(--bg-main)]">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
          >
            Cancel
          </button>
          <button
            disabled={exporting}
            onClick={handleExport}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-50 flex items-center gap-2"
          >
            <Download className="w-3.5 h-3.5" />
            {exporting ? 'Rendering...' : `Export ${format.toUpperCase()}`}
          </button>
        </div>
      </div>
    </div>
  );
};
