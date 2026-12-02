import React, { useEffect, useRef } from 'react';
import { Star } from 'lucide-react';
import { InkDocument } from '../types/ink';
import { renderFullPageToCanvas } from '../lib/inkRenderer';
import { getPaperDimensions } from '../lib/paperTemplates';
import { CoverArtwork } from './CoverArtwork';

interface DocumentCardThumbnailProps {
  doc: InkDocument;
  onToggleStar?: (e: React.MouseEvent) => void;
  showCoverOnly?: boolean;
  className?: string;
}

export const DocumentCardThumbnail: React.FC<DocumentCardThumbnailProps> = ({
  doc,
  onToggleStar,
  showCoverOnly = false,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const firstPage = doc.pages[0];

  useEffect(() => {
    if (showCoverOnly || doc.kind === 'mindmap' || !firstPage) return;
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;

    const dims = getPaperDimensions(firstPage.paper.size, firstPage.paper.orientation);
    const w = 220;
    const h = Math.round((dims.height / dims.width) * w);
    c.width = w;
    c.height = h;

    ctx.save();
    ctx.scale(w / dims.width, h / dims.height);
    renderFullPageToCanvas(ctx, firstPage);

    // Subtle PDF badge overlay when rendering PDF page 1 preview
    if (doc.kind === 'pdf') {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.06)';
      ctx.fillRect(0, 0, dims.width, 120);
      ctx.fillStyle = '#334155';
      ctx.font = '700 28px Manrope, sans-serif';
      ctx.fillText(doc.title.replace(/\.pdf$/i, ''), 46, 56, dims.width - 92);
      ctx.fillStyle = '#4F6EF7';
      ctx.font = '600 18px "JetBrains Mono", monospace';
      ctx.fillText(`PDF · ${doc.pdfPageCount || doc.pages.length} PAGES`, 46, 90);
    }

    ctx.restore();
  }, [doc, firstPage, showCoverOnly]);

  const cornerStar = onToggleStar && (
    <button
      onClick={(e) => {
        e.stopPropagation();
        onToggleStar(e);
      }}
      aria-label={doc.starred ? 'Remove from favorites' : 'Add to favorites'}
      className={`absolute top-2 right-2 z-10 w-7 h-7 rounded-full flex items-center justify-center ink-transition ${
        doc.starred
          ? 'bg-white/95 dark:bg-slate-900/90 text-amber-400 shadow-sm'
          : 'bg-black/20 text-white/85 opacity-0 group-hover:opacity-100 hover:bg-black/40'
      }`}
    >
      <Star className={`w-3.5 h-3.5 ${doc.starred ? 'fill-amber-400 text-amber-400' : ''}`} />
    </button>
  );

  if (showCoverOnly) {
    return (
      <div className={`relative ${className}`}>
        <CoverArtwork
          title={doc.title}
          subject={doc.subject}
          cover={doc.cover}
          kind={doc.kind}
          className="w-full h-full rounded-xl shadow-sm"
        />
        {cornerStar}
      </div>
    );
  }

  if (doc.kind === 'mindmap' && doc.mindMapData) {
    const nodes = doc.mindMapData.nodes.slice(0, 12);
    const edges = doc.mindMapData.edges;
    const minX = Math.min(...nodes.map((n) => n.x)) - 60;
    const minY = Math.min(...nodes.map((n) => n.y)) - 60;
    const maxX = Math.max(...nodes.map((n) => n.x)) + 160;
    const maxY = Math.max(...nodes.map((n) => n.y)) + 80;
    const vw = Math.max(320, maxX - minX);
    const vh = Math.max(240, maxY - minY);

    return (
      <div
        className={`relative overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-white dark:bg-slate-900 shadow-sm ${className}`}
      >
        <svg viewBox={`${minX} ${minY} ${vw} ${vh}`} className="w-full h-full">
          {edges.map((ed) => {
            const from = nodes.find((n) => n.id === ed.fromId);
            const to = nodes.find((n) => n.id === ed.toId);
            if (!from || !to) return null;
            return (
              <line
                key={ed.id}
                x1={from.x + 55}
                y1={from.y + 18}
                x2={to.x + 55}
                y2={to.y + 18}
                stroke="#94A3B8"
                strokeWidth={3}
              />
            );
          })}
          {nodes.map((n) => (
            <g key={n.id}>
              <rect
                x={n.x}
                y={n.y}
                width={116}
                height={36}
                rx={12}
                fill={n.color}
                stroke="rgba(15,23,42,0.12)"
                strokeWidth={2}
              />
              <text
                x={n.x + 58}
                y={n.y + 22}
                textAnchor="middle"
                fill={n.textColor}
                fontSize={12}
                fontWeight={600}
              >
                {n.text.slice(0, 13)}
              </text>
            </g>
          ))}
        </svg>
        {cornerStar}
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-white shadow-sm ${className}`}
    >
      <canvas ref={canvasRef} className="w-full h-full object-cover block" />
      {doc.pinned && (
        <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-[var(--accent)] text-[var(--accent-fg)] font-mono-tech text-[9px] font-bold">
          PINNED
        </span>
      )}
      {cornerStar}
    </div>
  );
};
