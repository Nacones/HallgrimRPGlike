// Lo que vive en las salas: cuervos, ratas, escarabajos, ranas, polillas y murciélagos. Nadie los puede herir y nunca estorban.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const CASTS = {
  norte: { cuervo: 5, rata: 6, polilla: 7, murcielago: 9 },
  arena: { cuervo: 3, escarabajo: 14, polilla: 7, murcielago: 0 },
  annwn: { cuervo: 6, rana: 8, polilla: 9, murcielago: 7 },
};
const HUE = { norte: 0x15161c, arena: 0x3a2a1a, annwn: 0x14181a };

/** triángulos sueltos: [x,y,z,…], ala = cuánto aletea cada vértice (con signo del lado) */
function flat(tris, wing = 0, c = [1, 1, 1]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tris, 3));
  g.computeVertexNormals();
  return tag(g, c, wing);
}

function tag(g, c, wing = 0) {
  g = g.index ? g.toNonIndexed() : g;
  g.deleteAttribute('uv');
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  const a = new Float32Array(n);

  for (let i = 0; i < n; i++) {
    col.set(c, i * 3);
    a[i] = wing ? Math.abs(g.attributes.position.getX(i)) * wing : 0;
  }

  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aAla', new THREE.BufferAttribute(a, 1));
  return g;
}

const ball = (x, y, z, a, b, c, k = [1, 1, 1], n = 7) =>
  tag(new THREE.SphereGeometry(1, n, n - 2).scale(a, b, c).translate(x, y, z), k);

const SHAPES = {
  cuervo: () => [
    ball(0, 0.11, 0, 0.065, 0.065, 0.15),
    ball(0, 0.18, 0.13, 0.045, 0.045, 0.055),
    tag(
      new THREE.ConeGeometry(0.018, 0.09, 4).rotateX(Math.PI / 2).translate(0, 0.175, 0.21),
      [0.7, 0.6, 0.45],
    ),
    flat([-0.05, 0.11, -0.12, 0.05, 0.11, -0.12, 0, 0.1, -0.32]),
    ...[-1, 1].map((s) =>
      flat(
        [
          [s * 0.04, 0.15, 0.09],
          [s * 0.3, 0.16, 0.05],
          [s * 0.04, 0.15, -0.1],
          [s * 0.3, 0.16, 0.05],
          [s * 0.52, 0.16, -0.12],
          [s * 0.04, 0.15, -0.1],
        ].flat(),
        1.7,
      ),
    ),
  ],
  murcielago: () => [
    ball(0, 0, 0, 0.03, 0.03, 0.05),
    ...[-1, 1].map((s) =>
      flat(
        [
          [s * 0.02, 0, 0.04],
          [s * 0.24, 0.02, 0.05],
          [s * 0.02, 0, -0.05],
          [s * 0.24, 0.02, 0.05],
          [s * 0.3, 0, -0.09],
          [s * 0.13, 0, -0.05],
        ].flat(),
        2.4,
      ),
    ),
  ],
  rata: () => [
    ball(0, 0.05, 0, 0.045, 0.045, 0.1, [1.6, 1.2, 0.95]),
    ball(0, 0.05, 0.11, 0.028, 0.028, 0.045, [1.7, 1.3, 1]),
    ball(-0.022, 0.082, 0.1, 0.013, 0.015, 0.006, [2.6, 1.6, 1.4], 5),
    ball(0.022, 0.082, 0.1, 0.013, 0.015, 0.006, [2.6, 1.6, 1.4], 5),
    tag(
      new THREE.CylinderGeometry(0.003, 0.009, 0.2, 4)
        .rotateX(-Math.PI / 2 - 0.15)
        .translate(0, 0.035, -0.19),
      [2.6, 1.6, 1.4],
    ),
  ],
  escarabajo: () => [
    ball(0, 0.028, -0.01, 0.036, 0.026, 0.048, [0.5, 1.5, 1.7]),
    ball(0, 0.024, 0.045, 0.024, 0.018, 0.018, [0.9, 0.7, 0.3]),
    ...[-1, 1].flatMap((s) =>
      [-0.03, 0, 0.03].map((z) =>
        flat([s * 0.02, 0.02, z, s * 0.07, 0.002, z + z * 0.8, s * 0.02, 0.012, z + 0.008]),
      ),
    ),
  ],
  rana: () => [
    ball(0, 0.05, 0, 0.05, 0.042, 0.065, [1.2, 2.6, 0.9]),
    ball(-0.026, 0.09, 0.04, 0.014, 0.014, 0.014, [4, 3.4, 0.8], 5),
    ball(0.026, 0.09, 0.04, 0.014, 0.014, 0.014, [4, 3.4, 0.8], 5),
    ball(-0.055, 0.03, -0.03, 0.018, 0.026, 0.045, [1, 2.2, 0.8], 5),
    ball(0.055, 0.03, -0.03, 0.018, 0.026, 0.045, [1, 2.2, 0.8], 5),
  ],
  polilla: () =>
    [-1, 1].map((s) => {
      const [a, b, c, e] = [
        [0, 0, 0.018],
        [s * 0.034, 0.003, 0.021],
        [s * 0.024, 0, -0.024],
        [0, 0, -0.018],
      ];
      return flat([a, b, c, a, c, e].flat(), 14, [2.6, 2.1, 1.5]);
    }),
};

