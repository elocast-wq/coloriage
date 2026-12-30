// Pour les contrôles : aller jusqu'à un dessin en passant par les vrais boutons (maison, rayon, flèches).
module.exports = async (page, tape, rayon, dessin) => {
  const voit = s => page.locator(s).isVisible();
  if (await voit('#atelier')) { await tape('#maison'); await page.waitForSelector('#choix:not([hidden])'); }
  if (await voit('#choix') && await page.locator('#choix').getAttribute('data-rayon') !== rayon) await tape('#retour');
  if (!await voit('#choix')) { await page.waitForSelector('#accueil:not([hidden])'); await tape(`[data-rayon=${rayon}].carte`); await page.waitForSelector(`#choix[data-rayon=${rayon}]:not([hidden])`); }
  const suite = async () => { const avant = await page.locator('#cartes').innerHTML(); return avant; };
  while (await voit('#avant:not(.cache)') && !await voit(`#cartes [data-dessin=${dessin}]`)) { const a = await suite(); await tape('#avant'); await page.waitForFunction(a => document.querySelector('#cartes').innerHTML !== a, a); }
  while (!await voit(`#cartes [data-dessin=${dessin}]`)) { const a = await suite(); await tape('#apres'); await page.waitForFunction(a => document.querySelector('#cartes').innerHTML !== a, a); }
  await tape(`#cartes [data-dessin=${dessin}]`); await page.waitForSelector('#feuille svg');
};
