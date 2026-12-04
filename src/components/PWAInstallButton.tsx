import React, { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  className?: string;
  showAlwaysInSettings?: boolean;
  onInstalled?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  className = '',
  showAlwaysInSettings = false,
  onInstalled,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState<'ios' | 'browser' | null>(null);

  if (isInstalled) {
    if (!showAlwaysInSettings) return null;
    return (
      <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 text-xs font-semibold">
        Installed on Device
      </div>
    );
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (ok) onInstalled?.();
      return;
    }
    if (isIOS) {
      setShowGuide('ios');
      return;
    }
    setShowGuide('browser');
  };

  // Outside Settings, only render when native prompt is ready or on iOS Safari
  if (!showAlwaysInSettings && !isInstallable && !isIOS) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={handleInstallClick}
        className={`inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold shadow-sm hover:opacity-95 ink-transition ${className}`}
      >
        {isIOS ? <Share className="w-3.5 h-3.5 shrink-0" /> : <Download className="w-3.5 h-3.5 shrink-0" />}
        <span>{isIOS ? 'Install on iPhone / iPad' : 'Install App'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/65 p-4"
          onClick={() => setShowGuide(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center">
                  <Smartphone className="w-4 h-4" />
                </div>
                <h3 className="font-display font-bold text-sm">
                  {showGuide === 'ios' ? 'Install on iPhone / iPad' : "Install PRATIK'S INK"}
                </h3>
              </div>
              <button
                onClick={() => setShowGuide(null)}
                className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {showGuide === 'ios' ? (
              <ol className="text-xs text-[var(--text-secondary)] space-y-2 list-decimal pl-4 leading-relaxed">
                <li>
                  Tap the <strong className="text-[var(--text-primary)]">Share</strong> button in
                  Safari&apos;s toolbar.
                </li>
                <li>
                  Scroll down and tap{' '}
                  <strong className="text-[var(--text-primary)]">Add to Home Screen</strong>.
                </li>
                <li>
                  Confirm <strong className="text-[var(--text-primary)]">PRATIK&apos;S INK</strong>{' '}
                  to launch it standalone offline.
                </li>
              </ol>
            ) : (
              <ol className="text-xs text-[var(--text-secondary)] space-y-2 list-decimal pl-4 leading-relaxed">
                <li>
                  Open the app directly in Chrome, Edge, or Android Chrome (outside an embedded preview frame).
                </li>
                <li>
                  Click the <strong className="text-[var(--text-primary)]">Install</strong> icon in
                  the browser address bar or browser menu (<strong className="text-[var(--text-primary)]">Add to Home screen / Install PRATIK&apos;S INK</strong>).
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(null)}
              className="w-full py-2 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] text-xs font-semibold hover:border-[var(--accent)]"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
