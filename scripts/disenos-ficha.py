# PLANTILLA OFICIAL DE LA FICHA = propuesta B «blanco editorial», elegida por eduardo el 17-12-2026.
# Uso: FUENTES=dir/ python3 scripts/disenos-ficha.py base.jpg public/logos/logo-st-horizontal.svg ficha.json carpeta_salida
# ficha.json = un elemento de scripts/fichas-imagen.mjs. Genera también A y C (descartadas) solo como referencia.
import sys, io, json, os, cairosvg
from PIL import Image, ImageDraw, ImageFont, ImageFilter
base, svg, datos_json, outdir = sys.argv[1:5]
d = json.load(open(datos_json))
F = os.environ.get('FUENTES', '/tmp/st/fonts/')  # Oswald, Roboto Condensed y Roboto (github.com/google/fonts)
def font(fn, size, var):
    f = ImageFont.truetype(F + fn, size); f.set_variation_by_name(var); return f
OSW, RC, RO = 'Oswald%5Bwght%5D.ttf', 'RobotoCondensed%5Bwght%5D.ttf', 'Roboto%5Bwdth,wght%5D.ttf'
VERDE, OSCURO, ACENTO, ACENTO2, CORAL, BLANCO = (0,0x4F,0x45), (0,0x36,0x2F), (0,0x82,0x72), (0,0x9C,0x88), (0xF2,0x65,0x49), (255,255,255)
W, H, M = 1080, 1620, 72
# tipografía: 5 estilos únicamente
TIT = font(OSW, 100, 'Bold'); SUB = font(RC, 34, 'Regular'); TXT = font(RO, 30, 'Regular'); TXTB = font(RO, 30, 'Medium')
NUM = font(OSW, 54, 'Medium'); LAB = font(RC, 23, 'Bold'); NOTA = font(RO, 21, 'Regular')

