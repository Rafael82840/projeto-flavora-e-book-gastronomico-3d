/** Gera docs/VALIDACAO-PRATICA.md e docs/INVENTARIO.md a partir dos dados reais do aplicativo. */
import { readdirSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
const v = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' }), load = (p) => v.ssrLoadModule(p);
const R = await load('/src/recipes/index.ts'), T = await load('/src/audio/tracks.ts'), F = await load('/src/audio/sfx.ts'), P = await load('/src/models/pantry.ts'), D = await load('/src/models/dishes.ts');
const kb = (f) => `${Math.round(statSync(f).size / 1024)} KB`, min = (s) => (s < 60 ? `${s} s` : s >= 5400 ? `${+(s / 3600).toFixed(1)} h`.replace('.', ',') : `${Math.round(s / 60)} min`), sum = (d, t) => readdirSync(d).filter(t).reduce((n, f) => n + statSync(`${d}/${f}`).size, 0);
const checks = (r) => { const has = (...i) => r.ingredients.some((x) => i.includes(x.id)), l = []; const t = r.steps.filter((s) => s.timer).map((s) => `${s.timer.label.toLowerCase()} (${min(s.timer.seconds)})`); if (t.length) l.push(`tempos: ${t.join(', ')}`); if (r.rest) l.push(`descanso de ${r.rest >= 60 ? `${+(r.rest / 60).toFixed(1)} h`.replace('.', ',') : `${r.rest} min`}`); if (has('ovo')) l.push('ponto do ovo'); if (r.ingredients.some((x) => x.id === 'sal' || x.unit === 'gosto')) l.push('sal'); l.push(`rendimento para ${r.servings}${r.yields ? ` (${r.yields})` : ''}`); return l.join('; '); };
let m = `# Receitas que precisam de validação prática

Nenhuma das ${R.RECIPES.length} receitas foi preparada fisicamente. Elas foram escritas a partir de proporções conhecidas e revisadas no papel. O aplicativo mostra esse aviso em cada receita e em Configurações.

Ao testar, preencha a última coluna e inclua o identificador da receita em \`KITCHEN_TESTED\`, no arquivo \`src/recipes/index.ts\`. O aviso daquela receita some sozinho.

`;
for (const c of R.COUNTRIES) m += `## ${c.name}\n\n| Receita | Forma | O que confirmar | Testada por, data e ajustes |\n| --- | --- | --- | --- |\n${R.RECIPES.filter((r) => r.country === c.id).map((r) => `| ${r.name} | ${r.adaptation ? 'Adaptada' : 'Tradicional'} | ${checks(r)} | |`).join('\n')}\n\n`;
m += `## Conservação\n\nAs orientações de armazenamento citam estas fontes. Os endereços vieram de busca na internet, e as páginas não foram abertas uma a uma: confira antes de publicar.\n\n${Object.values(R.SOURCES).map((s) => `- [${s.label}](${s.url})`).join('\n')}\n`;
writeFileSync('docs/VALIDACAO-PRATICA.md', m);

const stages = Object.keys(D.DISHES).length, use = { passar: 'passar o mouse', tocar: 'botões', alternar: 'chaves e abas', menuAbrir: 'abrir menu', menuFechar: 'fechar menu', pagina: 'trocar de página', girar: 'girar mesa e globo', dente: 'cada prato que passa', selecionar: 'marcar ingrediente', remover: 'desmarcar', favoritar: 'favoritar', etapa: 'concluir etapa', portaAbrir: 'abrir geladeira', portaFechar: 'fechar geladeira', pegar: 'ingrediente sai da prateleira', pousar: 'ingrediente toca o balcão', granulado: 'montagem: grãos', creme: 'montagem: cremes', leve: 'montagem: peças leves', folha: 'montagem: folhas', grave: 'montagem: peças pesadas', liquido: 'montagem: caldas', crocante: 'montagem: crocantes', ar: 'abertura', nota: 'abertura', impacto: 'abertura, chegada do logotipo', alarme: 'temporizador' };
const missing = Object.keys(F.SFX).filter((k) => !use[k]); if (missing.length) throw new Error(`efeito sem descrição: ${missing}`);
m = `# Inventário de recursos

Gerado por \`node tools/documentos.mjs\` a partir dos arquivos e dados do projeto.

## Visuais criados para a FLAVORA

| Recurso | Quantidade | Onde | Como foi feito |
| --- | --- | --- | --- |
| Logotipo e símbolo | 1 | \`src/assets/logo.ts\` | Vetores próprios, com contornos partindo da Bodoni Moda (OFL). Gerador em \`tools/logo\` |
| Ícones da interface | 1 conjunto | \`src/components/icons.tsx\` | SVG desenhado à mão |
| Ícones do aplicativo | ${readdirSync('public').filter((f) => /^icone/.test(f)).length} | \`public/\` | Gerados do símbolo por \`tools/icones.mjs\` |
| Pratos 3D em camadas | ${stages} | \`src/models/dishes.ts\` | Geometria procedural, montada peça por peça |
| Ingredientes 3D da geladeira | ${Object.keys(P.PANTRY_MODELS).length} | \`src/models/pantry.ts\` | Geometria e rótulos procedurais |
| Texturas de alimentos e materiais | todas | \`src/models/textures.ts\` | Ruído e desenho em tela, sem arquivos |
| Ilustrações dos pratos | ${R.RECIPES.length} em 2 tamanhos | \`src/assets/fotos\` (${Math.round(sum('src/assets/fotos', () => true) / 1024)} KB) | Os mesmos modelos 3D renderizados no Blender Cycles. São renderizações, não fotografias |
| Capa da página de vendas | 2 formatos | \`vendas/img/capa-*.webp\` | Nove e oito pratos em uma mesa, no Blender Cycles (\`tools/fotos/mesa.py\`) |
| Vídeo da página de vendas | 2 formatos | \`vendas/img/montagem*\` | Gravação quadro a quadro do próprio aplicativo (\`tools/gravar.mjs\`), sem som |

## Visuais de terceiros

| Recurso | Origem | Licença |
| --- | --- | --- |
| \`globo/dia.webp\` (${kb('src/assets/globo/dia.webp')}) | \`earth-blue-marble.jpg\`, do pacote three-globe 2.45.7. O nome indica a imagem Blue Marble da NASA | MIT (pacote) |
| \`globo/noite.webp\` (${kb('src/assets/globo/noite.webp')}) | \`earth-night.jpg\`, do mesmo pacote | MIT (pacote) |
| \`globo/dados.webp\` (${kb('src/assets/globo/dados.webp')}) | Relevo, água e nuvens do mesmo pacote, combinados em um arquivo | MIT (pacote) |
| Fonte Bodoni Moda | Fontsource 6.0.0 | SIL OFL 1.1 |
| Fonte Instrument Sans | Fontsource 6.0.0 | SIL OFL 1.1 |

O pacote three-globe não documenta a autoria original de cada imagem. Se o projeto for vendido, vale confirmar esse ponto ou trocar as três texturas. Os textos das licenças aparecem no aplicativo em Configurações, Créditos.

## Trilhas originais

Composição, harmonia e arranjo escritos para este projeto em \`src/audio/tracks.ts\`. O som é sintetizado no aparelho, sem arquivos de áudio nem amostras.

| Trilha | Uso | Descrição | Andamento |
| --- | --- | --- | --- |
${T.TRACK_IDS.map((id) => { const t = T.track(id); return `| ${t.name} | ${id} | ${t.about} | ${t.bpm} bpm |`; }).join('\n')}

A trilha do carrossel tem ${T.LAYERS.length} camadas de solista, uma por ambiente: ${T.LAYERS.join(', ')}.

## Efeitos sonoros

${Object.keys(F.SFX).length} efeitos sintetizados em \`src/audio/sfx.ts\`, com variação de volume e afinação a cada uso.

| Efeito | Quando toca |
| --- | --- |
${Object.keys(F.SFX).map((k) => `| ${k} | ${use[k]} |`).join('\n')}

## Bibliotecas no aplicativo

React, React DOM e Scheduler, Zustand e Three.js, todas MIT.
`;
writeFileSync('docs/INVENTARIO.md', m); await v.close(); process.exit(0);
