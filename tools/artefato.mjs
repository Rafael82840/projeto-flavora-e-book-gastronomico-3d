/** Prepara a versão de arquivo único para abrir como artefato do Claude.
 * uso: npm run build:single && node tools/artefato.mjs <saída.html>
 * O quadro do artefato bloqueia downloads comuns; a cópia dos dados passa pelo recurso `downloads` da página. */
import { readFileSync, writeFileSync } from 'node:fs';
const out = process.argv[2]; if (!out) throw new Error('informe o arquivo de saída');
const about = 'FLAVORA é um e-book gastronômico interativo em português, com 30 receitas de seis países e cenas em 3D. A pessoa gira uma mesa de pratos, monta cada receita rolando a página, marca o que tem na geladeira para receber sugestões, viaja por um globo e cozinha com temporizadores. Visual escuro com dourado, que muda de cor a cada prato. Também serve como livro de receitas, aplicativo de cozinha e lista de compras.';
const shim = `<script>(() => {
  const blobs = new Map(), make = URL.createObjectURL.bind(URL), click = HTMLAnchorElement.prototype.click;
  URL.createObjectURL = (b) => { const u = make(b); if (b instanceof Blob && b.type === 'application/json') blobs.set(u, b); return u; };
  HTMLAnchorElement.prototype.click = function () {
    const data = this.download && blobs.get(this.href); if (!data || !window.claude) return click.call(this);
    const filename = this.download; window.claude.use('downloads').then((d) => d && d.save({ filename, data })).catch(() => {});
  };
})();</script>`;
let html = readFileSync('dist-arquivo/index.html', 'utf8');
const title = '<title>FLAVORA</title>'; if (html.split(title).length !== 2) throw new Error('título não encontrado');
html = html.replace(title, () => `${title}\n<meta name="claude:search" content="${about}">\n${shim}`);
writeFileSync(out, html); console.log(`${out}: ${(html.length / 1048576).toFixed(1)} MB`);
