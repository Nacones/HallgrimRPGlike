// Cuerpo de un dios que anda sobre dos piernas. Las poses dicen dónde van las manos, los pies y hacia dónde apunta el arma;
// aquí se decide el resto: curvas continuas entre poses, la cadera que arranca antes que el brazo, pies que pisan
// de verdad (se plantan en el suelo y dan el paso cuando hace falta) y todo lo que cuelga, que llega tarde.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const { clamp, lerp } = THREE.MathUtils;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const smooth = (k) => k * k * (3 - 2 * k);
const E = new THREE.Euler();
const Q1 = new THREE.Quaternion();
const Q2 = new THREE.Quaternion();
const Q3 = new THREE.Quaternion();
const M1 = new THREE.Matrix4();
const M2 = new THREE.Matrix4();
const a = V();
const b = V();
const c = V();
const d = V();

/** guardia: peso repartido, hoja baja y atrás, mano libre abierta. Metros del modelo; −x es su derecha */
export const GUARD = {
  hx: 0,
  hy: -0.085,
  hz: 0,
  hp: 0.08,
  hw: 0.12,
  hr: 0,
  sp: 0.05,
  sw: 0,
  sr: 0,
  cp: 0.06,
  cw: -0.1,
  cr: 0,
  np: 0.06,
  nw: 0,
  nr: 0,
  ep: -0.12,
  ew: 0,
  er: 0,
  jaw: 0.04,
  frx: -0.24,
  fry: 0,
  frz: -0.2,
  fra: -0.45,
  frp: 0,
  flx: 0.22,
  fly: 0,
  flz: 0.16,
  fla: 0.22,
  flp: 0,
  mrx: -0.56,
  mry: 0.98,
  mrz: 0.02,
  mlx: 0.46,
  mly: 1.12,
  mlz: 0.34,
  /** codos: 0 pegados y abajo, 1 altos y abiertos */
  cor: 0.25,
  col: 0.3,
  /** cuánto agarra el asta la mano izquierda, y a qué altura */
  dos: 0,
  asta: -0.3,
  /** mano izquierda: 1 puño, 0 abierta, −1 garra */
  gl: -0.25,
  bl: 0.15,
  /** hombros arriba */
  hom: 0,
};
/** hacia dónde apunta el asta y hacia dónde mira el filo */
const ARM = { asta: [0.05, 0.55, -0.82], filo: [-0.75, -0.6, -0.2] };
const KEYS = Object.keys(GUARD);

// la cadera arranca, el tronco la sigue, el brazo llega a su hora y la cabeza y la otra mano, después
const LEAD = {};

for (const k of KEYS) {
  LEAD[k] = /^(h[xyzpwr]|f[rl])/.test(k)
    ? 0.075
    : /^s/.test(k)
      ? 0.05
      : /^c[pwr]/.test(k)
        ? 0.028
        : /^(n|e|jaw)/.test(k)
          ? -0.03
          : /^(ml|col|gl|bl)/.test(k)
            ? -0.045
            : 0;
}

function frame(m, dir, pole) {
  const y = a.copy(dir).normalize();
  const x = b.crossVectors(y, pole).normalize();
  const z = c.crossVectors(x, y);
  return m.makeBasis(x, y, z);
}

const xz = V();
const yy = V();
const zz = V();

/** base con el asta en z y el filo en y */
function grip(m, shaft, edge) {
  zz.copy(shaft).normalize();
  yy.copy(edge).addScaledVector(zz, -zz.dot(edge)).normalize();
  xz.crossVectors(yy, zz);
  return m.makeBasis(xz, yy, zz);
}

/**
 * `chains`: lo que cuelga de este cuerpo, además de lo común. {n: huesos, k: rigidez, z: freno, g: peso, tip: último tramo,
 * limit: ángulo máximo, plumb: pende a plomo}. `after`: retoques sobre los huesos antes de que cuelgue nada.
 */
