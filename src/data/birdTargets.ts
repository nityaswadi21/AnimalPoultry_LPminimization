import type { NutrientKey } from './nutrients';

export interface Bound {
  min: number | null;
  max: number | null;
}

export type Targets = Record<NutrientKey, Bound>;

export interface BirdPreset {
  id: string;
  name: string;
  group: string;
  targets: Targets;
}

const t = (
  me: [number, number],
  cp: [number, number],
  ca: [number, number],
  avp: [number, number],
  lys: number,
  met: number,
  cfMax: number,
  na: [number, number],
): Targets => ({
  me: { min: me[0], max: me[1] },
  cp: { min: cp[0], max: cp[1] },
  ca: { min: ca[0], max: ca[1] },
  avp: { min: avp[0], max: avp[1] },
  lys: { min: lys, max: null },
  met: { min: met, max: null },
  cf: { min: null, max: cfMax },
  na: { min: na[0], max: na[1] },
});

// Typical commercial specifications (as-fed). Edit them in the app to match
// your breed guide.
export const BIRD_PRESETS: BirdPreset[] = [
  {
    id: 'broiler-starter', name: 'Broiler starter (0–10 days)', group: 'Broiler',
    targets: t([2900, 3100], [22, 24], [0.9, 1.1], [0.45, 0.6], 1.2, 0.5, 4.5, [0.16, 0.22]),
  },
  {
    id: 'broiler-grower', name: 'Broiler grower (11–24 days)', group: 'Broiler',
    targets: t([3000, 3150], [20, 22], [0.85, 1.0], [0.42, 0.55], 1.05, 0.45, 5, [0.15, 0.22]),
  },
  {
    id: 'broiler-finisher', name: 'Broiler finisher (25 days +)', group: 'Broiler',
    targets: t([3050, 3200], [18.5, 20.5], [0.8, 0.95], [0.4, 0.5], 0.95, 0.42, 5, [0.15, 0.22]),
  },
  {
    id: 'layer-chick', name: 'Layer chick (0–8 weeks)', group: 'Layer',
    targets: t([2750, 2900], [19, 21], [0.9, 1.1], [0.42, 0.5], 1.0, 0.42, 5, [0.15, 0.2]),
  },
  {
    id: 'layer-grower', name: 'Layer grower (9–18 weeks)', group: 'Layer',
    targets: t([2600, 2800], [15, 17], [0.9, 1.1], [0.38, 0.48], 0.75, 0.35, 7, [0.15, 0.2]),
  },
  {
    id: 'layer-laying', name: 'Layer in lay (peak)', group: 'Layer',
    targets: t([2650, 2800], [16.5, 18], [3.6, 4.2], [0.38, 0.48], 0.8, 0.38, 6, [0.15, 0.2]),
  },
  {
    id: 'backyard', name: 'Country / backyard bird', group: 'Other',
    targets: t([2600, 2800], [16, 18], [1.0, 2.5], [0.35, 0.5], 0.75, 0.32, 8, [0.15, 0.22]),
  },
];

export const presetById = (id: string) => BIRD_PRESETS.find((p) => p.id === id) ?? BIRD_PRESETS[0];
