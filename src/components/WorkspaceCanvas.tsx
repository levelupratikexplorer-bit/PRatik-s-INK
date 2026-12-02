import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type * as pdfjsLib from 'pdfjs-dist';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowLeft,
  Bold,
  Bookmark,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ClipboardPaste,
  CloudUpload,
  Columns2,
  Copy,
  Download,
  Eraser,
  FilePlus2,
  FlipHorizontal,
  Grid,
  Hand,
  Highlighter,
  Image as ImageIcon,
  Italic,
  Lasso,
  Layers,
  LayoutGrid,
  List,
  ListOrdered,
  Lock,
  Maximize2,
  Mic,
  Minimize2,
  Moon,
  MoreHorizontal,
  MoveDown,
  MoveUp,
  PaintBucket,
  PenTool,
  Pencil,
  Plus,
  Redo2,
  RotateCw,
  Ruler as RulerIcon,
  ScanText,
  Search,
  Shapes,
  Sparkles,
  Square,
  Star,
  StickyNote,
  Strikethrough,
  Table as TableIcon,
  Trash2,
  Type as TypeIcon,
  Underline,
  Undo2,
  Unlock,
  Video,
  Wand2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  AppSettings,
  AudioRecordingItem,
  CanvasImageItem,
  CanvasShape,
  CanvasTextBox,
  EraserMode,
  FlashcardDeck,
  InkDocument,
  InkStroke,
  LassoMode,
  NotebookPage,
  PageTemplateId,
  PenPreset,
  PenStyle,
  SelectionState,
  ShapeKind,
  StrokePoint,
  TableItem,
  TapeItem,
  ToolType,
} from '../types/ink';
import {
  computeSelectionBounds,
  detectAndSnapShape,
  pointInPolygon,
  renderFullPageToCanvas,
  snapPointToRuler,
  strokeIntersectsPoint,
} from '../lib/inkRenderer';
import {
  PAPER_BACKGROUNDS,
  TEMPLATE_CATALOG,
  drawPaperTemplate,
  getPaperDimensions,
} from '../lib/paperTemplates';
import {
  extractPdfAllPagesText,
  loadPdfDocument,
  renderPdfPageToOffscreenCanvas,
} from '../lib/pdfUtils';
import { createDocId, createPageId, getPdfBytes, makeBlankPage } from '../lib/db';
import { ImageCropModal } from './ImageCropModal';
import { ExportModal } from './ExportModal';
import { AiAssistantDrawer } from './AiAssistantDrawer';
import { MindMapCanvas } from './MindMapCanvas';

export interface SharedClipboardPayload {
  strokes: InkStroke[];
  shapes: CanvasShape[];
  textBoxes: CanvasTextBox[];
  images: CanvasImageItem[];
  tapes: TapeItem[];
  tables: TableItem[];
}

interface WorkspaceCanvasProps {
  doc: InkDocument;
  settings: AppSettings;
  onUpdateDoc: (updated: InkDocument) => void;
  onUpdateSettings?: (next: AppSettings) => void;
  onBack: () => void;
  onNotify: (msg: string) => void;
  embedded?: boolean;
  paneLabel?: string;
  onOpenSplitScreen?: () => void;
  sharedClipboard?: SharedClipboardPayload | null;
  onCopyClipboard?: (payload: SharedClipboardPayload) => void;
  onSaveFlashcardDeck?: (deck: FlashcardDeck) => void;
  onCreateMindMapDoc?: (mindMapDoc: InkDocument) => void;
  onSaveRecording?: (rec: AudioRecordingItem) => void;
  onSaveToGoogleDrive?: (doc: InkDocument) => void;
  onManageDocPassword?: (doc: InkDocument) => void;
}

const PEN_COLORS = [
  '#0F172A',
  '#EF4444',
  '#4F6EF7',
  '#0EA5E9',
  '#10B981',
  '#F59E0B',
  '#8B5CF6',
  '#FFFFFF',
];

const HIGHLIGHTER_COLORS = ['#FACC15', '#4ADE80', '#38BDF8', '#FB7185', '#B7A3FF'];

const PEN_STYLES: { id: PenStyle; label: string }[] = [
  { id: 'ballpoint', label: 'Ballpoint' },
  { id: 'fountain', label: 'Fountain' },
  { id: 'fineliner', label: 'Fineliner' },
  { id: 'brush', label: 'Brush' },
  { id: 'calligraphy', label: 'Calligraphy' },
  { id: 'pencil', label: 'Graphite' },
  { id: 'mechanical', label: 'Mechanical' },
  { id: 'marker', label: 'Marker' },
];

const SHAPE_KINDS: { id: ShapeKind; label: string }[] = [
  { id: 'line', label: 'Line' },
  { id: 'arrow', label: 'Arrow' },
  { id: 'double-arrow', label: '2-Way' },
  { id: 'rect', label: 'Rect' },
  { id: 'rounded-rect', label: 'Rounded' },
  { id: 'circle', label: 'Circle' },
  { id: 'triangle', label: 'Triangle' },
  { id: 'star', label: 'Star' },
  { id: 'speech-bubble', label: 'Bubble' },
  { id: 'callout', label: 'Callout' },
  { id: 'cloud', label: 'Cloud' },
  { id: 'freeform', label: 'Polygon' },
];

const EMPTY_SELECTION = {
  strokeIds: [] as string[],
  shapeIds: [] as string[],
  textBoxIds: [] as string[],
  imageIds: [] as string[],
  tapeIds: [] as string[],
  tableIds: [] as string[],
};

export const WorkspaceCanvas: React.FC<WorkspaceCanvasProps> = (props) => {
  if (props.doc.kind === 'mindmap') {
    return (
      <MindMapCanvas
        doc={props.doc}
        onUpdateDoc={props.onUpdateDoc}
        onBack={props.onBack}
        onNotify={props.onNotify}
        embedded={props.embedded}
      />
    );
  }
  return <WorkspaceEditorCanvas {...props} />;
};

