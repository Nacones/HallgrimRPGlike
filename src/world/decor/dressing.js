// Viste cada sala con piezas de su tierra: muros por tramos, zócalos, dinteles, plantas y siluetas detrás del muro.
// Solo ocupa la franja pegada al muro y nada tiene colisión: ninguna mecánica cambia de sitio.
import { WILD } from '../walls.js';
import { atDoor, blocksDoor, openings } from '../openings.js';
import * as THREE from 'three';
import { V3, vn, xf } from '../room-geometry.js';
import { KINDS, STOCK } from './breakables.js';
import { decorPiece } from './pieces.js';

export const LAND = { 1: 'norte', 2: 'arena', 3: 'annwn' };
const FLOOR = 0.3; // el zócalo del muro sobresale esto
const MAXLAMPS = 38;

// w: ancho que pide el tramo · y: altura a la que cuelga · v: separación del muro
export const SETS = {
  norte: {
    bay: [
      ['rey', { w: 2.2, k: 3 }],
      ['nicho', { w: 1.5, k: 2 }],
      ['armero', { w: 2.3, k: 2 }],
      ['estante', { w: 2, k: 2 }],
      ['raices', { w: 3.4, v: 0.02, k: 2 }],
      ['altar', { w: 1.9, k: 2 }],
      ['dragon', { w: 1.2, k: 2 }],
      ['bultos', { w: 2.3, k: 1 }],
      ['jaula', { w: 1.2, y: 4.3, v: 0.02, swing: true, k: 1 }],
      ['runa', { w: 1.2, k: 1 }],
    ],
    over: [
      ['panoplia', { w: 1.8, y: 3.7, v: 0.04 }],
      ['lampara', { w: 1.4, y: 4.3, v: 0.02, swing: true }],
    ],
    small: ['candelabro', 'osamenta', 'escombro'],
    front: ['escombro', 'osamenta'],
    corner: ['raices'],
  },
  arena: {
    bay: [
      ['friso_a', { w: 3.3, y: 0.95, v: 0.03, k: 3 }],
      ['friso_b', { w: 3.3, y: 0.95, v: 0.03, k: 3 }],
      ['sarcofago', { w: 1.5, k: 2 }],
      ['halcon', { w: 1.3, k: 2 }],
      ['canopos', { w: 1.9, k: 2 }],
      ['ofrendas', { w: 1.7, k: 1 }],
      ['tinajas', { w: 2.1, k: 1 }],
      ['esfinge', { w: 1.3, k: 1, deep: true }],
      ['toldo', { w: 2.8, y: 4.4, v: 0.02, k: 2 }],
    ],
    over: [],
    small: ['lampara_pie', 'papiros'],
    front: ['duna', 'tinajas', 'papiros'],
    corner: ['duna_rincon'],
  },
  annwn: {
    bay: [
      ['raices_verdes', { w: 3.6, v: 0.02, k: 3, base: 'talud' }],
      ['hiedra', { w: 2.7, y: 4.9, v: 0.05, k: 3, base: 'talud' }],
      ['talud', { w: 3.6, k: 2, sobre: 'barbas' }],
      ['menhir', { w: 1.3, k: 2, base: 'helecho' }],
      ['cruz', { w: 1.3, k: 1, base: 'helecho' }],
      ['dolmen', { w: 2.6, k: 1 }],
      ['ciervo', { w: 1.4, k: 1, base: 'mata' }],
      ['tronco', { w: 3.4, k: 1 }],
      ['mimbre', { w: 2.7, k: 1 }],
      ['barca', { w: 3.3, k: 1 }],
    ],
    over: [['barbas', { w: 2.1, y: 5.3, v: 0.25 }]],
    small: ['helecho', 'lirios', 'mata'],
    front: ['helecho', 'mata', 'talud', 'lirios'],
    corner: ['helecho'],
  },
};

/** Anota lo que ya ocupa la sala mientras se construye. */
export function watchBag(bag) {
  const boxes = [];
  const { add } = bag;

  bag.add = (key, g, m, o) => {
    if (!g.boundingBox) {
      g.computeBoundingBox();
    }

    const b = g.boundingBox.clone();
    g.boundingBox = null;

    if (m) {
      b.applyMatrix4(m);
    }

    if (b.max.y > 0.25) {
      boxes.push(b);
    }

    return add(key, g, m, o);
  };

  return {
    boxes,
    stop() {
      bag.add = add;
    },
  };
}

