// Cuerpo de un caballo. Los cascos marcan el paso según lo que avanza de verdad, así que no patinan; el lomo, el cuello y la
// cabeza llevan el contrapeso, y crin y cola cuelgan con inercia.
import * as THREE from 'three';
import { createActor } from './actor.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const { clamp, lerp } = THREE.MathUtils;
const TAU = Math.PI * 2;
const smooth = (k) => k * k * (3 - 2 * k);
const a = V();
const b = V();
const c = V();
const d = V();
const Q1 = new THREE.Quaternion();
const Q2 = new THREE.Quaternion();
const E = new THREE.Euler();

const REST = {
  rear: 0,
  kick: 0,
  crouch: 0,
  neck: 0,
  head: 0,
  jaw: 0.04,
  ear: 0,
  roll: 0,
  side: 0,
  tuck: 0,
  paw: 0,
};
const TUNE = {
  rear: [2.2, 0.62],
  kick: [3.4, 0.6],
  crouch: [3, 0.7],
  neck: [2.4, 0.5],
  head: [2.8, 0.45],
  jaw: [4, 0.5],
  ear: [5, 0.45],
  roll: [2, 0.6],
  side: [2.4, 0.6],
  tuck: [3, 0.7],
  paw: [3.4, 0.6],
};
/** cuándo pisa cada pata, de 0 a 1: al paso, una por una; al galope, casi por pares */
const WALK = { baR: 0, faR: 0.25, baL: 0.5, faL: 0.75 };
const GALLOP = { baR: 0, baL: 0.1, faR: 0.4, faL: 0.52 };
/** largo de pata, en metros del modelo */
const LEG = 1.14;

/** ángulo de un tramo que cuelga: 0 recto hacia abajo, positivo hacia atrás (plano del costado: y, z) */
const hangs = (y, z) => Math.atan2(-z, -y);
/** pata por tramos en reposo [y, z]; `bend`: hacia dónde dobla · `lie`: dónde apoya la articulación al echarse */
const LEGS = {
  f: { a: [1.26, 0.5], b: [0.82, 0.44], c: [0.34, 0.47], bend: 1, lie: [0.09, 0.7], fold: 1.45 },
  b: {
    a: [1.28, -0.58],
    b: [0.88, -0.44],
    c: [0.54, -0.8],
    bend: -1,
    lie: [0.1, -0.86],
    fold: -1.2,
  },
};

for (const l of Object.values(LEGS)) {
  l.l1 = Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1]);
  l.l2 = Math.hypot(l.c[0] - l.b[0], l.c[1] - l.b[1]);
  l.r1 = hangs(l.b[0] - l.a[0], l.b[1] - l.a[1]);
  l.r2 = hangs(l.c[0] - l.b[0], l.c[1] - l.b[1]);
}

/** cuánto baja el cuerpo al agacharse; a partir de 1 se echa del todo sobre las patas recogidas */
const drop = (k) => {
  const lie = smooth(clamp((k - 0.9) / 0.45, 0, 1));
  return [Math.min(0.84, Math.max(0, k) * 0.26 + lie * 0.46), lie];
};

/** giros de los tres tramos para que el casco no se mueva del suelo aunque el cuerpo baje `D` */
function fold(l, D, lie, out) {
  const ay = l.a[0] - D;
  const cy = lerp(l.c[0], l.lie[0], lie) - ay;
  const cz = lerp(l.c[1], l.lie[1], lie) - l.a[1];
  const q = clamp(Math.hypot(cy, cz), Math.abs(l.l1 - l.l2) + 1e-3, l.l1 + l.l2 - 1e-4);
  const al = Math.acos(clamp((l.l1 * l.l1 + q * q - l.l2 * l.l2) / (2 * l.l1 * q), -1, 1));
  const t1 = hangs(cy, cz) + al * l.bend;
  const by = -Math.cos(t1) * l.l1;
  const bz = -Math.sin(t1) * l.l1;
  const k = q / (Math.hypot(cy, cz) || 1);
  const t2 = hangs(cy * k - by, cz * k - bz);
  out[0] = t1 - l.r1;
  out[1] = t2 - l.r2 - out[0];
  out[2] = l.fold * lie - (t2 - l.r2);
  return out;
}

const F1 = [0, 0, 0];
const F2 = [0, 0, 0];
const BACK = V(0, 0.3, -0.05);

