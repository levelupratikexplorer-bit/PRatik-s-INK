import {
  CanvasImageItem,
  CanvasShape,
  CanvasTextBox,
  InkStroke,
  NotebookPage,
  SelectionState,
  StrokePoint,
  TableItem,
  TapeItem,
} from '../types/ink';
import { drawPaperTemplate, getPaperDimensions } from './paperTemplates';

const imageCache = new Map<string, HTMLImageElement>();

function getLoadedImage(src: string, onLoad?: () => void): HTMLImageElement | null {
  const existing = imageCache.get(src);
  if (existing) {
    return existing.complete ? existing : null;
  }
  const img = new Image();
  img.onload = () => {
    onLoad?.();
  };
  img.src = src;
  imageCache.set(src, img);
  return img.complete ? img : null;
}

export function drawStroke(ctx: CanvasRenderingContext2D, stroke: InkStroke): void {
  const pts = stroke.points;
  if (pts.length === 0) return;

  ctx.save();
  ctx.lineCap = stroke.penStyle === 'calligraphy' ? 'square' : 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = stroke.color;
  ctx.fillStyle = stroke.color;

  if (stroke.tool === 'highlighter') {
    ctx.globalAlpha = Math.min(0.45, stroke.opacity ?? 0.34);
  } else if (stroke.tool === 'pencil' || stroke.penStyle === 'pencil' || stroke.penStyle === 'mechanical') {
    ctx.globalAlpha = Math.min(0.86, stroke.opacity ?? 0.75);
  } else {
    ctx.globalAlpha = stroke.opacity ?? 1;
  }

  if (pts.length === 1) {
    const p = pts[0];
    const r = Math.max(0.75, (stroke.width * (stroke.pressureEnabled ? 0.5 + p.pressure * 0.9 : 1)) / 2);
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  const style = stroke.penStyle || (stroke.tool === 'pencil' ? 'pencil' : 'ballpoint');

  // Fountain, brush, or calligraphy pressure/velocity modulation
  if (
    stroke.tool === 'pen' &&
    (stroke.pressureEnabled || style === 'fountain' || style === 'brush' || style === 'calligraphy')
  ) {
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const pMidX = (p0.x + p1.x) / 2;
      const pMidY = (p0.y + p1.y) / 2;
      const prevMidX = i === 0 ? p0.x : (pts[i - 1].x + p0.x) / 2;
      const prevMidY = i === 0 ? p0.y : (pts[i - 1].y + p0.y) / 2;
      const pressure = Math.max(0.2, Math.min(1.4, (p0.pressure + p1.pressure) / 2));

      let widthFactor = 0.45 + pressure * 0.85;
      if (style === 'brush') {
        widthFactor = 0.35 + pressure * 1.35;
      } else if (style === 'calligraphy') {
        const angle = Math.atan2(p1.y - p0.y, p1.x - p0.x);
        widthFactor = 0.45 + Math.abs(Math.sin(angle - Math.PI / 4)) * 0.95;
      }
      ctx.lineWidth = Math.max(0.8, stroke.width * widthFactor);
      ctx.beginPath();
      ctx.moveTo(prevMidX, prevMidY);
      ctx.quadraticCurveTo(p0.x, p0.y, pMidX, pMidY);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // Smooth quadratic Bezier spline for uniform ballpoint, fineliner, pencil, and highlighter
  ctx.lineWidth = style === 'fineliner' ? Math.max(1, stroke.width * 0.78) : stroke.width;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length - 1; i++) {
    const midX = (pts[i].x + pts[i + 1].x) / 2;
    const midY = (pts[i].y + pts[i + 1].y) / 2;
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last.x, last.y);
  ctx.stroke();

  if ((stroke.tool === 'pencil' || style === 'pencil' || style === 'mechanical') && stroke.width >= 1.2) {
    ctx.globalAlpha = (stroke.opacity ?? 0.72) * 0.35;
    ctx.lineWidth = Math.max(0.6, stroke.width * 0.55);
    ctx.setLineDash([1.5, 2.5]);
    ctx.stroke();
  }

  ctx.restore();
}

export function drawShape(ctx: CanvasRenderingContext2D, shape: CanvasShape): void {
  ctx.save();
  const cx = shape.x + shape.width / 2;
  const cy = shape.y + shape.height / 2;
  if (shape.rotation || shape.flippedX || shape.flippedY) {
    ctx.translate(cx, cy);
    if (shape.rotation) ctx.rotate((shape.rotation * Math.PI) / 180);
    if (shape.flippedX || shape.flippedY) ctx.scale(shape.flippedX ? -1 : 1, shape.flippedY ? -1 : 1);
    ctx.translate(-cx, -cy);
  }

  ctx.strokeStyle = shape.strokeColor;
  ctx.lineWidth = shape.strokeWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const drawFill = () => {
    if (shape.fillOpacity > 0 && shape.fillColor !== 'transparent') {
      ctx.save();
      ctx.globalAlpha = shape.fillOpacity;
      ctx.fillStyle = shape.fillColor;
      ctx.fill();
      ctx.restore();
    }
  };

  const rx = Math.min(shape.x, shape.x + shape.width);
  const ry = Math.min(shape.y, shape.y + shape.height);
  const rw = Math.abs(shape.width);
  const rh = Math.abs(shape.height);

  switch (shape.kind) {
    case 'rect': {
      ctx.beginPath();
      ctx.rect(shape.x, shape.y, shape.width, shape.height);
      drawFill();
      ctx.stroke();
      break;
    }
    case 'rounded-rect': {
      const r = Math.min(18, Math.min(rw, rh) * 0.2);
      ctx.beginPath();
      ctx.roundRect(rx, ry, rw, rh, r);
      drawFill();
      ctx.stroke();
      break;
    }
    case 'circle': {
      ctx.beginPath();
      ctx.ellipse(cx, cy, Math.max(1, rw / 2), Math.max(1, rh / 2), 0, 0, Math.PI * 2);
      drawFill();
      ctx.stroke();
      break;
    }
    case 'triangle': {
      ctx.beginPath();
      ctx.moveTo(shape.x + shape.width / 2, shape.y);
      ctx.lineTo(shape.x + shape.width, shape.y + shape.height);
      ctx.lineTo(shape.x, shape.y + shape.height);
      ctx.closePath();
      drawFill();
      ctx.stroke();
      break;
    }
    case 'star': {
      const outerR = Math.min(rw, rh) / 2;
      const innerR = outerR * 0.44;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? outerR : innerR;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const px = cx + rad * Math.cos(a);
        const py = cy + rad * Math.sin(a);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      drawFill();
      ctx.stroke();
      break;
    }
    case 'speech-bubble':
    case 'callout': {
      const bodyH = rh * 0.78;
      const r = Math.min(14, rw * 0.14);
      ctx.beginPath();
      ctx.roundRect(rx, ry, rw, bodyH, r);
      drawFill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(rx + rw * 0.22, ry + bodyH);
      ctx.lineTo(rx + rw * 0.14, ry + rh);
      ctx.lineTo(rx + rw * 0.38, ry + bodyH);
      ctx.closePath();
      drawFill();
      ctx.stroke();
      break;
    }
    case 'cloud': {
      ctx.beginPath();
      const w = Math.max(20, rw);
      const h = Math.max(16, rh);
      ctx.ellipse(rx + w * 0.32, ry + h * 0.55, w * 0.25, h * 0.28, 0, 0, Math.PI * 2);
      ctx.ellipse(rx + w * 0.52, ry + h * 0.42, w * 0.28, h * 0.34, 0, 0, Math.PI * 2);
      ctx.ellipse(rx + w * 0.72, ry + h * 0.56, w * 0.22, h * 0.26, 0, 0, Math.PI * 2);
      ctx.roundRect(rx + w * 0.16, ry + h * 0.52, w * 0.7, h * 0.3, 12);
      drawFill();
      ctx.stroke();
      break;
    }
    case 'line':
    case 'arrow':
    case 'double-arrow': {
      const x1 = shape.x;
      const y1 = shape.y;
      const x2 = shape.x + shape.width;
      const y2 = shape.y + shape.height;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      if (shape.kind === 'arrow' || shape.kind === 'double-arrow') {
        const angle = Math.atan2(y2 - y1, x2 - x1);
        const headLen = Math.max(10, shape.strokeWidth * 3.5);
        ctx.beginPath();
        ctx.moveTo(x2, y2);
        ctx.lineTo(x2 - headLen * Math.cos(angle - Math.PI / 6), y2 - headLen * Math.sin(angle - Math.PI / 6));
        ctx.moveTo(x2, y2);
        ctx.lineTo(x2 - headLen * Math.cos(angle + Math.PI / 6), y2 - headLen * Math.sin(angle + Math.PI / 6));
        ctx.stroke();
      }
      if (shape.kind === 'double-arrow') {
        const angle = Math.atan2(y1 - y2, x1 - x2);
        const headLen = Math.max(10, shape.strokeWidth * 3.5);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x1 - headLen * Math.cos(angle - Math.PI / 6), y1 - headLen * Math.sin(angle - Math.PI / 6));
        ctx.moveTo(x1, y1);
        ctx.lineTo(x1 - headLen * Math.cos(angle + Math.PI / 6), y1 - headLen * Math.sin(angle + Math.PI / 6));
        ctx.stroke();
      }
      break;
    }
    case 'freeform': {
      if (shape.points && shape.points.length > 1) {
        ctx.beginPath();
        ctx.moveTo(shape.points[0].x, shape.points[0].y);
        for (let i = 1; i < shape.points.length; i++) {
          ctx.lineTo(shape.points[i].x, shape.points[i].y);
        }
        ctx.closePath();
        drawFill();
        ctx.stroke();
      }
      break;
    }
  }

  ctx.restore();
}

