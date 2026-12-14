import { describe, expect, it } from 'vitest';
import { formulate } from './formulate';
import { DEFAULT_INGREDIENTS } from '../data/ingredients';
import { BIRD_PRESETS, presetById } from '../data/birdTargets';

describe('formulate', () => {
  it.each(BIRD_PRESETS.map((p) => [p.name, p] as const))('%s is feasible with default ingredients', (_, preset) => {
    const f = formulate(DEFAULT_INGREDIENTS, preset.targets, 1000);
    expect(f.status).toBe('optimal');
    expect(f.mix.reduce((s, l) => s + l.pct, 0)).toBeCloseTo(100, 6);
    expect(f.nutrients.every((n) => n.ok)).toBe(true);
    expect(f.costPerKg).toBeGreaterThan(0);
    // Each limit respected.
    for (const line of f.mix) {
      const ing = DEFAULT_INGREDIENTS.find((i) => i.id === line.id)!;
      expect(line.pct).toBeLessThanOrEqual(ing.maxPct + 1e-6);
      expect(line.pct).toBeGreaterThanOrEqual(ing.minPct - 1e-6);
    }
  });

  it('names the nutrient that cannot be met', () => {
    const targets = structuredClone(presetById('broiler-starter').targets);
    targets.cp.min = 40;
    targets.cp.max = 42;
    const f = formulate(DEFAULT_INGREDIENTS, targets, 1000);
    expect(f.status).toBe('infeasible');
    expect(f.approximate).toBe(true);
    expect(f.problems.some((p) => p.startsWith('CP ≥ 40'))).toBe(true);
  });

  it('shifts away from an ingredient when its price rises', () => {
    const preset = presetById('broiler-grower');
    const base = formulate(DEFAULT_INGREDIENTS, preset.targets, 1000);
    const pricier = DEFAULT_INGREDIENTS.map((i) => (i.id === 'soybean-meal' ? { ...i, price: 90 } : i));
    const after = formulate(pricier, preset.targets, 1000);
    const share = (f: typeof base) => f.mix.find((l) => l.id === 'soybean-meal')?.pct ?? 0;
    expect(share(after)).toBeLessThan(share(base));
  });
});
