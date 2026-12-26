/** Gera vendas/dados.js, miniaturas e fontes a partir da base real de receitas: a amostra da geladeira usa os mesmos ingredientes e regras do aplicativo.
 * uso: node tools/vendas.mjs */
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
const v = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' });
const R = await v.ssrLoadModule('/src/recipes/index.ts'), M = await v.ssrLoadModule('/src/utils/match.ts'), A = await v.ssrLoadModule('/src/data/ambiences.ts'), L = await v.ssrLoadModule('/src/assets/logo.ts');
const CHIPS = ['tomate', 'cebola', 'alho', 'limao', 'coentro', 'jalapeno', 'abacate', 'manjericao', 'espaguete', 'parmesao', 'bufala', 'ovo', 'manteiga', 'leite', 'farinha', 'morango', 'pepino', 'iogurte'];
for (const id of CHIPS) if (!R.INGREDIENTS[id]) throw new Error(`ingrediente desconhecido: ${id}`);
const staple = (id) => id === 'agua' || !!R.INGREDIENTS[id].staple, name = (id) => R.INGREDIENTS[id].name;
const recipes = R.RECIPES.map((r) => ({ id: r.id, name: r.name, country: r.country, c: A.AMBIENCES[r.ambience].dark.bg0, min: R.activeMinutes(r), rest: r.rest, need: r.ingredients.filter((x) => !x.optional).map((x) => ({ id: x.id, s: (x.subs ?? []).map((s) => s.id) })) }));
const used = new Set(recipes.flatMap((r) => r.need.flatMap((x) => [x.id, ...x.s])).concat(CHIPS));
const data = { logo: L.LETTERS.map((l) => l.d).join(''), chips: CHIPS, countries: R.COUNTRIES.map((c) => ({ id: c.id, name: c.name })), ingredients: Object.fromEntries([...used].map((id) => [id, staple(id) ? [name(id), 1] : [name(id)]])), recipes };
writeFileSync('vendas/dados.js', `/* Gerado por tools/vendas.mjs a partir de src/recipes. Não edite à mão. */\nconst BASE = ${JSON.stringify(data)};\n`);
mkdirSync('vendas/img', { recursive: true }); mkdirSync('vendas/fontes', { recursive: true });
for (const r of recipes) copyFileSync(`src/assets/fotos/${r.id}-p.webp`, `vendas/img/${r.id}.webp`);
for (const [de, para] of [['bodoni-moda/files/bodoni-moda-latin-opsz-normal', 'bodoni-moda'], ['instrument-sans/files/instrument-sans-latin-wght-normal', 'instrument-sans']]) copyFileSync(`node_modules/@fontsource-variable/${de}.woff2`, `vendas/fontes/${para}.woff2`);
if (process.argv.includes('--ver')) {
  const n = {}; for (const r of recipes) for (const x of r.need) if (!staple(x.id)) n[x.id] = (n[x.id] ?? 0) + 1;
  console.log(Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 45).map(([k, c]) => `${k}:${c}`).join(' '));
  for (const p of process.argv.slice(3)) console.log(p, '→', M.matchAll(R.RECIPES, new Set(p.split(',')), { assumeStaples: true }).slice(0, 5).map((m) => `${m.recipe.id} ${m.percent}% falta[${m.missing.map((x) => x.id)}]`).join(' | '));
}
await v.close();