export function drawTextBox(ctx: CanvasRenderingContext2D, box: CanvasTextBox): void {
  ctx.save();
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  if (box.rotation) {
    ctx.translate(cx, cy);
    ctx.rotate((box.rotation * Math.PI) / 180);
    ctx.translate(-cx, -cy);
  }

  if (box.isStickyNote || box.bgColor) {
    ctx.fillStyle = box.isStickyNote ? box.stickyColor || '#FEF08A' : box.bgColor || 'transparent';
    ctx.strokeStyle = box.borderColor || (box.isStickyNote ? 'rgba(202, 138, 4, 0.35)' : 'rgba(148,163,184,0.35)');
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.roundRect(box.x, box.y, box.width, box.height, 8);
    ctx.fill();
    ctx.stroke();
  } else if (box.borderColor) {
    ctx.strokeStyle = box.borderColor;
    ctx.lineWidth = 1.25;
    ctx.strokeRect(box.x, box.y, box.width, box.height);
  }

  const fontStack =
    box.fontFamily === 'mono'
      ? '"JetBrains Mono", monospace'
      : box.fontFamily === 'display'
        ? 'Manrope, sans-serif'
        : '"DM Sans", sans-serif';

  const weight = box.bold ? '700' : '500';
  const style = box.italic ? 'italic ' : '';
  ctx.fillStyle = box.color;
  ctx.font = `${style}${weight} ${box.fontSize}px ${fontStack}`;
  ctx.textBaseline = 'top';

  const pad = box.isStickyNote || box.bgColor ? 12 : 4;
  const maxW = Math.max(24, box.width - pad * 2);
  const lineHeight = box.fontSize * 1.4;
  const rawParagraphs = (box.text || '').split('\n');
  let cursorY = box.y + pad;

  rawParagraphs.forEach((rawPara, pIdx) => {
    const para =
      box.listType === 'bullet'
        ? `• ${rawPara}`
        : box.listType === 'numbered'
          ? `${pIdx + 1}. ${rawPara}`
          : rawPara;

    const words = para.split(' ');
    let line = '';
    const flushLine = (textLine: string) => {
      const m = ctx.measureText(textLine);
      let drawX = box.x + pad;
      if (box.align === 'center') drawX = box.x + pad + (maxW - m.width) / 2;
      else if (box.align === 'right') drawX = box.x + pad + (maxW - m.width);
      ctx.fillText(textLine, drawX, cursorY);

      if (box.underline) {
        ctx.strokeStyle = box.color;
        ctx.lineWidth = Math.max(1, box.fontSize * 0.06);
        ctx.beginPath();
        ctx.moveTo(drawX, cursorY + box.fontSize * 1.08);
        ctx.lineTo(drawX + m.width, cursorY + box.fontSize * 1.08);
        ctx.stroke();
      }
      if (box.strikethrough) {
        ctx.strokeStyle = box.color;
        ctx.lineWidth = Math.max(1, box.fontSize * 0.06);
        ctx.beginPath();
        ctx.moveTo(drawX, cursorY + box.fontSize * 0.56);
        ctx.lineTo(drawX + m.width, cursorY + box.fontSize * 0.56);
        ctx.stroke();
      }
      cursorY += lineHeight;
    };

    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxW && line) {
        flushLine(line);
        line = word;
      } else {
        line = test;
      }
    }
    flushLine(line);
  });

  ctx.restore();
}

