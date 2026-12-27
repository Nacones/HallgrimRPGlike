// Reproduce las animaciones hechas en Blender (.glb) tal cual salen de allí.
// Encima solo va lo que Blender no puede saber: dónde pisa cada pie en el mundo, a quién mira y con qué impulso se venía.
import * as THREE from 'three';
import { POSE_N } from './rig.js';

const { min, max, hypot, abs, atan2, sin, cos, exp, acos, sqrt, PI } = Math;
const clamp = (x, a, b) => min(b, max(a, x));
const wrap = (a) => atan2(sin(a), cos(a));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Q = () => new THREE.Quaternion();
const UP = V(0, 1, 0);

const CICLOS = ['guardia', 'caminar', 'correr', 'atras', 'lado_r', 'lado_l'];
/** mitad de abajo: el resto lo manda el gesto cuando es solo de torso */
const LEGS = new Set(['hips', 'ulR', 'llR', 'ftR', 'ulL', 'llL', 'ftL']);
const q0 = Q();
const q1 = Q();
const q2 = Q();
const v0 = V();
const v1 = V();
const v2 = V();
const v3 = V();
const v4 = V();

/** giro -> vector de rotación, siempre por el camino corto */
function toVector(q, out) {
  const s = q.w < 0 ? -1 : 1;
  const l = hypot(q.x, q.y, q.z);

  if (l < 1e-7) {
    return out.set(0, 0, 0);
  }

  const a = (2 * atan2(l, q.w * s) * s) / l;
  return out.set(q.x * a, q.y * a, q.z * a);
}

function fromVector(v, out) {
  const a = v.length();

  if (a < 1e-7) {
    return out.identity();
  }

  const s = sin(a / 2) / a;
  return out.set(v.x * s, v.y * s, v.z * s, cos(a / 2));
}

/** datos de cada gesto, escritos en Blender y guardados en animations[].extras */
function describe(clip, x) {
  const events = [...(x.hits ?? (x.hit === undefined ? [] : [x.hit]))].map((t) => ({
    t,
    name: 'hit',
  }));

  if (x.end !== undefined) {
    events.push({ t: x.end, name: 'end' });
  }

  return {
    name: clip.name,
    clip,
    dur: x.dur,
    free: x.free,
    loop: x.bucle,
    mask: x.mask ?? 'full',
    soft: x.soft,
    lunge: x.lunge ? [0, x.hit + 0.15] : undefined,
    events,
    stride: abs(x.zancada ?? x.zancada_x ?? 0),
    rest: x.reposo,
    floor: x.suelo,
    air: x.vuelo,
    planted: [x.apoyoR ?? [], x.apoyoL ?? []],
  };
}

const inside = (list, t) => {
  for (let i = 0; i < list.length; i += 2) {
    if (t >= list[i] && t <= list[i + 1]) {
      return true;
    }
  }

  return false;
};

/** un esqueleto de paso con su mezclador: ahí se evalúan los clips antes de llevarlos al personaje */
class Stage {
  constructor(scene, clips) {
    this.root = scene.clone(true);
    this.mixer = new THREE.AnimationMixer(this.root);
    this.actions = {};

    for (const c of clips) {
      const a = this.mixer.clipAction(c.clip);
      a.play();
      a.timeScale = 0;
      a.setEffectiveWeight(0);
      this.actions[c.name] = a;
    }
  }
  node(name) {
    return this.root.getObjectByName(name);
  }
  set(name, time, weight) {
    const a = this.actions[name];
    a.weight = weight;
    a.setEffectiveWeight(weight);
    a.time = time;
  }
  /** deja un solo clip al 100 % */
  only(name, time) {
    if (this.last && this.last !== name) {
      this.set(this.last, 0, 0);
    }

    this.last = name;
    this.set(name, time, 1);
    this.mixer.update(0);
  }
}

