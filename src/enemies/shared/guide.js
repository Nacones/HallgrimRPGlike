// Guía de las mecánicas: qué hay que hacer, dónde y por qué se falló. Un solo lenguaje para todos los jefes:
// verde agua = ve ahí, dorado = golpéalo, rojo = apártate.
import * as THREE from 'three';
import { player } from '../../core/state.js';
import { camera, scene } from '../../core/engine.js';
import { toScreen } from '../../core/feedback.js';
import { ui } from '../../ui/interface.js';

const KIND = {
  ir: { c: 0x46ffc8, css: '#6dffd6', label: 'Ve aquí' },
  golpea: { c: 0xffc23c, css: '#ffd05e', label: 'Golpea' },
  toma: { c: 0x8fd0ff, css: '#a8dcff', label: 'Tócalo' },
  evita: { c: 0xff3c28, css: '#ff8a70', label: 'Apártate' },
};
const STORE = 'hallgrim_mecanicas';
const v = new THREE.Vector3();
const glow = (color, map = null) =>
  new THREE.MeshBasicMaterial({
    color,
    alphaMap: map,
    transparent: true,
    depthWrite: false,
    side: 2,
    blending: THREE.AdditiveBlending,
  });

/** degradado de abajo arriba para el haz de luz */
function ramp() {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 64;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, '#000');
  g.addColorStop(0.75, '#555');
  g.addColorStop(1, '#fff');
  x.fillStyle = g;
  x.fillRect(0, 0, 4, 64);
  return new THREE.CanvasTexture(c);
}

let G = null;

function geos() {
  if (G) {
    return G;
  }

  const chev = new THREE.Shape();
  chev.moveTo(-0.34, -0.12);
  chev.lineTo(0, 0.22);
  chev.lineTo(0.34, -0.12);
  chev.lineTo(0.34, -0.32);
  chev.lineTo(0, 0.02);
  chev.lineTo(-0.34, -0.32);
  G = {
    ring: new THREE.RingGeometry(0.93, 1, 64).rotateX(-Math.PI / 2),
    beam: new THREE.CylinderGeometry(1, 1, 1, 32, 1, true).translate(0, 0.5, 0),
    arrow: new THREE.ConeGeometry(0.26, 0.5, 4).rotateX(Math.PI),
    chev: new THREE.ShapeGeometry(chev).rotateX(-Math.PI / 2).rotateY(Math.PI),
    ramp: ramp(),
  };
  return G;
}

const pool = [];
const marks = new Map();
let compass = null;
let t = 0;
let cur = null;

function beacon() {
  const old = pool.pop();

  if (old) {
    return old;
  }

  const g = geos();
  const o = new THREE.Group();
  const ring = new THREE.Mesh(g.ring, glow(0xffffff));
  const beam = new THREE.Mesh(g.beam, glow(0xffffff, g.ramp));
  const arrow = new THREE.Mesh(g.arrow, new THREE.MeshBasicMaterial({ color: 0xffffff }));
  ring.position.y = 0.07;
  ring.renderOrder = beam.renderOrder = 2;
  o.add(ring, beam, arrow);
  Object.assign(o.userData, { ring, beam, arrow });
  return o;
}

let learned = null;
const memory = () => {
  if (!learned) {
    try {
      learned = JSON.parse(localStorage.getItem(STORE)) || {};
    } catch {
      learned = {};
    }
  }

  return learned;
};

