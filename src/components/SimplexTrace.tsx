import { useMemo, useState } from 'react';
import type { ColInfo, SolveResult, TraceStep } from '../lib/simplex';
import { PlayerControls, useStepPlayer } from './StepPlayer';
import { Card, fmtCell, fmtNum } from './ui';

const symbol = (cols: ColInfo[], j: number) => (cols[j].kind === 'x' ? `x${j + 1}` : cols[j].name);

function describe(cols: ColInfo[], rowLabels: string[], j: number) {
  const c = cols[j];
  if (c.kind === 'x') return c.name;
  const what = { slack: 'slack', surplus: 'surplus', artificial: 'artificial' }[c.kind];
  return `${c.name} (${what} of “${rowLabels[c.row]}”)`;
}

function caption(step: TraceStep, sol: SolveResult, currency: string): string[] {
  const { cols, rowLabels } = sol;
  if (step.kind === 'optimal')
    return [
      'Every reduced cost is ≥ 0, so no change of ingredients can lower the cost any further.',
      `Optimal mix found: ${currency}${fmtNum(step.objective, 3)} per kg.`,
    ];
  if (step.kind === 'phase-end')
    return [
      'Phase I complete: all artificial variables are zero, so a mix that satisfies every constraint exists.',
      'Phase II now starts from this corner and minimises the real cost.',
    ];
  if (step.kind === 'infeasible')
    return [
      `Phase I stopped with total infeasibility ${fmtNum(step.objective, 4)} > 0.`,
      'No mix satisfies every constraint. The Formulate tab shows which targets are the problem.',
    ];
  const e = step.entering!;
  const rc = step.reducedCosts[e];
  const lines: string[] = [];
  if (step.phase === 1) {
    lines.push(
      `Phase I: looking for any mix that satisfies all constraints. ${describe(cols, rowLabels, e)} enters because its reduced cost ${fmtNum(rc, 4)} is the most negative, so raising it shrinks the infeasibility fastest.`,
    );
  } else if (cols[e].kind === 'x') {
    lines.push(
      `${cols[e].name} enters the mix. Its reduced cost is ${fmtNum(rc, 3)}: each extra kg per kg of feed lowers the cost by ${currency}${fmtNum(-rc, 3)} after re-balancing the other ingredients.`,
    );
  } else {
    lines.push(`${describe(cols, rowLabels, e)} enters: relaxing that constraint lowers the cost by ${currency}${fmtNum(-rc, 3)} per unit.`);
  }
  if (step.kind === 'unbounded') {
    lines.push('No row limits it (no positive entries in its column), so the objective can fall forever: the problem is unbounded.');
    return lines;
  }
  const r = step.leaving!;
  const ratio = step.ratios[r]!;
  lines.push(
    `Ratio test: the smallest ratio RHS ÷ column is ${fmtNum(ratio, 4)} in row “${rowLabels[r]}”, so ${describe(cols, rowLabels, step.basis[r])} leaves the basis.` +
      (ratio < 1e-9 ? ' (Ratio 0: a degenerate pivot. The basis changes but the corner stays the same.)' : ''),
  );
  lines.push(`Pivot element = ${fmtNum(step.tableau[r][e], 4)}: divide that row by it, then clear the rest of the column.`);
  return lines;
}

