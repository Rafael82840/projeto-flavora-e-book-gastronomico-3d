/** Gera os ícones do aplicativo a partir do símbolo do logotipo. */
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const src = readFileSync('src/assets/logo.ts', 'utf8'), S = Function(`return ${/SYMBOL = (\{[\s\S]*?\n\})/.exec(src)[1].replace(/ as const/g, '')}`)();
const art = (r, k) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><radialGradient id="g" cx="50%" cy="38%" r="75%"><stop offset="0" stop-color="#3a2c18"/><stop offset="1" stop-color="#0d0b09"/></radialGradient></defs><rect width="100" height="100" rx="${r}" fill="url(#g)"/><g transform="translate(50 50) scale(${k}) translate(-50 -50)"><circle cx="50" cy="50" r="47" fill="none" stroke="#ebc782" stroke-width="2"/><path d="${S.stem}" fill="#ebc782"/><path d="${S.leafTop}" fill="#8fae6b"/><path d="${S.leafMid}" fill="#8fae6b"/><circle cx="${S.berry.x}" cy="${S.berry.y}" r="${S.berry.r}" fill="#d32147"/></g></svg>`;
writeFileSync('public/icone.svg', art(22, 0.8));
const b = await chromium.launch();
for (const [n, s, r, k] of [['icone-180', 180, 0, 0.78], ['icone-192', 192, 22, 0.8], ['icone-512', 512, 22, 0.8], ['icone-mascara', 512, 0, 0.62]]) { const p = await b.newPage({ viewport: { width: s, height: s } }); await p.setContent(`<style>*{margin:0}svg{display:block;width:100vw;height:100vh}</style>${art(r, k)}`); await p.screenshot({ path: `public/${n}.png`, omitBackground: true }); await p.close(); }
await b.close();
