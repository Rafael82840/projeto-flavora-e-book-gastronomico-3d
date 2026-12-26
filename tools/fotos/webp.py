"""Converte as ilustrações PNG em WebP (960 px e miniatura de 320 px). uso: webp.py <pasta-png> <destino>"""
import sys, pathlib
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
src, out = map(pathlib.Path, sys.argv[1:3]); out.mkdir(parents=True, exist_ok=True)
def one(p):
    im = Image.open(p).convert('RGB')
    im.resize((960, 960), Image.LANCZOS).save(out / f'{p.stem}.webp', quality=80, method=6)
    im.resize((320, 320), Image.LANCZOS).save(out / f'{p.stem}-p.webp', quality=74, method=6)
with ThreadPoolExecutor(3) as ex: list(ex.map(one, sorted(src.glob('*.png'))))
