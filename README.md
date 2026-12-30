# Marius

Application de coloriage familiale (HTML, CSS, JavaScript, sans framework). Aucune donnée n'est envoyée : les coloriages restent sur l'iPad.

- L'accueil propose sept rayons (`RAYONS` dans `js/dessins.js`) : coloriage, dessins qui s'animent, par numéros, chiffres, lettres, carrés, dessin libre ; puis les albums ajoutés par les parents
- `dessins/`, `chiffres/` : dessins originaux, une zone à colorier par numéro `data-z` ; `fonds/` : fonds du dessin libre
- `vivants/`, `outils/vivants.py`, `js/vivants.js` : les dessins qui s'animent une fois coloriés (tracé, puis mouvement de chaque partie)
- `js/lettres.js` : le prénom et les 26 lettres à suivre en pointillés (tracé, sens, guide animé)
- `js/carres.js` : les mosaïques, une grille de 10 × 9 par dessin
- `outils/dessins.py`, `outils/chiffres.py` : le tracé des dessins ; `python3 outils/catalogue.py` les fabrique, avec `js/catalogue.js` (couleurs par numéros)
- `outils/dessiner.py` : le tracé des trois premiers dessins
- `node outils/etiquettes.js` : place les chiffres dans les zones (`js/places.js`), à relancer après chaque changement de dessin
- `js/feuilles.js` : transforme une image, une photo ou une page de PDF en coloriage (cadrage, traits nets, zones) ; `js/import.js` : les écrans d'import ; `js/perso.js` : feuilles et albums, gardés uniquement sur l'iPad
- `js/parents.js`, `js/interface.js`, `js/sauvegarde.js` : espace parent, sauvegarde et restauration en un seul fichier
- `bibliotheques/pdfjs/` : PDF.js 6.5.438 (Mozilla, licence Apache 2.0), chargé seulement à l'ouverture d'un PDF
- `outils/safari.py` : captures avec WebKit, le moteur de Safari
- `outils/tester.js`, `outils/tester-dessin.js`, `outils/tester-numeros.js`, `outils/tester-import.js`, `outils/tester-deux.js`, `outils/tester-lettres.js`, `outils/tester-vivants.js`, `outils/tester-tri.js` : contrôles automatiques (Node et Playwright)
- À chaque publication, changer `VERSION` dans `sw.js`
