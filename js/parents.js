// Espace parent : une multiplication, puis les réglages.
import { bouton, remuer } from './gestes.js';
import { reglages, regler } from './reglages.js';

const ecran = document.getElementById('parents');
const creer = (nom, classe, texte) => { const e = document.createElement(nom); if (classe) e.className = classe; if (texte !== undefined) e.textContent = texte; return e; };
const fermer = () => { ecran.hidden = true; ecran.replaceChildren(); };
function boutonTexte(classe, texte, action) { const b = creer('button', classe, texte); bouton(b, () => action(b)); return b; }

export function ouvrirParents() {
  const a = 3 + Math.floor(Math.random() * 7), b = 3 + Math.floor(Math.random() * 7), attendu = String(a * b);
  const boite = creer('div', 'boite'), calcul = creer('p', 'calcul'), clavier = creer('div', 'clavier');
  let saisie = '';
  const montrer = () => { calcul.textContent = `${a} × ${b} = ${saisie || '?'}`; };
  const touche = c => {
    saisie = c === '⌫' ? saisie.slice(0, -1) : saisie + c;
    montrer();
    if (saisie === attendu) montrerReglages();
    else if (saisie.length >= attendu.length) { remuer(calcul); saisie = ''; setTimeout(montrer, 400); }
  };
  for (const c of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0']) clavier.append(boutonTexte('', c, () => touche(c)));
  montrer();
  boite.append(creer('h1', '', 'Espace parent'), creer('p', '', 'Un petit calcul pour entrer :'), calcul, clavier, boutonTexte('fermer', 'Retour aux dessins', fermer));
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
    ligne('son', 'Sons', 'Les petites notes des couleurs et la musique de fin.'),
    boutonTexte('fermer', 'Retour aux dessins', fermer));
  ecran.replaceChildren(boite);
}