export const guide = {
  /** veces que el jugador ya vio esta mecánica, y si alguna vez la resolvió */
  known: (id) => memory()[id] || 0,
  learn(id, n = 1) {
    memory()[id] = Math.max(memory()[id] || 0, n);

    try {
      localStorage.setItem(STORE, JSON.stringify(learned));
    } catch {
      /* modo privado: vale para esta sesión */
    }
  },
  /** tarjeta fija arriba: título, la orden en una frase y, si hace falta, cómo */
  mission(o) {
    if (cur !== o.id) {
      cur = o.id;
    }

    ui.encounter.mission(o);
  },
  /** señala un punto. `p`: vector o función; `o`: {kind, r, label, h} */
  point(id, p, o = {}) {
    let m = marks.get(id);

    if (!m) {
      m = { g: beacon(), k: 0 };
      marks.set(id, m);
      scene.add(m.g);
    }

    const kind = KIND[o.kind || 'ir'];
    m.p = p;
    m.o = o;
    m.kind = kind;
    const { ring, beam, arrow } = m.g.userData;

    for (const q of [ring, beam]) {
      q.material.color.setHex(kind.c);
    }

    arrow.material.color.setHex(kind.c);
    return m;
  },
  unpoint(id) {
    const m = marks.get(id);

    if (m) {
      m.g.removeFromParent();
      pool.push(m.g);
      marks.delete(id);
      ui.encounter.tag(id, null);
    }
  },
  has: (id) => marks.has(id),
  /** puntos señalados ahora mismo: [{id, kind, p}] */
  list: () =>
    [...marks].map(([id, m]) => ({
      id,
      kind: m.o.kind || 'ir',
      p: typeof m.p === 'function' ? m.p() : m.p,
    })),
  clear() {
    for (const id of [...marks.keys()]) {
      guide.unpoint(id);
    }

    cur = null;
    ui.encounter.mission(null);

    if (compass) {
      compass.visible = false;
    }
  },
  update(dt) {
    t += dt;

    if (!marks.size) {
      if (compass) {
        compass.visible = false;
      }

      return;
    }

    let near = null;
    let nd = Infinity;
    let n = 0;

    for (const [id, m] of marks) {
      const p = typeof m.p === 'function' ? m.p() : m.p;

      if (!p) {
        m.g.visible = false;
        ui.encounter.tag(id, null);
        continue;
      }

      m.k = Math.min(1, m.k + dt * 4);
      m.g.visible = true;
      m.g.position.set(p.x, 0, p.z);
      const r = (m.o.r || 1.4) * (1.35 - 0.35 * m.k);
      const { ring, beam, arrow } = m.g.userData;
      const beat = 0.5 + 0.5 * Math.sin(t * 5);
      ring.scale.set(r * (1 + beat * 0.05), 1, r * (1 + beat * 0.05));
      ring.material.opacity = m.k * (0.75 + 0.25 * beat);
      beam.scale.set(r * 0.98, m.kind === KIND.ir ? 3.6 : 2, r * 0.98);
      beam.material.opacity = m.k * (0.14 + 0.08 * beat);
      const h = m.o.h ?? 2.7;
      arrow.position.y = h + 0.18 * Math.sin(t * 4.2);
      arrow.rotation.y = t * 1.6;
      const d = Math.hypot(p.x - player.pos.x, p.z - player.pos.z);

      if (m.kind !== KIND.evita && !m.o.quiet && d < nd) {
        nd = d;
        near = p;
      }

      // el rótulo solo cuando no satura: los cuatro primeros
      if (n++ < 5) {
        const s = toScreen(v.set(p.x, h + 0.75, p.z));
        ui.encounter.tag(id, m.o.label || m.kind.label, s.x, s.y, m.kind.css);
      }
    }

    // brújula a los pies: apunta a lo más cercano
    const g = geos();

    if (!compass) {
      compass = new THREE.Group();

      for (let i = 0; i < 3; i++) {
        const q = new THREE.Mesh(g.chev, glow(0x46ffc8));
        q.position.z = 1.35 + i * 0.36;
        q.renderOrder = 2;
        compass.add(q);
      }

      scene.add(compass);
    }

    compass.visible = !!near && nd > 3.2 && player.alive && !player.cine;

    if (compass.visible) {
      compass.position.set(player.pos.x, 0.09, player.pos.z);
      compass.rotation.y = Math.atan2(near.x - player.pos.x, near.z - player.pos.z);
      const [m0] = [...marks.values()].filter((m) => !m.o.quiet && m.kind !== KIND.evita);
      compass.children.forEach((q, i) => {
        q.material.color.setHex(m0?.kind.c ?? 0x46ffc8);
        q.material.opacity = 0.25 + 0.75 * Math.max(0, Math.sin(t * 7 - i * 0.9));
      });
    }

    void camera;
  },
};
