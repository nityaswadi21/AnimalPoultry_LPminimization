// Graphical (corner-point) method for a 2-variable LP: intersect every pair of
// constraint lines, keep the intersections that satisfy all constraints, and
// evaluate the objective at each corner. The cheapest corner is the optimum.

import type { LP, Rel } from './simplex';

export interface Point {
  x: number;
  y: number;
}

export interface Line2 {
  a: number;
  b: number;
  rhs: number;
  rel: Rel;
  label: string;
  group?: string;
  /** The visible part of the line inside the plotting box, or null if it misses the box. */
  segment: [Point, Point] | null;
}

export interface Vertex extends Point {
  cost: number;
  /** Indices into `lines` (and -1 / -2 for the axes x = 0 / y = 0) that pass through this corner. */
  tight: number[];
}

export interface GraphResult {
  lines: Line2[];
  /** Feasible corner points in polygon order. Empty when the region is empty. */
  vertices: Vertex[];
  optimum: Vertex | null;
  box: number;
}

const EPS = 1e-9;

const satisfies = (l: { a: number; b: number; rhs: number; rel: Rel }, p: Point) => {
  const v = l.a * p.x + l.b * p.y;
  const tol = 1e-7 * Math.max(1, Math.abs(l.rhs));
  if (l.rel === '<=') return v <= l.rhs + tol;
  if (l.rel === '>=') return v >= l.rhs - tol;
  return Math.abs(v - l.rhs) <= tol;
};

function clip(a: number, b: number, rhs: number, box: number): [Point, Point] | null {
  const pts: Point[] = [];
  const push = (p: Point) => {
    if (p.x < -EPS || p.y < -EPS || p.x > box + EPS || p.y > box + EPS) return;
    if (pts.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 1e-9)) return;
    pts.push(p);
  };
  if (Math.abs(b) > EPS) {
    push({ x: 0, y: rhs / b });
    push({ x: box, y: (rhs - a * box) / b });
  }
  if (Math.abs(a) > EPS) {
    push({ x: rhs / a, y: 0 });
    push({ x: (rhs - b * box) / a, y: box });
  }
  return pts.length >= 2 ? [pts[0], pts[1]] : null;
}

export function solveGraphical(lp: LP, box = 1): GraphResult {
  if (lp.objective.length !== 2) throw new Error('Graphical method needs exactly 2 variables');
  const [c1, c2] = lp.objective;
  const lines: Line2[] = lp.constraints.map((c) => ({
    a: c.coeffs[0],
    b: c.coeffs[1],
    rhs: c.rhs,
    rel: c.rel,
    label: c.label,
    group: c.group,
    segment: clip(c.coeffs[0], c.coeffs[1], c.rhs, box),
  }));

  // Candidate boundaries: every constraint plus the axes x = 0 (-1) and y = 0 (-2).
  const bounds = [
    ...lines.map((l, i) => ({ a: l.a, b: l.b, rhs: l.rhs, id: i })),
    { a: 1, b: 0, rhs: 0, id: -1 },
    { a: 0, b: 1, rhs: 0, id: -2 },
  ];

  const feasible = (p: Point) => p.x >= -1e-9 && p.y >= -1e-9 && lines.every((l) => satisfies(l, p));

  const found: Vertex[] = [];
  for (let i = 0; i < bounds.length; i++) {
    for (let j = i + 1; j < bounds.length; j++) {
      const p = bounds[i];
      const q = bounds[j];
      const det = p.a * q.b - q.a * p.b;
      if (Math.abs(det) < EPS) continue;
      const pt = { x: (p.rhs * q.b - q.rhs * p.b) / det, y: (p.a * q.rhs - q.a * p.rhs) / det };
      if (!feasible(pt)) continue;
      const tol = 1e-7;
      const existing = found.find((v) => Math.abs(v.x - pt.x) < tol && Math.abs(v.y - pt.y) < tol);
      if (existing) {
        for (const id of [p.id, q.id]) if (!existing.tight.includes(id)) existing.tight.push(id);
      } else {
        found.push({ ...pt, cost: c1 * pt.x + c2 * pt.y, tight: [p.id, q.id] });
      }
    }
  }

  // Order the corners around their centroid so they draw as a polygon.
  const cx = found.reduce((s, v) => s + v.x, 0) / (found.length || 1);
  const cy = found.reduce((s, v) => s + v.y, 0) / (found.length || 1);
  const vertices = [...found].sort((u, v) => Math.atan2(u.y - cy, u.x - cx) - Math.atan2(v.y - cy, v.x - cx));

  const optimum = vertices.reduce<Vertex | null>((best, v) => (best === null || v.cost < best.cost - 1e-12 ? v : best), null);
  return { lines, vertices, optimum, box };
}
