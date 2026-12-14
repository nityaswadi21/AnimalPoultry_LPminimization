import { BIRD_PRESETS } from '../data/birdTargets';
import type { Action, AppState } from '../state/useAppState';
import { Card, NumInput } from './ui';

export function BirdSelector({ state, dispatch }: { state: AppState; dispatch: (a: Action) => void }) {
  const groups = [...new Set(BIRD_PRESETS.map((p) => p.group))];
  return (
    <Card title="Bird & batch">
      <label className="block text-xs font-medium text-stone-600">
        Bird type and stage
        <select
          value={state.presetId}
          onChange={(e) => dispatch({ type: 'setPreset', id: e.target.value })}
          className="mt-1 w-full rounded-md border border-stone-300 bg-white px-2 py-1.5 text-sm text-stone-900"
        >
          {groups.map((g) => (
            <optgroup key={g} label={g}>
              {BIRD_PRESETS.filter((p) => p.group === g).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <label className="block text-xs font-medium text-stone-600">
          Batch size (kg)
          <NumInput value={state.batchKg} min={0} onChange={(v) => v !== null && dispatch({ type: 'setBatch', kg: v })} className="mt-1" />
        </label>
        <label className="block text-xs font-medium text-stone-600">
          Currency symbol
          <input
            value={state.currency}
            maxLength={4}
            onChange={(e) => dispatch({ type: 'setCurrency', symbol: e.target.value })}
            className="mt-1 w-full rounded-md border border-stone-300 px-2 py-1 text-sm"
          />
        </label>
      </div>
    </Card>
  );
}
