export type ToolType =
  | 'pen'
  | 'pencil'
  | 'highlighter'
  | 'eraser'
  | 'tape'
  | 'lasso'
  | 'shape'
  | 'text'
  | 'sticky'
  | 'table'
  | 'image'
  | 'ruler'
  | 'laser'
  | 'zoombox'
  | 'pan';

export type PenStyle =
  | 'ballpoint'
  | 'fountain'
  | 'pencil'
  | 'mechanical'
  | 'brush'
  | 'calligraphy'
  | 'fineliner'
  | 'marker';

export interface PenPreset {
  id: string;
  name: string;
  tool: 'pen' | 'pencil' | 'highlighter';
  penStyle: PenStyle;
  color: string;
  width: number;
  opacity: number;
  pressureEnabled: boolean;
  stabilization: number;
}

export type EraserMode = 'stroke' | 'pixel' | 'ink-only' | 'highlighter-only';
export type LassoMode = 'freeform' | 'rectangle';

export type ShapeKind =
  | 'line'
  | 'arrow'
  | 'double-arrow'
  | 'rect'
  | 'rounded-rect'
  | 'circle'
  | 'triangle'
  | 'star'
  | 'speech-bubble'
  | 'callout'
  | 'cloud'
  | 'freeform';

export type PageTemplateId =
  | 'blank'
  | 'ruled'
  | 'narrow-ruled'
  | 'wide-ruled'
  | 'college-ruled'
  | 'grid'
  | 'small-grid'
  | 'large-grid'
  | 'dotted'
  | 'cornell'
  | 'music'
  | 'engineering'
  | 'isometric'
  | 'math'
  | 'physics-chem'
  | 'todo'
  | 'daily-planner'
  | 'weekly-planner'
  | 'monthly-planner'
  | 'meeting'
  | 'project'
  | 'revision';

export type PaperSizeId = 'A4' | 'Letter' | 'Legal' | 'A5' | 'Tablet' | 'Infinite';
export type PageOrientation = 'portrait' | 'landscape';

export interface StrokePoint {
  x: number;
  y: number;
  pressure: number;
  t: number;
}

export interface InkStroke {
  id: string;
  tool: 'pen' | 'pencil' | 'highlighter';
  penStyle?: PenStyle;
  color: string;
  width: number;
  opacity: number;
  points: StrokePoint[];
  pressureEnabled: boolean;
  annotationKind?: 'normal' | 'underline' | 'strike';
  locked?: boolean;
  audioTimestampSec?: number;
}

export interface CanvasShape {
  id: string;
  kind: ShapeKind;
  x: number;
  y: number;
  width: number;
  height: number;
  strokeColor: string;
  fillColor: string;
  fillOpacity: number;
  strokeWidth: number;
  rotation: number;
  points?: { x: number; y: number }[];
  locked?: boolean;
  flippedX?: boolean;
  flippedY?: boolean;
}

export interface CanvasTextBox {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
  fontSize: number;
  color: string;
  fontFamily: 'sans' | 'display' | 'mono';
  rotation: number;
  isStickyNote?: boolean;
  stickyColor?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  align?: 'left' | 'center' | 'right';
  bgColor?: string;
  borderColor?: string;
  listType?: 'none' | 'bullet' | 'numbered';
  locked?: boolean;
}

export interface CanvasImageItem {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  srcDataUrl: string;
  rotation: number;
  opacity: number;
  zIndex: number;
  locked?: boolean;
  flippedX?: boolean;
  flippedY?: boolean;
  caption?: string;
  borderColor?: string;
  borderWidth?: number;
}

export interface TapeItem {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  opacity: number;
  pattern: 'solid' | 'striped' | 'dots';
  rotation: number;
  revealed: boolean;
  label?: string;
  locked?: boolean;
}

export interface TableCell {
  text: string;
  bgColor?: string;
  textColor?: string;
  align?: 'left' | 'center' | 'right';
  bold?: boolean;
}

export interface TableItem {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rows: number;
  cols: number;
  borderColor: string;
  headerBg: string;
  cells: TableCell[][];
  locked?: boolean;
}

export interface PaperConfig {
  template: PageTemplateId;
  backgroundColor: string;
  lineColor: string;
  lineSpacing: number;
  lineOpacity: number;
  size: PaperSizeId;
  orientation: PageOrientation;
  showMargins?: boolean;
}

export interface NotebookPage {
  id: string;
  order: number;
  paper: PaperConfig;
  strokes: InkStroke[];
  shapes: CanvasShape[];
  textBoxes: CanvasTextBox[];
  images: CanvasImageItem[];
  tapes?: TapeItem[];
  tables?: TableItem[];
  pageRotation?: 0 | 90 | 180 | 270;
  bookmarked?: boolean;
  recognizedText?: string;
  updatedAt: number;
}

export type CoverPatternId = 'minimal' | 'architectural' | 'grid' | 'spine' | 'monogram' | 'contour';

export interface NotebookCover {
  pattern: CoverPatternId;
  primaryColor: string;
  accentColor: string;
  badgeText?: string;
}

