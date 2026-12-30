// Petits souvenirs de l'application, gardés sur l'iPad.
export const lire = k => { try { return localStorage.getItem(k); } catch { return null; } };
export const noter = (k, v) => { try { localStorage.setItem(k, v); } catch { /* tant pis */ } };
export const reglages = { doigt: lire('doigt') !== 'non', son: lire('son') !== 'non', anglais: lire('anglais') === 'oui' };
export function regler(nom, valeur) { reglages[nom] = valeur; noter(nom, valeur ? 'oui' : 'non'); }