export class GlbAnimator {
  /**
   * @param rig esqueleto del personaje
   * @param gltf archivo ya leído por GLTFLoader
   * @param state velocidad local {vx, vz} en metros del modelo
   */
  constructor(rig, gltf, state, { onStep = null, calm = 1 } = {}) {
    this.rig = rig;
    this.state = state;
    this.calm = calm;
    this.onStepFn = onStep;
    this.onEvent = null;
    this.additive = null;
    this.clips = {};
    const extras = gltf.parser.json.animations;

    gltf.animations.forEach((clip, i) => {
      this.clips[clip.name] = describe(clip, extras[i].extras);
    });

    const list = Object.values(this.clips);
    this.ground = new Stage(
      gltf.scene,
      list.filter((c) => CICLOS.includes(c.name)),
    );
    this.stage = new Stage(
      gltf.scene,
      list.filter((c) => !CICLOS.includes(c.name)),
    );
    this.rests = list.filter((c) => c.rest);

    // huesos que se copian, con su memoria para enlazar un gesto con otro sin tirones
    this.links = [...Object.keys(rig.B), 'weaponR']
      .filter((b) => this.ground.node(b))
      .map((b) => ({
        name: b,
        out: b === 'weaponR' ? rig.weaponR : rig.B[b],
        a: this.ground.node(b),
        b: this.stage.node(b),
        legs: LEGS.has(b),
        now: Q(),
        was: Q(),
        spin: V(),
        gap: V(),
        push: V(),
      }));
    this.by = Object.fromEntries(this.links.map((l) => [l.name, l]));
    this.hip = { now: V(), was: V(), vel: V(), gap: V(), push: V() };
    // la pose en canales la usan el muñeco de trapo y quien consulte el animador
    this.A = new Float32Array(POSE_N);
    this.O = new Float32Array(POSE_N);
    this.F = new Float32Array(POSE_N);

    this.cur = null;
    this.name = null;
    this.t = 0;
    this.fT = this.fD = 1;
    this.first = true;
    this.phase = -1;
    this.idleT = Math.random() * 4;
    this.sx = this.sz = this.px = this.pz = 0;
    this.leanX = this.leanZ = 0;
    this.still = 0;
    this.nextRest = 5 + Math.random() * 5;
    this.fidget = null;
    this.look = { w: 0, yaw: 0, pitch: 0 };
    this.hit = { x: 0, z: 0, vx: 0, vz: 0 };
    this.feet = ['R', 'L'].map((s) => ({
      ul: `ul${s}`,
      ll: `ll${s}`,
      ft: `ft${s}`,
      on: false,
      x: 0,
      z: 0,
      yaw: 0,
      ox: 0,
      oz: 0,
      oyaw: 0,
      step: 0,
    }));
  }
  get playing() {
    return this.cur ? this.name : null;
  }
  carry(fade) {
    this.fT = 0;
    this.fD = max(fade, 1e-3);
    this.fresh = true;
  }
  /** el siguiente gesto empieza tal cual, sin enlazar con la pose anterior (otro se encarga de fundir) */
  cut() {
    this.first = true;
  }
  play(name, { fade = 0.08, speed = 1, out = 0.18, hold = false } = {}) {
    const c = this.clips[name];

    if (!c) {
      throw Error(`clip ${name}`);
    }

    this.fidget = null;
    this.carry(fade);
    this.cur = c;
    this.name = name;
    this.t = 0;
    this.speed = speed;
    this.out = out;
    this.hold = hold;
    this.done = false;
    return (c.free ?? c.dur) / speed;
  }
  stop(fade = 0.18) {
    if (this.cur) {
      this.carry(fade);
      this.cur = null;
      this.name = null;
    }
  }
  impact(x, z, power = 1) {
    this.hit.vx += x * 7 * power;
    this.hit.vz += z * 7 * power;
  }
  update(dt) {
    this.locomotion(dt);
    this.gesture(dt);
    this.compose(dt);
    this.attention(dt);
    this.stand(dt);
  }

