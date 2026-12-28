// El lobo de sombra del Señor del lobo: corre a la presa más cercana y muerde hasta deshacerse.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { player, tasks } from '../core/state.js';
import { fx, scene } from '../core/engine.js';
import { sfx } from '../core/feedback.js';
import { collide } from '../player/movement.js';
import { damageEnemy } from './damage.js';
import { enemiesNear } from './targeting.js';

const VIO = 0x9a5cff;
let wolf = null;
let end = 0;

/** piel tendida sobre anillos en el plano YZ: [y, z, medio ancho, medio alto] */
function loft(rings, n = 12, rough = 0.012) {
  const pos = [];
  const idx = [];
  rings.forEach(([y, z, w, h], i) => {
    const a = rings[Math.max(0, i - 1)];
    const b = rings[Math.min(rings.length - 1, i + 1)];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    // la normal del anillo, perpendicular al lomo
    const ny = (b[1] - a[1]) / len;
    const nz = -(b[0] - a[0]) / len;

    for (let k = 0; k < n; k++) {
      const q = (k / n) * Math.PI * 2;
      const r = 1 + Math.sin(k * 5.1 + i * 3.7) * rough * 4;
      const c = Math.cos(q) * h * r;
      pos.push(Math.sin(q) * w * r, y + ny * c, z + nz * c);

      if (i < rings.length - 1) {
        const o = i * n;
        const m = (k + 1) % n;
        idx.push(o + k, o + m, o + n + k, o + m, o + n + m, o + n + k);
      }
    }
  });

  for (const e of [0, rings.length - 1]) {
    pos.push(0, rings[e][0], rings[e][1]);
    const c = pos.length / 3 - 1;

    for (let k = 0; k < n; k++) {
      const m = (k + 1) % n;
      idx.push(c, e * n + (e ? k : m), e * n + (e ? m : k));
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const part = (g, x, y, z, rx = 0, rz = 0) => {
  g.deleteAttribute('uv');
  return g.rotateX(rx).rotateZ(rz).translate(x, y, z);
};

/** mechón de pelo aplastado que apunta hacia atrás */
const tuft = (x, y, z, len, rx, rz = 0) =>
  part(new THREE.ConeGeometry(len * 0.24, len, 5).scale(0.55, 1, 1), x, y, z, rx, rz);

function build() {
  const root = new THREE.Group();
  const fur = new THREE.MeshStandardMaterial({ color: 0x24202c, roughness: 0.88 });
  // el contorno arde en violeta: se lee como sombra y no como animal
  fur.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      float rim = 1.0 - saturate(dot(normalize(vViewPosition), normal));
      totalEmissiveRadiance += vec3(0.42, 0.16, 1.0) * pow(rim, 3.0) * 0.6;`,
    );
  };
  const eye = new THREE.MeshBasicMaterial({ color: new THREE.Color(VIO).multiplyScalar(3) });
  const mesh = (L, m, at) => {
    const o = new THREE.Mesh(mergeGeometries(L), m);
    o.castShadow = m === fur;
    at.add(o);
    return o;
  };
  const body = new THREE.Group();
  root.add(body);
  const mane = [];

  for (let i = 0; i < 9; i++) {
    const z = 0.62 - i * 0.14;
    const y = i < 3 ? 1.17 - i * 0.045 : 1.045 - (i - 3) * 0.012;
    const len = i < 5 ? 0.3 - i * 0.02 : 0.17;
    mane.push(tuft(0, y, z, len, -1.15));

    for (const e of [1, -1]) {
      mane.push(tuft(e * 0.09, y - 0.05, z - 0.05, len * 0.9, -1.25, -e * 0.45));

      if (i < 5) {
        mane.push(tuft(e * 0.17, y - 0.2, z - 0.02, len * 0.85, -1.5, -e * 0.7));
      }
    }
  }

  mesh(
    [
      part(
        loft([
          [0.83, -0.66, 0.05, 0.07],
          [0.83, -0.58, 0.13, 0.16],
          [0.84, -0.44, 0.165, 0.19],
          [0.83, -0.22, 0.145, 0.17],
          [0.81, 0.02, 0.165, 0.2],
          [0.8, 0.24, 0.205, 0.27],
          [0.84, 0.42, 0.19, 0.25],
          [0.93, 0.56, 0.15, 0.19],
          [1.02, 0.68, 0.125, 0.15],
          [1.07, 0.78, 0.1, 0.11],
        ]),
        0,
        0,
        0,
      ),
      ...mane,
      ...[0.5, 0.38, 0.26].map((z, i) => tuft(0, 0.62 - i * 0.04, z, 0.22, -2.5)),
    ],
    fur,
    body,
  );
  const head = new THREE.Group();
  head.position.set(0, 1.08, 0.74);
  body.add(head);
  mesh(
    [
      part(
        loft([
          [0.01, -0.08, 0.09, 0.1],
          [0.015, 0.02, 0.13, 0.125],
          [0.01, 0.12, 0.122, 0.112],
          [-0.015, 0.21, 0.085, 0.08],
          [-0.035, 0.29, 0.056, 0.055],
          [-0.045, 0.4, 0.047, 0.045],
          [-0.05, 0.47, 0.034, 0.034],
        ]),
        0,
        0,
        0,
      ),
      // la quijada, entreabierta
      part(
        loft([
          [-0.07, 0.1, 0.07, 0.04],
          [-0.105, 0.24, 0.045, 0.026],
          [-0.13, 0.4, 0.03, 0.018],
        ]),
        0,
        0,
        0,
      ),
      ...[1, -1].flatMap((e) => [
        part(
          new THREE.ConeGeometry(0.055, 0.2, 5).scale(1, 1, 0.5),
          e * 0.085,
          0.175,
          -0.01,
          -0.2,
          -e * 0.2,
        ),
        tuft(e * 0.13, -0.05, 0.0, 0.2, -1.9, -e * 0.5),
        tuft(e * 0.12, 0.03, -0.04, 0.2, -1.6, -e * 0.6),
      ]),
    ],
    fur,
    head,
  );
  mesh(
    [1, -1].map((e) =>
      part(new THREE.SphereGeometry(0.02, 6, 5).scale(1, 0.6, 1), e * 0.078, 0.045, 0.19),
    ),
    eye,
    head,
  );
  const tail = new THREE.Group();
  tail.position.set(0, 0.88, -0.62);
  body.add(tail);
  mesh(
    [
      part(
        loft([
          [0, 0.04, 0.05, 0.05],
          [-0.05, -0.1, 0.065, 0.07],
          [-0.17, -0.24, 0.085, 0.09],
          [-0.33, -0.34, 0.07, 0.075],
          [-0.47, -0.4, 0.015, 0.02],
        ]),
        0,
        0,
        0,
      ),
    ],
    fur,
    tail,
  );
  const legs = [
    [0.13, 0.32],
    [-0.13, 0.32],
    [0.115, -0.46],
    [-0.115, -0.46],
  ].map(([x, z], i) => {
    const l = new THREE.Group();
    l.position.set(x, 0.78, z);
    mesh(
      [
        part(
          loft(
            i < 2
              ? [
                  [0.08, 0, 0.07, 0.1],
                  [-0.08, 0, 0.078, 0.1],
                  [-0.26, -0.03, 0.054, 0.062],
                  [-0.42, 0, 0.04, 0.045],
                  [-0.66, -0.01, 0.034, 0.038],
                  [-0.72, 0.02, 0.045, 0.05],
                ]
              : [
                  [0.1, 0.02, 0.07, 0.13],
                  [-0.08, 0.03, 0.09, 0.15],
                  [-0.25, 0.02, 0.066, 0.095],
                  [-0.38, -0.08, 0.042, 0.052],
                  [-0.46, -0.13, 0.036, 0.042],
                  [-0.66, -0.08, 0.032, 0.036],
                  [-0.72, -0.05, 0.044, 0.05],
                ],
            10,
          ),
          0,
          0,
          0,
        ),
        part(
          new THREE.SphereGeometry(0.058, 8, 6).scale(1, 0.62, 1.5),
          0,
          -0.742,
          i < 2 ? 0.05 : -0.02,
        ),
      ],
      fur,
      l,
    );
    root.add(l);
    return l;
  });
  root.scale.setScalar(1.08);
  root.visible = false;
  scene.add(root);
  return { root, body, head, tail, legs };
}

/** llama al lobo, o le alarga la vida si ya está */
export function shadowWolf(dur) {
  wolf ??= build();
  const { root, body, head, tail, legs } = wolf;

  if (end > 0) {
    end = dur;
    return;
  }

  end = dur;
  let run = 0;
  let bite = 0;
  let t = 0;
  const v = new THREE.Vector3();
  root.position.copy(player.pos).add(v.set(Math.cos(player.ry), 0, -Math.sin(player.ry)));
  root.position.y = 0;
  root.rotation.y = player.ry;
  root.visible = true;
  fx.burst('ash', root.position.clone().setY(0.8), null, 1.6);
  fx.ring(root.position.clone().setY(0.05), { color: VIO, r0: 0.3, r1: 1.8, dur: 0.4 });
  sfx('brute_roar', root.position, { pitch: 1.9, vol: 0.5 });
  tasks.push({
    up(dt) {
      end -= dt;
      t += dt;

      if (end <= 0 || !player.alive) {
        end = 0;
        root.visible = false;
        fx.burst('ash', root.position.clone().setY(0.8), null, 1.6);
        return false;
      }

      const prey = enemiesNear(root.position, 14).find((e) => !e.dead);
      const goal = prey ? prey.pos : player.pos;
      v.copy(goal).sub(root.position).setY(0);
      const d = v.length();
      const stop = prey ? 1.1 + (prey.radius || 0.5) : 2.4;
      const go = d > stop && bite <= 0 ? 1 : 0;
      run += (go - run) * Math.min(1, dt * 9);

      if (d > 0.01) {
        const a = Math.atan2(v.x, v.z);
        const r = root.rotation.y;
        root.rotation.y = r + Math.atan2(Math.sin(a - r), Math.cos(a - r)) * Math.min(1, dt * 10);
        root.position.addScaledVector(v.divideScalar(d), run * 9.5 * dt);
      }

      collide(root.position, 0.4);
      bite -= dt;

      if (prey && d <= stop + 0.3 && bite <= -0.25) {
        bite = 0.4;
        damageEnemy(prey, 24, {
          el: 'sombra',
          dir: v.clone(),
          knock: 1.5,
          stagger: 0.5,
          shared: true,
          noReact: true,
        });
        sfx('jaws', root.position, { vol: 0.35, pitch: 1.6 });
      }

      // galope: las patas de atrás empujan juntas y el lomo ondula
      const w = t * 15;
      const k = Math.max(0, bite / 0.4);
      legs.forEach((l, i) => {
        l.rotation.x = Math.sin(w + (i < 2 ? 0 : 2.4) + (i % 2) * 0.35) * 0.85 * run;
      });
      body.position.y = Math.abs(Math.sin(w * 0.5)) * 0.09 * run + Math.sin(t * 2.4) * 0.008;
      body.position.z = Math.sin(k * Math.PI) * 0.35;
      body.rotation.x = Math.sin(w + 0.6) * 0.09 * run;
      head.rotation.x = -0.1 - Math.sin(k * Math.PI) * 0.5 + Math.sin(w) * 0.06 * run;
      tail.rotation.x = 0.35 * run + Math.sin(t * 3) * 0.1;
      return true;
    },
  });
}
