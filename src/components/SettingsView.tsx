import React, { useEffect, useRef, useState } from 'react';
import { Cloud, Download, HardDrive, KeyRound, Lock, LogOut, ShieldCheck, Trash2, Upload } from 'lucide-react';
import {
  AppSettings,
  InterfaceDensity,
  PageOrientation,
  PageTemplateId,
  PaperSizeId,
  ThemeMode,
} from '../types/ink';
import { TEMPLATE_CATALOG } from '../lib/paperTemplates';
import { estimateStorageUsage, exportFullBackup, restoreFullBackup } from '../lib/db';
import { GoogleAccountProfile } from '../lib/googleDrive';
import { GoogleSignInButton } from './PasswordProtectionModals';
import { BrandLogo } from './BrandLogo';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  settings: AppSettings;
  trashedCount: number;
  lockedCount?: number;
  googleUser?: GoogleAccountProfile | null;
  googleNeedsAuth?: boolean;
  signingInGoogle?: boolean;
  googleAuthError?: string | null;
  onGoogleSignIn?: () => void;
  onGoogleSignOut?: () => void;
  onOpenGoogleDriveVault?: () => void;
  onManageWorkspacePassword?: () => void;
  onLockWorkspaceNow?: () => void;
  onUpdateSettings: (next: AppSettings) => void;
  onRestoreBackupData: (data: {
    documents: any[];
    folders: any[];
    flashcards?: any[];
    recordings?: any[];
    settings?: AppSettings;
  }) => void;
  onEmptyTrash: () => void;
  onNotify: (msg: string) => void;
}

