"""Narzędzie (uruchamiane ręcznie): kopiuje stronę do _build/ i generuje zdjęcia skrytek z rozpiski (Google Drive, HEIC).
Wymagania: pip install -r tools/wymagania.txt (pillow, pillow-heif)
Uruchamiane przez Vercel (buildCommand). Lokalnie: python3 build.py [katalog_z_plikami_heic]"""
import os, sys, shutil, urllib.request, io
from PIL import Image, ImageOps
import pillow_heif

pillow_heif.register_heif_opener()
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, '_build')
LOCAL = sys.argv[1] if len(sys.argv) > 1 else None

# zdjęcia stron rozpiski (folder "GBARt 2,5/24 KF 250-21 Renault")
SRC = {
    'IMG_8346': '1Hc80_vmB0SEhucFCGkvmmkGwgEjsXyoU',
    'IMG_8349': '1cx2qsGy3mY0PWvb31m0i_dPX_9qzZqF9',
    'IMG_8351': '1L1bmhLrEyod1Ebzh8VtW0lDlz6HFdpJv',
    'IMG_8353': '172jpp4qDQx4GBnAUr-c2HNhu3gpfvDid',
    'IMG_8356': '1s-GL0BehMMgPMFRZYFQ1VJpyYfp9oFbe',
    'IMG_8358': '1_dp291dq4HnWY5CD2HVR1BRGTKNRHEgn',
    'IMG_8360': '19D5GPup5o9Y6msuxPPDytbNMDMn9yBCR',
    'IMG_8361': '1spcWcCk55d79w-fOJHhlwgyWkPWV8bXZ',
    'IMG_8363': '1TMJztWFH1zeQDgRAB300k6c8ewP8xKV2',
}
# kadry w układzie 1050×1400 (podgląd strony), przeliczane na pełną rozdzielczość
S = 3024 / 1050
CROPS = {
    'img/gbart/cover.jpg':     ('IMG_8346', (245, 340, 890, 908), 1100),
    'img/gbart/K2.jpg':        ('IMG_8349', (222, 322, 852, 1140), 1100),
    'img/gbart/K3.jpg':        ('IMG_8351', (160, 358, 800, 1195), 1100),
    'img/gbart/D1.jpg':        ('IMG_8353', (180, 232, 982, 1332), 1100),
    'img/gbart/D2.jpg':        ('IMG_8356', (70, 308, 758, 1218), 1100),
    'img/gbart/D3.jpg':        ('IMG_8358', (12, 142, 886, 1312), 1100),
    'img/gbart/AUTOPOMPA.jpg': ('IMG_8360', (192, 282, 948, 1298), 1100),
    'img/gbart/DACH.jpg':      ('IMG_8361', (8, 462, 1048, 982), 1100),
    'img/gbart/KABINA1.jpg':   ('IMG_8363', (142, 407, 516, 908), 1100),
    'img/gbart/KABINA2.jpg':   ('IMG_8363', (564, 410, 926, 903), 1100),
    'img/gbart/items/stojak-hydrantowy.jpg': ('IMG_8358', (590, 690, 735, 1160), 800),
    'img/gbart/items/rozpieracz-sp777.jpg':  ('IMG_8356', (200, 700, 500, 905), 800),
    'img/gbart/items/pompa-p630.jpg':        ('IMG_8356', (480, 715, 670, 905), 800),
    'img/gbart/items/kasetony-w42.jpg':      ('IMG_8351', (325, 565, 705, 680), 800),
    'img/gbart/items/rozdzielacz.jpg':       ('IMG_8351', (410, 830, 545, 940), 800),
    'img/gbart/items/wiaderko-wapno.jpg':    ('IMG_8351', (280, 980, 360, 1055), 800),
    'img/gbart/items/stozki.jpg':            ('IMG_8361', (295, 705, 510, 810), 800),
    'img/gbart/items/weze-ssawne.jpg':       ('IMG_8361', (430, 770, 910, 850), 800),
}
STATIC = ['index.html', 'style.css', 'app.js', 'data.js', 'manifest.webmanifest',
          'icon.svg']


def icons():
    from PIL import ImageDraw
    for s in (180, 192, 512):
        im = Image.new('RGB', (s, s), '#e2311d'); d = ImageDraw.Draw(im); k = s / 100
        d.rounded_rectangle([18*k, 26*k, 82*k, 74*k], 7*k, fill='#121316')
        d.rounded_rectangle([24*k, 32*k, 40*k, 68*k], 3*k, fill='#f6c21c')
        d.rounded_rectangle([44*k, 32*k, 56*k, 68*k], 3*k, fill='#f2f0ec')
        d.rounded_rectangle([60*k, 32*k, 76*k, 68*k], 3*k, fill='#f2f0ec')
        im.save(os.path.join(OUT, f'icon-{s}.png'))


def fetch(name):
    if LOCAL:
        return Image.open(os.path.join(LOCAL, name + '.heic'))
    fid = SRC[name]
    for url in (f'https://drive.usercontent.google.com/download?id={fid}&export=download&confirm=t',
                f'https://drive.google.com/uc?export=download&id={fid}'):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
            data = urllib.request.urlopen(req, timeout=60).read()
            return Image.open(io.BytesIO(data))
        except Exception as e:  # noqa
            print('  retry', name, e)
    raise SystemExit(f'Nie udało się pobrać {name} z Google Drive')


def main():
    shutil.rmtree(OUT, ignore_errors=True)
    os.makedirs(OUT)
    for f in STATIC:
        shutil.copy(os.path.join(ROOT, f), OUT)
    icons()
    cache = {}
    for dest, (src, box, size) in CROPS.items():
        if src not in cache:
            print('pobieram', src)
            cache[src] = ImageOps.exif_transpose(fetch(src)).convert('RGB')
        im = cache[src].crop(tuple(int(v * S) for v in box))
        im.thumbnail((size, size), Image.LANCZOS)
        path = os.path.join(OUT, dest)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        im.save(path, quality=80, optimize=True, progressive=True)
    print('OK', len(CROPS), 'zdjęć')


main()
