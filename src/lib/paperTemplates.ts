import { PageOrientation, PageTemplateId, PaperConfig, PaperSizeId } from '../types/ink';

export interface TemplateCatalogItem {
  id: PageTemplateId;
  title: string;
  category:
    | 'Study notes'
    | 'Planners'
    | 'Work & Meetings'
    | 'STEM & Engineering'
    | 'Paper Basics';
  description: string;
  formatLabel: string;
  defaultSize: PaperSizeId;
  defaultOrientation: PageOrientation;
  defaultBg: string;
  defaultLineColor: string;
  defaultSpacing: number;
}

export const PAPER_BACKGROUNDS = [
  { id: 'paper-white', label: 'Crisp White', bg: '#FFFFFF', line: '#CBD5E1' },
  { id: 'ivory', label: 'Warm Ivory', bg: '#F7F5EF', line: '#D5CFC2' },
  { id: 'graphite', label: 'Graphite Dark', bg: '#181A20', line: '#3A3F4B' },
  { id: 'midnight', label: 'Midnight Slate', bg: '#121418', line: '#2E333E' },
  { id: 'blueprint', label: 'Blueprint Slate', bg: '#152232', line: '#2E4A6B' },
];

export const TEMPLATE_CATALOG: TemplateCatalogItem[] = [
  {
    id: 'blank',
    title: 'Blank Paper',
    category: 'Paper Basics',
    description: 'Clean uninterrupted surface for sketching, mind-mapping, and freehand composition.',
    formatLabel: 'A4 / Infinite',
    defaultSize: 'A4',
    defaultOrientation: 'portrait',
    defaultBg: '#FFFFFF',
    defaultLineColor: '#CBD5E1',
    defaultSpacing: 32,
  },
  {
    id: 'ruled',
    title: 'Ruled Paper',
    category: 'Paper Basics',
    description: 'Balanced horizontal rules with a classic vertical margin for structured daily notes.',
    formatLabel: 'A4 · 8mm Rule',
    defaultSize: 'A4',
    defaultOrientation: 'portrait',
    defaultBg: '#FFFFFF',
    defaultLineColor: '#CBD5E1',
    defaultSpacing: 32,
  },
  {
    id: 'narrow-ruled',
    title: 'Narrow Ruled',
    category: 'Paper Basics',
    description: 'Compact 6mm horizontal ruling for dense outlines and rapid lecture capture.',
    formatLabel: 'A4 · 6mm',
    defaultSize: 'A4',
    defaultOrientation: 'portrait',
    defaultBg: '#FFFFFF',
    defaultLineColor: '#CBD5E1',
    defaultSpacing: 22,
  },
  {
    id: 'wide-ruled',
    title: 'Wide Ruled',
    category: 'Paper Basics',
    description: 'Generous 10mm spacing ideal for large expressive handwriting and quick drafts.',
    formatLabel: 'Letter · 10mm',
    defaultSize: 'Letter',
    defaultOrientation: 'portrait',
    defaultBg: '#FFFFFF',
    defaultLineColor: '#CBD5E1',
    defaultSpacing: 40,
  },
  {
    id: 'college-ruled',
    title: 'College-Ruled',
    category: 'Study notes',
    description: 'Tighter horizontal line spacing tailored for dense lecture capture and annotations.',
    formatLabel: 'Letter · 7mm',
    defaultSize: 'Letter',
    defaultOrientation: 'portrait',
    defaultBg: '#FFFFFF',
    defaultLineColor: '#CBD5E1',
    defaultSpacing: 26,
  },
  {
    id: 'grid',
    title: 'Grid Paper',
    category: 'Paper Basics',
    description: 'Uniform 5mm orthogonal grid for tables, wireframes, and aligned diagrams.',
    formatLabel: 'A4 · 5mm Grid',
    defaultSize: 'A4',
    defaultOrientation: 'portrait',
    defaultBg: '#FFFFFF',
    defaultLineColor: '#CBD5E1',
    defaultSpacing: 26,
  },
  {
    id: 'small-grid',
    title: 'Small Grid',
    category: 'Paper Basics',
    description: 'Fine 3mm precision square grid for miniature sketches and detailed schematics.',
    formatLabel: 'A4 · 3mm',
    defaultSize: 'A4',
    defaultOrientation: 'portrait',
    defaultBg: '#FFFFFF',
    defaultLineColor: '#CBD5E1',
    defaultSpacing: 18,
  },
  {
    id: 'large-grid',
    title: 'Large Grid',
    category: 'Paper Basics',
    description: 'Spacious 10mm grid boxes suited for math steps, Kanban cards, and modular layouts.',
    formatLabel: 'A4 · 10mm',
    defaultSize: 'A4',
    defaultOrientation: 'portrait',
    defaultBg: '#FFFFFF',
    defaultLineColor: '#CBD5E1',
    defaultSpacing: 38,
  },
  {
    id: 'dotted',
    title: 'Dotted Paper',
    category: 'Study notes',
    description: 'Subtle dot matrix that guides alignment without visual clutter during sketching.',
    formatLabel: 'A4 · 5mm Dot',
    defaultSize: 'A4',
    defaultOrientation: 'portrait',
    defaultBg: '#FFFFFF',
    defaultLineColor: '#94A3B8',
    defaultSpacing: 26,
  },
  {
    id: 'cornell',
    title: 'Cornell Notes',
    category: 'Study notes',
    description: 'Structured cue column, primary note area, and bottom synthesis summary block.',
    formatLabel: 'A4 · 3-Zone',
    defaultSize: 'A4',
    defaultOrientation: 'portrait',
    defaultBg: '#FFFFFF',
    defaultLineColor: '#CBD5E1',
    defaultSpacing: 30,
  },
  {
    id: 'revision',
    title: 'Revision Notes',
    category: 'Study notes',
    description: 'Active-recall prompt left column paired with self-check questions and memory cues.',
    formatLabel: 'A4 · Recall',
    defaultSize: 'A4',
    defaultOrientation: 'portrait',
    defaultBg: '#FFFFFF',
    defaultLineColor: '#CBD5E1',
    defaultSpacing: 28,
  },
  {
    id: 'isometric',
    title: 'Isometric Grid',
    category: 'STEM & Engineering',
    description: 'Calibrated 30-degree triangular isometric mesh for 3D mechanical and CAD sketching.',
    formatLabel: 'A4 · 30° Iso',
    defaultSize: 'A4',
    defaultOrientation: 'landscape',
    defaultBg: '#FFFFFF',
    defaultLineColor: '#CBD5E1',
    defaultSpacing: 28,
  },
  {
    id: 'engineering',
    title: 'Engineering Graph',
    category: 'STEM & Engineering',
    description: 'Major-minor calibrated drafting grid with title block header for technical schematics.',
    formatLabel: 'A4 · Major/Minor',
    defaultSize: 'A4',
    defaultOrientation: 'landscape',
    defaultBg: '#152232',
    defaultLineColor: '#35567D',
    defaultSpacing: 22,
  },
  {
    id: 'math',
    title: 'Mathematics Paper',
    category: 'STEM & Engineering',
    description: 'Dual proof column + centered Cartesian quadrant axes for algebraic derivations.',
    formatLabel: 'A4 · Proof/Graph',
    defaultSize: 'A4',
    defaultOrientation: 'portrait',
    defaultBg: '#FFFFFF',
    defaultLineColor: '#CBD5E1',
    defaultSpacing: 24,
  },
  {
    id: 'physics-chem',
    title: 'Physics & Chemistry Lab',
    category: 'STEM & Engineering',
    description: 'Formula reference header, coordinate axes grid, and observation log zones.',
    formatLabel: 'A4 · Lab Sheet',
    defaultSize: 'A4',
    defaultOrientation: 'portrait',
    defaultBg: '#FFFFFF',
    defaultLineColor: '#CBD5E1',
    defaultSpacing: 28,
  },
  {
    id: 'music',
    title: 'Music Notation',
    category: 'Paper Basics',
    description: 'Ten crisp five-line musical staves per page with generous ledger space.',
    formatLabel: 'A4 · 10 Staves',
    defaultSize: 'A4',
    defaultOrientation: 'portrait',
    defaultBg: '#F7F5EF',
    defaultLineColor: '#94A3B8',
    defaultSpacing: 28,
  },
  {
    id: 'todo',
    title: 'To-Do & Checklist',
    category: 'Planners',
    description: 'Two-column priority checkboxes with due dates and quick backlog scratch zone.',
    formatLabel: 'A4 · Tasks',
    defaultSize: 'A4',
    defaultOrientation: 'portrait',
    defaultBg: '#FFFFFF',
    defaultLineColor: '#CBD5E1',
    defaultSpacing: 34,
  },
  {
    id: 'daily-planner',
    title: 'Daily Planner',
    category: 'Planners',
    description: 'Hourly schedule timeline beside priority blocks and an open reflection scratchpad.',
    formatLabel: 'A4 · Hourly',
    defaultSize: 'A4',
    defaultOrientation: 'portrait',
    defaultBg: '#FFFFFF',
    defaultLineColor: '#CBD5E1',
    defaultSpacing: 32,
  },
  {
    id: 'weekly-planner',
    title: 'Weekly Planner',
    category: 'Planners',
    description: 'Seven-day landscape spread with weekly focus goals and milestone review.',
    formatLabel: 'Tablet 16:10',
    defaultSize: 'Tablet',
    defaultOrientation: 'landscape',
    defaultBg: '#FFFFFF',
    defaultLineColor: '#CBD5E1',
    defaultSpacing: 28,
  },
  {
    id: 'monthly-planner',
    title: 'Monthly Planner',
    category: 'Planners',
    description: 'Clean 7x5 calendar matrix with monthly objectives sidebar.',
    formatLabel: 'A4 Landscape',
    defaultSize: 'A4',
    defaultOrientation: 'landscape',
    defaultBg: '#FFFFFF',
    defaultLineColor: '#CBD5E1',
    defaultSpacing: 28,
  },
  {
    id: 'meeting',
    title: 'Meeting Notes',
    category: 'Work & Meetings',
    description: 'Attendees header, agenda outline, discussion canvas, and action-item checklist.',
    formatLabel: 'A4 · Structured',
    defaultSize: 'A4',
    defaultOrientation: 'portrait',
    defaultBg: '#FFFFFF',
    defaultLineColor: '#CBD5E1',
    defaultSpacing: 30,
  },
  {
    id: 'project',
    title: 'Project Planning',
    category: 'Work & Meetings',
    description: 'Scope definition, milestone timeline tracks, risk matrix, and architecture sketch zone.',
    formatLabel: 'Tablet Landscape',
    defaultSize: 'Tablet',
    defaultOrientation: 'landscape',
    defaultBg: '#FFFFFF',
    defaultLineColor: '#CBD5E1',
    defaultSpacing: 28,
  },
];

