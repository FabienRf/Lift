/**
 * Plate calculator. "what do I actually load on the bar for 102.5 kg?"
 */

import type { WeightUnit } from './types.ts';

export interface PlateSpec {
  /** Plate denomination, in kilograms (storage unit). */
  weightKg: number;
  /** How many of this plate the user owns *in total*, not per side. */
  count: number;
  /** True only for manually added plates, which are the only ones deletable. */
  isCustom?: boolean;
}

export interface BarOption {
  id: string;
  name: string;
  /** Bar weight, in kilograms (storage unit). */
  weightKg: number;
  /** True only for manually added bars, which are the only ones deletable. */
  isCustom?: boolean;
}

export interface LoadedPlate {
  weightKg: number;
  /** Plates of this size to put on **each** side. */
  perSide: number;
}

export interface PlateResult {
  plates: LoadedPlate[];
  /** Weight actually achievable with the available plates. */
  achievedKg: number;
  /** Target minus achieved. Non-zero means the target isn't loadable. */
  remainderKg: number;
  exact: boolean;
  /** Set when the target is below the bar itself. */
  belowBar: boolean;
}

/** Plates found in a typical kg gym. */
export const DEFAULT_PLATES_KG: PlateSpec[] = [
  { weightKg: 25, count: 8 },
  { weightKg: 20, count: 8 },
  { weightKg: 15, count: 4 },
  { weightKg: 10, count: 4 },
  { weightKg: 5, count: 4 },
  { weightKg: 2.5, count: 4 },
  { weightKg: 1.25, count: 4 },
];

/** Plates found in a typical lb gym, expressed in kg for storage consistency. */
export const DEFAULT_PLATES_LB: PlateSpec[] = [
  { weightKg: 20.4117, count: 8 }, // 45 lb
  { weightKg: 15.8757, count: 4 }, // 35 lb
  { weightKg: 11.3398, count: 4 }, // 25 lb
  { weightKg: 4.5359, count: 4 }, // 10 lb
  { weightKg: 2.2679, count: 4 }, // 5 lb
  { weightKg: 1.1339, count: 4 }, // 2.5 lb
];

export const DEFAULT_BAR_KG = 20;
export const DEFAULT_BAR_LB_IN_KG = 20.4117; // 45 lb

/** Total plates assigned when toggled ON (10 pairs per side). */
export const ENABLED_PLATE_COUNT = 20;

export const DEFAULT_BAR_OPTIONS_KG: readonly BarOption[] = [
  { id: 'standard', name: 'Standard', weightKg: 20, isCustom: false },
  { id: 'short', name: 'Short', weightKg: 15, isCustom: false },
  { id: 'ez', name: 'EZ Bar', weightKg: 7.5, isCustom: false },
  { id: 'none', name: 'No bar', weightKg: 0, isCustom: false },
];

export const DEFAULT_BAR_OPTIONS_LB: readonly BarOption[] = [
  { id: 'standard', name: 'Standard', weightKg: 20.4117, isCustom: false }, // 45 lb
  { id: 'short', name: 'Short', weightKg: 15.8757, isCustom: false }, // 35 lb
  { id: 'ez', name: 'EZ Bar', weightKg: 6.8039, isCustom: false }, // 15 lb
  { id: 'none', name: 'No bar', weightKg: 0, isCustom: false }, // 0 lb
];

const WEIGHT_MATCH_TOLERANCE = 0.01;

export function defaultPlates(unit: WeightUnit): PlateSpec[] {
  return unit === 'kg' ? DEFAULT_PLATES_KG : DEFAULT_PLATES_LB;
}

export function defaultBarOptions(unit: WeightUnit): BarOption[] {
  return (unit === 'kg' ? DEFAULT_BAR_OPTIONS_KG : DEFAULT_BAR_OPTIONS_LB).map((bar) => ({
    ...bar,
  }));
}

export function defaultBarKg(unit: WeightUnit): number {
  return unit === 'kg' ? DEFAULT_BAR_KG : DEFAULT_BAR_LB_IN_KG;
}

export function resolvePlateInventory(
  unit: WeightUnit,
  custom?: Partial<Record<WeightUnit, PlateSpec[]>>,
): PlateSpec[] {
  return custom?.[unit] ?? defaultPlates(unit);
}

export function resolveBarOptions(
  unit: WeightUnit,
  custom?: Partial<Record<WeightUnit, BarOption[]>>,
): BarOption[] {
  const configured = custom?.[unit];
  return configured && configured.length > 0 ? configured : defaultBarOptions(unit);
}

export function togglePlate(inventory: readonly PlateSpec[], weightKg: number): PlateSpec[] {
  return inventory
    .map((plate) =>
      Math.abs(plate.weightKg - weightKg) < WEIGHT_MATCH_TOLERANCE
        ? { ...plate, count: plate.count >= 2 ? 0 : ENABLED_PLATE_COUNT }
        : plate,
    )
    .sort((a, b) => b.weightKg - a.weightKg);
}

