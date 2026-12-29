// Barriles, cajas, vasijas, ánforas, tinajas y cestas que se rompen en sus propias piezas (tools/blender/rompibles.py).
// Todo va en dos dibujos: madera y barro. Enteros no cuestan física; rotos, solo mientras los trozos se mueven.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { decorPiece } from './pieces.js';
import { body, kick, move } from './rigid.js';

const rnd = (a, b) => a + Math.random() * (b - a);

export const KINDS = {
  barril: { m: 'madera', r: 0.4, solid: true },
  cajon: { m: 'madera', r: 0.46, solid: true },
  cesta: { m: 'madera', r: 0.3 },
  vasija: { m: 'barro', r: 0.27 },
  anfora: { m: 'barro', r: 0.25 },
  tinaja: { m: 'barro', r: 0.36 },
};
/** qué hay en cada tierra y cuánto */
export const STOCK = {
  norte: ['barril', 'cajon', 'vasija', 'barril', 'vasija', 'cajon'],
  arena: ['anfora', 'tinaja', 'anfora', 'vasija', 'tinaja', 'cesta'],
  annwn: ['cesta', 'vasija', 'barril', 'cesta', 'cajon', 'vasija'],
};
const WHOLE = 48;
const SHARDS = 150;

/** une las partes de una pieza y le pone coordenadas de textura por proyección */
function flat(id) {
  const p = decorPiece(id);

  if (!p) {
    return null;
  }

  const g =
    p.parts.length > 1
      ? mergeGeometries(p.parts.map((q) => q.geometry))
      : p.parts[0].geometry.clone();
  const a = g.attributes.position;
  const n = g.attributes.normal;
  const uv = new Float32Array(a.count * 2);

  for (let i = 0; i < a.count; i++) {
    const nx = Math.abs(n.getX(i));
    const ny = Math.abs(n.getY(i));
    const nz = Math.abs(n.getZ(i));
    // la veta corre a lo largo de la duela
    uv[i * 2] = (ny > nx && ny > nz ? a.getZ(i) : a.getY(i)) / 1.1;
    uv[i * 2 + 1] = (nx > nz ? a.getZ(i) : a.getX(i)) / 1.1;
  }

  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return { g, lo: p.lo, hi: p.hi };
}

