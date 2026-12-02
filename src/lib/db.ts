import {
  AppNotification,
  AppSettings,
  AudioRecordingItem,
  FlashcardDeck,
  FolderItem,
  InkDocument,
  NotebookPage,
  PaperConfig,
  PenPreset,
  WorkspaceItem,
} from '../types/ink';
import { createSamplePointsForLine } from './inkRenderer';
import { createSampleStudyPdfBytes } from './pdfUtils';

const DB_NAME = 'pratik_ink_db';
const DB_VERSION = 2;

const STORES = {
  DOCUMENTS: 'documents',
  FOLDERS: 'folders',
  PDFS: 'pdfs',
  SETTINGS: 'settings',
  META: 'meta',
  FLASHCARDS: 'flashcards',
  RECORDINGS: 'recordings',
} as const;

export const DEFAULT_PEN_PRESETS: PenPreset[] = [
  {
    id: 'preset-fountain',
    name: 'Fountain',
    tool: 'pen',
    penStyle: 'fountain',
    color: '#1E293B',
    width: 2.5,
    opacity: 1,
    pressureEnabled: true,
    stabilization: 0.35,
  },
  {
    id: 'preset-accent',
    name: 'Lavender Ink',
    tool: 'pen',
    penStyle: 'ballpoint',
    color: '#7C5CFF',
    width: 2.5,
    opacity: 1,
    pressureEnabled: true,
    stabilization: 0.25,
  },
  {
    id: 'preset-coral',
    name: 'Annotation Red',
    tool: 'pen',
    penStyle: 'fineliner',
    color: '#EF4444',
    width: 2.0,
    opacity: 1,
    pressureEnabled: false,
    stabilization: 0.2,
  },
  {
    id: 'preset-sky',
    name: 'Diagram Blue',
    tool: 'pen',
    penStyle: 'ballpoint',
    color: '#0EA5E9',
    width: 3.0,
    opacity: 1,
    pressureEnabled: true,
    stabilization: 0.3,
  },
  {
    id: 'preset-hl-yellow',
    name: 'Soft Yellow',
    tool: 'highlighter',
    penStyle: 'marker',
    color: '#FACC15',
    width: 18,
    opacity: 0.36,
    pressureEnabled: false,
    stabilization: 0.2,
  },
];

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  accentColor: '#4F6EF7',
  density: 'comfortable',
  defaultTool: 'pen',
  defaultColor: '#1E293B',
  defaultThickness: 2.5,
  palmRejection: false,
  pressureSensitivity: true,
  autoShapeSnap: true,
  threeFingerUndo: true,
  doubleTapToZoom: true,
  toolbarHandedness: 'right',
  defaultPaper: 'ruled',
  defaultSize: 'A4',
  defaultOrientation: 'portrait',
  defaultCoverColor: '#38BDF8',
  libraryViewMode: 'grid',
  thumbnailSize: 'medium',
  gridColumns: 4,
  defaultZoom: 0.9,
  reduceMotion: false,
  pinLockEnabled: false,
  pinCode: '',
  lockMode: 'password',
  autoLockMinutes: 0,
  autosaveEnabled: true,
  syncEnabled: false,
  notificationsEnabled: true,
  language: 'English (India)',
  userName: 'Pratik',
  userEmail: 'levelupratik.explorer@gmail.com',
  penPresets: DEFAULT_PEN_PRESETS,
};

export const DEFAULT_WORKSPACES: WorkspaceItem[] = [
  { id: 'ws-personal', name: 'Personal Studio', role: 'Primary Workspace' },
  { id: 'ws-academic', name: 'Engineering & Research', role: 'Study Workspace' },
];

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORES.DOCUMENTS)) {
        db.createObjectStore(STORES.DOCUMENTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.FOLDERS)) {
        db.createObjectStore(STORES.FOLDERS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.PDFS)) {
        db.createObjectStore(STORES.PDFS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.SETTINGS)) {
        db.createObjectStore(STORES.SETTINGS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.META)) {
        db.createObjectStore(STORES.META, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.FLASHCARDS)) {
        db.createObjectStore(STORES.FLASHCARDS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.RECORDINGS)) {
        db.createObjectStore(STORES.RECORDINGS, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getAllFromStore<T>(storeName: string): Promise<T[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result as T[]);
    req.onerror = () => reject(req.error);
  });
}

