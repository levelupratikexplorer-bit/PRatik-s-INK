import React, { useState } from 'react';
import {
  BookOpenCheck,
  CheckCircle2,
  GitBranch,
  Layers,
  Loader2,
  MessageSquare,
  Plus,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { FlashcardDeck, InkDocument, MindMapData } from '../types/ink';
import { createDocId, makeBlankPage } from '../lib/db';

interface AiAssistantDrawerProps {
  open: boolean;
  doc: InkDocument;
  pageTextContext: string;
  getPageImageDataUrl: () => string | null;
  onClose: () => void;
  onInsertTextToPage: (text: string) => void;
  onSaveFlashcardDeck?: (deck: FlashcardDeck) => void;
  onCreateMindMapDoc?: (mindMapDoc: InkDocument) => void;
  onNotify: (msg: string) => void;
}

type AssistTab = 'summary' | 'keypoints' | 'flashcards' | 'mindmap' | 'quiz' | 'chat';

interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const AiAssistantDrawer: React.FC<AiAssistantDrawerProps> = ({
  open,
  doc,
  pageTextContext,
  getPageImageDataUrl,
  onClose,
  onInsertTextToPage,
  onSaveFlashcardDeck,
  onCreateMindMapDoc,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<AssistTab>('summary');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [textOutput, setTextOutput] = useState('');
  const [cardsOutput, setCardsOutput] = useState<Array<{ front: string; back: string; hint?: string }>>([]);
  const [mindMapOutput, setMindMapOutput] = useState<{
    centralTopic: string;
    branches: Array<{ title: string; subtopics: string[] }>;
  } | null>(null);
  const [quizOutput, setQuizOutput] = useState<QuizQuestion[]>([]);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [chatQuestion, setChatQuestion] = useState('');
  const [chatHistory, setChatHistory] = useState<Array<{ role: 'user' | 'assistant'; content: string }>>([]);

  if (!open) return null;

  const runAssist = async (action: AssistTab, questionText?: string) => {
    setActiveTab(action);
    setLoading(true);
    setError(null);
    try {
      const pageImageDataUrl = getPageImageDataUrl() || undefined;
      const res = await fetch('/api/ai-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          noteTitle: doc.title,
          noteText: pageTextContext,
          pageImageDataUrl,
          question: questionText,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'AI Assistant could not process this page.');
        return;
      }

      if (action === 'summary' || action === 'keypoints') {
        setTextOutput(data.text || '');
      } else if (action === 'flashcards') {
        setCardsOutput(data.cards || []);
      } else if (action === 'mindmap') {
        setMindMapOutput(data.mindmap || null);
      } else if (action === 'quiz') {
        setQuizOutput(data.questions || []);
        setQuizAnswers({});
      } else if (action === 'chat' && questionText) {
        setChatHistory((prev) => [
          ...prev,
          { role: 'user', content: questionText },
          { role: 'assistant', content: data.text || 'No response.' },
        ]);
      }
    } catch {
      setError('Network error while contacting AI Assistant.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveGeneratedDeck = () => {
    if (!onSaveFlashcardDeck || cardsOutput.length === 0) return;
    const now = Date.now();
    const deck: FlashcardDeck = {
      id: createDocId('deck'),
      title: `${doc.title} · Flashcards`,
      subject: doc.subject || 'Study',
      color: '#4F6EF7',
      folderId: doc.folderId,
      linkedDocId: doc.id,
      cards: cardsOutput.map((c, idx) => ({
        id: `fc-${now}-${idx}`,
        front: c.front,
        back: c.back,
        hint: c.hint,
        tags: [doc.subject || 'ai'],
        easeFactor: 2.5,
        intervalDays: 0,
        repetitions: 0,
        dueAt: now,
      })),
      createdAt: now,
      updatedAt: now,
    };
    onSaveFlashcardDeck(deck);
    onNotify(`Saved ${deck.cards.length} flashcards to Flashcards.`);
  };

  const handleCreateGeneratedMindMap = () => {
    if (!onCreateMindMapDoc || !mindMapOutput) return;
    const now = Date.now();
    const rootId = 'n-root';
    const nodes: MindMapData['nodes'] = [
      {
        id: rootId,
        x: 420,
        y: 260,
        text: mindMapOutput.centralTopic || doc.title,
        parentId: null,
        color: '#4F6EF7',
        textColor: '#FFFFFF',
        shape: 'pill',
      },
    ];
    const edges: MindMapData['edges'] = [];
    const branchPalette = [
      { bg: '#EDE9FE', fg: '#3B0764' },
      { bg: '#DCFCE7', fg: '#14532D' },
      { bg: '#FEF3C7', fg: '#78350F' },
      { bg: '#E0F2FE', fg: '#0C4A6E' },
      { bg: '#FFE4E6', fg: '#881337' },
    ];
    const branches = mindMapOutput.branches || [];
    branches.forEach((b, bIdx) => {
      const side = bIdx % 2 === 0 ? 1 : -1;
      const tier = Math.floor(bIdx / 2);
      const bx = 420 + side * 240;
      const by = 140 + tier * 135;
      const bId = `n-b-${bIdx}`;
      const pal = branchPalette[bIdx % branchPalette.length];
      nodes.push({
        id: bId,
        x: bx,
        y: by,
        text: b.title,
        parentId: rootId,
        color: pal.bg,
        textColor: pal.fg,
        shape: 'rounded',
      });
      edges.push({
        id: `e-root-${bId}`,
        fromId: rootId,
        toId: bId,
        style: 'curved',
      });
      (b.subtopics || []).slice(0, 3).forEach((sub, sIdx) => {
        const sId = `n-b-${bIdx}-s-${sIdx}`;
        nodes.push({
          id: sId,
          x: bx + side * 200,
          y: by - 45 + sIdx * 48,
          text: sub,
          parentId: bId,
          color: '#FFFFFF',
          textColor: '#0F172A',
          shape: 'rounded',
        });
        edges.push({
          id: `e-${bId}-${sId}`,
          fromId: bId,
          toId: sId,
          style: 'curved',
        });
      });
    });

    const paper = { ...doc.paperDefaults, template: 'blank' as const };
    const mindMapDoc: InkDocument = {
      id: createDocId('mm'),
      kind: 'mindmap',
      title: `${mindMapOutput.centralTopic || doc.title} · Mind Map`,
      subject: doc.subject || 'Mind Map',
      tags: [...doc.tags, 'mindmap'],
      folderId: doc.folderId,
      workspaceId: doc.workspaceId,
      starred: false,
      trashed: false,
      createdAt: now,
      updatedAt: now,
      lastOpenedAt: now,
      cover: {
        pattern: 'contour',
        primaryColor: '#1E293B',
        accentColor: '#4F6EF7',
        badgeText: 'MIND MAP',
      },
      paperDefaults: paper,
      pages: [makeBlankPage(paper, 0)],
      mindMapData: { nodes, edges },
    };
    onCreateMindMapDoc(mindMapDoc);
    onNotify('Created interactive Mind Map from this note.');
  };

  return (
    <aside className="fixed right-0 top-0 bottom-0 w-full sm:w-[390px] z-50 bg-[var(--bg-secondary)] border-l border-[var(--border-subtle)] shadow-2xl flex flex-col">
      <div className="px-4 py-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-display font-bold text-sm">AI Study Assistant</h3>
            <p className="text-[11px] text-[var(--text-secondary)] truncate max-w-[240px]">
              {doc.title}
            </p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-2 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
          aria-label="Close AI assistant"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Quick Action Tabs */}
      <div className="p-2.5 border-b border-[var(--border-subtle)] grid grid-cols-3 gap-1.5 bg-[var(--bg-main)]">
        {(
          [
            { id: 'summary', label: 'Summarize', icon: Sparkles },
            { id: 'keypoints', label: 'Key Points', icon: Layers },
            { id: 'flashcards', label: 'Flashcards', icon: BookOpenCheck },
            { id: 'mindmap', label: 'Mind Map', icon: GitBranch },
            { id: 'quiz', label: 'Quiz Me', icon: CheckCircle2 },
            { id: 'chat', label: 'Ask Note', icon: MessageSquare },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => {
                if (tab.id === 'chat') setActiveTab('chat');
                else runAssist(tab.id);
              }}
              className={`px-2 py-2 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 ink-transition ${
                active
                  ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                  : 'bg-[var(--bg-secondary)] border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Content Output */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {loading && (
          <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs text-[var(--text-secondary)]">
            <Loader2 className="w-5 h-5 animate-spin text-[var(--accent)]" />
            <span>Analyzing page &amp; handwriting...</span>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-lg bg-[var(--danger)]/10 border border-[var(--danger)]/30 text-xs text-[var(--danger)]">
            {error}
          </div>
        )}

        {!loading && !error && (activeTab === 'summary' || activeTab === 'keypoints') && (
          <div className="space-y-3">
            {!textOutput ? (
              <div className="text-center py-8 space-y-3">
                <p className="text-xs text-[var(--text-secondary)]">
                  Analyze typed notes, PDF content, and handwritten ink on the current page.
                </p>
                <button
                  onClick={() => runAssist(activeTab)}
                  className="px-4 py-2 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold"
                >
                  Generate {activeTab === 'summary' ? 'Summary' : 'Key Points'}
                </button>
              </div>
            ) : (
              <>
                <div className="p-3.5 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] text-xs leading-relaxed whitespace-pre-wrap">
                  {textOutput}
                </div>
                <button
                  onClick={() => {
                    onInsertTextToPage(textOutput);
                    onNotify('Inserted onto current page.');
                  }}
                  className="w-full py-2 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Insert onto Page
                </button>
              </>
            )}
          </div>
        )}

        {!loading && activeTab === 'flashcards' && (
          <div className="space-y-3">
            {cardsOutput.length === 0 ? (
              <div className="text-center py-8 space-y-3">
                <p className="text-xs text-[var(--text-secondary)]">
                  Turn your current page into spaced-repetition flashcards.
                </p>
                <button
                  onClick={() => runAssist('flashcards')}
                  className="px-4 py-2 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold"
                >
                  Generate Flashcards
                </button>
              </div>
            ) : (
              <>
                {onSaveFlashcardDeck && (
                  <button
                    onClick={handleSaveGeneratedDeck}
                    className="w-full py-2 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Save {cardsOutput.length} Cards to Flashcards
                  </button>
                )}
                {cardsOutput.map((c, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] space-y-1.5 text-xs"
                  >
                    <div className="font-semibold text-[var(--text-primary)]">{c.front}</div>
                    <div className="text-[var(--text-secondary)] border-t border-[var(--border-subtle)] pt-1.5">
                      {c.back}
                    </div>
                  </div>
                ))}
              </>
            )}
          </div>
        )}

        {!loading && activeTab === 'mindmap' && (
          <div className="space-y-3">
            {!mindMapOutput ? (
              <div className="text-center py-8 space-y-3">
                <p className="text-xs text-[var(--text-secondary)]">
                  Extract a hierarchical concept map directly from this page.
                </p>
                <button
                  onClick={() => runAssist('mindmap')}
                  className="px-4 py-2 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold"
                >
                  Generate Mind Map
                </button>
              </div>
            ) : (
              <>
                <div className="p-3.5 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] space-y-3">
                  <div className="font-display font-bold text-sm text-[var(--accent)]">
                    {mindMapOutput.centralTopic}
                  </div>
                  {(mindMapOutput.branches || []).map((b, i) => (
                    <div key={i} className="space-y-1 pl-2 border-l-2 border-[var(--border-subtle)]">
                      <div className="text-xs font-semibold">{b.title}</div>
                      <ul className="text-[11px] text-[var(--text-secondary)] space-y-0.5 pl-2">
                        {(b.subtopics || []).map((s, j) => (
                          <li key={j}>• {s}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
                {onCreateMindMapDoc && (
                  <button
                    onClick={handleCreateGeneratedMindMap}
                    className="w-full py-2 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <GitBranch className="w-3.5 h-3.5" />
                    Open in Interactive Mind Map
                  </button>
                )}
              </>
            )}
          </div>
        )}

        {!loading && activeTab === 'quiz' && (
          <div className="space-y-3">
            {quizOutput.length === 0 ? (
              <div className="text-center py-8 space-y-3">
                <p className="text-xs text-[var(--text-secondary)]">
                  Test your recall with a quick practice quiz from this page.
                </p>
                <button
                  onClick={() => runAssist('quiz')}
                  className="px-4 py-2 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold"
                >
                  Start Practice Quiz
                </button>
              </div>
            ) : (
              quizOutput.map((q, qIdx) => {
                const picked = quizAnswers[qIdx];
                return (
                  <div
                    key={qIdx}
                    className="p-3 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] space-y-2 text-xs"
                  >
                    <div className="font-semibold">
                      {qIdx + 1}. {q.question}
                    </div>
                    <div className="space-y-1">
                      {q.options.map((opt, oIdx) => {
                        const isPicked = picked === oIdx;
                        const isCorrect = q.correctIndex === oIdx;
                        let style = 'border-[var(--border-subtle)] bg-[var(--bg-secondary)]';
                        if (picked !== undefined) {
                          if (isCorrect) style = 'border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400';
                          else if (isPicked) style = 'border-rose-500 bg-rose-500/10 text-rose-600 dark:text-rose-400';
                        }
                        return (
                          <button
                            key={oIdx}
                            onClick={() => setQuizAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))}
                            className={`w-full text-left px-2.5 py-2 rounded-lg border text-xs ${style}`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {picked !== undefined && q.explanation && (
                      <div className="text-[11px] text-[var(--text-secondary)] pt-1">
                        {q.explanation}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {activeTab === 'chat' && (
          <div className="space-y-3">
            {chatHistory.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)] py-6 text-center">
                Ask anything about formulas, diagrams, or definitions on this page.
              </p>
            ) : (
              chatHistory.map((m, idx) => (
                <div
                  key={idx}
                  className={`p-3 rounded-xl text-xs leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-[var(--accent-soft)] text-[var(--text-primary)] ml-6'
                      : 'bg-[var(--bg-main)] border border-[var(--border-subtle)] mr-4 whitespace-pre-wrap'
                  }`}
                >
                  {m.content}
                  {m.role === 'assistant' && (
                    <button
                      onClick={() => {
                        onInsertTextToPage(m.content);
                        onNotify('Inserted AI answer onto page.');
                      }}
                      className="mt-2 block text-[11px] font-semibold text-[var(--accent)] hover:underline"
                    >
                      + Insert onto page
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {activeTab === 'chat' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!chatQuestion.trim() || loading) return;
            const q = chatQuestion.trim();
            setChatQuestion('');
            runAssist('chat', q);
          }}
          className="p-3 border-t border-[var(--border-subtle)] flex items-center gap-2 bg-[var(--bg-secondary)]"
        >
          <input
            type="text"
            value={chatQuestion}
            onChange={(e) => setChatQuestion(e.target.value)}
            placeholder="Ask a question about this page..."
            className="flex-1 px-3 py-2 rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)] text-xs focus:outline-none focus:border-[var(--accent)]"
          />
          <button
            type="submit"
            disabled={loading || !chatQuestion.trim()}
            className="p-2.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] disabled:opacity-40"
            aria-label="Send"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      )}
    </aside>
  );
};