export function createSteed(model, S, { step = () => {} } = {}) {
  const { root, bones: B, rest } = model;
  const group = new THREE.Group();
  group.add(root);
  root.scale.setScalar(S);
  const A = createActor(REST, TUNE);
  const last = V();
  let known = false;
  let speed = 0;
  let turn = 0;
  let ry0 = 0;
  let g = 0;
  let t = Math.random() * 9;
  let gal = 0;
  const down = { baR: true, baL: true, faR: true, faL: true };
  const chains = [
    {
      n: ['cola0', 'cola1', 'cola2', 'cola3'],
      k: 34,
      z: 4.6,
      g: 10,
      tip: V(0, -0.3, -0.06),
      limit: 0.7,
    },
    ...[0, 1, 2].map((i) => ({
      n: [`cr${i}0`, `cr${i}1`],
      k: 30,
      z: 4.6,
      g: 13,
      tip: V(0, -0.3, -0.03),
      limit: 0.8,
    })),
  ].map((o) => ({
    ...o,
    b: o.n.map((n, i, l) => ({
      b: B[n],
      tip: i < l.length - 1 ? rest[l[i + 1]].clone() : o.tip,
      p: V(),
      v: V(),
      on: false,
    })),
  }));

  function hang(dt) {
    const h = Math.min(dt, 1 / 30);
    root.updateWorldMatrix(true, true);

    for (const o of chains) {
      for (const q of o.b) {
        q.b.quaternion.identity();
        q.b.updateWorldMatrix(false, false);
        d.copy(q.tip).applyMatrix4(q.b.matrixWorld);

        if (!q.on || q.p.distanceToSquared(d) > 9) {
          q.p.copy(d);
          q.v.set(0, 0, 0);
          q.on = true;
        }

        q.v.addScaledVector(a.subVectors(d, q.p), o.k * h);
        q.v.y -= o.g * h;
        q.v.multiplyScalar(Math.exp(-o.z * h));
        q.p.addScaledVector(q.v, h);
        q.b.getWorldPosition(b);
        a.subVectors(q.p, b).normalize();
        c.subVectors(d, b).normalize();
        const an = c.angleTo(a);

        if (an > o.limit) {
          a.lerp(c, 1 - o.limit / an).normalize();
        }

        q.p.copy(b).addScaledVector(a, q.tip.length() * S);
        q.b.parent.getWorldQuaternion(Q1).invert();
        a.applyQuaternion(Q1);
        q.b.quaternion.copy(Q2.setFromUnitVectors(c.copy(q.tip).normalize(), a));
        q.b.updateWorldMatrix(false, false);
      }
    }
  }

  return {
    group,
    A,
    at: (n, out) => B[n].getWorldPosition(out),
    /** sitio de los pies de quien va sentado en el lomo */
    saddle(out) {
      B.cuerpo.updateWorldMatrix(true, false);
      out.copy(BACK).applyMatrix4(B.cuerpo.matrixWorld);
      out.y -= 0.88;
      return out;
    },
    get speed() {
      return speed;
    },
    /** `W`: {pos, ry, air, look, camera, dead} */
    update(dt, W) {
      t += dt;

      if (known && dt > 0) {
        a.subVectors(W.pos, last).setY(0);
        const v = Math.min(26, a.length() / dt);
        speed += (v - speed) * (1 - Math.exp(-dt * 12));
        const r = Math.atan2(Math.sin(W.ry - ry0), Math.cos(W.ry - ry0)) / dt;
        turn += (clamp(r, -5, 5) - turn) * (1 - Math.exp(-dt * 7));
      }

      last.copy(W.pos);
      ry0 = W.ry;
      known = true;
      A.update(dt);
      const { v } = A;
      gal += (clamp((speed - 4.5) / 4, 0, 1) - gal) * (1 - Math.exp(-dt * 6));
      const moving = clamp(speed / 1.6, 0, 1);
      const swing = lerp(0.3, 0.66, gal) * moving;
      const beta = lerp(0.62, 0.36, gal);

      // el paso avanza lo que avanza el cuerpo: en el apoyo el casco no se mueve
      if (swing > 0.02) {
        g = (g + (dt * speed * beta) / (2 * LEG * S * Math.sin(swing))) % 1;
      }

      const air = W.air > 0.15;
      const leg = (n) => {
        const u = (g + lerp(WALK[n], GALLOP[n], gal)) % 1;
        const st = u < beta;

        if (st && !down[n] && moving > 0.3 && !air) {
          step(
            B[n[0] === 'f' ? 'fc' + n[2] : 'bc' + n[2]].getWorldPosition(V()).setY(0),
            0.4 + gal * 0.6,
          );
        }

        down[n] = st;

        if (st) {
          return [-swing + (2 * swing * u) / beta, 0];
        }

        const s = (u - beta) / (1 - beta);
        return [swing - 2 * swing * smooth(s), Math.sin(s * Math.PI) * moving];
      };
      const br = Math.sin(t * lerp(1.7, 5, gal));
      // encabritado: gira sobre las patas de atrás
      const rear = v.rear;
      const buck = v.kick;
      const bob = Math.sin((g + 0.12) * TAU * (gal > 0.5 ? 1 : 2));
      const pitch = -rear * 0.95 + buck * 0.42 + bob * 0.11 * gal * moving;

      const [low, lie] = drop(v.crouch);
      fold(LEGS.f, low, lie, F1);
      fold(LEGS.b, low, lie, F2);

      for (const s of ['R', 'L']) {
        const [f, fl] = leg('fa' + s);
        const [h, hl] = leg('ba' + s);
        const fly = air ? 1 : 0;
        const tucked = Math.max(rear, v.tuck, fly * 0.8);
        const k = s === 'R' ? 1 : 0.8;
        const paw = s === 'R' ? v.paw : 0;
        B['fa' + s].rotation.x = f - tucked * 0.75 * k + F1[0] - buck * 0.34 - paw * 0.9;
        B['ft' + s].rotation.x = fl * lerp(0.9, 1.5, gal) + tucked * 1.75 * k + F1[1] + paw * 1.4;
        B['fp' + s].rotation.x = fl * 0.8 + tucked * 0.7 + F1[2] + paw * 0.5;
        B['fc' + s].rotation.x = fl * 0.5 - (fl ? 0 : f * 0.6);
        // las de atrás sostienen el peso al encabritarse y se estiran al cocear
        B['ba' + s].rotation.x = h + rear * 0.72 + F2[0] + buck * 1.05 + fly * 0.55;
        B['bt' + s].rotation.x = hl * 0.9 + rear * 0.3 + F2[1] - buck * 0.35;
        B['bp' + s].rotation.x = -hl * 0.9 - rear * 0.35 + F2[2] + buck * 0.35;
        B['bc' + s].rotation.x = hl * 0.6 - (hl ? 0 : h * 0.6);
        B['or' + s].rotation.x = -v.ear * 0.9 + Math.sin(t * 3 + (s === 'R' ? 0 : 2)) * 0.05;
      }

      B.cuerpo.position.set(
        0,
        rest.cuerpo.y +
          (1 - Math.cos(swing)) * -LEG * 0.6 +
          bob * 0.05 * moving * (1 + gal) -
          low +
          rear * 0.24 +
          buck * 0.05,
        -rear * 0.26 + buck * 0.1,
      );
      B.cuerpo.rotation.set(
        pitch,
        0,
        v.roll - clamp(turn * 0.05 * (0.4 + gal), -0.26, 0.26),
        'YXZ',
      );
      B.pecho.rotation.set(-pitch * 0.12 + br * 0.01, clamp(turn * 0.05, -0.16, 0.16), 0);
      const look = clamp(W.look || 0, -1, 1) * (1 - gal * 0.55) + v.side;
      // el cuello compensa el cabeceo del cuerpo
      B.cuello0.rotation.set(
        v.neck * 0.55 - pitch * 0.55 + 0.32 * gal * moving - bob * 0.12 * moving + br * 0.014,
        look * 0.4,
        0,
      );
      B.cuello1.rotation.set(v.neck * 0.45 + 0.16 * gal * moving - pitch * 0.2, look * 0.35, 0);
      B.head.rotation.set(
        v.head - 0.34 * gal * moving + bob * 0.08 * moving,
        look * 0.3,
        -look * 0.08,
      );
      B.jaw.rotation.x = v.jaw + 0.02 * br;
      Q1.setFromEuler(E.set(0, 0, 0));
      hang(dt);
      model.frame(dt, W.camera);
    },
  };
}
