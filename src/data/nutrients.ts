export const NUTRIENT_KEYS = ['me', 'cp', 'ca', 'avp', 'lys', 'met', 'cf', 'na'] as const;

export type NutrientKey = (typeof NUTRIENT_KEYS)[number];

export type NutrientProfile = Record<NutrientKey, number>;

export interface NutrientInfo {
  key: NutrientKey;
  name: string;
  short: string;
  unit: string;
}

export const NUTRIENTS: Record<NutrientKey, NutrientInfo> = {
  me: { key: 'me', name: 'Metabolisable energy', short: 'ME', unit: 'kcal/kg' },
  cp: { key: 'cp', name: 'Crude protein', short: 'CP', unit: '%' },
  ca: { key: 'ca', name: 'Calcium', short: 'Ca', unit: '%' },
  avp: { key: 'avp', name: 'Available phosphorus', short: 'Av. P', unit: '%' },
  lys: { key: 'lys', name: 'Lysine', short: 'Lys', unit: '%' },
  met: { key: 'met', name: 'Methionine', short: 'Met', unit: '%' },
  cf: { key: 'cf', name: 'Crude fibre', short: 'CF', unit: '%' },
  na: { key: 'na', name: 'Sodium', short: 'Na', unit: '%' },
};

export const zeroProfile = (): NutrientProfile => ({
  me: 0,
  cp: 0,
  ca: 0,
  avp: 0,
  lys: 0,
  met: 0,
  cf: 0,
  na: 0,
});
