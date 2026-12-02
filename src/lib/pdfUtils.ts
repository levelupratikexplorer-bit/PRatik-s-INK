import * as pdfjsLib from 'pdfjs-dist';
import { jsPDF } from 'jspdf';
import { InkDocument, NotebookPage } from '../types/ink';
import { getPaperDimensions } from './paperTemplates';
import { renderFullPageToCanvas } from './inkRenderer';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

export async function loadPdfDocument(bytes: ArrayBuffer) {
  const copy = bytes.slice(0);
  const loadingTask = pdfjsLib.getDocument({ data: copy });
  return await loadingTask.promise;
}

export async function renderPdfPageToOffscreenCanvas(
  pdfDoc: pdfjsLib.PDFDocumentProxy,
  pageNumber: number,
  targetWidth: number,
  targetHeight: number
): Promise<HTMLCanvasElement> {
  const page = await pdfDoc.getPage(pageNumber);
  const unscaled = page.getViewport({ scale: 1 });
  const scale = Math.min(targetWidth / unscaled.width, targetHeight / unscaled.height) * 1.5;
  const viewport = page.getViewport({ scale });

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({
    canvasContext: ctx,
    viewport,
    canvas,
  }).promise;

  return canvas;
}

export async function extractPdfAllPagesText(bytes: ArrayBuffer): Promise<string[]> {
  try {
    const doc = await loadPdfDocument(bytes);
    const out: string[] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      const strings = content.items
        .map((item) => ('str' in item ? item.str : ''))
        .filter(Boolean);
      out.push(strings.join(' '));
    }
    return out;
  } catch {
    return [];
  }
}

export function createSampleStudyPdfBytes(): ArrayBuffer {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const w = doc.internal.pageSize.getWidth();

  // Page 1
  doc.setFillColor(248, 249, 251);
  doc.rect(0, 0, w, 842, 'F');
  doc.setTextColor(22, 24, 29);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text('Signal Processing & Fourier Analysis', 48, 72);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(90, 96, 108);
  doc.text('Reference Lecture Notes  |  Annotated Study Edition  |  Pages 1 - 2', 48, 96);

  doc.setDrawColor(210, 214, 222);
  doc.line(48, 112, w - 48, 112);

  doc.setTextColor(32, 35, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('1. Continuous-Time Fourier Transform', 48, 148);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11.5);
  const p1 = doc.splitTextToSize(
    'The Fourier transform decomposes a time-domain signal x(t) into its constituent frequency components X(w). This dual representation allows linear time-invariant (LTI) systems to be analyzed via multiplication in the frequency domain instead of convolution in the time domain.',
    w - 96
  );
  doc.text(p1, 48, 174);

  doc.setFillColor(238, 240, 245);
  doc.roundedRect(48, 244, w - 96, 68, 6, 6, 'F');
  doc.setFont('courier', 'bold');
  doc.setFontSize(12);
  doc.text('X(w) = Integral[-inf to +inf] x(t) * exp(-j*w*t) dt', 66, 282);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('2. Sampling Theorem (Nyquist-Shannon)', 48, 354);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11.5);
  const p2 = doc.splitTextToSize(
    'A bandlimited signal with maximum frequency f_max can be reconstructed exactly from uniformly spaced samples provided the sampling frequency satisfies f_s > 2 * f_max. Aliasing occurs whenever spectral replicas overlap below the Nyquist threshold.',
    w - 96
  );
  doc.text(p2, 48, 380);

  doc.setDrawColor(160, 166, 180);
  doc.rect(48, 456, w - 96, 220);
  doc.setFontSize(10);
  doc.setTextColor(110, 116, 128);
  doc.text('Margin Annotation & Sketch Area — Use Pen, Highlighter, or Sticky Notes here.', 64, 480);

  // Page 2
  doc.addPage();
  doc.setFillColor(248, 249, 251);
  doc.rect(0, 0, w, 842, 'F');
  doc.setTextColor(22, 24, 29);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('3. Discrete Fourier Transform & FFT Complexity', 48, 72);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11.5);
  const p3 = doc.splitTextToSize(
    'Direct evaluation of an N-point DFT requires O(N^2) complex multiply-accumulate operations. By recursively splitting the sequence into even and odd indexed subsequences (Cooley-Tukey radix-2), computational complexity drops to O(N log2 N).',
    w - 96
  );
  doc.text(p3, 48, 106);

  doc.setDrawColor(200, 204, 214);
  doc.line(48, 185, w - 48, 185);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('Key Properties Checklist', 48, 220);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  const bullets = [
    '- Linearity: a*x1(t) + b*x2(t)  <->  a*X1(w) + b*X2(w)',
    '- Time Shifting: x(t - t0)  <->  exp(-j*w*t0) * X(w)',
    '- Parseval Energy Conservation: Total energy in time equals energy in frequency',
    '- Windowing: Spectral leakage decreases with tapered Hann or Hamming windows',
  ];
  bullets.forEach((b, idx) => {
    doc.text(b, 56, 252 + idx * 28);
  });

  return doc.output('arraybuffer');
}

