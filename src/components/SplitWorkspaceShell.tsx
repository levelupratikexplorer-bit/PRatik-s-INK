import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Calculator,
  Columns2,
  Pin,
  Plus,
  StickyNote,
  X,
} from 'lucide-react';
import {
  AppSettings,
  AudioRecordingItem,
  FlashcardDeck,
  InkDocument,
  OpenTab,
} from '../types/ink';
import { SharedClipboardPayload, WorkspaceCanvas } from './WorkspaceCanvas';

interface SplitWorkspaceShellProps {
  documents: InkDocument[];
  openTabs: OpenTab[];
  activeTabDocId: string;
  splitDocId: string | null;
  settings: AppSettings;
  onSelectTab: (docId: string) => void;
  onCloseTab: (docId: string) => void;
  onPinTab: (docId: string) => void;
  onOpenDocInTab: (docId: string) => void;
  onSetSplitDocId: (docId: string | null) => void;
  onUpdateDoc: (updated: InkDocument) => void;
  onUpdateSettings: (next: AppSettings) => void;
  onBackToLibrary: () => void;
  onSaveFlashcardDeck: (deck: FlashcardDeck) => void;
  onCreateMindMapDoc: (mindMapDoc: InkDocument) => void;
  onSaveRecording: (rec: AudioRecordingItem) => void;
  onSaveToGoogleDrive?: (doc: InkDocument) => void;
  onManageDocPassword?: (doc: InkDocument) => void;
  onNotify: (msg: string) => void;
}

