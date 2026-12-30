// Les images des boutons d'outils. « --couleur » est la couleur active.
export const IMAGES = {
  remplir: '<path fill="#fff" d="M10 30L32 8L54 30L34 50Q32 52 30 50Z"/><path fill="var(--couleur)" d="M12 31H53L34 50Q32 52 30 50Z"/><path fill="none" d="M20 20Q14 4 26 6Q32 8 34 26"/><path fill="var(--couleur)" d="M56 38C61 46 62 50 60 54C58 58 53 58 51 54C49 50 52 45 56 38Z"/>',
  magique: '<path fill="var(--couleur)" d="M16 34L38 12L50 24L28 46Z"/><path fill="#ffe3b8" d="M16 34L8 54L28 46Z"/><path fill="var(--couleur)" d="M12 44L8 54L18 50Z"/><path fill="#ffd21f" stroke-width="3" d="M52 36L54.5 43L61 46L54.5 49L52 56L49.5 49L43 46L49.5 43ZM17 6L18.8 11L24 13L18.8 15L17 20L15.2 15L10 13L15.2 11Z"/>',
  numeros: '<path fill="var(--couleur)" d="M8 33C4 14 20 4 34 7C52 8 62 22 58 38C56 54 42 60 28 57C16 56 10 48 8 33Z"/><path fill="none" stroke="#24202e" stroke-width="13" d="M17 25L25 19V44"/><path fill="none" stroke="#fff" stroke-width="6" d="M17 25L25 19V44"/><path fill="#fff" stroke-width="3.5" d="M44 19L47.500 27L56 28L49.500 34L51.500 43L44 38L36.500 43L38.500 34L32 28L40.500 27Z"/>',
  feutre: '<path fill="var(--couleur)" d="M24 30H40V56Q40 60 36 60H28Q24 60 24 56Z"/><path fill="#fff" d="M24 30L27 18H37L40 30Z"/><path fill="var(--couleur)" d="M27 18L29 6H35L37 18Z"/>',
  crayon: '<path fill="var(--couleur)" d="M22 26H42V54H22Z"/><path fill="#ffe3b8" d="M22 26L32 4L42 26Z"/><path fill="var(--couleur)" d="M28.5 12L32 4L35.5 12Z"/><path fill="#ffb3c7" d="M22 50H42V56Q42 60 38 60H26Q22 60 22 56Z"/>',
  pinceau: '<path fill="#ffd98a" d="M28 34H36L35 60H29Z"/><path fill="#c9ccd4" d="M24 24H40V36H24Z"/><path fill="var(--couleur)" d="M24 24C18 16 28 12 32 3C36 12 46 16 40 24Z"/>',
  gomme: '<path fill="#ff9fc0" d="M8 38L34 12Q37 9 40 12L54 26Q57 29 54 32L34 52H20L8 42Q6 40 8 38Z"/><path fill="#fff" d="M8 38L20 26L40 46L34 52H20L8 42Q6 40 8 38Z"/><path fill="none" d="M44 56H58"/>',
};
export const image = nom => `<svg viewBox="0 0 64 64">${IMAGES[nom]}</svg>`;
// Largeurs des trois ronds, sur une feuille de 1000 de large.
export const TAILLES = { feutre: [12, 26, 52], crayon: [12, 24, 48], pinceau: [22, 46, 90], gomme: [36, 70, 130], tampon: [110, 180, 280], magique: [22, 38, 66] };
