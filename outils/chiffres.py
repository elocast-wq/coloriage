"""Les grands chiffres de 1 à 10, chacun avec le bon nombre d'objets à colorier, et les fonds du dessin libre."""
from formes import *
C8 = lambda x, y, rx, ry: [(x + rx * math.sin(t * math.pi / 24), y - ry * math.cos(t * math.pi / 24)) for t in range(49)]
six = [(.2, .02), (-.08, .16), (-.25, .5), (-.24, .82), (-.02, 1), (.22, .92), (.28, .7), (.16, .5), (-.06, .48), (-.24, .64)]
TRAITS = {   # lignes, coupes (hauteur), yeux
    1: ([[(-.2, .22), (.06, 0), (.06, 1)]], [.36, .7], (.06, .16)),
    2: ([lisse([(-.27, .24), (-.18, .05), (.03, 0), (.25, .12), (.24, .36), (.04, .64), (-.26, 1)]) + [(.3, 1)]], [.38, .8], (.03, .01)),
    3: ([lisse([(-.26, .1), (0, 0), (.24, .12), (.2, .36), (-.04, .47)]), lisse([(-.04, .47), (.22, .56), (.28, .8), (.05, 1), (-.28, .9)])], [.47], (0, .01)),
    4: ([[(.12, 1), (.12, 0), (-.32, .68), (.34, .68)]], [.8], (-.02, .68)),
    5: ([[(.27, 0), (-.18, 0), (-.22, .42)], lisse([(-.22, .42), (.05, .36), (.28, .58), (.2, .9), (-.02, 1), (-.28, .9)])], [.22, .68], (.04, 0)),
    6: ([lisse(six)], [.36, .78], (-.02, .98)),
    7: ([[(-.3, 0), (.29, 0), (-.06, 1)]], [.16, .6], (.0, 0)),
    8: ([C8(0, .23, .23, .23), C8(0, .73, .28, .27)], [.47], (0, .0)),
    9: ([lisse([(-x, 1 - y) for x, y in six])], [.24, .66], (.02, .02)),
    0: ([C8(0, .5, .3, .5)], [.5], None)}
def chiffre(d, n, x, y, h, ep, larg=1):
    lignes, coupes, oe = TRAITS[n]; P = lambda p: (x + p[0] * h * larg, y + (p[1] - .5) * h)
    f = uni(*[LineString([P(p) for p in l]).buffer(ep / 2, 16, join_style=1) for l in lignes]).buffer(-6).buffer(6)
    l = sorted(morceaux(f, [[(0, P((0, c))[1]), (1000, P((0, c))[1])] for c in coupes]), key=lambda q: -q.area)
    while l[-1].area < 3000:   # une miette trop petite pour être touchée rejoint sa voisine
        m = l.pop(); i = max(range(len(l)), key=lambda i: l[i].buffer(1).intersection(m).area); l[i] = uni(l[i], m.buffer(.5))
    for k, q in enumerate(sorted(l, key=lambda q: q.centroid.y)):
        d.z(k % 3 + 1, q)
        for t in q.interiors: d.z(4, Polygon(t))
    if oe: X, Y = P(oe); e = max(ep * .13, 13); d.yeux(round(X - e * 1.7), round(Y - e * .6), round(X + e * 1.7), round(Y - e * .6), round(e)); d.sourire(round(X), round(Y + e * 1.1), round(e * 1.5), round(e * .8))