const WorkspaceEditorCanvas: React.FC<WorkspaceCanvasProps> = ({
  doc,
  settings,
  onUpdateDoc,
  onUpdateSettings,
  onBack,
  onNotify,
  embedded = false,
  onOpenSplitScreen,
  sharedClipboard,
  onCopyClipboard,
  onSaveFlashcardDeck,
  onCreateMindMapDoc,
  onSaveRecording,
  onSaveToGoogleDrive,
  onManageDocPassword,
}) => {
  const [currentPageIdx, setCurrentPageIdx] = useState(doc.lastPageIdx || 0);
  const [activeTool, setActiveTool] = useState<ToolType>(settings.defaultTool);
  const [penStyle, setPenStyle] = useState<PenStyle>('fountain');
  const [penColor, setPenColor] = useState(settings.defaultColor);
  const [penWidth, setPenWidth] = useState(settings.defaultThickness);
  const [pencilOpacity, setPencilOpacity] = useState(0.76);
  const [highlighterColor, setHighlighterColor] = useState('#FACC15');
  const [highlighterWidth, setHighlighterWidth] = useState(18);
  const [highlighterStraight, setHighlighterStraight] = useState(false);
  const [eraserMode, setEraserMode] = useState<EraserMode>('stroke');
  const [eraserSize, setEraserSize] = useState(18);
  const [lassoMode, setLassoMode] = useState<LassoMode>('freeform');
  const [shapeKind, setShapeKind] = useState<ShapeKind>('rect');
  const [shapeFillOpacity, setShapeFillOpacity] = useState(0.12);
  const [tapeColor, setTapeColor] = useState('#F59E0B');
  const [tapePattern, setTapePattern] = useState<'solid' | 'striped' | 'dots'>('striped');
  const [tableRows, setTableRows] = useState(3);
  const [tableCols, setTableCols] = useState(3);
  const [pressureEnabled, setPressureEnabled] = useState(settings.pressureSensitivity);
  const [palmRejection, setPalmRejection] = useState(settings.palmRejection);
  const [autoShapeSnap, setAutoShapeSnap] = useState(settings.autoShapeSnap);
  const [readOnlyMode, setReadOnlyMode] = useState(false);

  // Top floating pill collapse & panels
  const [toolbarCollapsed, setToolbarCollapsed] = useState(false);
  const [showLeftQuickDock, setShowLeftQuickDock] = useState(!embedded);
  const [showToolConfig, setShowToolConfig] = useState(false);
  const [showPaperPanel, setShowPaperPanel] = useState(false);
  const [showThumbnails, setShowThumbnails] = useState(false);
  const [thumbnailFilter, setThumbnailFilter] = useState<'all' | 'bookmarked'>('all');
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showSearchBar, setShowSearchBar] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [distractionFree, setDistractionFree] = useState(false);
  const [showImageModal, setShowImageModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showAiDrawer, setShowAiDrawer] = useState(false);
  const [showPdfOutline, setShowPdfOutline] = useState(false);
  const [pdfOutline, setPdfOutline] = useState<Array<{ title: string; pageIndex: number }>>([]);

  // View mode & PDF reading theme
  const viewMode = doc.viewMode || 'single';
  const readingTheme = doc.readingTheme || 'normal';

  // Ruler overlay
  const [rulerEnabled, setRulerEnabled] = useState(false);
  const [ruler, setRuler] = useState<{ x: number; y: number; angleDeg: number; length: number }>({
    x: 380,
    y: 420,
    angleDeg: 0,
    length: 460,
  });
  const draggingRulerRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);

  // Laser trail
  const laserPointsRef = useRef<{ x: number; y: number; t: number }[]>([]);

  // Zoom Writing Box state
  const [zoomBoxEnabled, setZoomBoxEnabled] = useState(false);
  const [zoomBoxRect, setZoomBoxRect] = useState<{ x: number; y: number; width: number; height: number }>({
    x: 70,
    y: 180,
    width: 320,
    height: 110,
  });
  const zoomLoupeCanvasRef = useRef<HTMLCanvasElement>(null);
  const loupeStrokeRef = useRef<InkStroke | null>(null);
  const loupeDrawingRef = useRef(false);

  // Active Table Cell editor
  const [editingCell, setEditingCell] = useState<{
    tableId: string;
    row: number;
    col: number;
  } | null>(null);

  // In-Note Audio Recorder
  const [showAudioBar, setShowAudioBar] = useState(false);
  const [isRecordingAudio, setIsRecordingAudio] = useState(false);
  const [audioSeconds, setAudioSeconds] = useState(0);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioTimerRef = useRef<number | null>(null);

  // Video Learning Split Player
  const [showVideoPanel, setShowVideoPanel] = useState(false);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  // OCR Modal
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrResult, setOcrResult] = useState<{
    recognizedText: string;
    mathExpressions: string[];
    summary: string;
  } | null>(null);
  const [ocrError, setOcrError] = useState<string | null>(null);

  // Zoom & Pan viewport
  const [zoom, setZoom] = useState(settings.defaultZoom || 0.85);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [spacePressed, setSpacePressed] = useState(false);

  // History per page
  const [historyMap, setHistoryMap] = useState<
    Record<string, { past: NotebookPage[]; future: NotebookPage[] }>
  >({});

  // Canvas & Drawing refs
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const activeStrokeRef = useRef<InkStroke | null>(null);
  const activeShapeRef = useRef<CanvasShape | null>(null);
  const activeTapeRef = useRef<TapeItem | null>(null);
  const lassoPointsRef = useRef<{ x: number; y: number }[]>([]);
  const lassoRectStartRef = useRef<{ x: number; y: number } | null>(null);
  const lassoRectRef = useRef<{ x: number; y: number; width: number; height: number } | null>(null);
  const isPointerDownRef = useRef(false);
  const panStartRef = useRef<{ clientX: number; clientY: number; panX: number; panY: number } | null>(null);

  // Selection & inline text editing
  const [selection, setSelection] = useState<SelectionState | null>(null);
  const dragModeRef = useRef<'move' | 'resize' | 'rotate' | null>(null);
  const dragOriginRef = useRef<{
    x: number;
    y: number;
    bounds: { x: number; y: number; width: number; height: number };
    snapshotPage: NotebookPage;
  } | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);

  // PDF Engine state
  const [pdfBytes, setPdfBytes] = useState<ArrayBuffer | null>(null);
  const [pdfProxy, setPdfProxy] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pdfTextPages, setPdfTextPages] = useState<string[]>([]);
  const pdfCacheRef = useRef<Map<number, HTMLCanvasElement>>(new Map());
  const [pdfVersionTick, setPdfVersionTick] = useState(0);

  // Title editing & save label
  const [editingTitle, setEditingTitle] = useState(doc.title);
  const [saveLabel, setSaveLabel] = useState<'Saved' | 'Saving...'>('Saved');

  const safePageIdx = Math.min(currentPageIdx, Math.max(0, doc.pages.length - 1));
  const currentPage = doc.pages[safePageIdx] || doc.pages[0];
  const dims = useMemo(
    () => getPaperDimensions(currentPage.paper.size, currentPage.paper.orientation),
    [currentPage.paper.size, currentPage.paper.orientation]
  );

  useEffect(() => {
    setEditingTitle(doc.title);
  }, [doc.id, doc.title]);

  const fitToScreen = useCallback(
    (mode: 'page' | 'width' = 'page') => {
      const vp = viewportRef.current;
      if (!vp) return;
      const rect = vp.getBoundingClientRect();
      const padX = embedded ? 36 : window.innerWidth < 768 ? 24 : 110;
      const padY = embedded ? 120 : 140;
      const scaleW = (rect.width - padX) / dims.width;
      const scaleH = (rect.height - padY) / dims.height;
      const nextZoom =
        mode === 'width'
          ? Math.max(0.35, Math.min(2.0, scaleW))
          : Math.max(0.28, Math.min(1.4, Math.min(scaleW, scaleH)));
      setZoom(Number(nextZoom.toFixed(2)));
      setPan({ x: 0, y: 0 });
    },
    [dims.width, dims.height, embedded]
  );

  useEffect(() => {
    fitToScreen('page');
  }, [doc.id, fitToScreen]);

  // Load PDF binary + outline
  useEffect(() => {
    let cancelled = false;
    pdfCacheRef.current.clear();
    setPdfProxy(null);
    setPdfBytes(null);
    setPdfTextPages([]);
    setPdfOutline([]);

    if (doc.kind === 'pdf' && doc.pdfDataKey) {
      getPdfBytes(doc.pdfDataKey).then(async (bytes) => {
        if (cancelled || !bytes) return;
        setPdfBytes(bytes);
        try {
          const proxy = await loadPdfDocument(bytes);
          if (cancelled) return;
          setPdfProxy(proxy);
          const texts = await extractPdfAllPagesText(bytes);
          if (!cancelled) setPdfTextPages(texts);

          // Load PDF Outline / Table of Contents
          try {
            const rawOutline = await proxy.getOutline();
            if (rawOutline && !cancelled) {
              const items: Array<{ title: string; pageIndex: number }> = [];
              const flatten = async (nodes: typeof rawOutline) => {
                for (const node of nodes) {
                  let pageIndex = 0;
                  if (Array.isArray(node.dest)) {
                    try {
                      pageIndex = await proxy.getPageIndex(node.dest[0]);
                    } catch {
                      pageIndex = 0;
                    }
                  }
                  items.push({ title: node.title || 'Section', pageIndex });
                  if (node.items && node.items.length > 0) {
                    await flatten(node.items);
                  }
                }
              };
              await flatten(rawOutline);
              if (!cancelled) setPdfOutline(items.slice(0, 80));
            }
          } catch {
            // Outline optional
          }
        } catch {
          onNotify('Unable to render PDF binary.');
        }
      });
    }
    return () => {
      cancelled = true;
    };
  }, [doc.id, doc.kind, doc.pdfDataKey, onNotify]);

  // Render active PDF page (and spread neighbor if double mode)
  useEffect(() => {
    if (!pdfProxy || doc.kind !== 'pdf') return;
    const targets = viewMode === 'double' ? [safePageIdx + 1, safePageIdx + 2] : [safePageIdx + 1];
    let cancelled = false;
    for (const pageNum of targets) {
      if (pageNum > pdfProxy.numPages || pdfCacheRef.current.has(pageNum)) continue;
      renderPdfPageToOffscreenCanvas(pdfProxy, pageNum, dims.width, dims.height).then((c) => {
        if (cancelled) return;
        pdfCacheRef.current.set(pageNum, c);
        setPdfVersionTick((t) => t + 1);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [pdfProxy, doc.kind, safePageIdx, dims.width, dims.height, viewMode]);

  const commitPageChange = useCallback(
    (nextPage: NotebookPage, recordUndo = true) => {
      setSaveLabel('Saving...');
      if (recordUndo) {
        setHistoryMap((prev) => {
          const cur = prev[currentPage.id] || { past: [], future: [] };
          return {
            ...prev,
            [currentPage.id]: {
              past: [...cur.past.slice(-39), structuredClone(currentPage)],
              future: [],
            },
          };
        });
      }
      const nextPages = doc.pages.map((p, idx) =>
        idx === safePageIdx ? { ...nextPage, updatedAt: Date.now() } : p
      );
      onUpdateDoc({
        ...doc,
        pages: nextPages,
        lastPageIdx: safePageIdx,
        updatedAt: Date.now(),
      });
      setTimeout(() => setSaveLabel('Saved'), 200);
    },
    [currentPage, doc, onUpdateDoc, safePageIdx]
  );

  const handleUndo = useCallback(() => {
    const h = historyMap[currentPage.id];
    if (!h || h.past.length === 0) return;
    const previous = h.past[h.past.length - 1];
    setHistoryMap((prev) => ({
      ...prev,
      [currentPage.id]: {
        past: h.past.slice(0, -1),
        future: [structuredClone(currentPage), ...h.future.slice(0, 39)],
      },
    }));
    const nextPages = doc.pages.map((p, idx) => (idx === safePageIdx ? previous : p));
    onUpdateDoc({ ...doc, pages: nextPages, updatedAt: Date.now() });
    setSelection(null);
  }, [currentPage, doc, historyMap, onUpdateDoc, safePageIdx]);

  const handleRedo = useCallback(() => {
    const h = historyMap[currentPage.id];
    if (!h || h.future.length === 0) return;
    const next = h.future[0];
    setHistoryMap((prev) => ({
      ...prev,
      [currentPage.id]: {
        past: [...h.past, structuredClone(currentPage)],
        future: h.future.slice(1),
      },
    }));
    const nextPages = doc.pages.map((p, idx) => (idx === safePageIdx ? next : p));
    onUpdateDoc({ ...doc, pages: nextPages, updatedAt: Date.now() });
    setSelection(null);
  }, [currentPage, doc, historyMap, onUpdateDoc, safePageIdx]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (editingTextId || editingCell) return;
      const tag = document.activeElement?.tagName;
      if (e.code === 'Space' && tag !== 'INPUT' && tag !== 'TEXTAREA') {
        e.preventDefault();
        setSpacePressed(true);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selection && tag !== 'INPUT' && tag !== 'TEXTAREA') {
        e.preventDefault();
        deleteSelectedItems();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  });

  // Main canvas redraw
  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(dims.width * dpr);
    const targetH = Math.round(dims.height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.scale(dpr, dpr);

    const pdfBg = doc.kind === 'pdf' ? pdfCacheRef.current.get(safePageIdx + 1) || null : null;

    renderFullPageToCanvas(ctx, currentPage, {
      pdfBackgroundCanvas: pdfBg,
      readingTheme,
      activeStroke: activeStrokeRef.current,
      activeShape: activeShapeRef.current,
      lassoPoints: lassoPointsRef.current,
      lassoRect: lassoRectRef.current,
      selection,
      editingTextId,
      laserPoints: laserPointsRef.current,
      ruler: rulerEnabled ? ruler : null,
      zoomBoxRect: zoomBoxEnabled ? zoomBoxRect : null,
      onImageLoaded: () => redrawCanvas(),
    });

    if (activeTapeRef.current) {
      // Preview drag-to-place tape
      ctx.save();
      ctx.globalAlpha = 0.65;
      ctx.fillStyle = activeTapeRef.current.color;
      ctx.fillRect(
        activeTapeRef.current.x,
        activeTapeRef.current.y,
        activeTapeRef.current.width,
        activeTapeRef.current.height
      );
      ctx.restore();
    }

    ctx.restore();
  }, [
    currentPage,
    dims.width,
    dims.height,
    doc.kind,
    editingTextId,
    safePageIdx,
    selection,
    pdfVersionTick,
    readingTheme,
    rulerEnabled,
    ruler,
    zoomBoxEnabled,
    zoomBoxRect,
  ]);

  useEffect(() => {
    redrawCanvas();
  }, [redrawCanvas]);

  // Laser decay animation loop while active laser trail exists
  useEffect(() => {
    if (activeTool !== 'laser') return;
    const id = window.setInterval(() => {
      const now = Date.now();
      if (laserPointsRef.current.length > 0) {
        laserPointsRef.current = laserPointsRef.current.filter((p) => now - p.t < 900);
        redrawCanvas();
      }
    }, 60);
    return () => clearInterval(id);
  }, [activeTool, redrawCanvas]);

  // Zoom Writing Box Loupe canvas sync
  const redrawZoomLoupe = useCallback(() => {
    if (!zoomBoxEnabled) return;
    const loupe = zoomLoupeCanvasRef.current;
    if (!loupe) return;
    const ctx = loupe.getContext('2d');
    if (!ctx) return;
    const w = loupe.width;
    const h = loupe.height;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    const scaleX = w / zoomBoxRect.width;
    const scaleY = h / zoomBoxRect.height;
    const sc = Math.min(scaleX, scaleY);
    ctx.scale(sc, sc);
    ctx.translate(-zoomBoxRect.x, -zoomBoxRect.y);
    const pdfBg = doc.kind === 'pdf' ? pdfCacheRef.current.get(safePageIdx + 1) || null : null;
    renderFullPageToCanvas(ctx, currentPage, {
      pdfBackgroundCanvas: pdfBg,
      readingTheme,
      activeStroke: loupeStrokeRef.current,
    });
    ctx.restore();
  }, [zoomBoxEnabled, zoomBoxRect, currentPage, doc.kind, safePageIdx, readingTheme]);

  useEffect(() => {
    redrawZoomLoupe();
  }, [redrawZoomLoupe]);

  const toPageCoords = (clientX: number, clientY: number): { x: number; y: number } => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * dims.width,
      y: ((clientY - rect.top) / rect.height) * dims.height,
    };
  };

  const selectObjectAtPoint = (pt: { x: number; y: number }): SelectionState | null => {
    for (let i = (currentPage.tapes || []).length - 1; i >= 0; i--) {
      const tp = currentPage.tapes![i];
      if (!tp.locked && pt.x >= tp.x && pt.x <= tp.x + tp.width && pt.y >= tp.y && pt.y <= tp.y + tp.height) {
        const sel = { ...EMPTY_SELECTION, tapeIds: [tp.id] };
        return { ...sel, bounds: computeSelectionBounds(currentPage, sel) };
      }
    }
    for (let i = (currentPage.tables || []).length - 1; i >= 0; i--) {
      const tbl = currentPage.tables![i];
      if (!tbl.locked && pt.x >= tbl.x && pt.x <= tbl.x + tbl.width && pt.y >= tbl.y && pt.y <= tbl.y + tbl.height) {
        const sel = { ...EMPTY_SELECTION, tableIds: [tbl.id] };
        return { ...sel, bounds: computeSelectionBounds(currentPage, sel) };
      }
    }
    for (let i = currentPage.textBoxes.length - 1; i >= 0; i--) {
      const tb = currentPage.textBoxes[i];
      if (!tb.locked && pt.x >= tb.x && pt.x <= tb.x + tb.width && pt.y >= tb.y && pt.y <= tb.y + tb.height) {
        const sel = { ...EMPTY_SELECTION, textBoxIds: [tb.id] };
        return { ...sel, bounds: computeSelectionBounds(currentPage, sel) };
      }
    }
    for (let i = currentPage.images.length - 1; i >= 0; i--) {
      const im = currentPage.images[i];
      if (!im.locked && pt.x >= im.x && pt.x <= im.x + im.width && pt.y >= im.y && pt.y <= im.y + im.height) {
        const sel = { ...EMPTY_SELECTION, imageIds: [im.id] };
        return { ...sel, bounds: computeSelectionBounds(currentPage, sel) };
      }
    }
    for (let i = currentPage.shapes.length - 1; i >= 0; i--) {
      const sh = currentPage.shapes[i];
      const minX = Math.min(sh.x, sh.x + sh.width) - 8;
      const maxX = Math.max(sh.x, sh.x + sh.width) + 8;
      const minY = Math.min(sh.y, sh.y + sh.height) - 8;
      const maxY = Math.max(sh.y, sh.y + sh.height) + 8;
      if (!sh.locked && pt.x >= minX && pt.x <= maxX && pt.y >= minY && pt.y <= maxY) {
        const sel = { ...EMPTY_SELECTION, shapeIds: [sh.id] };
        return { ...sel, bounds: computeSelectionBounds(currentPage, sel) };
      }
    }
    return null;
  };

  const applyEraseAt = (pt: { x: number; y: number }) => {
    const canEraseStroke = (s: InkStroke) => {
      if (s.locked) return false;
      if (eraserMode === 'ink-only') return s.tool !== 'highlighter';
      if (eraserMode === 'highlighter-only') return s.tool === 'highlighter';
      return true;
    };

    if (eraserMode === 'stroke' || eraserMode === 'ink-only' || eraserMode === 'highlighter-only') {
      const remaining = currentPage.strokes.filter(
        (s) => !(canEraseStroke(s) && strokeIntersectsPoint(s, pt, eraserSize))
      );
      if (remaining.length !== currentPage.strokes.length) {
        commitPageChange({ ...currentPage, strokes: remaining });
      }
    } else {
      let changed = false;
      const nextStrokes: InkStroke[] = [];
      for (const stroke of currentPage.strokes) {
        if (stroke.locked || !strokeIntersectsPoint(stroke, pt, eraserSize)) {
          nextStrokes.push(stroke);
          continue;
        }
        changed = true;
        let segment: StrokePoint[] = [];
        for (const p of stroke.points) {
          if (Math.hypot(p.x - pt.x, p.y - pt.y) > eraserSize + stroke.width / 2) {
            segment.push(p);
          } else if (segment.length >= 2) {
            nextStrokes.push({ ...stroke, id: `${stroke.id}-${nextStrokes.length}`, points: segment });
            segment = [];
          } else {
            segment = [];
          }
        }
        if (segment.length >= 2) {
          nextStrokes.push({ ...stroke, id: `${stroke.id}-${nextStrokes.length}`, points: segment });
        }
      }
      if (changed) {
        commitPageChange({ ...currentPage, strokes: nextStrokes });
      }
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button === 1 || activeTool === 'pan' || spacePressed || readOnlyMode) {
      // Allow clicking tape even in pan/read-only mode for study recall
      const ptCheck = toPageCoords(e.clientX, e.clientY);
      const hitTape = (currentPage.tapes || []).find(
        (t) =>
          ptCheck.x >= t.x &&
          ptCheck.x <= t.x + t.width &&
          ptCheck.y >= t.y &&
          ptCheck.y <= t.y + t.height
      );
      if (hitTape && activeTool !== 'pan') {
        commitPageChange({
          ...currentPage,
          tapes: (currentPage.tapes || []).map((t) =>
            t.id === hitTape.id ? { ...t, revealed: !t.revealed } : t
          ),
        });
        return;
      }

      isPointerDownRef.current = true;
      panStartRef.current = {
        clientX: e.clientX,
        clientY: e.clientY,
        panX: pan.x,
        panY: pan.y,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    if (palmRejection && e.pointerType === 'touch' && ['pen', 'pencil', 'highlighter'].includes(activeTool)) {
      isPointerDownRef.current = true;
      panStartRef.current = {
        clientX: e.clientX,
        clientY: e.clientY,
        panX: pan.x,
        panY: pan.y,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    isPointerDownRef.current = true;
    const rawPt = toPageCoords(e.clientX, e.clientY);

    // Check ruler drag near ruler center if ruler visible
    if (rulerEnabled) {
      const distCenter = Math.hypot(rawPt.x - ruler.x, rawPt.y - ruler.y);
      if (distCenter <= 42) {
        draggingRulerRef.current = {
          startX: rawPt.x,
          startY: rawPt.y,
          origX: ruler.x,
          origY: ruler.y,
        };
        return;
      }
    }

    const pt =
      ['pen', 'pencil', 'highlighter'].includes(activeTool) && rulerEnabled
        ? snapPointToRuler(rawPt, ruler)
        : rawPt;

    if (activeTool === 'laser') {
      laserPointsRef.current = [{ x: rawPt.x, y: rawPt.y, t: Date.now() }];
      redrawCanvas();
      return;
    }

    // Active selection handles
    if (selection?.bounds) {
      const b = selection.bounds;
      const rotX = b.x + b.width / 2;
      const rotY = b.y - 24;
      if (Math.hypot(rawPt.x - rotX, rawPt.y - rotY) <= 15) {
        dragModeRef.current = 'rotate';
        dragOriginRef.current = {
          x: rawPt.x,
          y: rawPt.y,
          bounds: { ...b },
          snapshotPage: structuredClone(currentPage),
        };
        return;
      }
      const corners = [
        { x: b.x, y: b.y },
        { x: b.x + b.width, y: b.y },
        { x: b.x + b.width, y: b.y + b.height },
        { x: b.x, y: b.y + b.height },
      ];
      if (corners.some((c) => Math.hypot(rawPt.x - c.x, rawPt.y - c.y) <= 15)) {
        dragModeRef.current = 'resize';
        dragOriginRef.current = {
          x: rawPt.x,
          y: rawPt.y,
          bounds: { ...b },
          snapshotPage: structuredClone(currentPage),
        };
        return;
      }
      if (rawPt.x >= b.x && rawPt.x <= b.x + b.width && rawPt.y >= b.y && rawPt.y <= b.y + b.height) {
        dragModeRef.current = 'move';
        dragOriginRef.current = {
          x: rawPt.x,
          y: rawPt.y,
          bounds: { ...b },
          snapshotPage: structuredClone(currentPage),
        };
        return;
      }
      setSelection(null);
    }

    // Tape tool: tap existing tape toggles reveal; drag creates new tape strip
    if (activeTool === 'tape') {
      const hitTape = (currentPage.tapes || []).find(
        (t) => rawPt.x >= t.x && rawPt.x <= t.x + t.width && rawPt.y >= t.y && rawPt.y <= t.y + t.height
      );
      if (hitTape) {
        commitPageChange({
          ...currentPage,
          tapes: (currentPage.tapes || []).map((t) =>
            t.id === hitTape.id ? { ...t, revealed: !t.revealed } : t
          ),
        });
        isPointerDownRef.current = false;
        return;
      }
      activeTapeRef.current = {
        id: `tp-${Date.now()}`,
        x: rawPt.x,
        y: rawPt.y - 16,
        width: 24,
        height: 32,
        color: tapeColor,
        opacity: 0.94,
        pattern: tapePattern,
        rotation: 0,
        revealed: false,
        label: 'Tap to reveal',
      };
      redrawCanvas();
      return;
    }

    // Table tool: tap existing cell to edit, or place new table
    if (activeTool === 'table') {
      const hitTbl = (currentPage.tables || []).find(
        (t) => rawPt.x >= t.x && rawPt.x <= t.x + t.width && rawPt.y >= t.y && rawPt.y <= t.y + t.height
      );
      if (hitTbl) {
        const col = Math.min(
          hitTbl.cols - 1,
          Math.max(0, Math.floor(((rawPt.x - hitTbl.x) / hitTbl.width) * hitTbl.cols))
        );
        const row = Math.min(
          hitTbl.rows - 1,
          Math.max(0, Math.floor(((rawPt.y - hitTbl.y) / hitTbl.height) * hitTbl.rows))
        );
        setEditingCell({ tableId: hitTbl.id, row, col });
        isPointerDownRef.current = false;
        return;
      }
      const w = Math.min(480, Math.max(240, tableCols * 110));
      const h = Math.min(360, Math.max(120, tableRows * 42));
      const newTbl: TableItem = {
        id: `tbl-${Date.now()}`,
        x: Math.max(24, Math.min(dims.width - w - 24, rawPt.x - w / 2)),
        y: Math.max(24, Math.min(dims.height - h - 24, rawPt.y - 20)),
        width: w,
        height: h,
        rows: tableRows,
        cols: tableCols,
        borderColor: '#94A3B8',
        headerBg: 'rgba(79, 110, 247, 0.14)',
        cells: Array.from({ length: tableRows }, (_, r) =>
          Array.from({ length: tableCols }, (_, c) => ({
            text: r === 0 ? `Header ${c + 1}` : '',
            bold: r === 0,
          }))
        ),
      };
      commitPageChange({
        ...currentPage,
        tables: [...(currentPage.tables || []), newTbl],
      });
      setEditingCell({ tableId: newTbl.id, row: 0, col: 0 });
      isPointerDownRef.current = false;
      return;
    }

    if (activeTool === 'text' || activeTool === 'sticky') {
      const hitTb = currentPage.textBoxes.find(
        (tb) => rawPt.x >= tb.x && rawPt.x <= tb.x + tb.width && rawPt.y >= tb.y && rawPt.y <= tb.y + tb.height
      );
      if (hitTb) {
        setEditingTextId(hitTb.id);
        isPointerDownRef.current = false;
        return;
      }

      const isSticky = activeTool === 'sticky';
      const isLightPaper =
        currentPage.paper.backgroundColor === '#FFFFFF' ||
        currentPage.paper.backgroundColor === '#F7F5EF' ||
        currentPage.paper.backgroundColor === '#F8FAFC';

      const newBox: CanvasTextBox = {
        id: `tb-${Date.now()}`,
        x: Math.max(16, Math.min(dims.width - 230, rawPt.x - 10)),
        y: Math.max(16, Math.min(dims.height - 100, rawPt.y - 10)),
        width: isSticky ? 220 : 260,
        height: isSticky ? 120 : 80,
        text: isSticky ? 'Note: ' : '',
        fontSize: isSticky ? 14 : 16,
        color: isSticky ? '#1E293B' : isLightPaper ? '#0F172A' : '#F0F0F3',
        fontFamily: 'sans',
        rotation: 0,
        isStickyNote: isSticky,
        stickyColor: '#FEF08A',
        align: 'left',
      };
      commitPageChange({
        ...currentPage,
        textBoxes: [...currentPage.textBoxes, newBox],
      });
      setEditingTextId(newBox.id);
      isPointerDownRef.current = false;
      return;
    }

    if (activeTool === 'lasso') {
      const directHit = selectObjectAtPoint(rawPt);
      if (directHit) {
        setSelection(directHit);
        dragModeRef.current = 'move';
        dragOriginRef.current = {
          x: rawPt.x,
          y: rawPt.y,
          bounds: { ...directHit.bounds! },
          snapshotPage: structuredClone(currentPage),
        };
        return;
      }
      if (lassoMode === 'rectangle') {
        lassoRectStartRef.current = rawPt;
        lassoRectRef.current = { x: rawPt.x, y: rawPt.y, width: 1, height: 1 };
      } else {
        lassoPointsRef.current = [rawPt];
      }
      redrawCanvas();
      return;
    }

    if (activeTool === 'shape') {
      activeShapeRef.current = {
        id: `sh-${Date.now()}`,
        kind: shapeKind,
        x: rawPt.x,
        y: rawPt.y,
        width: 2,
        height: 2,
        strokeColor: penColor,
        fillColor: penColor,
        fillOpacity: shapeFillOpacity,
        strokeWidth: Math.max(1.5, penWidth),
        rotation: 0,
        points: shapeKind === 'freeform' ? [rawPt] : undefined,
      };
      redrawCanvas();
      return;
    }

    if (activeTool === 'eraser') {
      applyEraseAt(rawPt);
      return;
    }

    if (activeTool === 'pen' || activeTool === 'pencil' || activeTool === 'highlighter') {
      // Allow clicking tape even while writing if tapped squarely? No, dedicated tape/pan clicks handle that cleanly.
      const pressure = e.pressure && e.pressure > 0 ? e.pressure : 0.62;
      const strokePt: StrokePoint = { x: pt.x, y: pt.y, pressure, t: Date.now() };
      activeStrokeRef.current = {
        id: `st-${Date.now()}`,
        tool: activeTool,
        penStyle: activeTool === 'pencil' ? 'pencil' : activeTool === 'highlighter' ? 'marker' : penStyle,
        color: activeTool === 'highlighter' ? highlighterColor : penColor,
        width: activeTool === 'highlighter' ? highlighterWidth : penWidth,
        opacity:
          activeTool === 'highlighter'
            ? 0.36
            : activeTool === 'pencil'
              ? pencilOpacity
              : 1,
        points: [strokePt],
        pressureEnabled: activeTool === 'pen' && pressureEnabled,
      };
      redrawCanvas();
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isPointerDownRef.current) return;

    if (panStartRef.current) {
      const dx = e.clientX - panStartRef.current.clientX;
      const dy = e.clientY - panStartRef.current.clientY;
      setPan({ x: panStartRef.current.panX + dx, y: panStartRef.current.panY + dy });
      return;
    }

    const rawPt = toPageCoords(e.clientX, e.clientY);

    if (draggingRulerRef.current) {
      const dr = draggingRulerRef.current;
      setRuler((prev) => ({
        ...prev,
        x: dr.origX + (rawPt.x - dr.startX),
        y: dr.origY + (rawPt.y - dr.startY),
      }));
      return;
    }

    if (activeTool === 'laser') {
      laserPointsRef.current.push({ x: rawPt.x, y: rawPt.y, t: Date.now() });
      redrawCanvas();
      return;
    }

    if (activeTapeRef.current) {
      const startX = activeTapeRef.current.x;
      activeTapeRef.current = {
        ...activeTapeRef.current,
        width: Math.max(24, rawPt.x - startX),
      };
      redrawCanvas();
      return;
    }

    if (dragModeRef.current && dragOriginRef.current && selection) {
      const origin = dragOriginRef.current;
      const basePage = origin.snapshotPage;
      const dx = rawPt.x - origin.x;
      const dy = rawPt.y - origin.y;

      if (dragModeRef.current === 'move') {
        const movedPage: NotebookPage = {
          ...basePage,
          strokes: basePage.strokes.map((s) =>
            selection.strokeIds.includes(s.id)
              ? { ...s, points: s.points.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy })) }
              : s
          ),
          shapes: basePage.shapes.map((sh) =>
            selection.shapeIds.includes(sh.id)
              ? {
                  ...sh,
                  x: sh.x + dx,
                  y: sh.y + dy,
                  points: sh.points?.map((p) => ({ x: p.x + dx, y: p.y + dy })),
                }
              : sh
          ),
          textBoxes: basePage.textBoxes.map((tb) =>
            selection.textBoxIds.includes(tb.id) ? { ...tb, x: tb.x + dx, y: tb.y + dy } : tb
          ),
          images: basePage.images.map((im) =>
            selection.imageIds.includes(im.id) ? { ...im, x: im.x + dx, y: im.y + dy } : im
          ),
          tapes: (basePage.tapes || []).map((tp) =>
            selection.tapeIds.includes(tp.id) ? { ...tp, x: tp.x + dx, y: tp.y + dy } : tp
          ),
          tables: (basePage.tables || []).map((tbl) =>
            selection.tableIds.includes(tbl.id) ? { ...tbl, x: tbl.x + dx, y: tbl.y + dy } : tbl
          ),
        };
        setSelection({ ...selection, bounds: computeSelectionBounds(movedPage, selection) });
        onUpdateDoc({
          ...doc,
          pages: doc.pages.map((p, idx) => (idx === safePageIdx ? movedPage : p)),
        });
      } else if (dragModeRef.current === 'resize') {
        const b = origin.bounds;
        const scaleX = Math.max(0.25, (b.width + dx) / Math.max(10, b.width));
        const scaleY = Math.max(0.25, (b.height + dy) / Math.max(10, b.height));
        const resizedPage: NotebookPage = {
          ...basePage,
          strokes: basePage.strokes.map((s) =>
            selection.strokeIds.includes(s.id)
              ? {
                  ...s,
                  points: s.points.map((p) => ({
                    ...p,
                    x: b.x + (p.x - b.x) * scaleX,
                    y: b.y + (p.y - b.y) * scaleY,
                  })),
                }
              : s
          ),
          shapes: basePage.shapes.map((sh) =>
            selection.shapeIds.includes(sh.id)
              ? {
                  ...sh,
                  x: b.x + (sh.x - b.x) * scaleX,
                  y: b.y + (sh.y - b.y) * scaleY,
                  width: sh.width * scaleX,
                  height: sh.height * scaleY,
                }
              : sh
          ),
          textBoxes: basePage.textBoxes.map((tb) =>
            selection.textBoxIds.includes(tb.id)
              ? {
                  ...tb,
                  x: b.x + (tb.x - b.x) * scaleX,
                  y: b.y + (tb.y - b.y) * scaleY,
                  width: Math.max(60, tb.width * scaleX),
                  height: Math.max(36, tb.height * scaleY),
                }
              : tb
          ),
          images: basePage.images.map((im) =>
            selection.imageIds.includes(im.id)
              ? {
                  ...im,
                  x: b.x + (im.x - b.x) * scaleX,
                  y: b.y + (im.y - b.y) * scaleY,
                  width: Math.max(40, im.width * scaleX),
                  height: Math.max(40, im.height * scaleY),
                }
              : im
          ),
          tapes: (basePage.tapes || []).map((tp) =>
            selection.tapeIds.includes(tp.id)
              ? {
                  ...tp,
                  x: b.x + (tp.x - b.x) * scaleX,
                  y: b.y + (tp.y - b.y) * scaleY,
                  width: Math.max(40, tp.width * scaleX),
                  height: Math.max(20, tp.height * scaleY),
                }
              : tp
          ),
          tables: (basePage.tables || []).map((tbl) =>
            selection.tableIds.includes(tbl.id)
              ? {
                  ...tbl,
                  x: b.x + (tbl.x - b.x) * scaleX,
                  y: b.y + (tbl.y - b.y) * scaleY,
                  width: Math.max(120, tbl.width * scaleX),
                  height: Math.max(60, tbl.height * scaleY),
                }
              : tbl
          ),
        };
        setSelection({ ...selection, bounds: computeSelectionBounds(resizedPage, selection) });
        onUpdateDoc({
          ...doc,
          pages: doc.pages.map((p, idx) => (idx === safePageIdx ? resizedPage : p)),
        });
      } else if (dragModeRef.current === 'rotate') {
        const b = origin.bounds;
        const cx = b.x + b.width / 2;
        const cy = b.y + b.height / 2;
        const angleDeg = Math.round(((Math.atan2(rawPt.y - cy, rawPt.x - cx) + Math.PI / 2) * 180) / Math.PI);
        const rotatedPage: NotebookPage = {
          ...basePage,
          shapes: basePage.shapes.map((sh) =>
            selection.shapeIds.includes(sh.id) ? { ...sh, rotation: angleDeg } : sh
          ),
          textBoxes: basePage.textBoxes.map((tb) =>
            selection.textBoxIds.includes(tb.id) ? { ...tb, rotation: angleDeg } : tb
          ),
          images: basePage.images.map((im) =>
            selection.imageIds.includes(im.id) ? { ...im, rotation: angleDeg } : im
          ),
          tapes: (basePage.tapes || []).map((tp) =>
            selection.tapeIds.includes(tp.id) ? { ...tp, rotation: angleDeg } : tp
          ),
        };
        onUpdateDoc({
          ...doc,
          pages: doc.pages.map((p, idx) => (idx === safePageIdx ? rotatedPage : p)),
        });
      }
      return;
    }

    if (activeTool === 'eraser') {
      applyEraseAt(rawPt);
      return;
    }

    if (activeTool === 'lasso') {
      if (lassoMode === 'rectangle' && lassoRectStartRef.current) {
        const s = lassoRectStartRef.current;
        lassoRectRef.current = {
          x: Math.min(s.x, rawPt.x),
          y: Math.min(s.y, rawPt.y),
          width: Math.abs(rawPt.x - s.x),
          height: Math.abs(rawPt.y - s.y),
        };
      } else {
        lassoPointsRef.current.push(rawPt);
      }
      redrawCanvas();
      return;
    }

    if (activeShapeRef.current) {
      const sh = activeShapeRef.current;
      if (sh.kind === 'freeform' && sh.points) {
        sh.points.push(rawPt);
      } else {
        sh.width = rawPt.x - sh.x;
        sh.height = rawPt.y - sh.y;
      }
      redrawCanvas();
      return;
    }

    if (activeStrokeRef.current) {
      const st = activeStrokeRef.current;
      const pt = rulerEnabled ? snapPointToRuler(rawPt, ruler) : rawPt;
      if (st.tool === 'highlighter' && highlighterStraight) {
        const first = st.points[0];
        st.points = [
          first,
          { x: pt.x, y: Math.abs(pt.y - first.y) < 18 ? first.y : pt.y, pressure: 0.6, t: Date.now() },
        ];
      } else {
        const pressure = e.pressure && e.pressure > 0 ? e.pressure : 0.62;
        const last = st.points[st.points.length - 1];
        if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) >= 1.5) {
          st.points.push({ x: pt.x, y: pt.y, pressure, t: Date.now() });
        }
      }
      redrawCanvas();
    }
  };

  const handlePointerUp = () => {
    isPointerDownRef.current = false;
    panStartRef.current = null;
    draggingRulerRef.current = null;

    if (activeTapeRef.current) {
      const newTape = activeTapeRef.current;
      activeTapeRef.current = null;
      if (newTape.width >= 30) {
        commitPageChange({
          ...currentPage,
          tapes: [...(currentPage.tapes || []), newTape],
        });
      }
      redrawCanvas();
      return;
    }

    if (dragModeRef.current && dragOriginRef.current) {
      const originSnap = dragOriginRef.current.snapshotPage;
      dragModeRef.current = null;
      dragOriginRef.current = null;
      setHistoryMap((prev) => {
        const cur = prev[currentPage.id] || { past: [], future: [] };
        return {
          ...prev,
          [currentPage.id]: { past: [...cur.past.slice(-39), originSnap], future: [] },
        };
      });
      return;
    }

    if (activeTool === 'lasso') {
      let poly: { x: number; y: number }[] = [];
      if (lassoMode === 'rectangle' && lassoRectRef.current) {
        const r = lassoRectRef.current;
        if (r.width > 8 && r.height > 8) {
          poly = [
            { x: r.x, y: r.y },
            { x: r.x + r.width, y: r.y },
            { x: r.x + r.width, y: r.y + r.height },
            { x: r.x, y: r.y + r.height },
          ];
        }
      } else if (lassoPointsRef.current.length > 4) {
        poly = lassoPointsRef.current;
      }
      lassoPointsRef.current = [];
      lassoRectStartRef.current = null;
      lassoRectRef.current = null;

      if (poly.length >= 3) {
        const strokeIds = currentPage.strokes
          .filter((s) => !s.locked && s.points.some((p) => pointInPolygon(p, poly)))
          .map((s) => s.id);
        const shapeIds = currentPage.shapes
          .filter((sh) => !sh.locked && pointInPolygon({ x: sh.x + sh.width / 2, y: sh.y + sh.height / 2 }, poly))
          .map((sh) => sh.id);
        const textBoxIds = currentPage.textBoxes
          .filter((tb) => !tb.locked && pointInPolygon({ x: tb.x + tb.width / 2, y: tb.y + tb.height / 2 }, poly))
          .map((tb) => tb.id);
        const imageIds = currentPage.images
          .filter((im) => !im.locked && pointInPolygon({ x: im.x + im.width / 2, y: im.y + im.height / 2 }, poly))
          .map((im) => im.id);
        const tapeIds = (currentPage.tapes || [])
          .filter((tp) => !tp.locked && pointInPolygon({ x: tp.x + tp.width / 2, y: tp.y + tp.height / 2 }, poly))
          .map((tp) => tp.id);
        const tableIds = (currentPage.tables || [])
          .filter((tbl) => !tbl.locked && pointInPolygon({ x: tbl.x + tbl.width / 2, y: tbl.y + tbl.height / 2 }, poly))
          .map((tbl) => tbl.id);

        const sel = { strokeIds, shapeIds, textBoxIds, imageIds, tapeIds, tableIds };
        const bounds = computeSelectionBounds(currentPage, sel);
        setSelection(bounds ? { ...sel, bounds } : null);
      }
      redrawCanvas();
      return;
    }

    if (activeShapeRef.current) {
      const finished = activeShapeRef.current;
      activeShapeRef.current = null;
      if (
        Math.abs(finished.width) > 6 ||
        Math.abs(finished.height) > 6 ||
        (finished.points && finished.points.length > 3)
      ) {
        commitPageChange({
          ...currentPage,
          shapes: [...currentPage.shapes, finished],
        });
      }
      redrawCanvas();
      return;
    }

    if (activeStrokeRef.current) {
      const finished = activeStrokeRef.current;
      activeStrokeRef.current = null;
      if (finished.points.length >= 1) {
        // Auto-shape snap if enabled and stroke took long / looks clean
        if (autoShapeSnap && finished.tool === 'pen' && finished.points.length >= 10) {
          const snapped = detectAndSnapShape(finished.points, finished.color, finished.width);
          if (snapped) {
            commitPageChange({
              ...currentPage,
              shapes: [...currentPage.shapes, snapped],
            });
            redrawCanvas();
            return;
          }
        }
        commitPageChange({
          ...currentPage,
          strokes: [...currentPage.strokes, finished],
        });
      }
      redrawCanvas();
    }
  };

  // Selection actions
  const duplicateSelectedItems = () => {
    if (!selection) return;
    const offset = 28;
    const newStrokes = currentPage.strokes
      .filter((s) => selection.strokeIds.includes(s.id))
      .map((s) => ({
        ...s,
        id: `st-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        points: s.points.map((p) => ({ ...p, x: p.x + offset, y: p.y + offset })),
      }));
    const newShapes = currentPage.shapes
      .filter((sh) => selection.shapeIds.includes(sh.id))
      .map((sh) => ({
        ...sh,
        id: `sh-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        x: sh.x + offset,
        y: sh.y + offset,
      }));
    const newTextBoxes = currentPage.textBoxes
      .filter((tb) => selection.textBoxIds.includes(tb.id))
      .map((tb) => ({
        ...tb,
        id: `tb-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        x: tb.x + offset,
        y: tb.y + offset,
      }));
    const newImages = currentPage.images
      .filter((im) => selection.imageIds.includes(im.id))
      .map((im) => ({
        ...im,
        id: `im-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        x: im.x + offset,
        y: im.y + offset,
        zIndex: currentPage.images.length + 1,
      }));
    const newTapes = (currentPage.tapes || [])
      .filter((tp) => selection.tapeIds.includes(tp.id))
      .map((tp) => ({
        ...tp,
        id: `tp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        x: tp.x + offset,
        y: tp.y + offset,
      }));
    const newTables = (currentPage.tables || [])
      .filter((tbl) => selection.tableIds.includes(tbl.id))
      .map((tbl) => ({
        ...tbl,
        id: `tbl-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        x: tbl.x + offset,
        y: tbl.y + offset,
      }));

    const nextPage: NotebookPage = {
      ...currentPage,
      strokes: [...currentPage.strokes, ...newStrokes],
      shapes: [...currentPage.shapes, ...newShapes],
      textBoxes: [...currentPage.textBoxes, ...newTextBoxes],
      images: [...currentPage.images, ...newImages],
      tapes: [...(currentPage.tapes || []), ...newTapes],
      tables: [...(currentPage.tables || []), ...newTables],
    };
    commitPageChange(nextPage);
    const nextSel = {
      strokeIds: newStrokes.map((s) => s.id),
      shapeIds: newShapes.map((s) => s.id),
      textBoxIds: newTextBoxes.map((t) => t.id),
      imageIds: newImages.map((i) => i.id),
      tapeIds: newTapes.map((t) => t.id),
      tableIds: newTables.map((t) => t.id),
    };
    setSelection({ ...nextSel, bounds: computeSelectionBounds(nextPage, nextSel) });
  };

  const deleteSelectedItems = () => {
    if (!selection) return;
    commitPageChange({
      ...currentPage,
      strokes: currentPage.strokes.filter((s) => !selection.strokeIds.includes(s.id)),
      shapes: currentPage.shapes.filter((sh) => !selection.shapeIds.includes(sh.id)),
      textBoxes: currentPage.textBoxes.filter((tb) => !selection.textBoxIds.includes(tb.id)),
      images: currentPage.images.filter((im) => !selection.imageIds.includes(im.id)),
      tapes: (currentPage.tapes || []).filter((tp) => !selection.tapeIds.includes(tp.id)),
      tables: (currentPage.tables || []).filter((tbl) => !selection.tableIds.includes(tbl.id)),
    });
    setSelection(null);
  };

  const recolorSelectedItems = (newColor: string) => {
    if (!selection) return;
    commitPageChange({
      ...currentPage,
      strokes: currentPage.strokes.map((s) =>
        selection.strokeIds.includes(s.id) ? { ...s, color: newColor } : s
      ),
      shapes: currentPage.shapes.map((sh) =>
        selection.shapeIds.includes(sh.id) ? { ...sh, strokeColor: newColor, fillColor: newColor } : sh
      ),
      textBoxes: currentPage.textBoxes.map((tb) =>
        selection.textBoxIds.includes(tb.id) ? { ...tb, color: newColor } : tb
      ),
      tapes: (currentPage.tapes || []).map((tp) =>
        selection.tapeIds.includes(tp.id) ? { ...tp, color: newColor } : tp
      ),
    });
  };

  const flipSelectedHorizontal = () => {
    if (!selection) return;
    commitPageChange({
      ...currentPage,
      shapes: currentPage.shapes.map((sh) =>
        selection.shapeIds.includes(sh.id) ? { ...sh, flippedX: !sh.flippedX } : sh
      ),
      images: currentPage.images.map((im) =>
        selection.imageIds.includes(im.id) ? { ...im, flippedX: !im.flippedX } : im
      ),
    });
  };

  const reorderImageLayer = (direction: 'front' | 'back') => {
    if (!selection || selection.imageIds.length === 0) return;
    const maxZ = Math.max(0, ...currentPage.images.map((i) => i.zIndex));
    const minZ = Math.min(0, ...currentPage.images.map((i) => i.zIndex));
    commitPageChange({
      ...currentPage,
      images: currentPage.images.map((im) =>
        selection.imageIds.includes(im.id)
          ? { ...im, zIndex: direction === 'front' ? maxZ + 1 : minZ - 1 }
          : im
      ),
    });
  };

  const copySelectionToClipboard = () => {
    if (!selection || !onCopyClipboard) return;
    onCopyClipboard({
      strokes: structuredClone(currentPage.strokes.filter((s) => selection.strokeIds.includes(s.id))),
      shapes: structuredClone(currentPage.shapes.filter((sh) => selection.shapeIds.includes(sh.id))),
      textBoxes: structuredClone(currentPage.textBoxes.filter((tb) => selection.textBoxIds.includes(tb.id))),
      images: structuredClone(currentPage.images.filter((im) => selection.imageIds.includes(im.id))),
      tapes: structuredClone((currentPage.tapes || []).filter((tp) => selection.tapeIds.includes(tp.id))),
      tables: structuredClone((currentPage.tables || []).filter((tbl) => selection.tableIds.includes(tbl.id))),
    });
    onNotify('Copied selection to workspace clipboard.');
  };

  const pasteClipboardToPage = () => {
    if (!sharedClipboard) return;
    const now = Date.now();
    const newStrokes = sharedClipboard.strokes.map((s, idx) => ({ ...s, id: `st-${now}-${idx}` }));
    const newShapes = sharedClipboard.shapes.map((sh, idx) => ({ ...sh, id: `sh-${now}-${idx}` }));
    const newTextBoxes = sharedClipboard.textBoxes.map((tb, idx) => ({ ...tb, id: `tb-${now}-${idx}` }));
    const newImages = sharedClipboard.images.map((im, idx) => ({ ...im, id: `im-${now}-${idx}` }));
    const newTapes = sharedClipboard.tapes.map((tp, idx) => ({ ...tp, id: `tp-${now}-${idx}` }));
    const newTables = sharedClipboard.tables.map((tbl, idx) => ({ ...tbl, id: `tbl-${now}-${idx}` }));

    const nextPage: NotebookPage = {
      ...currentPage,
      strokes: [...currentPage.strokes, ...newStrokes],
      shapes: [...currentPage.shapes, ...newShapes],
      textBoxes: [...currentPage.textBoxes, ...newTextBoxes],
      images: [...currentPage.images, ...newImages],
      tapes: [...(currentPage.tapes || []), ...newTapes],
      tables: [...(currentPage.tables || []), ...newTables],
    };
    commitPageChange(nextPage);
    onNotify('Pasted items onto page.');
  };

  // Phase 8: OCR & Math Recognition
  const handleRecognizeHandwriting = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setOcrLoading(true);
    setOcrError(null);
    setOcrResult(null);
    try {
      const imageDataUrl = canvas.toDataURL('image/png');
      const res = await fetch('/api/recognize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageDataUrl, mode: 'auto' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setOcrError(data.error || 'Recognition request failed.');
        return;
      }
      setOcrResult(data);
      const combined = [data.recognizedText, ...(data.mathExpressions || [])].filter(Boolean).join('\n');
      if (combined) {
        commitPageChange({ ...currentPage, recognizedText: combined }, false);
      }
    } catch {
      setOcrError('Network error while contacting handwriting recognition service.');
    } finally {
      setOcrLoading(false);
    }
  };

  // Audio recording inside note
  const toggleNoteAudioRecord = async () => {
    if (isRecordingAudio) {
      mediaRecRef.current?.stop();
      setIsRecordingAudio(false);
      if (audioTimerRef.current) window.clearInterval(audioTimerRef.current);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      audioChunksRef.current = [];
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: rec.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = reader.result as string;
          const b64 = dataUrl.split(',')[1] || '';
          const newRec: AudioRecordingItem = {
            id: createDocId('aud'),
            title: `${doc.title} · Page ${safePageIdx + 1} Audio`,
            docId: doc.id,
            pageIndex: safePageIdx,
            durationSec: audioSeconds,
            mimeType: rec.mimeType || 'audio/webm',
            audioBase64: b64,
            markers: [
              { id: `mk-${Date.now()}`, timeSec: 0, label: `Page ${safePageIdx + 1}`, pageIndex: safePageIdx },
            ],
            createdAt: Date.now(),
          };
          onSaveRecording?.(newRec);
          onUpdateDoc({
            ...doc,
            audioRecordingIds: [...(doc.audioRecordingIds || []), newRec.id],
          });
          onNotify('Saved voice recording linked to this page.');
          setAudioSeconds(0);
        };
        reader.readAsDataURL(blob);
      };
      mediaRecRef.current = rec;
      rec.start();
      setAudioSeconds(0);
      setIsRecordingAudio(true);
      audioTimerRef.current = window.setInterval(() => setAudioSeconds((s) => s + 1), 1000);
    } catch {
      onNotify('Microphone permission is required to record audio.');
    }
  };

  // Capture current video frame onto page
  const handleCaptureVideoFrame = () => {
    const vid = videoRef.current;
    if (!vid || vid.videoWidth === 0) {
      onNotify('Load and play a video first.');
      return;
    }
    const off = document.createElement('canvas');
    const maxW = 420;
    const ratio = vid.videoHeight / vid.videoWidth;
    off.width = maxW;
    off.height = Math.round(maxW * ratio);
    const ctx = off.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(vid, 0, 0, off.width, off.height);
    const srcDataUrl = off.toDataURL('image/png');
    const item: CanvasImageItem = {
      id: `img-${Date.now()}`,
      x: 48,
      y: 64,
      width: off.width * 0.75,
      height: off.height * 0.75,
      srcDataUrl,
      rotation: 0,
      opacity: 1,
      zIndex: currentPage.images.length + 1,
      caption: `Video capture (${Math.floor(vid.currentTime)}s)`,
    };
    commitPageChange({
      ...currentPage,
      images: [...currentPage.images, item],
    });
    onNotify('Video frame stamped onto page.');
  };

  // Page management
  const handleAddPage = () => {
    const newPage = makeBlankPage(currentPage.paper, doc.pages.length);
    const nextPages = [...doc.pages, newPage];
    onUpdateDoc({ ...doc, pages: nextPages, updatedAt: Date.now() });
    setCurrentPageIdx(nextPages.length - 1);
    onNotify('Added new page.');
  };

  const handleDuplicatePage = (idx: number) => {
    const source = doc.pages[idx];
    if (!source) return;
    const cloned: NotebookPage = {
      ...structuredClone(source),
      id: createPageId(),
      updatedAt: Date.now(),
    };
    const nextPages = [...doc.pages];
    nextPages.splice(idx + 1, 0, cloned);
    onUpdateDoc({
      ...doc,
      pages: nextPages.map((p, i) => ({ ...p, order: i })),
      updatedAt: Date.now(),
    });
    setCurrentPageIdx(idx + 1);
    onNotify('Duplicated page.');
  };

  const handleDeletePage = (idx: number) => {
    if (doc.pages.length <= 1) {
      onNotify('A notebook must contain at least one page.');
      return;
    }
    const nextPages = doc.pages
      .filter((_, i) => i !== idx)
      .map((p, i) => ({ ...p, order: i }));
    onUpdateDoc({ ...doc, pages: nextPages, updatedAt: Date.now() });
    setCurrentPageIdx(Math.max(0, Math.min(idx, nextPages.length - 1)));
    onNotify('Deleted page.');
  };

  const handleMovePage = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= doc.pages.length) return;
    const nextPages = [...doc.pages];
    const [moved] = nextPages.splice(idx, 1);
    nextPages.splice(target, 0, moved);
    onUpdateDoc({
      ...doc,
      pages: nextPages.map((p, i) => ({ ...p, order: i })),
      updatedAt: Date.now(),
    });
    setCurrentPageIdx(target);
  };

  const handleApplyPreset = (preset: PenPreset) => {
    setActiveTool(preset.tool);
    setPenStyle(preset.penStyle);
    if (preset.tool === 'highlighter') {
      setHighlighterColor(preset.color);
      setHighlighterWidth(preset.width);
    } else {
      setPenColor(preset.color);
      setPenWidth(preset.width);
      setPressureEnabled(preset.pressureEnabled);
    }
  };

  const handleSaveCurrentAsPreset = () => {
    if (!onUpdateSettings) return;
    const newPreset: PenPreset = {
      id: `preset-${Date.now()}`,
      name: `${penStyle} ${penWidth}px`,
      tool: activeTool === 'highlighter' ? 'highlighter' : activeTool === 'pencil' ? 'pencil' : 'pen',
      penStyle,
      color: activeTool === 'highlighter' ? highlighterColor : penColor,
      width: activeTool === 'highlighter' ? highlighterWidth : penWidth,
      opacity: activeTool === 'highlighter' ? 0.36 : 1,
      pressureEnabled,
      stabilization: 0.25,
    };
    onUpdateSettings({
      ...settings,
      penPresets: [...(settings.penPresets || []).slice(0, 6), newPreset],
    });
    onNotify('Saved pen preset.');
  };

  const editingTextBox = editingTextId
    ? currentPage.textBoxes.find((tb) => tb.id === editingTextId) || null
    : null;

  const updateEditingTextBox = (patch: Partial<CanvasTextBox>, recordUndo = true) => {
    if (!editingTextBox) return;
    commitPageChange(
      {
        ...currentPage,
        textBoxes: currentPage.textBoxes.map((tb) =>
          tb.id === editingTextBox.id ? { ...tb, ...patch } : tb
        ),
      },
      recordUndo
    );
  };

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return doc.pages
      .map((p, idx) => {
        const textBoxHits = p.textBoxes.filter((t) => t.text.toLowerCase().includes(q)).length;
        const ocrHit = (p.recognizedText || '').toLowerCase().includes(q) ? 1 : 0;
        const pdfHit = (pdfTextPages[idx] || '').toLowerCase().includes(q) ? 1 : 0;
        const count = textBoxHits + ocrHit + pdfHit;
        return count > 0 ? { pageIndex: idx, count } : null;
      })
      .filter((x): x is { pageIndex: number; count: number } => Boolean(x));
  }, [doc.pages, pdfTextPages, searchQuery]);

  const canUndo = (historyMap[currentPage.id]?.past.length || 0) > 0;
  const canRedo = (historyMap[currentPage.id]?.future.length || 0) > 0;

  const mainPillTools: {
    id: ToolType;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    configurable?: boolean;
  }[] = [
    { id: 'pen', label: 'Pen', icon: PenTool, configurable: true },
    { id: 'highlighter', label: 'Highlighter', icon: Highlighter, configurable: true },
    { id: 'eraser', label: 'Eraser', icon: Eraser, configurable: true },
    { id: 'tape', label: 'Mask Tape', icon: Layers, configurable: true },
    { id: 'lasso', label: 'Lasso', icon: Lasso, configurable: true },
    { id: 'shape', label: 'Shapes', icon: Shapes, configurable: true },
    { id: 'image', label: 'Image', icon: ImageIcon },
    { id: 'text', label: 'Text Box', icon: TypeIcon },
    { id: 'sticky', label: 'Sticky Note', icon: StickyNote },
    { id: 'table', label: 'Table', icon: TableIcon, configurable: true },
    { id: 'ruler', label: 'Ruler', icon: RulerIcon },
    { id: 'zoombox', label: 'Zoom Box', icon: ZoomIn },
  ];

  const pageTextContext = useMemo(() => {
    const boxText = currentPage.textBoxes.map((tb) => tb.text).join('\n');
    const ocr = currentPage.recognizedText || '';
    const pdf = pdfTextPages[safePageIdx] || '';
    return [boxText, ocr, pdf].filter(Boolean).join('\n\n');
  }, [currentPage.textBoxes, currentPage.recognizedText, pdfTextPages, safePageIdx]);

  const activeTableObj = editingCell
    ? (currentPage.tables || []).find((t) => t.id === editingCell.tableId) || null
    : null;

  return (
    <div
      className={`${
        embedded ? 'relative w-full h-full' : 'fixed inset-0 z-30'
      } flex flex-col bg-[var(--bg-main)] text-[var(--text-primary)] overflow-hidden`}
    >
      {/* THREE FLOATING PILL-ISLANDS TOP BAR (Notewise Aesthetic) */}
      {!distractionFree && (
        <div className="relative z-30 px-2.5 sm:px-4 pt-2.5 pb-1.5 flex flex-wrap items-start justify-between gap-2 pointer-events-none shrink-0">
          {/* LEFT PILL ISLAND: Navigation, Pages, Add Page, Search, Split */}
          <div className="pointer-events-auto flex items-center gap-0.5 px-1.5 py-1 rounded-full bg-[var(--bg-secondary)]/95 backdrop-blur border border-[var(--border-subtle)] shadow-md">
            <button
              onClick={onBack}
              className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              title="Back to Library"
              aria-label="Back to library"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => setShowThumbnails((v) => !v)}
              className={`w-9 h-9 flex items-center justify-center rounded-full hover:bg-[var(--bg-elevated)] ${
                showThumbnails ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'text-[var(--text-secondary)]'
              }`}
              title="Pages overview"
              aria-label="Pages overview"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={handleAddPage}
              className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              title="Add page"
              aria-label="Add page"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              onClick={() => setShowSearchBar((v) => !v)}
              className={`w-9 h-9 flex items-center justify-center rounded-full hover:bg-[var(--bg-elevated)] ${
                showSearchBar ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'text-[var(--text-secondary)]'
              }`}
              title="Search in document"
              aria-label="Search in document"
            >
              <Search className="w-4 h-4" />
            </button>
            {onOpenSplitScreen && !embedded && (
              <button
                onClick={onOpenSplitScreen}
                className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                title="Open Dual Split Screen"
                aria-label="Open Dual Split Screen"
              >
                <Columns2 className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={() => setShowExportModal(true)}
              className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              title="Export & Share"
              aria-label="Export"
            >
              <Download className="w-4 h-4" />
            </button>
            <input
              type="text"
              value={editingTitle}
              onChange={(e) => setEditingTitle(e.target.value)}
              onBlur={() => {
                const trimmed = editingTitle.trim() || 'Untitled';
                if (trimmed !== doc.title) {
                  onUpdateDoc({ ...doc, title: trimmed, updatedAt: Date.now() });
                }
              }}
              aria-label="Document title"
              className="hidden xl:block font-display font-semibold text-xs bg-transparent border border-transparent focus:border-[var(--border-subtle)] rounded-full px-2.5 py-1 max-w-[160px] truncate focus:outline-none"
            />
          </div>

          {/* CENTER TWO-TIER FLOATING PILL ISLAND */}
          <div className="pointer-events-auto flex flex-col items-center rounded-3xl bg-[var(--bg-secondary)]/95 backdrop-blur border border-[var(--border-subtle)] shadow-lg px-2 py-1 max-w-full overflow-x-auto">
            {/* Row 1: Primary Writing Tools */}
            <div className="flex items-center gap-0.5">
              {mainPillTools.map((tool) => {
                const Icon = tool.icon;
                const active =
                  tool.id === 'ruler'
                    ? rulerEnabled
                    : tool.id === 'zoombox'
                      ? zoomBoxEnabled
                      : activeTool === tool.id;
                return (
                  <button
                    key={tool.id}
                    onClick={() => {
                      if (tool.id === 'image') {
                        setShowImageModal(true);
                        return;
                      }
                      if (tool.id === 'ruler') {
                        setRulerEnabled((v) => !v);
                        return;
                      }
                      if (tool.id === 'zoombox') {
                        setZoomBoxEnabled((v) => !v);
                        return;
                      }
                      if (active && tool.configurable) {
                        setShowToolConfig((v) => !v);
                      } else {
                        setActiveTool(tool.id);
                        setShowToolConfig(Boolean(tool.configurable));
                      }
                      if (tool.id !== 'lasso') setSelection(null);
                    }}
                    title={tool.label}
                    aria-label={tool.label}
                    className={`w-9 h-9 flex items-center justify-center rounded-full shrink-0 ink-transition ${
                      active
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)] ring-1 ring-[var(--accent)]/40'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </button>
                );
              })}

              <button
                onClick={() => setToolbarCollapsed((v) => !v)}
                className="w-8 h-8 ml-0.5 flex items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                title={toolbarCollapsed ? 'Expand sub-toolbar' : 'Collapse sub-toolbar'}
                aria-label="Toggle sub-toolbar"
              >
                {toolbarCollapsed ? (
                  <ChevronDown className="w-3.5 h-3.5" />
                ) : (
                  <ChevronUp className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {/* Row 2: Contextual Sub-Toolbar (Undo/Redo/Pan + Quick Presets OR Rich Text Controls) */}
            {!toolbarCollapsed && (
              <div className="w-full pt-1 mt-1 border-t border-[var(--border-subtle)] flex items-center justify-center gap-1 flex-wrap px-1">
                <button
                  onClick={handleUndo}
                  disabled={!canUndo}
                  title="Undo (Ctrl+Z)"
                  className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-[var(--bg-elevated)] disabled:opacity-30"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={handleRedo}
                  disabled={!canRedo}
                  title="Redo"
                  className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-[var(--bg-elevated)] disabled:opacity-30"
                >
                  <Redo2 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setActiveTool(activeTool === 'pan' ? 'pen' : 'pan')}
                  title={activeTool === 'pan' ? 'Pan Mode Active' : 'Switch to Hand Pan'}
                  className={`w-8 h-8 flex items-center justify-center rounded-full ${
                    activeTool === 'pan'
                      ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                      : 'hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                  }`}
                >
                  <Hand className="w-3.5 h-3.5" />
                </button>

                <div className="w-px h-4 bg-[var(--border-subtle)] mx-1" />

                {editingTextBox ? (
                  /* Rich Text Contextual Sub-Bar matching Screenshot 164626 */
                  <div className="flex items-center gap-0.5 flex-wrap">
                    <button
                      onClick={() => updateEditingTextBox({ bold: !editingTextBox.bold })}
                      className={`w-7 h-7 rounded-md flex items-center justify-center ${
                        editingTextBox.bold ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'hover:bg-[var(--bg-elevated)]'
                      }`}
                      title="Bold"
                    >
                      <Bold className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => updateEditingTextBox({ italic: !editingTextBox.italic })}
                      className={`w-7 h-7 rounded-md flex items-center justify-center ${
                        editingTextBox.italic ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'hover:bg-[var(--bg-elevated)]'
                      }`}
                      title="Italic"
                    >
                      <Italic className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => updateEditingTextBox({ underline: !editingTextBox.underline })}
                      className={`w-7 h-7 rounded-md flex items-center justify-center ${
                        editingTextBox.underline ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'hover:bg-[var(--bg-elevated)]'
                      }`}
                      title="Underline"
                    >
                      <Underline className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => updateEditingTextBox({ strikethrough: !editingTextBox.strikethrough })}
                      className={`w-7 h-7 rounded-md flex items-center justify-center ${
                        editingTextBox.strikethrough ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'hover:bg-[var(--bg-elevated)]'
                      }`}
                      title="Strikethrough"
                    >
                      <Strikethrough className="w-3.5 h-3.5" />
                    </button>
                    <div className="w-px h-4 bg-[var(--border-subtle)] mx-0.5" />
                    <button
                      onClick={() => updateEditingTextBox({ align: 'left' })}
                      className={`w-7 h-7 rounded-md flex items-center justify-center ${
                        (editingTextBox.align || 'left') === 'left' ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'hover:bg-[var(--bg-elevated)]'
                      }`}
                      title="Align Left"
                    >
                      <AlignLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => updateEditingTextBox({ align: 'center' })}
                      className={`w-7 h-7 rounded-md flex items-center justify-center ${
                        editingTextBox.align === 'center' ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'hover:bg-[var(--bg-elevated)]'
                      }`}
                      title="Align Center"
                    >
                      <AlignCenter className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => updateEditingTextBox({ align: 'right' })}
                      className={`w-7 h-7 rounded-md flex items-center justify-center ${
                        editingTextBox.align === 'right' ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'hover:bg-[var(--bg-elevated)]'
                      }`}
                      title="Align Right"
                    >
                      <AlignRight className="w-3.5 h-3.5" />
                    </button>
                    <div className="w-px h-4 bg-[var(--border-subtle)] mx-0.5" />
                    <button
                      onClick={() =>
                        updateEditingTextBox({
                          listType: editingTextBox.listType === 'bullet' ? 'none' : 'bullet',
                        })
                      }
                      className={`w-7 h-7 rounded-md flex items-center justify-center ${
                        editingTextBox.listType === 'bullet' ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'hover:bg-[var(--bg-elevated)]'
                      }`}
                      title="Bullet List"
                    >
                      <List className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() =>
                        updateEditingTextBox({
                          listType: editingTextBox.listType === 'numbered' ? 'none' : 'numbered',
                        })
                      }
                      className={`w-7 h-7 rounded-md flex items-center justify-center ${
                        editingTextBox.listType === 'numbered' ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'hover:bg-[var(--bg-elevated)]'
                      }`}
                      title="Numbered List"
                    >
                      <ListOrdered className="w-3.5 h-3.5" />
                    </button>
                    <div className="flex items-center gap-0.5 ml-1 font-mono-tech text-[11px]">
                      <button
                        onClick={() => updateEditingTextBox({ fontSize: Math.max(10, editingTextBox.fontSize - 2) })}
                        className="px-1.5 py-0.5 rounded hover:bg-[var(--bg-elevated)]"
                      >
                        A-
                      </button>
                      <span>{editingTextBox.fontSize}</span>
                      <button
                        onClick={() => updateEditingTextBox({ fontSize: Math.min(48, editingTextBox.fontSize + 2) })}
                        className="px-1.5 py-0.5 rounded hover:bg-[var(--bg-elevated)]"
                      >
                        A+
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Quick Pen Presets + Color/Width Dots */
                  <div className="flex items-center gap-1.5">
                    {(settings.penPresets || []).slice(0, 5).map((pr) => (
                      <button
                        key={pr.id}
                        onClick={() => handleApplyPreset(pr)}
                        title={`${pr.name} (${pr.width}px)`}
                        className={`w-7 h-7 rounded-full flex items-center justify-center border ink-transition ${
                          activeTool === pr.tool && penColor === pr.color && penWidth === pr.width
                            ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/30 scale-105'
                            : 'border-[var(--border-subtle)] hover:scale-105'
                        }`}
                        style={{ backgroundColor: pr.color }}
                      >
                        <span
                          className="rounded-full bg-white/85"
                          style={{
                            width: Math.max(4, Math.min(11, pr.width * 1.6)),
                            height: Math.max(4, Math.min(11, pr.width * 1.6)),
                          }}
                        />
                      </button>
                    ))}
                    <button
                      onClick={() => setActiveTool('pencil')}
                      className={`px-2 py-1 rounded-full text-[11px] font-medium flex items-center gap-1 ${
                        activeTool === 'pencil'
                          ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
                      }`}
                      title="Graphite Pencil"
                    >
                      <Pencil className="w-3 h-3" />
                      Pencil
                    </button>
                    <button
                      onClick={() => setAutoShapeSnap((v) => !v)}
                      title="Auto-Snap Drawn Shapes"
                      className={`px-2 py-1 rounded-full text-[11px] font-medium flex items-center gap-1 ${
                        autoShapeSnap
                          ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
                      }`}
                    >
                      <Square className="w-3 h-3" />
                      AutoShape
                    </button>
                    {sharedClipboard && (
                      <button
                        onClick={pasteClipboardToPage}
                        title="Paste from Workspace Clipboard"
                        className="px-2 py-1 rounded-full text-[11px] font-medium bg-[var(--accent-soft)] text-[var(--accent)] flex items-center gap-1"
                      >
                        <ClipboardPaste className="w-3 h-3" />
                        Paste
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* RIGHT PILL ISLAND: Laser, Read-Only, AI Assistant, More Menu */}
          <div className="pointer-events-auto flex items-center gap-0.5 px-1.5 py-1 rounded-full bg-[var(--bg-secondary)]/95 backdrop-blur border border-[var(--border-subtle)] shadow-md relative">
            <button
              onClick={() => setActiveTool(activeTool === 'laser' ? 'pen' : 'laser')}
              title="Laser Pointer"
              className={`w-9 h-9 flex items-center justify-center rounded-full ${
                activeTool === 'laser'
                  ? 'bg-rose-500/15 text-rose-500'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              <Wand2 className="w-4 h-4" />
            </button>
            <button
              onClick={() => {
                setReadOnlyMode((v) => !v);
                onNotify(!readOnlyMode ? 'Read-Only mode locked (pan/scroll safely).' : 'Editing unlocked.');
              }}
              title={readOnlyMode ? 'Unlock Editing' : 'Read-Only Lock'}
              className={`w-9 h-9 flex items-center justify-center rounded-full ${
                readOnlyMode
                  ? 'bg-amber-500/15 text-amber-500'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              {readOnlyMode ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
            </button>
            <button
              onClick={() => setShowAiDrawer((v) => !v)}
              title="AI Study Assistant"
              className={`w-9 h-9 flex items-center justify-center rounded-full ${
                showAiDrawer
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'text-[var(--accent)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              <Sparkles className="w-4 h-4" />
            </button>
            <button
              onClick={() => setShowMoreMenu((v) => !v)}
              title="More options"
              aria-label="More options"
              className="w-9 h-9 flex items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>

            {showMoreMenu && (
              <div className="absolute right-0 top-12 w-64 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] shadow-2xl py-2 z-50 text-xs max-h-[80vh] overflow-y-auto">
                <div className="px-3.5 py-1.5 flex items-center justify-between text-[11px] font-mono-tech text-[var(--text-secondary)]">
                  <span>{saveLabel}</span>
                  <span>
                    Page {safePageIdx + 1}/{doc.pages.length}
                  </span>
                </div>
                <div className="my-1 border-t border-[var(--border-subtle)]" />

                {/* View Mode */}
                <div className="px-3.5 py-2 space-y-1.5">
                  <span className="text-[11px] font-semibold text-[var(--text-secondary)]">Page Layout</span>
                  <div className="grid grid-cols-3 gap-1">
                    {(['single', 'double', 'continuous'] as const).map((vm) => (
                      <button
                        key={vm}
                        onClick={() => {
                          onUpdateDoc({ ...doc, viewMode: vm });
                          setShowMoreMenu(false);
                        }}
                        className={`py-1.5 rounded-lg text-[11px] capitalize border ${
                          viewMode === vm
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                            : 'border-[var(--border-subtle)]'
                        }`}
                      >
                        {vm}
                      </button>
                    ))}
                  </div>
                </div>

                {/* PDF Reading Theme */}
                {doc.kind === 'pdf' && (
                  <div className="px-3.5 py-2 space-y-1.5">
                    <span className="text-[11px] font-semibold text-[var(--text-secondary)]">PDF Reading Theme</span>
                    <div className="grid grid-cols-3 gap-1">
                      {(['normal', 'night', 'sepia'] as const).map((rt) => (
                        <button
                          key={rt}
                          onClick={() => {
                            onUpdateDoc({ ...doc, readingTheme: rt });
                            setShowMoreMenu(false);
                          }}
                          className={`py-1.5 rounded-lg text-[11px] capitalize border ${
                            readingTheme === rt
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                              : 'border-[var(--border-subtle)]'
                          }`}
                        >
                          {rt}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {doc.kind === 'pdf' && pdfOutline.length > 0 && (
                  <button
                    onClick={() => {
                      setShowPdfOutline(true);
                      setShowMoreMenu(false);
                    }}
                    className="w-full px-3.5 py-2.5 text-left hover:bg-[var(--bg-elevated)] flex items-center gap-2.5"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[var(--accent)]" />
                    PDF Table of Contents ({pdfOutline.length})
                  </button>
                )}

                {doc.kind !== 'pdf' && (
                  <button
                    onClick={() => {
                      setShowPaperPanel(true);
                      setShowMoreMenu(false);
                    }}
                    className="w-full px-3.5 py-2.5 text-left hover:bg-[var(--bg-elevated)] flex items-center gap-2.5"
                  >
                    <PaintBucket className="w-3.5 h-3.5 text-[var(--accent)]" />
                    Paper Template &amp; Style
                  </button>
                )}

                <button
                  onClick={() => {
                    commitPageChange({ ...currentPage, bookmarked: !currentPage.bookmarked }, false);
                    setShowMoreMenu(false);
                  }}
                  className="w-full px-3.5 py-2.5 text-left hover:bg-[var(--bg-elevated)] flex items-center gap-2.5"
                >
                  <Bookmark className={`w-3.5 h-3.5 ${currentPage.bookmarked ? 'fill-[var(--accent)] text-[var(--accent)]' : ''}`} />
                  {currentPage.bookmarked ? 'Remove Page Bookmark' : 'Bookmark Current Page'}
                </button>

                <button
                  onClick={() => {
                    const nextRot = (((currentPage.pageRotation || 0) + 90) % 360) as 0 | 90 | 180 | 270;
                    commitPageChange({ ...currentPage, pageRotation: nextRot }, false);
                    setShowMoreMenu(false);
                  }}
                  className="w-full px-3.5 py-2.5 text-left hover:bg-[var(--bg-elevated)] flex items-center gap-2.5"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  Rotate Page 90° ({currentPage.pageRotation || 0}°)
                </button>

                <button
                  onClick={() => {
                    setShowAudioBar((v) => !v);
                    setShowMoreMenu(false);
                  }}
                  className="w-full px-3.5 py-2.5 text-left hover:bg-[var(--bg-elevated)] flex items-center gap-2.5"
                >
                  <Mic className="w-3.5 h-3.5 text-rose-500" />
                  In-Note Audio Recorder
                </button>

                <button
                  onClick={() => {
                    setShowVideoPanel((v) => !v);
                    setShowMoreMenu(false);
                  }}
                  className="w-full px-3.5 py-2.5 text-left hover:bg-[var(--bg-elevated)] flex items-center gap-2.5"
                >
                  <Video className="w-3.5 h-3.5 text-[var(--accent)]" />
                  Video Frame Capture Split
                </button>

                <button
                  onClick={() => {
                    handleRecognizeHandwriting();
                    setShowMoreMenu(false);
                  }}
                  className="w-full px-3.5 py-2.5 text-left hover:bg-[var(--bg-elevated)] flex items-center gap-2.5"
                >
                  <ScanText className="w-3.5 h-3.5 text-[var(--accent)]" />
                  {ocrLoading ? 'Scanning Handwriting...' : 'Handwriting & Math OCR'}
                </button>

                <button
                  onClick={() => {
                    handleDuplicatePage(safePageIdx);
                    setShowMoreMenu(false);
                  }}
                  className="w-full px-3.5 py-2.5 text-left hover:bg-[var(--bg-elevated)] flex items-center gap-2.5"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Duplicate Current Page
                </button>

                <button
                  onClick={() => {
                    onUpdateDoc({ ...doc, starred: !doc.starred });
                    setShowMoreMenu(false);
                  }}
                  className="w-full px-3.5 py-2.5 text-left hover:bg-[var(--bg-elevated)] flex items-center gap-2.5"
                >
                  <Star className={`w-3.5 h-3.5 ${doc.starred ? 'fill-amber-400 text-amber-400' : ''}`} />
                  {doc.starred ? 'Remove from Starred' : 'Star Document'}
                </button>

                <button
                  onClick={() => {
                    setDistractionFree(true);
                    setShowMoreMenu(false);
                  }}
                  className="w-full px-3.5 py-2.5 text-left hover:bg-[var(--bg-elevated)] flex items-center gap-2.5"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  Distraction-Free Fullscreen
                </button>

                {onSaveToGoogleDrive && (
                  <button
                    onClick={() => {
                      setShowMoreMenu(false);
                      onSaveToGoogleDrive(doc);
                    }}
                    className="w-full px-3.5 py-2.5 text-left hover:bg-[var(--bg-elevated)] flex items-center gap-2.5"
                  >
                    <CloudUpload className="w-3.5 h-3.5 text-[var(--accent)]" />
                    Save to Google Drive
                  </button>
                )}

                {onManageDocPassword && (
                  <button
                    onClick={() => {
                      setShowMoreMenu(false);
                      onManageDocPassword(doc);
                    }}
                    className="w-full px-3.5 py-2.5 text-left hover:bg-[var(--bg-elevated)] flex items-center gap-2.5"
                  >
                    <Lock className="w-3.5 h-3.5 text-[var(--accent)]" />
                    {doc.passwordHash ? 'Manage Password Lock' : 'Lock with Password'}
                  </button>
                )}

                <div className="my-1 border-t border-[var(--border-subtle)]" />
                <button
                  onClick={() => {
                    commitPageChange({
                      ...currentPage,
                      strokes: [],
                      shapes: [],
                      textBoxes: [],
                      images: [],
                      tapes: [],
                      tables: [],
                    });
                    setShowMoreMenu(false);
                  }}
                  className="w-full px-3.5 py-2 text-left text-amber-600 dark:text-amber-400 hover:bg-[var(--bg-elevated)] flex items-center gap-2.5"
                >
                  <Eraser className="w-3.5 h-3.5" />
                  Clear Current Page
                </button>
                <button
                  onClick={() => {
                    handleDeletePage(safePageIdx);
                    setShowMoreMenu(false);
                  }}
                  className="w-full px-3.5 py-2 text-left text-[var(--danger)] hover:bg-[var(--bg-elevated)] flex items-center gap-2.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Current Page
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* OPTIONAL SEARCH BAR */}
      {showSearchBar && !distractionFree && (
        <div className="mx-3 mb-1 px-4 py-2 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] flex flex-wrap items-center gap-3 z-20">
          <Search className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
          <input
            type="text"
            autoFocus
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search typed notes, sticky notes, PDF text, or recognized handwriting..."
            className="flex-1 min-w-[180px] bg-transparent text-xs focus:outline-none"
          />
          {searchQuery && (
            <div className="flex items-center gap-1.5 flex-wrap">
              {searchMatches.length === 0 ? (
                <span className="text-xs text-[var(--text-secondary)]">No matches</span>
              ) : (
                searchMatches.map((m) => (
                  <button
                    key={m.pageIndex}
                    onClick={() => setCurrentPageIdx(m.pageIndex)}
                    className={`px-2 py-0.5 rounded text-xs font-mono-tech ${
                      m.pageIndex === safePageIdx
                        ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                        : 'bg-[var(--bg-elevated)]'
                    }`}
                  >
                    P{m.pageIndex + 1} ({m.count})
                  </button>
                ))
              )}
            </div>
          )}
          <button
            onClick={() => {
              setShowSearchBar(false);
              setSearchQuery('');
            }}
            className="p-1 text-[var(--text-secondary)]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* IN-NOTE AUDIO RECORDER BAR */}
      {showAudioBar && !distractionFree && (
        <div className="mx-3 mb-1 px-4 py-2 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] flex items-center justify-between gap-3 z-20">
          <div className="flex items-center gap-2.5 text-xs">
            <Mic className={`w-4 h-4 ${isRecordingAudio ? 'text-rose-500' : 'text-[var(--accent)]'}`} />
            <span className="font-medium">
              {isRecordingAudio ? 'Recording linked voice note...' : 'Record voice lecture synced to this page'}
            </span>
            {isRecordingAudio && (
              <span className="font-mono-tech text-rose-500">
                {Math.floor(audioSeconds / 60)}:{String(audioSeconds % 60).padStart(2, '0')}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={toggleNoteAudioRecord}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                isRecordingAudio ? 'bg-rose-500 text-white' : 'bg-[var(--accent)] text-[var(--accent-fg)]'
              }`}
            >
              {isRecordingAudio ? 'Stop & Save' : 'Start Recording'}
            </button>
            <button onClick={() => setShowAudioBar(false)} className="p-1 text-[var(--text-secondary)]">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* MAIN CANVAS AREA */}
      <div className="relative flex-1 flex overflow-hidden">
        {/* LEFT PAGES THUMBNAIL STRIP */}
        {showThumbnails && !distractionFree && (
          <aside className="w-48 sm:w-56 border-r border-[var(--border-subtle)] bg-[var(--bg-secondary)] flex flex-col shrink-0 z-20">
            <div className="px-3 py-2.5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-1">
              <div className="flex items-center gap-1 text-[11px]">
                <button
                  onClick={() => setThumbnailFilter('all')}
                  className={`px-2 py-0.5 rounded ${
                    thumbnailFilter === 'all' ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold' : ''
                  }`}
                >
                  All ({doc.pages.length})
                </button>
                <button
                  onClick={() => setThumbnailFilter('bookmarked')}
                  className={`px-2 py-0.5 rounded ${
                    thumbnailFilter === 'bookmarked' ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold' : ''
                  }`}
                >
                  Saved
                </button>
              </div>
              <button
                onClick={handleAddPage}
                className="p-1.5 rounded-md bg-[var(--bg-elevated)] text-[var(--accent)]"
                title="Add page"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-3">
              {doc.pages
                .map((pg, idx) => ({ pg, idx }))
                .filter(({ pg }) => (thumbnailFilter === 'bookmarked' ? Boolean(pg.bookmarked) : true))
                .map(({ pg, idx }) => (
                  <div
                    key={pg.id}
                    onClick={() => setCurrentPageIdx(idx)}
                    className={`group rounded-lg border p-2 cursor-pointer ink-transition ${
                      idx === safePageIdx
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-main)] hover:bg-[var(--bg-elevated)]'
                    }`}
                  >
                    <PageMiniThumbnail page={pg} />
                    <div className="mt-2 flex items-center justify-between text-[11px] font-mono-tech text-[var(--text-secondary)]">
                      <span className="flex items-center gap-1">
                        P{idx + 1}
                        {pg.bookmarked && <Bookmark className="w-3 h-3 fill-[var(--accent)] text-[var(--accent)]" />}
                      </span>
                      <div className="flex items-center gap-0.5 opacity-80 group-hover:opacity-100">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleMovePage(idx, -1);
                          }}
                          disabled={idx === 0}
                          className="p-0.5 disabled:opacity-25"
                        >
                          <MoveUp className="w-3 h-3" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleMovePage(idx, 1);
                          }}
                          disabled={idx === doc.pages.length - 1}
                          className="p-0.5 disabled:opacity-25"
                        >
                          <MoveDown className="w-3 h-3" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDuplicatePage(idx);
                          }}
                          className="p-0.5"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          </aside>
        )}

        {/* PDF OUTLINE / TOC DRAWER */}
        {showPdfOutline && !distractionFree && (
          <aside className="w-64 border-r border-[var(--border-subtle)] bg-[var(--bg-secondary)] flex flex-col shrink-0 z-20">
            <div className="px-3.5 py-2.5 border-b border-[var(--border-subtle)] flex items-center justify-between">
              <span className="text-xs font-semibold">PDF Table of Contents</span>
              <button onClick={() => setShowPdfOutline(false)} className="p-1 text-[var(--text-secondary)]">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {pdfOutline.map((item, idx) => (
                <button
                  key={idx}
                  onClick={() => setCurrentPageIdx(Math.min(doc.pages.length - 1, Math.max(0, item.pageIndex)))}
                  className="w-full px-2.5 py-2 rounded-lg text-left text-xs hover:bg-[var(--bg-elevated)] flex items-center justify-between gap-2"
                >
                  <span className="truncate">{item.title}</span>
                  <span className="font-mono-tech text-[10px] text-[var(--text-secondary)]">
                    p.{item.pageIndex + 1}
                  </span>
                </button>
              ))}
            </div>
          </aside>
        )}

        {/* VIDEO LEARNING SPLIT PLAYER */}
        {showVideoPanel && !distractionFree && (
          <aside className="w-72 sm:w-80 border-r border-[var(--border-subtle)] bg-[var(--bg-secondary)] flex flex-col shrink-0 z-20 p-3 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold flex items-center gap-1.5">
                <Video className="w-3.5 h-3.5 text-[var(--accent)]" />
                Video Study Split
              </span>
              <button onClick={() => setShowVideoPanel(false)} className="p-1 text-[var(--text-secondary)]">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <input
              type="file"
              accept="video/*"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) setVideoUrl(URL.createObjectURL(f));
              }}
              className="text-[11px] file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:bg-[var(--accent-soft)] file:text-[var(--accent)]"
            />
            {videoUrl ? (
              <>
                <video ref={videoRef} src={videoUrl} controls className="w-full rounded-lg bg-black max-h-48" />
                <button
                  onClick={handleCaptureVideoFrame}
                  className="w-full py-2 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold"
                >
                  Capture Frame to Page
                </button>
              </>
            ) : (
              <p className="text-xs text-[var(--text-secondary)] py-6 text-center">
                Load a local lecture video (.mp4 / .webm) to watch alongside your notes and stamp frames directly onto the page.
              </p>
            )}
          </aside>
        )}

        {/* FLOATING LEFT QUICK-DOCK PRESET RAIL (Screenshot 164728) */}
        {showLeftQuickDock && !distractionFree && !embedded && (
          <div className="hidden lg:flex fixed left-3 top-1/2 -translate-y-1/2 z-20 flex-col items-center gap-1.5 px-1.5 py-2 rounded-2xl bg-[var(--bg-secondary)]/95 backdrop-blur border border-[var(--border-subtle)] shadow-lg">
            {(settings.penPresets || []).slice(0, 5).map((pr) => (
              <button
                key={pr.id}
                onClick={() => handleApplyPreset(pr)}
                title={`${pr.name} (${pr.width}px)`}
                className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[var(--bg-elevated)]"
              >
                <span
                  className="rounded-full border border-black/15"
                  style={{
                    backgroundColor: pr.color,
                    width: Math.max(10, Math.min(20, pr.width * 2.4)),
                    height: Math.max(10, Math.min(20, pr.width * 2.4)),
                  }}
                />
              </button>
            ))}
            <button
              onClick={handleSaveCurrentAsPreset}
              title="Save current pen to Quick Dock"
              className="w-8 h-8 rounded-full bg-[var(--bg-elevated)] hover:bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setPalmRejection((v) => !v)}
              title={palmRejection ? 'Stylus-Only Mode On' : 'Touch Drawing On'}
              className={`w-8 h-8 rounded-full text-[9px] font-mono-tech font-bold flex items-center justify-center ${
                palmRejection ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'text-[var(--text-secondary)]'
              }`}
            >
              PEN
            </button>
          </div>
        )}

        {/* INTERACTIVE VIEWPORT */}
        <div
          ref={viewportRef}
          onWheel={(e) => {
            if (viewMode === 'continuous') return;
            if (e.ctrlKey || e.metaKey) {
              e.preventDefault();
              const delta = e.deltaY > 0 ? -0.08 : 0.08;
              setZoom((z) => Number(Math.max(0.25, Math.min(3.0, z + delta)).toFixed(2)));
            } else {
              setPan((p) => ({ x: p.x - e.deltaX * 0.6, y: p.y - e.deltaY * 0.6 }));
            }
          }}
          className={`relative flex-1 ${
            viewMode === 'continuous'
              ? 'overflow-y-auto py-6 px-4 flex flex-col items-center gap-6'
              : 'overflow-hidden flex items-center justify-center gap-6'
          } bg-[var(--bg-main)]`}
        >
          {viewMode === 'continuous' ? (
            doc.pages.map((pg, idx) => (
              <div
                key={pg.id}
                onClick={() => {
                  if (idx !== safePageIdx) setCurrentPageIdx(idx);
                }}
                className={`relative shadow-xl border ${
                  idx === safePageIdx ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/25' : 'border-[var(--border-subtle)]'
                }`}
                style={{
                  width: dims.width * zoom,
                  height: dims.height * zoom,
                  transform: pg.pageRotation ? `rotate(${pg.pageRotation}deg)` : undefined,
                }}
              >
                {idx === safePageIdx ? (
                  <canvas
                    ref={canvasRef}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerUp}
                    style={{ width: dims.width * zoom, height: dims.height * zoom }}
                    className="ink-canvas-surface block cursor-crosshair"
                  />
                ) : (
                  <ContinuousPagePreview
                    page={pg}
                    pdfCanvas={doc.kind === 'pdf' ? pdfCacheRef.current.get(idx + 1) || null : null}
                    readingTheme={readingTheme}
                    width={dims.width * zoom}
                    height={dims.height * zoom}
                  />
                )}
                <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/55 text-white font-mono-tech text-[10px]">
                  Page {idx + 1}
                </span>
              </div>
            ))
          ) : (
            <>
              {/* Active Interactive Page Canvas */}
              <div
                className="relative shadow-2xl border border-[var(--border-subtle)]"
                style={{
                  width: dims.width * zoom,
                  height: dims.height * zoom,
                  transform: `translate(${pan.x}px, ${pan.y}px) rotate(${currentPage.pageRotation || 0}deg)`,
                }}
              >
                <canvas
                  ref={canvasRef}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  style={{
                    width: dims.width * zoom,
                    height: dims.height * zoom,
                    cursor:
                      activeTool === 'pan' || spacePressed || readOnlyMode
                        ? 'grab'
                        : activeTool === 'text' || activeTool === 'sticky'
                          ? 'text'
                          : 'crosshair',
                  }}
                  className="ink-canvas-surface block rounded-[2px]"
                />

                {/* Inline Text Box / Sticky Note Editor */}
                {editingTextBox && (
                  <div
                    style={{
                      left: editingTextBox.x * zoom,
                      top: editingTextBox.y * zoom,
                      width: editingTextBox.width * zoom,
                      minHeight: editingTextBox.height * zoom,
                    }}
                    className="absolute z-30 border-2 border-[var(--accent)] rounded-lg shadow-lg p-2 flex flex-col gap-1.5"
                  >
                    <div
                      className="absolute inset-0 rounded-md -z-10"
                      style={{
                        backgroundColor: editingTextBox.isStickyNote
                          ? editingTextBox.stickyColor || '#FEF08A'
                          : editingTextBox.bgColor || 'rgba(255,255,255,0.92)',
                      }}
                    />
                    <textarea
                      autoFocus
                      value={editingTextBox.text}
                      onChange={(e) => updateEditingTextBox({ text: e.target.value }, false)}
                      placeholder="Type note here..."
                      style={{
                        fontSize: Math.max(12, editingTextBox.fontSize * zoom),
                        color: editingTextBox.color,
                        fontWeight: editingTextBox.bold ? 700 : 500,
                        fontStyle: editingTextBox.italic ? 'italic' : 'normal',
                        textDecoration: [
                          editingTextBox.underline ? 'underline' : '',
                          editingTextBox.strikethrough ? 'line-through' : '',
                        ]
                          .filter(Boolean)
                          .join(' '),
                        textAlign: editingTextBox.align || 'left',
                      }}
                      className="w-full flex-1 min-h-[54px] bg-transparent resize-none focus:outline-none leading-snug"
                    />
                  </div>
                )}

                {/* FLOATING CONTEXTUAL POPOVER RIGHT BELOW ACTIVE TEXT BOX OR SELECTION (Screenshot 164626) */}
                {(editingTextBox || (selection?.bounds && !distractionFree)) && (
                  <div
                    style={{
                      left: Math.max(
                        12,
                        Math.min(
                          dims.width * zoom - 260,
                          (editingTextBox ? editingTextBox.x : selection!.bounds!.x) * zoom
                        )
                      ),
                      top:
                        (editingTextBox
                          ? editingTextBox.y + editingTextBox.height
                          : selection!.bounds!.y + selection!.bounds!.height) *
                          zoom +
                        10,
                    }}
                    className="absolute z-40 flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-subtle)] shadow-2xl whitespace-nowrap"
                  >
                    {editingTextBox ? (
                      <>
                        {(['#0F172A', '#EF4444', '#4F6EF7', '#10B981'] as const).map((c) => (
                          <button
                            key={c}
                            onClick={() => updateEditingTextBox({ color: c })}
                            className="w-4 h-4 rounded-full border border-black/20"
                            style={{ backgroundColor: c }}
                          />
                        ))}
                        <div className="w-px h-4 bg-[var(--border-subtle)] mx-0.5" />
                        <button
                          onClick={() =>
                            updateEditingTextBox({
                              fontFamily:
                                editingTextBox.fontFamily === 'sans'
                                  ? 'display'
                                  : editingTextBox.fontFamily === 'display'
                                    ? 'mono'
                                    : 'sans',
                            })
                          }
                          className="px-1.5 py-0.5 rounded text-[11px] font-medium hover:bg-[var(--bg-elevated)]"
                        >
                          {editingTextBox.fontFamily}
                        </button>
                        <button
                          onClick={() => {
                            commitPageChange({
                              ...currentPage,
                              textBoxes: currentPage.textBoxes.filter((t) => t.id !== editingTextBox.id),
                            });
                            setEditingTextId(null);
                          }}
                          className="p-1 text-[var(--danger)] hover:bg-[var(--bg-elevated)] rounded-full"
                          title="Delete text box"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setEditingTextId(null)}
                          className="px-2 py-0.5 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-[11px] font-semibold"
                        >
                          Done
                        </button>
                      </>
                    ) : (
                      selection && (
                        <>
                          {selection.textBoxIds.length === 1 && (
                            <button
                              onClick={() => {
                                setEditingTextId(selection.textBoxIds[0]);
                                setSelection(null);
                              }}
                              className="p-1.5 rounded-full hover:bg-[var(--bg-elevated)] text-[var(--accent)]"
                              title="Edit text"
                            >
                              <PenTool className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {['#0F172A', '#EF4444', '#4F6EF7', '#10B981'].map((c) => (
                            <button
                              key={c}
                              onClick={() => recolorSelectedItems(c)}
                              className="w-4 h-4 rounded-full border border-black/20"
                              style={{ backgroundColor: c }}
                              title="Recolor selection"
                            />
                          ))}
                          <button
                            onClick={duplicateSelectedItems}
                            className="p-1.5 rounded-full hover:bg-[var(--bg-elevated)]"
                            title="Duplicate"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          {onCopyClipboard && (
                            <button
                              onClick={copySelectionToClipboard}
                              className="px-2 py-1 rounded-full hover:bg-[var(--bg-elevated)] text-[11px] font-medium"
                              title="Copy to Split Clipboard"
                            >
                              Copy
                            </button>
                          )}
                          {(selection.shapeIds.length > 0 || selection.imageIds.length > 0) && (
                            <button
                              onClick={flipSelectedHorizontal}
                              className="p-1.5 rounded-full hover:bg-[var(--bg-elevated)]"
                              title="Flip Horizontal"
                            >
                              <FlipHorizontal className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {selection.imageIds.length > 0 && (
                            <button
                              onClick={() => reorderImageLayer('front')}
                              className="p-1.5 rounded-full hover:bg-[var(--bg-elevated)]"
                              title="Bring Forward"
                            >
                              <MoveUp className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            onClick={deleteSelectedItems}
                            className="p-1.5 rounded-full text-[var(--danger)] hover:bg-[var(--bg-elevated)]"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setSelection(null)}
                            className="p-1 rounded-full text-[var(--text-secondary)]"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )
                    )}
                  </div>
                )}
              </div>

              {/* Second page in Double-Page Spread Mode */}
              {viewMode === 'double' && safePageIdx + 1 < doc.pages.length && (
                <div
                  onClick={() => setCurrentPageIdx(safePageIdx + 1)}
                  className="hidden lg:block relative shadow-2xl border border-[var(--border-subtle)] cursor-pointer opacity-95 hover:opacity-100"
                  style={{
                    width: dims.width * zoom,
                    height: dims.height * zoom,
                    transform: `translate(${pan.x}px, ${pan.y}px)`,
                  }}
                >
                  <ContinuousPagePreview
                    page={doc.pages[safePageIdx + 1]}
                    pdfCanvas={doc.kind === 'pdf' ? pdfCacheRef.current.get(safePageIdx + 2) || null : null}
                    readingTheme={readingTheme}
                    width={dims.width * zoom}
                    height={dims.height * zoom}
                  />
                  <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/55 text-white font-mono-tech text-[10px]">
                    Page {safePageIdx + 2} (click to write)
                  </span>
                </div>
              )}
            </>
          )}

          {/* EXPANDABLE TOOL CONFIGURATION POPOVER */}
          {showToolConfig && !distractionFree && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-40 w-[320px] rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] shadow-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-display font-semibold text-xs uppercase tracking-wider text-[var(--text-secondary)]">
                  {activeTool} Settings
                </span>
                <button
                  onClick={() => setShowToolConfig(false)}
                  className="p-1 rounded text-[var(--text-secondary)]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {(activeTool === 'pen' || activeTool === 'pencil' || activeTool === 'shape') && (
                <>
                  {activeTool === 'pen' && (
                    <div className="grid grid-cols-4 gap-1">
                      {PEN_STYLES.map((ps) => (
                        <button
                          key={ps.id}
                          onClick={() => setPenStyle(ps.id)}
                          className={`py-1.5 px-1 rounded-lg text-[11px] border truncate ${
                            penStyle === ps.id
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-main)]'
                          }`}
                        >
                          {ps.label}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-1.5 flex-wrap">
                    {PEN_COLORS.map((c) => (
                      <button
                        key={c}
                        onClick={() => setPenColor(c)}
                        style={{ backgroundColor: c }}
                        className={`w-6 h-6 rounded-full border-2 ${
                          penColor === c ? 'border-[var(--accent)] scale-110' : 'border-[var(--border-subtle)]'
                        }`}
                      />
                    ))}
                    <input
                      type="color"
                      value={penColor}
                      onChange={(e) => setPenColor(e.target.value)}
                      className="w-6 h-6 rounded cursor-pointer bg-transparent border-0 p-0"
                    />
                  </div>

                  <label className="block space-y-1">
                    <span className="flex justify-between text-xs text-[var(--text-secondary)]">
                      <span>Stroke Width</span>
                      <span className="font-mono-tech">{penWidth.toFixed(1)}px</span>
                    </span>
                    <input
                      type="range"
                      min={1}
                      max={18}
                      step={0.5}
                      value={penWidth}
                      onChange={(e) => setPenWidth(Number(e.target.value))}
                      className="w-full accent-[var(--accent)]"
                    />
                  </label>

                  {activeTool === 'pen' && (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setPressureEnabled((v) => !v)}
                        className="flex-1 px-2.5 py-1.5 rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)] text-[11px] flex items-center justify-between"
                      >
                        <span>Pressure</span>
                        <span className="font-mono-tech text-[var(--accent)]">{pressureEnabled ? 'ON' : 'OFF'}</span>
                      </button>
                      <button
                        onClick={handleSaveCurrentAsPreset}
                        className="px-2.5 py-1.5 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-semibold"
                      >
                        + Save Preset
                      </button>
                    </div>
                  )}

                  {activeTool === 'pencil' && (
                    <label className="block space-y-1">
                      <span className="flex justify-between text-xs text-[var(--text-secondary)]">
                        <span>Graphite Opacity</span>
                        <span className="font-mono-tech">{Math.round(pencilOpacity * 100)}%</span>
                      </span>
                      <input
                        type="range"
                        min={0.25}
                        max={0.95}
                        step={0.05}
                        value={pencilOpacity}
                        onChange={(e) => setPencilOpacity(Number(e.target.value))}
                        className="w-full accent-[var(--accent)]"
                      />
                    </label>
                  )}
                </>
              )}

              {activeTool === 'highlighter' && (
                <>
                  <div className="flex items-center gap-2">
                    {HIGHLIGHTER_COLORS.map((c) => (
                      <button
                        key={c}
                        onClick={() => setHighlighterColor(c)}
                        style={{ backgroundColor: c }}
                        className={`w-7 h-7 rounded-full border-2 ${
                          highlighterColor === c ? 'border-[var(--text-primary)] scale-110' : 'border-transparent'
                        }`}
                      />
                    ))}
                  </div>
                  <label className="block space-y-1">
                    <span className="flex justify-between text-xs text-[var(--text-secondary)]">
                      <span>Width</span>
                      <span className="font-mono-tech">{highlighterWidth}px</span>
                    </span>
                    <input
                      type="range"
                      min={8}
                      max={38}
                      step={2}
                      value={highlighterWidth}
                      onChange={(e) => setHighlighterWidth(Number(e.target.value))}
                      className="w-full accent-[var(--accent)]"
                    />
                  </label>
                  <button
                    onClick={() => setHighlighterStraight((v) => !v)}
                    className="w-full px-3 py-2 rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)] flex items-center justify-between text-xs"
                  >
                    <span>Snap Straight Line</span>
                    <span className="font-mono-tech text-[var(--accent)]">{highlighterStraight ? 'ON' : 'OFF'}</span>
                  </button>
                </>
              )}

              {activeTool === 'eraser' && (
                <>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { id: 'stroke', label: 'Whole Stroke' },
                        { id: 'pixel', label: 'Precision Area' },
                        { id: 'ink-only', label: 'Ink Only' },
                        { id: 'highlighter-only', label: 'Highlighter Only' },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        onClick={() => setEraserMode(m.id)}
                        className={`py-2 px-2 rounded-lg text-[11px] font-medium border ${
                          eraserMode === m.id
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-main)]'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                  <label className="block space-y-1">
                    <span className="flex justify-between text-xs text-[var(--text-secondary)]">
                      <span>Eraser Radius</span>
                      <span className="font-mono-tech">{eraserSize}px</span>
                    </span>
                    <input
                      type="range"
                      min={8}
                      max={48}
                      step={2}
                      value={eraserSize}
                      onChange={(e) => setEraserSize(Number(e.target.value))}
                      className="w-full accent-[var(--accent)]"
                    />
                  </label>
                </>
              )}

              {activeTool === 'lasso' && (
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'freeform', label: 'Freeform Loop' },
                      { id: 'rectangle', label: 'Rectangle Box' },
                    ] as const
                  ).map((lm) => (
                    <button
                      key={lm.id}
                      onClick={() => setLassoMode(lm.id)}
                      className={`py-2 rounded-lg text-xs border ${
                        lassoMode === lm.id
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-main)]'
                      }`}
                    >
                      {lm.label}
                    </button>
                  ))}
                </div>
              )}

              {activeTool === 'tape' && (
                <>
                  <div className="flex items-center gap-2">
                    {['#F59E0B', '#4F6EF7', '#10B981', '#EC4899', '#334155'].map((c) => (
                      <button
                        key={c}
                        onClick={() => setTapeColor(c)}
                        style={{ backgroundColor: c }}
                        className={`w-6 h-6 rounded-full border-2 ${
                          tapeColor === c ? 'border-[var(--text-primary)] scale-110' : 'border-transparent'
                        }`}
                      />
                    ))}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['striped', 'solid', 'dots'] as const).map((ptn) => (
                      <button
                        key={ptn}
                        onClick={() => setTapePattern(ptn)}
                        className={`py-1.5 rounded-lg text-xs capitalize border ${
                          tapePattern === ptn
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-main)]'
                        }`}
                      >
                        {ptn}
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    Drag horizontally over an answer to mask it. Tap placed tape anytime to reveal or hide!
                  </p>
                </>
              )}

              {activeTool === 'table' && (
                <div className="space-y-2 text-xs">
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="text-[var(--text-secondary)]">Rows ({tableRows})</span>
                      <input
                        type="range"
                        min={2}
                        max={8}
                        value={tableRows}
                        onChange={(e) => setTableRows(Number(e.target.value))}
                        className="w-full accent-[var(--accent)]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[var(--text-secondary)]">Cols ({tableCols})</span>
                      <input
                        type="range"
                        min={2}
                        max={6}
                        value={tableCols}
                        onChange={(e) => setTableCols(Number(e.target.value))}
                        className="w-full accent-[var(--accent)]"
                      />
                    </label>
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    Tap the page to insert a new table, or tap any cell to edit text.
                  </p>
                </div>
              )}

              {activeTool === 'shape' && (
                <>
                  <div className="grid grid-cols-4 gap-1.5">
                    {SHAPE_KINDS.map((s) => (
                      <button
                        key={s.id}
                        onClick={() => setShapeKind(s.id)}
                        className={`py-1.5 px-1 rounded-md text-[11px] border truncate ${
                          shapeKind === s.id
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-main)]'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                  <label className="block space-y-1">
                    <span className="flex justify-between text-xs text-[var(--text-secondary)]">
                      <span>Fill Opacity</span>
                      <span className="font-mono-tech">{Math.round(shapeFillOpacity * 100)}%</span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={0.6}
                      step={0.05}
                      value={shapeFillOpacity}
                      onChange={(e) => setShapeFillOpacity(Number(e.target.value))}
                      className="w-full accent-[var(--accent)]"
                    />
                  </label>
                </>
              )}
            </div>
          )}

          {/* RULER ANGLE CONTROL BAR */}
          {rulerEnabled && !distractionFree && (
            <div className="absolute top-3 left-4 z-30 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--bg-secondary)]/95 border border-[var(--border-subtle)] shadow-lg text-xs">
              <RulerIcon className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span className="font-mono-tech">{Math.round(ruler.angleDeg)}°</span>
              <button
                onClick={() => setRuler((r) => ({ ...r, angleDeg: r.angleDeg - 15 }))}
                className="px-1.5 py-0.5 rounded hover:bg-[var(--bg-elevated)]"
              >
                -15°
              </button>
              <button
                onClick={() => setRuler((r) => ({ ...r, angleDeg: 0 }))}
                className="px-1.5 py-0.5 rounded hover:bg-[var(--bg-elevated)]"
              >
                0°
              </button>
              <button
                onClick={() => setRuler((r) => ({ ...r, angleDeg: 45 }))}
                className="px-1.5 py-0.5 rounded hover:bg-[var(--bg-elevated)]"
              >
                45°
              </button>
              <button
                onClick={() => setRuler((r) => ({ ...r, angleDeg: r.angleDeg + 15 }))}
                className="px-1.5 py-0.5 rounded hover:bg-[var(--bg-elevated)]"
              >
                +15°
              </button>
              <button
                onClick={() => setRulerEnabled(false)}
                className="p-1 text-[var(--text-secondary)]"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}

          {/* MAGNIFIED ZOOM WRITING BOX LOUPE (Docked Bottom Panel) */}
          {zoomBoxEnabled && !distractionFree && (
            <div className="absolute bottom-14 left-1/2 -translate-x-1/2 z-30 w-[min(94vw,660px)] rounded-2xl bg-[var(--bg-secondary)] border-2 border-amber-500/70 shadow-2xl p-2.5 space-y-2">
              <div className="flex items-center justify-between text-xs px-1">
                <span className="font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                  <ZoomIn className="w-3.5 h-3.5" />
                  Magnified Writing Box
                </span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() =>
                      setZoomBoxRect((r) => ({ ...r, x: Math.max(20, r.x - 160) }))
                    }
                    className="px-2 py-0.5 rounded bg-[var(--bg-elevated)]"
                  >
                    ← Prev
                  </button>
                  <button
                    onClick={() =>
                      setZoomBoxRect((r) => ({
                        ...r,
                        x: Math.min(dims.width - r.width - 20, r.x + 160),
                      }))
                    }
                    className="px-2 py-0.5 rounded bg-[var(--bg-elevated)]"
                  >
                    Next →
                  </button>
                  <button
                    onClick={() =>
                      setZoomBoxRect((r) => ({
                        ...r,
                        x: 60,
                        y: Math.min(dims.height - r.height - 20, r.y + currentPage.paper.lineSpacing * 2),
                      }))
                    }
                    className="px-2 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)] font-semibold"
                  >
                    Next Line ↵
                  </button>
                  <button
                    onClick={() => setZoomBoxEnabled(false)}
                    className="p-1 text-[var(--text-secondary)]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <canvas
                ref={zoomLoupeCanvasRef}
                width={640}
                height={220}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  loupeDrawingRef.current = true;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const sc = Math.min(640 / zoomBoxRect.width, 220 / zoomBoxRect.height);
                  const px = zoomBoxRect.x + ((e.clientX - rect.left) / rect.width) * (640 / sc);
                  const py = zoomBoxRect.y + ((e.clientY - rect.top) / rect.height) * (220 / sc);
                  loupeStrokeRef.current = {
                    id: `st-loupe-${Date.now()}`,
                    tool: 'pen',
                    penStyle,
                    color: penColor,
                    width: penWidth,
                    opacity: 1,
                    pressureEnabled,
                    points: [{ x: px, y: py, pressure: e.pressure || 0.65, t: Date.now() }],
                  };
                  redrawZoomLoupe();
                }}
                onPointerMove={(e) => {
                  if (!loupeDrawingRef.current || !loupeStrokeRef.current) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const sc = Math.min(640 / zoomBoxRect.width, 220 / zoomBoxRect.height);
                  const px = zoomBoxRect.x + ((e.clientX - rect.left) / rect.width) * (640 / sc);
                  const py = zoomBoxRect.y + ((e.clientY - rect.top) / rect.height) * (220 / sc);
                  loupeStrokeRef.current.points.push({ x: px, y: py, pressure: e.pressure || 0.65, t: Date.now() });
                  redrawZoomLoupe();
                }}
                onPointerUp={() => {
                  loupeDrawingRef.current = false;
                  const st = loupeStrokeRef.current;
                  loupeStrokeRef.current = null;
                  if (st && st.points.length >= 1) {
                    commitPageChange({
                      ...currentPage,
                      strokes: [...currentPage.strokes, st],
                    });
                  }
                }}
                className="w-full h-[180px] rounded-xl border border-[var(--border-subtle)] ink-canvas-surface cursor-crosshair bg-white"
              />
            </div>
          )}

          {/* BOTTOM PAGE & ZOOM PILL */}
          {!distractionFree && (
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--bg-secondary)]/95 backdrop-blur border border-[var(--border-subtle)] shadow-lg">
              <button
                onClick={() => setCurrentPageIdx((i) => Math.max(0, i - 1))}
                disabled={safePageIdx === 0}
                className="p-1.5 rounded-full hover:bg-[var(--bg-elevated)] disabled:opacity-30"
                aria-label="Previous page"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono-tech text-xs px-1 whitespace-nowrap">
                {safePageIdx + 1} / {doc.pages.length}
              </span>
              <button
                onClick={() => setCurrentPageIdx((i) => Math.min(doc.pages.length - 1, i + 1))}
                disabled={safePageIdx >= doc.pages.length - 1}
                className="p-1.5 rounded-full hover:bg-[var(--bg-elevated)] disabled:opacity-30"
                aria-label="Next page"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>

              <div className="w-px h-4 bg-[var(--border-subtle)] mx-0.5" />

              <button
                onClick={() => setZoom((z) => Number(Math.max(0.25, z - 0.1).toFixed(2)))}
                className="p-1.5 rounded-full hover:bg-[var(--bg-elevated)]"
                aria-label="Zoom out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => fitToScreen('page')}
                className="font-mono-tech text-xs px-1.5 py-0.5 rounded hover:bg-[var(--bg-elevated)] whitespace-nowrap"
                title="Fit page"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                onClick={() => setZoom((z) => Number(Math.min(3, z + 0.1).toFixed(2)))}
                className="p-1.5 rounded-full hover:bg-[var(--bg-elevated)]"
                aria-label="Zoom in"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setShowLeftQuickDock((v) => !v)}
                className="hidden lg:inline px-2 py-0.5 rounded-full text-[11px] hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
                title="Toggle Quick Preset Dock"
              >
                Dock
              </button>
            </div>
          )}

          {/* DISTRACTION-FREE EXIT */}
          {distractionFree && (
            <button
              onClick={() => setDistractionFree(false)}
              className="fixed top-4 right-4 z-50 px-3 py-2 rounded-full bg-[var(--bg-secondary)]/90 border border-[var(--border-subtle)] text-xs font-medium flex items-center gap-2 shadow-lg"
            >
              <Minimize2 className="w-3.5 h-3.5 text-[var(--accent)]" />
              Exit Fullscreen
            </button>
          )}
        </div>
      </div>

      {/* INLINE TABLE CELL EDITOR MODAL */}
      {editingCell && activeTableObj && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] shadow-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-display font-semibold text-sm">
                Edit Table Cell (R{editingCell.row + 1}, C{editingCell.col + 1})
              </span>
              <button onClick={() => setEditingCell(null)} className="p-1 text-[var(--text-secondary)]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              autoFocus
              value={activeTableObj.cells[editingCell.row]?.[editingCell.col]?.text || ''}
              onChange={(e) => {
                const val = e.target.value;
                commitPageChange(
                  {
                    ...currentPage,
                    tables: (currentPage.tables || []).map((t) => {
                      if (t.id !== activeTableObj.id) return t;
                      const nextCells = t.cells.map((r, ri) =>
                        r.map((c, ci) =>
                          ri === editingCell.row && ci === editingCell.col ? { ...c, text: val } : c
                        )
                      );
                      return { ...t, cells: nextCells };
                    }),
                  },
                  false
                );
              }}
              className="w-full px-3 py-2 rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)] text-sm focus:outline-none focus:border-[var(--accent)]"
            />
            <div className="flex flex-wrap gap-1.5 text-xs">
              <button
                onClick={() => {
                  commitPageChange({
                    ...currentPage,
                    tables: (currentPage.tables || []).map((t) =>
                      t.id === activeTableObj.id
                        ? {
                            ...t,
                            rows: t.rows + 1,
                            height: t.height + 40,
                            cells: [...t.cells, Array.from({ length: t.cols }, () => ({ text: '' }))],
                          }
                        : t
                    ),
                  });
                }}
                className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)]"
              >
                + Row
              </button>
              <button
                onClick={() => {
                  commitPageChange({
                    ...currentPage,
                    tables: (currentPage.tables || []).map((t) =>
                      t.id === activeTableObj.id
                        ? {
                            ...t,
                            cols: t.cols + 1,
                            width: t.width + 95,
                            cells: t.cells.map((row, ri) => [
                              ...row,
                              { text: ri === 0 ? `Header ${t.cols + 1}` : '', bold: ri === 0 },
                            ]),
                          }
                        : t
                    ),
                  });
                }}
                className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)]"
              >
                + Col
              </button>
              <button
                onClick={() => {
                  commitPageChange({
                    ...currentPage,
                    tables: (currentPage.tables || []).filter((t) => t.id !== activeTableObj.id),
                  });
                  setEditingCell(null);
                }}
                className="px-2.5 py-1.5 rounded-lg text-[var(--danger)] hover:bg-[var(--bg-elevated)] ml-auto"
              >
                Delete Table
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PAPER STYLE CUSTOMIZATION MODAL */}
      {showPaperPanel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
              <h3 className="font-display font-semibold text-base">Paper Template &amp; Appearance</h3>
              <button
                onClick={() => setShowPaperPanel(false)}
                className="p-2 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {TEMPLATE_CATALOG.map((tpl) => {
                  const active = currentPage.paper.template === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      onClick={() =>
                        commitPageChange({
                          ...currentPage,
                          paper: { ...currentPage.paper, template: tpl.id as PageTemplateId },
                        })
                      }
                      className={`p-2 rounded-lg border text-left ink-transition ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-main)] hover:bg-[var(--bg-elevated)]'
                      }`}
                    >
                      <div className="h-14 rounded overflow-hidden border border-[var(--border-subtle)] mb-1.5">
                        <TemplatePreviewMini template={tpl.id} paper={currentPage.paper} />
                      </div>
                      <div className="text-[11px] font-medium truncate">{tpl.title}</div>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-2">
                <span className="text-xs font-medium text-[var(--text-secondary)]">Paper Tint</span>
                <div className="flex flex-wrap gap-2">
                  {PAPER_BACKGROUNDS.map((bg) => (
                    <button
                      key={bg.id}
                      onClick={() =>
                        commitPageChange({
                          ...currentPage,
                          paper: { ...currentPage.paper, backgroundColor: bg.bg, lineColor: bg.line },
                        })
                      }
                      className={`px-3 py-2 rounded-lg border text-xs flex items-center gap-2 ${
                        currentPage.paper.backgroundColor === bg.bg
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-main)]'
                      }`}
                    >
                      <span className="w-4 h-4 rounded-full border border-black/15" style={{ backgroundColor: bg.bg }} />
                      {bg.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* OCR MODAL */}
      {(ocrResult || ocrError) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[var(--accent)]" />
                <h3 className="font-display font-semibold text-base">Handwriting &amp; Math Recognition</h3>
              </div>
              <button
                onClick={() => {
                  setOcrResult(null);
                  setOcrError(null);
                }}
                className="p-2 rounded-lg text-[var(--text-secondary)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              {ocrError ? (
                <div className="p-3.5 rounded-lg bg-[var(--danger)]/10 border border-[var(--danger)]/30 text-xs text-[var(--danger)]">
                  {ocrError}
                </div>
              ) : (
                ocrResult && (
                  <>
                    {ocrResult.summary && <p className="text-xs text-[var(--text-secondary)]">{ocrResult.summary}</p>}
                    <div className="p-3 rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)] text-xs whitespace-pre-wrap max-h-40 overflow-y-auto">
                      {ocrResult.recognizedText || 'No handwritten text detected on this page.'}
                    </div>
                    {ocrResult.mathExpressions.length > 0 && (
                      <div className="p-3 rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)] font-mono-tech text-xs space-y-1">
                        {ocrResult.mathExpressions.map((expr, i) => (
                          <div key={i}>{expr}</div>
                        ))}
                      </div>
                    )}
                  </>
                )
              )}
            </div>
            <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-main)]">
              {ocrResult?.recognizedText && (
                <button
                  onClick={() => {
                    const textVal = [ocrResult.recognizedText, ...ocrResult.mathExpressions].filter(Boolean).join('\n');
                    const newTb: CanvasTextBox = {
                      id: `tb-${Date.now()}`,
                      x: 64,
                      y: 64,
                      width: 360,
                      height: 120,
                      text: textVal,
                      fontSize: 15,
                      color: currentPage.paper.backgroundColor === '#FFFFFF' ? '#0F172A' : '#F0F0F3',
                      fontFamily: 'sans',
                      rotation: 0,
                    };
                    commitPageChange({
                      ...currentPage,
                      textBoxes: [...currentPage.textBoxes, newTb],
                    });
                    setOcrResult(null);
                    onNotify('Converted handwriting inserted onto page.');
                  }}
                  className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-fg)]"
                >
                  Convert to Text Box
                </button>
              )}
              <button
                onClick={() => {
                  setOcrResult(null);
                  setOcrError(null);
                }}
                className="px-3.5 py-2 rounded-lg text-xs text-[var(--text-secondary)]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* AI STUDY ASSISTANT DRAWER */}
      <AiAssistantDrawer
        open={showAiDrawer}
        doc={doc}
        pageTextContext={pageTextContext}
        getPageImageDataUrl={() => canvasRef.current?.toDataURL('image/png') || null}
        onClose={() => setShowAiDrawer(false)}
        onInsertTextToPage={(txt) => {
          const newTb: CanvasTextBox = {
            id: `tb-${Date.now()}`,
            x: 56,
            y: 72,
            width: 380,
            height: 160,
            text: txt,
            fontSize: 14,
            color: currentPage.paper.backgroundColor === '#FFFFFF' ? '#0F172A' : '#F0F0F3',
            fontFamily: 'sans',
            bgColor: 'rgba(79, 110, 247, 0.08)',
            borderColor: 'rgba(79, 110, 247, 0.3)',
            rotation: 0,
          };
          commitPageChange({
            ...currentPage,
            textBoxes: [...currentPage.textBoxes, newTb],
          });
        }}
        onSaveFlashcardDeck={onSaveFlashcardDeck}
        onCreateMindMapDoc={onCreateMindMapDoc}
        onNotify={onNotify}
      />

      {/* IMAGE INSERTION & CROP MODAL */}
      <ImageCropModal
        open={showImageModal}
        onClose={() => setShowImageModal(false)}
        onInsert={(srcDataUrl, width, height) => {
          const item: CanvasImageItem = {
            id: `img-${Date.now()}`,
            x: Math.max(40, dims.width / 2 - width / 2),
            y: Math.max(40, dims.height / 2 - height / 2),
            width,
            height,
            srcDataUrl,
            rotation: 0,
            opacity: 1,
            zIndex: currentPage.images.length + 1,
          };
          commitPageChange({
            ...currentPage,
            images: [...currentPage.images, item],
          });
          setActiveTool('lasso');
          setSelection({
            ...EMPTY_SELECTION,
            imageIds: [item.id],
            bounds: { x: item.x - 8, y: item.y - 8, width: item.width + 16, height: item.height + 16 },
          });
          onNotify('Image inserted. Drag corners to resize or top handle to rotate.');
        }}
      />

      {/* EXPORT & SHARE MODAL */}
      <ExportModal
        open={showExportModal}
        doc={doc}
        currentPageIndex={safePageIdx}
        pdfBytes={pdfBytes}
        onSaveToGoogleDrive={onSaveToGoogleDrive}
        onClose={() => setShowExportModal(false)}
        onNotify={onNotify}
      />
    </div>
  );
};

