import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound, Lock, ShieldCheck, Unlock, X } from 'lucide-react';
import { AppSettings } from '../types/ink';
import { hashPassword, verifyPassword } from '../lib/security';
import { BrandLogo } from './BrandLogo';

export const GoogleSignInButton: React.FC<{
  onClick: () => void;
  loading?: boolean;
  label?: string;
  className?: string;
}> = ({ onClick, loading = false, label = 'Sign in with Google', className = '' }) => (
  <button
    type="button"
    disabled={loading}
    onClick={onClick}
    className={`inline-flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-xl bg-white text-[#1F1F1F] border border-[#747775]/40 hover:bg-[#F8FAFC] active:bg-[#F1F5F9] shadow-sm text-xs font-semibold tracking-tight disabled:opacity-60 ink-transition ${className}`}
  >
    <svg
      version="1.1"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 48 48"
      className="w-4 h-4 shrink-0"
    >
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
      <path fill="none" d="M0 0h48v48H0z" />
    </svg>
    <span>{loading ? 'Signing in...' : label}</span>
  </button>
);

export interface PasswordModalRequest {
  mode: 'unlock' | 'manage' | 'setup-workspace';
  targetKind: 'doc' | 'folder' | 'workspace';
  targetId: string;
  targetTitle: string;
  hasPassword: boolean;
  passwordHash?: string;
  passwordSalt?: string;
  passwordHint?: string;
  onUnlocked?: () => void;
}

interface PasswordLockModalProps {
  request: PasswordModalRequest | null;
  onClose: () => void;
  onSavePassword: (params: {
    targetKind: 'doc' | 'folder' | 'workspace';
    targetId: string;
    hash: string;
    salt: string;
    hint?: string;
  }) => void;
  onRemovePassword: (targetKind: 'doc' | 'folder' | 'workspace', targetId: string) => void;
}

