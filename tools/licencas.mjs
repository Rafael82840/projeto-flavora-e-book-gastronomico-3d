/** Reúne os avisos de licença do que vai no aplicativo compilado. uso: licencas.mjs <LICENSE do three-globe> */
import { readFileSync, writeFileSync } from 'node:fs';
const PK = [['react', 'React'], ['react-dom', 'React DOM'], ['scheduler', 'Scheduler (React)'], ['zustand', 'Zustand'], ['three', 'Three.js'], ['@fontsource-variable/bodoni-moda', 'Fonte Bodoni Moda'], ['@fontsource-variable/instrument-sans', 'Fonte Instrument Sans']];
const block = (t, l) => `${t}\n${'='.repeat(t.length)}\n\n${l.trim()}\n`, version = (p) => JSON.parse(readFileSync(`node_modules/${p}/package.json`, 'utf8')).version;
writeFileSync('src/data/licencas.txt', [...PK.map(([p, n]) => block(`${n} ${version(p)}`, readFileSync(`node_modules/${p}/LICENSE`, 'utf8'))), block('Texturas do globo: three-globe 2.45.7', readFileSync(process.argv[2], 'utf8'))].join('\n\n'));
