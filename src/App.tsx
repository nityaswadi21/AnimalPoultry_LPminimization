import { useMemo, useState } from 'react';
import { presetById } from './data/birdTargets';
import { formulate } from './lib/formulate';
import { useAppState } from './state/useAppState';
import { BirdSelector } from './components/BirdSelector';
import { TargetsEditor } from './components/TargetsEditor';
import { IngredientsEditor } from './components/IngredientsEditor';
import { ResultPanel } from './components/ResultPanel';
import { ModelView } from './components/ModelView';
import { SimplexTrace } from './components/SimplexTrace';
import { GraphicalView } from './components/GraphicalView';
import { Button } from './components/ui';

const TABS = [
  { id: 'formulate', label: 'Formulate' },
  { id: 'simplex', label: 'Simplex trace' },
  { id: 'graphical', label: 'Graphical (2-var)' },
] as const;

type Tab = (typeof TABS)[number]['id'];

export default function App() {
  const [state, dispatch] = useAppState();
  const [tab, setTab] = useState<Tab>('formulate');
  const targets = state.targets[state.presetId];
  const preset = presetById(state.presetId);

  const result = useMemo(() => formulate(state.ingredients, targets, state.batchKg), [state.ingredients, targets, state.batchKg]);

  return (
    <div className="min-h-screen bg-stone-100 text-stone-900">
      <header className="border-b border-stone-200 bg-white print:hidden">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <h1 className="text-lg font-semibold">🐔 Poultry Feed Mix Planner</h1>
            <p className="text-xs text-stone-500">Least-cost ration formulation as a linear programme, solved with the simplex method</p>
          </div>
          <Button
            variant="ghost"
            onClick={() => {
              if (confirm('Reset every price, limit, target and setting to the defaults?')) dispatch({ type: 'resetAll' });
            }}
          >
            Reset all to defaults
          </Button>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1600px] gap-4 px-4 py-4 lg:grid-cols-[400px_minmax(0,1fr)]">
        <aside className="order-2 space-y-4 print:hidden lg:order-1 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto lg:pb-4">
          <BirdSelector state={state} dispatch={dispatch} />
          <TargetsEditor state={state} dispatch={dispatch} />
          <IngredientsEditor state={state} dispatch={dispatch} />
        </aside>

        <main className="order-1 min-w-0 space-y-4 lg:order-2">
          <nav role="tablist" className="flex gap-1 rounded-xl bg-stone-200/70 p-1 print:hidden">
            {TABS.map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`flex-1 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  tab === t.id ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </nav>

          {tab === 'formulate' && (
            <>
              <ResultPanel f={result} currency={state.currency} batchKg={state.batchKg} presetName={preset.name} />
              <div className="print:hidden">
                <ModelView lp={result.lp} currency={state.currency} />
              </div>
            </>
          )}
          {tab === 'simplex' && <SimplexTrace sol={result.solution} currency={state.currency} />}
          {tab === 'graphical' && <GraphicalView state={state} dispatch={dispatch} targets={targets} />}
        </main>
      </div>
    </div>
  );
}