  // ---- andar, correr, ir atrás o de lado: los ciclos van en la misma fase y la zancada marca el ritmo
  locomotion(dt) {
    const k = 1 - exp(-dt * 13);
    this.sx += (this.state.vx - this.sx) * k;
    this.sz += (this.state.vz - this.sz) * k;
    const s = hypot(this.sx, this.sz);
    const move = smooth(0.08, 1, s);
    const g = this.ground;
    this.idleT = (this.idleT + dt * this.calm) % this.clips.guardia.dur;
    g.set('guardia', this.idleT, 1 - move);
    const dx = this.sx / (s || 1);
    const dz = this.sz / (s || 1);
    const sum = abs(dx) + abs(dz) || 1;
    const run = smooth(1.9, 3.6, s);
    const front = max(0, dz) / sum;
    const W = {
      caminar: front * (1 - run),
      correr: front * run,
      atras: max(0, -dz) / sum,
      lado_l: max(0, dx) / sum,
      lado_r: max(0, -dx) / sum,
    };
    let stride = 0;
    let top = 0;
    this.gait = null;

    for (const n in W) {
      stride += W[n] * this.clips[n].stride;

      if (W[n] > top) {
        top = W[n];
        this.gait = n;
      }
    }

    if (move < 0.002) {
      this.phase = -1;
    } else {
      // arranca con el pie de atrás a punto de despegar, como está en la guardia
      const p0 = this.phase < 0 ? 0.5 : this.phase;
      const p1 = p0 + dt * clamp(s / (stride || 1), 0.45, 2.3);
      this.phase = p1 % 1;

      if (this.onStepFn && s > 0.6 && Math.floor(p0 * 2) !== Math.floor(p1 * 2)) {
        this.onStepFn(s);
      }
    }

    const ph = max(0, this.phase);

    for (const n in W) {
      // en el paso a la izquierda guía el otro pie
      const p = n === 'lado_l' ? (ph + 0.5) % 1 : ph;
      g.set(n, p * this.clips[n].dur, W[n] * move);
    }

    g.mixer.update(0);
    this.move = move;
    this.pace = s;

    // el tronco se rezaga al arrancar y se vence al frenar
    if (dt > 1e-4) {
      const l = 1 - exp(-dt * 9);
      this.leanX += (clamp((this.sx - this.px) / dt, -26, 26) * 0.0042 - this.leanX) * l;
      this.leanZ += (clamp((this.sz - this.pz) / dt, -26, 26) * 0.0042 - this.leanZ) * l;
      this.px = this.sx;
      this.pz = this.sz;
    }
  }

  // ---- golpes, dones y reacciones
  gesture(dt) {
    const c = this.cur;

    if (c) {
      this.still = 0;
      const before = this.t;
      this.t += dt * this.speed;

      for (const e of c.events) {
        if (e.t >= before && e.t < this.t) {
          this.onEvent?.(e.name, e);
        }
      }

      if (this.cur !== c) {
        return;
      }

      if (c.loop) {
        this.t %= c.dur;
      } else if (this.t >= c.dur) {
        this.done = true;

        if (!this.hold) {
          this.stop(this.out);
          return;
        }
      }

      this.stage.only(c.name, min(this.t, c.dur));
      return;
    }

    // gestos sueltos cuando lleva un rato sin nada que hacer
    const quiet = this.move < 0.01;
    this.still = quiet ? this.still + dt : 0;

    if (this.fidget) {
      this.fidget.t += dt;

      if (!quiet || this.fidget.t >= this.fidget.c.dur) {
        this.fidget = null;
        this.nextRest = 5 + Math.random() * 7;
        this.still = 0;
        this.carry(0.3);
      } else {
        this.stage.only(this.fidget.c.name, this.fidget.t);
      }
    } else if (this.still > this.nextRest && this.rests.length) {
      const i = (this.lastRest = ((this.lastRest ?? -1) + 1) % this.rests.length);
      this.fidget = { c: this.rests[i], t: 0 };
      this.stage.only(this.fidget.c.name, 0);
      this.carry(0.45);
    }
  }