export function createBiped(
  model,
  S,
  { step: onStep = () => {}, chains: extra = [], after = null } = {},
) {
  const { root, bones: B, rest } = model;
  const group = new THREE.Group();
  group.add(root);
  root.scale.setScalar(S);
  const cur = { ...GUARD };
  const from = { ...GUARD };
  const qR = new THREE.Quaternion();
  const qFrom = new THREE.Quaternion();
  let act = null;
  let life = Math.random() * 9;
  let fade = 1;
  let fadeT = 0.3;

  // ---- posición de reposo de cada hueso en el modelo
  const at0 = {};

  for (const n in B) {
    const p = rest[n].clone();
    let q = B[n].parent;

    while (q && rest[q.name]) {
      p.add(rest[q.name]);
      q = q.parent;
    }

    at0[n] = p;
  }

  const limb = (up, low, end, pole) => ({
    up,
    low,
    end,
    pole,
    l1: rest[low].length(),
    l2: rest[end].length(),
    r1: new THREE.Matrix4().copy(frame(M1, rest[low], pole)).invert(),
    r2: new THREE.Matrix4().copy(frame(M1, rest[end], pole)).invert(),
    q1: new THREE.Quaternion(),
    q2: new THREE.Quaternion(),
    at: V(),
  });
  const L = {
    fr: limb('ulR', 'llR', 'ftR', V(-0.1, 0, 1)),
    fl: limb('ulL', 'llL', 'ftL', V(0.1, 0, 1)),
    mr: limb('uaR', 'laR', 'haR', V(-0.15, -0.35, -1)),
    ml: limb('uaL', 'laL', 'haL', V(0.15, -0.35, -1)),
  };
  const grip0 = {};

  for (const s of ['R', 'L']) {
    grip0[s] = grip(new THREE.Matrix4(), V(0, 0, 1), V().subVectors(at0['m1' + s], at0['ha' + s]))
      .clone()
      .invert();
  }

  const edge0 = V().subVectors(at0.m1R, at0.haR).normalize();
  let flying = null;

  const toQ = (p) => {
    M1.multiplyMatrices(
      grip(M2, a.fromArray(p.asta_ || ARM.asta), b.fromArray(p.filo_ || ARM.filo)).clone(),
      grip0.R,
    );
    return new THREE.Quaternion().setFromRotationMatrix(M1);
  };
  const qGuard = toQ({});
  qR.copy(qGuard);

  // ---- pies: cada uno recuerda dónde está plantado
  const feet = ['fr', 'fl'].map((k) => ({
    k,
    p: V(),
    a: 0,
    y: 0,
    pitch: 0,
    t: 1,
    T: 0.3,
    from: V(),
    fa: 0,
    to: V(),
    ta: 0,
    set: false,
  }));
  const want = V();
  const vel = V();
  const last = V();
  let known = false;
  let sway = 0;
  let bob = 0;
  const kick = { p: 0, v: 0, w: 0, wv: 0 };

  function plant(dt, W) {
    const cs = Math.cos(W.ry);
    const sn = Math.sin(W.ry);
    const v = vel.length();
    const T = clamp(0.36 - v * 0.018, 0.2, 0.36);
    let load = 0;
    let lift = 0;

    for (const f of feet) {
      const o = feet[f === feet[0] ? 1 : 0];
      const x = cur[f.k + 'x'] * S;
      const z = cur[f.k + 'z'] * S;
      want.set(W.pos.x + x * cs + z * sn, 0, W.pos.z - x * sn + z * cs);
      const wa = W.ry + cur[f.k + 'a'];

      if (!f.set || W.air > 0.12 || W.air < -0.4) {
        f.p.copy(want);
        f.a = wa;
        f.y = 0;
        f.pitch = W.air > 0.12 ? 0.55 : 0;
        f.t = 1;
        f.set = true;
        continue;
      }

      if (f.t < 1) {
        // en el aire: arco adelantado y talón que toca primero
        f.t = Math.min(1, f.t + dt / f.T);
        const k = smooth(f.t);
        f.to.copy(want).addScaledVector(vel, f.T * (1 - f.t) + 0.1);
        f.p.lerpVectors(f.from, f.to, k);
        f.a = f.fa + wrap(wa - f.fa) * k;
        const far = f.from.distanceTo(f.to);
        f.y = Math.sin(Math.PI * f.t ** 0.85) * clamp(0.1 + far * 0.13, 0.12, 0.42) * S * 0.5;
        f.pitch = Math.sin(f.t * Math.PI * 2) * 0.5 * clamp(far / S, 0.2, 1);
        lift = Math.max(lift, Math.sin(Math.PI * f.t));
        load += f.k === 'fr' ? 1 : -1;

        if (f.t === 1) {
          f.y = f.pitch = 0;
          bob = 0.6 + Math.min(1, v * 0.12);
          onStep(f.p, clamp(0.35 + v * 0.1 + far * 0.1, 0.3, 1));
        }

        continue;
      }

      f.y = 0;
      const off = f.p.distanceTo(want);
      const turn = Math.abs(wrap(wa - f.a));
      const lim = clamp(0.1 * S + v * 0.1, 0.2, 0.75);

      if ((off > lim || turn > 0.42) && o.t >= 0.5 - Math.min(0.2, v * 0.03)) {
        // sale el que más lejos se quedó
        const oo = o.t < 1 ? 0 : 1;

        if (oo && f.other > off * 1.02) {
          f.other = 0;
        } else {
          f.t = 0;
          f.T = off > 1.6 ? T * 0.8 : T;
          f.from.copy(f.p);
          f.fa = f.a;
        }
      }

      o.other = off;
    }

    sway += (load * 0.055 - sway) * (1 - Math.exp(-dt * 9));
    bob += (0 - bob) * (1 - Math.exp(-dt * 8));
    return lift;
  }

  // ---- lo que cuelga: cada tramo persigue su sitio con inercia
  const chains = [
    {
      n: ['cola0', 'cola1', 'cola2', 'cola3', 'cola4', 'cola5', 'cola6'],
      k: 60,
      z: 7,
      g: 5,
      tip: V(0, -0.1, -0.17),
      floor: 0.1,
    },
    { n: ['del0', 'del1'], k: 70, z: 6, g: 12, tip: V(0, -0.27, 0.02), limit: 0.5 },
    { n: ['faR'], k: 60, z: 5.5, g: 12, tip: V(-0.03, -0.42, 0.03), limit: 0.6 },
    { n: ['faL'], k: 60, z: 5.5, g: 12, tip: V(0.03, -0.42, 0.03), limit: 0.6 },
    { n: ['nemR'], k: 130, z: 10, g: 4, tip: V(0, -0.2, 0.03), limit: 0.25 },
    { n: ['nemL'], k: 130, z: 10, g: 4, tip: V(0, -0.2, 0.03), limit: 0.25 },
    ...extra,
  ].map((o) => ({
    ...o,
    b: o.n
      .filter((n) => B[n])
      .map((n, i, l) => ({
        b: B[n],
        tip: i < l.length - 1 ? rest[l[i + 1]].clone() : o.tip,
        p: V(),
        v: V(),
        on: false,
      })),
  }));
  const wag = { a: 0, v: 0 };
  /** huesos sueltos en el mundo: { nombre: { p, q } } */
  const pins = {};
  const qg = new THREE.Quaternion();
  const down = V(0, -1, 0);
  // al girar rápido la cola se tiende hacia fuera
  let whirl = 0;
  let lastRy = null;

  function hang(dt) {
    const h = Math.min(dt, 1 / 30);
    root.updateWorldMatrix(true, true);

    for (const o of chains) {
      let i = 0;

      for (const q of o.b) {
        const { b: bone } = q;
        bone.quaternion.identity();

        if (o.floor) {
          // la cola ondula sola y da el latigazo que se le pida
          const w = Math.sin(life * 1.5 - i * 0.7) * (0.06 + 0.02 * i) + wag.a * (0.2 + 0.05 * i);
          bone.quaternion.setFromEuler(
            E.set(i ? 0.02 + whirl * 0.13 : 0.1 + whirl * 0.42, w * (1 - whirl * 0.7), 0),
          );
        }

        bone.updateWorldMatrix(false, false);
        d.copy(q.tip).applyMatrix4(bone.matrixWorld);

        if (o.plumb) {
          bone.getWorldPosition(d);
          d.y -= q.tip.length() * S;
        }

        if (!q.on || q.p.distanceToSquared(d) > 9) {
          q.p.copy(d);
          q.v.set(0, 0, 0);
          q.on = true;
        }

        const l = q.tip.length() * S;
        const pull = o.floor ? whirl : 0;
        q.v.addScaledVector(a.subVectors(d, q.p), o.k * (1 + pull * 3) * h);
        q.v.y -= o.g * (1 - pull) * h;
        q.v.multiplyScalar(Math.exp(-o.z * h));
        q.p.addScaledVector(q.v, h);
        q.p.lerp(d, pull * 0.75);
        bone.getWorldPosition(b);
        a.subVectors(q.p, b).setLength(l);

        // ni más lejos de lo que cede ni por debajo del suelo
        if (o.limit) {
          c.subVectors(d, b);
          const an = c.angleTo(a);

          if (an > o.limit) {
            a.lerp(c, 1 - o.limit / an).setLength(l);
          }
        }

        q.p.copy(b).add(a);

        if (o.floor && q.p.y < o.floor * S * 0.6 && b.y > 0) {
          q.p.y = o.floor * S * 0.6;
          q.v.y = Math.max(0, q.v.y);
          a.subVectors(q.p, b);
        }

        bone.parent.getWorldQuaternion(Q1).invert();
        a.applyQuaternion(Q1).normalize();
        c.copy(q.tip).normalize();
        Q2.setFromUnitVectors(c, a);
        bone.quaternion.copy(Q2);

        if (o.plumb) {
          // pende a plomo y conserva la cara al frente, gire como gire la mano
          a.subVectors(q.p, b).normalize();
          root.getWorldQuaternion(qg);
          Q2.setFromUnitVectors(down, a).multiply(qg);
          Q2.multiply(Q3.setFromAxisAngle(yy.set(0, 1, 0), o.turn || 0));
          bone.quaternion.copy(Q1).multiply(Q2);
        }

        bone.updateWorldMatrix(false, false);
        i++;
      }
    }
  }

  /** lo que se soltó de la mano y anda por la sala */
  function unpin() {
    for (const n in pins) {
      const bone = B[n];
      const o = pins[n];

      if (!o) {
        bone.position.copy(rest[n]);
        delete pins[n];
        continue;
      }

      bone.parent.updateWorldMatrix(true, false);
      M1.copy(bone.parent.matrixWorld).invert();
      bone.position.copy(o.p).applyMatrix4(M1);
      bone.parent.getWorldQuaternion(Q1).invert();
      bone.quaternion.copy(Q1).multiply(o.q);
    }
  }

  /** el arma en el aire: tumbada y dando vueltas */
  function throwArm() {
    const w = B.arma;

    if (!flying) {
      w.position.copy(rest.arma);
      w.quaternion.identity();
      return;
    }

    w.parent.updateWorldMatrix(true, false);
    M1.copy(w.parent.matrixWorld).invert();
    w.position.copy(flying.p).applyMatrix4(M1);
    M2.makeBasis(
      a.set(Math.cos(flying.spin), 0, -Math.sin(flying.spin)),
      b.set(0, 1, 0),
      c.set(Math.sin(flying.spin), 0, Math.cos(flying.spin)),
    );
    Q1.setFromRotationMatrix(M2);
    // el filo queda en el plano del giro
    Q1.multiply(
      Q2.setFromAxisAngle(c.set(0, 0, 1), Math.PI / 2 - Math.atan2(edge0.y, edge0.x) - Math.PI / 2),
    );
    w.parent.getWorldQuaternion(Q3).invert();
    w.quaternion.copy(Q3.multiply(Q1));
  }

  // ---- cinemática inversa
  const goal = V();
  const J = V();
  const pole = V();

  function reach(l, pBase, qBase, inv, baseRest, pol) {
    J.subVectors(at0[l.up], baseRest).applyQuaternion(qBase).add(pBase);
    d.subVectors(goal, J);
    const D = clamp(d.length(), Math.abs(l.l1 - l.l2) + 0.02, (l.l1 + l.l2) * 0.996);
    d.normalize();
    goal.copy(J).addScaledVector(d, D);
    const k = (l.l1 * l.l1 + D * D - l.l2 * l.l2) / (2 * D);
    const h = Math.sqrt(Math.max(0, l.l1 * l.l1 - k * k));
    pole.copy(pol).addScaledVector(d, -pol.dot(d));

    if (pole.lengthSq() < 1e-5) {
      pole.set(0, 0, -1).addScaledVector(d, d.z);
    }

    pole.normalize();
    const kn = xz.copy(J).addScaledVector(d, k).addScaledVector(pole, h);
    const p2 = yy.copy(pole);
    const g2 = zz.copy(goal);
    const kx = kn.x;
    const ky = kn.y;
    const kz = kn.z;
    M2.multiplyMatrices(frame(M1, V(kx - J.x, ky - J.y, kz - J.z), p2), l.r1);
    l.q1.setFromRotationMatrix(M2);
    M2.multiplyMatrices(frame(M1, V(g2.x - kx, g2.y - ky, g2.z - kz), p2), l.r2);
    l.q2.setFromRotationMatrix(M2);
    B[l.up].quaternion.copy(inv).multiply(l.q1);
    B[l.low].quaternion.copy(Q1.copy(l.q1).invert()).multiply(l.q2);
    l.at.copy(goal);
  }

  /** orienta la mano y reparte la torsión con el antebrazo */
  function wrist(s, l, q) {
    const local = Q1.copy(l.q2).invert().multiply(q);
    // nunca más de lo que da una muñeca
    const an = 2 * Math.acos(clamp(Math.abs(local.w), 0, 1));

    if (an > 1.35) {
      local.slerp(Q2.identity(), 1 - 1.35 / an);
    }

    B['ha' + s].quaternion.copy(local);
    const ax = c.copy(rest['ha' + s]).normalize();
    const dot = local.x * ax.x + local.y * ax.y + local.z * ax.z;
    Q3.set(ax.x * dot, ax.y * dot, ax.z * dot, local.w).normalize();
    B['fw' + s].quaternion.copy(Q2.identity()).slerp(Q3, 0.5);
  }

  const pH = V();
  const qH = new THREE.Quaternion();
  const qS = new THREE.Quaternion();
  const qC = new THREE.Quaternion();
  const pC = V();
  const inv = new THREE.Quaternion();
  const rot = (x, y, z) => new THREE.Quaternion().setFromEuler(E.set(x, y, z, 'YXZ'));
  const G = V();
  const qL = new THREE.Quaternion();

  const curl = (s, k) => {
    const g = s === 'R' ? 1 : -1;

    for (const f of 'imrp') {
      const e = f === 'i' ? 0 : f === 'm' ? 0.03 : f === 'r' ? 0.07 : 0.12;

      for (let j = 1; j < 4; j++) {
        B[f + j + s].quaternion.setFromEuler(
          E.set(
            0,
            0,
            g * (k > 0 ? k * ([0, 1.15, 1.3, 0.9][j] + e) : k * (j === 1 ? 0.35 : -0.5)),
            'XYZ',
          ),
        );
      }
    }

    B['t1' + s].quaternion.setFromEuler(E.set(0.35 * Math.max(0, k), 0, g * 0.45 * k, 'XYZ'));
    B['t2' + s].quaternion.setFromEuler(E.set(0, 0, g * 0.5 * Math.max(0, k), 'XYZ'));
    B['t3' + s].quaternion.setFromEuler(E.set(0, 0, g * 0.5 * Math.max(0, k), 'XYZ'));
  };

  function apply(W, lift) {
    const p = cur;
    const br = Math.sin(life * 1.6);
    // la cadera baja lo justo para que las dos piernas lleguen
    const cs = Math.cos(-W.ry);
    const sn = Math.sin(-W.ry);
    const lg = L.fr.l1 + L.fr.l2;
    pH.set(p.hx + sway, at0.hips.y + p.hy + br * 0.006 - bob * 0.035 + lift * 0.012, p.hz);
    const T = [];

    for (const f of feet) {
      const x = f.p.x - W.pos.x;
      const z = f.p.z - W.pos.z;
      const g = V(
        (x * cs + z * sn) / S,
        (f.y - W.air) / S + p[f.k + 'y'] + at0.ftR.y,
        (-x * sn + z * cs) / S,
      );

      if (W.air > 0.12 || W.air < -0.4) {
        g.set(p[f.k + 'x'], p[f.k + 'y'] + at0.ftR.y, p[f.k + 'z']);
      }

      const hx = pH.x + (f.k === 'fr' ? at0.ulR.x : at0.ulL.x);
      const h2 = (g.x - hx) ** 2 + (g.z - pH.z) ** 2;
      const top =
        g.y + Math.sqrt(Math.max(0.02, (lg * 0.985) ** 2 - h2)) + (at0.hips.y - at0.ulR.y);

      if (f.t >= 1 || f.t < 0.15) {
        pH.y = Math.min(pH.y, top);
      }

      T.push(g);
    }

    hipY += (pH.y - hipY) * 0.5;
    pH.y = Math.min(pH.y, hipY);
    qH.copy(rot(p.hp + kick.p * 0.3, p.hw, p.hr - sway * 0.8));
    B.hips.position.copy(pH);
    B.hips.quaternion.copy(qH);
    const s1 = rot(p.sp + br * 0.012 + kick.p * 0.5, p.sw + kick.w * 0.4, p.sr + sway * 0.7);
    const s2 = rot(p.cp - br * 0.02 + kick.p * 0.6, p.cw + kick.w * 0.6, p.cr + sway * 0.6);
    B.spine.quaternion.copy(s1);
    B.chest.quaternion.copy(s2);
    qS.copy(qH).multiply(s1);
    qC.copy(qS).multiply(s2);
    pC.copy(rest.spine).applyQuaternion(qH).add(pH);
    pC.add(a.copy(rest.chest).applyQuaternion(qS));
    B.neck.quaternion.copy(rot(p.np - kick.p * 0.5, p.nw + look * 0.45, p.nr));
    B.head.quaternion.copy(rot(p.ep - kick.p * 0.4, p.ew + look * 0.55, p.er));
    B.jaw.quaternion.setFromEuler(E.set(p.jaw + 0.015 * br, 0, 0, 'XYZ'));

    // piernas
    inv.copy(qH).invert();

    feet.forEach((f, i) => {
      const l = L[f.k];
      const y = f.a - W.ry;
      goal.copy(T[i]);
      const s = f.k === 'fr' ? -1 : 1;
      pole.set(Math.sin(y) * 0.8 + s * 0.12, 0, Math.cos(y));
      reach(l, pH, qH, inv, at0.hips, pole.clone());
      Q2.setFromEuler(E.set(f.pitch + p[f.k + 'p'], y, 0, 'YXZ'));
      B[l.end].quaternion.copy(Q1.copy(l.q2).invert()).multiply(Q2);
    });

    // hombros: suben con el brazo
    for (const s of ['R', 'L']) {
      const k = s === 'R' ? 'mr' : 'ml';
      const up = clamp((p[k + 'y'] - 1.45) * 0.55, 0, 0.42) + p.hom * 0.25 + br * 0.012;
      const fw = clamp(p[k + 'z'] * 0.35, -0.2, 0.3);
      const g = s === 'R' ? -1 : 1;
      B['sh' + s].quaternion.copy(rot(0, -g * fw, g * up));
    }

    const arm = (s, k, tx, ty, tz, el) => {
      const g = s === 'R' ? -1 : 1;
      const qs = B['sh' + s].quaternion;
      const base = G.copy(rest['sh' + s])
        .applyQuaternion(qC)
        .add(pC);
      const q = Q3.copy(qC).multiply(qs).clone();
      goal.set(tx, ty, tz);
      const e = clamp(el, -0.4, 1.4);
      reach(
        L[k],
        base.clone(),
        q,
        q.clone().invert(),
        at0['sh' + s],
        V(g * (0.35 + e * 0.75), -1 + e * 1.15, -0.75).applyQuaternion(qH),
      );
    };

    // la mano del arma va donde dice la pose; el asta, donde apunta
    arm('R', 'mr', p.mrx, p.mry, p.mrz, p.cor);
    wrist('R', L.mr, qR);
    curl('R', 1);

    // la izquierda va suelta o agarra el asta
    const w = smooth(clamp(p.dos, 0, 1));
    a.set(p.mlx, p.mly, p.mlz);

    if (w > 0.001) {
      const sh = b.set(0, 0, 1).applyQuaternion(qR);
      const h = c.subVectors(at0.arma, at0.haR).applyQuaternion(qR).add(L.mr.at);
      h.addScaledVector(sh, p.asta);
      // de la palma izquierda a su muñeca
      const ed = d.subVectors(at0.m1R, at0.haR).normalize().applyQuaternion(qR);
      M1.multiplyMatrices(grip(M2, sh.clone(), ed.clone().negate()).clone(), grip0.L);
      qL.setFromRotationMatrix(M1);
      h.sub(
        yy
          .subVectors(at0.arma, at0.haR)
          .multiply(b.set(-1, 1, 1))
          .applyQuaternion(qL),
      );
      a.lerp(h, w);
    }

    arm('L', 'ml', a.x, a.y, a.z, p.col);
    Q2.copy(L.ml.q2).multiply(rot(0, 0, -p.bl));

    if (w > 0.001) {
      Q2.slerp(qL, w);
    }

    wrist('L', L.ml, Q2.clone());
    curl('L', lerp(p.gl, 1, w));
  }

  let look = 0;
  let hipY = 1.1;

  /** curva continua por todas las llaves, como un «auto-clamped»: se frena solo donde cambia de dirección */
  function sample(F, k, t) {
    const n = F.length;
    let i = 0;

    while (i < n && t >= F[i][0]) {
      i++;
    }

    const val = (j) => (j < 0 ? from[k] : (F[Math.min(j, n - 1)][1][k] ?? GUARD[k]));
    const tim = (j) => (j < 0 ? 0 : F[Math.min(j, n - 1)][0]);

    if (i >= n) {
      return val(n - 1);
    }

    const t0 = tim(i - 1);
    const t1 = tim(i);
    const v0 = val(i - 1);
    const v1 = val(i);
    const dt = Math.max(1e-3, t1 - t0);
    const slope = (j) => {
      if (j < 0 || j >= n - 1) {
        return 0;
      }

      const l = val(j) - val(j - 1);
      const r = val(j + 1) - val(j);

      if (l * r <= 0) {
        return 0;
      }

      const tl = Math.max(1e-3, tim(j) - tim(j - 1));
      const tr = Math.max(1e-3, tim(j + 1) - tim(j));
      // media armónica: nunca se pasa de la llave
      return (2 * (l / tl) * (r / tr)) / (l / tl + r / tr);
    };
    let u = clamp((t - t0) / dt, 0, 1);
    const ease = F[i][2];

    if (ease === 'in') {
      u = u ** 1.9;
    } else if (ease === 'out') {
      u = 1 - (1 - u) ** 2.2;
    }

    const m0 = ease ? 0 : slope(i - 1) * dt;
    const m1 = ease === 'in' ? 0 : slope(i) * dt;
    const u2 = u * u;
    const u3 = u2 * u;

    if (ease) {
      return v0 + (v1 - v0) * u;
    }

    return (
      (2 * u3 - 3 * u2 + 1) * v0 + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * v1 + (u3 - u2) * m1
    );
  }

  function sampleQ(F, t, out) {
    const n = F.length;
    let i = 0;

    while (i < n && t >= F[i][0]) {
      i++;
    }

    if (i >= n) {
      return out.copy(F[n - 1][3]);
    }

    const q0 = i ? F[i - 1][3] : qFrom;
    const t0 = i ? F[i - 1][0] : 0;
    let u = clamp((t - t0) / Math.max(1e-3, F[i][0] - t0), 0, 1);
    u = F[i][2] === 'in' ? u ** 1.9 : F[i][2] === 'out' ? 1 - (1 - u) ** 2.2 : smooth(u);
    return out.copy(q0).slerp(F[i][3], u);
  }

  const loco = { ...GUARD };
  let mood = null;

  return {
    group,
    model,
    cur,
    at: (n, out) => B[n].getWorldPosition(out),
    /** un punto del arma en el mundo: `z` a lo largo del asta y `f` hacia el filo */
    blade(out, z, f = 0) {
      return B.arma.localToWorld(out.copy(edge0).multiplyScalar(f).setZ(z));
    },
    /** deja un hueso en un punto del mundo ({ p, q }); null lo devuelve a su sitio */
    pin(n, o) {
      pins[n] = o;
    },
    chains,
    /** suelta el arma y la hace girar en `p`; null la devuelve a la mano */
    fly(p, spin = 0) {
      flying = p ? { p, spin } : null;
    },
    /** `frames`: [[t, pose, curva], …]; `hold` sostiene la última hasta el siguiente guion */
    play(frames, { hold = false } = {}) {
      Object.assign(from, cur);
      qFrom.copy(qR);
      act = { F: frames.map((f) => [f[0], f[1], f[2], toQ(f[1])]), t: 0, hold };
    },
    stop(t = 0.3) {
      act = null;
      fade = 0;
      fadeT = t;
      Object.assign(from, cur);
      qFrom.copy(qR);
    },
    /** postura a la que vuelve cuando no hace nada (cambia con la fase) */
    mood(p) {
      mood = p;
    },
    get busy() {
      return !!act;
    },
    /** el cuerpo acusa un golpe: `p` hacia atrás, `w` de lado */
    jolt(p, w = 0) {
      kick.v -= p;
      kick.wv += w;
    },
    lash(v) {
      wag.v += v;
    },
    /** `W`: {pos, ry, air, look, camera} del mundo */
    update(dt, W) {
      life += dt;

      if (known && dt > 0) {
        a.subVectors(W.pos, last).setY(0).divideScalar(Math.max(dt, 1e-4));
        vel.lerp(a.clampLength(0, 14), 1 - Math.exp(-dt * 14));
      }

      last.copy(W.pos);
      known = true;
      const v = vel.length();

      // andar: se inclina hacia donde va y balancea el arma
      const run = clamp((v - 3) / 4, 0, 1);
      const amp = clamp(v / 2.5, 0, 1);
      const st = feet[0].t < 1 ? 1 : feet[1].t < 1 ? -1 : 0;
      Object.assign(loco, GUARD, mood);
      loco.hy -= 0.03 * run;
      loco.hp += amp * 0.05 + run * 0.12;
      loco.sp += run * 0.1;
      loco.ep -= run * 0.16;
      loco.cw += st * amp * 0.12;
      loco.hw -= st * amp * 0.1;
      loco.mlz += -st * amp * 0.16;
      loco.mrz += st * amp * 0.12;
      loco.frx *= 1 - amp * 0.35;
      loco.flx *= 1 - amp * 0.35;
      loco.frz *= 1 - amp;
      loco.flz *= 1 - amp;
      loco.fra *= 1 - amp * 0.6;
      const idle = 1 - amp;
      loco.hx += Math.sin(life * 0.55) * 0.028 * idle;
      loco.hw += Math.sin(life * 0.41) * 0.05 * idle;
      loco.nr += Math.sin(life * 0.7) * 0.04 * idle;
      loco.mly += Math.sin(life * 1.1) * 0.02;
      loco.mry += Math.sin(life * 0.9 + 1) * 0.012;
      loco.jaw += 0.03 + 0.03 * Math.sin(life * 1.6);

      if (act) {
        act.t += dt;
        const end = act.F[act.F.length - 1][0];

        for (const k of KEYS) {
          cur[k] = sample(act.F, k, act.t + LEAD[k]);
        }

        sampleQ(act.F, act.t, qR);

        if (act.t > end) {
          // una pose sostenida sigue viva: respira y carga el peso
          const w = Math.min(1, (act.t - end) * 2);
          cur.hy += Math.sin(life * 1.8) * 0.008 * w;
          cur.cp += Math.sin(life * 1.8 + 0.6) * 0.02 * w;
          cur.mly += Math.sin(life * 1.4) * 0.015 * w;
          cur.jaw += Math.sin(life * 2.4) * 0.03 * w;

          if (!act.hold && act.t > end + 0.05) {
            this.stop(0.35);
          }
        }
      } else {
        fade = Math.min(1, fade + dt / fadeT);
        const k = smooth(fade);

        for (const q of KEYS) {
          cur[q] =
            fade < 1
              ? from[q] + (loco[q] - from[q]) * k
              : cur[q] + (loco[q] - cur[q]) * (1 - Math.exp(-dt * 9));
        }

        const g = mood?.asta_ ? toQ(mood) : qGuard;

        if (fade < 1) {
          qR.copy(qFrom).slerp(g, k);
        } else {
          qR.slerp(g, 1 - Math.exp(-dt * 7));
        }
      }

      look += (clamp(W.look || 0, -0.95, 0.95) - look) * (1 - Math.exp(-dt * 5));
      // muelles del impacto y de la cola
      kick.v += (-kick.p * 130 - kick.v * 13) * dt;
      kick.p = clamp(kick.p + kick.v * dt, -0.6, 0.6);
      kick.wv += (-kick.w * 130 - kick.wv * 13) * dt;
      kick.w = clamp(kick.w + kick.wv * dt, -0.6, 0.6);
      wag.v += (-wag.a * 22 - wag.v * 4.5) * dt;
      wag.a = clamp(wag.a + wag.v * dt, -1.6, 1.6);
      if (dt > 0) {
        const r = lastRy === null ? 0 : W.ry - lastRy;
        const spin = Math.abs(Math.atan2(Math.sin(r), Math.cos(r))) / dt;
        whirl += (clamp((spin - 5) / 7, 0, 1) - whirl) * (1 - Math.exp(-dt * (spin > 5 ? 26 : 5)));
      }

      lastRy = W.ry;
      apply(W, plant(dt, W));
      after?.(dt, B, cur, W);
      hang(dt);
      unpin();
      throwArm();
      model.frame(dt, W.camera);
    },
  };
}
