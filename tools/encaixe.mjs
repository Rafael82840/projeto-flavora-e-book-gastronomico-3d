/** Mede peças que descem além do fundo externo da louça em cada prato. Até 0,04 fica escondido sob a peça.
 * uso: npx vite --port 4190 e, em outro terminal, node tools/encaixe.mjs http://localhost:4190/ */
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch(), p = await b.newPage(); p.on('pageerror', (e) => console.log('erro', e.message));
await p.goto(`${process.argv[2]}tools/lab.html`); await p.waitForTimeout(1500);
const out = await p.evaluate(async () => {
  const D = await import('/src/models/dishes.ts'), res = [];
  for (const id of Object.keys(D.DISHES)) {
    const d = D.buildDish(id, 1); d.assemble?.(1); d.group.updateMatrixWorld(true);
    const ves = d.vessel?.object ?? d.group.children[0], isV = (o) => { for (let q = o; q; q = q.parent) if (q === ves) return true; return false; };
    const N = 48, low = new Float32Array(N).fill(1e9); let R = 0;
    const each = (o, f) => { const pos = o.geometry?.attributes?.position; if (!pos) return; const e = new Float32Array(16), n = o.isInstancedMesh ? o.count : 1; const M = o.matrixWorld.elements; for (let i = 0; i < n; i++) { let m = M; if (o.isInstancedMesh) { const a = o.matrixWorld.clone(), t = a.clone(); o.getMatrixAt(i, t); m = a.multiply(t).elements; } for (let v = 0; v < pos.count; v++) { const x = pos.getX(v), y = pos.getY(v), z = pos.getZ(v); f(m[0]*x+m[4]*y+m[8]*z+m[12], m[1]*x+m[5]*y+m[9]*z+m[13], m[2]*x+m[6]*y+m[10]*z+m[14], i); } } };
    ves.traverse((o) => o.isMesh && each(o, (x, y, z) => { R = Math.max(R, Math.hypot(x, z)); }));
    ves.traverse((o) => o.isMesh && each(o, (x, y, z) => { const k = Math.min(N - 1, Math.floor(Math.hypot(x, z) / R * N)); low[k] = Math.min(low[k], y); }));
    for (let k = 1; k < N; k++) if (low[k] > 1e8) low[k] = low[k - 1]; for (let k = N - 2; k >= 0; k--) if (low[k] > 1e8) low[k] = low[k + 1];
    const worst = {}; d.group.traverse((o) => { if (!o.isMesh || isV(o)) return; let q = o; each(o, (x, y, z, i) => { const r = Math.hypot(x, z) / R; if (r > .97) return; const k = Math.min(N - 1, Math.floor(r * N)), g = low[k] - y; if (g > .004) { const key = `${o.name}`; const w = worst[key] ??= { g: 0, s: new Set() }; w.g = Math.max(w.g, g); w.s.add(i); } }); });
    const l = Object.entries(worst).map(([k, w]) => `${k}: ${w.s.size} peça(s), ${w.g.toFixed(3)}`); if (l.length) res.push(`${id} [${ves.name || ves.type} R=${R.toFixed(2)}] ${l.join(' | ')}`);
  } return res;
});
console.log(out.join('\n') || 'nenhuma peça atravessa'); await b.close();