  /** lleva los clips al personaje; al cambiar de gesto se conserva el impulso que traía cada hueso */
  compose(dt) {
    const c = this.cur ?? this.fidget?.c;
    const { hip } = this;
    const start = this.fresh;
    const live = this.fT < 1 && !this.first;
    this.fresh = false;

    if (live) {
      this.fT = min(1, this.fT + dt / this.fD);
    }

    const w = 6 / this.fD;
    const t = this.fT * this.fD;
    const fade = exp(-w * t) * (1 - smooth(0.75, 1, this.fT));
    const lim = 2.2 / this.fD;

    for (const l of this.links) {
      const src = c && (c.mask === 'full' || !l.legs) ? l.b : l.a;
      const q = q0.copy(src.quaternion);

      if (live) {
        if (start) {
          toVector(q1.copy(q).invert().premultiply(l.now), l.gap);
          l.push.copy(l.spin).clampLength(0, l.gap.length() * lim + 0.3);
        }

        v0.copy(l.push).addScaledVector(l.gap, w).multiplyScalar(t).add(l.gap).multiplyScalar(fade);
        q.premultiply(fromVector(v0, q1));
      }

      l.was.copy(l.now);
      l.now.copy(q);

      if (this.first) {
        l.spin.set(0, 0, 0);
      } else if (dt > 1e-4) {
        toVector(q1.copy(l.was).invert().premultiply(q), v0).divideScalar(dt);
        l.spin.lerp(v0, min(1, dt * 40));
      }

      l.out.quaternion.copy(q);
    }

    // cadera
    const h = c && c.mask === 'full' ? this.by.hips.b : this.by.hips.a;
    v1.copy(h.position);

    if (live) {
      if (start) {
        hip.gap.subVectors(hip.now, v1);
        hip.push.copy(hip.vel).clampLength(0, hip.gap.length() * lim + 0.2);
      }

      v1.addScaledVector(hip.gap, (1 + w * t) * fade).addScaledVector(hip.push, t * fade);
    }

    if (this.first) {
      hip.vel.set(0, 0, 0);
    } else if (dt > 1e-4) {
      hip.vel.lerp(v0.subVectors(v1, hip.now).divideScalar(dt), min(1, dt * 40));
    }

    hip.now.copy(v1);
    this.rig.B.hips.position.copy(v1);
    this.rig.weaponR.scale.copy(c ? this.by.weaponR.b.scale : this.by.weaponR.a.scale);
    this.first = false;
  }

  /** giro en ejes del modelo aplicado a un hueso, sabiendo cómo está su padre */
  turn(bone, parent, rot) {
    q2.copy(parent).invert().multiply(rot).multiply(parent);
    bone.quaternion.premultiply(q2);
  }

