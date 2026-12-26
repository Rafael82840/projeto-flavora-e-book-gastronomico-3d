/** Uso: node tools/fotos/exportar.mjs <url do servidor vite> <pasta de saída> */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const [base, dir] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });
const b = await chromium.launch();
const p = await b.newPage();
p.on('pageerror', (e) => { console.error(e.message); process.exit(1); });
await p.goto(`${base}/tools/fotos/exportar.html`);
await p.waitForFunction(() => window.done);
writeFileSync(`${dir}/meta.json`, JSON.stringify(await p.evaluate(() => window.meta)));
for (const id of await p.evaluate(() => window.ids)) {
  const s = Buffer.from(await p.evaluate((i) => window.exportDish(i), id), 'base64');
  writeFileSync(`${dir}/${id}.glb`, s);
  console.log(id, (s.length / 1e6).toFixed(1), 'MB');
}
await b.close();
