import { type NutrientProfile, zeroProfile } from './nutrients';

export interface Ingredient {
  id: string;
  name: string;
  enabled: boolean;
  /** Price per kg in the user's currency. */
  price: number;
  /** Inclusion limits as % of the mix. */
  minPct: number;
  maxPct: number;
  nutrients: NutrientProfile;
}

// Typical as-fed composition (NRC / Feedipedia style averages). Prices are
// rough Indian market figures in ₹/kg; every value is editable in the app.
const n = (p: Partial<NutrientProfile>): NutrientProfile => ({ ...zeroProfile(), ...p });

export const DEFAULT_INGREDIENTS: Ingredient[] = [
  {
    id: 'maize', name: 'Maize', enabled: true, price: 24, minPct: 0, maxPct: 70,
    nutrients: n({ me: 3350, cp: 8.5, ca: 0.02, avp: 0.08, lys: 0.25, met: 0.18, cf: 2.2, na: 0.02 }),
  },
  {
    id: 'broken-rice', name: 'Broken rice', enabled: true, price: 22, minPct: 0, maxPct: 30,
    nutrients: n({ me: 3250, cp: 8.0, ca: 0.04, avp: 0.06, lys: 0.28, met: 0.18, cf: 1.0, na: 0.03 }),
  },
  {
    id: 'wheat-bran', name: 'Wheat bran', enabled: true, price: 18, minPct: 0, maxPct: 15,
    nutrients: n({ me: 1300, cp: 15.5, ca: 0.12, avp: 0.3, lys: 0.6, met: 0.22, cf: 10.5, na: 0.05 }),
  },
  {
    id: 'rice-polish', name: 'Rice polish', enabled: true, price: 20, minPct: 0, maxPct: 15,
    nutrients: n({ me: 2800, cp: 12.5, ca: 0.07, avp: 0.25, lys: 0.55, met: 0.25, cf: 6.0, na: 0.03 }),
  },
  {
    id: 'soybean-meal', name: 'Soybean meal (46% CP)', enabled: true, price: 48, minPct: 0, maxPct: 40,
    nutrients: n({ me: 2230, cp: 46, ca: 0.3, avp: 0.22, lys: 2.85, met: 0.63, cf: 5.0, na: 0.02 }),
  },
  {
    id: 'groundnut-cake', name: 'Groundnut cake', enabled: true, price: 40, minPct: 0, maxPct: 10,
    nutrients: n({ me: 2500, cp: 42, ca: 0.15, avp: 0.2, lys: 1.5, met: 0.45, cf: 7.0, na: 0.05 }),
  },
  {
    id: 'sunflower-cake', name: 'Sunflower cake', enabled: true, price: 30, minPct: 0, maxPct: 10,
    nutrients: n({ me: 1550, cp: 34, ca: 0.35, avp: 0.25, lys: 1.15, met: 0.75, cf: 15, na: 0.05 }),
  },
  {
    id: 'fish-meal', name: 'Fish meal', enabled: true, price: 70, minPct: 0, maxPct: 8,
    nutrients: n({ me: 2800, cp: 55, ca: 5.0, avp: 2.5, lys: 4.0, met: 1.5, cf: 1.0, na: 0.9 }),
  },
  {
    id: 'veg-oil', name: 'Vegetable oil', enabled: true, price: 110, minPct: 0, maxPct: 4,
    nutrients: n({ me: 8800 }),
  },
  {
    id: 'limestone', name: 'Limestone', enabled: true, price: 6, minPct: 0, maxPct: 12,
    nutrients: n({ ca: 38 }),
  },
  {
    id: 'dcp', name: 'Dicalcium phosphate', enabled: true, price: 45, minPct: 0, maxPct: 3,
    nutrients: n({ ca: 23, avp: 18 }),
  },
  {
    id: 'salt', name: 'Salt', enabled: true, price: 10, minPct: 0, maxPct: 0.5,
    nutrients: n({ na: 39 }),
  },
  {
    id: 'lysine', name: 'L-Lysine HCl', enabled: true, price: 180, minPct: 0, maxPct: 0.5,
    nutrients: n({ cp: 94, lys: 78 }),
  },
  {
    id: 'methionine', name: 'DL-Methionine', enabled: true, price: 300, minPct: 0, maxPct: 0.5,
    nutrients: n({ cp: 58, met: 99 }),
  },
  {
    id: 'premix', name: 'Vitamin–mineral premix', enabled: true, price: 250, minPct: 0.25, maxPct: 0.25,
    nutrients: n({}),
  },
];
