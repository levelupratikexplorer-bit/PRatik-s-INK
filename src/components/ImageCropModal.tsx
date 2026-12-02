import React, { useEffect, useRef, useState } from 'react';
import { Check, Crop, RotateCw, Upload, X } from 'lucide-react';

interface ImageCropModalProps {
  open: boolean;
  onClose: () => void;
  onInsert: (dataUrl: string, width: number, height: number) => void;
}

export const ImageCropModal: React.FC<ImageCropModalProps> = ({ open, onClose, onInsert }) => {
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [rotation, setRotation] = useState(0);
  const [cropMargin, setCropMargin] = useState({ top: 0, right: 0, bottom: 0, left: 0 });
  const [naturalSize, setNaturalSize] = useState({ w: 0, h: 0 });
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setSourceUrl(null);
      setRotation(0);
      setCropMargin({ top: 0, right: 0, bottom: 0, left: 0 });
    }
  }, [open]);

  if (!open) return null;

  const handleFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const url = reader.result as string;
      const img = new Image();
      img.onload = () => {
        setNaturalSize({ w: img.width, h: img.height });
        setSourceUrl(url);
      };
      img.src = url;
    };
    reader.readAsDataURL(file);
  };

  const handleConfirm = () => {
    if (!sourceUrl) return;
    const img = new Image();
    img.onload = () => {
      // First rotate onto temp canvas
      const rotRad = (rotation * Math.PI) / 180;
      const isRightAngle = rotation % 180 !== 0;
      const rotW = isRightAngle ? img.height : img.width;
      const rotH = isRightAngle ? img.width : img.height;

      const rotCanvas = document.createElement('canvas');
      rotCanvas.width = rotW;
      rotCanvas.height = rotH;
      const rCtx = rotCanvas.getContext('2d');
      if (!rCtx) return;

      rCtx.translate(rotW / 2, rotH / 2);
      rCtx.rotate(rotRad);
      rCtx.drawImage(img, -img.width / 2, -img.height / 2);

      // Apply percentage crop
      const sx = Math.round((cropMargin.left / 100) * rotW);
      const sy = Math.round((cropMargin.top / 100) * rotH);
      const sw = Math.max(40, Math.round(rotW * (1 - (cropMargin.left + cropMargin.right) / 100)));
      const sh = Math.max(40, Math.round(rotH * (1 - (cropMargin.top + cropMargin.bottom) / 100)));

      // Clamp max export dimension to keep IndexedDB fast
      const maxDim = 1200;
      const scale = Math.min(1, maxDim / Math.max(sw, sh));
      const outW = Math.round(sw * scale);
      const outH = Math.round(sh * scale);

      const outCanvas = document.createElement('canvas');
      outCanvas.width = outW;
      outCanvas.height = outH;
      const oCtx = outCanvas.getContext('2d');
      if (!oCtx) return;

      oCtx.drawImage(rotCanvas, sx, sy, sw, sh, 0, 0, outW, outH);
      const resultUrl = outCanvas.toDataURL('image/png');

      // Fit comfortably on notebook page (max 380px wide)
      const displayScale = Math.min(1, 380 / outW);
      onInsert(resultUrl, Math.round(outW * displayScale), Math.round(outH * displayScale));
      onClose();
    };
    img.src = sourceUrl;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-2xl rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-2.5">
            <Crop className="w-4 h-4 text-[var(--accent)]" />
            <h3 className="font-display font-semibold text-base">Insert & Edit Image</h3>
          </div>
          <button
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {!sourceUrl ? (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files?.[0];
                if (file && file.type.startsWith('image/')) handleFile(file);
              }}
              className="border border-dashed border-[var(--border-subtle)] rounded-xl bg-[var(--bg-main)] py-14 px-6 flex flex-col items-center justify-center text-center gap-3"
            >
              <div className="w-12 h-12 rounded-xl bg-[var(--bg-elevated)] flex items-center justify-center text-[var(--accent)]">
                <Upload className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  Select a photograph, diagram, or screenshot
                </p>
                <p className="text-xs text-[var(--text-secondary)] mt-1">
                  PNG, JPEG, or WebP · Placed as an independent movable object
                </p>
              </div>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="mt-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] ink-transition"
              >
                Choose Image
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFile(file);
                }}
              />
            </div>
          ) : (
            <div className="space-y-4">
              <div className="relative bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-lg h-72 flex items-center justify-center overflow-hidden p-4">
                <div className="relative max-h-full max-w-full flex items-center justify-center">
                  <img
                    src={sourceUrl}
                    alt="Selected media preview"
                    className="max-h-60 max-w-full object-contain rounded"
                    style={{
                      transform: `rotate(${rotation}deg)`,
                      clipPath: `inset(${cropMargin.top}% ${cropMargin.right}% ${cropMargin.bottom}% ${cropMargin.left}%)`,
                    }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {(['top', 'right', 'bottom', 'left'] as const).map((edge) => (
                  <label key={edge} className="block space-y-1">
                    <span className="flex justify-between text-xs text-[var(--text-secondary)] capitalize">
                      <span>Crop {edge}</span>
                      <span className="font-mono-tech">{cropMargin[edge]}%</span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={35}
                      value={cropMargin[edge]}
                      onChange={(e) =>
                        setCropMargin((prev) => ({ ...prev, [edge]: Number(e.target.value) }))
                      }
                      className="w-full accent-[var(--accent)]"
                    />
                  </label>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setRotation((r) => (r + 90) % 360)}
                    className="px-3 py-2 rounded-lg text-xs font-medium bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)] flex items-center gap-1.5"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    Rotate 90° ({rotation}°)
                  </button>
                  <button
                    onClick={() => {
                      setCropMargin({ top: 0, right: 0, bottom: 0, left: 0 });
                      setRotation(0);
                    }}
                    className="px-3 py-2 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    Reset
                  </button>
                </div>
                <span className="font-mono-tech text-xs text-[var(--text-secondary)]">
                  {naturalSize.w} × {naturalSize.h}px
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 px-5 py-4 border-t border-[var(--border-subtle)] bg-[var(--bg-main)]">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
          >
            Cancel
          </button>
          <button
            disabled={!sourceUrl}
            onClick={handleConfirm}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-40 flex items-center gap-1.5"
          >
            <Check className="w-3.5 h-3.5" />
            Insert onto Page
          </button>
        </div>
      </div>
    </div>
  );
};
