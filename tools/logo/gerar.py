"""Extrai os contornos do logotipo a partir da Bodoni Moda (OFL) e grava src/assets/logo.ts.
Uso: python tools/logo/gerar.py"""
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
import json, os
root = os.path.join(os.path.dirname(__file__), '..', '..')
f = TTFont(f'{root}/node_modules/@fontsource-variable/bodoni-moda/files/bodoni-moda-latin-standard-normal.woff2')
print({a.axisTag: (a.minValue, a.defaultValue, a.maxValue) for a in f['fvar'].axes})
f = instantiateVariableFont(f, {'wght': 500, 'opsz': 14})
gs, cmap, hmtx = f.getGlyphSet(), f.getBestCmap(), f['hmtx']
upm = f['head'].unitsPerEm; k = 100 / f['OS/2'].sCapHeight
# Espaçamento óptico: pares abertos (L-A, A-V, V-O, R-A) recebem compensação.
kern = {'FL': 7, 'LA': 1, 'AV': -11, 'VO': 1, 'OR': 7, 'RA': 0}
x, out, prev = 0, [], ''
for ch in 'FLAVORA':
    x += kern.get(prev + ch, 0); g = cmap[ord(ch)]
    p = SVGPathPen(gs, lambda v: f'{v:.1f}'.rstrip('0').rstrip('.')); gs[g].draw(TransformPen(p, (k, 0, 0, -k, x, 100)))
    w = hmtx[g][0] * k; out.append({'c': ch, 'x': round(x, 1), 'w': round(w, 1), 'd': p.getCommands()}); x += w; prev = ch
open(f'{root}/src/assets/logo.ts', 'w').write(
    '/** Contornos do logotipo FLAVORA, gerados por tools/logo/gerar.py. Altura das maiúsculas: 100. */\n'
    f'export const WORDMARK_WIDTH = {x:.1f};\nexport const LETTERS: {{ c: string; x: number; w: number; d: string }}[] = {json.dumps(out, indent=1)};\n')
open(f'{root}/src/assets/logo.ts', 'a').write('''
/** Broto que nasce dentro do O. Coordenadas relativas ao centro da letra. */
export const SPROUT = ['M-1 30C-2 14 -1.6 2 0.6 -8L2 -7C0.8 3 0.8 14 1 30Z', 'M-0.6 15C-13 13 -17.5 2 -15 -10C-5 -7 0.4 3 -0.6 15Z', 'M0.8 3C1 -11 7 -20 16.5 -25C19.5 -11 13 1 0.8 3Z'];

/** Símbolo em uma grade de 100: ramo de manjericão que desenha um F dentro de um prato. */
export const SYMBOL = {
  stem: 'M38.6 79.5C40.8 66 40.2 50 40.6 38C40.8 31.5 42.4 26.6 46 22.6L47.6 24C44.8 27.6 43.8 32 43.6 38C43.2 50 44.2 66 42.6 79.5C41.6 80.6 39.6 80.6 38.6 79.5Z',
  leafTop: 'M44.6 25.4C50.5 17.2 62.5 15.6 75.5 21.2C68.4 31.4 55.6 34.6 44.4 29.6C52.4 28.4 60.4 26 67.4 22.9C59.4 23.8 51.6 25.4 44.8 27.6Z',
  leafMid: 'M43.4 48.6C48 42 57 40.6 66.4 44.6C61.4 52.4 52 55 43.4 51.6C49.6 50.6 55.4 48.8 60.4 46.4C54.4 47 48.6 48.2 43.4 50Z',
  berry: { x: 60.5, y: 68, r: 6.2 },
};
''')
print('largura', x)
