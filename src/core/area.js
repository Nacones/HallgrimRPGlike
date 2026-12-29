// Los bordes reales de la sala. Casi ninguna es cuadrada: quien use una sola medida deja que la gente se salga por el lado corto.
import { CFG } from './config.js';

const S = Math.SQRT1_2;
const into = (v, m) => (v > m ? m : v < -m ? -m : v);

/** mete un punto en la sala, dejando `m` metros hasta el borde (negativo: puede asomarse) */
export function keepInside(p, m = 0) {
  p.x = into(p.x, Math.max(0.5, CFG.hx - m));
  p.z = into(p.z, Math.max(0.5, CFG.hz - m));

  if (CFG.cut) {
    const d = -(p.x + p.z) * S - CFG.cut + m;

    if (d > 0) {
      p.x += d * S;
      p.z += d * S;
    }
  }

  return p;
}

/** ¿está a menos de `m` del borde, o fuera? */
export const atEdge = (x, z, m = 0) =>
  Math.abs(x) > CFG.hx - m ||
  Math.abs(z) > CFG.hz - m ||
  (CFG.cut > 0 && -(x + z) * S > CFG.cut - m);
