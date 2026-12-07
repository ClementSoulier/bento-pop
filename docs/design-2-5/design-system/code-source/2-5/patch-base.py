"""Correctifs appliqués au paquet de la refonte avant l'ajout 2.5 : l'original de Popy diable remplace la découpe provisoire."""
import base64, io, re, sys
from PIL import Image
path = sys.argv[1]
im = Image.open('../../assets/Popy/popy-diable.png').convert('RGBA').resize((320, 320), Image.LANCZOS)
buf = io.BytesIO(); im.save(buf, 'WEBP', quality=82, method=6); b64 = base64.b64encode(buf.getvalue()).decode()
s = open(path, encoding='utf-8').read()
s, n = re.subn(r'(diable:"data:image/webp;base64,)([A-Za-z0-9+/=]+)(")', lambda m: m.group(1) + b64 + m.group(3), s, count=1)
s = s.replace('A=Q[e]==="diable";return a("span",{className:p("mbp-avatar"', 'A=!1;return a("span",{className:p("mbp-avatar"', 1)
s = s.replace('n=Q[e]==="diable";return a("button",{type:"button",role:"radio"', 'n=!1;return a("button",{type:"button",role:"radio"', 1)
open(path, 'w', encoding='utf-8').write(s); print('diable remplacé', n)
