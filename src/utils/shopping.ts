/** Lista de compras: soma ingredientes de várias receitas na mesma dimensão. */
import { INGREDIENTS, PANTRY_CATEGORIES, type IngredientDef, type IngredientId, type PantryCategory } from '../recipes/ingredients';
import type { Recipe, Unit } from '../recipes/types';
import { formatMass, formatMl, formatVolume, ML } from './quantity';

export interface PlannedMeal { recipe: Recipe; servings: number }

type Dimension = 'massa' | 'volume' | 'caseiro' | 'un' | 'dente' | 'folha' | 'ramo' | 'fatia' | 'gosto';

export interface ShoppingItem {
  id: IngredientId;
  name: string;
  category: PantryCategory;
  text: string;
  recipes: string[];
  /** Só aparece como opcional se for opcional em todas as receitas. */
  optional: boolean;
}

/** Líquidos comprados em garrafa: xícaras e colheres somam em ml. */
const dimensionOf = (unit: Unit): Dimension =>
  unit === 'g' ? 'massa' : unit === 'ml' ? 'volume'
    : unit === 'xicara' || unit === 'sopa' || unit === 'cha' || unit === 'pitada' ? 'caseiro' : unit;

export function buildShoppingList(meals: PlannedMeal[], owned: ReadonlySet<IngredientId>): ShoppingItem[] {
  const acc = new Map<IngredientId, { dims: Map<Dimension, number>; recipes: Set<string>; optional: boolean }>();
  for (const { recipe, servings } of meals) {
    const factor = servings / recipe.servings;
    for (const x of recipe.ingredients) {
      if (x.id === 'agua' || owned.has(x.id)) continue;
      const entry = acc.get(x.id) ?? { dims: new Map(), recipes: new Set<string>(), optional: true };
      const dim = dimensionOf(x.unit);
      const base = (x.qty ?? 0) * factor * (x.unit === 'pitada' ? 5 / 16 : ML[x.unit] ?? 1);
      entry.dims.set(dim, (entry.dims.get(dim) ?? 0) + base);
      entry.recipes.add(recipe.name);
      entry.optional &&= !!x.optional;
      acc.set(x.id, entry);
    }
  }
  const rank = new Map(PANTRY_CATEGORIES.map((c, n) => [c.id, n]));
  return [...acc].map(([id, e]) => {
    const d = INGREDIENTS[id] as IngredientDef;
    // Volume caseiro e ml são a mesma dimensão física: junta quando os dois aparecem.
    if (e.dims.has('volume') && e.dims.has('caseiro')) {
      e.dims.set('volume', e.dims.get('volume')! + e.dims.get('caseiro')!);
      e.dims.delete('caseiro');
    }
    const units = Math.ceil((e.dims.get('un') ?? 0) - 1e-6);
    const text = [...e.dims].filter(([k]) => k !== 'gosto').map(([k, v]) => write(k, v)).join(' + ');
    return {
      id, category: d.cat, recipes: [...e.recipes], optional: e.optional,
      name: units >= 2 && d.plural ? d.plural : d.name,
      text: text || 'a gosto',
    };
  }).sort((a, b) => rank.get(a.category)! - rank.get(b.category)! || a.name.localeCompare(b.name, 'pt-BR'));
}

function write(dim: Dimension, v: number): string {
  const n = Math.ceil(v - 1e-6);
  switch (dim) {
    case 'massa': return formatMass(Math.ceil(v - 1e-6));
    case 'volume': return formatMl(Math.ceil(v - 1e-6));
    case 'caseiro': return formatVolume(v);
    case 'un': return `${n} un.`;
    case 'dente': return `${n} ${n > 1 ? 'dentes' : 'dente'}`;
    case 'folha': return `${n} ${n > 1 ? 'folhas' : 'folha'}`;
    case 'ramo': return `${n} ${n > 1 ? 'ramos' : 'ramo'}`;
    case 'fatia': return `${n} ${n > 1 ? 'fatias' : 'fatia'}`;
    default: return '';
  }
}
