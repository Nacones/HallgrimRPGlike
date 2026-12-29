// Cuerpo de una Anomalía bípeda: poses en metros (dónde va cada mano y cada pie) y cinemática inversa que dobla codos y rodillas.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const Y = V(0, 1, 0);
const a = V();
const b = V();
const c = V();
const d = V();
const M1 = new THREE.Matrix4();
const M2 = new THREE.Matrix4();
const E = new THREE.Euler();
const Q1 = new THREE.Quaternion();
const Q2 = new THREE.Quaternion();
const clamp = THREE.MathUtils.clamp;
const smooth = (k) => k * k * (3 - 2 * k);

export const EASE = {
  /** llega y se asienta */ out: (k) => 1 - (1 - k) ** 3,
  /** carga y suelta */ in: (k) => k * k * k,
  soft: smooth,
  /** latigazo con un pequeño rebote */ snap: (k) => 1 + 2.1 * (k - 1) ** 3 + 1.1 * (k - 1) ** 2,
};

/** ejes de un hueso: `y` a lo largo, `z` hacia donde dobla */
function frame(m, dir, pole) {
  const y = a.copy(dir).normalize();
  const x = b.crossVectors(y, pole).normalize();
  const z = c.crossVectors(x, y);
  return m.makeBasis(x, y, z);
}

/** pose neutra: agazapado sobre los nudillos */
export const CROUCH = {
  hy: -0.2,
  hz: -0.12,
  hx: 0,
  hp: 0.34,
  hw: 0,
  hr: 0,
  tp: 0.62,
  tw: 0,
  tr: 0,
  np: -0.66,
  nw: 0,
  nr: 0,
  jaw: 0.05,
  frx: -0.52,
  fry: 0.14,
  frz: -0.18,
  flx: 0.52,
  fly: 0.14,
  flz: 0.08,
  mrx: -0.86,
  mry: 0.44,
  mrz: 0.98,
  mlx: 0.86,
  mly: 0.44,
  mlz: 0.86,
  /** giro de cada mano: 0 cuelga, 1 apoya los nudillos, -1 garra abierta hacia delante */
  gr: 0.5,
  gl: 0.5,
};
const KEYS = Object.keys(CROUCH);