export async function buildDocumentPdfBlob(options: {
  doc: InkDocument;
  pageIndices?: number[];
  scaleFactor?: number;
  includeBackground?: boolean;
  pdfBytes?: ArrayBuffer | null;
}): Promise<Blob> {
  const {
    doc,
    pageIndices = doc.pages.map((_, idx) => idx),
    scaleFactor = 2,
    includeBackground = true,
    pdfBytes,
  } = options;

  let pdfProxy: pdfjsLib.PDFDocumentProxy | null = null;
  if (doc.kind === 'pdf' && pdfBytes) {
    pdfProxy = await loadPdfDocument(pdfBytes);
  }

  // Handle Mind Map export cleanly on a landscape A4 sheet
  if (doc.kind === 'mindmap' || doc.pages.length === 0) {
    const outPdf = new jsPDF({
      orientation: 'landscape',
      unit: 'px',
      format: [1120, 790],
      hotfixes: ['px_scaling'],
    });
    outPdf.setFillColor(255, 255, 255);
    outPdf.rect(0, 0, 1120, 790, 'F');
    outPdf.setTextColor(15, 23, 42);
    outPdf.setFont('helvetica', 'bold');
    outPdf.setFontSize(22);
    outPdf.text(doc.title, 48, 56);
    if (doc.mindMapData) {
      doc.mindMapData.edges.forEach((edge) => {
        const from = doc.mindMapData?.nodes.find((n) => n.id === edge.fromId);
        const to = doc.mindMapData?.nodes.find((n) => n.id === edge.toId);
        if (from && to) {
          outPdf.setDrawColor(148, 163, 184);
          outPdf.line(from.x + 80, from.y + 40, to.x + 80, to.y + 40);
        }
      });
      doc.mindMapData.nodes.forEach((node) => {
        outPdf.setFillColor(238, 242, 255);
        outPdf.setDrawColor(79, 110, 247);
        outPdf.roundedRect(node.x, node.y + 18, 160, 44, 8, 8, 'FD');
        outPdf.setTextColor(15, 23, 42);
        outPdf.setFontSize(11);
        outPdf.text(node.text.slice(0, 28), node.x + 12, node.y + 44);
      });
    }
    return outPdf.output('blob');
  }

  const targetPages = pageIndices
    .map((idx) => doc.pages[idx])
    .filter((p): p is NotebookPage => Boolean(p));

  const firstDims = getPaperDimensions(targetPages[0].paper.size, targetPages[0].paper.orientation);
  const outPdf = new jsPDF({
    orientation: firstDims.width > firstDims.height ? 'landscape' : 'portrait',
    unit: 'px',
    format: [firstDims.width, firstDims.height],
    hotfixes: ['px_scaling'],
  });

  for (let i = 0; i < pageIndices.length; i++) {
    const idx = pageIndices[i];
    const page = doc.pages[idx];
    if (!page) continue;
    const dims = getPaperDimensions(page.paper.size, page.paper.orientation);
    if (i > 0) {
      outPdf.addPage([dims.width, dims.height], dims.width > dims.height ? 'landscape' : 'portrait');
    }

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(dims.width * scaleFactor);
    canvas.height = Math.round(dims.height * scaleFactor);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.scale(scaleFactor, scaleFactor);
      let pdfBg: HTMLCanvasElement | null = null;
      if (pdfProxy && idx + 1 <= pdfProxy.numPages) {
        pdfBg = await renderPdfPageToOffscreenCanvas(pdfProxy, idx + 1, dims.width, dims.height);
      }
      if (!includeBackground && !pdfBg) {
        const transparentPage: NotebookPage = {
          ...page,
          paper: { ...page.paper, template: 'blank', backgroundColor: '#FFFFFF' },
        };
        renderFullPageToCanvas(ctx, transparentPage);
      } else {
        renderFullPageToCanvas(ctx, page, { pdfBackgroundCanvas: pdfBg });
      }
      const imgData = canvas.toDataURL('image/jpeg', 0.92);
      outPdf.addImage(imgData, 'JPEG', 0, 0, dims.width, dims.height);
    }
  }

  return outPdf.output('blob');
}