// el muro es oscuro: la talla va un punto por encima para que se lea, y el follaje más
const TONE = { norte: 1.45, arena: 1.75, annwn: 1.9 };
const LEAF = { norte: 1.6, arena: 2.2, annwn: 2.7 };
const swingers = [];

/** piezas colgadas que se mecen: [malla, fase, ritmo] */
export const hung = swingers;

export function dress(kit, busy, mats) {
  const { d, bag, rnd, R, group } = kit;
  const land = LAND[d.act ?? 1];
  const S = SETS[land];
  swingers.length = 0;

  if (!S || d.open || d.vacio || d.desnuda || !decorPiece(S.bay[0][0])) {
    return;
  }

  const hx = kit.hx + 0.7;
  const hz = kit.hz + 0.7;
  const H = d.h || 5.6;
  const wins = d.windows || [];
  const pools = kit.L.pools;
  const box = new THREE.Box3();

  const clear = (b) => !busy.some((q) => q.intersectsBox(b));

  /** en el marco del muro: u a lo largo, y alto, v hacia la sala */
  const wall = (s, u, y, v, ry = 0, k = 1) =>
    s === 'n' ? xf(u, y, -hz + v, ry, 0, 0, k) : xf(-hx + v, y, u, Math.PI / 2 + ry, 0, 0, k);

  const span = (s, u, w, y0, y1, v0, v1) =>
    s === 'n'
      ? box.set(V3(u - w / 2, y0, -hz + v0), V3(u + w / 2, y1, -hz + v1))
      : box.set(V3(-hx + v0, y0, u - w / 2), V3(-hx + v1, y1, u + w / 2));

  function put(id, m, { swing, tint = 1 } = {}) {
    const p = decorPiece(id);

    if (!p) {
      return;
    }

    if (swing) {
      const pivot = new THREE.Group();
      pivot.applyMatrix4(m);

      for (const q of p.parts) {
        const o = new THREE.Mesh(q.geometry, mats[q.key]);
        o.userData.keep = true;
        o.castShadow = false;
        o.receiveShadow = true;
        pivot.add(o);
      }

      pivot.name = 'colgado';
      group.add(pivot);
      swingers.push([pivot, R(0, 6), R(0.8, 1.25), pivot.rotation.clone()]);
    } else {
      for (const q of p.parts) {
        bag.add(q.key, q.geometry.clone(), m, {
          tint:
            (id.startsWith('duna') ? 0.62 : tint) *
            (q.key === 'hoja' ? LEAF : q.key === 'glow' ? { [land]: 1 } : TONE)[land],
          smooth: true,
          grime: false,
          tile: 1.7,
          own: true,
        });
      }
    }

    const v = V3(0, 0, 0);
    let n = 0;

    for (const [x, y, z, w, h] of p.flames) {
      v.set(x, y, z).applyMatrix4(m);
      kit.flame(v.x, v.y - 0.02, v.z, w, h);
      n++;
    }

    if (n && !d.sinVelas && kit.lamps.length < MAXLAMPS) {
      kit.lamp(v.x, v.y + 0.4, v.z, 0xffa552, land === 'arena' ? 3.4 : 2.4, 7.5);
    }
  }

  // ---- mazo de piezas: no se repite ninguna hasta que salieron todas
  let deck = [];

  const draw = (ok) => {
    for (let t = 0; t < 2; t++) {
      const i = deck.findIndex(ok);

      if (i >= 0) {
        return deck.splice(i, 1)[0];
      }

      deck = S.bay
        .flatMap(([id, o]) => Array.from({ length: o.k }, () => [id, o, rnd()]))
        .sort((a, b) => a[2] - b[2])
        .filter((a, k, l) => k === l.findIndex((b) => b[0] === a[0] && (b[1].k < 3 || b === a)));
    }

    return null;
  };

  const butt = d.butt || 4.8;

  for (const s of ['n', 'w']) {
    const L = s === 'n' ? hx : hz;
    const doors = openings(d)[s];

    // donde no hay muro que vestir crece lo que haya: musgo, enredaderas y matas al pie
    if (WILD.has(d.muro)) {
      const green = land === 'annwn';

      for (let u = -L + R(0.6, 1.6); u < L - 0.6; u += R(1.7, 3)) {
        if (atDoor(doors, u, 0.9)) {
          continue;
        }

        if (green && d.muro !== 'empalizada' && rnd() < 0.75) {
          put(rnd() < 0.6 ? 'barbas' : 'hiedra', wall(s, u, R(3.7, 5.2), 0.25, 0, R(0.7, 1)));
        }

        if (rnd() < 0.55) {
          put(
            green ? (rnd() < 0.6 ? 'helecho' : 'mata') : land === 'arena' ? 'papiros' : 'escombro',
            wall(s, u, 0, 1.15, R(-0.5, 0.5), R(0.55, 0.85)),
          );
        }
      }
    }

    const W = wins.filter((q) => q.s === s);

    for (let c = -L + 2.4 + butt / 2; c < L - 1.2 && !WILD.has(d.muro); c += butt) {
      // el hueco libre del tramo, recortado por la puerta
      let a = c - butt / 2 + 0.6;
      let b = Math.min(L - 1.3, c + butt / 2 - 0.6);

      for (const q of doors) {
        const e = q.w + (q.w > 1.5 ? 1.1 : 0.75);

        if (b > q.u - e && a < q.u + e) {
          if (c < q.u) {
            b = Math.min(b, q.u - e);
          } else {
            a = Math.max(a, q.u + e);
          }
        }
      }

      const w = b - a;
      const u = (a + b) / 2;

      if (w < 1.15) {
        continue;
      }

      const win = W.find((q) => Math.abs(q.u - u) < q.w / 2 + w / 2);
      const got = draw(([id, o]) => {
        const p = decorPiece(id);

        if (o.w > w + 0.12) {
          return false;
        }

        const y0 = (o.y ?? 0) + p.lo[1];
        const y1 = (o.y ?? 0) + p.hi[1];

        if (y1 > H + 0.4 || (win && y1 > win.y - 0.1 && y0 < win.y + win.h)) {
          return false;
        }

        return clear(span(s, u, Math.min(w, o.w), y0 + 0.1, y1, 0.42, (o.v ?? FLOOR) + p.hi[2]));
      });

      if (got) {
        const [id, o] = got;
        const p = decorPiece(id);
        // lo hondo se arrima: su cara de atrás queda contra el muro
        const v = (o.v ?? FLOOR) - Math.min(0, p.lo[2]) * (o.v === undefined ? 1 : 0);
        put(id, wall(s, u + R(-0.1, 0.1) * (w - o.w), o.y ?? 0, v), o);

        if (o.base) {
          put(o.base, wall(s, u + R(-0.4, 0.4), 0, FLOOR + (o.base === 'talud' ? -0.05 : 0.55)));
        }

        if (o.sobre && !win) {
          put(o.sobre, wall(s, u, H - 0.35, 0.22));
        }

        const top = (o.y ?? 0) + p.hi[1];

        if (!win && top < 2.7 && S.over.length && rnd() < 0.75) {
          const [q, z] = S.over[(rnd() * S.over.length) | 0];

          if (z.w <= w && clear(span(s, u, z.w, z.y - 1, z.y + 0.6, 0.42, 1))) {
            put(q, wall(s, u, z.y, z.v), z);
          }
        }

        // a los lados, algo pequeño
        const side = (w - o.w) / 2;

        if (side > 0.55 || (o.y ?? 0) > 1.4) {
          const q = S.small[(rnd() * S.small.length) | 0];
          const e = rnd() < 0.5 ? -1 : 1;
          const at = (o.y ?? 0) > 1.4 ? 0 : e * (o.w / 2 + side * 0.55);

          if (clear(span(s, u + at, 0.7, 0.2, 1.4, 0.45, 1.1))) {
            put(q, wall(s, u + at, 0, FLOOR + 0.45, R(-0.4, 0.4), 0.9));
          }
        }
      }
    }

    // ---- sobre el dintel
    for (const q of doors) {
      if (land === 'arena') {
        put('sol_alado', wall(s, q.u, 4.72, 0.52));
      } else if (land === 'annwn') {
        put('barbas', wall(s, q.u - q.w * 0.5, 4.95, 0.42, 0, 0.9));
        put('hiedra', wall(s, q.u + q.w * 0.75, 5.2, 0.5, 0, 0.62));
      }
    }

    // ---- lo que asoma detrás del muro
    if (land === 'annwn') {
      for (let u = -L + R(0.5, 3); u < L; u += R(6, 9)) {
        put('arbol', wall(s, u, -0.4, -R(2.3, 3.6), R(-0.5, 0.5), R(1.1, 1.4)), { tint: 0.55 });
      }
    } else if (land === 'arena') {
      for (let u = -L + R(2, 5); u < L; u += R(9, 13)) {
        put('palmera', wall(s, u, 2.6, -R(2.2, 3), R(0, 6), R(1.1, 1.35)), { tint: 0.6 });
      }
    }
  }

  // ---- rincón del fondo
  if (d.corners === false && clear(span('n', -hx + 1.3, 2, 0.2, 1, 0.5, 2))) {
    put(S.corner[0], xf(-hx + (land === 'arena' ? 1.7 : 1.1), 0, -hz + 0.35, 0));
  }

  /** montón de cosas que se rompen, fuera de charcas, barro y puertas */
  function heap(x, z) {
    const wet = [...(d.barro || []), ...(d.limpia || [])];
    const taken = (a, b) =>
      blocksDoor(d, a, b, 0.6) ||
      pools.some((q) => Math.abs(a - q.x) < q.w / 2 + 0.5 && Math.abs(b - q.z) < q.h / 2 + 0.5) ||
      wet.some((q) => ((a - q[0]) / q[2]) ** 2 + ((b - q[1]) / q[3]) ** 2 < 1.3) ||
      kit.solids.some((c) => Math.hypot(c.x - a, c.z - b) < c.r + 0.55) ||
      kit.fragile.some((q) => Math.hypot(q.x - a, q.z - b) < 0.62);
    let n = 0;

    for (let i = 0; i < 4; i++) {
      const a = Math.min(kit.hx - 0.25, x + (i ? R(-0.9, 0.9) : 0));
      const b = Math.min(kit.hz - 0.25, z + (i ? R(-0.9, 0.9) : 0));
      const id = STOCK[land][(rnd() * STOCK[land].length) | 0];

      // donde pelea un guardián no hay nada que estorbe el paso
      if (!taken(a, b) && !(d.boss && KINDS[id].solid)) {
        kit.breakable(id, a, b, R(0.85, 1.08));
        n++;
      }
    }

    return n > 0;
  }

  // ---- del lado de la cámara todo es bajo: no tapa la pelea
  for (const e of [0, 1]) {
    const L = e ? hz : hx;

    for (let u = -L + R(1, 3); u < L - 0.8; u += R(3.2, 5.6)) {
      if (Math.abs(u) < 2.4) {
        continue;
      }

      if (rnd() < 0.42 && heap(e ? hx - 1.25 : u, e ? u : hz - 1.25)) {
        continue;
      }

      const id = S.front[(rnd() * S.front.length) | 0];
      const v = 0.08;
      box.set(V3(-0.9, 0.2, -0.9), V3(0.9, 1, 0.3));
      const m = e ? xf(hx - v, 0, u, -Math.PI / 2) : xf(u, 0, hz - v, Math.PI);

      if (clear(box.applyMatrix4(m))) {
        const low = { tinajas: 0.62, papiros: 0.6, escombro: 0.8, helecho: 0.85 }[id] ?? 0.8;
        put(id, m.multiply(xf(0, 0, id === 'talud' || id === 'duna' ? 0 : 0.3, 0, 0, 0, low)));
      }
    }
  }

  // ---- hierba y flores por el suelo de Annwn: se apartan al pasar
  if (land === 'annwn') {
    const wet = [...(d.barro || []), ...(d.limpia || [])];

    for (let i = 0; i < 130; i++) {
      const x = R(-kit.hx, kit.hx);
      const z = R(-kit.hz, kit.hz);
      const inPool = pools.some(
        (q) => Math.abs(x - q.x) < q.w / 2 + 0.4 && Math.abs(z - q.z) < q.h / 2 + 0.4,
      );
      const inMud = wet.some((q) => ((x - q[0]) / q[2]) ** 2 + ((z - q[1]) / q[3]) ** 2 < 1.1);

      if (!inPool && !inMud && !blocksDoor(d, x, z, 0.3) && earth(d, x, z) > 0.1) {
        kit.grassy.push([x, z]);
      }
    }

    kit.grassy.slice(0, 40).forEach(([x, z], i) => {
      put(
        i % 8 === 3 ? 'lirios' : i % 8 === 6 ? 'helecho' : 'mata',
        xf(x, -0.05, z, R(0, 6), 0, 0, R(0.6, 1.05)),
      );
    });

    for (const q of pools) {
      const n = Math.min(3, Math.round((q.w * q.h) / 14));

      for (let i = 0; i < n; i++) {
        put('nenufares', xf(q.x + R(-0.32, 0.32) * q.w, 0, q.z + R(-0.32, 0.32) * q.h, R(0, 6)));
      }
    }
  }
}

