/** Junta a página de vendas e o livro em um ZIP pronto para qualquer hospedagem de arquivos.
 * uso: npm run build && node tools/site.mjs [endereço público, ex.: https://exemplo.com]
 * O livro vai para uma pasta com nome sorteado, fora dos buscadores. O nome fica em entrega/pasta-do-livro.txt, que não vai para o Git, e se mantém nas próximas versões. */
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
const base = process.argv[2]?.replace(/\/$/, ''), nome = 'entrega/pasta-do-livro.txt', out = 'entrega/site', zip = 'flavora-site.zip';
if (base && !/^https:\/\/[^/]+/.test(base)) throw new Error('o endereço público precisa começar com https://');
if (!existsSync('dist/index.html')) throw new Error('falta o livro: rode npm run build');
mkdirSync('entrega', { recursive: true });
if (!existsSync(nome)) writeFileSync(nome, `livro-${randomBytes(6).toString('hex')}\n`);
const pasta = readFileSync(nome, 'utf8').trim(); if (!/^livro-[a-f0-9]{12}$/.test(pasta)) throw new Error(`nome de pasta inesperado em ${nome}`);
rmSync(out, { recursive: true, force: true }); rmSync(`entrega/${zip}`, { force: true });
cpSync('vendas', out, { recursive: true }); cpSync('dist', `${out}/${pasta}`, { recursive: true });
for (const f of ['icone.svg', 'icone-180.png']) cpSync(`dist/${f}`, `${out}/${f}`);
cpSync('divulgacao/kiwify/capa-produto.jpg', `${out}/img/compartilhar.jpg`);
const troca = (f, de, para) => { const s = readFileSync(f, 'utf8'); if (s.split(de).length !== 2) throw new Error(`${f}: esperava um "${de}"`); writeFileSync(f, s.replace(de, () => para)); };
const v = readFileSync('vendas/index.html', 'utf8'), pega = (r) => r.exec(v)[1], titulo = pega(/<title>(.*?)<\/title>/), texto = pega(/name="description" content="(.*?)"/);
troca(`${out}/index.html`, '</title>', `</title>\n<link rel="icon" href="icone.svg" type="image/svg+xml">\n<link rel="apple-touch-icon" href="icone-180.png">${base ? `\n<link rel="canonical" href="${base}/">\n<meta property="og:type" content="product">\n<meta property="og:locale" content="pt_BR">\n<meta property="og:title" content="${titulo}">\n<meta property="og:description" content="${texto}">\n<meta property="og:url" content="${base}/">\n<meta property="og:image" content="${base}/img/compartilhar.jpg">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="1000">\n<meta name="twitter:card" content="summary_large_image">` : ''}`);
troca(`${out}/${pasta}/index.html`, '<meta charset="utf-8" />', '<meta charset="utf-8" />\n<meta name="robots" content="noindex, nofollow" />');
// Apache e LiteSpeed: tipos de arquivo, cache longo só para nomes com código de versão e nada de listar pastas.
const regras = (extra = '') => `Options -Indexes\nAddType application/manifest+json .webmanifest\nAddType image/webp .webp\nAddType font/woff2 .woff2\n<IfModule mod_headers.c>\nHeader set X-Content-Type-Options "nosniff"\nHeader set Referrer-Policy "strict-origin-when-cross-origin"\n${extra}</IfModule>\n`;
writeFileSync(`${out}/.htaccess`, regras('<FilesMatch "\\.html$">\nHeader set Cache-Control "no-cache"\n</FilesMatch>\n'));
writeFileSync(`${out}/${pasta}/.htaccess`, regras('Header set X-Robots-Tag "noindex, nofollow"\n<FilesMatch "(\\.html|sw\\.js|\\.webmanifest)$">\nHeader set Cache-Control "no-cache"\n</FilesMatch>\n<FilesMatch "-[A-Za-z0-9_-]{8}\\.(js|css|webp|woff2)$">\nHeader set Cache-Control "public, max-age=31536000, immutable"\n</FilesMatch>\n'));
execFileSync('zip', ['-qr', `../${zip}`, '.'], { cwd: out });
console.log(`entrega/${zip}: página na raiz, livro em /${pasta}/${base ? '' : '\naviso: sem endereço público, o link compartilhado sai sem imagem de prévia'}`);