  // ---- mira a quien tiene delante, acusa los golpes y se inclina con la velocidad
  attention(dt) {
    const { rig, look, hit } = this;
    const { B, root } = rig;
    const floor = this.cur?.floor;
    const hips = q0.copy(B.hips.quaternion).clone();

    // empujón: muelle amortiguado
    hit.vx += (-hit.x * 150 - hit.vx * 15) * dt;
    hit.vz += (-hit.z * 150 - hit.vz * 15) * dt;
    hit.x += hit.vx * dt;
    hit.z += hit.vz * dt;
    const free = floor ? 0 : 1;
    v0.set(hit.z * 0.5 - this.leanZ * free, 0, -hit.x * 0.5 + this.leanX * free);

    if (v0.lengthSq() > 1e-7) {
      this.turn(B.spine, hips, fromVector(v0, q1));
    }

    const spine = hips.clone().multiply(B.spine.quaternion);
    const chest = spine.clone().multiply(B.chest.quaternion);
    let want = 0;

    if (rig.lookAt && !floor) {
      const dx = rig.lookAt.x - root.position.x;
      const dz = rig.lookAt.z - root.position.z;
      const d = hypot(dx, dz);
      const yaw = wrap(atan2(dx, dz) - root.rotation.y);

      if (d > 0.4 && abs(yaw) < 2.1) {
        // durante un golpe la cabeza ya la dirige la animación
        want = this.cur && this.cur.mask === 'full' ? 0.25 : 0.8;
        const k = 1 - exp(-dt * 8);
        look.yaw += (clamp(yaw, -1.15, 1.15) - look.yaw) * k;
        look.pitch +=
          (clamp(atan2(root.position.y + 1.72 * rig.scale - rig.lookAt.y, d), -0.6, 0.6) -
            look.pitch) *
          k;
      }
    }

    look.w += (want - look.w) * (1 - exp(-dt * 7));

    if (look.w > 0.01) {
      const p = look.pitch * look.w * 0.5;
      const y = look.yaw * look.w;
      q1.setFromAxisAngle(UP, y * 0.4).multiply(fromVector(v0.set(p * 0.4, 0, 0), Q()));
      this.turn(B.neck, chest, q1);
      const neck = chest.multiply(B.neck.quaternion);
      q1.setFromAxisAngle(UP, y * 0.6).multiply(fromVector(v0.set(p * 0.6, 0, 0), Q()));
      this.turn(B.head, neck, q1);
    }
  }

  // ---- pies: donde Blender dice que hay apoyo, el pie no se mueve del mundo
  stand(dt) {
    const { rig, feet } = this;
    const { root, B, scale } = rig;
    const c = this.cur && this.cur.mask === 'full' ? this.cur : null;
    const cy = cos(root.rotation.y);
    const sy = sin(root.rotation.y);
    const px = root.position.x;
    const pz = root.position.z;
    const jump = this.ox === undefined || hypot(px - this.ox, pz - this.oz) > 1.2;
    this.ox = px;
    this.oz = pz;

    if (c?.floor || dt < 1e-5) {
      for (const f of feet) {
        f.on = false;
        f.ox = f.oz = f.oyaw = 0;
      }

      return;
    }

    const idle = !c && this.move < 0.35;
    const cycle = !c && !idle && this.clips[this.gait];
    const reach = c ? 0.85 : idle ? 0.26 : 0.1;
    let sink = 0;
    const hq = B.hips.quaternion;
    const hp = B.hips.position;

    for (let i = 0; i < 2; i++) {
      const f = feet[i];
      const T = (f.t ??= V());
      f.h ??= V();
      f.h.copy(B[f.ul].position).applyQuaternion(hq).add(hp);
      const a = (f.qa ??= Q()).copy(hq).multiply(B[f.ul].quaternion);
      f.k = (f.k ?? V()).copy(B[f.ll].position).applyQuaternion(a).add(f.h);
      const b = (f.qb ??= Q()).copy(a).multiply(B[f.ll].quaternion);
      T.copy(B[f.ft].position).applyQuaternion(b).add(f.k);
      f.qc = (f.qc ?? Q()).copy(b).multiply(B[f.ft].quaternion);
      const wx = px + (cy * T.x + sy * T.z) * scale;
      const wz = pz + (cy * T.z - sy * T.x) * scale;
      const ph = this.gait === 'lado_l' ? (this.phase + 0.5) % 1 : this.phase;
      let down = c
        ? inside(c.planted[i], this.t)
        : idle || (cycle && inside(cycle.planted[i], ph * cycle.dur));

      if (jump) {
        f.on = false;
        f.ox = f.oz = f.oyaw = 0;
        f.step = 0;
      }

      if (f.step > 0) {
        down = false;
      }

      if (down) {
        if (!f.on) {
          f.on = true;
          f.x = wx + f.ox;
          f.z = wz + f.oz;
          f.yaw = root.rotation.y + f.oyaw;
        }

        f.ox = f.x - wx;
        f.oz = f.z - wz;
        f.oyaw = cycle ? 0 : wrap(f.yaw - root.rotation.y);
        const d = hypot(f.ox, f.oz);

        if (idle && (d > reach || abs(f.oyaw) > 0.55) && !(feet[1 - i].step > 0)) {
          // girando en el sitio: levanta el pie y lo recoloca
          f.step = 1;
          f.on = false;
        } else if (d > reach) {
          // no da más de sí: se arrastra lo justo
          f.ox *= reach / d;
          f.oz *= reach / d;
          f.x = wx + f.ox;
          f.z = wz + f.oz;
        }
      } else {
        f.on = false;
        const k = exp(-dt * (c ? 11 : 15));
        f.ox *= k;
        f.oz *= k;
        f.oyaw *= k;
      }

      let lift = 0;

      if (f.step > 0) {
        f.step = max(0, f.step - dt / 0.22);
        lift = sin(PI * f.step) * 0.055;
      }

      f.move = abs(f.ox) + abs(f.oz) + abs(f.oyaw) + lift > 1e-4;

      if (f.move) {
        T.x += (cy * f.ox - sy * f.oz) / scale;
        T.z += (sy * f.ox + cy * f.oz) / scale;
        T.y += lift;
        // si la pierna no llega, baja un poco la cadera
        const L = (B[f.ll].position.length() + B[f.ft].position.length()) * 0.995;
        const flat = hypot(T.x - f.h.x, T.z - f.h.z);
        const tall = sqrt(max(0.05, L * L - flat * flat));
        sink = max(sink, f.h.y - T.y - tall);
      }
    }

    this.sink = (this.sink ?? 0) + (clamp(sink, 0, 0.22) - (this.sink ?? 0)) * (1 - exp(-dt * 22));

    if (this.sink > 1e-4) {
      hp.y -= this.sink;
    }

    for (const f of feet) {
      if (f.move || this.sink > 1e-4) {
        f.h.y -= this.sink;
        f.k.y -= this.sink;
        this.leg(f, hq);
      }
    }
  }

