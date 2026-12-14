import { useMemo, useState } from 'react';
import type { Targets } from '../data/birdTargets';
import { NUTRIENT_KEYS, NUTRIENTS, type NutrientKey } from '../data/nutrients';
import { buildTwoVarLP } from '../lib/formulate';
import { solveGraphical, type Line2, type Point } from '../lib/graphical';
import { solve } from '../lib/simplex';
import type { Action, AppState } from '../state/useAppState';
import { PlayerControls, useStepPlayer } from './StepPlayer';
import { Card, fmtNum } from './ui';

// Categorical palette in fixed order: colour follows the nutrient, never its rank.
const NUTRIENT_COLOR: Record<NutrientKey, string> = {
  me: '#2a78d6',
  cp: '#eb6834',
  ca: '#1baf7a',
  avp: '#eda100',
  lys: '#e87ba4',
  met: '#008300',
  cf: '#6250d6',
  na: '#e34948',
};
const NEUTRAL = '#78716c';

const nutrientOf = (line: Line2): NutrientKey | null =>
  line.group === 'nutrient' ? NUTRIENT_KEYS.find((k) => line.label.startsWith(NUTRIENTS[k].short + ' ')) ?? null : null;

const lineColor = (line: Line2) => {
  const k = nutrientOf(line);
  return k ? NUTRIENT_COLOR[k] : NEUTRAL;
};

const W = 520, H = 460, P = { l: 52, r: 16, t: 16, b: 44 };

interface Domain { x0: number; x1: number; y0: number; y1: number }

const scales = (d: Domain) => ({
  sx: (v: number) => P.l + ((v - d.x0) / (d.x1 - d.x0)) * (W - P.l - P.r),
  sy: (v: number) => H - P.b - ((v - d.y0) / (d.y1 - d.y0)) * (H - P.t - P.b),
});

/** Evenly spaced "nice" tick values covering [lo, hi]. */
const ticks = (lo: number, hi: number) => {
  const step = [0.005, 0.01, 0.02, 0.05, 0.1, 0.2].find((s) => (hi - lo) / s <= 6) ?? 0.2;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + 1e-9; v += step) out.push(+v.toFixed(4));
  return out;
};

/** Bounding box of the feasible corners with some padding, clamped to the unit square. */
function zoomDomain(vs: Point[]): Domain {
  const pad = (lo: number, hi: number) => {
    const span = Math.max(hi - lo, 0.04);
    const mid = (lo + hi) / 2;
    const a = Math.max(0, mid - span * 0.9);
    return [a, Math.min(1, a + span * 1.8)];
  };
  const [x0, x1] = pad(Math.min(...vs.map((v) => v.x)), Math.max(...vs.map((v) => v.x)));
  const [y0, y1] = pad(Math.min(...vs.map((v) => v.y)), Math.max(...vs.map((v) => v.y)));
  return { x0, x1, y0, y1 };
}
const pct = (v: number) => `${fmtNum(v * 100, 1)}%`;

