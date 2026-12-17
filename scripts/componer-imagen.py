# Referencia del diseño revisado por eduardo (17-12). Uso: FUENTES=dir/ python3 componer-imagen.py base.jpg logo-st-horizontal.svg ficha.json salida.png
# ficha.json: un elemento de la salida de scripts/fichas-imagen.mjs.
# Compone la pieza final para WhatsApp: foto (generada sin texto) + logo oficial + textos y valores exactos de la plataforma.
import sys, io, json, cairosvg
from PIL import Image, ImageDraw, ImageFont
foto, svg, datos_json, dst = sys.argv[1:5]
d = json.load(open(datos_json))
import os
F = os.environ.get('FUENTES', '/tmp/st/fonts/')  # Oswald, Roboto Condensed y Roboto (github.com/google/fonts)
def font(fn, size, var='Bold'):
    f = ImageFont.truetype(F + fn, size)
    try: f.set_variation_by_name(var)
    except Exception: pass
    return f
OSW, RC, RO = 'Oswald%5Bwght%5D.ttf', 'RobotoCondensed%5Bwght%5D.ttf', 'Roboto%5Bwdth,wght%5D.ttf'
VERDE, OSCURO, ACENTO, CORAL, BLANCO = (0x00,0x4F,0x45), (0x00,0x36,0x2F), (0x00,0x82,0x72), (0xF2,0x65,0x49), (255,255,255)
W, H = 1080, 1620
im = Image.new('RGB', (W, H), BLANCO); dr = ImageDraw.Draw(im)
M = 64  # margen

def wrap(text, f, maxw):
    words, lines, cur = text.split(), [], ''
    for w in words:
        t = (cur + ' ' + w).strip()
        if dr.textlength(t, font=f) <= maxw: cur = t
        else: lines.append(cur); cur = w
    lines.append(cur); return lines
def fit(text, fn, size, maxw, maxlines, var='Bold'):
    while True:
        f = font(fn, size, var); ls = wrap(text, f, maxw)
        if len(ls) <= maxlines or size < 30: return f, ls
        size -= 4

# 1. Foto (cubre 0..860), recortada desde arriba
FY0 = 110
BH = 290  # alto banda inferior
alto_blanco = 40+44+int(50*1.15)*2+14+50*len(d['datos'])+(14+64+56*len(d['valores'])+20 if d.get('valores') else 0)+30
FY1 = max(700, H - BH - alto_blanco)
ph = Image.open(foto).convert('RGB')
esc = max(W / ph.width, (FY1 - FY0) / ph.height); ph = ph.resize((round(ph.width*esc), round(ph.height*esc)), Image.LANCZOS)
x0 = (ph.width - W)//2; im.paste(ph.crop((x0, 0, x0+W, FY1-FY0)), (0, FY0))
# degradado verde en la parte baja de la foto
g = Image.new('L', (1, FY1-FY0))
for y in range(FY1-FY0):
    t = max(0, (y - (FY1-FY0)*0.38) / ((FY1-FY0)*0.62)); g.putpixel((0, y), int(255*min(1, t**1.1)))
im.paste(Image.new('RGB', (W, FY1-FY0), VERDE), (0, FY0), g.resize((W, FY1-FY0)))

# 2. Banda superior + logo oficial (archivo SVG sin modificar)
dr.rectangle((0, 0, W, FY0), fill=VERDE)
lh = 62; png = cairosvg.svg2png(url=svg, output_height=lh*3)
lg = Image.open(io.BytesIO(png)).convert('RGBA'); lg = lg.resize((lg.width*lh//lg.height, lh), Image.LANCZOS)
im.paste(lg, ((W-lg.width)//2, (FY0-lh)//2), lg)

# 3. Textos de portada sobre el degradado (de abajo hacia arriba)
ft, tl = fit(d['nombre'].upper(), OSW, 100, W-2*M, 2)
fi = font(RC, 38, 'Medium')
y = FY1 - 48 - 44
dr.text((M, y), d['institucion'], font=fi, fill=BLANCO)
lhT = int(ft.size*1.08); y -= 14 + lhT*len(tl)
for i, l in enumerate(tl): dr.text((M, y + i*lhT), l, font=ft, fill=BLANCO)
if d.get('etiqueta'):
    fe = font(RC, 30, 'Bold'); tw = dr.textlength(d['etiqueta'], font=fe)
    y -= 66; dr.rounded_rectangle((M, y, M+tw+40, y+50), radius=25, fill=CORAL); dr.text((M+20, y+8), d['etiqueta'], font=fe, fill=BLANCO)

# 4. Sección blanca: título, datos y valores
y = FY1 + 40
dr.text((M, y), 'TU TÍTULO', font=font(RC, 30, 'Bold'), fill=CORAL); y += 44
ftt, tt = fit(d['titulo'], RC, 50, W-2*M, 2)
for l in tt: dr.text((M, y), l, font=ftt, fill=VERDE); y += int(ftt.size*1.15)
y += 14
fd = font(RO, 34, 'Regular'); fdb = font(RO, 34, 'Bold')
for k, v in d['datos']:
    dr.ellipse((M, y+12, M+14, y+26), fill=ACENTO)
    dr.text((M+30, y), k + ': ', font=fdb, fill=VERDE); dr.text((M+30+dr.textlength(k+': ', font=fdb), y), v, font=fd, fill=VERDE); y += 50
if d.get('valores'):
    y += 14; bh = 64 + 56*len(d['valores']) + 12
    dr.rounded_rectangle((M-16, y, W-M+16, y+bh), radius=22, fill=(0xE5,0xF2,0xEF))
    dr.text((M+8, y+18), d['titulo_valores'], font=font(RC, 30, 'Bold'), fill=ACENTO); yy = y + 64
    fv = font(OSW, 42, 'SemiBold'); fk = font(RO, 32, 'Regular')
    for k, v in d['valores']:
        dr.text((M+8, yy+6), k, font=fk, fill=VERDE)
        dr.text((W-M-8-dr.textlength(v, font=fv), yy-2), v, font=fv, fill=VERDE); yy += 56
    y += bh

# 5. Banda inferior: llamado a la acción + nota
B0 = H - BH
dr.rectangle((0, B0, W, H), fill=OSCURO)
fa = font(OSW, 86, 'Bold'); t = 'ADMISIÓN 2027'
dr.text(((W-dr.textlength(t, font=fa))//2, B0+22), t, font=fa, fill=BLANCO)
fb = font(RC, 38, 'Bold'); t = 'RESPÓNDEME Y TE ASESORO'; tw = dr.textlength(t, font=fb)
bx, by = (W-tw-80)//2, B0+132
dr.rounded_rectangle((bx, by, bx+tw+80, by+72), radius=36, fill=CORAL); dr.text((bx+40, by+13), t, font=fb, fill=BLANCO)
if d.get('nota'):
    fn_ = font(RO, 22, 'Regular')
    for i, l in enumerate(wrap(d['nota'], fn_, W-2*M)):
        dr.text(((W-dr.textlength(l, font=fn_))//2, by+90+i*28), l, font=fn_, fill=(0xCF,0xE5,0xE0))
im.save(dst, optimize=True); print(dst, B0, y)