  /** dos huesos hasta el punto pedido, sin cambiar hacia dónde apunta la rodilla */
  leg(f, hq) {
    const { B } = this.rig;
    const l1 = B[f.ll].position.length();
    const l2 = B[f.ft].position.length();
    const to = v0.subVectors(f.t, f.h);
    const d = clamp(to.length(), abs(l1 - l2) + 0.02, (l1 + l2) * 0.999);
    to.normalize();
    const knee = v1.subVectors(f.k, f.h);
    // la rodilla conserva su lado respecto a la línea cadera-tobillo
    const old = v2.copy(B[f.ft].position).applyQuaternion(f.qb).add(knee).normalize();
    const side = v3.copy(knee).addScaledVector(old, -knee.dot(old));

    if (side.lengthSq() < 1e-6) {
      side.set(0, 0, 1).applyQuaternion(f.qa);
    }

    side.applyQuaternion(q1.setFromUnitVectors(old, to));
    side.addScaledVector(to, -side.dot(to)).normalize();
    const a = acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
    const k = v4
      .copy(to)
      .multiplyScalar(cos(a) * l1)
      .addScaledVector(side, sin(a) * l1);
    // muslo
    q1.setFromUnitVectors(knee.normalize(), v2.copy(k).normalize());
    const ua = f.qa.premultiply(q1);
    B[f.ul].quaternion.copy(q2.copy(hq).invert()).multiply(ua);
    // pierna
    const shin = f.qb.premultiply(q1);
    const dir = v2.copy(B[f.ft].position).normalize().applyQuaternion(shin);
    q1.setFromUnitVectors(dir, v3.copy(to).multiplyScalar(d).sub(k).normalize());
    shin.premultiply(q1);
    B[f.ll].quaternion.copy(q2.copy(ua).invert()).multiply(shin);
    // el pie conserva su orientación; si está clavado, tampoco gira con el cuerpo
    q1.setFromAxisAngle(UP, f.oyaw).multiply(f.qc);
    B[f.ft].quaternion.copy(q2.copy(shin).invert()).multiply(q1);
  }
}