export function SimplexTrace({ sol, currency }: { sol: SolveResult; currency: string }) {
  const steps = sol.steps;
  const player = useStepPlayer(steps.length, steps);
  const [showAll, setShowAll] = useState(false);
  const step = steps[player.index];

  const visibleCols = useMemo(() => {
    if (!step) return [];
    return sol.cols
      .map((_, j) => j)
      .filter((j) => showAll || sol.cols[j].kind === 'x' || j === step.entering || step.basis.includes(j));
  }, [sol.cols, showAll, step]);

  if (!step) return <Card title="Simplex trace">Nothing to solve: enable some ingredients.</Card>;

  const nCols = sol.cols.length;
  const currentMix = step.x
    .map((v, j) => ({ name: sol.cols[j].name, v }))
    .filter((m) => m.v > 1e-9)
    .sort((a, b) => b.v - a.v);

  return (
    <div className="space-y-4">
      <Card title="Simplex method: step by step">
        <PlayerControls player={player} />
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          <span className={`rounded-full px-2 py-0.5 font-medium ${step.phase === 1 ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-900'}`}>
            Phase {step.phase === 1 ? 'I: find a feasible mix' : 'II: minimise cost'}
          </span>
          <span className="rounded-full bg-stone-100 px-2 py-0.5 text-stone-700">Iteration {step.iteration}</span>
          <span className="rounded-full bg-stone-100 px-2 py-0.5 tabular-nums text-stone-700">
            {step.phase === 1 ? 'Infeasibility Σa' : 'Cost Z'} = {step.phase === 2 ? currency : ''}
            {fmtNum(step.objective, 4)}
          </span>
        </div>
        <div className="mt-3 space-y-1 rounded-lg border border-stone-200 bg-stone-50 p-3 text-sm text-stone-800" aria-live="polite">
          {caption(step, sol, currency).map((l) => (
            <p key={l}>{l}</p>
          ))}
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        {([1, 2] as const).map((phase) => (
          <ObjectiveChart key={phase} steps={steps} phase={phase} current={player.index} onPick={player.setIndex} currency={currency} />
        ))}
      </div>

      <Card
        title="Tableau"
        actions={
          <label className="flex items-center gap-1.5 text-xs text-stone-600">
            <input type="checkbox" className="accent-emerald-700" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} />
            Show every slack / surplus / artificial column
          </label>
        }
      >
        <div className="mb-2 flex flex-wrap gap-3 text-xs text-stone-600">
          <Legend className="bg-amber-100" label="Entering column" />
          <Legend className="bg-sky-100" label="Leaving row" />
          <Legend className="bg-white ring-2 ring-red-500" label="Pivot element" />
          <Legend className="bg-emerald-100" label="Smallest ratio" />
        </div>
        <div className="max-h-[32rem] overflow-auto rounded-lg border border-stone-200">
          <table className="border-separate border-spacing-0 whitespace-nowrap text-xs tabular-nums">
            <thead className="sticky top-0 z-10 bg-stone-100">
              <tr>
                <th className="sticky left-0 z-20 border-b border-stone-300 bg-stone-100 px-2 py-1 text-left font-medium">Basis</th>
                {visibleCols.map((j) => (
                  <th
                    key={j}
                    title={describe(sol.cols, sol.rowLabels, j)}
                    className={`border-b border-stone-300 px-2 py-1 text-right font-medium ${j === step.entering ? 'bg-amber-200' : ''}`}
                  >
                    {symbol(sol.cols, j)}
                    {sol.cols[j].kind === 'x' && <div className="max-w-16 truncate font-normal text-stone-500">{sol.cols[j].name.split(' ')[0]}</div>}
                  </th>
                ))}
                <th className="border-b border-l border-stone-300 px-2 py-1 text-right font-medium">RHS</th>
                <th className="border-b border-stone-300 px-2 py-1 text-right font-medium">Ratio</th>
              </tr>
            </thead>
            <tbody>
              {step.tableau.map((row, i) => {
                const leaving = i === step.leaving;
                return (
                  <tr key={i} className={leaving ? 'bg-sky-100' : ''}>
                    <th
                      title={sol.rowLabels[i]}
                      className={`sticky left-0 z-[5] whitespace-nowrap border-b border-stone-100 px-2 py-0.5 text-left font-normal ${leaving ? 'bg-sky-100' : 'bg-white'}`}
                    >
                      <span className="font-medium">{symbol(sol.cols, step.basis[i])}</span>
                      <span className="ml-1.5 text-stone-500">{sol.rowLabels[i]}</span>
                    </th>
                    {visibleCols.map((j) => {
                      const pivot = leaving && j === step.entering;
                      return (
                        <td
                          key={j}
                          className={`border-b border-stone-100 px-2 py-0.5 text-right ${j === step.entering && !leaving ? 'bg-amber-100' : ''} ${
                            pivot ? 'bg-amber-100 font-bold ring-2 ring-inset ring-red-500' : ''
                          } ${Math.abs(row[j]) < 1e-9 ? 'text-stone-300' : 'text-stone-800'}`}
                        >
                          {fmtCell(row[j])}
                        </td>
                      );
                    })}
                    <td className="border-b border-l border-stone-100 border-l-stone-300 px-2 py-0.5 text-right font-medium">{fmtCell(row[nCols])}</td>
                    <td className={`border-b border-stone-100 px-2 py-0.5 text-right ${leaving ? 'bg-emerald-100 font-semibold' : 'text-stone-500'}`}>
                      {step.ratios[i] == null ? '' : fmtCell(step.ratios[i]!)}
                    </td>
                  </tr>
                );
              })}
              <tr className="bg-stone-50">
                <th className="sticky left-0 z-[5] border-t-2 border-stone-300 bg-stone-50 px-2 py-1 text-left font-medium">
                  c̄ (reduced cost)
                </th>
                {visibleCols.map((j) => (
                  <td
                    key={j}
                    className={`border-t-2 border-stone-300 px-2 py-1 text-right ${j === step.entering ? 'bg-amber-200 font-semibold' : ''} ${
                      step.reducedCosts[j] < -1e-9 ? 'text-red-700' : 'text-stone-500'
                    }`}
                  >
                    {fmtCell(step.reducedCosts[j])}
                  </td>
                ))}
                <td className="border-l border-t-2 border-stone-300 px-2 py-1 text-right font-semibold">{fmtCell(step.objective)}</td>
                <td className="border-t-2 border-stone-300" />
              </tr>
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-stone-500">
          Red reduced costs are negative: bringing that column into the basis would still lower the objective. The method stops when there are none left.
        </p>
      </Card>

      <Card title={step.phase === 1 ? 'Current corner (not yet a valid mix)' : 'Current corner: the mix at this step'}>
        {currentMix.length === 0 ? (
          <p className="text-sm text-stone-500">All ingredients are 0 at this corner (the starting point).</p>
        ) : (
          <ul className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
            {currentMix.map((m) => (
              <li key={m.name} className="flex justify-between gap-2 border-b border-stone-100 py-0.5">
                <span className="text-stone-700">{m.name}</span>
                <span className="tabular-nums">{fmtNum(m.v * 100, 2)}%</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`inline-block h-3 w-3 rounded-sm border border-stone-300 ${className}`} />
      {label}
    </span>
  );
}

/** Small multiple: objective per iteration for one phase (separate charts, never a dual axis). */
function ObjectiveChart({ steps, phase, current, onPick, currency }: { steps: TraceStep[]; phase: 1 | 2; current: number; onPick: (i: number) => void; currency: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const pts = steps.map((s, i) => ({ i, s })).filter(({ s }) => s.phase === phase);
  const title = phase === 1 ? 'Phase I: total infeasibility Σ artificials' : `Phase II: cost Z (${currency}/kg)`;
  if (!pts.length)
    return (
      <Card title={title}>
        <p className="text-xs text-stone-500">{phase === 1 ? 'Not needed: the starting corner was already feasible.' : 'Not reached.'}</p>
      </Card>
    );
  const W = 360, H = 120, P = { l: 44, r: 10, t: 10, b: 20 };
  const ys = pts.map((p) => p.s.objective);
  let lo = Math.min(...ys), hi = Math.max(...ys);
  if (hi - lo < 1e-9) { hi += 1; lo -= 1; }
  const x = (k: number) => P.l + (pts.length === 1 ? (W - P.l - P.r) / 2 : (k / (pts.length - 1)) * (W - P.l - P.r));
  const y = (v: number) => P.t + (1 - (v - lo) / (hi - lo)) * (H - P.t - P.b);
  const shown = hover ?? pts.findIndex((p) => p.i === current);
  return (
    <Card title={title}>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={title} onMouseLeave={() => setHover(null)}>
        {[lo, hi].map((v) => (
          <g key={v}>
            <line x1={P.l} x2={W - P.r} y1={y(v)} y2={y(v)} stroke="#e7e5e4" />
            <text x={P.l - 4} y={y(v) + 3} textAnchor="end" fontSize="9" fill="#57534e">{fmtNum(v, 2)}</text>
          </g>
        ))}
        <text x={W - P.r} y={H - 4} textAnchor="end" fontSize="9" fill="#57534e">iteration →</text>
        <polyline fill="none" stroke="#2a78d6" strokeWidth="2" strokeLinejoin="round" points={pts.map((p, k) => `${x(k)},${y(p.s.objective)}`).join(' ')} />
        {pts.map((p, k) => (
          <g key={p.i}>
            <circle cx={x(k)} cy={y(p.s.objective)} r={p.i === current ? 5 : 3} fill={p.i === current ? '#eb6834' : '#2a78d6'} stroke="#fff" strokeWidth="2" />
            <rect
              x={x(k) - 8}
              y={P.t}
              width={16}
              height={H - P.t - P.b}
              fill="transparent"
              className="cursor-pointer"
              onMouseEnter={() => setHover(k)}
              onClick={() => onPick(p.i)}
            />
          </g>
        ))}
      </svg>
      <p className="h-4 text-xs tabular-nums text-stone-600">
        {shown >= 0 && pts[shown] ? `Iteration ${pts[shown].s.iteration}: ${fmtNum(pts[shown].s.objective, 4)}${hover !== null ? ' (click to jump)' : ''}` : ''}
      </p>
    </Card>
  );
}