async function getOneFromStore<T>(storeName: string, id: string): Promise<T | undefined> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.get(id);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
}

async function putOneInStore<T>(storeName: string, value: T): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.put(value);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

async function deleteFromStore(storeName: string, id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export function createPageId(): string {
  return `page-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createDocId(prefix = 'doc'): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function makeBlankPage(paper: PaperConfig, order = 0): NotebookPage {
  return {
    id: createPageId(),
    order,
    paper: { ...paper },
    strokes: [],
    shapes: [],
    textBoxes: [],
    images: [],
    tapes: [],
    tables: [],
    pageRotation: 0,
    bookmarked: false,
    updatedAt: Date.now(),
  };
}

export async function loadInitialWorkspaceData(): Promise<{
  documents: InkDocument[];
  folders: FolderItem[];
  flashcardDecks: FlashcardDeck[];
  recordings: AudioRecordingItem[];
  settings: AppSettings;
  recentSearches: string[];
  notifications: AppNotification[];
  workspaces: WorkspaceItem[];
}> {
  const existingDocs = await getAllFromStore<InkDocument>(STORES.DOCUMENTS);
  const existingFolders = await getAllFromStore<FolderItem>(STORES.FOLDERS);
  const existingDecks = await getAllFromStore<FlashcardDeck>(STORES.FLASHCARDS);
  const existingRecordings = await getAllFromStore<AudioRecordingItem>(STORES.RECORDINGS);
  const savedSettingsRecord = await getOneFromStore<{ id: string; value: AppSettings }>(
    STORES.SETTINGS,
    'app_settings'
  );
  const savedSearches = await getOneFromStore<{ id: string; value: string[] }>(
    STORES.META,
    'recent_searches'
  );
  const savedNotifs = await getOneFromStore<{ id: string; value: AppNotification[] }>(
    STORES.META,
    'notifications'
  );
  const savedWorkspaces = await getOneFromStore<{ id: string; value: WorkspaceItem[] }>(
    STORES.META,
    'workspaces'
  );

  const settings: AppSettings = savedSettingsRecord?.value
    ? {
        ...DEFAULT_SETTINGS,
        ...savedSettingsRecord.value,
        penPresets:
          savedSettingsRecord.value.penPresets?.length
            ? savedSettingsRecord.value.penPresets
            : DEFAULT_PEN_PRESETS,
      }
    : DEFAULT_SETTINGS;

  if (existingDocs.length === 0 && !localStorage.getItem('pratik_ink_seeded_v2')) {
    const seeded = await seedStarterWorkspace();
    localStorage.setItem('pratik_ink_seeded', '1');
    localStorage.setItem('pratik_ink_seeded_v2', '1');
    return {
      documents: seeded.documents,
      folders: seeded.folders,
      flashcardDecks: seeded.flashcardDecks,
      recordings: [],
      settings,
      recentSearches: ['Fourier', 'Laplace', 'Mind Map'],
      notifications: seeded.notifications,
      workspaces: DEFAULT_WORKSPACES,
    };
  }

  // Ensure v2 seed additions (like starter Mind Map & Flashcard deck) are added for upgrading users
  let decksOut = existingDecks;
  if (existingDecks.length === 0 && !localStorage.getItem('pratik_ink_seeded_v2')) {
    const starterDeck = createStarterFlashcardDeck();
    await putOneInStore(STORES.FLASHCARDS, starterDeck);
    decksOut = [starterDeck];
    localStorage.setItem('pratik_ink_seeded_v2', '1');
  }

  return {
    documents: existingDocs,
    folders: existingFolders,
    flashcardDecks: decksOut,
    recordings: existingRecordings,
    settings,
    recentSearches: savedSearches?.value || [],
    notifications: savedNotifs?.value || [],
    workspaces: savedWorkspaces?.value || DEFAULT_WORKSPACES,
  };
}

function createStarterFlashcardDeck(): FlashcardDeck {
  const now = Date.now();
  return {
    id: 'deck-signals',
    title: 'Signals & Transforms Review',
    subject: 'Engineering',
    color: '#4F6EF7',
    folderId: 'fld-stem',
    linkedDocId: 'nb-calculus',
    createdAt: now - 86400000 * 2,
    updatedAt: now - 3600000,
    cards: [
      {
        id: 'fc-1',
        front: 'State the Nyquist-Shannon sampling condition to prevent aliasing.',
        back: 'f_s > 2 * f_max (sampling frequency must strictly exceed twice the highest signal frequency).',
        hint: 'Think about spectral overlap in frequency domain.',
        tags: ['dsp', 'sampling'],
        easeFactor: 2.5,
        intervalDays: 1,
        repetitions: 0,
        dueAt: now,
      },
      {
        id: 'fc-2',
        front: 'What does the Laplace Transform convert time-domain linear ODEs into?',
        back: 'Algebraic polynomials in the complex frequency variable s = sigma + j*omega.',
        hint: 'Integration becomes division by s; differentiation becomes multiplication by s.',
        tags: ['calculus', 'laplace'],
        easeFactor: 2.5,
        intervalDays: 1,
        repetitions: 0,
        dueAt: now,
      },
      {
        id: 'fc-3',
        front: 'What is the asymptotic time complexity of a Radix-2 FFT vs direct DFT?',
        back: 'FFT runs in O(N log2 N) compared to O(N^2) for direct N-point DFT evaluation.',
        tags: ['algorithms', 'fft'],
        easeFactor: 2.5,
        intervalDays: 2,
        repetitions: 1,
        dueAt: now,
      },
    ],
  };
}

async function seedStarterWorkspace() {
  const now = Date.now();
  const folders: FolderItem[] = [
    {
      id: 'fld-stem',
      name: 'Study & STEM',
      color: '#10B981',
      parentId: null,
      icon: 'S',
      description: 'Core engineering lectures, math derivations, and reference PDFs.',
      pinned: true,
      starred: true,
      workspaceId: 'ws-personal',
      createdAt: now - 86400000 * 6,
    },
    {
      id: 'fld-calculus-sub',
      name: 'Calculus & DSP',
      color: '#4F6EF7',
      parentId: 'fld-stem',
      icon: 'C',
      description: 'Nested subfolder for Laplace, Fourier, and differential equations.',
      pinned: false,
      starred: false,
      workspaceId: 'ws-personal',
      createdAt: now - 86400000 * 5,
    },
    {
      id: 'fld-systems',
      name: 'Architecture & Maps',
      color: '#38BDF8',
      parentId: null,
      icon: 'A',
      description: 'System diagrams, product plans, and mind maps.',
      pinned: false,
      starred: true,
      workspaceId: 'ws-personal',
      createdAt: now - 86400000 * 4,
    },
    {
      id: 'fld-notes',
      name: 'Biology & Lab',
      color: '#166534',
      parentId: null,
      icon: 'B',
      description: 'Cell biology sketches and lab recordings.',
      pinned: false,
      starred: false,
      workspaceId: 'ws-personal',
      createdAt: now - 86400000 * 2,
    },
  ];

  // Sample 1: Crisp Cornell Study Notebook
  const nb1: InkDocument = {
    id: 'nb-calculus',
    kind: 'notebook',
    title: 'Differential Equations & Transforms',
    subject: 'Mathematics',
    tags: ['calculus', 'laplace', 'exam-prep'],
    folderId: 'fld-calculus-sub',
    workspaceId: 'ws-personal',
    starred: true,
    pinned: true,
    trashed: false,
    createdAt: now - 86400000 * 5,
    updatedAt: now - 3600000 * 2,
    lastOpenedAt: now - 3600000 * 2,
    cover: {
      pattern: 'architectural',
      primaryColor: '#22D3EE',
      accentColor: '#0F172A',
      badgeText: 'MATH 301',
    },
    paperDefaults: {
      template: 'cornell',
      backgroundColor: '#FFFFFF',
      lineColor: '#CBD5E1',
      lineSpacing: 30,
      lineOpacity: 0.72,
      size: 'A4',
      orientation: 'portrait',
    },
    pages: [
      {
        id: 'pg-calc-1',
        order: 0,
        paper: {
          template: 'cornell',
          backgroundColor: '#FFFFFF',
          lineColor: '#CBD5E1',
          lineSpacing: 30,
          lineOpacity: 0.72,
          size: 'A4',
          orientation: 'portrait',
        },
        strokes: [
          {
            id: 'st-hl-1',
            tool: 'highlighter',
            color: '#FACC15',
            width: 18,
            opacity: 0.4,
            pressureEnabled: false,
            points: createSamplePointsForLine(262, 198, 560, 198, 0.6),
          },
          {
            id: 'st-wave-1',
            tool: 'pen',
            penStyle: 'fountain',
            color: '#4F6EF7',
            width: 2.8,
            opacity: 1,
            pressureEnabled: true,
            points: [
              { x: 270, y: 420, pressure: 0.5, t: 1 },
              { x: 310, y: 375, pressure: 0.8, t: 2 },
              { x: 350, y: 420, pressure: 0.7, t: 3 },
              { x: 390, y: 465, pressure: 0.85, t: 4 },
              { x: 430, y: 420, pressure: 0.65, t: 5 },
              { x: 470, y: 375, pressure: 0.85, t: 6 },
              { x: 510, y: 420, pressure: 0.55, t: 7 },
            ],
          },
        ],
        shapes: [
          {
            id: 'sh-axis-x',
            kind: 'arrow',
            x: 260,
            y: 420,
            width: 290,
            height: 0,
            strokeColor: '#475569',
            fillColor: 'transparent',
            fillOpacity: 0,
            strokeWidth: 1.75,
            rotation: 0,
          },
          {
            id: 'sh-axis-y',
            kind: 'arrow',
            x: 270,
            y: 485,
            width: 0,
            height: -135,
            strokeColor: '#475569',
            fillColor: 'transparent',
            fillOpacity: 0,
            strokeWidth: 1.75,
            rotation: 0,
          },
        ],
        textBoxes: [
          {
            id: 'tb-c1',
            x: 38,
            y: 175,
            width: 180,
            height: 90,
            text: 'Why use Laplace over time-domain ODEs?',
            fontSize: 14,
            color: '#4F6EF7',
            fontFamily: 'sans',
            bold: true,
            rotation: 0,
          },
          {
            id: 'tb-c2',
            x: 260,
            y: 172,
            width: 470,
            height: 160,
            text: 'Laplace Transform Definition:\nL{f(t)} = Integral from 0 to inf of f(t) * e^(-st) dt\n\nConverts linear differential equations into algebraic polynomials in s.',
            fontSize: 16,
            color: '#0F172A',
            fontFamily: 'sans',
            rotation: 0,
          },
          {
            id: 'tb-c3',
            x: 42,
            y: 960,
            width: 680,
            height: 80,
            text: 'Summary: Solve in s-domain via partial fractions, then apply inverse transform.',
            fontSize: 14,
            color: '#334155',
            fontFamily: 'sans',
            rotation: 0,
          },
        ],
        images: [],
        tapes: [
          {
            id: 'tp-sample-1',
            x: 260,
            y: 540,
            width: 260,
            height: 36,
            color: '#F59E0B',
            opacity: 0.92,
            pattern: 'striped',
            rotation: 0,
            revealed: false,
            label: 'Tap to reveal formula',
          },
        ],
        tables: [],
        recognizedText: 'Laplace Transform Definition L{f(t)} harmonic oscillation wave',
        updatedAt: now - 3600000 * 2,
      },
      makeBlankPage(
        {
          template: 'cornell',
          backgroundColor: '#FFFFFF',
          lineColor: '#CBD5E1',
          lineSpacing: 30,
          lineOpacity: 0.72,
          size: 'A4',
          orientation: 'portrait',
        },
        1
      ),
    ],
  };

  // Sample 2: Freeform Drawing Canvas
  const drw1: InkDocument = {
    id: 'drw-architecture',
    kind: 'drawing',
    title: 'Sync Engine Topology Sketch',
    subject: 'Architecture',
    tags: ['diagram', 'offline-first', 'indexeddb'],
    folderId: 'fld-systems',
    workspaceId: 'ws-personal',
    starred: true,
    trashed: false,
    createdAt: now - 86400000 * 3,
    updatedAt: now - 3600000 * 5,
    lastOpenedAt: now - 3600000 * 5,
    cover: {
      pattern: 'grid',
      primaryColor: '#1E293B',
      accentColor: '#38BDF8',
      badgeText: 'CANVAS',
    },
    paperDefaults: {
      template: 'dotted',
      backgroundColor: '#F7F5EF',
      lineColor: '#CBD5E1',
      lineSpacing: 28,
      lineOpacity: 0.65,
      size: 'Infinite',
      orientation: 'landscape',
    },
    pages: [
      {
        id: 'pg-drw-1',
        order: 0,
        paper: {
          template: 'dotted',
          backgroundColor: '#F7F5EF',
          lineColor: '#CBD5E1',
          lineSpacing: 28,
          lineOpacity: 0.65,
          size: 'Infinite',
          orientation: 'landscape',
        },
        strokes: [],
        shapes: [
          {
            id: 'sh-node-1',
            kind: 'rounded-rect',
            x: 180,
            y: 220,
            width: 240,
            height: 110,
            strokeColor: '#4F6EF7',
            fillColor: '#4F6EF7',
            fillOpacity: 0.12,
            strokeWidth: 2,
            rotation: 0,
          },
          {
            id: 'sh-node-2',
            kind: 'rounded-rect',
            x: 560,
            y: 220,
            width: 240,
            height: 110,
            strokeColor: '#0EA5E9',
            fillColor: '#0EA5E9',
            fillOpacity: 0.1,
            strokeWidth: 2,
            rotation: 0,
          },
          {
            id: 'sh-link-1',
            kind: 'arrow',
            x: 425,
            y: 275,
            width: 128,
            height: 0,
            strokeColor: '#0F172A',
            fillColor: 'transparent',
            fillOpacity: 0,
            strokeWidth: 2,
            rotation: 0,
          },
        ],
        textBoxes: [
          {
            id: 'tb-arch-1',
            x: 205,
            y: 252,
            width: 190,
            height: 60,
            text: 'Stylus Pointer Input\n60/120Hz Canvas',
            fontSize: 15,
            color: '#0F172A',
            fontFamily: 'display',
            bold: true,
            rotation: 0,
          },
          {
            id: 'tb-arch-2',
            x: 585,
            y: 252,
            width: 190,
            height: 60,
            text: 'Local IndexedDB\nZero-Latency Store',
            fontSize: 15,
            color: '#0F172A',
            fontFamily: 'display',
            bold: true,
            rotation: 0,
          },
        ],
        images: [],
        tapes: [],
        tables: [],
        updatedAt: now - 3600000 * 5,
      },
    ],
  };

  // Sample 3: Ruled Weekly Planner Notebook
  const nb2: InkDocument = {
    id: 'nb-weekly-sprint',
    kind: 'notebook',
    title: 'Weekly Research & Studio Log',
    subject: 'Planning',
    tags: ['planner', 'weekly', 'tasks'],
    folderId: null,
    workspaceId: 'ws-personal',
    starred: false,
    trashed: false,
    createdAt: now - 86400000 * 2,
    updatedAt: now - 3600000 * 14,
    lastOpenedAt: now - 3600000 * 14,
    cover: {
      pattern: 'spine',
      primaryColor: '#4F46E5',
      accentColor: '#E0E7FF',
      badgeText: 'PLANNER',
    },
    paperDefaults: {
      template: 'weekly-planner',
      backgroundColor: '#FFFFFF',
      lineColor: '#CBD5E1',
      lineSpacing: 28,
      lineOpacity: 0.65,
      size: 'Tablet',
      orientation: 'landscape',
    },
    pages: [
      makeBlankPage(
        {
          template: 'weekly-planner',
          backgroundColor: '#FFFFFF',
          lineColor: '#CBD5E1',
          lineSpacing: 28,
          lineOpacity: 0.65,
          size: 'Tablet',
          orientation: 'landscape',
        },
        0
      ),
    ],
  };

  // Sample 4: Real generated multi-page PDF document stored in IndexedDB
  const pdfBytes = createSampleStudyPdfBytes();
  const pdfKey = 'pdf-blob-fourier';
  await putOneInStore(STORES.PDFS, { id: pdfKey, bytes: pdfBytes });

  const pdfDoc: InkDocument = {
    id: 'pdf-fourier-notes',
    kind: 'pdf',
    title: 'Signal Processing & Fourier Analysis.pdf',
    subject: 'Engineering',
    tags: ['fourier', 'dsp', 'reference'],
    folderId: 'fld-stem',
    workspaceId: 'ws-personal',
    starred: false,
    trashed: false,
    createdAt: now - 86400000,
    updatedAt: now - 3600000 * 8,
    lastOpenedAt: now - 3600000 * 8,
    cover: {
      pattern: 'monogram',
      primaryColor: '#0F172A',
      accentColor: '#38BDF8',
      badgeText: 'PDF · 2P',
    },
    paperDefaults: {
      template: 'blank',
      backgroundColor: '#FFFFFF',
      lineColor: '#D6DBE4',
      lineSpacing: 28,
      lineOpacity: 0.5,
      size: 'A4',
      orientation: 'portrait',
    },
    pdfDataKey: pdfKey,
    pdfPageCount: 2,
    pages: [
      {
        id: 'pg-pdf-1',
        order: 0,
        paper: {
          template: 'blank',
          backgroundColor: '#FFFFFF',
          lineColor: '#D6DBE4',
          lineSpacing: 28,
          lineOpacity: 0.5,
          size: 'A4',
          orientation: 'portrait',
        },
        strokes: [
          {
            id: 'st-pdf-hl',
            tool: 'highlighter',
            color: '#FACC15',
            width: 16,
            opacity: 0.35,
            pressureEnabled: false,
            points: createSamplePointsForLine(66, 276, 480, 276, 0.6),
          },
        ],
        shapes: [],
        textBoxes: [
          {
            id: 'tb-sticky-pdf',
            x: 500,
            y: 470,
            width: 210,
            height: 110,
            text: 'Remember: f_s > 2 * f_max prevents aliasing.',
            fontSize: 13,
            color: '#0F172A',
            fontFamily: 'sans',
            rotation: 0,
            isStickyNote: true,
            stickyColor: '#FEF08A',
          },
        ],
        images: [],
        tapes: [],
        tables: [],
        updatedAt: now - 3600000 * 8,
      },
      makeBlankPage(
        {
          template: 'blank',
          backgroundColor: '#FFFFFF',
          lineColor: '#D6DBE4',
          lineSpacing: 28,
          lineOpacity: 0.5,
          size: 'A4',
          orientation: 'portrait',
        },
        1
      ),
    ],
  };

  // Sample 5: Interactive Mind Map Document
  const mm1: InkDocument = {
    id: 'mm-dsp-overview',
    kind: 'mindmap',
    title: 'Frequency Domain Knowledge Map',
    subject: 'Mathematics',
    tags: ['mindmap', 'fourier', 'study'],
    folderId: 'fld-systems',
    workspaceId: 'ws-personal',
    starred: false,
    trashed: false,
    createdAt: now - 86400000 * 1.5,
    updatedAt: now - 3600000 * 4,
    lastOpenedAt: now - 3600000 * 4,
    cover: {
      pattern: 'contour',
      primaryColor: '#1E1B4B',
      accentColor: '#A78BFA',
      badgeText: 'MIND MAP',
    },
    paperDefaults: {
      template: 'dotted',
      backgroundColor: '#FFFFFF',
      lineColor: '#CBD5E1',
      lineSpacing: 28,
      lineOpacity: 0.5,
      size: 'Infinite',
      orientation: 'landscape',
    },
    pages: [
      makeBlankPage(
        {
          template: 'dotted',
          backgroundColor: '#FFFFFF',
          lineColor: '#CBD5E1',
          lineSpacing: 28,
          lineOpacity: 0.5,
          size: 'Infinite',
          orientation: 'landscape',
        },
        0
      ),
    ],
    mindMapData: {
      nodes: [
        {
          id: 'n-root',
          x: 420,
          y: 260,
          text: 'Transforms & Signals',
          parentId: null,
          color: '#4F6EF7',
          textColor: '#FFFFFF',
          shape: 'pill',
        },
        {
          id: 'n-c1',
          x: 150,
          y: 140,
          text: 'Laplace Transform (s-domain)',
          parentId: 'n-root',
          color: '#EDE9FE',
          textColor: '#3B0764',
          shape: 'rounded',
        },
        {
          id: 'n-c2',
          x: 690,
          y: 140,
          text: 'Fourier Series & FFT',
          parentId: 'n-root',
          color: '#DCFCE7',
          textColor: '#14532D',
          shape: 'rounded',
        },
        {
          id: 'n-c3',
          x: 690,
          y: 380,
          text: 'Nyquist Sampling (fs > 2 fmax)',
          parentId: 'n-root',
          color: '#FEF3C7',
          textColor: '#78350F',
          shape: 'rounded',
        },
        {
          id: 'n-c4',
          x: 150,
          y: 380,
          text: 'Pole-Zero Stability',
          parentId: 'n-c1',
          color: '#E0F2FE',
          textColor: '#0C4A6E',
          shape: 'rect',
        },
      ],
      edges: [
        { id: 'e-1', fromId: 'n-root', toId: 'n-c1', style: 'curved', arrow: true },
        { id: 'e-2', fromId: 'n-root', toId: 'n-c2', style: 'curved', arrow: true },
        { id: 'e-3', fromId: 'n-root', toId: 'n-c3', style: 'curved', arrow: true },
        { id: 'e-4', fromId: 'n-c1', toId: 'n-c4', style: 'elbow', arrow: true },
      ],
    },
  };

  const starterDeck = createStarterFlashcardDeck();
  await putOneInStore(STORES.FLASHCARDS, starterDeck);

  const documents = [nb1, drw1, nb2, pdfDoc, mm1];
  for (const d of documents) {
    await putOneInStore(STORES.DOCUMENTS, d);
  }
  for (const f of folders) {
    await putOneInStore(STORES.FOLDERS, f);
  }

  const notifications: AppNotification[] = [
    {
      id: 'notif-1',
      title: 'Workspace ready offline',
      detail: 'All notebooks, mind maps, flashcards, recordings, and PDFs are stored locally.',
      timestamp: now - 1800000,
      read: false,
    },
    {
      id: 'notif-2',
      title: 'Split Screen & Tape Study Mode active',
      detail: 'Open any two notes side-by-side or mask answers with the Tape tool.',
      timestamp: now - 7200000,
      read: true,
    },
  ];
  await putOneInStore(STORES.META, { id: 'notifications', value: notifications });
  await putOneInStore(STORES.META, { id: 'workspaces', value: DEFAULT_WORKSPACES });

  return { documents, folders, flashcardDecks: [starterDeck], notifications };
}

export async function saveDocument(doc: InkDocument): Promise<void> {
  await putOneInStore(STORES.DOCUMENTS, doc);
}

export async function deleteDocumentPermanently(doc: InkDocument): Promise<void> {
  await deleteFromStore(STORES.DOCUMENTS, doc.id);
  if (doc.pdfDataKey) {
    await deleteFromStore(STORES.PDFS, doc.pdfDataKey);
  }
}

export async function saveFolder(folder: FolderItem): Promise<void> {
  await putOneInStore(STORES.FOLDERS, folder);
}

export async function deleteFolder(folderId: string): Promise<void> {
  await deleteFromStore(STORES.FOLDERS, folderId);
}

export async function saveFlashcardDeck(deck: FlashcardDeck): Promise<void> {
  await putOneInStore(STORES.FLASHCARDS, deck);
}

export async function deleteFlashcardDeck(deckId: string): Promise<void> {
  await deleteFromStore(STORES.FLASHCARDS, deckId);
}

export async function saveAudioRecording(rec: AudioRecordingItem): Promise<void> {
  await putOneInStore(STORES.RECORDINGS, rec);
}

export async function deleteAudioRecording(recId: string): Promise<void> {
  await deleteFromStore(STORES.RECORDINGS, recId);
}

export async function savePdfBytes(id: string, bytes: ArrayBuffer): Promise<void> {
  await putOneInStore(STORES.PDFS, { id, bytes });
}

export async function getPdfBytes(id: string): Promise<ArrayBuffer | null> {
  const rec = await getOneFromStore<{ id: string; bytes: ArrayBuffer }>(STORES.PDFS, id);
  return rec?.bytes || null;
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await putOneInStore(STORES.SETTINGS, { id: 'app_settings', value: settings });
}

export async function saveRecentSearches(searches: string[]): Promise<void> {
  await putOneInStore(STORES.META, { id: 'recent_searches', value: searches.slice(0, 10) });
}

export async function saveNotifications(notifications: AppNotification[]): Promise<void> {
  await putOneInStore(STORES.META, { id: 'notifications', value: notifications.slice(0, 20) });
}

export async function saveWorkspaces(workspaces: WorkspaceItem[]): Promise<void> {
  await putOneInStore(STORES.META, { id: 'workspaces', value: workspaces });
}

export async function estimateStorageUsage(): Promise<{ usedBytes: number; quotaBytes: number }> {
  if (navigator.storage && navigator.storage.estimate) {
    try {
      const est = await navigator.storage.estimate();
      if (est.usage !== undefined && est.quota !== undefined) {
        return { usedBytes: est.usage, quotaBytes: est.quota };
      }
    } catch {
      // Fallback below
    }
  }
  const docs = await getAllFromStore<InkDocument>(STORES.DOCUMENTS);
  const bytes = new Blob([JSON.stringify(docs)]).size;
  return { usedBytes: bytes, quotaBytes: 512 * 1024 * 1024 };
}

export async function exportFullBackup(): Promise<string> {
  const documents = await getAllFromStore<InkDocument>(STORES.DOCUMENTS);
  const folders = await getAllFromStore<FolderItem>(STORES.FOLDERS);
  const flashcardDecks = await getAllFromStore<FlashcardDeck>(STORES.FLASHCARDS);
  const recordings = await getAllFromStore<AudioRecordingItem>(STORES.RECORDINGS);
  const settings = await getOneFromStore<{ id: string; value: AppSettings }>(
    STORES.SETTINGS,
    'app_settings'
  );
  return JSON.stringify(
    {
      app: "PRATIK'S INK",
      exportedAt: new Date().toISOString(),
      documents,
      folders,
      flashcardDecks,
      recordings,
      settings: settings?.value || DEFAULT_SETTINGS,
    },
    null,
    2
  );
}

export async function restoreFullBackup(jsonText: string): Promise<{
  documents: InkDocument[];
  folders: FolderItem[];
  flashcardDecks: FlashcardDeck[];
  recordings: AudioRecordingItem[];
  settings?: AppSettings;
}> {
  const parsed = JSON.parse(jsonText);
  if (!parsed || !Array.isArray(parsed.documents)) {
    throw new Error('Invalid PRATIK’S INK backup file.');
  }
  for (const doc of parsed.documents as InkDocument[]) {
    await putOneInStore(STORES.DOCUMENTS, doc);
  }
  const folders: FolderItem[] = Array.isArray(parsed.folders) ? parsed.folders : [];
  for (const f of folders) {
    await putOneInStore(STORES.FOLDERS, f);
  }
  const decks: FlashcardDeck[] = Array.isArray(parsed.flashcardDecks) ? parsed.flashcardDecks : [];
  for (const dk of decks) {
    await putOneInStore(STORES.FLASHCARDS, dk);
  }
  const recs: AudioRecordingItem[] = Array.isArray(parsed.recordings) ? parsed.recordings : [];
  for (const r of recs) {
    await putOneInStore(STORES.RECORDINGS, r);
  }
  if (parsed.settings) {
    await saveSettings({ ...DEFAULT_SETTINGS, ...parsed.settings });
  }
  return {
    documents: await getAllFromStore<InkDocument>(STORES.DOCUMENTS),
    folders: await getAllFromStore<FolderItem>(STORES.FOLDERS),
    flashcardDecks: await getAllFromStore<FlashcardDeck>(STORES.FLASHCARDS),
    recordings: await getAllFromStore<AudioRecordingItem>(STORES.RECORDINGS),
    settings: parsed.settings ? { ...DEFAULT_SETTINGS, ...parsed.settings } : undefined,
  };
}
