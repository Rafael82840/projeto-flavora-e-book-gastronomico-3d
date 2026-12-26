/** Tipos da base de receitas. Nada aqui depende de React, Three.js ou CSS. */
import type { IngredientId } from './ingredients';

export type CountryId = 'brasil' | 'italia' | 'mexico' | 'japao' | 'grecia' | 'franca';

/** Medidas caseiras brasileiras: xícara 240 ml, colher de sopa 15 ml, colher de chá 5 ml. */
export type Unit =
  | 'g' | 'ml' | 'xicara' | 'sopa' | 'cha'
  | 'un' | 'dente' | 'folha' | 'ramo' | 'fatia' | 'pitada' | 'gosto';

export type Difficulty = 'facil' | 'media' | 'avancada';

export type CategoryId =
  | 'cafe' | 'entrada' | 'principal' | 'acompanhamento' | 'lanche' | 'sobremesa';

export type AllergenId =
  | 'gluten' | 'leite' | 'ovo' | 'soja' | 'nozes' | 'gergelim' | 'peixe' | 'mostarda';

export type AmbienceId =
  | 'morango' | 'massas' | 'japao' | 'tropical' | 'chocolate'
  | 'horta' | 'mediterraneo' | 'mexico' | 'dourado' | 'acai';

export interface Substitution {
  /** Ingrediente do catálogo que pode entrar no lugar. */
  id: IngredientId;
  /** O que muda na receita: proporção, sabor ou textura. */
  note: string;
}

export interface RecipeIngredient {
  id: IngredientId;
  qty: number | null;
  unit: Unit;
  note?: string;
  optional?: boolean;
  subs?: Substitution[];
}

export interface RecipeStep {
  title: string;
  text: string;
  timer?: { label: string; seconds: number };
  /** Cuidado de segurança exibido junto da etapa. */
  warn?: string;
}

export interface Source { label: string; url: string }

export interface Recipe {
  id: string;
  name: string;
  country: CountryId;
  category: CategoryId;
  ambience: AmbienceId;
  /** Frase curta usada na tela inicial e no carrossel. */
  tagline: string;
  description: string;
  /** null quando a receita segue a forma tradicional; texto quando é adaptação. */
  adaptation: string | null;
  prep: number;
  cook: number;
  /** Descanso, molho ou geladeira, em minutos. */
  rest: number;
  difficulty: Difficulty;
  servings: number;
  yields?: string;
  ingredients: RecipeIngredient[];
  tools: string[];
  steps: RecipeStep[];
  care: string[];
  allergenNote?: string;
  storage: { text: string; source: keyof typeof import('./sources').SOURCES };
  plating: string;
  curiosity: { text: string; sources: Source[] };
}
