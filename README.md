# Marius

Application de coloriage familiale (HTML, CSS, JavaScript, sans dépendance). Aucune donnée n'est envoyée : les coloriages restent sur l'iPad.

- `dessins/` : dessins originaux, une zone à colorier par numéro `data-z`
- `fonds/` : fonds du dessin libre
- `outils/dessiner.py` : fabrique les SVG de `dessins/`
- `outils/tester.js`, `outils/tester-dessin.js` : contrôles automatiques (Node et Playwright)
- À chaque publication, changer `VERSION` dans `sw.js`