export function getPaperDimensions(size: PaperSizeId, orientation: PageOrientation): { width: number; height: number } {
  const base: Record<PaperSizeId, { w: number; h: number }> = {
    A4: { w: 794, h: 1123 },
    Letter: { w: 816, h: 1056 },
    Legal: { w: 816, h: 1344 },
    A5: { w: 559, h: 794 },
    Tablet: { w: 1200, h: 750 },
    Infinite: { w: 2200, h: 1600 },
  };
  const dim = base[size] || base.A4;
  if (size === 'Infinite') {
    return { width: dim.w, height: dim.h };
  }
  if (orientation === 'landscape') {
    return { width: Math.max(dim.w, dim.h), height: Math.min(dim.w, dim.h) };
  }
  return { width: Math.min(dim.w, dim.h), height: Math.max(dim.w, dim.h) };
}

export function isDarkBackground(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum < 0.5;
}

export function drawPaperTemplate(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  paper: PaperConfig,
  skipBackgroundFill = false
): void {
  if (!skipBackgroundFill) {
    ctx.fillStyle = paper.backgroundColor;
    ctx.fillRect(0, 0, width, height);
  }

  const dark = isDarkBackground(paper.backgroundColor);
  const spacing = Math.max(14, paper.lineSpacing || 30);
  const alpha = Math.min(1, Math.max(0.08, paper.lineOpacity ?? 0.65));

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = paper.lineColor;
  ctx.fillStyle = paper.lineColor;
  ctx.lineWidth = 1;

  const mutedText = dark ? 'rgba(240, 240, 243, 0.45)' : 'rgba(20, 22, 26, 0.48)';
  const accentRule = dark ? 'rgba(183, 163, 255, 0.42)' : 'rgba(239, 68, 68, 0.38)';

  switch (paper.template) {
    case 'blank':
      break;

    case 'ruled':
    case 'narrow-ruled':
    case 'wide-ruled':
    case 'college-ruled': {
      const ruleGap =
        paper.template === 'narrow-ruled'
          ? Math.min(22, spacing)
          : paper.template === 'wide-ruled'
            ? Math.max(38, spacing)
            : spacing;
      const topPad = Math.round(height * 0.085);
      const marginX = Math.round(width * 0.11);
      for (let y = topPad; y < height - 32; y += ruleGap) {
        ctx.beginPath();
        ctx.moveTo(24, y);
        ctx.lineTo(width - 24, y);
        ctx.stroke();
      }
      ctx.strokeStyle = accentRule;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(marginX, 24);
      ctx.lineTo(marginX, height - 24);
      ctx.stroke();
      break;
    }

    case 'grid':
    case 'small-grid':
    case 'large-grid': {
      const gap =
        paper.template === 'small-grid'
          ? Math.min(18, spacing)
          : paper.template === 'large-grid'
            ? Math.max(38, spacing)
            : spacing;
      for (let x = gap; x < width; x += gap) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = gap; y < height; y += gap) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
      break;
    }

    case 'dotted': {
      const r = 1.35;
      for (let x = spacing; x < width - 10; x += spacing) {
        for (let y = spacing; y < height - 10; y += spacing) {
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }

    case 'isometric': {
      const step = Math.max(20, spacing);
      const slope = Math.tan(Math.PI / 6); // 30 deg
      ctx.lineWidth = 0.85;
      // Vertical lines
      for (let x = step; x < width; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      // Diagonals
      const dy = width * slope;
      const vStep = step / Math.cos(Math.PI / 6);
      for (let y = -dy; y < height + dy; y += vStep) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y + dy);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y - dy);
        ctx.stroke();
      }
      break;
    }

    case 'cornell': {
      const headerY = Math.round(height * 0.11);
      const summaryY = Math.round(height * 0.82);
      const cueX = Math.round(width * 0.29);

      for (let y = headerY + spacing; y < summaryY; y += spacing) {
        ctx.beginPath();
        ctx.moveTo(28, y);
        ctx.lineTo(width - 28, y);
        ctx.stroke();
      }

      ctx.strokeStyle = accentRule;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(28, headerY);
      ctx.lineTo(width - 28, headerY);
      ctx.moveTo(28, summaryY);
      ctx.lineTo(width - 28, summaryY);
      ctx.moveTo(cueX, headerY);
      ctx.lineTo(cueX, summaryY);
      ctx.stroke();

      ctx.fillStyle = mutedText;
      ctx.font = '600 11px Manrope, sans-serif';
      ctx.fillText('TOPIC / DATE', 32, headerY - 12);
      ctx.fillText('CUES & QUESTIONS', 32, headerY + 18);
      ctx.fillText('NOTES & DERIVATIONS', cueX + 14, headerY + 18);
      ctx.fillText('SUMMARY', 32, summaryY + 20);
      break;
    }

    case 'revision': {
      const headerY = 84;
      const splitX = Math.round(width * 0.36);
      ctx.strokeRect(28, 28, width - 56, height - 56);
      ctx.beginPath();
      ctx.moveTo(28, headerY);
      ctx.lineTo(width - 28, headerY);
      ctx.moveTo(splitX, headerY);
      ctx.lineTo(splitX, height - 28);
      ctx.stroke();
      ctx.fillStyle = mutedText;
      ctx.font = '600 11px Manrope, sans-serif';
      ctx.fillText('REVISION TOPIC & CONFIDENCE CHECKLIST', 42, 56);
      ctx.fillText('KEY TERMS / PROMPTS', 42, headerY + 22);
      ctx.fillText('ACTIVE RECALL ANSWERS', splitX + 16, headerY + 22);
      for (let y = headerY + 38; y < height - 40; y += spacing) {
        ctx.beginPath();
        ctx.moveTo(28, y);
        ctx.lineTo(width - 28, y);
        ctx.stroke();
      }
      break;
    }

    case 'engineering': {
      const minor = Math.max(12, Math.round(spacing * 0.6));
      const major = minor * 5;
      ctx.lineWidth = 0.6;
      ctx.globalAlpha = alpha * 0.5;
      for (let x = 24; x < width - 24; x += minor) {
        ctx.beginPath();
        ctx.moveTo(x, 24);
        ctx.lineTo(x, height - 24);
        ctx.stroke();
      }
      for (let y = 24; y < height - 24; y += minor) {
        ctx.beginPath();
        ctx.moveTo(24, y);
        ctx.lineTo(width - 24, y);
        ctx.stroke();
      }
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 1.1;
      for (let x = 24; x < width - 24; x += major) {
        ctx.beginPath();
        ctx.moveTo(x, 24);
        ctx.lineTo(x, height - 24);
        ctx.stroke();
      }
      for (let y = 24; y < height - 24; y += major) {
        ctx.beginPath();
        ctx.moveTo(24, y);
        ctx.lineTo(width - 24, y);
        ctx.stroke();
      }
      ctx.strokeRect(24, 24, width - 48, height - 48);
      ctx.fillStyle = paper.backgroundColor;
      ctx.fillRect(width - 260, height - 74, 236, 50);
      ctx.strokeRect(width - 260, height - 74, 236, 50);
      ctx.fillStyle = mutedText;
      ctx.font = '500 10px "JetBrains Mono", monospace';
      ctx.fillText('SCALE 1:1  ·  SHEET NO.', width - 248, height - 44);
      break;
    }

    case 'math': {
      const gap = Math.max(18, spacing);
      ctx.globalAlpha = alpha * 0.65;
      for (let x = gap; x < width; x += gap) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = gap; y < height; y += gap) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
      // Subtle Cartesian inset box on top right
      const axX = width - 190;
      const axY = 170;
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = accentRule;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(axX - 110, axY);
      ctx.lineTo(axX + 110, axY);
      ctx.moveTo(axX, axY - 110);
      ctx.lineTo(axX, axY + 110);
      ctx.stroke();
      break;
    }

    case 'physics-chem': {
      const headerY = 92;
      ctx.strokeRect(28, 28, width - 56, height - 56);
      ctx.beginPath();
      ctx.moveTo(28, headerY);
      ctx.lineTo(width - 28, headerY);
      ctx.stroke();
      ctx.fillStyle = mutedText;
      ctx.font = '600 11px Manrope, sans-serif';
      ctx.fillText('EXPERIMENT / EQUATION LOG', 40, 52);
      ctx.font = '400 10px "JetBrains Mono", monospace';
      ctx.fillText('CONSTANTS / APPARATUS:', 40, 74);

      const gridTop = headerY + 12;
      ctx.globalAlpha = alpha * 0.55;
      for (let x = 28 + spacing; x < width - 28; x += spacing) {
        ctx.beginPath();
        ctx.moveTo(x, gridTop);
        ctx.lineTo(x, height - 28);
        ctx.stroke();
      }
      for (let y = gridTop; y < height - 28; y += spacing) {
        ctx.beginPath();
        ctx.moveTo(28, y);
        ctx.lineTo(width - 28, y);
        ctx.stroke();
      }
      break;
    }

    case 'music': {
      const margin = 48;
      const lineGap = 8;
      const staffHeight = lineGap * 4;
      const staffGap = 54;
      let y = 72;
      while (y + staffHeight < height - 48) {
        for (let i = 0; i < 5; i++) {
          ctx.beginPath();
          ctx.moveTo(margin, y + i * lineGap);
          ctx.lineTo(width - margin, y + i * lineGap);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.moveTo(margin, y);
        ctx.lineTo(margin, y + staffHeight);
        ctx.moveTo(width - margin, y);
        ctx.lineTo(width - margin, y + staffHeight);
        ctx.stroke();
        y += staffHeight + staffGap;
      }
      break;
    }

    case 'todo': {
      const pad = 36;
      const midX = Math.round(width * 0.52);
      ctx.fillStyle = mutedText;
      ctx.font = '600 12px Manrope, sans-serif';
      ctx.fillText('TODAY CHECKLIST', pad, 52);
      ctx.fillText('NOTES & FOLLOW-UPS', midX + 16, 52);
      ctx.beginPath();
      ctx.moveTo(pad, 66);
      ctx.lineTo(width - pad, 66);
      ctx.moveTo(midX, 66);
      ctx.lineTo(midX, height - pad);
      ctx.stroke();
      for (let y = 100; y < height - 48; y += 38) {
        ctx.strokeRect(pad, y - 13, 16, 16);
        ctx.beginPath();
        ctx.moveTo(pad + 26, y + 3);
        ctx.lineTo(midX - 18, y + 3);
        ctx.moveTo(midX + 16, y + 3);
        ctx.lineTo(width - pad, y + 3);
        ctx.stroke();
      }
      break;
    }

    case 'daily-planner': {
      const splitX = Math.round(width * 0.52);
      ctx.fillStyle = mutedText;
      ctx.font = '600 12px Manrope, sans-serif';
      ctx.fillText('DAILY SCHEDULE', 36, 48);
      ctx.fillText('TOP PRIORITIES & NOTES', splitX + 20, 48);

      ctx.beginPath();
      ctx.moveTo(32, 62);
      ctx.lineTo(width - 32, 62);
      ctx.moveTo(splitX, 62);
      ctx.lineTo(splitX, height - 32);
      ctx.stroke();

      const hours = [
        '07:00', '08:00', '09:00', '10:00', '11:00', '12:00',
        '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00',
      ];
      const rowH = Math.floor((height - 110) / hours.length);
      ctx.font = '500 10px "JetBrains Mono", monospace';
      hours.forEach((hr, idx) => {
        const y = 84 + idx * rowH;
        ctx.fillStyle = mutedText;
        ctx.fillText(hr, 36, y - 4);
        ctx.beginPath();
        ctx.moveTo(82, y);
        ctx.lineTo(splitX - 16, y);
        ctx.stroke();
      });

      for (let i = 0; i < 4; i++) {
        const py = 84 + i * 38;
        ctx.strokeRect(splitX + 20, py - 12, 14, 14);
        ctx.beginPath();
        ctx.moveTo(splitX + 44, py + 2);
        ctx.lineTo(width - 36, py + 2);
        ctx.stroke();
      }
      for (let x = splitX + 24; x < width - 32; x += 24) {
        for (let y = 260; y < height - 36; y += 24) {
          ctx.beginPath();
          ctx.arc(x, y, 1.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }

    case 'weekly-planner': {
      const days = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN', 'GOALS'];
      const cols = 4;
      const rows = 2;
      const pad = 32;
      const cellW = (width - pad * 2) / cols;
      const cellH = (height - pad * 2 - 28) / rows;
      ctx.fillStyle = mutedText;
      ctx.font = '600 12px Manrope, sans-serif';
      ctx.fillText('WEEKLY OVERVIEW', pad, pad + 8);
      days.forEach((day, i) => {
        const c = i % cols;
        const r = Math.floor(i / cols);
        const x = pad + c * cellW;
        const y = pad + 24 + r * cellH;
        ctx.strokeRect(x, y, cellW - 8, cellH - 8);
        ctx.fillStyle = mutedText;
        ctx.font = '600 11px "JetBrains Mono", monospace';
        ctx.fillText(day, x + 12, y + 22);
        for (let ly = y + 48; ly < y + cellH - 16; ly += 26) {
          ctx.beginPath();
          ctx.moveTo(x + 12, ly);
          ctx.lineTo(x + cellW - 20, ly);
          ctx.stroke();
        }
      });
      break;
    }

    case 'monthly-planner': {
      const pad = 32;
      const top = 68;
      const sideW = 180;
      const calW = width - pad * 2 - sideW - 16;
      const cols = 7;
      const rows = 5;
      const cellW = calW / cols;
      const cellH = (height - top - pad) / rows;
      const labels = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
      ctx.fillStyle = mutedText;
      ctx.font = '600 12px Manrope, sans-serif';
      ctx.fillText('MONTHLY CALENDAR', pad, 42);
      labels.forEach((lbl, c) => {
        ctx.font = '500 10px "JetBrains Mono", monospace';
        ctx.fillText(lbl, pad + c * cellW + 8, top - 8);
      });
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          ctx.strokeRect(pad + c * cellW, top + r * cellH, cellW, cellH);
        }
      }
      ctx.strokeRect(pad + calW + 16, top, sideW, height - top - pad);
      ctx.fillText('OBJECTIVES', pad + calW + 28, top + 20);
      break;
    }

    case 'meeting': {
      const pad = 36;
      ctx.strokeRect(pad, 36, width - pad * 2, 86);
      ctx.fillStyle = mutedText;
      ctx.font = '600 11px Manrope, sans-serif';
      ctx.fillText('MEETING TITLE & DATE', pad + 14, 58);
      ctx.fillText('ATTENDEES / AGENDA', pad + 14, 98);
      const splitX = Math.round(width * 0.66);
      ctx.beginPath();
      ctx.moveTo(splitX, 144);
      ctx.lineTo(splitX, height - 36);
      ctx.stroke();
      ctx.fillText('DISCUSSION NOTES', pad, 152);
      ctx.fillText('ACTION ITEMS', splitX + 16, 152);
      for (let y = 178; y < height - 36; y += spacing) {
        ctx.beginPath();
        ctx.moveTo(pad, y);
        ctx.lineTo(splitX - 18, y);
        ctx.stroke();
      }
      for (let y = 180; y < height - 48; y += 38) {
        ctx.strokeRect(splitX + 16, y - 12, 14, 14);
        ctx.beginPath();
        ctx.moveTo(splitX + 38, y + 2);
        ctx.lineTo(width - pad, y + 2);
        ctx.stroke();
      }
      break;
    }

    case 'project': {
      const pad = 32;
      ctx.fillStyle = mutedText;
      ctx.font = '600 12px Manrope, sans-serif';
      ctx.fillText('PROJECT ARCHITECTURE & MILESTONES', pad, 42);
      const boxW = (width - pad * 2 - 24) / 3;
      ['SCOPE', 'MILESTONES', 'RISKS'].forEach((lbl, idx) => {
        const bx = pad + idx * (boxW + 12);
        ctx.strokeRect(bx, 58, boxW, 180);
        ctx.font = '600 10px "JetBrains Mono", monospace';
        ctx.fillText(lbl, bx + 12, 78);
      });
      ctx.strokeRect(pad, 254, width - pad * 2, height - 286);
      ctx.fillText('SYSTEM DIAGRAM & SKETCH', pad + 12, 274);
      for (let x = pad + 24; x < width - pad - 12; x += 24) {
        for (let y = 294; y < height - 42; y += 24) {
          ctx.beginPath();
          ctx.arc(x, y, 1.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
  }

  ctx.restore();
}
