import React, { useMemo, useState } from 'react';
import {
  BookOpenCheck,
  Clock,
  FileText,
  Folder,
  GitBranch,
  Mic,
  PenTool,
  Search,
  X,
} from 'lucide-react';
import {
  AudioRecordingItem,
  FlashcardDeck,
  FolderItem,
  InkDocument,
} from '../types/ink';

interface GlobalSearchModalProps {
  open: boolean;
  documents: InkDocument[];
  folders: FolderItem[];
  flashcardDecks?: FlashcardDeck[];
  recordings?: AudioRecordingItem[];
  recentSearches: string[];
  onClose: () => void;
  onSelectDoc: (docId: string) => void;
  onSelectFolder: (folderId: string) => void;
  onSelectFlashcards?: () => void;
  onSelectRecordings?: () => void;
  onRecordSearch: (term: string) => void;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  open,
  documents,
  folders,
  flashcardDecks = [],
  recordings = [],
  recentSearches,
  onClose,
  onSelectDoc,
  onSelectFolder,
  onSelectFlashcards,
  onSelectRecordings,
  onRecordSearch,
}) => {
  const [query, setQuery] = useState('');
  const [filterKind, setFilterKind] = useState<
    'all' | 'notebook' | 'pdf' | 'drawing' | 'mindmap' | 'folder' | 'flashcards' | 'recordings'
  >('all');

  const activeDocs = useMemo(() => documents.filter((d) => !d.trashed), [documents]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return { docs: [], folders: [], decks: [], recs: [] };

    const matchedFolders =
      filterKind === 'all' || filterKind === 'folder'
        ? folders.filter((f) => f.name.toLowerCase().includes(q))
        : [];

    const matchedDecks =
      filterKind === 'all' || filterKind === 'flashcards'
        ? flashcardDecks.filter(
            (dk) =>
              dk.title.toLowerCase().includes(q) ||
              dk.cards.some(
                (c) => c.front.toLowerCase().includes(q) || c.back.toLowerCase().includes(q)
              )
          )
        : [];

    const matchedRecs =
      filterKind === 'all' || filterKind === 'recordings'
        ? recordings.filter(
            (r) =>
              r.title.toLowerCase().includes(q) ||
              (r.transcript || '').toLowerCase().includes(q)
          )
        : [];

    const matchedDocs =
      filterKind === 'folder' || filterKind === 'flashcards' || filterKind === 'recordings'
        ? []
        : activeDocs
            .filter((d) => (filterKind === 'all' ? true : d.kind === filterKind))
            .map((d) => {
              const titleHit = d.title.toLowerCase().includes(q);
              const subjectHit = d.subject.toLowerCase().includes(q);
              const tagHit = d.tags.some((t) => t.toLowerCase().includes(q));
              const mmText = d.mindMapData?.nodes.find((n) => n.text.toLowerCase().includes(q))?.text;
              const matchedText = d.pages
                .flatMap((p) => [
                  ...p.textBoxes.map((tb) => tb.text),
                  p.recognizedText || '',
                ])
                .find((txt) => txt.toLowerCase().includes(q));

              if (!titleHit && !subjectHit && !tagHit && !matchedText && !mmText) return null;
              return {
                doc: d,
                snippet:
                  matchedText || mmText || (tagHit ? `Tags: ${d.tags.join(', ')}` : d.subject),
              };
            })
            .filter((x): x is { doc: InkDocument; snippet: string } => Boolean(x));

    return {
      docs: matchedDocs,
      folders: matchedFolders,
      decks: matchedDecks,
      recs: matchedRecs,
    };
  }, [activeDocs, filterKind, flashcardDecks, folders, query, recordings]);

  if (!open) return null;

  const triggerOpenDoc = (docId: string) => {
    if (query.trim()) onRecordSearch(query.trim());
    onSelectDoc(docId);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 pt-12 sm:pt-20 p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] shadow-2xl overflow-hidden">
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[var(--border-subtle)]">
          <Search className="w-4 h-4 text-[var(--accent)] shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search notes, PDFs, folders, mind maps, flashcards, transcripts, or recognized ink..."
            className="flex-1 bg-transparent text-sm focus:outline-none"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            onClick={onClose}
            className="px-2 py-1 rounded text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
          >
            Esc
          </button>
        </div>

        <div className="px-4 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-main)] flex items-center gap-1.5 overflow-x-auto">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'notebook', label: 'Notebooks' },
              { id: 'pdf', label: 'PDFs' },
              { id: 'drawing', label: 'Drawings' },
              { id: 'mindmap', label: 'Mind Maps' },
              { id: 'folder', label: 'Folders' },
              { id: 'flashcards', label: 'Flashcards' },
              { id: 'recordings', label: 'Audio' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              onClick={() => setFilterKind(f.id)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap ${
                filterKind === f.id
                  ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-4 space-y-4">
          {!query.trim() ? (
            <div className="space-y-4">
              {recentSearches.length > 0 && (
                <div className="space-y-2">
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    Recent Searches
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {recentSearches.map((term) => (
                      <button
                        key={term}
                        onClick={() => setQuery(term)}
                        className="px-3 py-1.5 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] hover:border-[var(--accent)] text-xs flex items-center gap-1.5"
                      >
                        <Clock className="w-3 h-3 text-[var(--text-secondary)]" />
                        {term}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  Quick Jumps
                </span>
                <div className="divide-y divide-[var(--border-subtle)] border border-[var(--border-subtle)] rounded-xl overflow-hidden">
                  {activeDocs.slice(0, 5).map((d) => (
                    <button
                      key={d.id}
                      onClick={() => triggerOpenDoc(d.id)}
                      className="w-full px-3.5 py-2.5 text-left bg-[var(--bg-main)] hover:bg-[var(--bg-elevated)] flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FileText className="w-4 h-4 text-[var(--accent)] shrink-0" />
                        <span className="text-xs font-medium truncate">{d.title}</span>
                      </div>
                      <span className="font-mono-tech text-[11px] text-[var(--text-secondary)] shrink-0">
                        {d.pages.length}p
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : results.docs.length === 0 &&
            results.folders.length === 0 &&
            results.decks.length === 0 &&
            results.recs.length === 0 ? (
            <div className="py-12 text-center space-y-1.5">
              <p className="text-sm font-medium">No matching notes, folders, or decks</p>
              <p className="text-xs text-[var(--text-secondary)]">
                Try another keyword, tag, or run Handwriting OCR inside a notebook.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {results.folders.map((folder) => (
                <button
                  key={folder.id}
                  onClick={() => {
                    onSelectFolder(folder.id);
                    onClose();
                  }}
                  className="w-full p-3 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] hover:border-[var(--accent)] flex items-center justify-between text-left"
                >
                  <div className="flex items-center gap-2.5">
                    <Folder className="w-4 h-4" style={{ color: folder.color }} />
                    <span className="text-sm font-medium">{folder.name}</span>
                  </div>
                  <span className="text-xs text-[var(--text-secondary)]">Folder</span>
                </button>
              ))}

              {results.decks.map((dk) => (
                <button
                  key={dk.id}
                  onClick={() => {
                    onSelectFlashcards?.();
                    onClose();
                  }}
                  className="w-full p-3 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] hover:border-[var(--accent)] flex items-center justify-between text-left"
                >
                  <div className="flex items-center gap-2.5">
                    <BookOpenCheck className="w-4 h-4 text-[var(--accent)]" />
                    <span className="text-sm font-medium">{dk.title}</span>
                  </div>
                  <span className="font-mono-tech text-[11px] text-[var(--text-secondary)]">
                    {dk.cards.length} CARDS
                  </span>
                </button>
              ))}

              {results.recs.map((rec) => (
                <button
                  key={rec.id}
                  onClick={() => {
                    onSelectRecordings?.();
                    onClose();
                  }}
                  className="w-full p-3 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] hover:border-[var(--accent)] flex items-center justify-between text-left"
                >
                  <div className="flex items-center gap-2.5">
                    <Mic className="w-4 h-4 text-rose-500" />
                    <span className="text-sm font-medium">{rec.title}</span>
                  </div>
                  <span className="font-mono-tech text-[11px] text-[var(--text-secondary)]">
                    AUDIO
                  </span>
                </button>
              ))}

              {results.docs.map(({ doc, snippet }) => (
                <button
                  key={doc.id}
                  onClick={() => triggerOpenDoc(doc.id)}
                  className="w-full p-3 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] hover:border-[var(--accent)] flex items-start justify-between gap-3 text-left"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    {doc.kind === 'drawing' ? (
                      <PenTool className="w-4 h-4 text-[var(--accent)] mt-0.5 shrink-0" />
                    ) : doc.kind === 'mindmap' ? (
                      <GitBranch className="w-4 h-4 text-[var(--accent)] mt-0.5 shrink-0" />
                    ) : (
                      <FileText className="w-4 h-4 text-[var(--accent)] mt-0.5 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{doc.title}</div>
                      <div className="text-xs text-[var(--text-secondary)] mt-0.5 line-clamp-1">
                        {snippet}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono-tech text-[11px] text-[var(--text-secondary)] shrink-0">
                    {doc.kind.toUpperCase()}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
