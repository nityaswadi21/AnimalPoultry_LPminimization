import { useEffect, useReducer } from 'react';
import { DEFAULT_INGREDIENTS, type Ingredient } from '../data/ingredients';
import { BIRD_PRESETS, type Targets } from '../data/birdTargets';
import { type NutrientKey, zeroProfile } from '../data/nutrients';

export interface GraphSettings {
  a: string;
  b: string;
  nutrients: NutrientKey[];
  includeLimits: boolean;
}

export interface AppState {
  presetId: string;
  /** Targets per preset, so edits survive switching back and forth. */
  targets: Record<string, Targets>;
  ingredients: Ingredient[];
  batchKg: number;
  currency: string;
  graph: GraphSettings;
}

export type Action =
  | { type: 'setPreset'; id: string }
  | { type: 'setTarget'; key: NutrientKey; bound: 'min' | 'max'; value: number | null }
  | { type: 'resetTargets' }
  | { type: 'updateIngredient'; id: string; patch: Partial<Omit<Ingredient, 'id' | 'nutrients'>> }
  | { type: 'setIngredientNutrient'; id: string; key: NutrientKey; value: number }
  | { type: 'addIngredient' }
  | { type: 'removeIngredient'; id: string }
  | { type: 'setBatch'; kg: number }
  | { type: 'setCurrency'; symbol: string }
  | { type: 'setGraph'; patch: Partial<GraphSettings> }
  | { type: 'resetAll' };

const STORAGE_KEY = 'feedmix:v1';

export const defaultState = (): AppState => ({
  presetId: 'broiler-starter',
  targets: Object.fromEntries(BIRD_PRESETS.map((p) => [p.id, structuredClone(p.targets)])),
  ingredients: structuredClone(DEFAULT_INGREDIENTS),
  batchKg: 1000,
  currency: '₹',
  graph: { a: 'maize', b: 'soybean-meal', nutrients: ['me', 'cp'], includeLimits: false },
});

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'setPreset':
      return { ...state, presetId: action.id };
    case 'setTarget': {
      const current = state.targets[state.presetId];
      return {
        ...state,
        targets: {
          ...state.targets,
          [state.presetId]: { ...current, [action.key]: { ...current[action.key], [action.bound]: action.value } },
        },
      };
    }
    case 'resetTargets': {
      const preset = BIRD_PRESETS.find((p) => p.id === state.presetId)!;
      return { ...state, targets: { ...state.targets, [state.presetId]: structuredClone(preset.targets) } };
    }
    case 'updateIngredient':
      return {
        ...state,
        ingredients: state.ingredients.map((i) => (i.id === action.id ? { ...i, ...action.patch } : i)),
      };
    case 'setIngredientNutrient':
      return {
        ...state,
        ingredients: state.ingredients.map((i) =>
          i.id === action.id ? { ...i, nutrients: { ...i.nutrients, [action.key]: action.value } } : i,
        ),
      };
    case 'addIngredient': {
      const id = `custom-${Date.now().toString(36)}`;
      const n = state.ingredients.filter((i) => i.id.startsWith('custom-')).length + 1;
      const ing: Ingredient = { id, name: `Custom ingredient ${n}`, enabled: true, price: 20, minPct: 0, maxPct: 20, nutrients: zeroProfile() };
      return { ...state, ingredients: [...state.ingredients, ing] };
    }
    case 'removeIngredient':
      return { ...state, ingredients: state.ingredients.filter((i) => i.id !== action.id) };
    case 'setBatch':
      return { ...state, batchKg: action.kg };
    case 'setCurrency':
      return { ...state, currency: action.symbol };
    case 'setGraph':
      return { ...state, graph: { ...state.graph, ...action.patch } };
    case 'resetAll':
      return defaultState();
  }
}

function load(): AppState {
  const fallback = defaultState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const saved = JSON.parse(raw) as Partial<AppState>;
    return {
      ...fallback,
      ...saved,
      targets: { ...fallback.targets, ...saved.targets },
      graph: { ...fallback.graph, ...saved.graph },
    };
  } catch {
    return fallback;
  }
}

export function useAppState() {
  const [state, dispatch] = useReducer(reducer, undefined, load);
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage unavailable (private mode etc.) — tweaks just won't persist.
    }
  }, [state]);
  return [state, dispatch] as const;
}
