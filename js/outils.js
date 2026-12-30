// Les images des boutons d'outils. « --couleur » est la couleur active.
export const IMAGES = {
  remplir: '<path fill="#fff" d="M10 30L32 8L54 30L34 50Q32 52 30 50Z"/><path fill="var(--couleur)" d="M12 31H53L34 50Q32 52 30 50Z"/><path fill="none" d="M20 20Q14 4 26 6Q32 8 34 26"/><path fill="var(--couleur)" d="M56 38C61 46 62 50 60 54C58 58 53 58 51 54C49 50 52 45 56 38Z"/>',
  magique: '<path fill="var(--couleur)" d="M16 34L38 12L50 24L28 46Z"/><path fill="#ffe3b8" d="M16 34L8 54L28 46Z"/><path fill="var(--couleur)" d="M12 44L8 54L18 50Z"/><path fill="#ffd21f" stroke-width="3" d="M52 36L54.5 43L61 46L54.5 49L52 56L49.5 49L43 46L49.5 43ZM17 6L18.8 11L24 13L18.8 15L17 20L15.2 15L10 13L15.2 11Z"/>',
  feutre: '<path fill="var(--couleur)" d="M24 30H40V56Q40 60 36 60H28Q24 60 24 56Z"/><path fill="#fff" d="M24 30L27 18H37L40 30Z"/><path fill="var(--couleur)" d="M27 18L29 6H35L37 18Z"/>',
  crayon: '<path fill="var(--couleur)" d="M22 26H42V54H22Z"/><path fill="#ffe3b8" d="M22 26L32 4L42 26Z"/><path fill="var(--couleur)" d="M28.5 12L32 4L35.5 12Z"/><path fill="#ffb3c7" d="M22 50H42V56Q42 60 38 60H26Q22 60 22 56Z"/>',
  pinceau: '<path fill="#ffd98a" d="M28 34H36L35 60H29Z"/><path fill="#c9ccd4" d="M24 24H40V36H24Z"/><path fill="var(--couleur)" d="M24 24C18 16 28 12 32 3C36 12 46 16 40 24Z"/>',
  gomme: '<path fill="#ff9fc0" d="M8 38L34 12Q37 9 40 12L54 26Q57 29 54 32L34 52H20L8 42Q6 40 8 38Z"/><path fill="#fff" d="M8 38L20 26L40 46L34 52H20L8 42Q6 40 8 38Z"/><path fill="none" d="M44 56H58"/>',
};
export const ECOUTER = '<svg viewBox="0 0 64 64"><path fill="#ffd21f" d="M8 24H20L36 10V54L20 40H8Z"/><path fill="none" d="M44 22Q52 32 44 42M50 13Q64 32 50 51"/></svg>';
export const image = nom => `<svg viewBox="0 0 64 64">${IMAGES[nom]}</svg>`;
// Largeurs des trois ronds, sur une feuille de 1000 de large.
export const TAILLES = { feutre: [12, 26, 52], crayon: [12, 24, 48], pinceau: [22, 46, 90], gomme: [36, 70, 130], tampon: [110, 180, 280], magique: [22, 38, 66] };

// Les grandes images des rayons qui n'ont pas de dessin tout prêt.
export const AFFICHE_LIBRE = '<svg viewBox="0 0 1000 900"><path fill="#fff" stroke="none" d="M0 0H1000V900H0Z"/><g fill="none" stroke-width="58"><path stroke="#4cc7f4" d="M90 250C190 90 300 380 420 210S640 90 720 220"/><path stroke="#8ed43f" d="M100 480C230 330 330 600 470 440"/><path stroke="#ff79b4" d="M120 720C220 590 300 830 420 690"/></g><g transform="translate(345 90) scale(11)" stroke-width="2.6"><g transform="rotate(38 32 32)"><path fill="#ff5a4e" d="M22 26H42V54H22Z"/><path fill="#ffe3b8" d="M22 54L32 76L42 54Z"/><path fill="#ff5a4e" d="M28.500 68L32 76L35.500 68Z"/><path fill="#ffb3c7" d="M22 26V20Q22 16 26 16H38Q42 16 42 20V26Z"/></g></g></svg>';
export const FLECHE = '<svg viewBox="0 0 64 64"><path fill="#ffd21f" d="M22 10L50 32L22 54Z"/></svg>';
