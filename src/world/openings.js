// Los vanos de una sala: dónde se abre el muro y cuánto. Si de aquí se sale eligiendo premio, el muro tiene las tres puertas desde el principio.
import { hasDoors } from '../run/paths.js';
import { ROOMS } from './dungeon-rooms.js';

/** medio ancho de una puerta sola */
export const DOOR = 1.75;

const cache = new Map();

/** { n: [{u, w, id}], w: [...] }. `u` a lo largo del muro, `w` medio ancho, `id` cómo se llama su reja */
export function openings(d) {
  let o = cache.get(d);

  if (o) {
    return o;
  }

  o = { n: [], w: [] };
  cache.set(d, o);

  const id = Object.keys(ROOMS).find((q) => ROOMS[q] === d);

  if (!id || !hasDoors(id)) {
    for (const s of d.exits) {
      o[s].push({ u: 0, w: DOOR, id: s });
    }

    return o;
  }

  const roomy = d.hx >= 11;
  const w = roomy ? 1.4 : 1.12;

  if (d.exits.length > 1) {
    const g = roomy ? 2.75 : 2.3;
    o.n.push({ u: -g, w, id: 'p0' }, { u: g, w, id: 'p2' });
    o.w.push({ u: 0, w, id: 'p1' });
  } else {
    const g = roomy ? 4.5 : 3.75;
    o.n.push({ u: -g, w, id: 'p0' }, { u: 0, w, id: 'p1' }, { u: g, w, id: 'p2' });
  }

  return o;
}

/** ¿cae `u` (con medio ancho `r`) sobre alguna puerta de ese muro? */
export const atDoor = (list, u, r = 0) => list.some((q) => Math.abs(u - q.u) < q.w + r);

/** ¿estorba algo de radio `r` puesto en (x, z)? Frente a cada puerta hay un pasillo que siempre queda libre */
export function blocksDoor(d, x, z, r = 0) {
  const o = openings(d);
  const deep = 3.4;
  return (
    o.n.some((q) => Math.abs(x - q.u) < q.w + r && z + d.hz < deep + r) ||
    o.w.some((q) => Math.abs(z - q.u) < q.w + r && x + d.hx < deep + r)
  );
}
