# Marius

Application de coloriage familiale (HTML, CSS, JavaScript, sans dépendance). Aucune donnée n'est envoyée : les coloriages restent sur l'iPad.

- `dessins/` : dessins originaux, une zone à colorier par numéro `data-z`
- `fonds/` : fonds du dessin libre
- `js/numeros.js` : les couleurs du mode par numéros ; `outils/etiquettes.js` place les chiffres (`js/places.js`)
- `outils/dessiner.py` : fabrique les SVG de `dessins/`
- `outils/safari.py` : captures avec WebKit, le moteur de Safari
- `outils/tester.js`, `outils/tester-dessin.js`, `outils/tester-numeros.js` : contrôles automatiques (Node et Playwright)
- À chaque publication, changer `VERSION` dans `sw.js`
