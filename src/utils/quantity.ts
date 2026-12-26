/** Recalcula e escreve quantidades. Tudo é proporção exata; o arredondamento acontece só na escrita. */
import { INGREDIENTS, type IngredientDef, type IngredientId } from '../recipes/ingredients';
import type { RecipeIngredient, Unit } from '../recipes/types';

export const MIN_SERVINGS = 1;
export const MAX_SERVINGS = 12;
export const clampServings = (n: number) => Math.min(MAX_SERVINGS, Math.max(MIN_SERVINGS, Math.round(n)));

/** Mililitros de cada medida de volume. */
export const ML: Partial<Record<Unit, number>> = { ml: 1, xicara: 240, sopa: 15, cha: 5 };

/** Ingredientes em que o equivalente em ml faz sentido para quem mede. */
const LIQUID = new Set<IngredientId>([
  'agua', 'leite', 'creme-leite', 'azeite', 'oleo', 'shoyu', 'mirin', 'dashi', 'vinagre',
  'vinagre-arroz', 'oleo-gergelim', 'mel', 'limao', 'limao-siciliano', 'baunilha',
]);

export const scale = (qty: number, from: number, to: number) => (qty * to) / from;

const FRACTIONS: [number, string][] = [
  [0, ''], [1 / 4, '¼'], [1 / 3, '⅓'], [1 / 2, '½'], [2 / 3, '⅔'], [3 / 4, '¾'], [1, ''],
];

/** Fração culinária mais próxima, com o erro absoluto. */
export function toFraction(n: number, allowed = FRACTIONS): { text: string; value: number; error: number } {
  const whole = Math.floor(n + 1e-9);
  const rest = n - whole;
  let best = allowed[0];
  for (const f of allowed) if (Math.abs(f[0] - rest) < Math.abs(best[0] - rest)) best = f;
  const value = whole + best[0];
  const w = best[0] === 1 ? whole + 1 : whole;
  const text = best[1] ? (w > 0 ? `${w}${best[1]}` : best[1]) : String(w);
  return { text, value, error: Math.abs(value - n) };
}

export const decimal = (n: number, digits = 1) =>
  n.toLocaleString('pt-BR', { maximumFractionDigits: digits, minimumFractionDigits: 0, useGrouping: false });

const HALVES = FRACTIONS.filter(([v]) => v === 0 || v === 0.5 || v === 1);
const QUARTERS = FRACTIONS.filter(([v]) => [0, 0.25, 0.5, 0.75, 1].includes(v));
const plural = (n: number, one: string, many: string) => (n >= 2 ? many : one);
const cups = (t: string, v: number) => `${t} ${plural(v, 'xícara', 'xícaras')}`;
const tbsp = (t: string, v: number) => `${t} ${plural(v, 'colher', 'colheres')} de sopa`;
const tsp = (t: string, v: number) => `${t} ${plural(v, 'colher', 'colheres')} de chá`;

/** Escreve um volume em medidas caseiras, com erro de no máximo 4% (ou meia medida mínima). */
export function formatVolume(ml: number): string {
  if (ml < 0.9) return '1 pitada';
  const ok = (value: number, unit: number) => Math.abs(value * unit - ml) <= ml * 0.02 + 1e-6;
  if (ml >= 60) {
    const f = toFraction(ml / 240);
    if (f.value > 0 && ok(f.value, 240)) return cups(f.text, f.value);
  }
  if (ml >= 7.5) {
    const f = toFraction(ml / 15, HALVES);
    if (f.value > 0 && ok(f.value, 15) && f.value <= 8) return tbsp(f.text, f.value);
  }
  if (ml < 15) {
    const f = toFraction(ml / 5, QUARTERS);
    return tsp(f.text === '0' ? '¼' : f.text, f.value);
  }
  if (ml >= 60) {
    const quarters = Math.floor(ml / 60 + 1e-9) / 4;
    const rest = toFraction((ml - quarters * 240) / 15, HALVES);
    const c = toFraction(quarters);
    return rest.value > 0 ? `${cups(c.text, c.value)} + ${tbsp(rest.text, rest.value)}` : cups(c.text, c.value);
  }
  const spoons = Math.floor(ml / 15 + 1e-9);
  const rest = toFraction((ml - spoons * 15) / 5, QUARTERS);
  return rest.value > 0
    ? `${tbsp(String(spoons), spoons)} + ${tsp(rest.text, rest.value)}`
    : tbsp(String(spoons), spoons);
}

