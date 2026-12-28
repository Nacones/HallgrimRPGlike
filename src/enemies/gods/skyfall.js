// Lo que cae del cielo mientras corre una mecánica. Estorba el camino, pero casi nunca pisa el sitio donde hay que estar.

/** de cada cien caídas que tocarían un refugio, cuántas lo tocan de verdad */
export const SHELTER_HIT = 0.08;
/** parte de las caídas que buscan al campeón; el resto cae a su alrededor */
export const AIMED = 0.4;
/** avisos rojos a la vez */
export const MAX_FALLS = 2;

const touches = (p, r, zones) =>
  zones.some((z) => Math.hypot(p.x - z.x, p.z - z.z) < (z.r ?? 2) + r);

/**
 * Dónde cae lo siguiente, o null si no hay sitio limpio.
 * zones: refugios y objetivos, { x, z, r }. fit: mete el punto en la sala.
 */
export function chooseFall({ at, lead = at, r, zones = [], fit = (p) => p, random = Math.random }) {
  const sheltered = touches(at, 0, zones);
  // a quien ya cumple la mecánica no se le busca
  const first = !sheltered && random() < AIMED ? fit({ x: lead.x, z: lead.z }) : null;

  if (first && (!touches(first, r, zones) || random() < SHELTER_HIT)) {
    return first;
  }

  // de vez en cuando un refugio sí recibe una: hay que salir y volver a entrar
  if (sheltered && random() < SHELTER_HIT) {
    return fit({ x: at.x, z: at.z });
  }

  for (let i = 0; i < 14; i++) {
    const a = random() * Math.PI * 2;
    const d = 3.5 + random() * 5;
    const p = fit({ x: at.x + Math.sin(a) * d, z: at.z + Math.cos(a) * d });

    if (!touches(p, r, zones)) {
      return p;
    }
  }

  return null;
}