const T_HONGO = [[0.3, 1, 0.55], 0x70f0a8];

/** Antorchas en los estribos que quedaron a oscuras. Toda la luz de la sala sale de algo que se ve. */
export function lightWalls(kit, busy) {
  const { d, emit } = kit;

  if (d.open || d.vacio || d.desnuda || d.sinVelas) {
    return;
  }

  // el pantano se queda más a oscuras que las otras dos tierras
  const gap = d.act === 3 ? 7 : 5;
  const box = new THREE.Box3();
  const lit = emit.filter((e) => e.t === 'llama' && e.k > 0.2);

  for (const s of ['n', 'w']) {
    // el bosque y las piedras hincadas no llevan antorchas: los alumbran hongos y velas
    if (d.muro === 'bosque' || d.muro === 'cuerda') {
      const L = (s === 'n' ? kit.hx : kit.hz) - 0.6;

      for (let u = -L; u < L; u += 5.4) {
        if (!atDoor(openings(d)[s], u, 1.2)) {
          const x = s === 'n' ? u : -kit.hx + 0.75;
          const z = s === 'n' ? -kit.hz + 0.75 : u;

          if (d.muro === 'bosque') {
            kit.mushrooms(x, z, 7, T_HONGO[0], T_HONGO[1]);
          } else {
            kit.candles(x, z, 6, { r: 0.4, i: 2.2 });
          }
        }
      }

      continue;
    }

    const L = (s === 'n' ? kit.hx : kit.hz) + 0.7;
    const back = (s === 'n' ? kit.hz : kit.hx) + 0.7;
    const doors = openings(d)[s];

    for (let u = -L + 2.4; u < L - 1; u += d.butt || 4.8) {
      const x = s === 'n' ? u : -back + 0.6;
      const z = s === 'n' ? -back + 0.6 : u;
      const taken =
        atDoor(doors, u, 1.2) ||
        (d.windows || []).some((q) => q.s === s && Math.abs(q.u - u) < q.w / 2 + 0.9) ||
        lit.some((e) => Math.hypot(e.x - x, e.z - z) < gap) ||
        kit.lamps.length >= MAXLAMPS;
      box.min.set(x - 0.4, 2, z - 0.4);
      box.max.set(x + 0.4, 3.2, z + 0.4);

      if (!taken && !busy.some((q) => q.intersectsBox(box))) {
        kit.torch(s, u, 2.5, 3.8);
        lit.push({ x, z });
      }
    }
  }
}

