import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpenCheck,
  CheckCircle2,
  Layers,
  Plus,
  RotateCw,
  Shuffle,
  Trash2,
} from 'lucide-react';
import { FlashcardDeck, FlashcardItem } from '../types/ink';
import { createDocId } from '../lib/db';

interface FlashcardsViewProps {
  decks: FlashcardDeck[];
  onSaveDeck: (deck: FlashcardDeck) => void;
  onDeleteDeck: (deckId: string) => void;
  onNotify: (msg: string) => void;
}

export const FlashcardsView: React.FC<FlashcardsViewProps> = ({
  decks,
  onSaveDeck,
  onDeleteDeck,
  onNotify,
}) => {
  const [activeDeckId, setActiveDeckId] = useState<string | null>(null);
  const [studyMode, setStudyMode] = useState(false);
  const [studyIndex, setStudyIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [showNewDeck, setShowNewDeck] = useState(false);
  const [newDeckTitle, setNewDeckTitle] = useState('');
  const [newDeckSubject, setNewDeckSubject] = useState('Study');

  const [newFront, setNewFront] = useState('');
  const [newBack, setNewBack] = useState('');
  const [newHint, setNewHint] = useState('');

  const activeDeck = decks.find((d) => d.id === activeDeckId) || null;
  const now = Date.now();

  const dueCount = (deck: FlashcardDeck) =>
    deck.cards.filter((c) => !c.dueAt || c.dueAt <= now).length;

  const studyCards = useMemo(() => {
    if (!activeDeck) return [];
    return activeDeck.cards;
  }, [activeDeck]);

  const handleCreateDeck = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDeckTitle.trim()) return;
    const deck: FlashcardDeck = {
      id: createDocId('deck'),
      title: newDeckTitle.trim(),
      subject: newDeckSubject.trim() || 'Study',
      color: '#4F6EF7',
      folderId: null,
      cards: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    onSaveDeck(deck);
    setNewDeckTitle('');
    setShowNewDeck(false);
    setActiveDeckId(deck.id);
    onNotify(`Created flashcard deck "${deck.title}"`);
  };

  const handleAddCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDeck || !newFront.trim() || !newBack.trim()) return;
    const card: FlashcardItem = {
      id: `fc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      front: newFront.trim(),
      back: newBack.trim(),
      hint: newHint.trim() || undefined,
      tags: [],
      easeFactor: 2.5,
      intervalDays: 1,
      repetitions: 0,
      dueAt: Date.now(),
    };
    onSaveDeck({
      ...activeDeck,
      cards: [...activeDeck.cards, card],
      updatedAt: Date.now(),
    });
    setNewFront('');
    setNewBack('');
    setNewHint('');
    onNotify('Flashcard added.');
  };

  const handleRateCard = (quality: 1 | 2 | 3 | 4) => {
    if (!activeDeck) return;
    const card = studyCards[studyIndex];
    if (!card) return;

    // SM-2 spaced repetition calculation
    const daysMap = { 1: 0, 2: Math.max(1, card.intervalDays), 3: Math.max(2, Math.round(card.intervalDays * card.easeFactor)), 4: Math.max(4, Math.round(card.intervalDays * card.easeFactor * 1.4)) };
    const nextInterval = daysMap[quality];
    const nextEase = Math.max(1.3, card.easeFactor + (quality === 1 ? -0.2 : quality === 4 ? 0.15 : 0));
    const nextDue = Date.now() + nextInterval * 86400000;

    const updatedCards = activeDeck.cards.map((c) =>
      c.id === card.id
        ? {
            ...c,
            intervalDays: nextInterval,
            easeFactor: Number(nextEase.toFixed(2)),
            repetitions: quality === 1 ? 0 : c.repetitions + 1,
            dueAt: nextDue,
            lastReviewedAt: Date.now(),
          }
        : c
    );
    onSaveDeck({ ...activeDeck, cards: updatedCards, updatedAt: Date.now() });
    setFlipped(false);
    if (studyIndex + 1 < studyCards.length) {
      setStudyIndex(studyIndex + 1);
    } else {
      setStudyMode(false);
      setStudyIndex(0);
      onNotify(`Completed review session for "${activeDeck.title}"`);
    }
  };

  const handleShuffle = () => {
    if (!activeDeck) return;
    const copy = [...activeDeck.cards];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    onSaveDeck({ ...activeDeck, cards: copy, updatedAt: Date.now() });
    setStudyIndex(0);
    setFlipped(false);
    onNotify('Shuffled cards.');
  };

  // STUDY REVIEW SCREEN
  if (activeDeck && studyMode) {
    const card = studyCards[studyIndex];
    const pct = studyCards.length > 0 ? Math.round(((studyIndex + 1) / studyCards.length) * 100) : 0;

    return (
      <div className="max-w-3xl mx-auto space-y-6 pb-16">
        <div className="flex items-center justify-between">
          <button
            onClick={() => {
              setStudyMode(false);
              setFlipped(false);
            }}
            className="px-3 py-2 rounded-lg hover:bg-[var(--bg-elevated)] text-xs font-medium flex items-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            Exit Review
          </button>
          <span className="font-mono-tech text-xs text-[var(--text-secondary)]">
            Card {studyIndex + 1} of {studyCards.length} · {pct}%
          </span>
          <button
            onClick={handleShuffle}
            className="px-3 py-1.5 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-xs flex items-center gap-1.5"
          >
            <Shuffle className="w-3.5 h-3.5" />
            Shuffle
          </button>
        </div>

        <div className="h-1.5 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
          <div className="h-full bg-[var(--accent)] ink-transition" style={{ width: `${pct}%` }} />
        </div>

        {card ? (
          <div className="space-y-6">
            <div
              onClick={() => setFlipped((f) => !f)}
              className="min-h-[300px] rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] shadow-sm p-8 flex flex-col items-center justify-center text-center cursor-pointer hover:border-[var(--accent)]/50 ink-transition"
            >
              <span className="text-xs font-mono-tech text-[var(--text-secondary)] mb-4">
                {flipped ? 'ANSWER' : 'QUESTION · TAP TO REVEAL'}
              </span>
              <p className="font-display font-semibold text-xl sm:text-2xl leading-relaxed max-w-xl">
                {flipped ? card.back : card.front}
              </p>
              {!flipped && card.hint && (
                <p className="text-xs text-[var(--text-secondary)] mt-5">Hint: {card.hint}</p>
              )}
            </div>

            {!flipped ? (
              <div className="flex justify-center">
                <button
                  onClick={() => setFlipped(true)}
                  className="px-8 py-3 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] text-sm font-semibold flex items-center gap-2"
                >
                  <RotateCw className="w-4 h-4" />
                  Show Answer
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { q: 1 as const, label: 'Again', sub: 'Reset today', color: 'text-[#DC2626]' },
                  { q: 2 as const, label: 'Hard', sub: '1 day', color: 'text-[#D97706]' },
                  { q: 3 as const, label: 'Good', sub: `${Math.max(2, Math.round(card.intervalDays * card.easeFactor))}d`, color: 'text-[var(--accent)]' },
                  { q: 4 as const, label: 'Easy', sub: `${Math.max(4, Math.round(card.intervalDays * card.easeFactor * 1.4))}d`, color: 'text-[#16A34A]' },
                ].map((opt) => (
                  <button
                    key={opt.q}
                    onClick={() => handleRateCard(opt.q)}
                    className="py-3 px-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] hover:border-[var(--accent)] text-center ink-transition"
                  >
                    <div className={`text-sm font-bold ${opt.color}`}>{opt.label}</div>
                    <div className="text-[11px] font-mono-tech text-[var(--text-secondary)] mt-0.5">
                      {opt.sub}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : null}
      </div>
    );
  }

  // DECK DETAIL VIEW
  if (activeDeck) {
    return (
      <div className="space-y-6 pb-16">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setActiveDeckId(null)}
              className="p-2 rounded-lg hover:bg-[var(--bg-elevated)]"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="font-display font-bold text-2xl">{activeDeck.title}</h1>
              <p className="text-xs text-[var(--text-secondary)]">
                {activeDeck.subject} · {activeDeck.cards.length} cards · {dueCount(activeDeck)} due today
              </p>
            </div>
          </div>

          <button
            disabled={activeDeck.cards.length === 0}
            onClick={() => {
              setStudyIndex(0);
              setFlipped(false);
              setStudyMode(true);
            }}
            className="px-5 py-2.5 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold flex items-center gap-2 disabled:opacity-40 whitespace-nowrap"
          >
            <BookOpenCheck className="w-4 h-4" />
            Start Study Review
          </button>
        </div>

        {/* Add Card Form */}
        <form
          onSubmit={handleAddCard}
          className="rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-4 grid grid-cols-1 md:grid-cols-3 gap-3 items-end"
        >
          <label className="space-y-1">
            <span className="text-xs text-[var(--text-secondary)]">Front (Question / Prompt)</span>
            <input
              type="text"
              value={newFront}
              onChange={(e) => setNewFront(e.target.value)}
              placeholder="e.g. State Parseval's Theorem"
              className="w-full px-3 py-2 rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)] text-xs"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs text-[var(--text-secondary)]">Back (Answer / Definition)</span>
            <input
              type="text"
              value={newBack}
              onChange={(e) => setNewBack(e.target.value)}
              placeholder="Total signal energy in time = energy in frequency"
              className="w-full px-3 py-2 rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)] text-xs"
            />
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={newHint}
              onChange={(e) => setNewHint(e.target.value)}
              placeholder="Optional hint"
              className="flex-1 px-3 py-2 rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)] text-xs"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold whitespace-nowrap"
            >
              + Add Card
            </button>
          </div>
        </form>

        {/* Cards List */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {activeDeck.cards.map((c, idx) => (
            <div
              key={c.id}
              className="rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] font-mono-tech text-[var(--text-secondary)]">
                  <span>Card #{idx + 1}</span>
                  <span>Interval {c.intervalDays}d</span>
                </div>
                <div className="text-sm font-semibold">{c.front}</div>
                <div className="text-xs text-[var(--text-secondary)] pt-2 border-t border-[var(--border-subtle)]">
                  {c.back}
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  onClick={() =>
                    onSaveDeck({
                      ...activeDeck,
                      cards: activeDeck.cards.filter((item) => item.id !== c.id),
                      updatedAt: Date.now(),
                    })
                  }
                  className="text-xs text-[var(--danger)] hover:underline flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" /> Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // DECKS GALLERY
  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl tracking-tight">Flashcards & Active Recall</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Build spaced-repetition decks manually or generate them directly from your handwritten notes and PDFs.
          </p>
        </div>
        <button
          onClick={() => setShowNewDeck((v) => !v)}
          className="px-4 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          New Deck
        </button>
      </div>

      {showNewDeck && (
        <form
          onSubmit={handleCreateDeck}
          className="rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-4 flex flex-wrap items-center gap-3"
        >
          <input
            type="text"
            autoFocus
            value={newDeckTitle}
            onChange={(e) => setNewDeckTitle(e.target.value)}
            placeholder="Deck title (e.g. Organic Chemistry Mechanisms)"
            className="flex-1 min-w-[200px] px-3 py-2 rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)] text-xs"
          />
          <input
            type="text"
            value={newDeckSubject}
            onChange={(e) => setNewDeckSubject(e.target.value)}
            placeholder="Subject"
            className="w-40 px-3 py-2 rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)] text-xs"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold"
          >
            Create Deck
          </button>
        </form>
      )}

      {decks.length === 0 ? (
        <div className="rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] py-16 px-6 text-center space-y-2">
          <Layers className="w-7 h-7 text-[var(--text-secondary)] mx-auto" />
          <p className="text-sm font-medium">No flashcard decks yet</p>
          <p className="text-xs text-[var(--text-secondary)]">
            Create a deck above or use the AI Assistant inside any notebook to generate cards automatically.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {decks.map((deck) => {
            const due = dueCount(deck);
            return (
              <div
                key={deck.id}
                onClick={() => setActiveDeckId(deck.id)}
                className="rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] hover:border-[var(--accent)]/60 p-5 cursor-pointer flex flex-col justify-between gap-4 ink-transition"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
                    <span>{deck.subject}</span>
                    <span className="font-mono-tech">{deck.cards.length} cards</span>
                  </div>
                  <h3 className="font-display font-semibold text-base mt-1">{deck.title}</h3>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-[var(--border-subtle)]">
                  <span className="text-xs flex items-center gap-1.5 text-[var(--accent)] font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {due > 0 ? `${due} due for review` : 'All caught up'}
                  </span>
                  <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => {
                        setActiveDeckId(deck.id);
                        if (deck.cards.length > 0) setStudyMode(true);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold"
                    >
                      Study
                    </button>
                    <button
                      onClick={() => onDeleteDeck(deck.id)}
                      className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--danger)]"
                      title="Delete deck"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