export function GraphicalView({ state, dispatch, targets }: { state: AppState; dispatch: (a: Action) => void; targets: Targets }) {
  const { graph, ingredients, currency } = state;
  const [hover, setHover] = useState<number | null>(null);
  const [zoom, setZoom] = useState(false);
  const A = ingredients.find((i) => i.id === graph.a) ?? ingredients[0];
  const B = ingredients.find((i) => i.id === graph.b && i.id !== A?.id) ?? ingredients.find((i) => i.id !== A?.id);

  const model = useMemo(() => {
    if (!A || !B) return null;
    const lp = buildTwoVarLP(A, B, targets, graph.nutrients, graph.includeLimits);
    return { lp, g: solveGraphical(lp, 1), sol: solve(lp, { trace: true }) };
  }, [A, B, targets, graph.nutrients, graph.includeLimits]);

  const player = useStepPlayer(model?.sol.steps.length ?? 0, model?.sol.steps);

  if (!A || !B || !model) return <Card title="Graphical method">Add at least two ingredients.</Card>;
  const { lp, g, sol } = model;
  const zoomed = zoom && g.vertices.length > 0;
  const dom: Domain = zoomed ? zoomDomain(g.vertices) : { x0: 0, x1: 1, y0: 0, y1: 1 };
  const { sx, sy } = scales(dom);

  const vertexName = (p: Point) => {
    const k = g.vertices.findIndex((v) => Math.abs(v.x - p.x) < 1e-6 && Math.abs(v.y - p.y) < 1e-6);
    return k === -1 ? null : `V${k + 1}`;
  };

  // The corners the simplex visits, in order (consecutive duplicates removed).
  const path: { p: Point; step: number; phase: 1 | 2 }[] = [];
  sol.steps.forEach((s, i) => {
    const p = { x: s.x[0], y: s.x[1] };
    const prev = path[path.length - 1];
    if (!prev || Math.hypot(prev.p.x - p.x, prev.p.y - p.y) > 1e-9) path.push({ p, step: i, phase: s.phase });
  });
  const cur = sol.steps[player.index];
  const curPoint = cur ? { x: cur.x[0], y: cur.x[1] } : null;
  const reached = path.filter((q) => q.step <= player.index);
  const opt = g.optimum;

  const toggleNutrient = (k: NutrientKey) =>
    dispatch({
      type: 'setGraph',
      patch: { nutrients: graph.nutrients.includes(k) ? graph.nutrients.filter((n) => n !== k) : [...graph.nutrients, k] },
    });

  const select = (which: 'a' | 'b', value: string) => (
    <select
      value={value}
      onChange={(e) => dispatch({ type: 'setGraph', patch: { [which]: e.target.value } })}
      className="mt-1 w-full rounded-md border border-stone-300 bg-white px-2 py-1.5 text-sm"
    >
      {ingredients.map((i) => (
        <option key={i.id} value={i.id} disabled={i.id === (which === 'a' ? B.id : A.id)}>
          {i.name}
        </option>
      ))}
    </select>
  );

  const hovered = hover !== null ? g.lines[hover] : null;

  return (
    <div className="space-y-4">
      <Card title="Graphical (corner-point) method: 2 ingredients">
        <p className="mb-3 text-sm text-stone-600">
          With only two variables the LP can be drawn. x = kg of <b>{A.name}</b> and y = kg of <b>{B.name}</b> per kg of feed; the rest
          (1 − x − y) is a nutrient-free, zero-cost filler. Each target becomes a line, the shaded polygon is every mix that meets them all, and
          the cheapest mix is always at one of its <b>corners</b>. The simplex method walks from corner to corner to find it.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-medium text-stone-600">x-axis ingredient{select('a', A.id)}</label>
          <label className="text-xs font-medium text-stone-600">y-axis ingredient{select('b', B.id)}</label>
        </div>
        <fieldset className="mt-3">
          <legend className="text-xs font-medium text-stone-600">Constraints to draw (targets come from the side panel)</legend>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
            {NUTRIENT_KEYS.map((k) => (
              <label key={k} className="flex items-center gap-1.5 text-sm text-stone-700">
                <input type="checkbox" className="accent-emerald-700" checked={graph.nutrients.includes(k)} onChange={() => toggleNutrient(k)} />
                <span className="inline-block h-0.5 w-4" style={{ background: NUTRIENT_COLOR[k] }} />
                {NUTRIENTS[k].short}
              </label>
            ))}
            <label className="flex items-center gap-1.5 text-sm text-stone-700">
              <input
                type="checkbox"
                className="accent-emerald-700"
                checked={graph.includeLimits}
                onChange={(e) => dispatch({ type: 'setGraph', patch: { includeLimits: e.target.checked } })}
              />
              Ingredient max % limits
            </label>
          </div>
        </fieldset>
      </Card>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Card
          title="Feasible region"
          actions={
            <label className="flex items-center gap-1.5 text-xs text-stone-600">
              <input type="checkbox" className="accent-emerald-700" checked={zoom} disabled={!g.vertices.length} onChange={(e) => setZoom(e.target.checked)} />
              Zoom to feasible region
            </label>
          }
        >
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Feasible region and constraint lines" onMouseLeave={() => setHover(null)}>
            <defs>
              <clipPath id="plot">
                <rect x={P.l} y={P.t} width={W - P.l - P.r} height={H - P.t - P.b} />
              </clipPath>
              <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M0,0 L10,5 L0,10 z" fill="#eb6834" />
              </marker>
            </defs>
            {/* grid + axes */}
            {ticks(dom.x0, dom.x1).map((t) => (
              <g key={`x${t}`}>
                <line x1={sx(t)} x2={sx(t)} y1={sy(dom.y0)} y2={sy(dom.y1)} stroke="#f0efec" />
                <text x={sx(t)} y={sy(dom.y0) + 14} textAnchor="middle" fontSize="10" fill="#57534e">{fmtNum(t * 100, 1)}%</text>
              </g>
            ))}
            {ticks(dom.y0, dom.y1).map((t) => (
              <g key={`y${t}`}>
                <line x1={sx(dom.x0)} x2={sx(dom.x1)} y1={sy(t)} y2={sy(t)} stroke="#f0efec" />
                <text x={sx(dom.x0) - 6} y={sy(t) + 3} textAnchor="end" fontSize="10" fill="#57534e">{fmtNum(t * 100, 1)}%</text>
              </g>
            ))}
            <line x1={sx(dom.x0)} x2={sx(dom.x1)} y1={sy(dom.y0)} y2={sy(dom.y0)} stroke="#a8a29e" />
            <line x1={sx(dom.x0)} x2={sx(dom.x0)} y1={sy(dom.y0)} y2={sy(dom.y1)} stroke="#a8a29e" />
            <text x={(sx(dom.x0) + sx(dom.x1)) / 2} y={H - 8} textAnchor="middle" fontSize="11" fill="#292524">x = {A.name} (kg per kg feed)</text>
            <text transform={`translate(14 ${(sy(dom.y0) + sy(dom.y1)) / 2}) rotate(-90)`} textAnchor="middle" fontSize="11" fill="#292524">
              y = {B.name}
            </text>

            <g clipPath="url(#plot)">
              {g.vertices.length >= 3 && (
                <polygon points={g.vertices.map((v) => `${sx(v.x)},${sy(v.y)}`).join(' ')} fill="#1baf7a" fillOpacity="0.16" stroke="#1baf7a" strokeWidth="1" />
              )}
              {g.vertices.length === 2 && (
                <line x1={sx(g.vertices[0].x)} y1={sy(g.vertices[0].y)} x2={sx(g.vertices[1].x)} y2={sy(g.vertices[1].y)} stroke="#1baf7a" strokeWidth="6" strokeOpacity="0.4" />
              )}

              {g.lines.map((l, i) => {
                if (!l.segment) return null;
                const [p, q] = l.segment;
                const color = lineColor(l);
                const dim = hover !== null && hover !== i;
                // Small ticks on the feasible side of the line.
                const len = Math.hypot(l.a, l.b) || 1;
                const dir = l.rel === '>=' ? 1 : l.rel === '<=' ? -1 : 0;
                const nx = (dir * l.a) / len, ny = (dir * l.b) / len;
                const ticks = dir === 0 ? [] : [0.2, 0.4, 0.6, 0.8].map((t) => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t }));
                return (
                  <g key={i} opacity={dim ? 0.25 : 1}>
                    <line x1={sx(p.x)} y1={sy(p.y)} x2={sx(q.x)} y2={sy(q.y)} stroke={color} strokeWidth={hover === i ? 3.5 : 2} strokeDasharray={l.group === 'bound' ? '6 4' : l.group === 'total' ? '2 3' : undefined} />
                    {ticks.map((t, k) => (
                      <line key={k} x1={sx(t.x)} y1={sy(t.y)} x2={sx(t.x) + nx * 9} y2={sy(t.y) - ny * 9} stroke={color} strokeWidth="2" />
                    ))}
                    <line x1={sx(p.x)} y1={sy(p.y)} x2={sx(q.x)} y2={sy(q.y)} stroke="transparent" strokeWidth="14" className="cursor-pointer" onMouseEnter={() => setHover(i)} />
                  </g>
                );
              })}

              {opt && (() => {
                // Iso-cost line through the optimum: every mix on it costs the same.
                const [c1, c2] = lp.objective;
                const seg = isoSegment(c1, c2, opt.cost);
                return seg ? (
                  <line x1={sx(seg[0].x)} y1={sy(seg[0].y)} x2={sx(seg[1].x)} y2={sy(seg[1].y)} stroke="#292524" strokeWidth="1.5" strokeDasharray="5 5" />
                ) : null;
              })()}

              {reached.length > 1 && (
                <polyline
                  points={reached.map((q) => `${sx(q.p.x)},${sy(q.p.y)}`).join(' ')}
                  fill="none"
                  stroke="#eb6834"
                  strokeWidth="2.5"
                  markerEnd="url(#arrow)"
                  markerMid="url(#arrow)"
                />
              )}
            </g>

            {g.vertices.map((v, k) => {
              const isOpt = opt === v;
              return (
                <g key={k}>
                  <circle cx={sx(v.x)} cy={sy(v.y)} r={isOpt ? 7 : 5} fill={isOpt ? '#1baf7a' : '#fff'} stroke="#292524" strokeWidth="1.5" />
                  <text x={sx(v.x) + 9} y={sy(v.y) - 7} fontSize="11" fontWeight={isOpt ? 700 : 500} fill="#292524" paintOrder="stroke" stroke="#fff" strokeWidth="3">
                    V{k + 1}
                  </text>
                </g>
              );
            })}
            {curPoint && (
              <circle cx={sx(curPoint.x)} cy={sy(curPoint.y)} r="10" fill="none" stroke="#eb6834" strokeWidth="3">
                <title>Simplex is here</title>
              </circle>
            )}
          </svg>
          <p className="min-h-[2.5rem] text-xs text-stone-600">
            {hovered ? (
              <>
                <b style={{ color: lineColor(hovered) }}>■</b> <b>{hovered.label}</b>: {fmtNum(hovered.a, 4)}·x + {fmtNum(hovered.b, 4)}·y{' '}
                {hovered.rel === '>=' ? '≥' : hovered.rel === '<=' ? '≤' : '='} {fmtNum(hovered.rhs, 4)}. Ticks point to the allowed side.
              </>
            ) : (
              <>Hover a line to see its constraint. Green = feasible region · dashed black = iso-cost line through the optimum · orange = path taken by the simplex.</>
            )}
          </p>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-stone-700">
            {g.lines.map((l, i) => (
              <span key={i} className="flex items-center gap-1.5" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
                <svg width="18" height="6" aria-hidden>
                  <line x1="0" x2="18" y1="3" y2="3" stroke={lineColor(l)} strokeWidth="2" strokeDasharray={l.group === 'bound' ? '6 4' : l.group === 'total' ? '2 3' : undefined} />
                </svg>
                {l.label}
                {!l.segment && <span className="text-stone-400">(outside the plot)</span>}
              </span>
            ))}
          </div>
        </Card>

        <div className="space-y-4">
          <Card title="Simplex on the same 2-variable problem">
            <PlayerControls player={player} />
            <p className="mt-2 text-sm text-stone-700" aria-live="polite">
              {cur &&
                (() => {
                  const name = curPoint && vertexName(curPoint);
                  const where = curPoint ? `(${pct(curPoint.x)}, ${pct(curPoint.y)})` : '';
                  if (cur.kind === 'optimal') return `Optimal at ${name ?? where}: ${currency}${fmtNum(cur.objective, 3)}/kg. Matches the cheapest corner below.`;
                  if (cur.kind === 'infeasible') return 'Phase I could not reach the feasible region: there is no shaded polygon.';
                  if (cur.kind === 'phase-end') return `Phase I finished at ${name ?? where}, a feasible corner. Phase II now lowers the cost.`;
                  return `Phase ${cur.phase === 1 ? 'I' : 'II'}, at ${name ? `corner ${name}` : `${where}, outside the feasible region`}. Next: ${
                    cur.entering !== null ? sol.cols[cur.entering].name : '–'
                  } enters the basis.`;
                })()}
            </p>
            <p className="mt-1 text-xs text-stone-500">
              Path: {path.map((q) => vertexName(q.p) ?? `(${pct(q.p.x)}, ${pct(q.p.y)})`).join(' → ')}
            </p>
          </Card>

          <Card title="Corner points">
            {g.vertices.length === 0 ? (
              <p role="alert" className="text-sm text-red-800">
                ⚠ No feasible region: these two ingredients can't meet the selected targets together. Untick a constraint, loosen a target or pick other
                ingredients.
              </p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-stone-200 text-xs text-stone-500">
                    <th className="py-1 text-left font-medium">Corner</th>
                    <th className="py-1 text-right font-medium">x</th>
                    <th className="py-1 text-right font-medium">y</th>
                    <th className="py-1 text-right font-medium">Cost/kg</th>
                  </tr>
                </thead>
                <tbody>
                  {g.vertices.map((v, k) => (
                    <tr key={k} className={`border-b border-stone-100 ${opt === v ? 'bg-emerald-50 font-semibold' : ''}`}>
                      <td className="py-1" title={v.tight.map((t) => (t === -1 ? 'x = 0' : t === -2 ? 'y = 0' : g.lines[t].label)).join(', ')}>
                        V{k + 1} {opt === v && <span className="text-emerald-700">✓ cheapest</span>}
                      </td>
                      <td className="py-1 text-right tabular-nums">{pct(v.x)}</td>
                      <td className="py-1 text-right tabular-nums">{pct(v.y)}</td>
                      <td className="py-1 text-right tabular-nums">
                        {currency}
                        {fmtNum(v.cost, 3)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <p className="mt-2 text-xs text-stone-500">
              Cost = {fmtNum(lp.objective[0], 2)}·x + {fmtNum(lp.objective[1], 2)}·y. Hover a corner name to see which lines meet there.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}

/** Segment of c1·x + c2·y = k inside the unit box. */
function isoSegment(c1: number, c2: number, k: number): [Point, Point] | null {
  const pts: Point[] = [];
  const add = (p: Point) => {
    if (p.x >= -1e-9 && p.x <= 1 + 1e-9 && p.y >= -1e-9 && p.y <= 1 + 1e-9 && !pts.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 1e-9)) pts.push(p);
  };
  if (Math.abs(c2) > 1e-12) {
    add({ x: 0, y: k / c2 });
    add({ x: 1, y: (k - c1) / c2 });
  }
  if (Math.abs(c1) > 1e-12) {
    add({ x: k / c1, y: 0 });
    add({ x: (k - c2) / c1, y: 1 });
  }
  return pts.length >= 2 ? [pts[0], pts[1]] : null;
}