const ACCENT_PRESETS = [
  { label: 'Indigo', color: '#4F6EF7' },
  { label: 'Lavender', color: '#8B5CF6' },
  { label: 'Sky Blue', color: '#0EA5E9' },
  { label: 'Emerald', color: '#10B981' },
  { label: 'Amber', color: '#F59E0B' },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  trashedCount,
  lockedCount = 0,
  googleUser,
  googleNeedsAuth = true,
  signingInGoogle = false,
  googleAuthError,
  onGoogleSignIn,
  onGoogleSignOut,
  onOpenGoogleDriveVault,
  onManageWorkspacePassword,
  onLockWorkspaceNow,
  onUpdateSettings,
  onRestoreBackupData,
  onEmptyTrash,
  onNotify,
}) => {
  const [storageInfo, setStorageInfo] = useState({ usedBytes: 0, quotaBytes: 512 * 1024 * 1024 });
  const restoreInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    estimateStorageUsage().then(setStorageInfo);
  }, []);

  const formatMB = (b: number) => `${(b / (1024 * 1024)).toFixed(2)} MB`;

  const handleExportAll = async () => {
    const json = await exportFullBackup();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pratiks-ink-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotify('Full workspace backup exported.');
  };

  const handleRestoreFile = async (file: File) => {
    try {
      const text = await file.text();
      const restored = await restoreFullBackup(text);
      onRestoreBackupData(restored);
      onNotify(`Restored ${restored.documents.length} document(s) from backup.`);
    } catch {
      onNotify('Invalid backup file format.');
    }
  };

  return (
    <div className="max-w-4xl space-y-6 pb-20">
      <div>
        <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight">Settings</h1>
        <p className="text-xs text-[var(--text-secondary)] mt-1">
          Appearance, stylus gestures, library layout defaults, security PIN, and offline backups.
        </p>
      </div>

      {/* 1. APPEARANCE & LIBRARY DEFAULTS */}
      <section className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-5 space-y-5">
        <h2 className="font-display font-semibold text-base">Appearance &amp; Library Layout</h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <span className="text-xs font-medium text-[var(--text-secondary)]">Theme Mode</span>
            <div className="grid grid-cols-3 gap-1.5">
              {(['light', 'dark', 'system'] as ThemeMode[]).map((mode) => (
                <button
                  key={mode}
                  onClick={() => onUpdateSettings({ ...settings, theme: mode })}
                  className={`py-2 px-2 rounded-xl border text-xs font-medium capitalize ink-transition ${
                    settings.theme === mode
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-main)]'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-medium text-[var(--text-secondary)]">Default View</span>
            <div className="grid grid-cols-3 gap-1.5">
              {(['grid', 'compact', 'list'] as const).map((vm) => (
                <button
                  key={vm}
                  onClick={() => onUpdateSettings({ ...settings, libraryViewMode: vm })}
                  className={`py-2 px-2 rounded-xl border text-xs font-medium capitalize ${
                    settings.libraryViewMode === vm
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-main)]'
                  }`}
                >
                  {vm}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-medium text-[var(--text-secondary)]">Thumbnail Size</span>
            <div className="grid grid-cols-3 gap-1.5">
              {(['small', 'medium', 'large'] as const).map((sz) => (
                <button
                  key={sz}
                  onClick={() => onUpdateSettings({ ...settings, thumbnailSize: sz })}
                  className={`py-2 px-2 rounded-xl border text-xs font-medium capitalize ${
                    settings.thumbnailSize === sz
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-main)]'
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <span className="text-xs font-medium text-[var(--text-secondary)]">Accent Colour</span>
          <div className="flex flex-wrap gap-2">
            {ACCENT_PRESETS.map((ap) => (
              <button
                key={ap.color}
                onClick={() => onUpdateSettings({ ...settings, accentColor: ap.color })}
                className={`px-3 py-2 rounded-xl border text-xs flex items-center gap-2 ${
                  settings.accentColor === ap.color
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-main)]'
                }`}
              >
                <span className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: ap.color }} />
                {ap.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 2. WRITING & SMART GESTURES */}
      <section className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-5 space-y-4">
        <h2 className="font-display font-semibold text-base">Writing &amp; Smart Gestures</h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <label className="space-y-1.5">
            <span className="text-xs text-[var(--text-secondary)]">Default Tool</span>
            <select
              value={settings.defaultTool}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  defaultTool: e.target.value as AppSettings['defaultTool'],
                })
              }
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] text-xs"
            >
              <option value="pen">Pen</option>
              <option value="pencil">Pencil</option>
              <option value="highlighter">Highlighter</option>
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="text-xs text-[var(--text-secondary)]">
              Default Thickness ({settings.defaultThickness}px)
            </span>
            <input
              type="range"
              min={1}
              max={10}
              step={0.5}
              value={settings.defaultThickness}
              onChange={(e) =>
                onUpdateSettings({ ...settings, defaultThickness: Number(e.target.value) })
              }
              className="w-full accent-[var(--accent)] mt-2"
            />
          </label>

          <div className="space-y-1.5">
            <span className="text-xs text-[var(--text-secondary)]">Interface Density</span>
            <div className="grid grid-cols-2 gap-2">
              {(['comfortable', 'compact'] as InterfaceDensity[]).map((d) => (
                <button
                  key={d}
                  onClick={() => onUpdateSettings({ ...settings, density: d })}
                  className={`py-2 rounded-xl border text-xs capitalize ${
                    settings.density === d
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-main)]'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[
            {
              key: 'palmRejection' as const,
              title: 'Stylus-Only Palm Rejection',
              desc: 'Touch pans smoothly while stylus draws ink.',
            },
            {
              key: 'pressureSensitivity' as const,
              title: 'Hardware Pressure Sensitivity',
              desc: 'Modulate fountain and brush thickness from stylus pressure.',
            },
            {
              key: 'autoShapeSnap' as const,
              title: 'Auto-Shape Snap',
              desc: 'Automatically snap straight lines, circles, and rectangles.',
            },
            {
              key: 'reduceMotion' as const,
              title: 'Reduce Motion',
              desc: 'Minimize interface transitions across views.',
            },
          ].map((item) => (
            <button
              key={item.key}
              onClick={() => onUpdateSettings({ ...settings, [item.key]: !settings[item.key] })}
              className="p-3.5 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] flex items-center justify-between text-left"
            >
              <div>
                <div className="text-xs font-semibold">{item.title}</div>
                <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">{item.desc}</div>
              </div>
              <span className="font-mono-tech text-xs font-semibold text-[var(--accent)] ml-3">
                {settings[item.key] ? 'ON' : 'OFF'}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* 3. NOTEBOOK DEFAULTS & SECURITY PIN */}
      <section className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-5 space-y-4">
        <h2 className="font-display font-semibold text-base">Notebook Defaults &amp; Security</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="space-y-1.5">
            <span className="text-xs text-[var(--text-secondary)]">Default Paper</span>
            <select
              value={settings.defaultPaper}
              onChange={(e) =>
                onUpdateSettings({ ...settings, defaultPaper: e.target.value as PageTemplateId })
              }
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] text-xs"
            >
              {TEMPLATE_CATALOG.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="text-xs text-[var(--text-secondary)]">Default Size</span>
            <select
              value={settings.defaultSize}
              onChange={(e) =>
                onUpdateSettings({ ...settings, defaultSize: e.target.value as PaperSizeId })
              }
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] text-xs"
            >
              <option value="A4">A4</option>
              <option value="Letter">US Letter</option>
              <option value="Legal">Legal</option>
              <option value="A5">A5</option>
              <option value="Tablet">Tablet 16:10</option>
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="text-xs text-[var(--text-secondary)]">Orientation</span>
            <select
              value={settings.defaultOrientation}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  defaultOrientation: e.target.value as PageOrientation,
                })
              }
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] text-xs"
            >
              <option value="portrait">Portrait</option>
              <option value="landscape">Landscape</option>
            </select>
          </label>
        </div>

        <div className="p-4 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[var(--accent)]" />
              <div>
                <div className="text-xs font-semibold">Workspace Password &amp; PIN Lock</div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  Protect PRATIK&apos;S INK at launch and after inactivity ({lockedCount} locked note/folder item(s)).
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {settings.pinLockEnabled && onLockWorkspaceNow && (
                <button
                  onClick={onLockWorkspaceNow}
                  className="px-3 py-1.5 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] hover:border-[var(--accent)] text-xs font-medium flex items-center gap-1.5"
                >
                  <Lock className="w-3.5 h-3.5" />
                  Lock Now
                </button>
              )}
              <button
                onClick={() => {
                  const hasSecret =
                    Boolean(settings.appPasswordHash) || (settings.pinCode || '').length === 4;
                  if (!settings.pinLockEnabled && !hasSecret) {
                    if (onManageWorkspacePassword) onManageWorkspacePassword();
                    else onNotify('Set a password or 4-digit PIN first.');
                    return;
                  }
                  onUpdateSettings({ ...settings, pinLockEnabled: !settings.pinLockEnabled });
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  settings.pinLockEnabled
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                    : 'bg-[var(--bg-secondary)] border border-[var(--border-subtle)]'
                }`}
              >
                {settings.pinLockEnabled ? 'Enabled' : 'Disabled'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1 border-t border-[var(--border-subtle)]">
            <div className="space-y-1.5">
              <span className="text-[11px] text-[var(--text-secondary)]">Protection Type</span>
              <div className="grid grid-cols-2 gap-1.5">
                {(['password', 'pin'] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => onUpdateSettings({ ...settings, lockMode: m })}
                    className={`py-1.5 rounded-lg border text-xs font-medium capitalize ${
                      (settings.lockMode || 'password') === m
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-secondary)]'
                    }`}
                  >
                    {m === 'pin' ? '4-Digit PIN' : 'Password'}
                  </button>
                ))}
              </div>
            </div>

            {(settings.lockMode || 'password') === 'password' ? (
              <div className="space-y-1.5">
                <span className="text-[11px] text-[var(--text-secondary)]">
                  Workspace Password
                </span>
                <button
                  onClick={onManageWorkspacePassword}
                  className="w-full py-2 px-3 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] hover:border-[var(--accent)] text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <KeyRound className="w-3.5 h-3.5 text-[var(--accent)]" />
                  {settings.appPasswordHash ? 'Change / Remove Password' : 'Set Workspace Password'}
                </button>
              </div>
            ) : (
              <div className="space-y-1.5">
                <span className="text-[11px] text-[var(--text-secondary)]">4-Digit PIN</span>
                <input
                  type="password"
                  maxLength={4}
                  placeholder="Enter 4 digits"
                  value={settings.pinCode || ''}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      pinCode: e.target.value.replace(/\D/g, '').slice(0, 4),
                    })
                  }
                  className="w-full px-3 py-1.5 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-xs font-mono-tech"
                />
              </div>
            )}

            <label className="space-y-1.5">
              <span className="text-[11px] text-[var(--text-secondary)]">Auto-Lock Inactivity</span>
              <select
                value={settings.autoLockMinutes || 0}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, autoLockMinutes: Number(e.target.value) })
                }
                className="w-full px-3 py-1.5 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-xs"
              >
                <option value={0}>Off (On launch / manual lock)</option>
                <option value={5}>After 5 minutes</option>
                <option value={15}>After 15 minutes</option>
                <option value={30}>After 30 minutes</option>
              </select>
            </label>
          </div>
        </div>
      </section>

      {/* 3B. GOOGLE LOGIN & GOOGLE DRIVE SYNC */}
      <section className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Cloud className="w-4 h-4 text-[var(--accent)]" />
            <div>
              <h2 className="font-display font-semibold text-base">Google Account &amp; Drive Sync</h2>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Sign in with Google to save PDFs, editable notebooks, and full workspace backups to Google Drive.
              </p>
            </div>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
          {googleUser && !googleNeedsAuth ? (
            <>
              <div className="flex items-center gap-3 min-w-0">
                {googleUser.photoURL ? (
                  <img
                    src={googleUser.photoURL}
                    alt={googleUser.displayName || 'Google account'}
                    className="w-9 h-9 rounded-full object-cover border border-[var(--border-subtle)]"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-[var(--accent)] text-white flex items-center justify-center font-bold text-xs">
                    {(googleUser.displayName || googleUser.email || 'G').slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">
                    {googleUser.displayName || 'Connected Google Account'}
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)] truncate">
                    {googleUser.email}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {onOpenGoogleDriveVault && (
                  <button
                    onClick={onOpenGoogleDriveVault}
                    className="px-3.5 py-2 rounded-xl bg-[var(--accent)] text-white text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Cloud className="w-3.5 h-3.5" />
                    Open Google Drive Vault
                  </button>
                )}
                {onGoogleSignOut && (
                  <button
                    onClick={onGoogleSignOut}
                    className="px-3 py-2 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-xs font-medium flex items-center gap-1.5"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign out
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="text-xs text-[var(--text-secondary)]">
                {googleUser
                  ? `Session paused for ${googleUser.email}. Reconnect to upload or browse Drive.`
                  : 'Connect your Google account to back up and access notebooks on Google Drive.'}
              </div>
              {onGoogleSignIn && (
                <GoogleSignInButton
                  onClick={onGoogleSignIn}
                  loading={signingInGoogle}
                  label={googleUser ? 'Reconnect Google Drive' : 'Sign in with Google'}
                />
              )}
            </>
          )}
        </div>
        {googleAuthError && (
          <div className="px-3.5 py-2.5 rounded-xl bg-[var(--danger)]/10 border border-[var(--danger)]/30 text-xs text-[var(--danger)]">
            {googleAuthError}
          </div>
        )}
      </section>

      {/* 3C. INSTALL APP (PWA) */}
      <section className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <BrandLogo size={42} className="rounded-2xl" />
          <div className="min-w-0">
            <h2 className="font-display font-semibold text-base">Install PRATIK&apos;S INK App</h2>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Install as a standalone offline app on Android tablets, iPad, iPhone, or desktop.
            </p>
          </div>
        </div>
        <PWAInstallButton
          showAlwaysInSettings
          onInstalled={() => onNotify("PRATIK'S INK installed on your device.")}
        />
      </section>

      {/* 4. STORAGE & BACKUP */}
      <section className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-semibold text-base">Storage &amp; Backup</h2>
          <span className="font-mono-tech text-xs text-[var(--text-secondary)] flex items-center gap-1.5">
            <HardDrive className="w-3.5 h-3.5 text-[var(--accent)]" />
            {formatMB(storageInfo.usedBytes)} used
          </span>
        </div>

        <div className="h-2 rounded-full bg-[var(--bg-main)] overflow-hidden">
          <div
            className="h-full bg-[var(--accent)]"
            style={{
              width: `${Math.max(2, Math.min(100, (storageInfo.usedBytes / storageInfo.quotaBytes) * 100))}%`,
            }}
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            onClick={handleExportAll}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--accent)] text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] flex items-center gap-2"
          >
            <Download className="w-3.5 h-3.5" />
            Export Complete Backup
          </button>

          <button
            onClick={() => restoreInputRef.current?.click()}
            className="px-4 py-2 rounded-xl text-xs font-medium bg-[var(--bg-main)] border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] flex items-center gap-2"
          >
            <Upload className="w-3.5 h-3.5" />
            Restore Backup
          </button>
          <input
            ref={restoreInputRef}
            type="file"
            accept=".json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleRestoreFile(f);
            }}
          />

          {trashedCount > 0 && (
            <button
              onClick={onEmptyTrash}
              className="px-4 py-2 rounded-xl text-xs font-medium text-[var(--danger)] border border-[var(--danger)]/30 hover:bg-[var(--danger)]/10 flex items-center gap-2"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Empty Trash ({trashedCount})
            </button>
          )}
        </div>
      </section>

      {/* 5. PROFILE */}
      <section className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-5 space-y-4">
        <h2 className="font-display font-semibold text-base">Application &amp; Profile</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="space-y-1.5">
            <span className="text-xs text-[var(--text-secondary)]">Display Name</span>
            <input
              type="text"
              value={settings.userName}
              onChange={(e) => onUpdateSettings({ ...settings, userName: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] text-xs"
            />
          </label>
          <label className="space-y-1.5">
            <span className="text-xs text-[var(--text-secondary)]">Language</span>
            <select
              value={settings.language}
              onChange={(e) => onUpdateSettings({ ...settings, language: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] text-xs"
            >
              <option>English (India)</option>
              <option>English (US)</option>
              <option>English (UK)</option>
            </select>
          </label>
        </div>
      </section>
    </div>
  );
};
