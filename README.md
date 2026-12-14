# Poultry Feed Mix Planner

A web app that finds the **cheapest feed mix** that still meets a flock's nutritional needs. It treats the problem as a linear programme (the classic diet problem) and solves it with the Simplex method.

*Module 4: Linear Programming (minimisation)*

## Features

- Least-cost mix with cost per kg, batch cost and quantity of each ingredient
- Editable ingredient prices, inclusion limits, nutrient values and targets
- Step-by-step Simplex trace with tableaus (Phase I and Phase II)
- Graphical (corner-point) method for two ingredients
- CSV download and print

## The problem

Let `x_i` be the fraction of ingredient `i` in the mix.

```
Minimise    Z = Σ c_i x_i                    (cost per kg of feed)

Subject to  Σ x_i = 1                        (the mix totals 100%)
            L_j ≤ Σ a_ij x_i ≤ U_j           (nutrient limits)
            l_i ≤ x_i ≤ u_i                  (ingredient limits)
            x_i ≥ 0
```

| Symbol | Meaning |
|---|---|
| `c_i` | price of ingredient `i` (₹/kg) |
| `a_ij` | amount of nutrient `j` in ingredient `i` |
| `L_j`, `U_j` | minimum and maximum for nutrient `j` |
| `l_i`, `u_i` | minimum and maximum share of ingredient `i` |

Nutrients covered: metabolisable energy, crude protein, calcium, available phosphorus, lysine, methionine, crude fibre and sodium.

## Methods

**Two-phase Simplex**

1. Add slack, surplus and artificial variables to put the constraints in standard form.
2. Phase I minimises the sum of the artificial variables to find a feasible mix. If it cannot reach zero, the requirements are infeasible.
3. Phase II starts from that mix and lowers the cost until no reduced cost is negative.

**Graphical method (two ingredients)**

`x` and `y` are the shares of the two chosen ingredients. The rest, `1 − x − y`, is treated as a zero-cost filler with no nutrients. Constraints are drawn as lines, the feasible region is shaded, and the cost is compared at each corner point. This is a simplified teaching view, so its answer differs from the full mix.

## Requirements

- [Node.js](https://nodejs.org) 22.12 or newer (includes npm)
- [Git](https://git-scm.com)
- A modern browser (Chrome, Edge or Firefox)
- An internet connection for the first install

## Run it locally

```bash
git clone https://github.com/nityaswadi21/AnimalPoultry_LPminimization.git
cd AnimalPoultry_LPminimization
npm install
npm run dev
```

Open the address shown in the terminal, usually `http://localhost:5173`. Press `Ctrl + C` to stop.

| Command | Purpose |
|---|---|
| `npm test` | Run the solver tests |
| `npm run build` | Create a production build in `dist/` |
| `npm run preview` | Preview that build |

## How to use

1. Choose a bird type, for example *Broiler starter (0–10 days)*.
2. Adjust nutrient targets, ingredient prices and limits.
3. Read the least-cost mix on the **Formulate** tab.
4. Open **Simplex trace** to follow each pivot.
5. Open **Graphical (2-var)**, pick two ingredients and view the feasible region.

## Built with

React, TypeScript, Vite and Tailwind CSS. The solver is written for this project, and there is no backend.

## Troubleshooting

| Problem | Fix |
|---|---|
| `npm` is not recognised | Install Node.js, then open a new terminal |
| Install or start fails | Check `node -v` is 22.12 or newer, then rerun `npm install` |
| "Infeasible" result | Relax a nutrient target or raise an ingredient's maximum |

## Disclaimer

Ingredient values and prices are illustrative and for academic use. Consult a poultry nutritionist before feeding a real flock.