export function createWildlife(scene) {
  const uT = { value: 0 };
  const kinds = {};
  let land = null;
  let area = { hx: 10, hz: 10, H: 5.6 };
  let lamps = [];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler(0, 0, 0, 'YXZ');
  const one = new THREE.Vector3(1, 1, 1);

  for (const id in SHAPES) {
    const g = mergeGeometries(SHAPES[id]());
    const max = Math.max(...Object.values(CASTS).map((c) => c[id] || 0));
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: 2 });
    mat.name = 'fauna';
    mat.customProgramCacheKey = () => 'fauna';

    mat.onBeforeCompile = (s) => {
      s.uniforms.uT = uT;
      s.vertexShader =
        'attribute float aAla;attribute vec2 aVu;uniform float uT;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
        { float f=sin(uT*aVu.x)*aVu.y;transformed.y+=aAla*f*.55;transformed.x*=1.-step(.001,aAla)*(1.-aVu.y)*.72;transformed.z-=step(.001,aAla)*(1.-aVu.y)*abs(position.x)*.45; }`,
        );
    };

    const im = new THREE.InstancedMesh(g, mat, max);
    const fly = new Float32Array(max * 2);
    im.geometry.setAttribute('aVu', new THREE.InstancedBufferAttribute(fly, 2));
    im.name = 'fauna_' + id;
    im.frustumCulled = false;
    im.castShadow = false;
    im.receiveShadow = true;
    im.count = 0;
    im.visible = false;
    scene.add(im);
    kinds[id] = { im, fly, list: [] };
  }

  const edge = (inset = 0.5) => {
    // pegado a uno de los dos muros del fondo
    const n = Math.random() < 0.5;
    return n
      ? new THREE.Vector3(rnd(-area.hx + 1, area.hx - 1), 0, -area.hz - 0.3 + inset)
      : new THREE.Vector3(-area.hx - 0.3 + inset, 0, rnd(-area.hz + 1, area.hz - 1));
  };

  const perch = () => {
    const p = edge(-0.3);
    p.y = area.H + 0.12;
    return p;
  };

  /** cambia de sala */
  function enter(d, lights) {
    land = d && !d.open && !d.vacio ? { 1: 'norte', 2: 'arena', 3: 'annwn' }[d.act ?? 1] : null;
    lamps = lights || [];

    for (const id in kinds) {
      const k = kinds[id];
      const n = land ? CASTS[land][id] || 0 : 0;
      k.list.length = 0;
      k.im.visible = n > 0;
      k.im.count = n;

      if (!n) {
        continue;
      }

      area = { hx: d.hx, hz: d.hz, H: d.h || 5.6 };
      k.im.material.color.set(HUE[land]);

      if (id !== 'cuervo' && id !== 'murcielago') {
        k.im.material.color.set(id === 'polilla' ? 0x8a7a60 : 0x4a4038);
      }

      for (let i = 0; i < n; i++) {
        const b = {
          i,
          p: null,
          ry: rnd(0, TAU),
          t: rnd(0, 9),
          mode: 'quieto',
          next: rnd(1, 14),
          rx: 0,
        };

        if (id === 'cuervo') {
          b.p = perch();
          b.ry = b.p.z < -area.hz ? rnd(-0.6, 0.6) : Math.PI / 2 + rnd(-0.6, 0.6);
        } else if (id === 'murcielago') {
          b.p = new THREE.Vector3(0, 20, 0);
          b.mode = 'lejos';
        } else if (id === 'polilla') {
          b.home = lamps.length ? lamps[(Math.random() * lamps.length) | 0] : { x: 0, y: 2, z: 0 };
          b.p = new THREE.Vector3();
        } else {
          b.p = edge(rnd(0.7, 1.4));
          b.to = b.p.clone();
        }

        k.list.push(b);
      }
    }
  }

  const fly = {
    cuervo(b, dt, t, hero, fl) {
      const near = Math.hypot(hero.x - b.p.x, hero.z - b.p.z);

      if (b.mode === 'quieto') {
        fl[0] = 1;
        fl[1] = 0;
        b.next -= dt;
        // picotea y gira la cabeza a saltitos
        b.rx = Math.sin(b.t * 0.7) > 0.86 ? 0.5 * Math.abs(Math.sin(b.t * 7)) : 0;

        if (near < 3.4 || b.next < 0) {
          b.mode = 'vuela';
          b.from = b.p.clone();
          b.to = perch();
          b.k = 0;
          b.T = Math.max(1.6, b.from.distanceTo(b.to) / 5.5);
          b.arc = rnd(0.8, 2.2);
        }
      } else {
        b.k += dt / b.T;
        const s = b.k * b.k * (3 - 2 * b.k);
        const y = b.p.y;
        b.p.lerpVectors(b.from, b.to, s);
        b.p.y += Math.sin(Math.PI * s) * b.arc;
        // vuela por dentro de la sala, no en línea recta sobre el muro
        const c = Math.sin(Math.PI * s) * 2.4;
        b.p.x += c;
        b.p.z += c;
        b.ry = Math.atan2(b.to.x - b.from.x, b.to.z - b.from.z);
        b.rx = -(b.p.y - y) * 6;
        fl[0] = 15;
        fl[1] = s > 0.72 && s < 0.93 ? 0.55 : 1;

        if (b.k >= 1) {
          b.mode = 'quieto';
          b.p.copy(b.to);
          b.next = rnd(7, 26);
          b.rx = 0;
          b.ry = b.p.z < -area.hz ? rnd(-0.6, 0.6) : Math.PI / 2 + rnd(-0.6, 0.6);
        }
      }
    },
    murcielago(b, dt, t, hero, fl) {
      // toda la bandada cruza junta de vez en cuando
      const T = 23;
      const k = ((t + 6) % T) / 4.2;
      const o = b.i * 0.7;
      b.p.set(
        -area.hx - 6 + k * (area.hx * 2 + 12) + Math.sin(t * 3 + o) * 0.7,
        k < 1.1 ? area.H - 0.6 + Math.sin(t * 5 + o * 2) * 0.5 + (b.i % 3) * 0.4 : 40,
        -area.hz * 0.35 + Math.sin(k * 5) * 3 + Math.cos(t * 2.4 + o) * 1.1 + (b.i % 4) * 0.5,
      );
      b.ry = Math.PI / 2 + Math.cos(k * 5) * -0.7;
      fl[0] = 26 + b.i;
      fl[1] = 1;
    },
    polilla(b, dt, t, hero, fl) {
      const o = b.i * 2.4;
      const r = 0.35 + 0.28 * Math.sin(t * 0.7 + o);
      b.p.set(
        b.home.x + Math.cos(t * (1.6 + b.i * 0.13) + o) * r,
        b.home.y + 0.25 + Math.sin(t * 2.3 + o) * 0.25,
        b.home.z + Math.sin(t * (1.9 + b.i * 0.1) + o) * r,
      );
      b.ry = t * 2 + o;
      fl[0] = 34;
      fl[1] = 1;
    },
    /** ratas y escarabajos: corretean junto al muro y huyen del que llega */
    bicho(b, dt, t, hero, fl, quick) {
      const dx = b.p.x - hero.x;
      const dz = b.p.z - hero.z;
      const near = Math.hypot(dx, dz);
      b.next -= dt;

      if (near < 2.6 && b.mode !== 'huye') {
        b.mode = 'huye';
        b.to.copy(edge(rnd(0.55, 1)));
      } else if (b.next < 0 && b.mode === 'quieto') {
        b.mode = 'anda';
        b.to.copy(b.p).add(new THREE.Vector3(rnd(-3, 3), 0, rnd(-3, 3)));
        // siempre en la franja del muro
        const wx = b.to.x + area.hx;
        const wz = b.to.z + area.hz;

        if (wx < wz) {
          b.to.x = -area.hx + rnd(0.2, 1.1);
        } else {
          b.to.z = -area.hz + rnd(0.2, 1.1);
        }

        b.to.x = Math.max(-area.hx + 0.2, Math.min(area.hx - 0.6, b.to.x));
        b.to.z = Math.max(-area.hz + 0.2, Math.min(area.hz - 0.6, b.to.z));
      }

      fl[0] = fl[1] = 0;

      if (b.mode !== 'quieto') {
        const ex = b.to.x - b.p.x;
        const ez = b.to.z - b.p.z;
        const l = Math.hypot(ex, ez);
        const v = (b.mode === 'huye' ? 4.6 : 1.3) * quick * dt;

        if (l < v + 0.05) {
          b.mode = 'quieto';
          b.next = rnd(0.6, 5);
        } else {
          const a = Math.atan2(ex, ez) + Math.sin(t * 9 + b.i) * 0.25;
          b.ry += Math.atan2(Math.sin(a - b.ry), Math.cos(a - b.ry)) * Math.min(1, dt * 12);
          b.p.x += (ex / l) * v;
          b.p.z += (ez / l) * v;
          b.p.y = Math.abs(Math.sin(t * 24 + b.i)) * 0.012;
        }
      }
    },
    /** ranas: esperan y saltan */
    rana(b, dt, t, hero, fl) {
      fl[0] = fl[1] = 0;
      b.next -= dt;
      const near = Math.hypot(b.p.x - hero.x, b.p.z - hero.z);

      if (b.mode === 'quieto' && (b.next < 0 || near < 1.9)) {
        const a = near < 1.9 ? Math.atan2(b.p.x - hero.x, b.p.z - hero.z) : rnd(0, TAU);
        b.from = b.p.clone();
        b.to = b.p
          .clone()
          .add(new THREE.Vector3(Math.sin(a), 0, Math.cos(a)).multiplyScalar(rnd(0.6, 1.2)));
        b.to.x = Math.max(-area.hx + 0.2, Math.min(area.hx - 0.5, b.to.x));
        b.to.z = Math.max(-area.hz + 0.2, Math.min(area.hz - 0.5, b.to.z));
        b.ry = a;
        b.k = 0;
        b.mode = 'salta';
      } else if (b.mode === 'salta') {
        b.k = Math.min(1, b.k + dt / 0.38);
        b.p.lerpVectors(b.from, b.to, b.k);
        b.p.y = Math.sin(Math.PI * b.k) * 0.38;
        b.rx = -Math.cos(Math.PI * b.k) * 0.5;

        if (b.k >= 1) {
          b.mode = 'quieto';
          b.rx = 0;
          b.next = rnd(0.8, 7);
        }
      }
    },
  };

  return {
    enter,
    /** un estruendo levanta a todos los que estén cerca */
    scare(x, z, r) {
      for (const b of kinds.cuervo.list) {
        if (Math.hypot(b.p.x - x, b.p.z - z) < r) {
          b.next = Math.min(b.next, rnd(0, 0.4));
        }
      }
    },
    update(t, dt, hero) {
      uT.value = t;

      if (!land) {
        return;
      }

      for (const id in kinds) {
        const k = kinds[id];

        if (!k.im.visible) {
          continue;
        }

        const go = fly[id] || fly.bicho;

        for (const b of k.list) {
          b.t += dt;
          const f = [0, 0];
          go(b, dt, t, hero, f, id === 'escarabajo' ? 0.7 : 1);
          k.fly[b.i * 2] = f[0];
          k.fly[b.i * 2 + 1] = f[1];
          q.setFromEuler(e.set(b.rx, b.ry, 0));
          k.im.setMatrixAt(b.i, m.compose(b.p, q, one));
        }

        k.im.instanceMatrix.needsUpdate = true;
        k.im.geometry.attributes.aVu.needsUpdate = true;
      }
    },
  };
}
