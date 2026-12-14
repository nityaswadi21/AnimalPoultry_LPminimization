import { useState } from 'react';
import { NUTRIENT_KEYS, NUTRIENTS } from '../data/nutrients';
import type { Action, AppState } from '../state/useAppState';
import { Button, Card, NumInput } from './ui';

export function IngredientsEditor({ state, dispatch }: { state: AppState; dispatch: (a: Action) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <Card
      title="Ingredients"
      actions={<Button onClick={() => dispatch({ type: 'addIngredient' })}>+ Add</Button>}
    >
      <p className="mb-2 text-xs text-stone-500">
        Untick to exclude. Price is per kg; limits are % of the mix. Click ▸ to edit the nutrient values.
      </p>
      <div className="grid grid-cols-[1fr_4.5rem_3.75rem_3.75rem] items-center gap-x-1.5 gap-y-1 text-sm">
        <span className="text-xs font-medium text-stone-500">Ingredient</span>
        <span className="text-right text-xs font-medium text-stone-500">{state.currency}/kg</span>
        <span className="text-right text-xs font-medium text-stone-500">Min %</span>
        <span className="text-right text-xs font-medium text-stone-500">Max %</span>
        {state.ingredients.map((ing) => (
          <div key={ing.id} className="contents">
            <div className={`flex min-w-0 items-center gap-1.5 ${ing.enabled ? '' : 'opacity-50'}`}>
              <button
                type="button"
                aria-label={`Edit nutrients of ${ing.name}`}
                aria-expanded={open === ing.id}
                onClick={() => setOpen(open === ing.id ? null : ing.id)}
                className="w-4 shrink-0 text-xs text-stone-500 hover:text-stone-900"
              >
                {open === ing.id ? '▾' : '▸'}
              </button>
              <input
                type="checkbox"
                checked={ing.enabled}
                aria-label={`Use ${ing.name}`}
                onChange={(e) => dispatch({ type: 'updateIngredient', id: ing.id, patch: { enabled: e.target.checked } })}
                className="shrink-0 accent-emerald-700"
              />
              {ing.id.startsWith('custom-') ? (
                <input
                  value={ing.name}
                  onChange={(e) => dispatch({ type: 'updateIngredient', id: ing.id, patch: { name: e.target.value } })}
                  className="min-w-0 flex-1 rounded border border-stone-300 px-1 text-sm"
                />
              ) : (
                <span className="truncate text-stone-800" title={ing.name}>{ing.name}</span>
              )}
            </div>
            <NumInput label={`${ing.name} price`} min={0} value={ing.price} onChange={(v) => v !== null && dispatch({ type: 'updateIngredient', id: ing.id, patch: { price: v } })} />
            <NumInput label={`${ing.name} min %`} min={0} value={ing.minPct} onChange={(v) => v !== null && dispatch({ type: 'updateIngredient', id: ing.id, patch: { minPct: v } })} />
            <NumInput label={`${ing.name} max %`} min={0} value={ing.maxPct} onChange={(v) => v !== null && dispatch({ type: 'updateIngredient', id: ing.id, patch: { maxPct: v } })} />
            {open === ing.id && (
              <div className="col-span-4 mb-2 rounded-lg bg-stone-50 p-2">
                <div className="grid grid-cols-2 gap-x-3 gap-y-1">
                  {NUTRIENT_KEYS.map((key) => (
                    <label key={key} className="flex items-center justify-between gap-2 text-xs text-stone-600">
                      <span>
                        {NUTRIENTS[key].short} <span className="text-stone-400">{NUTRIENTS[key].unit}</span>
                      </span>
                      <NumInput
                        className="!w-20"
                        min={0}
                        value={ing.nutrients[key]}
                        onChange={(v) => v !== null && dispatch({ type: 'setIngredientNutrient', id: ing.id, key, value: v })}
                      />
                    </label>
                  ))}
                </div>
                {ing.id.startsWith('custom-') && (
                  <div className="mt-2 text-right">
                    <Button variant="ghost" onClick={() => dispatch({ type: 'removeIngredient', id: ing.id })}>Remove ingredient</Button>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </Card>
  );
}