export const SplitWorkspaceShell: React.FC<SplitWorkspaceShellProps> = ({
  documents,
  openTabs,
  activeTabDocId,
  splitDocId,
  settings,
  onSelectTab,
  onCloseTab,
  onPinTab,
  onOpenDocInTab,
  onSetSplitDocId,
  onUpdateDoc,
  onUpdateSettings,
  onBackToLibrary,
  onSaveFlashcardDeck,
  onCreateMindMapDoc,
  onSaveRecording,
  onSaveToGoogleDrive,
  onManageDocPassword,
  onNotify,
}) => {
  const [splitRatio, setSplitRatio] = useState(0.5);
  const [sharedClipboard, setSharedClipboard] = useState<SharedClipboardPayload | null>(null);
  const [showTabPicker, setShowTabPicker] = useState(false);
  const [showSplitPicker, setShowSplitPicker] = useState(false);

  // Floating Mini-Note & Scientific Calculator
  const [showMiniNote, setShowMiniNote] = useState(false);
  const [miniNoteText, setMiniNoteText] = useState('');
  const [showCalc, setShowCalc] = useState(false);
  const [calcExpr, setCalcExpr] = useState('');
  const [calcResult, setCalcResult] = useState('');

  const containerRef = useRef<HTMLDivElement>(null);
  const resizingRef = useRef(false);

  const primaryDoc = documents.find((d) => d.id === activeTabDocId) || null;
  const secondaryDoc = splitDocId ? documents.find((d) => d.id === splitDocId) || null : null;
  const activeDocs = documents.filter((d) => !d.trashed);

  if (!primaryDoc) return null;

  const evalCalculator = (expr: string) => {
    try {
      const sanitized = expr
        .replace(/π/g, 'Math.PI')
        .replace(/√\(/g, 'Math.sqrt(')
        .replace(/sin\(/g, 'Math.sin(')
        .replace(/cos\(/g, 'Math.cos(')
        .replace(/tan\(/g, 'Math.tan(')
        .replace(/log\(/g, 'Math.log10(')
        .replace(/ln\(/g, 'Math.log(')
        .replace(/\^/g, '**');
      // Only allow math expressions
      if (!/^[0-9+\-*/().\sMathPIEsqrtincotalg]+$/.test(sanitized)) {
        setCalcResult('Error');
        return;
      }
      const fn = new Function(`"use strict"; return (${sanitized});`);
      const out = fn();
      setCalcResult(Number.isFinite(out) ? String(Number(out.toFixed(8))) : 'Error');
    } catch {
      setCalcResult('Error');
    }
  };

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-[var(--bg-main)] text-[var(--text-primary)] overflow-hidden">
      {/* WORKSPACE TABS & SPLIT CONTROLS STRIP */}
      <div className="h-11 px-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1 min-w-0 flex-1 overflow-x-auto">
          <button
            onClick={onBackToLibrary}
            className="px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-elevated)] text-xs font-medium flex items-center gap-1.5 shrink-0"
            title="Return to Library"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Library</span>
          </button>

          <div className="w-px h-4 bg-[var(--border-subtle)] mx-1 shrink-0" />

          {openTabs.map((tab) => {
            const tabDoc = documents.find((d) => d.id === tab.docId);
            if (!tabDoc) return null;
            const active = tab.docId === primaryDoc.id;
            return (
              <div
                key={tab.id}
                onClick={() => onSelectTab(tab.docId)}
                className={`group px-2.5 py-1 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer max-w-[170px] shrink-0 border ink-transition ${
                  active
                    ? 'bg-[var(--accent-soft)] border-[var(--accent)]/40 text-[var(--accent)] font-semibold'
                    : 'bg-[var(--bg-main)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tab.pinned && <Pin className="w-3 h-3 shrink-0" />}
                <span className="truncate">{tabDoc.title}</span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onPinTab(tab.docId);
                  }}
                  className="opacity-0 group-hover:opacity-100 p-0.5 hover:text-[var(--text-primary)]"
                  title={tab.pinned ? 'Unpin tab' : 'Pin tab'}
                >
                  <Pin className="w-2.5 h-2.5" />
                </button>
                {openTabs.length > 1 && !tab.pinned && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onCloseTab(tab.docId);
                    }}
                    className="p-0.5 hover:text-[var(--danger)]"
                    title="Close tab"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}

          <div className="relative shrink-0">
            <button
              onClick={() => setShowTabPicker((v) => !v)}
              className="p-1.5 rounded-lg hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
              title="Open another document tab"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            {showTabPicker && (
              <div className="absolute left-0 top-9 w-64 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] shadow-2xl p-2 z-50 max-h-72 overflow-y-auto space-y-1">
                <div className="px-2 py-1 text-[11px] font-semibold text-[var(--text-secondary)]">
                  Open in New Tab
                </div>
                {activeDocs.map((d) => (
                  <button
                    key={d.id}
                    onClick={() => {
                      onOpenDocInTab(d.id);
                      setShowTabPicker(false);
                    }}
                    className="w-full px-2.5 py-2 rounded-lg text-left text-xs hover:bg-[var(--bg-elevated)] truncate"
                  >
                    {d.title}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Split & Floating Utility Controls */}
        <div className="flex items-center gap-1 shrink-0">
          {secondaryDoc && (
            <>
              <div className="hidden md:flex items-center gap-0.5 bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-lg p-0.5 text-[11px] font-mono-tech">
                {[0.5, 0.6, 0.7].map((r) => (
                  <button
                    key={r}
                    onClick={() => setSplitRatio(r)}
                    className={`px-1.5 py-0.5 rounded ${
                      Math.abs(splitRatio - r) < 0.03 ? 'bg-[var(--accent)] text-[var(--accent-fg)]' : ''
                    }`}
                  >
                    {Math.round(r * 100)}:{Math.round((1 - r) * 100)}
                  </button>
                ))}
              </div>
              <button
                onClick={() => {
                  const prevLeft = primaryDoc.id;
                  const prevRight = secondaryDoc.id;
                  onSelectTab(prevRight);
                  onSetSplitDocId(prevLeft);
                }}
                className="p-1.5 rounded-lg hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
                title="Swap Left & Right Panes"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          <div className="relative">
            <button
              onClick={() => {
                if (secondaryDoc) {
                  onSetSplitDocId(null);
                } else {
                  setShowSplitPicker((v) => !v);
                }
              }}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 ${
                secondaryDoc
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
              }`}
              title="Toggle Split Screen"
            >
              <Columns2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{secondaryDoc ? 'Close Split' : 'Split View'}</span>
            </button>

            {showSplitPicker && !secondaryDoc && (
              <div className="absolute right-0 top-9 w-64 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] shadow-2xl p-2 z-50 max-h-72 overflow-y-auto space-y-1">
                <div className="px-2 py-1 text-[11px] font-semibold text-[var(--text-secondary)]">
                  Pick Document for Right Pane
                </div>
                {activeDocs.map((d) => (
                  <button
                    key={d.id}
                    onClick={() => {
                      onSetSplitDocId(d.id);
                      setShowSplitPicker(false);
                    }}
                    className="w-full px-2.5 py-2 rounded-lg text-left text-xs hover:bg-[var(--bg-elevated)] truncate"
                  >
                    {d.title}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            onClick={() => setShowMiniNote((v) => !v)}
            className={`p-1.5 rounded-lg ${
              showMiniNote ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
            }`}
            title="Floating Scratchpad Note"
          >
            <StickyNote className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => setShowCalc((v) => !v)}
            className={`p-1.5 rounded-lg ${
              showCalc ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
            }`}
            title="Floating Scientific Calculator"
          >
            <Calculator className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* DUAL OR SINGLE CANVAS WORKSPACE */}
      <div
        ref={containerRef}
        onPointerMove={(e) => {
          if (!resizingRef.current || !containerRef.current) return;
          const rect = containerRef.current.getBoundingClientRect();
          const ratio = Math.max(0.28, Math.min(0.72, (e.clientX - rect.left) / rect.width));
          setSplitRatio(ratio);
        }}
        onPointerUp={() => {
          resizingRef.current = false;
        }}
        className="flex-1 flex min-h-0 relative"
      >
        <div
          style={{ width: secondaryDoc ? `${splitRatio * 100}%` : '100%' }}
          className="h-full min-w-0 relative"
        >
          <WorkspaceCanvas
            doc={primaryDoc}
            settings={settings}
            onUpdateDoc={onUpdateDoc}
            onUpdateSettings={onUpdateSettings}
            onBack={onBackToLibrary}
            onNotify={onNotify}
            embedded
            onOpenSplitScreen={() => setShowSplitPicker(true)}
            sharedClipboard={sharedClipboard}
            onCopyClipboard={setSharedClipboard}
            onSaveFlashcardDeck={onSaveFlashcardDeck}
            onCreateMindMapDoc={onCreateMindMapDoc}
            onSaveRecording={onSaveRecording}
            onSaveToGoogleDrive={onSaveToGoogleDrive}
            onManageDocPassword={onManageDocPassword}
          />
        </div>

        {secondaryDoc && (
          <>
            {/* Draggable Split Divider */}
            <div
              onPointerDown={() => {
                resizingRef.current = true;
              }}
              title="Drag to resize split panes"
              className="w-2 bg-[var(--border-subtle)] hover:bg-[var(--accent)] cursor-col-resize flex items-center justify-center shrink-0 z-20 ink-transition"
            >
              <div className="w-0.5 h-10 rounded-full bg-[var(--text-secondary)]/50" />
            </div>

            <div
              style={{ width: `${(1 - splitRatio) * 100}%` }}
              className="h-full min-w-0 relative"
            >
              <WorkspaceCanvas
                doc={secondaryDoc}
                settings={settings}
                onUpdateDoc={onUpdateDoc}
                onUpdateSettings={onUpdateSettings}
                onBack={() => onSetSplitDocId(null)}
                onNotify={onNotify}
                embedded
                sharedClipboard={sharedClipboard}
                onCopyClipboard={setSharedClipboard}
                onSaveFlashcardDeck={onSaveFlashcardDeck}
                onCreateMindMapDoc={onCreateMindMapDoc}
                onSaveRecording={onSaveRecording}
                onSaveToGoogleDrive={onSaveToGoogleDrive}
                onManageDocPassword={onManageDocPassword}
              />
            </div>
          </>
        )}

        {/* FLOATING QUICK SCRATCHPAD WINDOW */}
        {showMiniNote && (
          <div className="fixed bottom-14 right-4 z-50 w-72 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] shadow-2xl p-3 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="flex items-center gap-1.5">
                <StickyNote className="w-3.5 h-3.5 text-amber-500" />
                Quick Scratchpad
              </span>
              <button onClick={() => setShowMiniNote(false)} className="p-1 text-[var(--text-secondary)]">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <textarea
              value={miniNoteText}
              onChange={(e) => setMiniNoteText(e.target.value)}
              placeholder="Jot down formulas, reminders, or copy snippets across split panes..."
              className="w-full h-36 p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40 text-xs resize-none focus:outline-none"
            />
          </div>
        )}

        {/* FLOATING SCIENTIFIC CALCULATOR */}
        {showCalc && (
          <div className="fixed bottom-14 left-4 z-50 w-64 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] shadow-2xl p-3 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="flex items-center gap-1.5">
                <Calculator className="w-3.5 h-3.5 text-[var(--accent)]" />
                Scientific Calculator
              </span>
              <button onClick={() => setShowCalc(false)} className="p-1 text-[var(--text-secondary)]">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="p-2.5 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] text-right font-mono-tech">
              <div className="text-xs text-[var(--text-secondary)] truncate min-h-[16px]">
                {calcExpr || '0'}
              </div>
              <div className="text-lg font-bold truncate min-h-[26px]">{calcResult || '0'}</div>
            </div>
            <div className="grid grid-cols-4 gap-1 text-xs font-mono-tech">
              {[
                'sin(',
                'cos(',
                'tan(',
                '√(',
                'log(',
                'ln(',
                '^',
                'π',
                '7',
                '8',
                '9',
                '/',
                '4',
                '5',
                '6',
                '*',
                '1',
                '2',
                '3',
                '-',
                '0',
                '.',
                '(',
                '+',
                'C',
                '⌫',
                ')',
                '=',
              ].map((btn) => (
                <button
                  key={btn}
                  onClick={() => {
                    if (btn === 'C') {
                      setCalcExpr('');
                      setCalcResult('');
                    } else if (btn === '⌫') {
                      setCalcExpr((e) => e.slice(0, -1));
                    } else if (btn === '=') {
                      evalCalculator(calcExpr);
                    } else {
                      setCalcExpr((e) => e + btn);
                    }
                  }}
                  className={`py-2 rounded-lg font-medium ${
                    btn === '='
                      ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                      : btn === 'C'
                        ? 'bg-rose-500/15 text-rose-500'
                        : 'bg-[var(--bg-main)] border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  {btn}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
