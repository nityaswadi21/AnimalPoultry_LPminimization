import { describe, expect, it } from 'vitest';
import { solveGraphical } from './graphical';
import { solve, type LP } from './simplex';
import { buildTwoVarLP } from './formulate';
import { DEFAULT_INGREDIENTS } from '../data/ingredients';
import { presetById } from '../data/birdTargets';

describe('graphical method', () => {
  it('finds the same optimum as the simplex on a 2-variable diet problem', () => {
    const lp: LP = {
      objective: [0.6, 0.35],
      varNames: ['x', 'y'],
      constraints: [
        { coeffs: [5, 7], rel: '>=', rhs: 8, label: 'A' },
        { coeffs: [4, 2], rel: '>=', rhs: 15, label: 'B' },
        { coeffs: [2, 1], rel: '>=', rhs: 3, label: 'C' },
        { coeffs: [1, 1], rel: '<=', rhs: 10, label: 'cap' },
      ],
    };
    const g = solveGraphical(lp, 10);
    const s = solve(lp);
    expect(g.optimum!.cost).toBeCloseTo(s.value, 6);
    expect(g.optimum!.x).toBeCloseTo(s.x[0], 6);
    expect(g.optimum!.y).toBeCloseTo(s.x[1], 6);
    // Corners: (0, 7.5), (0, 10), (10, 0), (3.75, 0)
    expect(g.vertices).toHaveLength(4);
  });

  it('reports an empty region when constraints conflict', () => {
    const g = solveGraphical({
      objective: [1, 1],
      varNames: ['x', 'y'],
      constraints: [
        { coeffs: [1, 1], rel: '<=', rhs: 1, label: 'a' },
        { coeffs: [1, 1], rel: '>=', rhs: 2, label: 'b' },
      ],
    });
    expect(g.vertices).toHaveLength(0);
    expect(g.optimum).toBeNull();
  });

  it('works for the maize + soybean meal demo', () => {
    const maize = DEFAULT_INGREDIENTS.find((i) => i.id === 'maize')!;
    const sbm = DEFAULT_INGREDIENTS.find((i) => i.id === 'soybean-meal')!;
    const lp = buildTwoVarLP(maize, sbm, presetById('layer-laying').targets, ['me', 'cp'], false);
    const g = solveGraphical(lp);
    const s = solve(lp);
    expect(s.status).toBe('optimal');
    expect(g.optimum!.cost).toBeCloseTo(s.value, 6);
  });
});
