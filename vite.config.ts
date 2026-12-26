import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

/** Gera sw.js com a lista exata de arquivos da compilação: tudo fica disponível offline. */
function offline(): Plugin {
  return {
    name: 'flavora-offline', apply: 'build', enforce: 'post',
    generateBundle: { order: 'post', handler(_o, bundle) {
      const files = ['./', ...Object.keys(bundle).filter((f) => !f.endsWith('.html')), ...readdirSync('public')].map((f) => (f === './' ? f : `./${f}`)), h = createHash('sha256');
      for (const f of Object.values(bundle)) h.update(f.fileName).update(f.type === 'chunk' ? f.code : f.source);
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: readFileSync('src/sw.js', 'utf8').replace('__VERSION__', h.digest('hex').slice(0, 10)).replace('__FILES__', JSON.stringify(files)) });
    } },
  };
}
/** Versão em um único HTML: abre com dois cliques, sem servidor nem internet. */
function single(): Plugin {
  return {
    name: 'flavora-arquivo-unico', apply: 'build', enforce: 'post',
    generateBundle: { order: 'post', handler(_o, bundle) {
      const html = Object.values(bundle).find((f) => f.fileName.endsWith('.html')), js = Object.values(bundle).filter((f) => f.type === 'chunk'), css = Object.values(bundle).filter((f) => f.fileName.endsWith('.css'));
      if (html?.type !== 'asset' || js.length !== 1) this.error(`esperado um único módulo, vieram ${js.length}`);
      const code = js[0].type === 'chunk' ? js[0].code.replace(/<\/(script)/gi, '<\\/$1') : '', style = css.map((c) => (c.type === 'asset' ? String(c.source) : '')).join('\n'), icon = `data:image/svg+xml;base64,${readFileSync('public/icone.svg').toString('base64')}`;
      html.source = String(html.source).replace(/<script type="module"[^>]*><\/script>\s*/g, '').replace(/<link rel="(stylesheet|manifest|apple-touch-icon|modulepreload)"[^>]*>\s*/g, '').replace(/href="[^"]*icone\.svg"/, () => `href="${icon}"`).replace('</head>', () => `<style>${style}</style>\n</head>`).replace('</body>', () => `<script type="module">${code}</script>\n</body>`);
      for (const k of Object.keys(bundle)) if (bundle[k] !== html) delete bundle[k];
    } },
  };
}
export default defineConfig(({ mode }) => {
  const one = mode === 'single';
  return {
    base: './', plugins: [react(), one ? single() : offline()], publicDir: one ? false : 'public',
    build: { outDir: one ? 'dist-arquivo' : 'dist', target: 'es2022', chunkSizeWarningLimit: 1200, assetsInlineLimit: one ? 1e9 : 2048, cssCodeSplit: !one, modulePreload: { polyfill: false }, rolldownOptions: one ? { output: { codeSplitting: false } } : {} },
    test: { include: ['tests/unit/**/*.test.ts'] },
  };
});
