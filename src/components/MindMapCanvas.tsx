import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  Download,
  FileText,
  GitBranch,
  LayoutGrid,
  Palette,
  Plus,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  InkDocument,
  MindMapData,
  MindMapEdge,
  MindMapNode,
} from '../types/ink';

interface MindMapCanvasProps {
  doc: InkDocument;
  onUpdateDoc: (updated: InkDocument) => void;
  onBack?: () => void;
  onConvertToNotebook?: (doc: InkDocument) => void;
  onNotify: (msg: string) => void;
  embedded?: boolean;
}

const NODE_COLORS = [
  { bg: '#4F6EF7', fg: '#FFFFFF', label: 'Indigo' },
  { bg: '#EDE9FE', fg: '#3B0764', label: 'Lavender' },
  { bg: '#DCFCE7', fg: '#14532D', label: 'Mint' },
  { bg: '#FEF3C7', fg: '#78350F', label: 'Amber' },
  { bg: '#E0F2FE', fg: '#0C4A6E', label: 'Sky' },
  { bg: '#FFE4E6', fg: '#881337', label: 'Rose' },
  { bg: '#1E293B', fg: '#F8FAFC', label: 'Slate' },
];

export const MindMapCanvas: React.FC<MindMapCanvasProps> = ({
  doc,
  onUpdateDoc,
  onBack,
  onConvertToNotebook,
  onNotify,
  embedded = false,
}) => {
  const data: MindMapData = useMemo(
    () =>
      doc.mindMapData || {
        nodes: [
          {
            id: 'n-root',
            x: 420,
            y: 260,
            text: doc.title || 'Central Topic',
            parentId: null,
            color: '#4F6EF7',
            textColor: '#FFFFFF',
            shape: 'pill',
          },
        ],
        edges: [],
      },
    [doc.mindMapData, doc.title]
  );

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(data.nodes[0]?.id || null);
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
  const [edgeStyle, setEdgeStyle] = useState<MindMapEdge['style']>('curved');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [titleInput, setTitleInput] = useState(doc.title);

  const dragNodeRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const panDragRef = useRef<{ startX: number; startY: number; origPanX: number; origPanY: number } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const commitMindMap = (nextData: MindMapData) => {
    onUpdateDoc({
      ...doc,
      mindMapData: nextData,
      updatedAt: Date.now(),
    });
  };

  // Determine hidden node IDs (descendants of collapsed nodes)
  const hiddenIds = useMemo(() => {
    const hidden = new Set<string>();
    const childrenOf = new Map<string, string[]>();
    data.nodes.forEach((n) => {
      if (n.parentId) {
        const list = childrenOf.get(n.parentId) || [];
        list.push(n.id);
        childrenOf.set(n.parentId, list);
      }
    });
    const walkHide = (id: string) => {
      const kids = childrenOf.get(id) || [];
      for (const k of kids) {
        hidden.add(k);
        walkHide(k);
      }
    };
    data.nodes.forEach((n) => {
      if (n.collapsed) walkHide(n.id);
    });
    return hidden;
  }, [data.nodes]);

  const visibleNodes = useMemo(
    () => data.nodes.filter((n) => !hiddenIds.has(n.id)),
    [data.nodes, hiddenIds]
  );
  const visibleEdges = useMemo(
    () => data.edges.filter((e) => !hiddenIds.has(e.fromId) && !hiddenIds.has(e.toId)),
    [data.edges, hiddenIds]
  );

  const selectedNode = data.nodes.find((n) => n.id === selectedNodeId) || null;

  const handleAddChildNode = (parentId: string | null) => {
    const parent = parentId ? data.nodes.find((n) => n.id === parentId) : data.nodes[0];
    const siblingCount = data.nodes.filter((n) => n.parentId === (parent?.id || null)).length;
    const angle = (siblingCount * 0.9 - 1.2) + (parent?.x && parent.x < 420 ? Math.PI : 0);
    const radius = 210;
    const nx = parent ? Math.round(parent.x + Math.cos(angle) * radius) : 420;
    const ny = parent ? Math.round(parent.y + Math.sin(angle) * (radius * 0.72)) : 260;

    const palette = NODE_COLORS[(data.nodes.length % (NODE_COLORS.length - 1)) + 1];
    const newNode: MindMapNode = {
      id: `n-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      x: nx,
      y: ny,
      text: 'New Branch',
      parentId: parent?.id || null,
      color: palette.bg,
      textColor: palette.fg,
      shape: 'rounded',
    };
    const nextEdges: MindMapEdge[] = parent
      ? [
          ...data.edges,
          {
            id: `e-${Date.now()}`,
            fromId: parent.id,
            toId: newNode.id,
            style: edgeStyle,
            arrow: true,
          },
        ]
      : data.edges;

    commitMindMap({
      nodes: [...data.nodes, newNode],
      edges: nextEdges,
    });
    setSelectedNodeId(newNode.id);
    setEditingNodeId(newNode.id);
  };

  const handleDeleteNode = (nodeId: string) => {
    const target = data.nodes.find((n) => n.id === nodeId);
    if (!target || target.parentId === null) {
      onNotify('Central root node cannot be removed.');
      return;
    }
    const toRemove = new Set<string>([nodeId]);
    let added = true;
    while (added) {
      added = false;
      for (const n of data.nodes) {
        if (n.parentId && toRemove.has(n.parentId) && !toRemove.has(n.id)) {
          toRemove.add(n.id);
          added = true;
        }
      }
    }
    commitMindMap({
      nodes: data.nodes.filter((n) => !toRemove.has(n.id)),
      edges: data.edges.filter((e) => !toRemove.has(e.fromId) && !toRemove.has(e.toId)),
    });
    setSelectedNodeId(target.parentId);
  };

  const handleAutoLayout = () => {
    const root = data.nodes.find((n) => n.parentId === null) || data.nodes[0];
    if (!root) return;
    const childrenMap = new Map<string, MindMapNode[]>();
    data.nodes.forEach((n) => {
      if (n.parentId) {
        const list = childrenMap.get(n.parentId) || [];
        list.push(n);
        childrenMap.set(n.parentId, list);
      }
    });

    const positioned = new Map<string, { x: number; y: number }>();
    positioned.set(root.id, { x: 460, y: 300 });

    const rootKids = childrenMap.get(root.id) || [];
    const layoutSubtree = (node: MindMapNode, depth: number, dir: 1 | -1, yStart: number, ySpan: number) => {
      const kids = childrenMap.get(node.id) || [];
      if (kids.length === 0) return;
      const stepY = ySpan / kids.length;
      kids.forEach((k, idx) => {
        const cy = yStart + stepY * (idx + 0.5);
        const cx = 460 + dir * depth * 230;
        positioned.set(k.id, { x: Math.round(cx), y: Math.round(cy) });
        layoutSubtree(k, depth + 1, dir, yStart + stepY * idx, stepY);
      });
    };

    const leftKids = rootKids.filter((_, i) => i % 2 === 1);
    const rightKids = rootKids.filter((_, i) => i % 2 === 0);

    rightKids.forEach((rk, i) => {
      const slice = 520 / Math.max(1, rightKids.length);
      const y = 60 + slice * (i + 0.5);
      positioned.set(rk.id, { x: 700, y: Math.round(y) });
      layoutSubtree(rk, 2, 1, 60 + slice * i, slice);
    });
    leftKids.forEach((lk, i) => {
      const slice = 520 / Math.max(1, leftKids.length);
      const y = 60 + slice * (i + 0.5);
      positioned.set(lk.id, { x: 220, y: Math.round(y) });
      layoutSubtree(lk, 2, -1, 60 + slice * i, slice);
    });

    commitMindMap({
      ...data,
      nodes: data.nodes.map((n) => ({
        ...n,
        x: positioned.get(n.id)?.x ?? n.x,
        y: positioned.get(n.id)?.y ?? n.y,
      })),
    });
    onNotify('Applied balanced branch layout.');
  };

  const handleExportSvgPng = () => {
    const svg = svgRef.current;
    if (!svg) return;
    const xml = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(doc.title || 'mindmap').replace(/[^a-z0-9-_ ]/gi, '')}.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotify('Exported Mind Map SVG.');
  };

  const computeEdgePath = (from: MindMapNode, to: MindMapNode, style: MindMapEdge['style']) => {
    if (style === 'straight') {
      return `M ${from.x} ${from.y} L ${to.x} ${to.y}`;
    }
    if (style === 'elbow') {
      const midX = (from.x + to.x) / 2;
      return `M ${from.x} ${from.y} L ${midX} ${from.y} L ${midX} ${to.y} L ${to.x} ${to.y}`;
    }
    const dx = (to.x - from.x) * 0.5;
    return `M ${from.x} ${from.y} C ${from.x + dx} ${from.y}, ${to.x - dx} ${to.y}, ${to.x} ${to.y}`;
  };

  return (
    <div className={`${embedded ? 'h-full' : 'fixed inset-0 z-30'} flex flex-col bg-[var(--bg-main)] text-[var(--text-primary)]`}>
      {/* FLOATING / CLEAN TOP BAR */}
      <header className="h-14 px-3 sm:px-4 border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {onBack && (
            <button
              onClick={onBack}
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg hover:bg-[var(--bg-elevated)]"
              aria-label="Back"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <GitBranch className="w-4 h-4 text-[var(--accent)] shrink-0" />
          <input
            type="text"
            value={titleInput}
            onChange={(e) => setTitleInput(e.target.value)}
            onBlur={() => {
              const trimmed = titleInput.trim() || 'Untitled Mind Map';
              if (trimmed !== doc.title) onUpdateDoc({ ...doc, title: trimmed, updatedAt: Date.now() });
            }}
            className="font-display font-semibold text-sm bg-transparent border border-transparent focus:border-[var(--border-subtle)] rounded px-2 py-1 truncate max-w-[220px] focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1.5 shrink-0 overflow-x-auto">
          <button
            onClick={() => handleAddChildNode(selectedNodeId)}
            className="px-3 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Branch
          </button>

          <button
            onClick={handleAutoLayout}
            className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)] text-xs flex items-center gap-1.5 whitespace-nowrap"
          >
            <LayoutGrid className="w-3.5 h-3.5 text-[var(--accent)]" />
            Auto Layout
          </button>

          <select
            value={edgeStyle}
            onChange={(e) => {
              const next = e.target.value as MindMapEdge['style'];
              setEdgeStyle(next);
              commitMindMap({
                ...data,
                edges: data.edges.map((edge) => ({ ...edge, style: next })),
              });
            }}
            className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs"
            aria-label="Connector style"
          >
            <option value="curved">Curved Lines</option>
            <option value="elbow">Elbow Connectors</option>
            <option value="straight">Straight Lines</option>
          </select>

          {onConvertToNotebook && (
            <button
              onClick={() => onConvertToNotebook(doc)}
              className="hidden sm:flex px-2.5 py-1.5 rounded-lg bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)] text-xs items-center gap-1.5 whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5 text-[var(--accent)]" />
              To Notebook
            </button>
          )}

          <button
            onClick={handleExportSvgPng}
            className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)] text-xs flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export
          </button>
        </div>
      </header>

      {/* INTERACTIVE INFINITE MIND MAP CANVAS */}
      <div
        className="relative flex-1 overflow-hidden select-none"
        style={{
          backgroundImage: 'radial-gradient(var(--border-subtle) 1px, transparent 1px)',
          backgroundSize: `${24 * zoom}px ${24 * zoom}px`,
        }}
        onPointerDown={(e) => {
          if (e.target === e.currentTarget || (e.target as HTMLElement).tagName === 'svg') {
            setSelectedNodeId(null);
            setEditingNodeId(null);
            panDragRef.current = {
              startX: e.clientX,
              startY: e.clientY,
              origPanX: pan.x,
              origPanY: pan.y,
            };
          }
        }}
        onPointerMove={(e) => {
          if (dragNodeRef.current) {
            const dx = (e.clientX - dragNodeRef.current.startX) / zoom;
            const dy = (e.clientY - dragNodeRef.current.startY) / zoom;
            const id = dragNodeRef.current.id;
            const nx = Math.round(dragNodeRef.current.origX + dx);
            const ny = Math.round(dragNodeRef.current.origY + dy);
            onUpdateDoc({
              ...doc,
              mindMapData: {
                ...data,
                nodes: data.nodes.map((n) => (n.id === id ? { ...n, x: nx, y: ny } : n)),
              },
            });
          } else if (panDragRef.current) {
            setPan({
              x: panDragRef.current.origPanX + (e.clientX - panDragRef.current.startX),
              y: panDragRef.current.origPanY + (e.clientY - panDragRef.current.startY),
            });
          }
        }}
        onPointerUp={() => {
          dragNodeRef.current = null;
          panDragRef.current = null;
        }}
      >
        <div
          className="w-full h-full relative"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: '0 0',
          }}
        >
          <svg
            ref={svgRef}
            className="absolute inset-0 w-[2600px] h-[1800px] pointer-events-none overflow-visible"
          >
            <defs>
              <marker id="mm-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                <path d="M 0 1 L 7 4 L 0 7 z" fill="#64748B" />
              </marker>
            </defs>
            {visibleEdges.map((edge) => {
              const from = data.nodes.find((n) => n.id === edge.fromId);
              const to = data.nodes.find((n) => n.id === edge.toId);
              if (!from || !to) return null;
              return (
                <path
                  key={edge.id}
                  d={computeEdgePath(from, to, edge.style || edgeStyle)}
                  fill="none"
                  stroke="#64748B"
                  strokeOpacity="0.65"
                  strokeWidth={2.25}
                  strokeDasharray={edge.dashed ? '6 4' : undefined}
                  markerEnd={edge.arrow ? 'url(#mm-arrow)' : undefined}
                />
              );
            })}
          </svg>

          {visibleNodes.map((node) => {
            const isSelected = selectedNodeId === node.id;
            const isEditing = editingNodeId === node.id;
            const hasChildren = data.nodes.some((n) => n.parentId === node.id);
            const radiusClass =
              node.shape === 'pill'
                ? 'rounded-full'
                : node.shape === 'rect'
                  ? 'rounded-md'
                  : 'rounded-xl';

            return (
              <div
                key={node.id}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setSelectedNodeId(node.id);
                  dragNodeRef.current = {
                    id: node.id,
                    startX: e.clientX,
                    startY: e.clientY,
                    origX: node.x,
                    origY: node.y,
                  };
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  setEditingNodeId(node.id);
                }}
                style={{
                  left: node.x,
                  top: node.y,
                  transform: 'translate(-50%, -50%)',
                  backgroundColor: node.color,
                  color: node.textColor,
                }}
                className={`absolute min-w-[140px] max-w-[230px] px-4 py-2.5 shadow-md border-2 cursor-grab active:cursor-grabbing ${radiusClass} ${
                  isSelected ? 'border-[var(--accent)] ring-4 ring-[var(--accent-soft)]' : 'border-black/10'
                }`}
              >
                {isEditing ? (
                  <input
                    type="text"
                    autoFocus
                    value={node.text}
                    onChange={(e) => {
                      const val = e.target.value;
                      commitMindMap({
                        ...data,
                        nodes: data.nodes.map((n) => (n.id === node.id ? { ...n, text: val } : n)),
                      });
                    }}
                    onBlur={() => setEditingNodeId(null)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') setEditingNodeId(null);
                    }}
                    className="w-full bg-transparent text-xs font-semibold text-center focus:outline-none"
                  />
                ) : (
                  <div className="text-xs font-semibold text-center leading-snug break-words">
                    {node.text || 'Topic'}
                  </div>
                )}

                {hasChildren && (
                  <button
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      commitMindMap({
                        ...data,
                        nodes: data.nodes.map((n) =>
                          n.id === node.id ? { ...n, collapsed: !n.collapsed } : n
                        ),
                      });
                    }}
                    title={node.collapsed ? 'Expand sub-branches' : 'Collapse sub-branches'}
                    className="absolute -bottom-3 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] flex items-center justify-center shadow"
                  >
                    {node.collapsed ? (
                      <ChevronRight className="w-3 h-3" />
                    ) : (
                      <ChevronDown className="w-3 h-3" />
                    )}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* FLOATING CONTEXTUAL NODE INSPECTOR */}
        {selectedNode && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 px-3 py-2 rounded-full bg-[var(--bg-secondary)]/95 backdrop-blur border border-[var(--border-subtle)] shadow-xl flex items-center gap-2">
            <button
              onClick={() => handleAddChildNode(selectedNode.id)}
              className="px-2.5 py-1 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-medium flex items-center gap-1 whitespace-nowrap"
            >
              <Plus className="w-3 h-3" /> Child
            </button>
            <div className="flex items-center gap-1">
              <Palette className="w-3.5 h-3.5 text-[var(--text-secondary)] mr-0.5" />
              {NODE_COLORS.map((nc) => (
                <button
                  key={nc.label}
                  onClick={() =>
                    commitMindMap({
                      ...data,
                      nodes: data.nodes.map((n) =>
                        n.id === selectedNode.id ? { ...n, color: nc.bg, textColor: nc.fg } : n
                      ),
                    })
                  }
                  style={{ backgroundColor: nc.bg }}
                  className="w-4 h-4 rounded-full border border-black/20"
                  title={nc.label}
                />
              ))}
            </div>
            <select
              value={selectedNode.shape}
              onChange={(e) =>
                commitMindMap({
                  ...data,
                  nodes: data.nodes.map((n) =>
                    n.id === selectedNode.id
                      ? { ...n, shape: e.target.value as MindMapNode['shape'] }
                      : n
                  ),
                })
              }
              className="px-2 py-1 rounded-full bg-[var(--bg-elevated)] text-xs"
            >
              <option value="rounded">Rounded</option>
              <option value="pill">Pill</option>
              <option value="rect">Box</option>
            </select>
            {selectedNode.parentId !== null && (
              <button
                onClick={() => handleDeleteNode(selectedNode.id)}
                className="p-1.5 rounded-full text-[var(--danger)] hover:bg-[var(--bg-elevated)]"
                title="Delete node"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* ZOOM CONTROLS */}
        <div className="absolute bottom-4 right-4 z-20 flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[var(--bg-secondary)]/95 backdrop-blur border border-[var(--border-subtle)] shadow-lg">
          <button
            onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.1).toFixed(2))))}
            className="p-1.5 rounded-full hover:bg-[var(--bg-elevated)]"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono-tech text-xs px-1">{Math.round(zoom * 100)}%</span>
          <button
            onClick={() => setZoom((z) => Math.min(2.0, Number((z + 0.1).toFixed(2))))}
            className="p-1.5 rounded-full hover:bg-[var(--bg-elevated)]"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
