// Two-phase tableau simplex for: minimise c·x subject to rows (≤ | ≥ | =), x ≥ 0.
// Records a snapshot per pivot so the UI can replay how the solution was found.

export type Rel = '<=' | '>=' | '=';

export interface Constraint {
  coeffs: number[];
  rel: Rel;
  rhs: number;
  label: string;
  /** Optional caller-defined tag (e.g. which kind of business rule the row encodes). */
  group?: string;
}

export interface LP {
  objective: number[];
  constraints: Constraint[];
  varNames: string[];
}

export type ColKind = 'x' | 'slack' | 'surplus' | 'artificial';

export interface ColInfo {
  name: string;
  kind: ColKind;
  /** Constraint row this slack/surplus/artificial belongs to (-1 for decision variables). */
  row: number;
}

export type StepKind = 'pivot' | 'optimal' | 'infeasible' | 'unbounded' | 'phase-end';

export interface TraceStep {
  phase: 1 | 2;
  iteration: number;
  kind: StepKind;
  /** m rows × (cols + 1), last column is the right-hand side. */
  tableau: number[][];
  /** Reduced cost of each column for the current phase objective. */
  reducedCosts: number[];
  basis: number[];
  /** Value of the current phase's objective (sum of artificials in Phase I, cost in Phase II). */
  objective: number;
  /** Values of the decision variables at this basic solution. */
  x: number[];
  entering: number | null;
  leaving: number | null;
  /** Ratio rhs / a_ij for each row, null when the row can't limit the entering variable. */
  ratios: (number | null)[];
}

export type Status = 'optimal' | 'infeasible' | 'unbounded';

export interface SolveResult {
  status: Status;
  x: number[];
  value: number;
  steps: TraceStep[];
  cols: ColInfo[];
  rowLabels: string[];
}

const EPS = 1e-9;
const MAX_ITER = 500;

