/** Renderiza a trilha do vídeo. uso: node tools/divulgacao/som.mjs <base do vite> <saída.wav> [trilha] */
import { createRequire } from 'node:module'; import { writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright'), [base, out, id = 'brasil'] = process.argv.slice(2);
const b = await chromium.launch(), p = await b.newPage(); p.on('pageerror', (e) => console.log('ERRO', e.message));
await p.goto(`${base}/tools/divulgacao/som.html?trilha=${id}`); await p.waitForFunction('window.__wav', null, { timeout: 90000 });
writeFileSync(out, Buffer.from(await p.evaluate('window.__wav'), 'base64')); console.log(out, 'pico antes do ajuste', await p.evaluate('window.__pico')); await b.close();