def poisson(d, x, y, s): d.z(5, uni(ell(x - 12 * s, y, 62 * s, 42 * s), pol([(x + 36 * s, y), (x + 80 * s, y - 42 * s), (x + 80 * s, y + 42 * s)], 6))); d.yeux(round(x - 40 * s), round(y - 8 * s), r=round(9 * s))
def papillon(d, x, y, s): d.z(5, uni(ell(x - 36 * s, y - 22 * s, 38 * s, 36 * s), ell(x + 36 * s, y - 22 * s, 38 * s, 36 * s), ell(x - 28 * s, y + 30 * s, 28 * s, 28 * s), ell(x + 28 * s, y + 30 * s, 28 * s, 28 * s))); d.noir(ell(x, y, 9 * s, 46 * s)); d.t((x, y - 40 * s), (x - 10 * s, y - 62 * s), (x - 24 * s, y - 70 * s), w=7).t((x, y - 40 * s), (x + 10 * s, y - 62 * s), (x + 24 * s, y - 70 * s), w=7)
def pomme(d, x, y, s): d.z(5, blob([(x, y - 36 * s), (x + 36 * s, y - 50 * s), (x + 66 * s, y - 14 * s), (x + 48 * s, y + 48 * s), (x, y + 56 * s), (x - 48 * s, y + 48 * s), (x - 66 * s, y - 14 * s), (x - 36 * s, y - 50 * s)])); d.t((x, y - 38 * s), (x + 3 * s, y - 58 * s), (x + 14 * s, y - 74 * s), w=10)
def ballon(d, x, y, s): d.z(5, uni(ell(x, y - 10 * s, 58 * s, 68 * s), pol([(x - 16 * s, y + 74 * s), (x, y + 50 * s), (x + 16 * s, y + 74 * s)], 3))); d.t((x, y + 76 * s), (x + 9 * s, y + 98 * s), (x - 2 * s, y + 120 * s), w=8)
def fleur(d, x, y, s): d.z(5, uni(*[cer(x + 40 * s * math.cos(a), y + 40 * s * math.sin(a), 27 * s) for a in [i * math.pi / 3 for i in range(6)]], cer(x, y, 40 * s))); d.noir(cer(x, y, 12 * s))
OBJ = {1: lambda d, x, y, s: (d.z(5, cer(x, y, 74 * s)), d.d('<path d="' + ''.join(f'M{x + 96 * s * math.cos(a):.0f} {y + 96 * s * math.sin(a):.0f}L{x + 118 * s * math.cos(a):.0f} {y + 118 * s * math.sin(a):.0f}' for a in [i * math.pi / 4 for i in range(8)]) + '"/>'), d.yeux(x - 26 * s, y - 10 * s, x + 26 * s, y - 10 * s, round(12 * s)).sourire(x, y + 14 * s, 22 * s, 13 * s)),
       2: lambda d, x, y, s: d.z(5, coeur(x, y, 1.5 * s)), 3: ballon, 4: pomme, 5: lambda d, x, y, s: d.z(5, etoile(x, y + 4, 80 * s)), 6: poisson,
       7: lambda d, x, y, s: d.z(5, feuille(x, y, 78 * s, 44 * s, -28)).t((x - 40 * s, y + 21 * s), (x + 36 * s, y - 19 * s), w=9), 8: papillon, 9: lambda d, x, y, s: d.z(5, nuage(x, y, .82 * s)), 10: fleur}
PLACE = {1: [(190, 230)], 2: [(170, 250), (830, 620)], 3: [(160, 200), (840, 330), (160, 600)], 4: [(130, 200), (130, 730), (870, 200), (870, 730)], 5: [(140, 180), (850, 180), (140, 450), (850, 450), (140, 720)]}
ids = []
for n in range(1, 11):
    d = Dessin(f'chiffre-{n}', 1, ['#ee3338'] * 5); ids.append(d)
    d.z(4, CIEL)
    if n <= 5:
        chiffre(d, n, {1: 590}.get(n, 510), 450, 540, 118 if n == 4 else 150, 1.08 if n == 4 else 1)
        for x, y in PLACE[n]: OBJ[n](d, x, y, {1: 1.35, 2: 1.35}.get(n, 1.12))
    else:
        a = (n + 1) // 2; rang = lambda m, y: [(500 + (i - (m - 1) / 2) * 190, y) for i in range(m)]
        if n == 10: chiffre(d, 1, 330, 450, 330, 116); chiffre(d, 0, 620, 450, 330, 116)
        else: chiffre(d, n, 500, 450, 385 if n != 7 else 350, 118 if n == 7 else 88, 1 if n == 7 else 1.35)
        for x, y in rang(a, 110) + rang(n - a, 795): OBJ[n](d, x, y, .96)
    d.ecrire('chiffres')
# ---- Fonds
def fond(nom, parts):
    open(f'fonds/{nom}.svg', 'w').write('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 900" fill="none" stroke-linecap="round" stroke-linejoin="round">' + '\n'.join(f'<path d="{chemin(f)}" fill="{c}"' + (f' stroke="{t}" stroke-width="8"' if t else '') + '/>' for f, c, t in parts) + '\n</svg>\n')
