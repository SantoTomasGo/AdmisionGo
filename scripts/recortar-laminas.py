# Corta cada lámina de ChatGPT (hombre | mujer) en dos fotos base y las guarda en public/imagenes/base/.
# Nombre esperado del archivo: <INST>__<slug>.png  (ej. IP__servicio-social-carrera-online.png)
# Cada foto queda en 1080x1620 (2:3): se recorta al centro sin deformar, se agranda con LANCZOS
# y se afina con un enfoque suave para que no se vea pixelada.
# Uso: python scripts/recortar-laminas.py "C:\ruta\a\la\carpeta"
import sys, pathlib
from PIL import Image, ImageFilter, ImageOps

ANCHO, ALTO = 1080, 1620

def a_2x3(foto):
    w, h = foto.size
    if w / h > ANCHO / ALTO:  # sobra ancho
        nw = round(h * ANCHO / ALTO); x = (w - nw) // 2
        foto = foto.crop((x, 0, x + nw, h))
    else:  # sobra alto: se conserva la parte de arriba (la cara)
        nh = round(w * ALTO / ANCHO); y = min((h - nh) // 4, h - nh)
        foto = foto.crop((0, y, w, y + nh))
    foto = foto.resize((ANCHO, ALTO), Image.LANCZOS)
    return foto.filter(ImageFilter.UnsharpMask(radius=1.6, percent=70, threshold=2))

def sin_bordes(im):
    # Quita bordes blancos/claros alrededor de la foto (márgenes que a veces deja ChatGPT).
    gris = ImageOps.invert(im.convert('L')).point(lambda v: 255 if v > 18 else 0)
    caja = gris.getbbox()
    return im.crop(caja) if caja else im

carpeta = pathlib.Path(sys.argv[1])
# Láminas 2x2 (lamina-01.png ...): arriba carrera A (hombre | mujer), abajo carrera B. El destino de
# cada fila está en docs/laminas-mapa.json (una foto puede servir a varias carreras, p. ej. P/C).
import json
mapa = json.load(open('docs/laminas-mapa.json', encoding='utf8'))
for f in sorted(carpeta.glob('lamina-*.*')):
    if f.stem not in mapa or f.suffix.lower() not in ('.png', '.jpg', '.jpeg', '.webp'): continue
    im = sin_bordes(Image.open(f).convert('RGB')); w, h = im.size
    m = max(6, w // 90)
    for fila, (y0, y1) in (('arriba', (0, h // 2 - m)), ('abajo', (h // 2 + m, h))):
        for lado, (x0, x1) in (('', (0, w // 2 - m)), ('-mujer', (w // 2 + m, w))):
            foto = a_2x3(sin_bordes(im.crop((x0, y0, x1, y1))))
            for destino in mapa[f.stem][fila]:
                inst, slug = destino.split('/')
                d = pathlib.Path('public/imagenes/base') / inst; d.mkdir(parents=True, exist_ok=True)
                foto.save(d / f'{slug}{lado}.jpg', quality=90, optimize=True, progressive=True)
    print('listo', f.stem, f'({w}x{h})', mapa[f.stem])
for f in sorted(carpeta.glob('*__*.*')):
    if f.suffix.lower() not in ('.png', '.jpg', '.jpeg', '.webp'): continue
    inst, slug = f.stem.split('__', 1)
    im = Image.open(f).convert('RGB'); w, h = im.size
    franja = max(6, w // 80)  # descarta la franja blanca central
    destino = pathlib.Path('public/imagenes/base') / inst; destino.mkdir(parents=True, exist_ok=True)
    for lado, caja in (('', (0, 0, w // 2 - franja, h)), ('-mujer', (w // 2 + franja, 0, w, h))):
        foto = a_2x3(sin_bordes(im.crop(caja)))
        foto.save(destino / f'{slug}{lado}.jpg', quality=90, optimize=True, progressive=True)
    print('listo', inst, slug, f'({w}x{h})')
