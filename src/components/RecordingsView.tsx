import React, { useRef, useState } from 'react';
import {
  FileText,
  Mic,
  Pause,
  Play,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react';
import { AudioRecordingItem, InkDocument } from '../types/ink';
import { createDocId } from '../lib/db';

interface RecordingsViewProps {
  recordings: AudioRecordingItem[];
  documents: InkDocument[];
  onSaveRecording: (rec: AudioRecordingItem) => void;
  onDeleteRecording: (id: string) => void;
  onCreateNoteFromTranscript: (title: string, content: string) => void;
  onNotify: (msg: string) => void;
}

export const RecordingsView: React.FC<RecordingsViewProps> = ({
  recordings,
  documents,
  onSaveRecording,
  onDeleteRecording,
  onCreateNoteFromTranscript,
  onNotify,
}) => {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [linkedDocId, setLinkedDocId] = useState<string>('');
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [transcribingId, setTranscribingId] = useState<string | null>(null);

  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = reader.result as string;
          const base64 = dataUrl.split(',')[1] || '';
          const newRec: AudioRecordingItem = {
            id: createDocId('aud'),
            title: `Voice Note · ${new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`,
            docId: linkedDocId || undefined,
            durationSec: Math.max(1, recordingSec),
            mimeType: blob.type || 'audio/webm',
            audioBase64: base64,
            markers: [],
            createdAt: Date.now(),
          };
          onSaveRecording(newRec);
          onNotify('Voice note saved offline.');
        };
        reader.readAsDataURL(blob);
      };
      rec.start();
      mediaRecRef.current = rec;
      setRecordingSec(0);
      setIsRecording(true);
      timerRef.current = window.setInterval(() => {
        setRecordingSec((s) => s + 1);
      }, 1000);
    } catch {
      onNotify('Microphone permission is required to record audio.');
    }
  };

  const stopRecording = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    mediaRecRef.current?.stop();
    setIsRecording(false);
  };

  const togglePlay = (rec: AudioRecordingItem) => {
    if (playingId === rec.id) {
      audioElRef.current?.pause();
      setPlayingId(null);
      return;
    }
    if (audioElRef.current) audioElRef.current.pause();
    const audio = new Audio(`data:${rec.mimeType};base64,${rec.audioBase64}`);
    audio.playbackRate = playbackSpeed;
    audio.onended = () => setPlayingId(null);
    audio.play();
    audioElRef.current = audio;
    setPlayingId(rec.id);
  };

  const handleTranscribe = async (rec: AudioRecordingItem) => {
    setTranscribingId(rec.id);
    try {
      const res = await fetch('/api/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ audioBase64: rec.audioBase64, mimeType: rec.mimeType }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Transcription failed.');
        return;
      }
      onSaveRecording({ ...rec, transcript: data.transcript });
      onNotify('Audio transcribed cleanly.');
    } catch {
      onNotify('Network error while transcribing audio.');
    } finally {
      setTranscribingId(null);
    }
  };

  const fmtTime = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl tracking-tight">Recordings & Voice Notes</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Capture lectures or quick thoughts offline, adjust playback speed, and transcribe directly into editable notes.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={playbackSpeed}
            onChange={(e) => {
              const spd = Number(e.target.value);
              setPlaybackSpeed(spd);
              if (audioElRef.current) audioElRef.current.playbackRate = spd;
            }}
            className="px-3 py-2 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-xs font-mono-tech"
            aria-label="Playback speed"
          >
            <option value={1}>1.0x</option>
            <option value={1.5}>1.5x</option>
            <option value={2}>2.0x</option>
          </select>
        </div>
      </div>

      {/* RECORDER BAR */}
      <div className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <button
            onClick={isRecording ? stopRecording : startRecording}
            className={`px-5 py-3 rounded-xl text-xs font-semibold flex items-center gap-2 whitespace-nowrap ${
              isRecording
                ? 'bg-[#DC2626] text-white'
                : 'bg-[var(--accent)] text-[var(--accent-fg)]'
            }`}
          >
            {isRecording ? <Square className="w-4 h-4 fill-current" /> : <Mic className="w-4 h-4" />}
            {isRecording ? `Stop Recording (${fmtTime(recordingSec)})` : 'Record Voice Note'}
          </button>
          <span className="text-xs text-[var(--text-secondary)]">
            {isRecording ? 'Recording microphone audio locally...' : 'Stored offline in IndexedDB'}
          </span>
        </div>

        <select
          value={linkedDocId}
          onChange={(e) => setLinkedDocId(e.target.value)}
          className="w-full sm:w-64 px-3 py-2 rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)] text-xs"
        >
          <option value="">Link to notebook (optional)</option>
          {documents
            .filter((d) => !d.trashed)
            .map((d) => (
              <option key={d.id} value={d.id}>
                {d.title}
              </option>
            ))}
        </select>
      </div>

      {/* RECORDINGS LIST */}
      {recordings.length === 0 ? (
        <div className="rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] py-16 px-6 text-center space-y-2">
          <Mic className="w-7 h-7 text-[var(--text-secondary)] mx-auto" />
          <p className="text-sm font-medium">No audio recordings yet</p>
          <p className="text-xs text-[var(--text-secondary)]">
            Record lecture notes here or use the microphone button directly inside any notebook editor.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {recordings.map((rec) => {
            const linked = documents.find((d) => d.id === rec.docId);
            const playing = playingId === rec.id;
            return (
              <div
                key={rec.id}
                className="rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      onClick={() => togglePlay(rec)}
                      className="w-10 h-10 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] flex items-center justify-center shrink-0"
                    >
                      {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                    </button>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">{rec.title}</div>
                      <div className="text-xs text-[var(--text-secondary)] font-mono-tech">
                        {fmtTime(rec.durationSec)} · {new Date(rec.createdAt).toLocaleDateString()}
                        {linked ? ` · ${linked.title}` : ''}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      disabled={transcribingId === rec.id}
                      onClick={() => handleTranscribe(rec)}
                      className="px-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)] text-xs font-medium flex items-center gap-1.5"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
                      {transcribingId === rec.id ? 'Transcribing...' : 'Transcribe'}
                    </button>
                    {rec.transcript && (
                      <button
                        onClick={() => onCreateNoteFromTranscript(rec.title, rec.transcript!)}
                        className="px-3 py-1.5 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-semibold flex items-center gap-1.5"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        Save as Note
                      </button>
                    )}
                    <button
                      onClick={() => onDeleteRecording(rec.id)}
                      className="p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--danger)]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {rec.transcript && (
                  <div className="p-3 rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)] text-xs leading-relaxed whitespace-pre-wrap">
                    {rec.transcript}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