export async function exportDocumentPages(options: {
  doc: InkDocument;
  format: 'pdf' | 'png' | 'jpeg' | 'json';
  pageIndices: number[];
  scaleFactor: number;
  includeBackground: boolean;
  pdfBytes?: ArrayBuffer | null;
}): Promise<void> {
  const { doc, format, pageIndices, scaleFactor, includeBackground, pdfBytes } = options;
  const safeTitle = (doc.title || 'pratiks-ink-note').replace(/[^a-z0-9-_ ]/gi, '').trim() || 'note';

  if (format === 'json') {
    const blob = new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' });
    triggerDownload(blob, `${safeTitle}.pratikink.json`);
    return;
  }

  if (format === 'pdf') {
    const pdfBlob = await buildDocumentPdfBlob({
      doc,
      pageIndices,
      scaleFactor,
      includeBackground,
      pdfBytes,
    });
    triggerDownload(pdfBlob, `${safeTitle}.pdf`);
    return;
  }

  let pdfProxy: pdfjsLib.PDFDocumentProxy | null = null;
  if (doc.kind === 'pdf' && pdfBytes) {
    pdfProxy = await loadPdfDocument(pdfBytes);
  }

  const targetPages = pageIndices
    .map((idx) => doc.pages[idx])
    .filter((p): p is NotebookPage => Boolean(p));

  if (targetPages.length === 0) return;

  const mime = format === 'png' ? 'image/png' : 'image/jpeg';
  const ext = format === 'png' ? 'png' : 'jpg';
  for (let i = 0; i < pageIndices.length; i++) {
    const idx = pageIndices[i];
    const page = doc.pages[idx];
    if (!page) continue;
    const dims = getPaperDimensions(page.paper.size, page.paper.orientation);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(dims.width * scaleFactor);
    canvas.height = Math.round(dims.height * scaleFactor);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.scale(scaleFactor, scaleFactor);
      let pdfBg: HTMLCanvasElement | null = null;
      if (pdfProxy && idx + 1 <= pdfProxy.numPages) {
        pdfBg = await renderPdfPageToOffscreenCanvas(pdfProxy, idx + 1, dims.width, dims.height);
      }
      if (!includeBackground && !pdfBg) {
        const transparentPage: NotebookPage = {
          ...page,
          paper: { ...page.paper, template: 'blank', backgroundColor: '#FFFFFF' },
        };
        renderFullPageToCanvas(ctx, transparentPage);
      } else {
        renderFullPageToCanvas(ctx, page, { pdfBackgroundCanvas: pdfBg });
      }
    }
    const dataUrl = canvas.toDataURL(mime, 0.94);
    const suffix = pageIndices.length > 1 ? `-page-${idx + 1}` : '';
    triggerDataUrlDownload(dataUrl, `${safeTitle}${suffix}.${ext}`);
  }
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  triggerDataUrlDownload(url, filename);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function triggerDataUrlDownload(url: string, filename: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
