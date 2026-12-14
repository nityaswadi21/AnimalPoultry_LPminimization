import { NUTRIENT_KEYS, NUTRIENTS } from '../data/nutrients';
import type { Action, AppState } from '../state/useAppState';
import { Button, Card, NumInput } from './ui';

export function TargetsEditor({ state, dispatch }: { state: AppState; dispatch: (a: Action) => void }) {
  const targets = state.targets[state.presetId];
  return (
    <Card
      title="Nutrient targets"
      actions={<Button variant="ghost" onClick={() => dispatch({ type: 'resetTargets' })}>Reset</Button>}
    >
      <p className="mb-2 text-xs text-stone-500">Leave a box empty for “no limit”.</p>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-xs text-stone-500">
            <th className="pb-1 text-left font-medium">Nutrient</th>
            <th className="w-24 pb-1 text-right font-medium">Min</th>
            <th className="w-24 pb-1 text-right font-medium">Max</th>
          </tr>
        </thead>
        <tbody>
          {NUTRIENT_KEYS.map((key) => (
            <tr key={key}>
              <td className="py-0.5 pr-2 text-stone-700">
                {NUTRIENTS[key].name} <span className="text-xs text-stone-400">{NUTRIENTS[key].unit}</span>
              </td>
              {(['min', 'max'] as const).map((bound) => (
                <td key={bound} className="py-0.5 pl-1">
                  <NumInput
                    label={`${NUTRIENTS[key].name} ${bound}`}
                    allowEmpty
                    min={0}
                    value={targets[key][bound]}
                    onChange={(value) => dispatch({ type: 'setTarget', key, bound, value })}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
