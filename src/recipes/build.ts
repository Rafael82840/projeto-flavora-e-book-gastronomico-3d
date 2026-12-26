/** Atalhos de escrita usados pelos arquivos de cada país. */
import type { IngredientId } from './ingredients';
import type { Recipe, RecipeIngredient, RecipeStep, Unit } from './types';

type Extra = { note?: string; optional?: boolean; subs?: [IngredientId, string][] };

export function i(id: IngredientId, qty: number | null, unit: Unit, x: Extra = {}): RecipeIngredient {
  const { subs, ...rest } = x;
  return { id, qty, unit, ...rest, ...(subs ? { subs: subs.map(([s, note]) => ({ id: s, note })) } : {}) };
}

/** Etapa. O temporizador é [rótulo, minutos]. */
export function s(title: string, text: string, x: { t?: [string, number]; warn?: string } = {}): RecipeStep {
  return {
    title, text,
    ...(x.t ? { timer: { label: x.t[0], seconds: Math.round(x.t[1] * 60) } } : {}),
    ...(x.warn ? { warn: x.warn } : {}),
  };
}

export const define = (r: Recipe[]): Recipe[] => r;