export function formatMass(g: number): string {
  if (g >= 1000) return `${decimal(g / 1000, 2)} kg`;
  return `${decimal(g, g < 10 ? 1 : 0)} g`;
}

export function formatMl(ml: number): string {
  if (ml >= 1000) return `${decimal(ml / 1000, 2)} litro${ml >= 2000 ? 's' : ''}`;
  return `${decimal(ml, ml < 10 ? 1 : 0)} ml`;
}

export interface Quantity {
  /** Texto principal: "1½ colher de sopa". */
  text: string;
  /** Equivalente aproximado: "≈ 180 g". */
  alt?: string;
  /** Nome já no singular ou plural correto. */
  name: string;
  /** Liga quantidade e nome: "de" ou nada. */
  joiner: '' | 'de';
}

const COUNT: Partial<Record<Unit, [string, string]>> = {
  dente: ['dente', 'dentes'], folha: ['folha', 'folhas'], ramo: ['ramo', 'ramos'], fatia: ['fatia', 'fatias'],
};

export function formatIngredient(x: Pick<RecipeIngredient, 'id' | 'qty' | 'unit'>, factor = 1): Quantity {
  const d = INGREDIENTS[x.id] as IngredientDef;
  const name = d.name;
  if (x.qty === null || x.unit === 'gosto') return { text: 'a gosto', name, joiner: '' };
  const q = x.qty * factor;
  switch (x.unit) {
    case 'g': return { text: formatMass(q), name, joiner: 'de' };
    case 'ml': {
      const text = formatMl(q);
      return { text, name, joiner: 'de' };
    }
    case 'xicara': case 'sopa': case 'cha': {
      const ml = q * ML[x.unit]!;
      return { text: formatVolume(ml), name, joiner: 'de', ...(LIQUID.has(x.id) && ml >= 5 ? { alt: `≈ ${decimal(ml, 0)} ml` } : {}) };
    }
    case 'pitada': {
      // Dezesseis pitadas equivalem, por convenção, a uma colher de chá.
      if (q >= 4) return { text: formatVolume((q / 16) * 5), name, joiner: 'de' };
      const n = Math.max(1, Math.round(q));
      return { text: `${n} ${n > 1 ? 'pitadas' : 'pitada'}`, name, joiner: 'de' };
    }
    case 'un': {
      const f = toFraction(q);
      const v = f.value > 0 ? f : { text: '¼', value: 0.25 };
      return {
        text: v.text,
        name: v.value >= 2 ? d.plural ?? name : name,
        joiner: '',
        ...(d.each ? { alt: `≈ ${formatMass(q * d.each)}` } : {}),
      };
    }
    default: {
      const [one, many] = COUNT[x.unit]!;
      if (x.unit === 'dente' || x.unit === 'fatia') {
        const f = toFraction(q, HALVES);
        const v = f.value > 0 ? f : { text: '½', value: 0.5 };
        return { text: `${v.text} ${plural(v.value, one, many)}`, name, joiner: 'de' };
      }
      const n = Math.max(1, Math.round(q));
      return { text: `${n} ${plural(n, one, many)}`, name, joiner: 'de' };
    }
  }
}

/** Frase completa, usada na narração e na cópia de listas. */
export function ingredientLine(x: RecipeIngredient, factor = 1): string {
  const q = formatIngredient(x, factor);
  if (q.text === 'a gosto') return `${q.name} a gosto`;
  return [q.text, q.joiner, q.name].filter(Boolean).join(' ') + (x.note ? `, ${x.note}` : '');
}

export function formatMinutes(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}
