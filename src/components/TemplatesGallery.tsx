import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import {
  TEMPLATE_CATALOG,
  TemplateCatalogItem,
  drawPaperTemplate,
} from '../lib/paperTemplates';

interface TemplatesGalleryProps {
  onUseTemplate: (item: TemplateCatalogItem) => void;
}

export const TemplatesGallery: React.FC<TemplatesGalleryProps> = ({ onUseTemplate }) => {
  const categories = useMemo(
    () => ['All', ...Array.from(new Set(TEMPLATE_CATALOG.map((t) => t.category)))],
    []
  );
  const [category, setCategory] = useState<string>('All');

  const items =
    category === 'All'
      ? TEMPLATE_CATALOG
      : TEMPLATE_CATALOG.filter((t) => t.category === category);

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight">
            Templates Gallery
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            {TEMPLATE_CATALOG.length} study sheets, engineering grids, music staves, and planners calibrated for stylus workflows.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setCategory(cat)}
            className={`px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 ink-transition ${
              category === cat
                ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                : 'bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {items.map((item) => (
          <div
            key={item.id}
            className="group rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] overflow-hidden flex flex-col"
          >
            <div className="p-3 bg-[var(--bg-main)] border-b border-[var(--border-subtle)]">
              <TemplateCanvasPreview item={item} />
            </div>

            <div className="p-4 flex-1 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)] mb-1">
                  <span>{item.category}</span>
                  <span className="font-mono-tech">{item.formatLabel}</span>
                </div>
                <h3 className="font-display font-semibold text-sm text-[var(--text-primary)]">
                  {item.title}
                </h3>
                <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                  {item.description}
                </p>
              </div>

              <button
                onClick={() => onUseTemplate(item)}
                className="w-full py-2 px-3 rounded-xl bg-[var(--bg-elevated)] hover:bg-[var(--accent)] hover:text-[var(--accent-fg)] text-xs font-semibold flex items-center justify-center gap-1.5 ink-transition"
              >
                Use Template
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const TemplateCanvasPreview: React.FC<{ item: TemplateCatalogItem }> = ({ item }) => {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = 320;
    const h = 210;
    canvas.width = w;
    canvas.height = h;
    ctx.save();
    ctx.scale(0.4, 0.4);
    drawPaperTemplate(ctx, 800, 525, {
      template: item.id,
      backgroundColor: item.defaultBg,
      lineColor: item.defaultLineColor,
      lineSpacing: item.defaultSpacing,
      lineOpacity: 0.78,
      size: item.defaultSize,
      orientation: item.defaultOrientation,
    });
    ctx.restore();
  }, [item]);

  return (
    <canvas
      ref={ref}
      className="w-full h-36 object-cover rounded-xl border border-[var(--border-subtle)]"
    />
  );
};
