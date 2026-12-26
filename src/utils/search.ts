import { INGREDIENTS, type IngredientDef, type IngredientId } from '../recipes/ingredients';
import { activeMinutes, COUNTRIES, CATEGORIES } from '../recipes';
import type { CategoryId, CountryId, Difficulty, Recipe } from '../recipes/types';

export const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

export interface Filters {
  query: string;
  country: CountryId | null;
  category: CategoryId | null;
  difficulty: Difficulty | null;
  /** Tempo ativo máximo, em minutos. */
  maxMinutes: number | null;
}
export const NO_FILTERS: Filters = { query: '', country: null, category: null, difficulty: null, maxMinutes: null };

const haystack = new Map<string, string>();
function textOf(r: Recipe): string {
  let t = haystack.get(r.id);
  if (!t) {
    t = fold([
      r.name, CATEGORIES[r.category], COUNTRIES.find((c) => c.id === r.country)!.name,
      ...r.ingredients.flatMap((x) => {
        const d = INGREDIENTS[x.id] as IngredientDef;
        return [d.name, d.plural ?? '', d.alias ?? ''];
      }),
    ].join(' | '));
    haystack.set(r.id, t);
  }
  return t;
}

/** Todas as palavras precisam aparecer: "tomate manjericão" encontra receitas com os dois. */
export function searchRecipes(recipes: Recipe[], f: Filters): Recipe[] {
  const words = fold(f.query).split(/[\s,]+/).filter(Boolean);
  const hits = recipes.filter((r) =>
    (!f.country || r.country === f.country) && (!f.category || r.category === f.category) &&
    (!f.difficulty || r.difficulty === f.difficulty) && (!f.maxMinutes || activeMinutes(r) <= f.maxMinutes) &&
    words.every((w) => textOf(r).includes(w)));
  if (!words.length) return hits;
  const inName = (r: Recipe) => (words.every((w) => fold(r.name).includes(w)) ? 0 : 1);
  return hits.sort((a, b) => inName(a) - inName(b));
}

export function searchIngredients(ids: IngredientId[], query: string): IngredientId[] {
  const q = fold(query);
  if (!q) return ids;
  return ids.filter((id) => {
    const d = INGREDIENTS[id] as IngredientDef;
    return fold(`${d.name} ${d.plural ?? ''} ${d.alias ?? ''}`).includes(q);
  });
}