/** `floor(p)`: altura del suelo bajo un punto, para la cadena */
export function createBody(model, scale = 1, { floor: ground = () => 0, arm = 1 } = {}) {
  const { root, bones: B, rest } = model;
  const wrap = new THREE.Group();
  wrap.add(root);
  root.scale.setScalar(scale);
  const cur = { ...CROUCH };
  const from = { ...CROUCH };
  const loco = { ...CROUCH };
  let act = null;
  let mix = 0;
  let gait = 0;
  let life = Math.random() * 9;

  const limb = (up, low, end, pole) => {
    const l1 = rest[low].length();
    const l2 = rest[end].length();
    return {
      up,
      low,
      end,
      l1,
      l2,
      pole,
      // en reposo cada tramo se mide en ejes del modelo, sin giros
      r1: new THREE.Matrix4().copy(frame(M1, rest[low], pole)).invert(),
      r2: new THREE.Matrix4().copy(frame(M1, rest[end], pole)).invert(),
      q1: new THREE.Quaternion(),
      q2: new THREE.Quaternion(),
      at: V(),
    };
  };

  const L = {
    fr: limb('thR', 'knR', 'anR', V(-0.12, 0, 1)),
    fl: limb('thL', 'knL', 'anL', V(0.12, 0, 1)),
    mr: limb('uaR', 'laR', 'haR', V(-0.75, 0.1, -1)),
    ml: limb('uaL', 'laL', 'haL', V(0.75, 0.1, -1)),
  };
  // brazos más grandes que el cuerpo: crecen enteros, y con ellos hasta dónde llegan
  if (arm !== 1) {
    for (const l of [L.mr, L.ml]) {
      l.l1 *= arm;
      l.l2 *= arm;
      B[l.up].scale.setScalar(arm);
    }
  }

  const pH = V();
  const qH = new THREE.Quaternion();
  const pT = V();
  const qT = new THREE.Quaternion();
  const goal = V();
  const S = V();

  /** dobla un miembro para que su extremo llegue a `goal` (en ejes del modelo) */
  function reach(l, pBase, qBase, inv) {
    S.copy(rest[l.up]).applyQuaternion(qBase).add(pBase);
    d.subVectors(goal, S);
    const D = clamp(d.length(), Math.abs(l.l1 - l.l2) + 0.02, (l.l1 + l.l2) * 0.997);
    d.normalize();
    goal.copy(S).addScaledVector(d, D);
    const k = (l.l1 * l.l1 + D * D - l.l2 * l.l2) / (2 * D);
    const h = Math.sqrt(Math.max(0, l.l1 * l.l1 - k * k));
    // el codo se abre hacia el polo, quitándole lo que va a lo largo
    const pole = V().copy(l.pole).addScaledVector(d, -l.pole.dot(d));
    // si el brazo apunta casi hacia el polo, manda el codo de antes: así no salta al otro lado
    const weak = Math.max(0, 0.45 - pole.length());

    if (l.bend && weak > 0) {
      pole.addScaledVector(l.bend.addScaledVector(d, -l.bend.dot(d)).normalize(), weak * 4);
    }

    pole.normalize();

    // y nunca gira más deprisa de lo que giraría un hombro
    if (l.bend && step > 0) {
      l.bend.addScaledVector(d, -l.bend.dot(d)).normalize();
      const angle = l.bend.angleTo(pole);
      const most = step * 11;

      if (angle > most) {
        const side = Math.sign(V().crossVectors(l.bend, pole).dot(d)) || 1;
        pole.copy(l.bend).applyAxisAngle(d, side * most);
      }
    }

    l.bend = (l.bend || V()).copy(pole);
    const kn = V().copy(S).addScaledVector(d, k).addScaledVector(pole, h);
    M2.multiplyMatrices(frame(M1, V().subVectors(kn, S), pole), l.r1);
    l.q1.setFromRotationMatrix(M2);
    M2.multiplyMatrices(frame(M1, V().subVectors(goal, kn), pole), l.r2);
    l.q2.setFromRotationMatrix(M2);
    B[l.up].quaternion.copy(inv).multiply(l.q1);
    B[l.low].quaternion.copy(Q1.copy(l.q1).invert()).multiply(l.q2);
    l.at.copy(goal);
  }

  /** gira el extremo a un ángulo fijo respecto al modelo */
  const settle = (l, x, y = 0, z = 0) => {
    B[l.end].quaternion.copy(Q1.copy(l.q2).invert()).multiply(Q2.setFromEuler(E.set(x, y, z)));
  };

  // cadena con bola: puntos sueltos que caen y se arrastran
  const links = ['mang0', 'mang1', 'mang2', 'mang3', 'bola'].filter((n) => B[n]);
  const pts = links.map(() => ({ p: V(), o: V() }));
  let loose = false;
  let fling = null;
  let grip = 0; // cuánto manda el brazo sobre la bola: entra y sale poco a poco
  const taut = links.map(() => 1); // eslabones estirados por el tirón, que se recogen al soltar

  function chain(dt) {
    if (!links.length) {
      return;
    }

    root.updateWorldMatrix(true, true);
    B[links[0]].getWorldPosition(pts[0].p);

    if (!loose) {
      loose = true;

      for (let i = 1; i < pts.length; i++) {
        pts[i].p.copy(pts[i - 1].p).addScaledVector(Y, -rest[links[i]].length() * scale);
        pts[i].o.copy(pts[i].p);
      }
    }

    const h = Math.min(dt, 0.033);

    for (let i = 1; i < pts.length; i++) {
      const q = pts[i];
      a.subVectors(q.p, q.o);
      q.o.copy(q.p);
      const floor = ground(q.p) + (i === pts.length - 1 ? 0.16 * scale : 0.05);
      q.p.addScaledVector(a, q.p.y <= floor + 0.01 ? 0.86 : 0.985);
      q.p.y -= 14 * h * h;
    }

    // lanzada: la bola va a un punto y los eslabones la siguen
    if (fling) {
      const q = pts[pts.length - 1];
      fling.t += dt;
      grip = Math.min(1, grip + dt / 0.35);

      if (fling.d > 0) {
        // sale con el tirón del brazo y cae cada vez más rápido
        const u = Math.min(1, fling.t / fling.d);
        q.p.lerpVectors(fling.a, fling.b, u ** 1.6);
        q.p.y += Math.sin(u * Math.PI) * 0.18 * fling.a.distanceTo(fling.b);
      } else {
        // guiada: primero hay que levantarla del suelo; ya lanzada, va donde la llevan
        q.p.lerp(fling.b, 1 - Math.exp(-dt * (3 + 60 * grip * grip)));
      }

      q.o.copy(q.p);
      const n = pts.length - 1;
      let long = 0;

      for (let i = 1; i <= n; i++) {
        long += rest[links[i]].length() * scale;
      }

      // lo que sobra de cadena cuelga
      const sag = Math.max(0, long - pts[0].p.distanceTo(q.p)) * 0.4;

      for (let i = 1; i < n; i++) {
        b.lerpVectors(pts[0].p, q.p, i / n);
        b.y -= Math.sin((i / n) * Math.PI) * sag;
        pts[i].p.lerp(b, 1 - Math.exp(-dt * (6 + 90 * grip * grip)));
        pts[i].o.copy(pts[i].p);
      }
    }

    if (!fling) {
      grip = Math.max(0, grip - dt / 0.5);

      for (let i = 1; i < pts.length; i++) {
        taut[i] += (1 - taut[i]) * (1 - Math.exp(-dt * 6));
      }
    }

    for (let n = 0; n < 5 && !fling; n++) {
      for (let i = 1; i < pts.length; i++) {
        const l = rest[links[i]].length() * scale * taut[i];
        a.subVectors(pts[i].p, pts[i - 1].p);
        const e = a.length() || 1e-4;
        const k = (e - l) / e;

        if (i === 1) {
          pts[i].p.addScaledVector(a, -k);
        } else {
          const w = i === pts.length - 1 ? 0.25 : 0.5;
          pts[i].p.addScaledVector(a, -k * w);
          pts[i - 1].p.addScaledVector(a, k * (1 - w));
        }

        pts[i].p.y = Math.max(
          pts[i].p.y,
          ground(pts[i].p) + (i === pts.length - 1 ? 0.16 * scale : 0.05),
        );
      }
    }

    for (let i = 0; i < links.length - 1; i++) {
      const bone = B[links[i]];
      bone.parent.getWorldQuaternion(Q1);
      a.subVectors(pts[i + 1].p, pts[i].p);
      const far = a.length() / (rest[links[i + 1]].length() * scale);
      a.applyQuaternion(Q1.invert()).normalize();
      b.copy(rest[links[i + 1]]).normalize();
      bone.quaternion.setFromUnitVectors(b, a);
      B[links[i + 1]].position.copy(rest[links[i + 1]]).multiplyScalar(fling ? far : taut[i + 1]);

      if (fling) {
        taut[i + 1] = far;
      }
      bone.updateWorldMatrix(false, false);
    }
  }

  const fingers = { R: [0.5, 0.5, 0.5, 0.5], L: [0.5, 0.5, 0.5, 0.5] };
  let step = 0.016;
  const shards = Object.keys(B).filter((n) => /^esq/.test(n));

  /** paso: las cuatro extremidades se plantan y empujan; al galope van por pares */
  function walk(dt, v, turn) {
    const s = Math.abs(v) / scale;
    const run = clamp((s - 2.2) / 2.6, 0, 1);
    const T = THREE.MathUtils.lerp(1.35, 0.56, clamp(s / 6, 0, 1));
    const st = THREE.MathUtils.lerp(0.62, 0.4, run);
    const amp = clamp(s / 0.7 + Math.abs(turn) * 0.5, 0, 1);
    gait = (gait + (dt / T) * Math.sign(v || 1) + 1) % 1;
    life += dt;
    const br = Math.sin(life * 1.7);
    Object.assign(loco, CROUCH);
    const w = gait * Math.PI * 2;
    loco.hy += 0.018 * br + amp * (Math.abs(Math.sin(w)) * 0.05 - 0.02) * (1 - run);
    loco.tp += 0.02 * br;
    loco.np += 0.05 * Math.sin(life * 0.9);
    loco.nw += 0.12 * Math.sin(life * 0.63) * (1 - amp * 0.6);
    loco.jaw += 0.05 + 0.05 * Math.sin(life * 2.3);
    // galope: el lomo se arquea y se estira
    const g = run * amp;
    loco.hp += g * 0.24 * Math.sin(w + 0.7);
    loco.tp -= g * 0.2 * Math.sin(w + 0.7);
    loco.hy += g * (0.13 * Math.sin(w - 0.6) + 0.02);
    loco.np -= g * 0.1 * Math.sin(w);
    loco.tr += amp * (1 - run) * 0.07 * Math.sin(w);
    loco.hr -= amp * (1 - run) * 0.05 * Math.sin(w);
    loco.tw += amp * (1 - run) * 0.09 * Math.sin(w) + turn * 0.12;
    const stride = (T * st * s) / 2;

    for (const [k, ph, gr] of [
      ['mr', 0, 'gr'],
      ['fl', THREE.MathUtils.lerp(0.08, 0.52, run), null],
      ['ml', THREE.MathUtils.lerp(0.5, 0.12, run), 'gl'],
      ['fr', THREE.MathUtils.lerp(0.58, 0.64, run), null],
    ]) {
      const q = (gait + ph) % 1;
      let z;
      let y = 0;

      if (q < st) {
        z = 1 - (2 * q) / st;
      } else {
        const u = (q - st) / (1 - st);
        z = -1 + 2 * smooth(u);
        y = Math.sin(u * Math.PI) ** 1.2;
      }

      loco[k + 'z'] += z * stride * amp;
      loco[k + 'y'] += y * (gr ? 0.24 + run * 0.16 : 0.17 + run * 0.12) * amp;

      if (gr) {
        loco[gr] -= y * 0.7 * amp;
      }
    }
  }

  function apply() {
    const p = cur;
    pH.set(p.hx, rest.hips.y + p.hy, p.hz);
    qH.setFromEuler(E.set(p.hp, p.hw, p.hr, 'YXZ'));
    E.order = 'XYZ';
    B.hips.position.copy(pH);
    B.hips.quaternion.copy(qH);
    B.torso.quaternion.setFromEuler(E.set(p.tp, p.tw, p.tr));
    pT.copy(rest.torso).applyQuaternion(qH).add(pH);
    qT.copy(qH).multiply(B.torso.quaternion);
    B.head.quaternion.setFromEuler(E.set(p.np, p.nw, p.nr));
    B.jaw.quaternion.setFromEuler(E.set(p.jaw, 0, 0));
    const iH = Q2.copy(qH).invert().clone();
    const iT = Q2.copy(qT).invert().clone();

    for (const k of ['fr', 'fl']) {
      goal.set(p[k + 'x'], p[k + 'y'], p[k + 'z']);
      reach(L[k], pH, qH, iH);
      settle(L[k], clamp((p[k + 'y'] - 0.14) * 1.6, 0, 0.9), k === 'fr' ? -0.18 : 0.18);
    }

    for (const k of ['mr', 'ml']) {
      const s = k === 'mr' ? 1 : -1;
      goal.set(p[k + 'x'], p[k + 'y'], p[k + 'z']);
      reach(L[k], pT, qT, iT);
      const g = p[k === 'mr' ? 'gr' : 'gl'];
      settle(L[k], g > 0 ? g * 0.35 : g * 1.5, s * 0.25, s * g * 0.15);
    }

    // los dedos se cierran al apoyar y se abren en garra; el índice va primero y el resto lo sigue
    for (const s of ['R', 'L']) {
      const to = p[s === 'R' ? 'gr' : 'gl'];

      for (let i = 0; i < 4; i++) {
        const F = fingers[s];
        F[i] += (to - F[i]) * (1 - Math.exp(-step * (13 - i * 2.6)));
        const g = F[i] + 0.05 * Math.sin(life * 1.3 + i * 0.9 + (s === 'R' ? 0 : 2));

        for (let j = 0; j < 3; j++) {
          const f = B[`f${s}${i}${j}`];

          if (f) {
            f.quaternion.setFromEuler(
              E.set(0, 0, (s === 'R' ? 1 : -1) * (g > 0 ? g * 0.35 : g * 0.3)),
            );
          }
        }
      }
    }
  }

  /** esquirlas que giran a su alrededor */
  function drift() {
    for (let i = 0; i < shards.length; i++) {
      const n = shards[i];
      const r = rest[n];
      const w = life * (0.25 + (i % 5) * 0.05) * (i % 2 ? 1 : -1);
      const bone = B[n];
      bone.position.set(
        r.x * Math.cos(w) + r.z * Math.sin(w),
        r.y * 0.72 + 0.1 * Math.sin(life * 1.1 + i * 1.7),
        r.z * Math.cos(w) - r.x * Math.sin(w) + 0.35,
      );
      bone.rotation.set(life * 0.4 + i, life * 0.3 + i * 2, 0);
    }
  }

  return {
    group: wrap,
    cur,
    model,
    /** coloca el cuerpo en una postura exacta, sin paso ni guion */
    pose(p, dt, camera) {
      life += dt;
      step = dt;
      Object.assign(cur, CROUCH, p);
      apply();
      drift();
      chain(dt);
      model.frame(dt, camera);
    },
    /** lanza la bola de la cadena a un punto en `d` segundos; null la suelta */
    ball(p, d = 0) {
      if (!p || !pts.length) {
        fling = null;
        return;
      }

      // si la llevan a otro sitio, vuelve a ganar velocidad en vez de aparecer allí
      const far = pts[pts.length - 1].p.distanceTo(p);

      if (d <= 0 && far > 1.5 * scale) {
        grip = Math.min(grip, 0.25);
      }

      fling = { a: pts[pts.length - 1].p.clone(), b: p.clone(), t: 0, d };
    },
    /** `frames`: [[t, pose, curva], …]; `hold` deja la última pose hasta que se suelte */
    play(frames, { hold = false, blend = 0.22 } = {}) {
      act = { frames, t: 0, i: 0, hold, blend };
      Object.assign(from, cur);
    },
    stop(t = 0.3) {
      if (act) {
        act = null;
      }

      mix = Math.min(mix, 1);
      this.fade = t;
      Object.assign(from, cur);
    },
    get busy() {
      return !!act;
    },
    update(dt, { v = 0, turn = 0, look = 0, camera } = {}) {
      step = dt;
      walk(dt, v, turn);

      if (act) {
        act.t += dt;
        const F = act.frames;

        while (act.i < F.length && act.t >= F[act.i][0]) {
          Object.assign(from, CROUCH, F[act.i][1]);
          act.i++;
        }

        if (act.i < F.length) {
          const t0 = act.i ? F[act.i - 1][0] : 0;
          const [t1, pose, ease] = F[act.i];
          const k = (EASE[ease] || smooth)(clamp((act.t - t0) / Math.max(0.01, t1 - t0), 0, 1));

          for (const q of KEYS) {
            const to = pose[q] ?? CROUCH[q];
            cur[q] = from[q] + (to - from[q]) * k;
          }
        } else if (act.hold) {
          const n = from;
          const br = Math.sin(life * 2.2);

          for (const q of KEYS) {
            cur[q] += (n[q] - cur[q]) * (1 - Math.exp(-dt * 12));
          }

          cur.tp += 0.012 * br;
          cur.jaw += 0.02 * br;
        } else {
          act = null;
          mix = 0;
        }

        mix = 0;
      } else {
        mix = Math.min(1, mix + dt / (this.fade || 0.35));
        const k = 1 - Math.exp(-dt * (6 + 26 * mix * mix));

        for (const q of KEYS) {
          cur[q] += (loco[q] - cur[q]) * k;
        }
      }

      const nw = cur.nw;
      cur.nw = clamp(nw + look, -1.1, 1.1);
      apply();
      cur.nw = nw;

      drift();
      chain(dt);
      model.frame(dt, camera);
    },
    /** dónde está un hueso en el mundo */
    at(n, out) {
      return B[n].getWorldPosition(out);
    },
  };
}