/** dónde la tierra se comió las losas de Annwn */
export const earth = (d, x, z) =>
  vn(x * 0.21 + d.seed * 3.7, 0.5, z * 0.21 - d.seed) * 0.75 + vn(x * 0.7, d.seed, z * 0.7) * 0.35;

/** péndulos amortiguados: los empuja una explosión o alguien que pasa volando cerca */
export function swingHung(t, dt = 0, bodies = []) {
  for (const w of swingers) {
    const [o, f, k, r] = w;
    const s = (w[4] ??= { x: 0, z: 0, vx: 0, vz: 0 });

    if (dt > 0) {
      for (const b of bodies) {
        if (b.v > 7 && Math.hypot(o.position.x - b.x, o.position.z - b.z) < 2) {
          s.vx += b.vz * dt * 0.5;
          s.vz -= b.vx * dt * 0.5;
        }
      }

      const h = Math.min(dt, 0.033);
      s.vx += (-s.x * 9.5 * k - s.vx * 0.7) * h;
      s.vz += (-s.z * 9.5 * k - s.vz * 0.7) * h;
      s.x = Math.max(-0.8, Math.min(0.8, s.x + s.vx * h));
      s.z = Math.max(-0.8, Math.min(0.8, s.z + s.vz * h));
    }

    o.rotation.x = r.x + s.x + Math.sin(t * 1.25 * k + f) * 0.035;
    o.rotation.z = r.z + s.z + Math.sin(t * 0.93 * k + f * 2) * 0.025;
  }
}

export function pushHung(x, z, f) {
  for (const w of swingers) {
    const o = w[0].position;
    const l = Math.hypot(o.x - x, o.z - z);
    const s = (w[4] ??= { x: 0, z: 0, vx: 0, vz: 0 });
    const k = Math.max(0, 1 - l / 7) * f * 0.42;
    s.vx += ((o.z - z) / (l + 0.5)) * k;
    s.vz -= ((o.x - x) / (l + 0.5)) * k;
  }
}
