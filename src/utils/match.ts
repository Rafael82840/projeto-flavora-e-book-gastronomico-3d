/** Combina o que há na geladeira com a base de receitas. */
import { INGREDIENTS, type IngredientDef, type IngredientId } from '../recipes/ingredients';
import type { Recipe, RecipeIngredient, Substitution } from '../recipes/types';

export type MatchStatus = 'pronta' | 'troca' | 'quase' | 'distante';

export interface Match {
  recipe: Recipe;
  /** 0 a 100. Só chega a 100 quando nada falta e nenhuma troca é necessária. */
  percent: number;
  status: MatchStatus;
  have: RecipeIngredient[];
  /** Falta, mas existe na geladeira uma substituição prevista pela receita. */
  covered: { item: RecipeIngredient; sub: Substitution }[];
  missing: RecipeIngredient[];
  optionalMissing: RecipeIngredient[];
}

export interface MatchOptions { assumeStaples: boolean; fewMissing?: number }

const isStaple = (id: IngredientId) => !!(INGREDIENTS[id] as IngredientDef).staple;

/** Peso de uma troca em relação ao ingrediente original. */
const SUB_WEIGHT = 0.75;

export function matchRecipe(recipe: Recipe, pantry: ReadonlySet<IngredientId>, opt: MatchOptions): Match {
  const owns = (id: IngredientId) => id === 'agua' || pantry.has(id) || (opt.assumeStaples && isStaple(id));
  const have: RecipeIngredient[] = [];
  const covered: Match['covered'] = [];
  const missing: RecipeIngredient[] = [];
  const optionalMissing: RecipeIngredient[] = [];
  let total = 0;
  let points = 0;
  let real = 0;

  for (const x of recipe.ingredients) {
    const assumed = x.id === 'agua' || (opt.assumeStaples && isStaple(x.id) && !pantry.has(x.id));
    if (x.optional) {
      (owns(x.id) ? have : optionalMissing).push(x);
      continue;
    }
    // Itens básicos presumidos não contam, para não inflar a porcentagem.
    if (assumed) { have.push(x); continue; }
    total += 1;
    if (owns(x.id)) { have.push(x); points += 1; real += 1; continue; }
    const sub = x.subs?.find((s) => owns(s.id));
    if (sub) { covered.push({ item: x, sub }); points += SUB_WEIGHT; if (pantry.has(sub.id)) real += 1; } else missing.push(x);
  }

  const complete = missing.length === 0;
  // Sem nenhum item real da geladeira não há combinação, mesmo que um básico sirva de troca.
  const raw = total === 0 ? 100 : real === 0 ? 0 : (points / total) * 100;
  const percent = complete && covered.length === 0 ? 100 : Math.min(99, Math.floor(raw));
  const status: MatchStatus = complete
    ? covered.length ? 'troca' : 'pronta'
    : missing.length <= (opt.fewMissing ?? 3) ? 'quase' : 'distante';
  return { recipe, percent, status, have, covered, missing, optionalMissing };
}

const ORDER: Record<MatchStatus, number> = { pronta: 0, troca: 1, quase: 2, distante: 3 };

export function matchAll(recipes: Recipe[], pantry: ReadonlySet<IngredientId>, opt: MatchOptions): Match[] {
  return recipes
    .map((r) => matchRecipe(r, pantry, opt))
    .sort((a, b) =>
      ORDER[a.status] - ORDER[b.status] || b.percent - a.percent ||
      a.missing.length - b.missing.length || a.recipe.name.localeCompare(b.recipe.name, 'pt-BR'));
}
