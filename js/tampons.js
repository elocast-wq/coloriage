// Dix tampons originaux, dessinés dans un carré de 100 × 100.
// c : parties de la couleur choisie, b : parties blanches, l : traits, n : points noirs [x, y, rayon].
export const ENCRE = '#24202e';
export const TAMPONS = {
  etoile: { c: 'M50 8C54 8 60 31 64 34C68 37 92 36 93 41C94 46 74 58 72 63C70 68 79 90 75 93C71 96 54 80 50 80C46 80 29 96 25 93C21 90 30 68 28 63C26 58 6 46 7 41C8 36 32 37 36 34C40 31 46 8 50 8Z', l: 'M43 59Q50 66 57 59', n: [[41, 49, 3.5], [59, 49, 3.5]] },
  soleil: { c: 'M50 25A25 25 0 1 1 49.9 25Z', l: 'M50 14V6M50 94V86M14 50H6M94 50H86M24 24L18 18M82 82L76 76M76 24L82 18M18 82L24 76M42 56Q50 64 58 56', n: [[42, 46, 3.5], [58, 46, 3.5]] },
  fleur: { c: 'M50 35C38 10 72 10 60 30C82 16 94 44 66 46C92 58 72 82 58 62C60 90 30 86 42 62C24 78 6 52 34 46C8 38 24 14 42 32Z', b: 'M50 36A12 12 0 1 1 49.9 36Z' },
  coeur: { c: 'M50 88C20 66 8 50 10 32C13 10 42 8 50 30C58 8 87 10 90 32C92 50 80 66 50 88Z', l: 'M24 32Q26 23 34 22' },
  papillon: { c: 'M50 46C40 14 8 12 10 36C11 50 26 54 40 54C20 56 16 84 32 86C44 86 49 68 50 58C51 68 56 86 68 86C84 84 80 56 60 54C74 54 89 50 90 36C92 12 60 14 50 46Z', l: 'M50 38V72M49 36Q46 24 38 20M51 36Q54 24 62 20', b: 'M27 28A6 6 0 1 1 26.9 28ZM73 28A6 6 0 1 1 72.9 28Z' },
  poisson: { c: 'M68 50C76 40 86 32 94 30C90 42 90 58 94 70C86 68 76 60 68 50ZM8 50C18 26 54 22 72 50C54 78 18 74 8 50Z', l: 'M40 34Q50 50 40 66M14 56Q20 60 26 56', n: [[26, 45, 4]] },
  lune: { c: 'M62 8C30 10 12 34 18 60C24 86 54 98 80 82C58 80 46 64 46 46C46 28 52 16 62 8Z', l: 'M27 62Q32 68 38 64M26 48Q30 52 35 48' },
  champignon: { c: 'M8 52C8 4 92 4 92 52C92 62 8 62 8 52Z', b: 'M36 58H64C62 70 68 80 66 88Q50 96 34 88C32 80 38 70 36 58ZM36 26A7 7 0 1 1 35.9 26ZM64 30A8 8 0 1 1 63.9 30Z', n: [[45, 72, 2.8], [56, 72, 2.8]] },
  escargot: { c: 'M56 18A28 28 0 1 1 55.9 18Z', b: 'M8 48C8 38 22 36 24 48C26 62 30 72 44 74H88Q96 76 90 84Q86 88 78 88H34C14 86 10 66 8 48Z', l: 'M56 60C44 60 42 44 54 42C68 40 72 56 64 64M12 38L8 24M20 38L24 24', n: [[17, 50, 2.8]] },
  empreinte: { c: 'M50 46C66 46 82 66 76 80C70 94 58 84 50 84C42 84 30 94 24 80C18 66 34 46 50 46ZM16 34C24 30 32 44 28 52C22 60 10 54 9 46C8 40 11 36 16 34ZM84 34C76 30 68 44 72 52C78 60 90 54 91 46C92 40 89 36 84 34ZM36 10C46 8 48 26 44 34C36 40 27 32 27 22C27 15 31 11 36 10ZM64 10C54 8 52 26 56 34C64 40 73 32 73 22C73 15 69 11 64 10Z' },
};
export function dessinerTampon(ctx, nom, couleur) {
  const t = TAMPONS[nom];
  if (!t) return;
  ctx.lineWidth = 4.5; ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = ENCRE;
  for (const [d, f] of [[t.c, couleur], [t.b, '#fff']]) if (d) { const p = new Path2D(d); ctx.fillStyle = f; ctx.fill(p); ctx.stroke(p); }
  if (t.l) ctx.stroke(new Path2D(t.l));
  ctx.fillStyle = ENCRE;
  for (const [x, y, r] of t.n ?? []) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
}
export function imageTampon(nom) {
  const t = TAMPONS[nom], s = (d, f) => d ? `<path d="${d}" fill="${f}"/>` : '';
  return `<svg viewBox="-2 -2 104 104">${s(t.c, 'var(--couleur)')}${s(t.b, '#fff')}${s(t.l, 'none')}${(t.n ?? []).map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${ENCRE}" stroke="none"/>`).join('')}</svg>`;
}