export function upsertPlate(
  inventory: readonly PlateSpec[],
  weightKg: number,
  count: number,
  replaceWeightKg?: number,
  isCustom?: boolean,
): PlateSpec[] {
  if (!Number.isFinite(weightKg) || weightKg <= 0) return [...inventory];

  const replaced =
    replaceWeightKg !== undefined
      ? inventory.find((plate) => Math.abs(plate.weightKg - replaceWeightKg) < WEIGHT_MATCH_TOLERANCE)
      : undefined;
  const colliding = inventory.find((plate) => Math.abs(plate.weightKg - weightKg) < WEIGHT_MATCH_TOLERANCE);

  const next = inventory.filter((plate) => {
    if (replaceWeightKg !== undefined && Math.abs(plate.weightKg - replaceWeightKg) < WEIGHT_MATCH_TOLERANCE) {
      return false;
    }
    return Math.abs(plate.weightKg - weightKg) >= WEIGHT_MATCH_TOLERANCE;
  });

  const resolvedCustom =
    isCustom !== undefined
      ? isCustom
      : replaced !== undefined
        ? Boolean(replaced.isCustom)
        : colliding !== undefined
          ? Boolean(colliding.isCustom)
          : true;

  next.push({ weightKg, count: Math.max(0, Math.round(count)), isCustom: resolvedCustom });
  return next.sort((a, b) => b.weightKg - a.weightKg);
}

export function removePlate(inventory: readonly PlateSpec[], weightKg: number): PlateSpec[] {
  return inventory.filter(
    (plate) => !(plate.isCustom && Math.abs(plate.weightKg - weightKg) < WEIGHT_MATCH_TOLERANCE),
  );
}

export function upsertBarOption(
  bars: readonly BarOption[],
  input: { id?: string; name: string; weightKg: number; isCustom?: boolean },
): BarOption[] {
  const name = input.name.trim();
  if (!name || !Number.isFinite(input.weightKg) || input.weightKg < 0) return [...bars];

  if (input.id !== undefined) {
    const idx = bars.findIndex((bar) => bar.id === input.id);
    if (idx !== -1) {
      const existing = bars[idx]!;
      return bars.map((bar, i) =>
        i === idx
          ? {
              ...bar,
              name,
              weightKg: input.weightKg,
              isCustom: input.isCustom !== undefined ? input.isCustom : Boolean(existing.isCustom),
            }
          : bar,
      );
    }
  }

  const id = input.id ?? `custom-${Date.now()}-${Math.round(input.weightKg * 100)}`;
  return [...bars, { id, name, weightKg: input.weightKg, isCustom: input.isCustom ?? true }];
}

export function removeBarOption(bars: readonly BarOption[], id: string): BarOption[] {
  return bars.filter((bar) => !(bar.isCustom && bar.id === id));
}

/**
 * Works out the plate loading for a target weight.
 *
 * Greedy heaviest-first, which is provably optimal for real plate sets because
 * each denomination divides evenly into the ones above it. It also matches what
 * lifters actually do. Nobody loads 102.5 kg as eight 5s and a 2.5.
 *
 * Plates are placed in pairs; an odd plate can't be balanced on a barbell, so
 * the per-side count is what we solve for.
 */
export function calculatePlates(
  targetKg: number,
  barKg: number,
  inventory: readonly PlateSpec[] = DEFAULT_PLATES_KG,
): PlateResult {
  if (targetKg < barKg) {
    return {
      plates: [],
      achievedKg: barKg,
      remainderKg: targetKg - barKg,
      exact: false,
      belowBar: true,
    };
  }

  // Solve one side; the bar is symmetric.
  let remainingPerSide = (targetKg - barKg) / 2;

  const sorted = [...inventory].sort((a, b) => b.weightKg - a.weightKg);
  const plates: LoadedPlate[] = [];

  for (const spec of sorted) {
    /**
     * `- EPSILON`, matching the tolerance the line below already applies.
     *
     * Without it this test is exact where every other comparison here is not,
     * and the gap shows up in pounds. A pound plate converted to kilograms is
     * never round, so a remainder that should be exactly one plate lands a
     * float's width under it and the plate is skipped: `calculatePlates` can be
     * handed a weight it built itself and report it as unloadable, leaving a
     * remainder of the very plate it just used. Reachable at ordinary gym
     * numbers, not only at contrived ones: a 45 lb bar with 25s and 2.5s
     * reproduces it.
     */
    if (remainingPerSide < spec.weightKg - EPSILON) continue;

    const pairsOwned = Math.floor(spec.count / 2);
    if (pairsOwned === 0) continue;

    const wanted = Math.floor(remainingPerSide / spec.weightKg + EPSILON);
    const perSide = Math.min(wanted, pairsOwned);
    if (perSide === 0) continue;

    plates.push({ weightKg: spec.weightKg, perSide });
    remainingPerSide -= perSide * spec.weightKg;
  }

  const achievedKg = barKg + plates.reduce((sum, p) => sum + p.weightKg * p.perSide * 2, 0);
  const remainderKg = targetKg - achievedKg;

  return {
    plates,
    achievedKg,
    remainderKg,
    exact: Math.abs(remainderKg) < EPSILON,
    belowBar: false,
  };
}

// Floating-point slack. Plate maths in lb-converted-to-kg produces values like
// 20.411699999999996, and a naive comparison would drop a plate.
const EPSILON = 1e-6;

/**
 * The nearest weights *below and above* a target that are actually loadable.
 * Used to suggest a correction when the entered weight can't be made.
 */
export function nearestLoadable(
  targetKg: number,
  barKg: number,
  inventory: readonly PlateSpec[] = DEFAULT_PLATES_KG,
): { below: number; above: number } {
  const smallest = [...inventory]
    .filter((p) => p.count >= 2)
    .sort((a, b) => a.weightKg - b.weightKg)[0];

  const step = smallest ? smallest.weightKg * 2 : 1;
  const below = calculatePlates(targetKg, barKg, inventory).achievedKg;

  return { below, above: below + step };
}
