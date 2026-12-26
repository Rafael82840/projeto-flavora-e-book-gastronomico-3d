/** Ponto de entrada da base. Para incluir uma receita, adicione-a ao arquivo do país. */
import { brasil } from './brasil';
import { italia } from './italia';
import { mexico } from './mexico';
import { japao } from './japao';
import { grecia } from './grecia';
import { franca } from './franca';
import { INGREDIENTS } from './ingredients';
import type { AllergenId, Recipe } from './types';

export const RECIPES: Recipe[] = [...brasil, ...italia, ...mexico, ...japao, ...grecia, ...franca];

const byId = new Map(RECIPES.map((r) => [r.id, r]));
export const recipe = (id: string): Recipe | undefined => byId.get(id);

export const totalMinutes = (r: Recipe) => r.prep + r.cook + r.rest;
/** Tempo com a mão na massa, sem descansos. É o que os filtros usam. */
export const activeMinutes = (r: Recipe) => r.prep + r.cook;

/** Alergênicos deduzidos dos ingredientes obrigatórios e opcionais. */
export function allergensOf(r: Recipe): AllergenId[] {
  const set = new Set<AllergenId>();
  for (const x of r.ingredients) for (const a of (INGREDIENTS[x.id] as { allergens?: AllergenId[] }).allergens ?? []) set.add(a);
  return [...set];
}

/** Receitas já preparadas e aprovadas em uma cozinha de verdade. Inclua o id só depois do teste. */
export const KITCHEN_TESTED: string[] = [];
/** As demais mostram o aviso de validação pendente no aplicativo. */
export const PENDING_KITCHEN_TEST: string[] = RECIPES.map((r) => r.id).filter((id) => !KITCHEN_TESTED.includes(id));

export * from './types';
export * from './ingredients';
export * from './countries';
export * from './labels';
export { SOURCES } from './sources';
