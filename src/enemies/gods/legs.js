// Patas de un artrópodo: cada una pisa un punto fijo del suelo y solo se levanta cuando el cuerpo se le aleja.
// Andan por grupos alternos, así que siempre hay patas de sobra sosteniendo el peso.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const { clamp } = THREE.MathUtils;
const smooth = (k) => k * k * (3 - 2 * k);
const M1 = new THREE.Matrix4();
const M2 = new THREE.Matrix4();
const I = new THREE.Matrix4();
const Q1 = new THREE.Quaternion();
const Q2 = new THREE.Quaternion();
const a = V();
const b = V();
const c = V();
const d = V();
const k1 = V();
const g1 = V();

function frame(m, dir, pole) {
  const y = a.copy(dir).normalize();
  const x = b.crossVectors(y, pole).normalize();
  const z = c.crossVectors(x, y);
  return m.makeBasis(x, y, z);
}

/**
 * `defs`: [{f, t, tip, group, side}] con los huesos del fémur y la tibia y dónde acaba la pata en ejes de la tibia.
 * `S` pasa metros del modelo a metros de la sala.
 */
export function createLegs(model, defs, S, { onStep = () => {}, reach = 1 } = {}) {
  const { bones: B, rest } = model;
  const up = V(0, 1, 0);
  // dónde nace cada hueso en el modelo en reposo
  const origin = (o) => {
    const p = V();

    for (let q = o; q && rest[q.name]; q = q.parent) {
      p.add(rest[q.name]);
    }

    return p;
  };
  const legs = defs.map((o) => {
    const r1 = rest[o.t].clone();
    const r2 = o.tip.clone();
    const pole = V(o.side * 0.25, 1, 0).normalize();
    return {
      ...o,
      f: B[o.f],
      t: B[o.t],
      l1: r1.length(),
      l2: r2.length(),
      r1: new THREE.Matrix4().copy(frame(M1, r1, pole)).invert(),
      r2: new THREE.Matrix4().copy(frame(M1, r2, pole)).invert(),
      pole,
      home: origin(B[o.f]).add(r1).add(r2),
      p: V(),
      from: V(),
      k: 1,
      T: 0.2,
      y: 0,
      on: false,
    };
  });
  const last = V();
  const vel = V();
  const want = V();
  let known = false;

  return {
    legs,
    /**
     * `W`: {pos, ry} del cuerpo; `hold` de 0 a 1 dice cuánto mandan los pies plantados frente a la postura ya puesta;
     * `spread` abre o cierra el apoyo.
     */
    update(dt, W, { hold = 1, spread = 1, lift = null } = {}) {
      if (known && dt > 0) {
        d.subVectors(W.pos, last).setY(0).divideScalar(dt);
        vel.lerp(d.clampLength(0, 16), 1 - Math.exp(-dt * 16));
      }

      last.copy(W.pos);
      known = true;
      const v = vel.length();
      const cs = Math.cos(W.ry);
      const sn = Math.sin(W.ry);
      const T = clamp(0.24 - v * 0.012, 0.1, 0.24);
      const air = [0, 0];

      for (const l of legs) {
        if (l.k < 1) {
          air[l.group]++;
        }
      }

      for (const l of legs) {
        const x = l.home.x * S * spread;
        const z = l.home.z * S * spread;
        want.set(W.pos.x + x * cs + z * sn, 0, W.pos.z - x * sn + z * cs);

        const far = l.p.distanceTo(want);

        if (!l.on || hold < 0.05 || far > 9) {
          l.p.copy(want);
          l.on = true;
          l.k = 1;
          l.y = 0;
          continue;
        }

        if (l.k < 1) {
          l.k = Math.min(1, l.k + dt / l.T);
          want.addScaledVector(vel, l.T * (1 - l.k) + Math.min(0.12, 0.5 / (v + 1)));
          l.p.lerpVectors(l.from, want, smooth(l.k));
          l.y =
            Math.sin(Math.PI * l.k ** 0.8) * clamp(0.16 + l.from.distanceTo(want) * 0.2, 0.18, 0.7);

          if (l.k === 1) {
            l.y = 0;
            onStep(l.p, v);
          }

          continue;
        }

        const lim =
          clamp(0.22 + v * 0.055, 0.25, 0.8) * reach * (1 + 0.25 * Math.sin(l.home.z * 7));

        // a la carrera, la pata que se queda atrás no espera su turno
        if (far > lim && (!air[1 - l.group] || far > 2.2 * reach)) {
          l.k = 0;
          l.T = T * (0.9 + 0.2 * Math.abs(Math.sin(l.home.x * 9 + l.home.z * 5)));
          l.from.copy(l.p);
          air[l.group]++;
        }
      }

      legs.forEach((l, i) => {
        plant(l, hold, lift?.[i] || 0);
        glide(l, dt);
      });
    },
  };

  /** la pata llega a su punto del suelo tanto como manden `hold` y `raise` */
  function plant(l, hold, raise) {
    if (hold < 0.02 || raise >= 1) {
      return;
    }

    // del suelo de la sala a los ejes del cuerpo
    const { parent } = l.f;
    parent.updateWorldMatrix(true, false);
    I.copy(parent.matrixWorld).invert();
    d.copy(up).transformDirection(I);
    const ux = d.x;
    const uy = d.y;
    const uz = d.z;
    g1.copy(l.p)
      .setY(l.p.y + l.y)
      .applyMatrix4(I)
      .sub(l.f.position);
    const D = clamp(g1.length(), Math.abs(l.l1 - l.l2) + 0.03, (l.l1 + l.l2) * 0.995);
    g1.normalize();
    const k = (l.l1 * l.l1 + D * D - l.l2 * l.l2) / (2 * D);
    const h = Math.sqrt(Math.max(0, l.l1 * l.l1 - k * k));
    // la rodilla, siempre hacia el cielo
    const p = d.set(ux + l.side * 0.25, uy, uz);
    p.addScaledVector(g1, -p.dot(g1)).normalize();
    const px = p.x;
    const py = p.y;
    const pz = p.z;
    k1.copy(g1).multiplyScalar(k).addScaledVector(p, h);
    g1.multiplyScalar(D).sub(k1);
    M2.multiplyMatrices(frame(M1, k1, d.set(px, py, pz)), l.r1);
    Q1.setFromRotationMatrix(M2);
    M2.multiplyMatrices(frame(M1, g1, d.set(px, py, pz)), l.r2);
    Q2.setFromRotationMatrix(M2);
    Q2.premultiply(Q1.clone().invert());
    const w = hold * (1 - raise);
    l.f.quaternion.slerp(Q1, w);
    l.t.quaternion.slerp(Q2, w);
  }

  /** si la pata cambia de golpe de postura, va hacia la nueva en unos cuadros */
  function glide(l, dt) {
    l.slip ||= [l.f, l.t].map((o) => ({
      o,
      last: o.quaternion.clone(),
      off: new THREE.Quaternion(),
      v: 9,
    }));

    for (const s of l.slip) {
      const q = s.o.quaternion;

      if (dt > 0) {
        const now = Q1.copy(s.off).multiply(q);
        const w = now.angleTo(s.last);

        if (w > Math.max(0.35, s.v * 2.2)) {
          s.off.copy(q).invert().premultiply(s.last);
        }

        s.off.slerp(Q2.identity(), 1 - Math.exp(-dt * 16));
        q.premultiply(s.off);
        s.v = q.angleTo(s.last);
      }

      s.last.copy(q);
    }
  }
}