export const PasswordLockModal: React.FC<PasswordLockModalProps> = ({
  request,
  onClose,
  onSavePassword,
  onRemovePassword,
}) => {
  const [currentSecret, setCurrentSecret] = useState('');
  const [newSecret, setNewSecret] = useState('');
  const [confirmSecret, setConfirmSecret] = useState('');
  const [hint, setHint] = useState(request?.passwordHint || '');
  const [showPwd, setShowPwd] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!request) return null;

  const isUnlock = request.mode === 'unlock';
  const isManageExisting = request.mode === 'manage' && request.hasPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (isUnlock) {
        if (!request.passwordHash || !request.passwordSalt) {
          request.onUnlocked?.();
          onClose();
          return;
        }
        const ok = await verifyPassword(currentSecret, request.passwordHash, request.passwordSalt);
        if (!ok) {
          setError('Incorrect password. Please try again.');
          return;
        }
        request.onUnlocked?.();
        onClose();
        return;
      }

      if (isManageExisting && request.passwordHash && request.passwordSalt) {
        const ok = await verifyPassword(currentSecret, request.passwordHash, request.passwordSalt);
        if (!ok) {
          setError('Current password does not match.');
          return;
        }
      }

      if (newSecret.trim().length < 4) {
        setError('Password must be at least 4 characters long.');
        return;
      }
      if (newSecret !== confirmSecret) {
        setError('Passwords do not match.');
        return;
      }

      const { hash, salt } = await hashPassword(newSecret);
      onSavePassword({
        targetKind: request.targetKind,
        targetId: request.targetId,
        hash,
        salt,
        hint: hint.trim() || undefined,
      });
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async () => {
    setError(null);
    setBusy(true);
    try {
      if (request.passwordHash && request.passwordSalt) {
        const ok = await verifyPassword(currentSecret, request.passwordHash, request.passwordSalt);
        if (!ok) {
          setError('Enter the current password above to remove protection.');
          return;
        }
      }
      onRemovePassword(request.targetKind, request.targetId);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
              {isUnlock ? <Lock className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
            </div>
            <div className="min-w-0">
              <h3 className="font-display font-bold text-sm truncate">
                {isUnlock
                  ? `Unlock ${request.targetKind === 'folder' ? 'Folder' : 'Document'}`
                  : isManageExisting
                    ? 'Manage Password Lock'
                    : `Protect ${request.targetKind === 'workspace' ? 'Workspace' : request.targetKind === 'folder' ? 'Folder' : 'Document'}`}
              </h3>
              <p className="text-[11px] text-[var(--text-secondary)] truncate">
                {request.targetTitle}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {(isUnlock || isManageExisting) && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--text-secondary)]">
                {isUnlock ? 'Enter Password' : 'Current Password'}
              </label>
              <div className="relative">
                <input
                  type={showPwd ? 'text' : 'password'}
                  autoFocus
                  value={currentSecret}
                  onChange={(e) => {
                    setCurrentSecret(e.target.value);
                    setError(null);
                  }}
                  placeholder="Enter password..."
                  className="w-full pl-3 pr-10 py-2.5 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] text-xs focus:outline-none focus:border-[var(--accent)]"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {isUnlock && request.passwordHint && (
                <div className="pt-0.5">
                  {showHint ? (
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      Hint: <span className="font-medium text-[var(--text-primary)]">{request.passwordHint}</span>
                    </p>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowHint(true)}
                      className="text-[11px] text-[var(--accent)] hover:underline"
                    >
                      Show password hint
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {!isUnlock && (
            <>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  {isManageExisting ? 'New Password' : 'Set Password (min 4 characters)'}
                </label>
                <div className="relative">
                  <input
                    type={showPwd ? 'text' : 'password'}
                    autoFocus={!isManageExisting}
                    value={newSecret}
                    onChange={(e) => {
                      setNewSecret(e.target.value);
                      setError(null);
                    }}
                    placeholder="Create a strong password..."
                    className="w-full pl-3 pr-10 py-2.5 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] text-xs focus:outline-none focus:border-[var(--accent)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-secondary)]"
                  >
                    {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Confirm Password
                </label>
                <input
                  type={showPwd ? 'text' : 'password'}
                  value={confirmSecret}
                  onChange={(e) => {
                    setConfirmSecret(e.target.value);
                    setError(null);
                  }}
                  placeholder="Re-enter password..."
                  className="w-full px-3 py-2.5 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] text-xs focus:outline-none focus:border-[var(--accent)]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Password Hint (Optional)
                </label>
                <input
                  type="text"
                  value={hint}
                  onChange={(e) => setHint(e.target.value)}
                  placeholder="e.g. Lab locker code"
                  className="w-full px-3 py-2 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] text-xs focus:outline-none focus:border-[var(--accent)]"
                />
              </div>
            </>
          )}

          {error && (
            <div className="px-3 py-2 rounded-xl bg-[var(--danger)]/10 border border-[var(--danger)]/30 text-[11px] font-medium text-[var(--danger)]">
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {isManageExisting ? (
              <button
                type="button"
                disabled={busy}
                onClick={handleRemove}
                className="px-3 py-2 rounded-xl text-xs font-semibold text-[var(--danger)] border border-[var(--danger)]/30 hover:bg-[var(--danger)]/10 flex items-center gap-1.5"
              >
                <Unlock className="w-3.5 h-3.5" />
                Remove Lock
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--accent)] text-white hover:opacity-95 disabled:opacity-60 flex items-center gap-1.5"
              >
                <KeyRound className="w-3.5 h-3.5" />
                {isUnlock ? 'Unlock' : isManageExisting ? 'Update Password' : 'Lock Now'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

interface WorkspaceLockScreenProps {
  settings: AppSettings;
  onUnlockSuccess: () => void;
}

export const WorkspaceLockScreen: React.FC<WorkspaceLockScreenProps> = ({
  settings,
  onUnlockSuccess,
}) => {
  const [pinAttempt, setPinAttempt] = useState('');
  const [pwdAttempt, setPwdAttempt] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [error, setError] = useState(false);
  const [verifying, setVerifying] = useState(false);

  const hasPasswordHash = Boolean(settings.appPasswordHash && settings.appPasswordSalt);
  const isPinMode =
    settings.lockMode === 'pin' || (!hasPasswordHash && settings.pinCode.length === 4);

  const pressDigit = async (digit: string) => {
    const next = (pinAttempt + digit).slice(0, 4);
    setPinAttempt(next);
    setError(false);
    if (next.length === 4) {
      let ok = false;
      if (hasPasswordHash && settings.appPasswordHash && settings.appPasswordSalt) {
        ok = await verifyPassword(next, settings.appPasswordHash, settings.appPasswordSalt);
      } else {
        ok = next === settings.pinCode;
      }
      if (ok) {
        onUnlockSuccess();
      } else {
        setError(true);
        setTimeout(() => setPinAttempt(''), 360);
      }
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pwdAttempt.trim()) return;
    setVerifying(true);
    setError(false);
    try {
      let ok = false;
      if (settings.appPasswordHash && settings.appPasswordSalt) {
        ok = await verifyPassword(pwdAttempt, settings.appPasswordHash, settings.appPasswordSalt);
      } else if (settings.pinCode) {
        ok = pwdAttempt === settings.pinCode;
      }
      if (ok) {
        setPwdAttempt('');
        onUnlockSuccess();
      } else {
        setError(true);
      }
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-main)] text-[var(--text-primary)] flex items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-3xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-6 text-center space-y-5 shadow-2xl">
        <div className="relative w-fit mx-auto">
          <BrandLogo size={56} className="rounded-2xl" />
          <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] border-2 border-[var(--bg-secondary)] flex items-center justify-center shadow">
            <Lock className="w-3 h-3" />
          </span>
        </div>
        <div>
          <h1 className="font-display font-bold text-lg">PRATIK&apos;S INK</h1>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            {error
              ? `Incorrect ${isPinMode ? 'PIN' : 'password'} — try again`
              : isPinMode
                ? 'Enter your 4-digit workspace PIN'
                : 'Enter your workspace password to unlock'}
          </p>
        </div>

        {isPinMode ? (
          <>
            <div className="flex justify-center gap-3">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className={`w-3.5 h-3.5 rounded-full border ${
                    i < pinAttempt.length
                      ? error
                        ? 'bg-[var(--danger)] border-[var(--danger)]'
                        : 'bg-[var(--accent)] border-[var(--accent)]'
                      : 'border-[var(--border-strong)]'
                  }`}
                />
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2.5 pt-2">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((key, idx) =>
                key === '' ? (
                  <div key={idx} />
                ) : (
                  <button
                    key={key}
                    onClick={() => {
                      if (key === '⌫') setPinAttempt((p) => p.slice(0, -1));
                      else pressDigit(key);
                    }}
                    className="h-12 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] hover:border-[var(--accent)] font-display font-semibold text-base"
                  >
                    {key}
                  </button>
                )
              )}
            </div>
          </>
        ) : (
          <form onSubmit={handlePasswordSubmit} className="space-y-3 text-left">
            <div className="relative">
              <input
                type={showPwd ? 'text' : 'password'}
                autoFocus
                value={pwdAttempt}
                onChange={(e) => {
                  setPwdAttempt(e.target.value);
                  setError(false);
                }}
                placeholder="Enter workspace password..."
                className="w-full pl-3.5 pr-10 py-3 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] text-sm focus:outline-none focus:border-[var(--accent)]"
              />
              <button
                type="button"
                onClick={() => setShowPwd((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-secondary)]"
              >
                {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {settings.appPasswordHint && (
              <div className="text-center">
                {showHint ? (
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    Hint: <span className="font-medium text-[var(--text-primary)]">{settings.appPasswordHint}</span>
                  </p>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowHint(true)}
                    className="text-[11px] text-[var(--accent)] hover:underline"
                  >
                    Show password hint
                  </button>
                )}
              </div>
            )}
            <button
              type="submit"
              disabled={verifying || !pwdAttempt.trim()}
              className="w-full py-2.5 rounded-xl bg-[var(--accent)] text-white text-xs font-semibold hover:opacity-95 disabled:opacity-50"
            >
              {verifying ? 'Verifying...' : 'Unlock PRATIK’S INK'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