export function solve(lp: LP, opts: { trace?: boolean } = {}): SolveResult {
  const n = lp.objective.length;
  const m = lp.constraints.length;

  // Normalise so every right-hand side is non-negative.
  const rows = lp.constraints.map((c) => {
    if (c.rhs >= 0) return { ...c, coeffs: [...c.coeffs] };
    const flipped: Rel = c.rel === '<=' ? '>=' : c.rel === '>=' ? '<=' : '=';
    return { ...c, coeffs: c.coeffs.map((v) => -v), rhs: -c.rhs, rel: flipped };
  });

  const cols: ColInfo[] = lp.varNames.map((name) => ({ name, kind: 'x', row: -1 }));
  rows.forEach((r, i) => {
    if (r.rel === '<=') cols.push({ name: `s${i + 1}`, kind: 'slack', row: i });
    if (r.rel === '>=') cols.push({ name: `e${i + 1}`, kind: 'surplus', row: i });
  });
  rows.forEach((r, i) => {
    if (r.rel !== '<=') cols.push({ name: `a${i + 1}`, kind: 'artificial', row: i });
  });
  const nCols = cols.length;

  const T: number[][] = rows.map(() => new Array(nCols + 1).fill(0));
  const basis: number[] = new Array(m).fill(-1);
  rows.forEach((r, i) => {
    for (let j = 0; j < n; j++) T[i][j] = r.coeffs[j] ?? 0;
    T[i][nCols] = r.rhs;
  });
  cols.forEach((c, j) => {
    if (c.kind === 'slack') {
      T[c.row][j] = 1;
      basis[c.row] = j;
    } else if (c.kind === 'surplus') {
      T[c.row][j] = -1;
    } else if (c.kind === 'artificial') {
      T[c.row][j] = 1;
      basis[c.row] = j;
    }
  });

  const steps: TraceStep[] = [];
  const isArt = (j: number) => cols[j].kind === 'artificial';

  const currentX = () => {
    const x = new Array(n).fill(0);
    basis.forEach((b, i) => {
      if (b < n) x[b] = T[i][nCols];
    });
    return x;
  };

  const reduced = (cost: number[]) =>
    cols.map((_, j) => {
      let z = 0;
      for (let i = 0; i < m; i++) z += cost[basis[i]] * T[i][j];
      return cost[j] - z;
    });

  const objectiveValue = (cost: number[]) => {
    let z = 0;
    for (let i = 0; i < m; i++) z += cost[basis[i]] * T[i][nCols];
    return z;
  };

  const snapshot = (
    phase: 1 | 2,
    iteration: number,
    kind: StepKind,
    cost: number[],
    entering: number | null,
    leaving: number | null,
    ratios: (number | null)[],
  ) => {
    if (!opts.trace) return;
    steps.push({
      phase,
      iteration,
      kind,
      tableau: T.map((r) => [...r]),
      reducedCosts: reduced(cost),
      basis: [...basis],
      objective: objectiveValue(cost),
      x: currentX(),
      entering,
      leaving,
      ratios,
    });
  };

  const pivot = (r: number, c: number) => {
    const p = T[r][c];
    for (let j = 0; j <= nCols; j++) T[r][j] /= p;
    for (let i = 0; i < m; i++) {
      if (i === r) continue;
      const f = T[i][c];
      if (Math.abs(f) < EPS) continue;
      for (let j = 0; j <= nCols; j++) T[i][j] -= f * T[r][j];
    }
    basis[r] = c;
  };

  /** Runs simplex iterations on `cost`. Returns 'optimal' or 'unbounded'. */
  const run = (phase: 1 | 2, cost: number[], allowed: (j: number) => boolean) => {
    let degenerateRun = 0;
    for (let it = 1; it <= MAX_ITER; it++) {
      const rc = reduced(cost);
      // Dantzig's rule (most negative reduced cost); switch to Bland's rule
      // (lowest index) if we stall on degenerate pivots, which prevents cycling.
      const bland = degenerateRun >= 8;
      let enter = -1;
      for (let j = 0; j < nCols; j++) {
        if (!allowed(j) || rc[j] >= -EPS) continue;
        if (enter === -1 || (!bland && rc[j] < rc[enter] - EPS)) enter = j;
        if (bland) break;
      }
      if (enter === -1) {
        snapshot(phase, it, phase === 1 ? 'phase-end' : 'optimal', cost, null, null, []);
        return 'optimal' as const;
      }

      const ratios: (number | null)[] = T.map((row) =>
        row[enter] > EPS ? row[nCols] / row[enter] : null,
      );
      let leave = -1;
      ratios.forEach((q, i) => {
        if (q === null) return;
        if (
          leave === -1 ||
          q < ratios[leave]! - EPS ||
          (Math.abs(q - ratios[leave]!) <= EPS && basis[i] < basis[leave])
        )
          leave = i;
      });
      if (leave === -1) {
        snapshot(phase, it, 'unbounded', cost, enter, null, ratios);
        return 'unbounded' as const;
      }

      snapshot(phase, it, 'pivot', cost, enter, leave, ratios);
      degenerateRun = ratios[leave]! <= EPS ? degenerateRun + 1 : 0;
      pivot(leave, enter);
    }
    throw new Error('Simplex did not converge');
  };

  const result = (status: Status): SolveResult => {
    const x = status === 'optimal' ? currentX() : new Array(n).fill(0);
    const value = status === 'optimal' ? x.reduce((s, v, j) => s + v * lp.objective[j], 0) : NaN;
    return { status, x, value, steps, cols, rowLabels: rows.map((r) => r.label) };
  };

  // Phase I: minimise the sum of artificial variables to find a feasible start.
  if (cols.some((c) => c.kind === 'artificial')) {
    const cost1 = cols.map((c) => (c.kind === 'artificial' ? 1 : 0));
    run(1, cost1, () => true);
    if (objectiveValue(cost1) > 1e-7) {
      snapshot(1, steps.length + 1, 'infeasible', cost1, null, null, []);
      return result('infeasible');
    }
    // Pivot any zero-valued artificials out of the basis where possible.
    for (let i = 0; i < m; i++) {
      if (!isArt(basis[i])) continue;
      const j = cols.findIndex((c, k) => c.kind !== 'artificial' && Math.abs(T[i][k]) > EPS);
      if (j !== -1) pivot(i, j);
    }
  }

  // Phase II: minimise the real cost; artificials may no longer enter.
  const cost2 = cols.map((_, j) => (j < n ? lp.objective[j] : 0));
  const status = run(2, cost2, (j) => !isArt(j));
  return result(status);
}
