import React from 'react';
import { DocumentKind, NotebookCover } from '../types/ink';

interface CoverArtworkProps {
  title: string;
  subject?: string;
  cover: NotebookCover;
  kind?: DocumentKind;
  className?: string;
  compact?: boolean;
}

export const CoverArtwork: React.FC<CoverArtworkProps> = ({
  title,
  subject,
  cover,
  kind = 'notebook',
  className = '',
  compact = false,
}) => {
  const primary = cover.primaryColor || '#20232D';
  const accent = cover.accentColor || '#B7A3FF';

  return (
    <div
      className={`relative overflow-hidden select-none border border-[var(--border-subtle)] ${className}`}
      style={{ backgroundColor: primary }}
    >
      {/* Subtle realistic notebook spine */}
      <div
        className="absolute inset-y-0 left-0 w-3 opacity-35"
        style={{
          background: 'linear-gradient(90deg, rgba(0,0,0,0.55) 0%, rgba(255,255,255,0.08) 70%, transparent 100%)',
        }}
      />

      {/* Pattern geometry */}
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none"
        viewBox="0 0 200 260"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {cover.pattern === 'architectural' && (
          <g stroke={accent} strokeOpacity="0.24" fill="none" strokeWidth="1">
            <rect x="26" y="24" width="148" height="212" rx="4" />
            <line x1="26" y1="84" x2="174" y2="84" />
            <circle cx="148" cy="54" r="14" strokeOpacity="0.4" />
          </g>
        )}
        {cover.pattern === 'grid' && (
          <g stroke={accent} strokeOpacity="0.18" strokeWidth="0.75">
            {[40, 70, 100, 130, 160].map((x) => (
              <line key={`x-${x}`} x1={x} y1="20" x2={x} y2="240" />
            ))}
            {[50, 85, 120, 155, 190, 225].map((y) => (
              <line key={`y-${y}`} x1="20" y1={y} x2="180" y2={y} />
            ))}
          </g>
        )}
        {cover.pattern === 'spine' && (
          <g>
            <rect x="0" y="0" width="24" height="260" fill={accent} fillOpacity="0.22" />
            <line x1="24" y1="0" x2="24" y2="260" stroke={accent} strokeOpacity="0.45" strokeWidth="1" />
            <rect x="44" y="180" width="128" height="44" rx="4" fill="rgba(255,255,255,0.04)" stroke={accent} strokeOpacity="0.25" />
          </g>
        )}
        {cover.pattern === 'contour' && (
          <g stroke={accent} strokeOpacity="0.26" fill="none" strokeWidth="1">
            <path d="M 15 190 Q 80 140 185 180" />
            <path d="M 15 210 Q 95 160 185 205" />
            <path d="M 15 230 Q 110 185 185 228" />
          </g>
        )}
        {cover.pattern === 'monogram' && (
          <g stroke={accent} strokeOpacity="0.2" fill="none">
            <circle cx="100" cy="145" r="46" strokeWidth="1.2" />
            <circle cx="100" cy="145" r="34" strokeWidth="0.75" strokeDasharray="3 3" />
          </g>
        )}
        {cover.pattern === 'minimal' && (
          <g>
            <line x1="28" y1="210" x2="88" y2="210" stroke={accent} strokeWidth="2.5" strokeOpacity="0.7" />
          </g>
        )}
      </svg>

      {/* Cover typography */}
      <div className={`relative z-10 h-full flex flex-col justify-between ${compact ? 'p-3 pl-4' : 'p-4 pl-5'}`}>
        <div className="flex items-center justify-between gap-2">
          <span
            className="font-mono-tech text-[10px] tracking-wider uppercase truncate"
            style={{ color: accent }}
          >
            {cover.badgeText || (kind === 'pdf' ? 'PDF' : kind === 'drawing' ? 'CANVAS' : subject || 'NOTEBOOK')}
          </span>
        </div>

        <div className="space-y-1">
          <div
            className={`font-display font-semibold leading-snug text-[#F0F0F3] line-clamp-3 ${
              compact ? 'text-xs' : 'text-sm'
            }`}
          >
            {title || 'Untitled Notebook'}
          </div>
          {subject && !compact && (
            <div className="text-[11px] text-[#9297A1] truncate">{subject}</div>
          )}
        </div>
      </div>
    </div>
  );
};
