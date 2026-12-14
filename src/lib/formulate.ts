import type { Ingredient } from '../data/ingredients';
import type { Targets } from '../data/birdTargets';
import { NUTRIENT_KEYS, NUTRIENTS, type NutrientKey } from '../data/nutrients';
import { solve, type Constraint, type LP, type SolveResult } from './simplex';

export interface MixLine {
  id: string;
  name: string;
  pct: number;
  kg: number;
  cost: number;
}

export interface NutrientCheck {
  key: NutrientKey;
  value: number;
  min: number | null;
  max: number | null;
  ok: boolean;
}

export interface Formulation {
  status: SolveResult['status'];
  lp: LP;
  solution: SolveResult;
  ingredients: Ingredient[];
  mix: MixLine[];
  costPerKg: number;
  batchCost: number;
  nutrients: NutrientCheck[];
  /** Human-readable reasons when the targets can't all be met. */
  problems: string[];
  /** True when `mix` is the closest-possible (target-violating) mix rather than a valid one. */
  approximate: boolean;
}

const fmt = (v: number) => (Math.abs(v) >= 100 ? v.toFixed(0) : +v.toFixed(3) + '');

/** Builds the diet-problem LP: x_i = fraction of ingredient i in 1 kg of feed. */
export function buildLP(ingredients: Ingredient[], targets: Targets): LP {
  const constraints: Constraint[] = [
    { coeffs: ingredients.map(() => 1), rel: '=', rhs: 1, label: 'Total = 100%', group: 'total' },
  ];
  for (const key of NUTRIENT_KEYS) {
    const { min, max } = targets[key];
    const coeffs = ingredients.map((i) => i.nutrients[key]);
    const { short, unit } = NUTRIENTS[key];
    const u = unit === '%' ? '%' : ` ${unit}`;
    if (min !== null) constraints.push({ coeffs, rel: '>=', rhs: min, label: `${short} ≥ ${min}${u}`, group: 'nutrient' });
    if (max !== null) constraints.push({ coeffs, rel: '<=', rhs: max, label: `${short} ≤ ${max}${u}`, group: 'nutrient' });
  }
  ingredients.forEach((ing, k) => {
    const unit = ingredients.map((_, j) => (j === k ? 1 : 0));
    if (ing.minPct > 0)
      constraints.push({ coeffs: unit, rel: '>=', rhs: ing.minPct / 100, label: `${ing.name} ≥ ${ing.minPct}%`, group: 'bound' });
    if (ing.maxPct < 100)
      constraints.push({ coeffs: unit, rel: '<=', rhs: ing.maxPct / 100, label: `${ing.name} ≤ ${ing.maxPct}%`, group: 'bound' });
  });
  return {
    objective: ingredients.map((i) => i.price),
    constraints,
    varNames: ingredients.map((i) => i.name),
  };
}

/**
 * The 2-variable teaching version of the diet problem used by the graphical
 * method: x, y = kg of two ingredients per kg of feed, the remainder being a
 * nutrient-free filler, so the total is "≤ 1 kg" instead of "= 1 kg".
 */
export function buildTwoVarLP(
  a: Ingredient,
  b: Ingredient,
  targets: Targets,
  keys: NutrientKey[],
  includeLimits: boolean,
): LP {
  const pair = [a, b];
  const lp = buildLP(pair, Object.fromEntries(
    NUTRIENT_KEYS.map((k) => [k, keys.includes(k) ? targets[k] : { min: null, max: null }]),
  ) as Targets);
  const constraints = lp.constraints
    .filter((c) => c.group !== 'bound' || includeLimits)
    .map((c) => (c.group === 'total' ? { ...c, rel: '<=' as const, label: 'Total ≤ 1 kg' } : c));
  return { ...lp, constraints };
}

export function nutrientValues(ingredients: Ingredient[], x: number[]): Record<NutrientKey, number> {
  const out = {} as Record<NutrientKey, number>;
  for (const key of NUTRIENT_KEYS) out[key] = ingredients.reduce((s, ing, j) => s + ing.nutrients[key] * x[j], 0);
  return out;
}

/**
 * Re-solves with an "elastic" variable on every nutrient row so the solver can
 * break targets at a heavy penalty. The broken rows are the ones that can't be met.
 */
