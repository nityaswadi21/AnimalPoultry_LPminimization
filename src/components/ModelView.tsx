import type { LP } from '../lib/simplex';
import { Card, fmtNum } from './ui';

const REL = { '<=': '≤', '>=': '≥', '=': '=' } as const;

function terms(coeffs: number[]) {
  const parts = coeffs
    .map((c, j) => ({ c, j }))
    .filter(({ c }) => Math.abs(c) > 1e-12)
    .map(({ c, j }, k) => {
      const sign = c < 0 ? ' − ' : k === 0 ? '' : ' + ';
      const mag = Math.abs(c) === 1 ? '' : `${fmtNum(Math.abs(c), 4)}·`;
      return `${sign}${mag}x${j + 1}`;
    });
  return parts.length ? parts.join('') : '0';
}

/** The LP the solver receives, written out with the current numbers. */
export function ModelView({ lp, currency }: { lp: LP; currency: string }) {
  return (
    <Card title="The linear programme being solved">
      <p className="mb-3 text-xs text-stone-600">
        x<sub>i</sub> = fraction of ingredient i in 1 kg of feed (x<sub>i</sub> ≥ 0). Change any setting and this model and the answer update immediately.
      </p>
      <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
        <div className="overflow-x-auto rounded-lg bg-stone-50 p-3 font-mono text-xs leading-relaxed text-stone-800">
          <div>
            <b>minimise</b> Z = {terms(lp.objective)} <span className="text-stone-500">({currency}/kg)</span>
          </div>
          <div className="mt-2">
            <b>subject to</b>
          </div>
          {lp.constraints.map((c, i) => (
            <div key={i} className="whitespace-nowrap pl-4">
              <span className="inline-block w-56 text-stone-500">{c.label}</span>
              {terms(c.coeffs)} {REL[c.rel]} {fmtNum(c.rhs, 4)}
            </div>
          ))}
        </div>
        <table className="h-fit text-xs">
          <tbody>
            {lp.varNames.map((name, j) => (
              <tr key={name + j}>
                <td className="pr-2 font-mono text-stone-500">x{j + 1}</td>
                <td className="text-stone-800">{name}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