def sapin(x, y, s, c, t): return [(rec(x - 14 * s, y - 20, 28 * s, 60 * s, 4), '#d9b99a', None), (uni(*[pol([(x, y - (330 - i * 70) * s), (x + (62 + i * 26) * s, y - (190 - i * 80) * s), (x - (62 + i * 26) * s, y - (190 - i * 80) * s)], 8) for i in range(3)]), c, t)]
fond('foret', [(CIEL, '#e6f6fd', None), (sol(560), '#cfeac0', None)] + sapin(130, 640, .95, '#a9d8a0', '#86bf80') + sapin(330, 580, .7, '#bfe3b4', '#9acb92') + sapin(880, 650, 1.05, '#a9d8a0', '#86bf80') + sapin(690, 575, .7, '#bfe3b4', '#9acb92') + [(sol(745), '#dcefc3', '#b3d795')])
fond('neige', [(CIEL, '#dcecf8', None), (pol([(-60, 640), (230, 250), (520, 640)], 20), '#c3d9ec', '#a5c3dc'), (pol([(420, 640), (740, 180), (1080, 640)], 20), '#c3d9ec', '#a5c3dc'), (pol([(660, 298), (740, 180), (828, 298), (780, 282), (740, 310), (700, 282)], 6), '#ffffff', None), (sol(610), '#ffffff', '#c5dbea')] + [(cer(x, y, r), '#ffffff', None) for x, y, r in ((90, 120, 13), (260, 70, 10), (430, 180, 14), (590, 90, 11), (900, 110, 14), (120, 330, 10), (560, 330, 11), (950, 330, 11))])
fond('ville', [(CIEL, '#fdeedd', None)] + [(rec(x, y, w, 900, 12), c, '#d5b9c9') for x, y, w, c in ((30, 330, 150, '#f6d5dd'), (200, 210, 160, '#e3dcf5'), (380, 390, 150, '#d6eaf8'), (550, 160, 170, '#f9e2b8'), (740, 320, 230, '#dcefc3'))] + [(rec(x + i * 62, y + j * 82, 36, 46, 8), '#ffffffb0', None) for x, y, w, h in ((56, 370, 2, 4), (230, 250, 2, 5), (406, 430, 2, 3), (586, 200, 2, 6), (782, 360, 3, 4)) for i in range(w) for j in range(h)] + [(box(-20, 730, 1020, 920), '#cfd2da', '#b1b5c1')] + [(rec(x, 806, 110, 16, 8), '#ffffff', None) for x in (40, 260, 480, 700, 920)])
fond('espace', [(CIEL, '#33276b', None), (cer(790, 210, 120), '#ffb59e', '#e6907a'), (ell(790, 218, 205, 34, -14), '#ffe0a8', '#e6b974'), (cer(170, 640, 88), '#9fdcd3', '#74bdb2'), (Polygon(lisse([(-20, 830), (250, 770), (520, 800), (800, 760), (1020, 800)]) + [(1020, 920), (-20, 920)]), '#c9c3e6', '#a59dcf'), (ell(330, 850, 60, 16), '#b0a8d8', None), (ell(700, 840, 80, 18), '#b0a8d8', None)] + [(etoile(x, y, r, 4, .4, 0, 2), '#ffedb0', None) for x, y, r in ((130, 130, 34), (380, 90, 24), (480, 330, 30), (90, 380, 22), (900, 470, 30), (640, 560, 24), (380, 560, 20))])
arc = [(cer(500, 720, r).intersection(box(-300, -300, 1300, 720)), c, None) for r, c in ((560, '#ffc4c0'), (490, '#ffdcae'), (420, '#fff3b5'), (350, '#cdecc0'), (280, '#c2e4f7'), (210, '#ddd0f5'), (140, '#e6f6fd'))]
fond('arcenciel', [(CIEL, '#e6f6fd', None)] + arc + [(sol(680), '#cfeac0', '#a9d394')] + [(nuage(x, 660, 1.5), '#ffffff', '#d3e6f0') for x in (70, 930)])
