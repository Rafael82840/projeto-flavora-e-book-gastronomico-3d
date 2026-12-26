import { describe, expect, it } from 'vitest';
import { RECIPES, INGREDIENTS, COUNTRIES, SOURCES, allergensOf, recipe, PENDING_KITCHEN_TEST, type IngredientId, type Recipe } from '../../src/recipes';
import { formatIngredient, formatVolume, formatMass, scale, toFraction, clampServings } from '../../src/utils/quantity';
import { matchAll, matchRecipe } from '../../src/utils/match';
import { buildShoppingList } from '../../src/utils/shopping';
import { NO_FILTERS, searchIngredients, searchRecipes } from '../../src/utils/search';
import * as T from '../../src/utils/timer';

describe('base de receitas', () => {
  it('tem 30 receitas, 5 por país, com ids únicos', () => {
    expect(RECIPES).toHaveLength(30);
    expect(new Set(RECIPES.map((r) => r.id)).size).toBe(30);
    for (const c of COUNTRIES) expect(RECIPES.filter((r) => r.country === c.id)).toHaveLength(5);
  });
  it.each(RECIPES.map((r) => [r.name, r] as const))('%s está completa', (_n, r) => {
    expect(r.description.length).toBeGreaterThan(60);
    expect(r.tools.length).toBeGreaterThan(1);
    expect(r.steps.length).toBeGreaterThanOrEqual(4);
    expect(r.care.length).toBeGreaterThan(0);
    expect(r.storage.text.length).toBeGreaterThan(30);
    expect(SOURCES[r.storage.source].url).toMatch(/^https:/);
    expect(r.plating.length).toBeGreaterThan(20);
    expect(r.curiosity.sources.length).toBeGreaterThan(0);
    for (const s of r.curiosity.sources) expect(s.url).toMatch(/^https:\/\//);
    expect(r.ingredients.some((x) => x.subs?.length)).toBe(true);
    for (const x of r.ingredients) {
      expect(INGREDIENTS[x.id], x.id).toBeDefined();
      if (x.unit !== 'gosto') expect(x.qty!).toBeGreaterThan(0);
      for (const s of x.subs ?? []) { expect(INGREDIENTS[s.id]).toBeDefined(); expect(s.id).not.toBe(x.id); }
    }
    expect(new Set(r.ingredients.map((x) => x.id)).size).toBe(r.ingredients.length);
    expect(r.servings).toBeGreaterThanOrEqual(1);
    for (const st of r.steps) if (st.timer) expect(st.timer.seconds).toBeGreaterThan(0);
  });
  it('lista todas como pendentes de teste em cozinha', () => {
    expect(PENDING_KITCHEN_TEST).toHaveLength(30);
  });
  it('deduz alergênicos dos ingredientes', () => {
    expect(allergensOf(recipe('penne-ao-pesto')!).sort()).toEqual(['gluten', 'leite', 'nozes']);
    expect(allergensOf(recipe('tamagoyaki')!)).toContain('peixe');
    expect(allergensOf(recipe('pico-de-gallo')!)).toEqual([]);
  });
  it('não cita calorias nem promessas de saúde', () => {
    const all = JSON.stringify(RECIPES).toLowerCase();
    expect(all).not.toMatch(/caloria|kcal|emagrec|(?<!\p{L})cura(?!\p{L})|previne|antioxidante|detox/u);
  });
});

describe('porções', () => {
  it('escala de forma exata e volta ao original', () => {
    for (let n = 1; n <= 12; n++) expect(scale(scale(300, 4, n), n, 4)).toBeCloseTo(300, 9);
  });
  it('limita de 1 a 12', () => {
    expect([clampServings(0), clampServings(7.4), clampServings(99)]).toEqual([1, 7, 12]);
  });
  it('usa frações e plural corretos', () => {
    expect(toFraction(2.5).text).toBe('2½');
    expect(toFraction(0.333).text).toBe('⅓');
    expect(toFraction(1.99).text).toBe('2');
    expect(formatIngredient({ id: 'tomate', qty: 4, unit: 'un' }, 1 / 4)).toMatchObject({ text: '1', name: 'tomate maduro', alt: '≈ 125 g' });
    expect(formatIngredient({ id: 'tomate', qty: 4, unit: 'un' }, 5 / 4)).toMatchObject({ text: '5', name: 'tomates maduros' });
    expect(formatIngredient({ id: 'ovo', qty: 2, unit: 'un' }, 3 / 4)).toMatchObject({ text: '1½', name: 'ovo', alt: '≈ 75 g' });
  });
  it('troca de unidade quando a medida fica pequena ou grande', () => {
    expect(formatVolume(15)).toBe('1 colher de sopa');
    expect(formatVolume(3.75)).toBe('¾ colher de chá');
    expect(formatVolume(60)).toBe('¼ xícara');
    expect(formatVolume(240)).toBe('1 xícara');
    expect(formatVolume(480)).toBe('2 xícaras');
    expect(formatVolume(20)).toBe('1 colher de sopa + 1 colher de chá');
    expect(formatMass(1250)).toBe('1,25 kg');
    expect(formatMass(999)).toBe('999 g');
    expect(formatIngredient({ id: 'sal', qty: 1, unit: 'pitada' }, 12).text).toBe('¾ colher de chá');
    expect(formatIngredient({ id: 'pimenta', qty: null, unit: 'gosto' }, 9).text).toBe('a gosto');
  });
  it('a escrita em colheres e xícaras fica a no máximo 6% do valor exato, de 1 a 12 porções', () => {
    const FR: Record<string, number> = { '¼': 0.25, '⅓': 1 / 3, '½': 0.5, '⅔': 2 / 3, '¾': 0.75 };
    const num = (s: string) => { const m = s.match(/^(\d*)([¼⅓½⅔¾]?)$/)!; return Number(m[1] || 0) + (m[2] ? FR[m[2]] : 0); };
    const parse = (t: string) => t.split(' + ').reduce((sum, p) => {
      const n = num(p.split(' ')[0]);
      return sum + n * (p.includes('xícara') ? 240 : p.includes('sopa') ? 15 : 5);
    }, 0);
    for (const r of RECIPES) for (const x of r.ingredients) {
      const u = { xicara: 240, sopa: 15, cha: 5 }[x.unit as 'sopa'];
      if (!u) continue;
      for (let n = 1; n <= 12; n++) {
        const ml = x.qty! * u * n / r.servings;
        const text = formatVolume(ml);
        if (text === '1 pitada') { expect(ml).toBeLessThan(0.9); continue; }
        expect(Math.abs(parse(text) - ml), `${r.id} ${x.id} ${n}: ${ml} → ${text}`).toBeLessThanOrEqual(Math.max(ml * 0.06, 0.65));
      }
    }
  });
});

describe('geladeira', () => {
  const caprese = recipe('salada-caprese')!;
  const opt = { assumeStaples: true };
  const P = (...a: IngredientId[]) => new Set<IngredientId>(a);
  it('marca 100% só com tudo em casa', () => {
    expect(matchRecipe(caprese, P('tomate', 'bufala', 'manjericao'), opt)).toMatchObject({ percent: 100, status: 'pronta' });
  });
  it('reconhece troca prevista e não chama de 100%', () => {
    const m = matchRecipe(caprese, P('tomate', 'mucarela', 'manjericao'), opt);
    expect(m.status).toBe('troca');
    expect(m.percent).toBe(91);
    expect(m.covered[0].sub.id).toBe('mucarela');
  });
  it('lista o que falta', () => {
    const m = matchRecipe(caprese, P('tomate'), opt);
    expect(m.missing.map((x) => x.id)).toEqual(['bufala', 'manjericao']);
    expect(m).toMatchObject({ status: 'quase', percent: 33 });
  });
  it('itens básicos não inflam a porcentagem', () => {
    for (const m of matchAll(RECIPES, P(), opt)) expect(m.percent).toBe(0);
  });
  it('sem presumir básicos, azeite e sal passam a faltar', () => {
    const m = matchRecipe(caprese, P('tomate', 'bufala', 'manjericao'), { assumeStaples: false });
    expect(m.missing.map((x) => x.id)).toContain('azeite');
  });
  it('ingrediente opcional nunca impede a receita', () => {
    const m = matchRecipe(recipe('iogurte-com-mel-e-nozes')!, P('iogurte', 'mel', 'nozes'), opt);
    expect(m).toMatchObject({ status: 'pronta', percent: 100 });
    expect(m.optionalMissing.map((x) => x.id)).toEqual(['canela']);
  });
  it('ordena das possíveis para as distantes', () => {
    const list = matchAll(RECIPES, P('tomate', 'bufala', 'manjericao'), opt);
    expect(list[0].recipe.id).toBe('salada-caprese');
  });
});

describe('lista de compras', () => {
  it('soma receitas, respeita porções e tira o que já existe', () => {
    const list = buildShoppingList([
      { recipe: recipe('salada-caprese')!, servings: 4 },
      { recipe: recipe('bruschetta')!, servings: 2 },
    ], new Set<IngredientId>(['azeite']));
    const tomate = list.find((x) => x.id === 'tomate')!;
    expect(tomate).toMatchObject({ text: '6 un.', name: 'tomates maduros', recipes: ['Salada caprese', 'Bruschetta'] });
    expect(list.find((x) => x.id === 'azeite')).toBeUndefined();
    expect(list.find((x) => x.id === 'agua')).toBeUndefined();
  });
  it('arredonda unidades para cima', () => {
    const list = buildShoppingList([{ recipe: recipe('guacamole')!, servings: 1 }], new Set());
    expect(list.find((x) => x.id === 'cebola-roxa')!.text).toBe('1 un.');
  });
});

describe('busca', () => {
  const q = (query: string, x = {}) => searchRecipes(RECIPES, { ...NO_FILTERS, query, ...x }).map((r: Recipe) => r.id);
  it('ignora acentos e busca por nome', () => expect(q('acai')).toEqual(['acai-com-frutas']));
  it('busca por ingredientes combinados', () => {
    expect(q('tomate manjericão').sort()).toEqual(['bruschetta', 'espaguete-ao-pomodoro', 'salada-caprese']);
  });
  it('combina filtros', () => {
    const r = q('', { country: 'japao', difficulty: 'facil', maxMinutes: 15 });
    expect(r).toEqual(['sunomono']);
  });
  it('acha ingrediente por apelido', () => {
    expect(searchIngredients(Object.keys(INGREDIENTS) as IngredientId[], 'champignon')).toEqual(['cogumelo']);
  });
});

describe('temporizadores', () => {
  const base = T.createTimer({ id: 'a', recipeId: 'r', recipeName: 'R', label: 'L', duration: 60_000 });
  it('conta pelo relógio, mesmo sem ticks', () => {
    const t = T.start(base, 1000);
    expect(T.remaining(t, 31_000)).toBe(30_000);
    expect(T.settle(t, 60_999).state).toBe('correndo');
    expect(T.settle(t, 61_000).state).toBe('concluido');
    expect(T.settle(t, 9_999_999).left).toBe(0);
  });
  it('pausa, continua e reinicia', () => {
    const p = T.pause(T.start(base, 0), 20_000);
    expect(p).toMatchObject({ state: 'pausado', left: 40_000 });
    const c = T.start(p, 500_000);
    expect(T.remaining(c, 510_000)).toBe(30_000);
    expect(T.reset(c)).toMatchObject({ state: 'parado', left: 60_000 });
  });
  it('acrescenta tempo', () => {
    const done = T.settle(T.start(base, 0), 60_000);
    expect(T.remaining(T.addTime(done, 30_000, 70_000), 70_000)).toBe(30_000);
  });
  it('escreve o relógio', () => {
    expect([T.clock(0), T.clock(59_001), T.clock(600_000), T.clock(28_800_000)]).toEqual(['0:00', '1:00', '10:00', '8:00:00']);
  });
});
