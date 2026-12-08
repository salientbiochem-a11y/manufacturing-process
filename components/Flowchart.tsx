// SVG process flowchart built from the AI-researched node list (ISO 5807-style symbols).
// It is always labelled illustrative unless a verified source is attached.

export type FlowNode = { id?: string; label?: string; kind?: string; note?: string; provenance?: string };

const W = 250;
const H = 70;
const GAP_Y = 34;
const GAP_X = 70;
const PER_COL = 8;
const PAD = 24;

const COLORS: Record<string, { fill: string; stroke: string }> = {
  start_end: { fill: '#13315c', stroke: '#0b2545' },
  operation: { fill: '#e8f0fb', stroke: '#1d5fa8' },
  inspection: { fill: '#e3f4ea', stroke: '#1f7a4d' },
  storage: { fill: '#f1ecfa', stroke: '#6b4fa3' },
  decision: { fill: '#fdf3dc', stroke: '#b26a00' },
  safety_control: { fill: '#fbe4e2', stroke: '#b3261e' },
  transport: { fill: '#eef1f5', stroke: '#5b6675' },
};

function wrap(text: string, max = 28): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > max) {
      if (cur) lines.push(cur);
      cur = w;
    } else {
      cur = (cur + ' ' + w).trim();
    }
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 3);
}

function Shape({ kind, x, y }: { kind: string; x: number; y: number }) {
  const c = COLORS[kind] ?? COLORS.operation;
  const common = { fill: c.fill, stroke: c.stroke, strokeWidth: 1.6 };
  switch (kind) {
    case 'start_end':
      return <rect x={x} y={y} width={W} height={H} rx={H / 2} {...common} />;
    case 'decision':
      return <polygon points={`${x + W / 2},${y} ${x + W},${y + H / 2} ${x + W / 2},${y + H} ${x},${y + H / 2}`} {...common} />;
    case 'inspection':
      return (
        <>
          <rect x={x} y={y} width={W} height={H} rx={8} {...common} />
          <rect x={x + 5} y={y + 5} width={W - 10} height={H - 10} rx={5} fill="none" stroke={c.stroke} strokeWidth={1} />
        </>
      );
    case 'storage':
      return <polygon points={`${x + 18},${y} ${x + W - 18},${y} ${x + W},${y + H} ${x},${y + H}`} {...common} />;
    case 'safety_control':
      return (
        <polygon
          points={`${x + 16},${y} ${x + W - 16},${y} ${x + W},${y + 16} ${x + W},${y + H - 16} ${x + W - 16},${y + H} ${x + 16},${y + H} ${x},${y + H - 16} ${x},${y + 16}`}
          {...common}
        />
      );
    case 'transport':
      return <polygon points={`${x},${y} ${x + W - 22},${y} ${x + W},${y + H / 2} ${x + W - 22},${y + H} ${x},${y + H}`} {...common} />;
    default:
      return <rect x={x} y={y} width={W} height={H} rx={4} {...common} />;
  }
}

const LEGEND: [string, string][] = [
  ['start_end', 'Start / end'],
  ['operation', 'Operation'],
  ['inspection', 'Inspection / QC'],
  ['storage', 'Storage'],
  ['decision', 'Decision'],
  ['safety_control', 'Safety control'],
  ['transport', 'Transfer'],
];

export default function Flowchart({ nodes }: { nodes: FlowNode[] }) {
  const list = nodes.slice(0, 40);
  if (list.length === 0) return null;

  const cols = Math.ceil(list.length / PER_COL);
  const rowsInCol = Math.min(PER_COL, list.length);
  const width = PAD * 2 + cols * W + (cols - 1) * GAP_X;
  const height = PAD * 2 + rowsInCol * H + (rowsInCol - 1) * GAP_Y + 8;

  const pos = list.map((_, i) => {
    const col = Math.floor(i / PER_COL);
    const row = i % PER_COL;
    return { x: PAD + col * (W + GAP_X), y: PAD + row * (H + GAP_Y), col, row };
  });

  return (
    <div className="flow-wrap">
      <svg viewBox={`0 0 ${width} ${height}`} width={width} role="img" aria-label="Manufacturing process flowchart" style={{ maxWidth: 'none' }}>
        <defs>
          <marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" fill="#5b6675" />
          </marker>
        </defs>
        {list.slice(1).map((_, idx) => {
          const a = pos[idx];
          const b = pos[idx + 1];
          if (a.col === b.col) {
            return (
              <line key={`e${idx}`} x1={a.x + W / 2} y1={a.y + H} x2={b.x + W / 2} y2={b.y} stroke="#5b6675" strokeWidth={1.6} markerEnd="url(#arr)" />
            );
          }
          const x1 = a.x + W / 2;
          const y1 = a.y + H;
          const x2 = b.x + W / 2;
          const y2 = b.y;
          const midY = height - PAD / 2;
          return (
            <path
              key={`e${idx}`}
              d={`M ${x1} ${y1} L ${x1} ${midY} L ${x2} ${midY} L ${x2} ${y2 - 10} L ${x2} ${y2}`}
              fill="none"
              stroke="#5b6675"
              strokeWidth={1.6}
              markerEnd="url(#arr)"
            />
          );
        })}
        {list.map((n, i) => {
          const kind = n.kind && COLORS[n.kind] ? n.kind : 'operation';
          const p = pos[i];
          const lines = wrap(String(n.label ?? ''));
          const textColor = kind === 'start_end' ? '#ffffff' : '#1a2433';
          const startY = p.y + H / 2 - ((lines.length - 1) * 8) + 4;
          return (
            <g key={i}>
              <Shape kind={kind} x={p.x} y={p.y} />
              {lines.map((ln, li) => (
                <text key={li} x={p.x + W / 2} y={startY + li * 16} textAnchor="middle" fontSize="12.5" fontFamily="system-ui, sans-serif" fill={textColor}>
                  {ln}
                </text>
              ))}
              <text x={p.x + 6} y={p.y - 4} fontSize="10" fill="#5b6675" fontFamily="system-ui, sans-serif">
                {i + 1}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="legend">
        {LEGEND.map(([k, text]) => (
          <span key={k} className="legend-item">
            <i style={{ background: COLORS[k].fill, borderColor: COLORS[k].stroke }} />
            {text}
          </span>
        ))}
      </div>
    </div>
  );
}