export function drawImageItem(
  ctx: CanvasRenderingContext2D,
  item: CanvasImageItem,
  onImageLoaded?: () => void
): void {
  const img = getLoadedImage(item.srcDataUrl, onImageLoaded);
  if (!img) return;
  ctx.save();
  ctx.globalAlpha = item.opacity ?? 1;
  const cx = item.x + item.width / 2;
  const cy = item.y + item.height / 2;
  if (item.rotation || item.flippedX || item.flippedY) {
    ctx.translate(cx, cy);
    if (item.rotation) ctx.rotate((item.rotation * Math.PI) / 180);
    if (item.flippedX || item.flippedY) ctx.scale(item.flippedX ? -1 : 1, item.flippedY ? -1 : 1);
    ctx.translate(-cx, -cy);
  }
  ctx.drawImage(img, item.x, item.y, item.width, item.height);
  if (item.borderWidth && item.borderWidth > 0) {
    ctx.strokeStyle = item.borderColor || '#4F6EF7';
    ctx.lineWidth = item.borderWidth;
    ctx.strokeRect(item.x, item.y, item.width, item.height);
  }
  if (item.caption) {
    ctx.fillStyle = '#475569';
    ctx.font = '500 11px "DM Sans", sans-serif';
    ctx.fillText(item.caption, item.x, item.y + item.height + 6);
  }
  ctx.restore();
}