const ContinuousPagePreview: React.FC<{
  page: NotebookPage;
  pdfCanvas: HTMLCanvasElement | null;
  readingTheme: 'normal' | 'night' | 'sepia';
  width: number;
  height: number;
}> = ({ page, pdfCanvas, readingTheme, width, height }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dims = getPaperDimensions(page.paper.size, page.paper.orientation);
    c.width = dims.width;
    c.height = dims.height;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    renderFullPageToCanvas(ctx, page, { pdfBackgroundCanvas: pdfCanvas, readingTheme });
  }, [page, pdfCanvas, readingTheme]);
  return <canvas ref={ref} style={{ width, height }} className="block" />;
};

const PageMiniThumbnail: React.FC<{ page: NotebookPage }> = ({ page }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const dims = getPaperDimensions(page.paper.size, page.paper.orientation);
    c.width = 160;
    c.height = Math.round((dims.height / dims.width) * 160);
    ctx.save();
    ctx.scale(160 / dims.width, c.height / dims.height);
    renderFullPageToCanvas(ctx, page);
    ctx.restore();
  }, [page]);
  return <canvas ref={ref} className="w-full h-auto rounded border border-[var(--border-subtle)]" />;
};

const TemplatePreviewMini: React.FC<{
  template: PageTemplateId;
  paper: NotebookPage['paper'];
}> = ({ template, paper }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    c.width = 160;
    c.height = 100;
    ctx.save();
    ctx.scale(0.22, 0.22);
    drawPaperTemplate(ctx, 720, 450, { ...paper, template });
    ctx.restore();
  }, [template, paper]);
  return <canvas ref={ref} className="w-full h-full object-cover" />;
};
