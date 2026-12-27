// El cofre de los guardianes: se abre cuando cae uno y deja elegir una cosa de tres. Si te vas sin abrirlo, te espera en la siguiente tienda.
import * as THREE from 'three';
import { ROOMS } from '../world/dungeon-rooms.js';
import { REL } from '../combat/resources.js';
import { LEG, PURSES } from './economy.js';

/** oro de la bolsa que puede salir en un cofre */
export const CHEST_GOLD = 140;

export function createChest(X, R, { gain, upgrade, cards }) {
  const { P, V, fx, sfx, room, scene } = X;
  const g = new THREE.Group();
  const iron = new THREE.MeshStandardMaterial({
    color: 0x6b4a30,
    metalness: 0.75,
    roughness: 0.42,
  });
  const wood = new THREE.MeshStandardMaterial({ color: 0x3a2417, roughness: 0.78 });
  const light = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xffc46a).multiplyScalar(2),
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const box = (m, w, h, d, x, y, z, p = g) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    o.position.set(x, y, z);
    o.castShadow = true;
    p.add(o);
    return o;
  };
  box(wood, 1.1, 0.46, 0.68, 0, 0.27, 0);
  const lid = new THREE.Group();
  lid.position.set(0, 0.52, -0.34);
  const arc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.34, 0.34, 1.1, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2),
    wood,
  );
  arc.position.z = 0.34;
  arc.castShadow = true;
  lid.add(arc);
  lid.rotation.x = -0.32;
  g.add(lid);

  for (const x of [-0.5, 0, 0.5]) {
    box(iron, 0.09, 0.5, 0.73, x, 0.27, 0);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.035, 6, 14, Math.PI), iron);
    band.rotation.y = Math.PI / 2;
    band.position.set(x, 0, 0.34);
    lid.add(band);
  }

  const slit = box(light, 1.02, 0.07, 0.05, 0, 0.55, 0.33);
  slit.castShadow = false;
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.04, 40).rotateX(-Math.PI / 2), light);
  ring.position.y = 0.05;
  g.add(ring);
  g.name = 'cofre';
  g.visible = false;
  scene.add(g);
  let here = false;

  const free = (x, z) => !room.colliders.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 1);

  function show() {
    let x = 0;
    let z = 0.8;

    for (let i = 0; i < 40 && !free(x, z); i++) {
      x = Math.cos(i * 1.1) * (1 + i * 0.22);
      z = Math.sin(i * 1.1) * (1 + i * 0.22);
    }

    g.position.set(x, 0, z);
    g.rotation.y = 0.5;
    g.visible = here = true;
    fx.pillar?.(V(x, 0.03, z), { color: 0xffc46a, h: 7, dur: 1.6 });
    fx.ring(V(x, 0.06, z), { color: 0xffc46a, r0: 0.4, r1: 3.4, dur: 0.9 });
    sfx('level_up', V(x, 0, z), { vol: 0.7 });
  }

  const pick = (L) => L[(Math.random() * L.length) | 0];

  /** tres cosas distintas: una reliquia, una mejora y oro (o más reliquias si ya no hay tiendas) */
  function roll() {
    const rel = Object.keys(REL).filter((id) => !R.rel[id]);
    const ops = [];
    const relic = () => {
      const id = pick(rel);

      if (id) {
        rel.splice(rel.indexOf(id), 1);
        ops.push({ k: 'rel', id });
      }
    };
    relic();
    const up = ['filo', 'malla'].filter((u) => (R.upg[u] || 0) < 5);

    if (up.length) {
      ops.push({ k: 'up', id: pick(up) });
    }

    if (PURSES[LEG[R.id] ?? 0] > 0) {
      ops.push({ k: 'oro', n: CHEST_GOLD });
    } else {
      relic();
    }

    return ops;
  }

  const api = {
    /** cae un guardián */
    drop() {
      R.cofres.push(roll());
      show();
      R.guardar();
    },
    enters(id) {
      g.visible = here = false;

      if (R.cofres.length && ROOMS[id].shop) {
        show();
      }
    },
    near: () =>
      here && Math.hypot(P.pos.x - g.position.x, P.pos.z - g.position.z) < 1.9
        ? {
            p: V(g.position.x, 1.5, g.position.z),
            l: 'Abrir el cofre',
            f: () => cards(R.cofres[0]),
          }
        : null,
    take(i) {
      const o = R.cofres[0]?.[i];

      if (!o) {
        return;
      }

      R.cofres.shift();
      g.visible = here = false;

      if (o.k === 'rel') {
        R.rel[o.id] = 1;
      } else if (o.k === 'up') {
        upgrade(o.id);
      } else {
        gain(o.n);
      }

      fx.pillar?.(P.pos.clone().setY(0.03), { color: 0xffc46a, h: 4, dur: 0.9 });
      sfx('fury_max');
      R.guardar();

      if (R.cofres.length) {
        show();
      }
    },
    update(t) {
      if (here) {
        light.opacity = 0.65 + 0.3 * Math.sin(t * 2.6);
        lid.rotation.x = -0.3 - 0.04 * Math.sin(t * 2.6);
      }
    },
  };
  return api;
}