export function drawTapeItem(ctx: CanvasRenderingContext2D, tape: TapeItem): void {
  ctx.save();
  const cx = tape.x + tape.width / 2;
  const cy = tape.y + tape.height / 2;
  if (tape.rotation) {
    ctx.translate(cx, cy);
    ctx.rotate((tape.rotation * Math.PI) / 180);
    ctx.translate(-cx, -cy);
  }

  ctx.globalAlpha = tape.revealed ? 0.18 : (tape.opacity ?? 0.94);
  ctx.fillStyle = tape.color;
  ctx.beginPath();
  ctx.roundRect(tape.x, tape.y, tape.width, tape.height, 4);
  ctx.fill();

  if (!tape.revealed && tape.pattern === 'striped') {
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 4;
    for (let x = tape.x - tape.height; x < tape.x + tape.width + tape.height; x += 14) {
      ctx.beginPath();
      ctx.moveTo(x, tape.y);
      ctx.lineTo(x + tape.height, tape.y + tape.height);
      ctx.stroke();
    }
    ctx.restore();
  } else if (!tape.revealed && tape.pattern === 'dots') {
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.34)';
    for (let x = tape.x + 8; x < tape.x + tape.width; x += 12) {
      for (let y = tape.y + 8; y < tape.y + tape.height; y += 12) {
        ctx.beginPath();
        ctx.arc(x, y, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  ctx.strokeStyle = tape.revealed ? 'rgba(100,116,139,0.5)' : 'rgba(15,23,42,0.2)';
  ctx.lineWidth = 1.25;
  if (tape.revealed) ctx.setLineDash([4, 3]);
  ctx.strokeRect(tape.x, tape.y, tape.width, tape.height);
  ctx.setLineDash([]);

  if (!tape.revealed && tape.label) {
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = '#0F172A';
    ctx.font = '600 11px "DM Sans", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(tape.label, tape.x + 10, tape.y + tape.height / 2, Math.max(20, tape.width - 20));
  }
  ctx.restore();
}

export function drawTableItem(ctx: CanvasRenderingContext2D, table: TableItem): void {
  ctx.save();
  const rows = Math.max(1, table.rows);
  const cols = Math.max(1, table.cols);
  const cellW = table.width / cols;
  const cellH = table.height / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = table.cells?.[r]?.[c] || { text: '' };
      const cx = table.x + c * cellW;
      const cy = table.y + r * cellH;

      const bg = cell.bgColor || (r === 0 ? table.headerBg : 'rgba(255,255,255,0.03)');
      if (bg && bg !== 'transparent') {
        ctx.fillStyle = bg;
        ctx.fillRect(cx, cy, cellW, cellH);
      }

      ctx.strokeStyle = table.borderColor || '#94A3B8';
      ctx.lineWidth = 1;
      ctx.strokeRect(cx, cy, cellW, cellH);

      if (cell.text) {
        ctx.fillStyle = cell.textColor || '#0F172A';
        ctx.font = `${r === 0 || cell.bold ? '600' : '400'} 13px "DM Sans", sans-serif`;
        ctx.textBaseline = 'middle';
        const pad = 8;
        const maxTW = Math.max(10, cellW - pad * 2);
        let tx = cx + pad;
        if (cell.align === 'center') {
          const w = Math.min(maxTW, ctx.measureText(cell.text).width);
          tx = cx + (cellW - w) / 2;
        } else if (cell.align === 'right') {
          const w = Math.min(maxTW, ctx.measureText(cell.text).width);
          tx = cx + cellW - pad - w;
        }
        ctx.fillText(cell.text, tx, cy + cellH / 2, maxTW);
      }
    }
  }
  ctx.restore();
}

export function renderFullPageToCanvas(
  ctx: CanvasRenderingContext2D,
  page: NotebookPage,
  options?: {
    pdfBackgroundCanvas?: HTMLCanvasElement | null;
    readingTheme?: 'normal' | 'night' | 'sepia';
    activeStroke?: InkStroke | null;
    activeShape?: CanvasShape | null;
    lassoPoints?: { x: number; y: number }[];
    lassoRect?: { x: number; y: number; width: number; height: number } | null;
    selection?: SelectionState | null;
    editingTextId?: string | null;
    laserPoints?: { x: number; y: number; t: number }[];
    ruler?: { x: number; y: number; angleDeg: number; length: number } | null;
    zoomBoxRect?: { x: number; y: number; width: number; height: number } | null;
    onImageLoaded?: () => void;
  }
): void {
  const { width, height } = getPaperDimensions(page.paper.size, page.paper.orientation);

  if (options?.pdfBackgroundCanvas) {
    ctx.save();
    if (options.readingTheme === 'night') {
      ctx.filter = 'invert(0.92) hue-rotate(180deg)';
    } else if (options.readingTheme === 'sepia') {
      ctx.filter = 'sepia(0.38) brightness(0.97)';
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(options.pdfBackgroundCanvas, 0, 0, width, height);
    ctx.restore();
  } else {
    drawPaperTemplate(ctx, width, height, page.paper);
  }

  // Layer 1: Images (sorted by zIndex)
  const sortedImages = [...page.images].sort((a, b) => a.zIndex - b.zIndex);
  for (const img of sortedImages) {
    drawImageItem(ctx, img, options?.onImageLoaded);
  }

  // Layer 2: Highlighters (underneath ink so text stays sharp)
  for (const s of page.strokes) {
    if (s.tool === 'highlighter') drawStroke(ctx, s);
  }
  if (options?.activeStroke && options.activeStroke.tool === 'highlighter') {
    drawStroke(ctx, options.activeStroke);
  }

  // Layer 2b: Tables
  for (const tbl of page.tables || []) {
    drawTableItem(ctx, tbl);
  }

  // Layer 3: Shapes
  for (const sh of page.shapes) {
    drawShape(ctx, sh);
  }
  if (options?.activeShape) {
    drawShape(ctx, options.activeShape);
  }

  // Layer 4: Pen & Pencil strokes
  for (const s of page.strokes) {
    if (s.tool !== 'highlighter') drawStroke(ctx, s);
  }
  if (options?.activeStroke && options.activeStroke.tool !== 'highlighter') {
    drawStroke(ctx, options.activeStroke);
  }

  // Layer 5: Text boxes & sticky notes
  for (const tb of page.textBoxes) {
    if (tb.id !== options?.editingTextId) {
      drawTextBox(ctx, tb);
    }
  }

  // Layer 5b: Digital Tape overlays
  for (const tape of page.tapes || []) {
    drawTapeItem(ctx, tape);
  }

  // Layer 6: Lasso polygon or rectangle
  if (options?.lassoRect) {
    const r = options.lassoRect;
    ctx.save();
    ctx.strokeStyle = '#4F6EF7';
    ctx.fillStyle = 'rgba(79, 110, 247, 0.1)';
    ctx.lineWidth = 1.75;
    ctx.setLineDash([6, 4]);
    ctx.fillRect(r.x, r.y, r.width, r.height);
    ctx.strokeRect(r.x, r.y, r.width, r.height);
    ctx.restore();
  } else if (options?.lassoPoints && options.lassoPoints.length > 1) {
    ctx.save();
    ctx.strokeStyle = '#4F6EF7';
    ctx.fillStyle = 'rgba(79, 110, 247, 0.1)';
    ctx.lineWidth = 1.75;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(options.lassoPoints[0].x, options.lassoPoints[0].y);
    for (let i = 1; i < options.lassoPoints.length; i++) {
      ctx.lineTo(options.lassoPoints[i].x, options.lassoPoints[i].y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Layer 7: Active Selection Box + Resize/Rotate handles
  if (options?.selection?.bounds) {
    const b = options.selection.bounds;
    ctx.save();
    ctx.strokeStyle = '#4F6EF7';
    ctx.lineWidth = 1.75;
    ctx.setLineDash([5, 4]);
    ctx.strokeRect(b.x, b.y, b.width, b.height);
    ctx.setLineDash([]);

    const handles = [
      { x: b.x, y: b.y },
      { x: b.x + b.width, y: b.y },
      { x: b.x + b.width, y: b.y + b.height },
      { x: b.x, y: b.y + b.height },
    ];
    for (const h of handles) {
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#4F6EF7';
      ctx.lineWidth = 1.75;
      ctx.beginPath();
      ctx.arc(h.x, h.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    const rotX = b.x + b.width / 2;
    const rotY = b.y - 24;
    ctx.beginPath();
    ctx.moveTo(rotX, b.y);
    ctx.lineTo(rotX, rotY + 5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rotX, rotY, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Layer 8: Zoom Box Target Indicator
  if (options?.zoomBoxRect) {
    const zr = options.zoomBoxRect;
    ctx.save();
    ctx.strokeStyle = '#F59E0B';
    ctx.fillStyle = 'rgba(245, 158, 11, 0.08)';
    ctx.lineWidth = 2;
    ctx.fillRect(zr.x, zr.y, zr.width, zr.height);
    ctx.strokeRect(zr.x, zr.y, zr.width, zr.height);
    ctx.restore();
  }

  // Layer 9: On-canvas Rotatable Ruler
  if (options?.ruler) {
    const r = options.ruler;
    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.rotate((r.angleDeg * Math.PI) / 180);
    const rw = r.length;
    const rh = 54;
    ctx.fillStyle = 'rgba(241, 245, 249, 0.88)';
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.roundRect(-rw / 2, -rh / 2, rw, rh, 6);
    ctx.fill();
    ctx.stroke();
    // Tick marks along top edge
    ctx.strokeStyle = '#475569';
    for (let tx = -rw / 2 + 12; tx <= rw / 2 - 12; tx += 10) {
      const major = Math.round(tx + rw / 2) % 50 === 0;
      ctx.beginPath();
      ctx.moveTo(tx, -rh / 2);
      ctx.lineTo(tx, -rh / 2 + (major ? 14 : 7));
      ctx.stroke();
    }
    ctx.fillStyle = '#0F172A';
    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${Math.round(r.angleDeg)}°`, -14, 6);
    ctx.restore();
  }

  // Layer 10: Live Laser Pointer Trail
  if (options?.laserPoints && options.laserPoints.length > 1) {
    const now = Date.now();
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < options.laserPoints.length - 1; i++) {
      const p0 = options.laserPoints[i];
      const p1 = options.laserPoints[i + 1];
      const age = (now - p1.t) / 900;
      const alpha = Math.max(0, 1 - age);
      if (alpha <= 0) continue;
      ctx.strokeStyle = `rgba(239, 68, 68, ${alpha})`;
      ctx.lineWidth = Math.max(2, 7 * alpha);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
    const tip = options.laserPoints[options.laserPoints.length - 1];
    if (now - tip.t < 900) {
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

export function snapPointToRuler(
  pt: { x: number; y: number },
  ruler: { x: number; y: number; angleDeg: number; length: number } | null
): { x: number; y: number } {
  if (!ruler) return pt;
  const rad = (ruler.angleDeg * Math.PI) / 180;
  const dx = pt.x - ruler.x;
  const dy = pt.y - ruler.y;
  const localX = dx * Math.cos(-rad) - dy * Math.sin(-rad);
  const localY = dx * Math.sin(-rad) + dy * Math.cos(-rad);
  // Snap near top or bottom ruler edge (rh = 54 -> half = 27)
  if (Math.abs(localX) <= ruler.length / 2 + 12 && Math.abs(Math.abs(localY) - 27) <= 18) {
    const snappedLocalY = localY < 0 ? -29 : 29;
    return {
      x: ruler.x + localX * Math.cos(rad) - snappedLocalY * Math.sin(rad),
      y: ruler.y + localX * Math.sin(rad) + snappedLocalY * Math.cos(rad),
    };
  }
  return pt;
}

export function detectAndSnapShape(
  points: StrokePoint[],
  strokeColor: string,
  strokeWidth: number
): CanvasShape | null {
  if (points.length < 8) return null;
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  let pathLen = 0;
  for (let i = 0; i < points.length; i++) {
    minX = Math.min(minX, points[i].x);
    minY = Math.min(minY, points[i].y);
    maxX = Math.max(maxX, points[i].x);
    maxY = Math.max(maxY, points[i].y);
    if (i > 0) {
      pathLen += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    }
  }
  const w = maxX - minX;
  const h = maxY - minY;
  if (Math.max(w, h) < 24) return null;

  const first = points[0];
  const last = points[points.length - 1];
  const chord = Math.hypot(last.x - first.x, last.y - first.y);
  const closedDist = Math.hypot(last.x - first.x, last.y - first.y);

  // Straight line detection
  if (chord > 30 && pathLen <= chord * 1.12) {
    return {
      id: `sh-${Date.now()}`,
      kind: 'line',
      x: first.x,
      y: first.y,
      width: last.x - first.x,
      height: last.y - first.y,
      strokeColor,
      fillColor: 'transparent',
      fillOpacity: 0,
      strokeWidth,
      rotation: 0,
    };
  }

  // Closed shape: circle vs rectangle
  if (closedDist < Math.max(28, Math.max(w, h) * 0.28) && w > 24 && h > 24) {
    const cx = minX + w / 2;
    const cy = minY + h / 2;
    const rx = w / 2;
    const ry = h / 2;
    let avgEllipticErr = 0;
    for (const p of points) {
      const norm = Math.hypot((p.x - cx) / rx, (p.y - cy) / ry);
      avgEllipticErr += Math.abs(norm - 1);
    }
    avgEllipticErr /= points.length;
    if (avgEllipticErr < 0.16) {
      return {
        id: `sh-${Date.now()}`,
        kind: 'circle',
        x: minX,
        y: minY,
        width: w,
        height: h,
        strokeColor,
        fillColor: strokeColor,
        fillOpacity: 0.08,
        strokeWidth,
        rotation: 0,
      };
    }
    return {
      id: `sh-${Date.now()}`,
      kind: 'rect',
      x: minX,
      y: minY,
      width: w,
      height: h,
      strokeColor,
      fillColor: strokeColor,
      fillOpacity: 0.08,
      strokeWidth,
      rotation: 0,
    };
  }

  return null;
}

export function pointInPolygon(pt: { x: number; y: number }, poly: { x: number; y: number }[]): boolean {
  if (poly.length < 3) return false;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect = yi > pt.y !== yj > pt.y && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-7) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function distanceToSegment(p: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (dx === 0 && dy === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

export function strokeIntersectsPoint(stroke: InkStroke, pt: { x: number; y: number }, radius: number): boolean {
  const threshold = radius + stroke.width / 2;
  if (stroke.points.length === 1) {
    return Math.hypot(pt.x - stroke.points[0].x, pt.y - stroke.points[0].y) <= threshold;
  }
  for (let i = 0; i < stroke.points.length - 1; i++) {
    if (distanceToSegment(pt, stroke.points[i], stroke.points[i + 1]) <= threshold) {
      return true;
    }
  }
  return false;
}

export function computeSelectionBounds(page: NotebookPage, sel: Omit<SelectionState, 'bounds'>): SelectionState['bounds'] {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let hasAny = false;

  for (const s of page.strokes) {
    if (sel.strokeIds.includes(s.id)) {
      for (const p of s.points) {
        minX = Math.min(minX, p.x - s.width);
        minY = Math.min(minY, p.y - s.width);
        maxX = Math.max(maxX, p.x + s.width);
        maxY = Math.max(maxY, p.y + s.width);
        hasAny = true;
      }
    }
  }
  for (const sh of page.shapes) {
    if (sel.shapeIds.includes(sh.id)) {
      const x1 = Math.min(sh.x, sh.x + sh.width);
      const x2 = Math.max(sh.x, sh.x + sh.width);
      const y1 = Math.min(sh.y, sh.y + sh.height);
      const y2 = Math.max(sh.y, sh.y + sh.height);
      minX = Math.min(minX, x1);
      minY = Math.min(minY, y1);
      maxX = Math.max(maxX, x2);
      maxY = Math.max(maxY, y2);
      hasAny = true;
    }
  }
  for (const tb of page.textBoxes) {
    if (sel.textBoxIds.includes(tb.id)) {
      minX = Math.min(minX, tb.x);
      minY = Math.min(minY, tb.y);
      maxX = Math.max(maxX, tb.x + tb.width);
      maxY = Math.max(maxY, tb.y + tb.height);
      hasAny = true;
    }
  }
  for (const im of page.images) {
    if (sel.imageIds.includes(im.id)) {
      minX = Math.min(minX, im.x);
      minY = Math.min(minY, im.y);
      maxX = Math.max(maxX, im.x + im.width);
      maxY = Math.max(maxY, im.y + im.height);
      hasAny = true;
    }
  }
  for (const tp of page.tapes || []) {
    if (sel.tapeIds.includes(tp.id)) {
      minX = Math.min(minX, tp.x);
      minY = Math.min(minY, tp.y);
      maxX = Math.max(maxX, tp.x + tp.width);
      maxY = Math.max(maxY, tp.y + tp.height);
      hasAny = true;
    }
  }
  for (const tb of page.tables || []) {
    if (sel.tableIds.includes(tb.id)) {
      minX = Math.min(minX, tb.x);
      minY = Math.min(minY, tb.y);
      maxX = Math.max(maxX, tb.x + tb.width);
      maxY = Math.max(maxY, tb.y + tb.height);
      hasAny = true;
    }
  }

  if (!hasAny) return null;
  return {
    x: minX - 8,
    y: minY - 8,
    width: Math.max(24, maxX - minX + 16),
    height: Math.max(24, maxY - minY + 16),
  };
}

export function createSamplePointsForLine(x1: number, y1: number, x2: number, y2: number, pressure = 0.65): StrokePoint[] {
  const steps = Math.max(6, Math.round(Math.hypot(x2 - x1, y2 - y1) / 8));
  const out: StrokePoint[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    out.push({ x: x1 + (x2 - x1) * t, y: y1 + (y2 - y1) * t, pressure, t: Date.now() + i });
  }
  return out;
}
