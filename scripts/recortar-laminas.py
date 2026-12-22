# Corta cada lámina de ChatGPT (hombre | mujer) en dos fotos base y las guarda en public/imagenes/base/.
# Nombre esperado del archivo: <INST>__<slug>.png  (ej. IP__servicio-social-carrera-online.png)
# Uso: python scripts/recortar-laminas.py "C:\ruta\a\la\carpeta"
import sys, pathlib
from PIL import Image
carpeta = pathlib.Path(sys.argv[1])
for f in sorted(carpeta.glob('*__*.*')):
    if f.suffix.lower() not in ('.png', '.jpg', '.jpeg', '.webp'): continue
    inst, slug = f.stem.split('__', 1)
    im = Image.open(f).convert('RGB'); w, h = im.size
    franja = max(4, w // 100)  # descarta la franja blanca central
    destino = pathlib.Path('public/imagenes/base') / inst; destino.mkdir(parents=True, exist_ok=True)
    for lado, caja in (('', (0, 0, w // 2 - franja, h)), ('-mujer', (w // 2 + franja, 0, w, h))):
        foto = im.crop(caja); foto.thumbnail((1600, 1600))
        foto.save(destino / f'{slug}{lado}.jpg', quality=88)
    print('listo', inst, slug)