def logo(h):
    png = cairosvg.svg2png(url=svg, output_height=h*3)
    lg = Image.open(io.BytesIO(png)).convert('RGBA'); return lg.resize((lg.width*h//lg.height, h), Image.LANCZOS)
def foto(alto, y0=0):
    ph = Image.open(base).convert('RGB'); e = W/ph.width
    ph = ph.resize((W, round(ph.height*e)), Image.LANCZOS); return ph.crop((0, y0, W, y0+alto))
def esp(dr, xy, t, f, fill, track=2.5):
    x, y = xy
    for ch in t: dr.text((x, y), ch, font=f, fill=fill); x += dr.textlength(ch, font=f) + track
    return x
def esp_len(dr, t, f, track=2.5): return sum(dr.textlength(c, font=f) + track for c in t) - track
def wrap(dr, t, f, w):
    out, cur = [], ''
    for p in t.split():
        s = (cur+' '+p).strip()
        if dr.textlength(s, font=f) <= w: cur = s
        else: out.append(cur); cur = p
    return out + [cur]
def titulo(dr, x, y, color, w=W-2*M):
    ls = wrap(dr, d['nombre'].upper(), TIT, w)
    for l in ls: dr.text((x, y), l, font=TIT, fill=color); y += 122
    return y + 26
def valores(dr, x, y, w, col_lab, col_num, col_div):
    n = len(d['valores']); cw = w / n
    for i, (k, v) in enumerate(d['valores']):
        cx = x + i*cw + (0 if i == 0 else 28)
        if i: dr.line((x+i*cw, y+4, x+i*cw, y+96), fill=col_div, width=2)
        esp(dr, (cx, y), k.upper().replace(' DE', ''), LAB, col_lab, 1.5)
        dr.text((cx, y+34), v, font=NUM, fill=col_num)
    return y + 110
def cta(dr, y, fill_txt=BLANCO):
    t = 'RESPÓNDEME Y TE ASESORO'; f = font(RC, 34, 'Bold'); tw = esp_len(dr, t, f, 2)
    x = (W - tw - 96)//2
    dr.rounded_rectangle((x, y, x+tw+96, y+80), radius=40, fill=CORAL); esp(dr, (x+48, y+19), t, f, fill_txt, 2)
    return y + 80
def nota(dr, y, color):
    for i, l in enumerate(wrap(dr, d['nota'], NOTA, W-2*M)):
        dr.text(((W-dr.textlength(l, font=NOTA))//2, y+i*30), l, font=NOTA, fill=color)
def hechos(dr, x, y, color, colk):
    for k, v in [('Título', d['titulo'])] + [x_ for x_ in d['datos'] if x_[0] != 'Modalidad']:
        dr.text((x, y), k, font=TXT, fill=colk); dr.text((x+230, y), v, font=TXTB, fill=color); y += 46
    return y
def banda_logo(im, alto=118):
    dr = ImageDraw.Draw(im); dr.rectangle((0, 0, W, alto), fill=VERDE)
    lg = logo(58); im.paste(lg, (M, (alto-58)//2), lg)
    t = 'ADMISIÓN 2027'; f = LAB; tw = esp_len(dr, t, f, 3)
    esp(dr, (W-M-tw, (alto-28)//2), t, f, (0xB9,0xDC,0xD5), 3)

# ---------- A: panel verde ----------
def A():
    im = Image.new('RGB', (W, H), VERDE); FH = 690
    im.paste(foto(FH-118, 150), (0, 118)); banda_logo(im); dr = ImageDraw.Draw(im)
    y = FH + 50
    esp(dr, (M, y), d['etiqueta'], LAB, CORAL, 3); y += 40
    y = titulo(dr, M, y, BLANCO) + 4
    dr.text((M, y), d['institucion'], font=SUB, fill=(0xB9,0xDC,0xD5)); y += 70
    y = hechos(dr, M, y, BLANCO, (0x9F,0xCF,0xC6)) + 22
    dr.line((M, y, W-M, y), fill=ACENTO, width=2); y += 30
    y = valores(dr, M, y, W-2*M, (0x9F,0xCF,0xC6), BLANCO, ACENTO) + 26
    y = cta(dr, y) + 22; nota(dr, y, (0x9F,0xCF,0xC6)); return im

# ---------- B: blanco editorial ----------
def B():
    im = Image.new('RGB', (W, H), BLANCO); FH = 660
    im.paste(foto(FH-118, 150), (0, 118)); banda_logo(im); dr = ImageDraw.Draw(im)
    # etiqueta sobre la foto, abajo a la izquierda
    t = d['etiqueta']; tw = esp_len(dr, t, LAB, 3)
    dr.rectangle((0, FH-62, M+tw+36, FH), fill=CORAL); esp(dr, (M, FH-46), t, LAB, BLANCO, 3)
    y = FH + 40
    y = titulo(dr, M, y, VERDE) + 4
    dr.text((M, y), d['institucion'], font=SUB, fill=ACENTO); y += 66
    y = hechos(dr, M, y, VERDE, (0x6B,0x8F,0x89)) + 28
    # tarjeta de valores verde
    dr.rounded_rectangle((M-24, y, W-M+24, y+184), radius=24, fill=VERDE)
    esp(dr, (M+4, y+20), d['titulo_valores'], LAB, (0xB9,0xDC,0xD5), 2); 
    valores(dr, M+4, y+64, W-2*M-8, (0x9F,0xCF,0xC6), BLANCO, ACENTO); y += 184
    dr.rectangle((0, H-176, W, H), fill=OSCURO)
    cta(dr, H-176+22); nota(dr, H-176+110, (0x9F,0xCF,0xC6)); return im

# ---------- C: foto completa + tarjeta ----------
def C():
    ph = foto(H-118, 60).filter(ImageFilter.GaussianBlur(0))
    im = Image.new('RGB', (W, H), OSCURO); im.paste(ph, (0, 118))
    g = Image.new('L', (1, H))
    for yy in range(H): t = max(0, (yy-520)/420); g.putpixel((0, yy), int(255*min(1, t)**0.9))
    im.paste(Image.new('RGB', (W, H), OSCURO), (0, 0), g.resize((W, H)))
    banda_logo(im); dr = ImageDraw.Draw(im)
    y = 740
    t = d['etiqueta']; tw = esp_len(dr, t, LAB, 3)
    dr.rounded_rectangle((M, y, M+tw+40, y+46), radius=23, fill=CORAL); esp(dr, (M+20, y+10), t, LAB, BLANCO, 3); y += 72
    y = titulo(dr, M, y, BLANCO) + 2
    dr.text((M, y), d['institucion'] + '  ·  ' + d['titulo'], font=SUB, fill=(0xCF,0xE5,0xE0)); y += 70
    # tarjeta blanca
    card_h = 250
    dr.rounded_rectangle((M-24, y, W-M+24, y+card_h), radius=28, fill=BLANCO)
    linea = '   ·   '.join(v for k, v in d['datos'] if k != 'Modalidad')
    dr.text((M+4, y+26), linea, font=TXTB, fill=VERDE)
    dr.line((M+4, y+82, W-M-4, y+82), fill=(0xD9,0xE8,0xE5), width=2)
    valores(dr, M+4, y+110, W-2*M-8, ACENTO, VERDE, (0xD9,0xE8,0xE5)); y += card_h + 34
    y = cta(dr, y) + 22; nota(dr, y, (0xB9,0xDC,0xD5)); return im

for n, fn in (('A', A), ('B', B), ('C', C)):
    p = os.path.join(outdir, f'propuesta-{n}.png'); fn().save(p, optimize=True); print(p)
