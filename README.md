# Marius

Application de coloriage familiale (HTML, CSS, JavaScript, sans dépendance). Aucune donnée n'est envoyée : les coloriages restent sur l'iPad.

- L'accueil propose cinq rayons (`RAYONS` dans `js/dessins.js`) : coloriage, par numéros, chiffres, carrés, dessin libre
- `dessins/`, `chiffres/` : dessins originaux, une zone à colorier par numéro `data-z` ; `fonds/` : fonds du dessin libre
- `js/carres.js` : les mosaïques, une grille de 10 × 9 par dessin
- `outils/dessins.py`, `outils/chiffres.py` : le tracé des dessins ; `python3 outils/catalogue.py` les fabrique, avec `js/catalogue.js` (couleurs par numéros)
- `outils/dessiner.py` : le tracé des trois premiers dessins
- `node outils/etiquettes.js` : place les chiffres dans les zones (`js/places.js`), à relancer après chaque changement de dessin
- `outils/safari.py` : captures avec WebKit, le moteur de Safari
- `outils/tester.js`, `outils/tester-dessin.js`, `outils/tester-numeros.js` : contrôles automatiques (Node et Playwright)
- À chaque publication, changer `VERSION` dans `sw.js`
