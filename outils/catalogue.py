"""Fabrique tous les dessins (dessins/, chiffres/, fonds/) et js/catalogue.js. Lancer depuis la racine : python3 outils/catalogue.py
Ensuite : node outils/etiquettes.js, puis les contrôles."""
from dessins import D
from chiffres import ids
from vivants import V
import json
for d in D: d.ecrire()
for d in V: d.ecrire('vivants')
f = {d.id: [d.niveau, d.fiche()] for d in D}
# Les trois premiers dessins viennent de outils/dessiner.py.
f['pelleteuse'] = [1, [['#ffd21f', [3, 6, 7, 10, 11, 12, 14, 15, 16]], ['#4cc7f4', [1, 17]], ['#9c623c', [2, 5]], ['#8b91a0', [4, 8, 9, 13]]]]
f['loutre'] = [1, [['#ee3338', [6, 7, 9, 11, 16, 17, 20]], ['#4cc7f4', [1, 19]], ['#ffb95e', [4, 5, 15, 18]], ['#9c623c', [3, 8, 10, 12, 13, 14]], ['#8ed43f', [2]]]]
f['dragon'] = [2, [['#8ed43f', [7, 9, 10, 11, 15, 16, 19, 20]], ['#ffd21f', [12, 13, 14, 17, 18, 21, 23]], ['#8f4fe0', [4, 5, 6, 8, 22, 24]], ['#4cc7f4', [1]], ['#1f9e4c', [2, 3]]]]
# Du plus facile au plus riche, en mélangeant les thèmes.
ORDRE = 'pelleteuse chat fusee loutre gateau phare tracteur sousmarin caserne camion escargot chateau dragon herisson hibou train arrosage pieuvre tortue cabane renard licorne robot ours'.split()
assert sorted(ORDRE) == sorted(f)
l = '\n'.join('  ' + json.dumps({'id': i, 'zones': sum(len(z) for _, z in f[i][1]), 'numeros': f[i][1]}, separators=(',', ':')) + ',' for i in ORDRE)
c = '\n'.join('  ' + json.dumps({'id': d.id, 'zones': len(d.num)}) + ',' for d in ids)
v = '\n'.join('  ' + json.dumps({'id': d.id, 'zones': len(d.num), 'numeros': d.fiche()}, separators=(',', ':')) + ',' for d in V)
open('js/catalogue.js', 'w').write(f"// Fabriqué par outils/catalogue.py. numeros : une ligne par couleur, avec ses zones.\nexport const DESSINS = [\n{l}\n];\nexport const CHIFFRES = [\n{c}\n];\n// Les dessins qui s'animent ; numeros : une idée de couleurs, pour l'image de l'accueil.\nexport const VIVANTS = [\n{v}\n];\n")
print(len(f), 'dessins,', len(ids), 'chiffres,', len(V), 'dessins vivants')
