import { NUTRIENTS } from '../data/nutrients';
import type { Formulation } from '../lib/formulate';
import { Button, Card, fmtNum } from './ui';

function downloadCsv(f: Formulation, currency: string, batchKg: number) {
  const rows = [
    ['Ingredient', '% of mix', `kg per ${batchKg} kg`, `Cost (${currency})`],
    ...f.mix.map((l) => [l.name, l.pct.toFixed(3), l.kg.toFixed(3), l.cost.toFixed(2)]),
    [],
    ['Cost per kg', f.costPerKg.toFixed(3)],
    ['Batch cost', f.batchCost.toFixed(2)],
    [],
    ['Nutrient', 'Value', 'Min', 'Max', 'Met?'],
    ...f.nutrients.map((n) => [NUTRIENTS[n.key].name, n.value.toFixed(3), n.min ?? '', n.max ?? '', n.ok ? 'yes' : 'no']),
  ];
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'feed-mix.csv';
  a.click();
  URL.revokeObjectURL(url);
}

export function ResultPanel({ f, currency, batchKg, presetName }: { f: Formulation; currency: string; batchKg: number; presetName: string }) {
  const hasMix = f.mix.length > 0;
  const maxPct = Math.max(...f.mix.map((l) => l.pct), 1);
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label={f.approximate ? 'Cost per kg (closest mix, not valid)' : 'Cost per kg'} value={hasMix ? `${currency}${fmtNum(f.costPerKg, 2)}` : '–'} />
        <Stat
          label={`${f.approximate ? 'Closest-mix batch' : 'Batch'} cost (${fmtNum(batchKg, 0)} kg)`}
          value={hasMix ? `${currency}${fmtNum(f.batchCost, 0)}` : '–'}
        />
        <Stat
          label="Solver status"
          value={f.status === 'optimal' ? '✓ Optimal' : f.status === 'infeasible' ? '✗ Infeasible' : '✗ Unbounded'}
          tone={f.status === 'optimal' ? 'good' : 'bad'}
        />
      </div>

      {f.problems.length > 0 && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          <p className="font-semibold">⚠ No mix meets every target.</p>
          <ul className="mt-1 list-disc pl-5">
            {f.problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
          {f.approximate && <p className="mt-2 text-red-800">Below is the closest possible mix. It does <b>not</b> meet the targets above.</p>}
        </div>
      )}

      {hasMix && (
        <Card
          title={`${f.approximate ? 'Closest possible mix (targets not met)' : 'Least-cost mix'} — ${presetName}`}
          actions={
            <div className="flex gap-2 print:hidden">
              <Button onClick={() => downloadCsv(f, currency, batchKg)}>Download CSV</Button>
              <Button onClick={() => window.print()}>Print</Button>
            </div>
          }
        >
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-stone-200 text-xs text-stone-500">
                <th className="py-1 text-left font-medium">Ingredient</th>
                <th className="py-1 text-right font-medium">% of mix</th>
                <th className="hidden py-1 pl-3 font-medium sm:table-cell" aria-hidden />
                <th className="py-1 text-right font-medium">kg / batch</th>
                <th className="py-1 text-right font-medium">Cost</th>
              </tr>
            </thead>
            <tbody>
              {f.mix.map((l) => (
                <tr key={l.id} className="border-b border-stone-100">
                  <td className="py-1.5 text-stone-800">{l.name}</td>
                  <td className="py-1.5 text-right tabular-nums">{l.pct.toFixed(2)}</td>
                  <td className="hidden w-1/4 py-1.5 pl-3 sm:table-cell">
                    <div className="h-2 rounded-full bg-[#2a78d6]" style={{ width: `${(l.pct / maxPct) * 100}%`, minWidth: 2 }} />
                  </td>
                  <td className="py-1.5 text-right tabular-nums">{fmtNum(l.kg, 2)}</td>
                  <td className="py-1.5 text-right tabular-nums">{currency}{fmtNum(l.cost, 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <Card title="Nutrient check">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-stone-200 text-xs text-stone-500">
              <th className="py-1 text-left font-medium">Nutrient</th>
              <th className="py-1 text-right font-medium">In mix</th>
              <th className="py-1 text-right font-medium">Target</th>
              <th className="py-1 text-right font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {f.nutrients.map((n) => {
              const info = NUTRIENTS[n.key];
              const digits = info.unit === '%' ? 2 : 0;
              const target =
                n.min !== null && n.max !== null ? `${n.min} – ${n.max}` : n.min !== null ? `≥ ${n.min}` : n.max !== null ? `≤ ${n.max}` : 'any';
              return (
                <tr key={n.key} className="border-b border-stone-100">
                  <td className="py-1.5 text-stone-800">
                    {info.name} <span className="text-xs text-stone-400">{info.unit}</span>
                  </td>
                  <td className="py-1.5 text-right tabular-nums">{hasMix ? fmtNum(n.value, digits) : '–'}</td>
                  <td className="py-1.5 text-right tabular-nums text-stone-600">{target}</td>
                  <td className={`py-1.5 text-right text-xs font-medium ${n.ok ? 'text-emerald-700' : 'text-red-700'}`}>
                    {!hasMix ? '–' : n.ok ? '✓ met' : '✗ not met'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: 'good' | 'bad' }) {
  const color = tone === 'good' ? 'text-emerald-700' : tone === 'bad' ? 'text-red-700' : 'text-stone-900';
  return (
    <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
      <div className="text-xs text-stone-500">{label}</div>
      <div className={`mt-1 text-2xl font-semibold tabular-nums ${color}`}>{value}</div>
    </div>
  );
}