export type DocumentKind = 'notebook' | 'drawing' | 'pdf' | 'mindmap' | 'textnote';

export interface MindMapNode {
  id: string;
  x: number;
  y: number;
  text: string;
  parentId: string | null;
  color: string;
  textColor: string;
  shape: 'rounded' | 'pill' | 'rect' | 'diamond';
  collapsed?: boolean;
  notes?: string;
}

export interface MindMapEdge {
  id: string;
  fromId: string;
  toId: string;
  style: 'curved' | 'elbow' | 'straight';
  dashed?: boolean;
  arrow?: boolean;
  label?: string;
}

export interface MindMapData {
  nodes: MindMapNode[];
  edges: MindMapEdge[];
}

export interface InkDocument {
  id: string;
  kind: DocumentKind;
  title: string;
  subject: string;
  tags: string[];
  folderId: string | null;
  workspaceId: string;
  starred: boolean;
  pinned?: boolean;
  trashed: boolean;
  trashedAt?: number;
  createdAt: number;
  updatedAt: number;
  lastOpenedAt: number;
  cover: NotebookCover;
  paperDefaults: PaperConfig;
  pages: NotebookPage[];
  pdfDataKey?: string;
  pdfPageCount?: number;
  viewMode?: 'single' | 'continuous' | 'double';
  readingTheme?: 'normal' | 'night' | 'sepia';
  mindMapData?: MindMapData;
  audioRecordingIds?: string[];
  lastPageIdx?: number;
  passwordHash?: string;
  passwordSalt?: string;
  passwordHint?: string;
  driveFileId?: string;
  driveSyncedAt?: number;
}

export interface FolderItem {
  id: string;
  name: string;
  color: string;
  parentId?: string | null;
  icon?: string;
  description?: string;
  pinned?: boolean;
  starred?: boolean;
  passwordHash?: string;
  passwordSalt?: string;
  passwordHint?: string;
  workspaceId: string;
  createdAt: number;
}

export interface WorkspaceItem {
  id: string;
  name: string;
  role: string;
}

export interface FlashcardItem {
  id: string;
  front: string;
  back: string;
  hint?: string;
  tags: string[];
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  dueAt: number;
  lastReviewedAt?: number;
}

export interface FlashcardDeck {
  id: string;
  title: string;
  subject: string;
  color: string;
  folderId: string | null;
  linkedDocId?: string;
  cards: FlashcardItem[];
  createdAt: number;
  updatedAt: number;
}

export interface AudioMarker {
  id: string;
  timeSec: number;
  label: string;
  pageIndex: number;
}

export interface AudioRecordingItem {
  id: string;
  title: string;
  docId?: string;
  pageIndex?: number;
  durationSec: number;
  mimeType: string;
  audioBase64: string;
  transcript?: string;
  summary?: string;
  markers: AudioMarker[];
  createdAt: number;
}

export interface OpenTab {
  id: string;
  docId: string;
  pinned?: boolean;
}

export type ThemeMode = 'dark' | 'light' | 'system';
export type InterfaceDensity = 'comfortable' | 'compact';

export interface AppSettings {
  theme: ThemeMode;
  accentColor: string;
  density: InterfaceDensity;
  defaultTool: 'pen' | 'pencil' | 'highlighter';
  defaultColor: string;
  defaultThickness: number;
  palmRejection: boolean;
  pressureSensitivity: boolean;
  autoShapeSnap: boolean;
  threeFingerUndo: boolean;
  doubleTapToZoom: boolean;
  toolbarHandedness: 'right' | 'left';
  defaultPaper: PageTemplateId;
  defaultSize: PaperSizeId;
  defaultOrientation: PageOrientation;
  defaultCoverColor: string;
  libraryViewMode: 'grid' | 'list' | 'compact';
  thumbnailSize: 'small' | 'medium' | 'large';
  gridColumns: 3 | 4 | 5;
  defaultZoom: number;
  reduceMotion: boolean;
  pinLockEnabled: boolean;
  pinCode: string;
  lockMode?: 'pin' | 'password';
  appPasswordHash?: string;
  appPasswordSalt?: string;
  appPasswordHint?: string;
  autoLockMinutes?: number;
  autosaveEnabled: boolean;
  syncEnabled: boolean;
  notificationsEnabled: boolean;
  language: string;
  userName: string;
  userEmail: string;
  penPresets: PenPreset[];
}

export interface AppNotification {
  id: string;
  title: string;
  detail: string;
  timestamp: number;
  read: boolean;
}

export type ActiveNavSection =
  | 'home'
  | 'library'
  | 'workspace'
  | 'recent'
  | 'starred'
  | 'folders'
  | 'pdfs'
  | 'drawings'
  | 'mindmaps'
  | 'flashcards'
  | 'recordings'
  | 'templates'
  | 'trash'
  | 'search'
  | 'settings';

export interface SelectionState {
  strokeIds: string[];
  shapeIds: string[];
  textBoxIds: string[];
  imageIds: string[];
  tapeIds: string[];
  tableIds: string[];
  bounds: { x: number; y: number; width: number; height: number } | null;
}