function diagnose(lp: LP) {
  const nutrientRows = lp.constraints
    .map((c, i) => ({ c, i }))
    .filter(({ c }) => c.group === 'nutrient');
  const extra = nutrientRows.length;
  const elastic: LP = {
    objective: [
      ...lp.objective,
      ...nutrientRows.map(({ c }) => 1e5 / Math.max(Math.abs(c.rhs), 1e-3)),
    ],
    varNames: [...lp.varNames, ...nutrientRows.map(({ c }) => `violation(${c.label})`)],
    constraints: lp.constraints.map((c, i) => {
      const k = nutrientRows.findIndex((r) => r.i === i);
      const tail = new Array(extra).fill(0);
      if (k !== -1) tail[k] = c.rel === '>=' ? 1 : -1;
      return { ...c, coeffs: [...c.coeffs, ...tail] };
    }),
  };
  const res = solve(elastic);
  if (res.status !== 'optimal') return null;
  const n = lp.objective.length;
  const problems: string[] = [];
  nutrientRows.forEach(({ c }, k) => {
    const v = res.x[n + k];
    if (v <= 1e-7) return;
    const achieved = c.rel === '>=' ? c.rhs - v : c.rhs + v;
    problems.push(`${c.label} can't be met — best possible with these ingredients and limits is ${fmt(achieved)}.`);
  });
  return { x: res.x.slice(0, n), problems };
}

export function formulate(allIngredients: Ingredient[], targets: Targets, batchKg: number): Formulation {
  const ingredients = allIngredients.filter((i) => i.enabled);
  const lp = buildLP(ingredients, targets);
  const solution = ingredients.length
    ? solve(lp, { trace: true })
    : { status: 'infeasible' as const, x: [], value: NaN, steps: [], cols: [], rowLabels: [] };

  let x = solution.x;
  let problems: string[] = [];
  let approximate = false;

  if (solution.status === 'infeasible') {
    const minSum = ingredients.reduce((s, i) => s + i.minPct, 0);
    const maxSum = ingredients.reduce((s, i) => s + i.maxPct, 0);
    const bad = ingredients.filter((i) => i.minPct > i.maxPct);
    const badTargets = NUTRIENT_KEYS.filter((k) => targets[k].min !== null && targets[k].max !== null && targets[k].min! > targets[k].max!);
    if (!ingredients.length) problems = ['No ingredients are enabled.'];
    else if (badTargets.length)
      problems = badTargets.map((k) => `${NUTRIENTS[k].name}: minimum ${targets[k].min} is above its maximum ${targets[k].max}.`);
    else if (bad.length) problems = bad.map((i) => `${i.name}: minimum ${i.minPct}% is above its maximum ${i.maxPct}%.`);
    else if (minSum > 100) problems = [`Minimum inclusions add up to ${fmt(minSum)}%, more than 100%.`];
    else if (maxSum < 100) problems = [`Maximum inclusions only add up to ${fmt(maxSum)}% — raise some limits or enable more ingredients.`];
    else {
      const d = diagnose(lp);
      if (d) {
        problems = d.problems;
        x = d.x;
        approximate = true;
      } else problems = ['The targets and limits contradict each other.'];
    }
  }

  const valid = solution.status === 'optimal' || approximate;
  const mix: MixLine[] = valid
    ? ingredients
        .map((ing, j) => ({
          id: ing.id,
          name: ing.name,
          pct: x[j] * 100,
          kg: x[j] * batchKg,
          cost: x[j] * batchKg * ing.price,
        }))
        .filter((l) => l.pct > 1e-6)
        .sort((a, b) => b.pct - a.pct)
    : [];

  const costPerKg = valid ? ingredients.reduce((s, ing, j) => s + ing.price * x[j], 0) : NaN;
  const values = nutrientValues(ingredients, valid ? x : ingredients.map(() => 0));
  const tol = (v: number) => Math.max(1e-6, Math.abs(v) * 1e-6);
  const nutrients: NutrientCheck[] = NUTRIENT_KEYS.map((key) => {
    const { min, max } = targets[key];
    const value = values[key];
    const ok = valid && (min === null || value >= min - tol(min)) && (max === null || value <= max + tol(max));
    return { key, value, min, max, ok };
  });

  return {
    status: solution.status,
    lp,
    solution,
    ingredients,
    mix,
    costPerKg,
    batchCost: costPerKg * batchKg,
    nutrients,
    problems,
    approximate,
  };
}
