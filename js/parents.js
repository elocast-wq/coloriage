// Espace parent : un code, puis les réglages.
import { bouton, remuer } from './gestes.js';
import { reglages, regler } from './reglages.js';

const CODE = '0411';   // une barrière pour enfant, pas une protection : ce fichier est public
const ecran = document.getElementById('parents');
const creer = (nom, classe, texte) => { const e = document.createElement(nom); if (classe) e.className = classe; if (texte !== undefined) e.textContent = texte; return e; };
const fermer = () => { ecran.hidden = true; ecran.replaceChildren(); };
function boutonTexte(classe, texte, action) { const b = creer('button', classe, texte); bouton(b, () => action(b)); return b; }

export function ouvrirParents() {
  const boite = creer('div', 'boite'), points = creer('p', 'code'), clavier = creer('div', 'clavier');
  let saisie = '';
  const montrer = () => { points.textContent = '●'.repeat(saisie.length) + '○'.repeat(CODE.length - saisie.length); };
  const touche = c => {
    saisie = c === '⌫' ? saisie.slice(0, -1) : saisie + c;
    montrer();
    if (saisie === CODE) montrerReglages();
    else if (saisie.length >= CODE.length) { remuer(points); saisie = ''; setTimeout(montrer, 400); }
  };
  for (const c of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0']) clavier.append(boutonTexte('', c, () => touche(c)));
  montrer();
  boite.append(creer('h1', '', 'Espace parent'), creer('p', '', 'Entrez le code :'), points, clavier, boutonTexte('fermer', 'Retour aux dessins', fermer));
  ecran.replaceChildren(boite); ecran.hidden = false;
}
function montrerReglages() {
  const boite = creer('div', 'boite');
  const ligne = (nom, titre, detail) => {
    const l = boutonTexte('ligne', '', b => { regler(nom, !reglages[nom]); b.setAttribute('aria-checked', reglages[nom]); });
    const t = creer('span', '', titre);
    t.append(creer('small', '', detail)); l.append(t, creer('b'));
    l.setAttribute('role', 'switch'); l.setAttribute('aria-checked', reglages[nom]);
    return l;
  };
  boite.append(creer('h1', '', 'Réglages'),
    ligne('doigt', 'Dessiner aussi au doigt', 'Désactivé : seul le stylet dessine sur la feuille, et la main posée ne laisse jamais de trace. Les boutons restent utilisables au doigt.'),
    ligne('son', 'Sons', 'Les petites notes des couleurs, la musique de fin et la voix qui dit les chiffres.'),
    ligne('anglais', 'Chiffres en anglais', 'Désactivé : la voix dit « un, deux, trois ». Activé : « one, two, three ».'),
    boutonTexte('fermer', 'Retour aux dessins', fermer));
  ecran.replaceChildren(boite);
}