export function createBreakables(scene, tex) {
  const mats = {
    madera: new THREE.MeshStandardMaterial({
      vertexColors: true,
      ...tex.wood,
      name: 'rompe_madera',
    }),
    barro: new THREE.MeshStandardMaterial({
      vertexColors: true,
      color: 0x6e6e6e,
      normalMap: tex.slab.normalMap,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.62,
      name: 'rompe_barro',
    }),
  };
  const pools = {};
  const models = {};
  const whole = [];
  const live = [];
  let area = null;
  let cols = [];
  let ready = false;
  let budget = 90;
  let sfx = null;
  let dust = null;
  let quiet = 0;
  let onBreak = null;
  const M = new THREE.Matrix4();
  const S = new THREE.Vector3();
  const V = new THREE.Vector3();
  const Q = new THREE.Quaternion();

  /** se monta una vez, cuando llegó el archivo */
  function mount() {
    if (ready || !decorPiece('barril@0')) {
      return ready;
    }

    for (const id in KINDS) {
      const bits = [];

      for (let i = 0; decorPiece(`${id}@${i}`); i++) {
        bits.push(flat(`${id}@${i}`));
      }

      models[id] = { bits, all: mergeGeometries(bits.map((b) => b.g)) };
    }

    for (const m in mats) {
      const ids = Object.keys(KINDS).filter((id) => KINDS[id].m === m);
      const gs = ids.flatMap((id) => [models[id].all, ...models[id].bits.map((b) => b.g)]);
      const mesh = new THREE.BatchedMesh(
        WHOLE + SHARDS,
        gs.reduce((n, g) => n + g.attributes.position.count, 0),
        gs.reduce((n, g) => n + g.index.count, 0),
        mats[m],
      );
      mesh.name = 'restos_' + m;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.sortObjects = false;
      mesh.frustumCulled = false;

      for (const id of ids) {
        const q = models[id];
        q.at = mesh.addGeometry(q.all);

        for (const b of q.bits) {
          // el trozo se guarda centrado: así gira sobre su propio peso
          b.c = new THREE.Vector3().fromArray(b.lo).add(V.fromArray(b.hi)).multiplyScalar(0.5);
          b.h = V.fromArray(b.hi).sub(S.fromArray(b.lo)).multiplyScalar(0.5).clone();
          b.at = mesh.addGeometry(b.g.translate(-b.c.x, -b.c.y, -b.c.z));
        }
      }

      gs.forEach((g) => g.dispose());
      const free = [];

      for (let i = 0; i < WHOLE + SHARDS; i++) {
        const k = mesh.addInstance(0);
        mesh.setVisibleAt(k, false);
        free.push(k);
      }

      mesh.visible = false;
      scene.add(mesh);
      pools[m] = { mesh, free };
    }

    ready = true;
    return true;
  }

  const take = (m, geo) => {
    const p = pools[m];
    const k = p.free.pop();

    if (k !== undefined) {
      p.mesh.setGeometryIdAt(k, geo);
      p.mesh.setVisibleAt(k, true);
    }

    return k;
  };

  const drop = (m, k) => {
    pools[m].mesh.setVisibleAt(k, false);
    pools[m].free.push(k);
  };

  function clear() {
    for (const o of whole) {
      drop(KINDS[o.id].m, o.k);
    }

    for (const b of live) {
      drop(b.m, b.k);
    }

    whole.length = live.length = 0;

    for (const m in pools) {
      pools[m].mesh.visible = false;
    }
  }

  /** spots: [{ id, x, y, z, ry, s, col }] */
  function enter(d, spots, colliders) {
    clear();
    area = d ? { hx: d.hx + 0.45, hz: d.hz + 0.45 } : null;
    cols = colliders || [];

    if (!d || !spots?.length || !mount()) {
      return;
    }

    for (const o of spots) {
      const k = take(KINDS[o.id].m, models[o.id].at);

      if (k === undefined) {
        break;
      }

      const e = { ...o, k };
      pools[KINDS[o.id].m].mesh.setMatrixAt(
        k,
        M.compose(V.set(o.x, o.y, o.z), Q.setFromAxisAngle(S.set(0, 1, 0), o.ry), S.setScalar(o.s)),
      );
      whole.push(e);
    }

    for (const m in pools) {
      pools[m].mesh.visible = true;
    }
  }

  function shatter(o, dx, dz, pow) {
    whole.splice(whole.indexOf(o), 1);
    const kind = KINDS[o.id];
    drop(kind.m, o.k);

    if (o.col) {
      const i = cols.indexOf(o.col);

      if (i >= 0) {
        cols.splice(i, 1);
      }
    }

    Q.setFromAxisAngle(V.set(0, 1, 0), o.ry);
    const l = Math.hypot(dx, dz) || 1;
    const f = Math.min(7, pow);

    for (const b of models[o.id].bits) {
      if (live.length >= budget) {
        const old = live.shift();
        drop(old.m, old.k);
      }

      const k = take(kind.m, b.at);

      if (k === undefined) {
        break;
      }

      const e = body(b.h.clone().multiplyScalar(o.s));
      e.k = k;
      e.m = kind.m;
      e.s = o.s;
      e.age = 0;
      e.end = rnd(9, 15);
      e.q.copy(Q);
      V.copy(b.c).multiplyScalar(o.s).applyQuaternion(Q);
      e.p.set(o.x + V.x, o.y + V.y, o.z + V.z);
      const out = 0.9 + f * 0.22;
      kick(
        e,
        (V.x / 0.4) * out * rnd(0.5, 1.3) + (dx / l) * f * rnd(0.25, 0.75),
        rnd(0.6, 1.5) + f * 0.22 + V.y * 0.8,
        (V.z / 0.4) * out * rnd(0.5, 1.3) + (dz / l) * f * rnd(0.25, 0.75),
        1.6,
      );
      live.push(e);
    }

    V.set(o.x, o.y + 0.4, o.z);
    sfx?.(kind.m === 'barro' ? 'rompe_barro' : 'rompe_madera', V, { pitch: rnd(0.9, 1.12) });
    dust?.(V, kind.m);
    onBreak?.(o);

    // lo que estaba encima se viene abajo
    for (const q of whole.slice()) {
      if (q.y > o.y + 0.3 && Math.hypot(q.x - o.x, q.z - o.z) < 0.6) {
        shatter(q, rnd(-1, 1), rnd(-1, 1), 1.5);
      }
    }
  }

  /** golpe en un punto: rompe lo que alcanza y empuja los trozos sueltos */
  function strike(x, z, r, pow = 3, dir = null) {
    if (!area) {
      return 0;
    }

    let n = 0;

    for (const o of whole.slice()) {
      const dx = o.x - x;
      const dz = o.z - z;

      if (whole.includes(o) && Math.hypot(dx, dz) < r + KINDS[o.id].r * o.s) {
        shatter(o, dir ? dir.x : dx, dir ? dir.z : dz, pow);
        n++;
      }
    }

    for (const b of live) {
      const dx = b.p.x - x;
      const dz = b.p.z - z;
      const l = Math.hypot(dx, dz);

      if (l < r && b.age > 0.3) {
        const f = pow * (1 - l / r) * rnd(0.4, 0.9);
        kick(b, (dx / (l + 0.1)) * f, f * 0.7, (dz / (l + 0.1)) * f);
      }
    }

    return n;
  }

  function update(dt, bodies) {
    if (!area || (!whole.length && !live.length)) {
      return;
    }

    dt = Math.min(dt, 1 / 30);
    quiet -= dt;

    for (const e of bodies) {
      // corriendo se rompe el barro; hace falta embestir o salir despedido para partir madera
      if (e.v < 3.4) {
        continue;
      }

      for (const o of whole) {
        const kind = KINDS[o.id];
        const R = kind.r * o.s + e.r + (kind.solid ? 0.12 : -0.12);

        if ((!kind.solid || e.v > 8) && o.y < 0.5 && (o.x - e.x) ** 2 + (o.z - e.z) ** 2 < R * R) {
          shatter(o, e.vx, e.vz, Math.min(6, e.v * 0.5));
          break;
        }
      }
    }

    for (let i = live.length; i--;) {
      const b = live[i];
      b.age += dt;
      const gone = b.age - b.end;

      if (gone > 0.7) {
        drop(b.m, b.k);
        live.splice(i, 1);
        continue;
      }

      if (!b.awake && gone < 0) {
        for (const e of bodies) {
          const dx = b.p.x - e.x;
          const dz = b.p.z - e.z;

          if (e.v > 0.8 && dx * dx + dz * dz < 0.17) {
            const l = Math.hypot(dx, dz) + 0.01;
            const f = Math.min(3, e.v * 0.35);
            kick(b, (dx / l) * f + e.vx * 0.2, rnd(0.3, 0.9), (dz / l) * f + e.vz * 0.2);
            break;
          }
        }

        if (!b.awake) {
          continue;
        }
      }

      if (b.awake) {
        const hit = move(b, dt, area, cols);

        if (hit > 1.8 && quiet < 0) {
          quiet = 0.07;
          sfx?.(b.m === 'barro' ? 'trozo_barro' : 'trozo_madera', b.p, {
            vol: Math.min(0.5, hit * 0.1),
            pitch: rnd(0.9, 1.3),
          });
        }
      }

      const s = b.s * (gone > 0 ? Math.max(0.001, 1 - gone / 0.7) : 1);
      pools[b.m].mesh.setMatrixAt(b.k, M.compose(b.p, b.q, S.setScalar(s)));
    }
  }

  return {
    enter,
    strike,
    update,
    mount,
    set budget(n) {
      budget = n;
    },
    set sfx(f) {
      sfx = f;
    },
    set dust(f) {
      dust = f;
    },
    set onBreak(f) {
      onBreak = f;
    },
    get stats() {
      return {
        enteros: whole.length,
        trozos: live.length,
        despiertos: live.filter((b) => b.awake).length,
      };
    },
    get whole() {
      return whole;
    },
  };
}
