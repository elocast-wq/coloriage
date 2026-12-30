"""Petite boîte à formes pour les dessins (demande « pip install shapely »). Feuille : 1000 x 900."""
import math
from shapely.geometry import Point, Polygon, LineString, box, MultiPolygon
from shapely.ops import unary_union, split
from shapely import affinity as A
ENCRE = '#24202e'
def cer(x, y, r): return Point(x, y).buffer(r, 32)
def ell(x, y, rx, ry, a=0): return A.rotate(A.scale(Point(0, 0).buffer(1, 40), rx, ry), a).buffer(0) if not (x or y) else A.translate(A.rotate(A.scale(Point(0, 0).buffer(1, 40), rx, ry), a), x, y)
def arr(p, r): return p.buffer(-r).buffer(2 * r, 16).buffer(-r, 16) if r else p      # coins arrondis
def rec(x, y, w, h, r=24, a=0): return A.rotate(box(x + r, y + r, x + w - r, y + h - r).buffer(r, 16), a)
def pol(pts, r=14):
    p = Polygon(pts); return p.buffer(-r).buffer(r, 16) if r else p
def lisse(pts, ferme=False, n=14):
    p = list(pts); out = []; m = len(p)
    g = (lambda i: p[i % m]) if ferme else (lambda i: p[max(0, min(m - 1, i))])
    for i in range(m if ferme else m - 1):
        a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
        for k in range(n):
            t = k / n
            out.append(tuple(.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3) for j in (0, 1)))
    return out + ([] if ferme else [p[-1]])
def blob(pts): return Polygon(lisse(pts, True)).buffer(0)                              # forme ronde par points
def tube(pts, l): return LineString(lisse(pts)).buffer(l / 2, 16)                       # bras, queue, tuyau
def uni(*l): return unary_union(l)
def nuage(x, y, s=1): return uni(cer(x - 70 * s, y + 8 * s, 42 * s), cer(x - 14 * s, y - 24 * s, 56 * s), cer(x + 52 * s, y, 46 * s), box(x - 70 * s, y, x + 52 * s, y + 48 * s).buffer(2)).buffer(6 * s).buffer(-6 * s)
def coeur(x, y, s=1, a=0): return A.rotate(blob([(x, y + 48 * s), (x - 46 * s, y + 4 * s), (x - 48 * s, y - 28 * s), (x - 24 * s, y - 44 * s), (x, y - 24 * s), (x + 24 * s, y - 44 * s), (x + 48 * s, y - 28 * s), (x + 46 * s, y + 4 * s)]), a)
def etoile(x, y, r, n=5, k=.52, a=0, coin=6): return arr(Polygon([(x + (r if i % 2 == 0 else r * k) * math.sin(math.pi * i / n + a), y - (r if i % 2 == 0 else r * k) * math.cos(math.pi * i / n + a)) for i in range(2 * n)]), coin)
def goutte(x, y, s=1, a=0): return A.rotate(blob([(x, y - 62 * s), (x + 22 * s, y - 20 * s), (x + 36 * s, y + 14 * s), (x + 22 * s, y + 44 * s), (x, y + 52 * s), (x - 22 * s, y + 44 * s), (x - 36 * s, y + 14 * s), (x - 22 * s, y - 20 * s)]), a)
def feuille(x, y, l, w, a=0): return A.rotate(blob([(x - l, y), (x - l * .3, y - w), (x + l * .5, y - w * .8), (x + l, y), (x + l * .5, y + w * .8), (x - l * .3, y + w)]), a, origin=(x, y))
def sol(y=745): return Polygon(lisse([(-20, y + 10), (240, y - 18), (500, y), (760, y + 8), (1020, y - 12)]) + [(1020, 920), (-20, 920)])
CIEL = box(-20, -20, 1020, 920)
def morceaux(f, lignes):
    l = [f]
    for g in lignes:
        g = g if hasattr(g, 'geom_type') else LineString(g); l = [q for p in l for q in split(p, g).geoms if q.area > 30]
    return l
def chemin(p):
    if isinstance(p, MultiPolygon): p = max(p.geoms, key=lambda q: q.area)
    c = list(p.exterior.simplify(.3).coords)[:-1]; f = lambda v: f'{v:.1f}'.rstrip('0').rstrip('.').replace('-0', '0') if abs(v) < .05 else f'{v:.1f}'.rstrip('0').rstrip('.')
    return 'M' + 'L'.join(f'{f(x)} {f(y)}' for x, y in c) + 'Z'
class Dessin:
    def __init__(s, id, niveau, couleurs): s.id, s.niveau, s.couleurs, s.parts, s.num, s.formes = id, niveau, couleurs, [], [], []
    def z(s, k, *formes):
        for f in formes: s.num.append(k); s.formes.append(f); s.parts.append(f'<path data-z="{len(s.num)}" d="{chemin(f)}" fill="#fff"/>')
        return s
    def coupe(s, ks, f, lignes, axe=1):        # une forme découpée en plusieurs zones, rangées de haut en bas (axe 1) ou de gauche à droite (axe 0)
        l = sorted(morceaux(f, lignes), key=lambda q: q.centroid.coords[0][axe]); ks = [ks] * len(l) if isinstance(ks, int) else ks
        if len(l) != len(ks): raise SystemExit(f'{s.id} : {len(l)} morceaux pour {len(ks)} couleurs')
        for k, q in zip(ks, l): s.z(k, q)
        return s
    def d(s, x): s.parts.append(f'<g pointer-events="none">{x}</g>'); return s
    def t(s, *pts, w=11): return s.d(f'<path d="M' + 'L'.join(f'{x:.0f} {y:.0f}' for x, y in lisse(pts, n=8)) + f'" stroke-width="{w}"/>')
    def noir(s, *formes): return s.d(''.join(f'<path d="{chemin(f)}" fill="{ENCRE}" stroke="none"/>' for f in formes))
    def yeux(s, x1, y1, x2=None, y2=None, r=22):
        for x, y in [(x1, y1)] + ([(x2, y2)] if x2 is not None else []): s.d(f'<ellipse cx="{x}" cy="{y}" rx="{r}" ry="{r * 1.2:.0f}" fill="{ENCRE}" stroke="none"/><circle cx="{x + r * .33:.0f}" cy="{y - r * .42:.0f}" r="{r * .38:.0f}" fill="#fff" stroke="none"/>')
        return s
    def sourire(s, x, y, l=40, h=26): return s.d(f'<path d="M{x - l} {y}Q{x} {y + 2 * h} {x + l} {y}" stroke-width="12"/>')
    def ecrire(s, dossier='dessins'):
        open(f'{dossier}/{s.id}.svg', 'w').write('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 900" fill="none" stroke="#24202e" stroke-width="14" stroke-linecap="round" stroke-linejoin="round">\n' + '\n'.join(s.parts) + '\n</svg>\n'); return s
    def fiche(s):
        g = [[c, [i + 1 for i, k in enumerate(s.num) if k == n + 1]] for n, c in enumerate(s.couleurs)]
        if any(not l for _, l in g): raise SystemExit(f'{s.id} : couleur inutilisée')
        return g
