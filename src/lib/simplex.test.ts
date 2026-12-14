import { describe, expect, it } from 'vitest';
import { solve, type LP } from './simplex';

describe('simplex', () => {
  it('solves a classic 2-variable diet problem', () => {
    // min 0.6x + 0.35y  s.t. 5x + 7y ≥ 8, 4x + 2y ≥ 15, 2x + y ≥ 3
    const lp: LP = {
      objective: [0.6, 0.35],
      varNames: ['x', 'y'],
      constraints: [
        { coeffs: [5, 7], rel: '>=', rhs: 8, label: 'A' },
        { coeffs: [4, 2], rel: '>=', rhs: 15, label: 'B' },
        { coeffs: [2, 1], rel: '>=', rhs: 3, label: 'C' },
      ],
    };
    const r = solve(lp);
    expect(r.status).toBe('optimal');
    // Optimum is x = 3.75, y = 0 → cost 2.25
    expect(r.value).toBeCloseTo(2.25, 6);
    expect(r.x[0]).toBeCloseTo(3.75, 6);
    expect(r.x[1]).toBeCloseTo(0, 6);
  });

  it('handles equality and ≤ rows (max problem written as min)', () => {
    // max 3x + 5y  s.t. x ≤ 4, 2y ≤ 12, 3x + 2y ≤ 18  → x = 2, y = 6, value 36
    const r = solve({
      objective: [-3, -5],
      varNames: ['x', 'y'],
      constraints: [
        { coeffs: [1, 0], rel: '<=', rhs: 4, label: '1' },
        { coeffs: [0, 2], rel: '<=', rhs: 12, label: '2' },
        { coeffs: [3, 2], rel: '<=', rhs: 18, label: '3' },
      ],
    });
    expect(r.status).toBe('optimal');
    expect(r.value).toBeCloseTo(-36, 6);
    expect(r.x).toEqual([expect.closeTo(2, 6), expect.closeTo(6, 6)]);

    const eq = solve({
      objective: [1, 2],
      varNames: ['x', 'y'],
      constraints: [
        { coeffs: [1, 1], rel: '=', rhs: 1, label: 'sum' },
        { coeffs: [1, 0], rel: '<=', rhs: 0.3, label: 'cap' },
      ],
    });
    expect(eq.x[0]).toBeCloseTo(0.3, 6);
    expect(eq.value).toBeCloseTo(1.7, 6);
  });

  it('detects infeasible and unbounded problems', () => {
    const infeasible = solve({
      objective: [1],
      varNames: ['x'],
      constraints: [
        { coeffs: [1], rel: '>=', rhs: 2, label: 'lo' },
        { coeffs: [1], rel: '<=', rhs: 1, label: 'hi' },
      ],
    });
    expect(infeasible.status).toBe('infeasible');

    const unbounded = solve({
      objective: [-1, 0],
      varNames: ['x', 'y'],
      constraints: [{ coeffs: [1, -1], rel: '>=', rhs: 0, label: 'r' }],
    });
    expect(unbounded.status).toBe('unbounded');
  });

  it('records a trace that ends at the reported optimum', () => {
    const r = solve(
      {
        objective: [2, 3],
        varNames: ['x', 'y'],
        constraints: [
          { coeffs: [1, 1], rel: '>=', rhs: 4, label: 'a' },
          { coeffs: [1, 3], rel: '>=', rhs: 6, label: 'b' },
        ],
      },
      { trace: true },
    );
    expect(r.status).toBe('optimal');
    const last = r.steps[r.steps.length - 1];
    expect(last.kind).toBe('optimal');
    expect(last.phase).toBe(2);
    expect(last.objective).toBeCloseTo(r.value, 9);
    expect(r.steps.some((s) => s.phase === 1)).toBe(true);
    for (const s of r.steps.filter((s) => s.kind === 'pivot')) {
      expect(s.entering).not.toBeNull();
      expect(s.leaving).not.toBeNull();
      expect(s.reducedCosts[s.entering!]).toBeLessThan(0);
    }
  });
});
