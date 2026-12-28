// El peso: la regla de Annwn. Cada nivel de barro golpea más y se mueve peor. Sin escena, para poder probarla.

/** ligero, cargado y hundido */
export const WEIGHT = [
  { name: 'Ligero', dmg: 1, speed: 1, dash: 1 },
  { name: 'Cargado', dmg: 1.18, speed: 0.88, dash: 0.62 },
  { name: 'Hundido', dmg: 1.4, speed: 0.7, dash: 0 },
];
/** latidos de barro para subir un nivel, y de agua para bajarlo */
export const FILL = 1.7;
export const RINSE = 0.7;
/** dentro del barro se camina todavía más despacio */
export const WADE = 0.82;

export const inside = ([x, z, rx, rz], p, m = 1) =>
  ((p.x - x) / (rx * m)) ** 2 + ((p.z - z) / (rz * m)) ** 2 < 1;

/** `s`: { lvl, w }. `w` va de 0 a 2; el barro lo sube, el agua lo baja. Devuelve cuánto cambió el nivel */
export function weigh(s, mud, clean, dt) {
  const had = s.lvl;

  if (clean) {
    s.w = Math.max(0, s.w - dt / RINSE);
    s.lvl = Math.min(had, Math.ceil(s.w - 1e-6));
  } else if (mud) {
    s.w = Math.min(2, s.w + dt / FILL);
    s.lvl = Math.max(had, Math.floor(s.w + 1e-6));
  }

  return s.lvl - had;
}
