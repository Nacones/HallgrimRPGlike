// Sobek, Señor del Agua que Sube. Cada umbral inunda un poco más la sala: fuera de lo seco se nada mal y algo muerde.
import { player } from '../../core/state.js';
import { loadAnomaly } from '../anomaly-model.js';
import { guide } from '../shared/guide.js';
import { createBiped } from './biped.js';
import { God, Prop, TAU, UP, V, clamp, ease, flat, lerp, rnd, sgn, wrap } from './god.js';
import { island, statue, water } from './props.js';
import { GUARDS, P } from './sobek-poses.js';

const AGUA = 0x40c8b0;
const S = 2.05;
const D = {
  type: 'sobek',
  label: 'Sobek, Señor del Agua que Sube',
  hp: 15000,
  scale: S,
  element: 'hielo',
  color: AGUA,
  light: 0xd8fff0,
  radius: 1.4,
  height: 3.9,
  armor: 0.6,
  poise: 1150,
  gates: [0.76, 0.5, 0.24],
  bound: 14,
  far: 1.24,
};

export async function load() {
  D.data = await loadAnomaly('sobek');
}

export class Sobek extends God {
  constructor(scene, _, o) {
    super(scene, D, o);
    this.body.remove(this.model.root);
    this.body.scale.setScalar(1);
    this.lampara.intensity = 46;
    this.lampara.distance = 15;
    this.lampara.position.set(1.8, 4.4, 4.2);
    this.cu = createBiped(this.model, S, { step: (p, k) => this.footfall(p, k) });
    this.body.add(this.cu.group);
    this.dry = 40;
    this.dryTo = 40;
    this.wet = 0;
    this.agua = water();
    scene.add(this.agua);
    this.extra.push(this.agua);
    this.air = -5;
    this.edge = [V(), V()];
  }
  /** cada pisada se oye y levanta agua o polvo */
  footfall(p, k) {
    if (!this.ctx || this.air < -0.3) {
      return;
    }

    this.sfx('footstep_stone', p, { pitch: 0.42, vol: 1.6 * k });
    this.ctx.shake(0.07 * k);
    this.ctx.fx.burst(Math.hypot(p.x, p.z) > this.dry ? 'ice' : 'dust', p, null, 0.7 * k);
  }
  menu() {
    const d = flat(this.pos, player.pos);
    return {
      tajos: d < 7 ? 3 : 1.4,
      estocada: d > 4 ? 2.2 : 1,
      mordida: d > 3.5 ? 2.2 : 1.2,
      cola: d < 6 ? 1.8 : 0.3,
      salto: d > 6 ? 2.4 : 0.8,
      mazazo: 1.5,
      olas: 1.4,
      guadana: this.phase > 1 ? 1.9 : 0.5,
      lanzamiento: this.phase > 1 ? 1.8 : 0.7,
      geiseres: this.phase > 1 ? 1.4 : 0.7,
      zambullida: this.phase > 1 ? 1.7 : 0,
    };
  }

  // ---------------- ataques
  /** la estela de la hoja, durante `T` segundos */
  slash(T, k = 1) {
    this.streak?.end();
    this.streak = this.ctx.fx.trail('pesado', {
      element: 'hielo',
      width: 1,
      life: 0.3,
      intensity: k,
    });
    this.streakT = T;
  }
  /** encadena tajos en un solo gesto: cada uno sale de donde acabó el anterior */
  *tajos() {
    yield* this.approach(4.4, 2.4, 5.4 + this.phase * 0.5);
    const n = Math.min(4, 1 + this.phase);
    const q = this.fast;
    const kind = [
      { a: P.tajoA, b: P.tajoB, c: P.tajoC, w: 0.74 },
      { a: P.revesA, b: P.revesB, c: P.revesC, w: 0.5 },
      { a: P.tajoA, b: P.tajoB, c: P.tajoC, w: 0.52 },
    ];
    const plan = [];

    for (let i = 0; i < n - 1; i++) {
      plan.push(kind[i % 3 === 0 && i ? 2 : i % 3]);
    }

    plan.push({ a: P.altoA, b: P.altoB, c: P.altoB, w: 0.82, last: true });
    const F = [];
    let t = 0;

    for (const p of plan) {
      const w = p.w * q;
      F.push([t + w * 0.55, p.a], [t + w * 0.8, p.a], [t + w, p.b, 'in'], [t + w + 0.14, p.c]);
      t += w + 0.2;
    }

    F.push([t + 0.42, P.altoB], [t + 1.0, GUARDS[Math.min(2, this.phase - 1)]]);
    this.cu.play(F);

    for (const p of plan) {
      const w = p.w * q;

      if (p.last) {
        yield* this.face(w * 0.5, 5);
        const c = this.pos.clone().addScaledVector(this.dir, 3.1);
        this.tele('circle', c, { r: 2.7, dur: w * 0.5 });
        yield w * 0.36;
        this.slash(0.3, 2);
        this.run(this.slide(1.2, 0.16));
        yield w * 0.14;
        this.sfx('swing_heavy', this.pos, { pitch: 0.5 });
        this.boom(c, 2.7, 0.9);
        this.area({ shape: 'circle', pos: c, r: 2.7, dmg: 48 });
      } else {
        this.tele('cone', this.pos, { r: 5.4, arc: 2.2, dur: w, unblockable: false });
        yield* this.face(w * 0.72, 6);
        this.slash(0.34, 1.6);
        this.run(this.slide(1.3, 0.2));
        yield w * 0.28;
        this.sfx('swing_heavy', this.pos, { pitch: 0.62 });
        this.melee({ range: 5.2, arc: 2.3, dmg: 28, heavy: false });
        this.ctx.shake(0.14);
      }

      yield 0.2;
    }

    yield 0.85;
  }
  /** empuje corto hacia delante mientras golpea */
  *slide(d, T) {
    yield* this.moveTo(this.keep(this.pos.clone().addScaledVector(this.dir, d)), T);
  }
  *estocada() {
    yield* this.approach(7.5, 1.4, 5.5);
    const T = 0.86 * this.fast;
    this.cu.play([
      [T * 0.6, P.puntaA],
      [T * 0.88, P.puntaA],
      [T, P.puntaB, 'in'],
      [T + 0.35, P.puntaB],
      [T + 0.85, {}],
    ]);
    yield* this.face(T * 0.5, 7);
    this.tele('line', this.pos, {
      dir: this.dir,
      len: 9.5,
      w: 1.9,
      dur: T * 0.5,
      unblockable: false,
    });
    yield T * 0.4;
    this.slash(0.3, 1.8);
    this.run(this.slide(4, 0.2));
    yield T * 0.1;
    this.sfx('leap', this.pos, { pitch: 0.8 });
    this.melee({ range: 6.6, arc: 0.55, dmg: 42 });
    this.ctx.fx.fissure?.(this.pos.clone(), this.dir.clone(), {
      element: 'hielo',
      len: 7,
      dur: 0.6,
    });
    yield 0.9;
  }
  /** se lanza con la boca abierta; si falla, queda con los dientes en el suelo */
  *mordida() {
    const T = 0.95 * this.fast;
    this.cu.play([[T * 0.55, P.muerdeA]], { hold: true });
    this.sfx('enemy_wind', this.pos, { pitch: 0.5 });
    const len = 9;
    yield* this.face(T * 0.42, 8);
    this.tele('line', this.pos, { dir: this.dir, len: len + 2, w: 2.8, dur: T * 0.58 });
    yield T * 0.52;
    this.cu.play([[0.14, P.muerdeV, 'out']], { hold: true });
    yield T * 0.06;
    this.sfx('leap', this.pos, { pitch: 0.7 });
    const to = this.keep(this.pos.clone().addScaledVector(this.dir, len));
    const a = this.pos.clone();
    let t = 0;
    let hit = false;

    while (t < 0.36) {
      t += this.dt;
      const k = Math.min(1, t / 0.36);
      this.pos.lerpVectors(a, to, k);
      this.air = Math.sin(k * Math.PI) * 0.55;
      const f = this.pos.clone().addScaledVector(this.dir, 1.8);

      if (!hit && flat(f, player.pos) < 1.9) {
        const r = this.area({ shape: 'circle', pos: f, r: 1.9, dmg: 52 });
        hit = r === 'hit';
      }

      yield;
    }

    this.air = 0;
    this.sfx('jaws', this.pos, { pitch: 0.6 });
    this.ctx.shake(0.35);

    if (hit) {
      this.cu.play([
        [0.1, P.muerdeB, 'in'],
        [0.5, P.muerdeB],
        [1.0, {}],
      ]);
      yield 0.8;
    } else {
      this.tip('morder', 'Falló: sus dientes quedaron en la piedra. ¡Golpéalo!');
      this.ctx.fx.burst('stone', this.pos.clone().addScaledVector(this.dir, 2.6), null, 1.4);
      this.cu.play([
        [0.1, P.muerdeB, 'in'],
        [0.45, P.tira],
        [0.75, P.muerdeB],
        [1.05, P.tira],
        [1.4, P.muerdeB],
        [1.75, P.golpe, 'out'],
        [2.25, {}],
      ]);
      this.exposed = 1.75;
      yield 2.05;
    }
  }
  /** gira sobre un pie y barre con la cola */
  *cola() {
    const T = 0.82 * this.fast;
    this.cu.play([
      [T * 0.8, P.giroA],
      [T, P.giroA],
      [T + 0.3, P.giroB, 'out'],
      [T + 0.5, P.giroB],
      [T + 1.05, {}],
    ]);
    this.tele('ring', this.pos, { r: 6.4, r0: 2.2, dur: T + 0.12 });
    yield T * 0.8;
    this.cu.lash(-5);
    yield T * 0.2;
    this.cu.lash(16);
    this.sfx('whirl', this.pos, { pitch: 0.6 });
    yield* this.spin(-TAU, 0.42, () => {
      this.area({ shape: 'ring', pos: this.pos, r: 6.4, r0: 2.2, dmg: 40 });
      this.ctx.fx.whirl?.(this.pos, { r: 6, element: 'hielo' });
    });
    yield 0.75;
  }
  /** vuelta completa; `mid` ocurre a un tercio del giro */
  *spin(ang, T, mid) {
    const a = this.ry;
    let t = 0;
    let done = false;

    while (t < T) {
      t = Math.min(T, t + this.dt);
      const k = t / T;
      this.ry = a + ang * (1 - (1 - k) ** 1.7);

      if (!done && k > 0.33) {
        done = true;
        mid?.();
      }

      yield;
    }

    this.ry = wrap(this.ry);
  }
  /** guadaña: avanza girando con el asta extendida. Pegado a él no llega el filo */
  *guadana() {
    yield* this.approach(6.5, 1.4, 5.5);
    const T = 0.8 * this.fast;
    const n = 1 + Math.min(2, this.phase);
    const G = 0.62;
    this.cu.play([
      [T * 0.75, P.giroA],
      [T, P.giroA],
      [T + 0.16, P.giroB, 'in'],
      [T + G * n, P.giroB],
      [T + G * n + 0.7, {}],
    ]);
    yield* this.face(T * 0.4, 7);
    this.tele('ring', this.pos, { r: 5.8, r0: 1.9, dur: T * 0.6 + 0.2 });
    this.tip('guadana', 'La hoja no llega a sus pies: pégate a él o aléjate');
    yield T * 0.6;
    this.slash(G * n, 1.8);

    for (let i = 0; i < n; i++) {
      const to = this.aim(0.2);
      const d = V(to.x - this.pos.x, 0, to.z - this.pos.z);
      const l = d.length() || 1;
      const go = this.keep(this.pos.clone().addScaledVector(d, Math.min(l, 3.2) / l));
      this.run(this.moveTo(go, G, 0, (k) => k));
      this.sfx('swing_heavy', this.pos, { pitch: 0.5 + i * 0.06 });

      if (i < n - 1) {
        this.tele('ring', go, { r: 5.8, r0: 1.9, dur: G + 0.18 });
      }

      yield* this.spin(-TAU, G, () => {
        this.area({
          shape: 'ring',
          pos: this.pos,
          r: 5.8,
          r0: 1.9,
          dmg: i === n - 1 ? 42 : 20,
          heavy: i === n - 1,
        });
        this.ctx.fx.whirl?.(this.pos, { r: 5.6, element: 'hielo' });
      });
    }

    yield 0.9;
  }
  /** lanza el arma: va, se clava girando y vuelve a su mano */
  *lanzamiento() {
    const T = 0.9 * this.fast;
    this.cu.play(
      [
        [T * 0.6, P.lanzaA],
        [T * 0.86, P.lanzaA],
        [T, P.lanzaB, 'in'],
        [T + 0.35, P.lanzaB],
        [T + 0.9, P.recibe],
      ],
      { hold: true },
    );
    yield* this.face(T * 0.45, 7);
    const len = 13;
    const d = this.dir.clone();
    const o = this.pos.clone();
    this.tele('line', o, { dir: d, len, w: 2.4, dur: T * 0.55 });
    this.tip('lanza', 'Su arma vuelve por el mismo camino: no te quedes en la línea');
    yield T * 0.55;
    this.sfx('shield_throw', o, { pitch: 0.55 });
    const far = this.keep(o.clone().addScaledVector(d, len), 0.6);
    const L = flat(o, far);
    const path = { t: 0 };
    let last = -9;
    this.slash(9, 1.6);
    let hitGo = false;
    let hitBack = false;
    let warned = false;
    const GO = 0.5;
    const STAY = 0.75;
    const BACK = 0.55;
    const hand = V();

    while (path.t < GO + STAY + BACK) {
      path.t += this.dt;
      const { t } = path;
      this.cu.at('haR', hand);
      const k =
        t < GO
          ? 1 - (1 - t / GO) ** 2
          : t < GO + STAY
            ? 1
            : 1 - ease(Math.min(1, (t - GO - STAY) / BACK));
      const p = o.clone().lerp(far, k).setY(1.25);

      if (k < 0.25) {
        p.lerp(hand, 1 - k / 0.25);
      }

      this.cu.fly(p, this.t * 17);

      if (this.t - last > 0.12) {
        last = this.t;
        this.ctx.fx.burst('ice', p, null, 0.5);
      }

      if (!warned && t > GO + 0.05) {
        warned = true;
        this.sfx('whirl', far, { pitch: 1.1, vol: 0.6 });
        this.tele('line', far, {
          dir: d.clone().negate(),
          len: L,
          w: 2.4,
          dur: STAY - 0.05,
        });
        this.tele('circle', far, { r: 2.6, dur: STAY * 0.7, soft: true });
      }

      const near = flat(p, player.pos) < 1.75;

      if (near && t < GO + 0.1 && !hitGo) {
        hitGo = this.area({ shape: 'circle', pos: p.clone(), r: 1.7, dir: d, dmg: 40 }) !== 'miss';
      } else if (near && t > GO + STAY && !hitBack) {
        hitBack =
          this.area({
            shape: 'circle',
            pos: p.clone(),
            r: 1.7,
            dir: d.clone().negate(),
            dmg: 30,
          }) !== 'miss';
      }

      yield;
    }

    this.cu.fly(null);
    this.streak?.end();
    this.streakT = 0;
    this.sfx('shield_catch', this.pos, { pitch: 0.6 });
    this.cu.jolt(1.2, 1);
    this.cu.play([[0.45, {}]]);
    yield 0.6;
  }
  /** salta sobre ti con el arma en alto */
  *salto() {
    const T = 0.62 * this.fast;
    this.cu.play([[T * 0.85, P.toma]], { hold: true });
    yield* this.face(T, 8);
    const to = this.aim(0.3);
    const A = 0.78;
    this.tele('circle', to, { r: 3.3, dur: A });
    this.cu.play(
      [
        [0.22, P.salta, 'out'],
        [A * 0.8, P.salta],
        [A, P.altoB, 'in'],
        [A + 0.55, P.altoB],
        [A + 1.1, {}],
      ],
      {},
    );
    this.sfx('leap', this.pos, { pitch: 0.55 });
    this.ctx.fx.burst('dust', this.pos, null, 2);
    this.run(
      (function* (g) {
        yield A * 0.72;
        g.slash(0.3, 2);
      })(this),
    );
    const back = this.pos.clone().sub(to).setY(0).normalize().multiplyScalar(2.2);
    yield* this.moveTo(this.keep(to.clone().add(back)), A, 3.4, (k) => k);
    this.boom(to, 3.3, 1.1);
    this.cu.jolt(-2.4);
    this.area({ shape: 'circle', pos: to, r: 3.3, dmg: 50 });
    this.wave(to, { r0: 3.2, r1: 10, speed: 8, dmg: 26, fuerte: false });
    yield 1.05;
  }
  /** clava el regatón: del golpe salen anillos con huecos */
  *mazazo() {
    yield* this.approach(6, 1.6, 5.5);
    const T = 0.98 * this.fast;
    this.cu.play([
      [T * 0.7, P.plantaA],
      [T * 0.92, P.plantaA],
      [T + 0.06, P.plantaB, 'in'],
      [T + 0.9 + this.phase * 0.3, P.plantaB],
      [T + 1.5 + this.phase * 0.3, {}],
    ]);
    yield* this.face(T * 0.5, 5);
    const C = this.pos.clone().addScaledVector(this.dir, 1.6);
    this.tele('circle', C, { r: 3.4, dur: T * 0.5 + 0.06 });
    yield T * 0.5 + 0.06;
    this.boom(C, 3.4);
    this.ctx.fx.geyser(C, { element: 'hielo', scale: 1.4 });
    this.area({ shape: 'circle', pos: C, r: 3.4, dmg: 50 });

    for (let i = 0; i < this.phase; i++) {
      const g = rnd(0, TAU);
      this.wave(C, {
        r0: 2,
        r1: 15,
        speed: 8.5,
        dmg: 26,
        gaps: [
          [g, 0.42],
          [g + Math.PI, 0.42],
        ],
      });
      yield 0.62;
    }

    yield 0.8;
  }
  /** murallas de agua que cruzan la sala con un paso abierto */
  *olas() {
    this.sfx('wave', this.pos, { pitch: 0.5 });
    const n = 1 + this.phase;
    const B = 1.35 * this.fast;
    const F = [[0.55, P.canto]];

    for (let i = 0; i < n; i++) {
      F.push(
        [0.55 + B * (i + 0.45), i % 2 ? P.mandaL : P.mandaR],
        [0.55 + B * (i + 0.95), P.canto],
      );
    }

    F.push([0.55 + B * n + 0.7, {}]);
    this.cu.play(F);
    yield 0.35;

    for (let i = 0; i < n; i++) {
      const s = i % 2 ? 1 : -1;
      const x = i % 4 < 2;
      const gap = clamp((x ? player.pos.z : player.pos.x) + rnd(3.5, 6.5) * sgn(), -10, 10);
      this.run(this.ola(x, s, gap), 'eco');
      yield B;
    }

    yield 1.2;
  }
  *ola(x, s, gap) {
    const { fx } = this.ctx;
    const dir = x ? V(-s, 0, 0) : V(0, 0, -s);
    const B = 14.5;
    const W = 1.9;
    const id = 'ola' + this.t.toFixed(2);

    for (const [a, b] of [
      [-B, gap - W],
      [gap + W, B],
    ]) {
      if (b - a > 0.5) {
        const c = (a + b) / 2;
        this.tele('line', x ? V(s * B, 0, c) : V(c, 0, s * B), {
          dir,
          len: B * 2,
          w: b - a,
          dur: 1.15,
        });
      }
    }

    // el paso abierto, a la altura del jugador
    guide.point(
      id,
      () => (x ? V(clamp(player.pos.x, -12, 12), 0, gap) : V(gap, 0, clamp(player.pos.z, -12, 12))),
      {
        kind: 'ir',
        r: 1.6,
        label: 'Paso abierto',
      },
    );
    yield 1.15;
    this.sfx('wave', player.pos, { pitch: 0.8 });
    let u = s * B;
    let hit = false;
    let k = 0;

    while (Math.abs(u) <= B + 0.1) {
      u -= s * 15 * this.dt;

      if ((k -= this.dt) < 0) {
        k = 0.07;

        for (let v = -B + 1; v < B; v += 2.6) {
          if (Math.abs(v - gap) > W) {
            fx.geyser(x ? V(u, 0, v) : V(v, 0, u), { element: 'hielo', scale: 0.75 });
          }
        }
      }

      const p = player.pos;
      const al = x ? p.x : p.z;
      const la = x ? p.z : p.x;

      if (!hit && Math.abs(al - u) < 0.9 && Math.abs(la - gap) > W - 0.3) {
        const r = this.area({
          shape: 'circle',
          pos: p.clone().addScaledVector(dir, -0.4),
          r: 1,
          dir,
          dmg: 38,
        });
        hit = r !== 'miss';
      }

      if (u * s < al * s - 1.5) {
        guide.unpoint(id);
      }

      if (u * s < -B) {
        break;
      }

      yield;
    }

    guide.unpoint(id);
  }
  *geiseres() {
    const n = 6 + this.phase * 2;
    this.cu.play([
      [0.5, P.canto],
      [0.5 + n * 0.13, P.mandaL],
      [0.5 + n * 0.26, P.canto],
      [1.3 + n * 0.26, {}],
    ]);
    yield 0.3;

    for (let i = 0; i < n; i++) {
      const p = i % 2 ? this.keep(this.aim().add(V(rnd(-4, 4), 0, rnd(-4, 4)))) : this.aim(0.4);
      this.drop(p, 1.8, 0.9 * this.fast, 27, (q) => {
        this.ctx.fx.geyser(q, { element: 'hielo', scale: 1.3 });
        this.sfx('zone_hielo', q);
      });
      yield 0.26;
    }

    yield 1;
  }
  /** se hunde en el agua y salta desde el borde */
  *zambullida() {
    const s = [V(0, 0, -1), V(1, 0, 0), V(-1, 0, 0)][(Math.random() * 3) | 0];
    const go = s.clone().multiplyScalar(13.4);
    this.free = true;
    this.cu.play([[0.28, P.toma]], { hold: true });
    yield* this.face(0.3, 10, go);
    this.cu.play(
      [
        [0.2, P.salta, 'out'],
        [0.8, P.nada],
      ],
      { hold: true },
    );
    this.sfx('leap', this.pos, { pitch: 0.55 });
    yield* this.moveTo(go, 0.8, 2.6, (k) => k);
    this.ctx.fx.geyser(this.pos, { element: 'hielo', scale: 2 });
    this.sfx('wave', this.pos, { pitch: 0.8 });
    this.ward = true;
    let t = 0;

    while (t < 0.4) {
      t += this.dt;
      this.air = -5 * (t / 0.4);
      yield;
    }

    const n = this.phase;

    for (let i = 0; i < n; i++) {
      const a = Math.atan2(player.pos.x, player.pos.z) + rnd(-1, 1);
      const o = V(clamp(Math.sin(a) * 20, -13.4, 13.4), 0, clamp(Math.cos(a) * 20, -13.4, 13.4));
      this.pos.copy(o);
      const to = this.aim(0.3);
      this.ry = Math.atan2(to.x - o.x, to.z - o.z);
      const d = V(Math.sin(this.ry), 0, Math.cos(this.ry));
      const len = flat(o, to) + 1;
      this.tele('line', o, { dir: d, len, w: 3, dur: 0.95 * this.fast });
      guide.point('salta', o, { kind: 'evita', r: 1.6, label: 'Salta de aquí', h: 1.6 });
      this.sfx('zone_hielo', o);
      yield 0.95 * this.fast;
      guide.unpoint('salta');
      this.ctx.fx.geyser(o, { element: 'hielo', scale: 1.8 });
      this.sfx('leap', o, { pitch: 0.6 });
      this.ward = false;
      this.cu.play(
        [
          [0.12, P.salta, 'out'],
          [0.42, P.salta],
          [0.56, P.altoB, 'in'],
          [1.05, P.altoB],
          [1.45, i === n - 1 ? {} : P.toma],
        ],
        { hold: i < n - 1 },
      );
      this.slash(0.6, 2);
      const q = o.clone();
      t = 0;

      while (t < 0.55) {
        t += this.dt;
        const u = Math.min(1, t / 0.55);
        this.pos.lerpVectors(q, to, u);
        this.air = lerp(-3, 0, Math.min(1, u / 0.2)) + Math.sin(u * Math.PI) * 2.4;
        yield;
      }

      this.air = 0;
      this.boom(to, 3, 0.9);
      this.cu.jolt(-2);
      this.area({ shape: 'circle', pos: to, r: 3, dmg: 46 });
      yield 0.6;

      if (i < n - 1) {
        t = 0;
        this.ward = true;
        this.ctx.fx.geyser(this.pos, { element: 'hielo', scale: 1.6 });

        while (t < 0.25) {
          t += this.dt;
          this.air = -5 * (t / 0.25);
          yield;
        }
      }
    }

    this.ward = this.free = false;
    this.air = 0;
    yield 0.8;
  }
  onStop() {
    this.ward = this.free = false;
    this.cu?.fly(null);
    this.streak?.end();
    this.streak = null;
    guide.unpoint('salta');

    if (this.state !== 'spawn') {
      this.air = 0;
    }
  }

  // ---------------- mecánicas
  flood(r) {
    this.dryTo = r;
    this.sfx('wave', V(), { pitch: 0.4 });
    this.ctx.shake(0.5);
  }
  *change(n) {
    this.cu.mood(GUARDS[Math.min(2, n)]);
    this.cu.jolt(3, 1.5);
    yield* super.change(n);
  }
  /** tres estatuas que hay que girar hacia él antes de que termine su canto */
  *gate1() {
    this.ward = true;
    yield* this.moveTo(V(0, 0, 0), 0.9, 2.4);
    this.cu.play([[0.6, P.canto]], { hold: true });
    this.flood(11.8);
    let done = 0;
    let on = false;
    const L = [0, 1, 2].map((i) => {
      const a = (i / 3) * TAU + 0.5;
      const m = statue(['guardian', 'chacal', 'guardian'][i], i === 1 ? 1.1 : 1.35);
      const want = a + Math.PI;
      const st = 1 + ((Math.random() * 3) | 0);
      const id = 'vigia' + i;
      const p = new Prop(this, m, V(Math.sin(a) * 9, 0, Math.cos(a) * 9), {
        r: 1.05,
        h: 2.6,
        hp: 1e9,
        hit: (h, q) => {
          if (!on || h.stagger === 0 || q.lock > 0 || q.ok) {
            return false;
          }

          q.lock = 0.5;
          q.step = (q.step + 1) % 4;
          this.sfx('grind_stone', q.pos);
          this.sfx('rocks', q.pos, { pitch: 1.3, vol: 0.6 });
          sign(q);
          return false;
        },
        tick: (q, dt) => {
          q.lock = Math.max(0, (q.lock || 0) - dt);
          const to = want + (q.step * TAU) / 4;
          q.a += wrap(to - q.a) * (1 - Math.exp(-dt * 9));
          m.userData.spin.rotation.y = q.a;
          const ok = q.step === 0 && q.lock <= 0;

          if (ok && !q.ok) {
            q.ok = true;
            done++;
            guide.unpoint(id);
            this.sfx('rune_on', q.pos);
            this.sfx('barrier_gain', q.pos);
            this.ctx.fx.nova(q.pos.clone().setY(0.05), { element: 'luz', r: 3, dur: 0.4 });
          }

          m.userData.m.emissiveIntensity +=
            ((q.ok ? 0.9 : 0) - m.userData.m.emissiveIntensity) * dt * 5;
          m.userData.ray.material.color.setHex(q.ok ? 0x60ffd8 : 0xff8a50);
        },
      });
      p.id = id;
      p.step = st;
      p.a = want + (st * TAU) / 4;
      return p;
    });
    const sign = (q) => {
      const left = (4 - q.step) % 4;

      if (left) {
        guide.point(q.id, q.pos, {
          kind: 'golpea',
          r: 1.5,
          h: 3.6,
          label: left === 1 ? 'Un golpe más' : `${left} golpes`,
        });
      }
    };
    L.forEach(sign);
    yield* this.brief(
      'sobek1',
      'Los tres vigías',
      'Golpea las tres estatuas hasta que su rayo apunte a Sobek',
      'Cada golpe las gira un cuarto de vuelta',
    );
    on = true;
    const T = guide.known('sobek1') ? 18 : 25;
    let t = 0;

    while (t < T && done < 3) {
      t += this.dt;
      this.ask('Golpea las tres estatuas hasta que su rayo apunte a Sobek', `Listas: ${done} de 3`);
      this.enc.set('canto', {
        label: 'Termina su canto',
        frac: 1 - t / T,
        color: '#50e0c8',
        tone: T - t < 5 ? 'peligro' : '',
      });

      this.skyfall({
        every: 2.6,
        r: 1.8,
        dur: 1.05,
        dmg: 22,
        zones: L.map((p) => ({ x: p.pos.x, z: p.pos.z, r: 1.8 })),
        then: (q) => this.ctx.fx.geyser(q, { element: 'hielo', scale: 1.2 }),
      });

      yield;
    }

    this.enc.clear('canto');
    this.ward = false;

    if (done >= 3) {
      for (const p of L) {
        this.ctx.fx.strike(this.pos, { element: 'luz', scale: 1.2 });
        this.sfx('thunder', p.pos, { vol: 0.5 });
        this.cu.jolt(2, sgn() * 2);
        yield 0.18;
      }

      this.win('Los vigías lo cegaron: ¡golpéalo ahora!');
      L.forEach((p) => p.break());
      yield* this.open(7);
    } else {
      this.cu.play([
        [0.2, P.plantaA],
        [0.3, P.plantaB, 'in'],
        [1, P.plantaB],
      ]);
      yield 0.3;
      this.boom(V(), 8, 1.4);
      this.fail(0.65, `Faltaron ${3 - done} estatuas por girar hacia él`);
      L.forEach((p) => p.break());
      yield 1;
    }

    this.fast = 0.92;
  }
  /** la gran crecida: solo se está a salvo en la isla encendida */
  *gate2() {
    this.ward = this.free = true;
    const far = V(0, 0, -13.4);
    this.cu.play(
      [
        [0.25, P.toma],
        [0.5, P.salta, 'out'],
        [1.1, P.canto],
      ],
      { hold: true },
    );
    yield* this.moveTo(far, 1, 3);
    this.ry = 0;
    const I = [
      [-7, -3],
      [7, -3],
      [-6.5, 7],
      [6.5, 7],
      [0, 2],
    ].map(([x, z]) => {
      const m = island(2.1);
      m.position.set(x, -0.5, z);
      this.scene.add(m);
      this.extra.push(m);
      return m;
    });
    const tick = (n) => {
      I.forEach((m, i) => {
        m.position.y += (0 - m.position.y) * this.dt * 3;
        m.userData.ring.material.opacity = i === n ? 0.75 + 0.25 * Math.sin(this.t * 10) : 0.06;
      });
    };
    this.run(
      (function* () {
        for (let u = 0; u < 200; u++) {
          tick(-1);
          yield;
        }
      })(),
    );
    const order = 'Corre a la isla encendida antes de que llegue la ola';
    yield* this.brief('sobek2', 'La crecida', order, 'La marca la flecha a tus pies');
    let prev = -1;
    let good = 0;
    const novice = !guide.known('sobek2');

    for (let n = 0; n < 5; n++) {
      let q;

      do {
        q = (Math.random() * 5) | 0;
      } while (q === prev);

      prev = q;
      const T = [4.4, 3.9, 3.5, 3.2, 2.9][n] + (novice ? 0.8 : 0);
      let t = 0;
      this.sfx('rune_on', I[q].position);
      guide.point('isla', I[q].position.clone(), { kind: 'ir', r: 2.2, label: 'Sube aquí' });
      this.cu.play(
        [
          [0.3, n % 2 ? P.mandaL : P.mandaR],
          [T - 0.4, P.canto],
        ],
        { hold: true },
      );

      while (t < T) {
        t += this.dt;
        tick(q);
        const inside = flat(player.pos, I[q].position) < 2.3;
        this.ask(
          inside ? 'A salvo: quédate en la isla' : order,
          `Ola ${n + 1} de 5`,
          inside ? 'bien' : '',
        );
        this.enc.set('crecida', {
          label: 'Llega la ola',
          frac: 1 - t / T,
          color: '#50e0c8',
          tone: T - t < 1.2 ? 'peligro' : '',
        });

        if (T - t > 1.4) {
          this.skyfall({
            every: 2,
            r: 1.6,
            dur: 0.9,
            dmg: 20,
            zones: [{ x: I[q].position.x, z: I[q].position.z, r: 2.3 }],
            then: (p) => this.ctx.fx.geyser(p, { element: 'hielo', scale: 1 }),
          });
        }

        yield;
      }

      const ok = flat(player.pos, I[q].position) < 2.7;
      this.cu.play(
        [
          [0.12, P.plantaA],
          [0.22, P.plantaB, 'in'],
        ],
        { hold: true },
      );
      this.sfx('wave', V(), { pitch: 0.5, vol: 1.2 });
      this.ctx.shake(0.8);
      guide.unpoint('isla');

      for (let i = 0; i < 16; i++) {
        const p = V(rnd(-13, 13), 0, rnd(-13, 13));

        if (flat(p, I[q].position) > 2.8) {
          this.ctx.fx.geyser(p, { element: 'hielo', scale: 1.5 });
        }
      }

      this.ctx.fx.nova(I[q].position.clone().setY(0.05), { element: 'luz', r: 2.6, dur: 0.5 });

      if (ok) {
        good++;
      } else {
        this.smite(novice ? 0.17 : 0.38);
        this.ask('La ola te alcanzó: busca la isla con luz verde', `Ola ${n + 1} de 5`, 'mal');
      }

      yield 0.6;
    }

    this.enc.clear('crecida');
    let t = 0;

    while (t < 0.5) {
      t += this.dt;
      I.forEach((m) => {
        m.position.y -= this.dt * 1.4;
      });
      yield;
    }

    I.forEach((m) => m.removeFromParent());
    this.ward = false;
    this.flood(10.2);
    this.cu.play(
      [
        [0.2, P.toma],
        [0.35, P.salta, 'out'],
        [0.75, P.golpe],
      ],
      { hold: true },
    );
    yield* this.moveTo(V(0, 0, -4), 0.8, 2.5);
    this.free = false;
    this.fast = 0.85;

    if (good >= 4) {
      this.win('Se quedó sin aliento: ¡golpéalo ahora!');
      yield* this.open(5.5);
    } else {
      this.verdict(false, `Llegaste a ${good} de 5 islas; hacían falta 4 para agotarlo`);
      this.cu.stop(0.4);
      yield 0.8;
    }
  }
  /** remolino: te arrastra hacia sus dientes hasta que rompes su postura */
  *gate3() {
    this.cu.play(
      [
        [0.2, P.toma],
        [0.4, P.salta, 'out'],
        [0.95, P.ruge],
      ],
      { hold: true },
    );
    yield* this.moveTo(V(0, 0, 0), 0.9, 2.5);
    this.flood(8.8);
    yield* this.brief(
      'sobek3',
      'El remolino',
      'Golpéalo sin parar hasta romper su barra blanca',
      'Aléjate solo cuando el círculo rojo se llene bajo él',
    );
    const { fx } = this.ctx;
    let k = 0;
    let w = 1.6;
    let spin = 0;
    guide.point('sobek', () => this.pos, { kind: 'golpea', r: 2, h: 5.4 });
    const ok = yield* this.star(this.maxHp * 0.045, 18, 'Rompe su postura', {
      tick: () => {
        const p = player.pos;
        const l = Math.hypot(p.x, p.z) || 1;
        const v = l > 2.6 ? 2.4 : 0;

        if (!player.act || player.act.name !== 'dash') {
          p.x += ((-p.x / l) * v - (p.z / l) * 1.4) * this.dt;
          p.z += ((-p.z / l) * v + (p.x / l) * 1.4) * this.dt;
        }

        spin += ((w < 0.9 ? 0 : 1.5) - spin) * this.dt * 6;
        this.ry += this.dt * spin;

        if ((k -= this.dt) < 0) {
          k = 0.09;
          const a = rnd(0, TAU);
          const r = rnd(4, 9);
          fx.burst('ice', V(Math.sin(a) * r, 0.1, Math.cos(a) * r), null, 0.5);
        }

        if ((w -= this.dt) < 0) {
          w = 2.7;
          this.tele('circle', V(), { r: 3.6, dur: 0.95 });
          this.ask('¡Apártate del círculo rojo!', '', 'mal');
          this.run(
            (function* (g) {
              g.cu.play(
                [
                  [0.6, P.altoA],
                  [0.84, P.altoA],
                  [0.95, P.altoB, 'in'],
                  [1.3, P.altoB],
                  [1.8, P.ruge],
                ],
                { hold: true },
              );
              yield 0.8;
              g.slash(0.25, 2);
              yield 0.15;
              g.boom(V(), 3.4, 0.7);
              g.cu.jolt(-2);
              g.area({ shape: 'circle', pos: V(), r: 3.6, dmg: 40 });
              g.ask('Golpéalo sin parar hasta romper su barra blanca');
            })(this),
          );
        }
      },
    });
    guide.unpoint('sobek');

    if (ok) {
      yield* this.open(6.5);
    } else {
      this.boom(V(), 9, 1.5);
      this.fail(0.85, 'No rompiste su barra blanca a tiempo');
      yield 0.8;
    }

    this.fast = 0.76;
  }
  onKill() {
    this.dryTo = 40;
  }
  hit(h = {}) {
    const r = super.hit(h);

    if (h.stagger !== 0 && !this.dead) {
      this.cu.jolt(h.heavy ? 1.5 : 0.55, sgn() * (h.heavy ? 1.2 : 0.4));
    }

    return r;
  }

  // ---------------- cuerpo
  pose(n, T = 0) {
    if (n === 'caido') {
      this.cu.play([
        [0.16, P.golpe, 'out'],
        [0.42, P.golpe],
        [0.85, P.caido, 'in'],
        [Math.max(1, T - 0.75), P.caido],
        [Math.max(1.3, T - 0.3), P.toma],
        [T + 0.1, {}],
      ]);
    } else if (n === 'cambio') {
      this.cu.play([
        [0.14, P.golpe, 'out'],
        [0.45, P.golpe],
        [0.95, P.toma],
        [1.35, P.toma],
        [1.6, P.ruge, 'out'],
        [2.4, P.ruge],
        [2.9, {}],
      ]);
      this.run(
        (function* (g) {
          yield 1.4;
          g.sfx('brute_roar', g.pos, { pitch: 0.6, vol: 1.1 });
          g.ctx.shake(0.8);
          g.ctx.fx.nova(g.pos.clone().setY(0.05), { element: 'hielo', r: 8, dur: 0.6 });

          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * TAU;
            g.ctx.fx.geyser(V(g.pos.x + Math.sin(a) * 4, 0, g.pos.z + Math.cos(a) * 4), {
              element: 'hielo',
              scale: 1.6,
            });
          }
        })(this),
        'eco',
      );
    } else if (n === 'muerte') {
      this.cu.play(
        [
          [0.2, P.golpe, 'out'],
          [0.7, P.golpe],
          [1.3, P.caido],
          [2.0, P.caido],
          [3.0, P.muere],
        ],
        { hold: true },
      );
    } else if (!n && this.cu.busy && this.mode !== 'combate') {
      this.cu.stop(0.4);
    }
  }
  animate(dt) {
    if (this.state === 'spawn') {
      // sale andando del agua, apoyado en el arma
      this.air = -5 * (1 - ease(clamp((this.stateT - 0.2) / 1.7, 0, 1)));

      if (!this.said && this.stateT > 0.15) {
        this.said = true;
        this.ctx.fx.geyser(this.pos, { element: 'hielo', scale: 2.2 });
        this.sfx('wave', this.pos, { pitch: 0.5 });
        this.cu.play([
          [0.01, P.toma],
          [1.5, P.plantaA],
          [1.95, P.plantaA],
          [2.1, P.plantaB, 'in'],
          [2.5, P.plantaB],
          [2.85, P.ruge, 'out'],
          [3.9, P.ruge],
          [4.4, {}],
        ]);
      }

      if (!this.hitFloor && this.stateT > 2.25) {
        this.hitFloor = true;
        this.boom(this.pos.clone().addScaledVector(this.dir, 1), 3, 0.7);
        this.cu.jolt(-1.5);
      }

      if (this.stateT > 4.3 && this.ctx.ai !== false) {
        this.state = 'move';
      }
    }

    if (this.dead && this.stateT > 3.2) {
      this.air = -Math.min(5, (this.stateT - 3.2) * 0.9);
    }

    const u = this.agua.userData.u;
    this.dry += (this.dryTo - this.dry) * (1 - Math.exp(-dt * 0.9));
    u.uT.value += dt;
    u.uR.value = this.dry;

    // fuera de lo seco se avanza despacio y muerden
    if (
      !this.dead &&
      this.mode === 'combate' &&
      Math.hypot(player.pos.x, player.pos.z) > this.dry + 0.3
    ) {
      this.wet += dt;

      if (this.wet > 0.9) {
        this.wet = 0;
        this.tip('agua', 'Sal del agua: algo muerde ahí abajo');
        this.ctx.fx.jaws?.(player.pos.clone(), UP.clone().set(0, 0, 1), { element: 'hielo', r: 1 });
        this.sfx('jaws', player.pos);
        this.area({ shape: 'circle', pos: player.pos.clone(), r: 1, dmg: 16, heavy: false });
      }
    } else {
      this.wet = Math.max(0, this.wet - dt * 2);
    }

    const d = wrap(Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z) - this.ry);
    this.cu.update(dt, {
      pos: this.pos,
      ry: this.ry,
      air: this.air,
      look: this.exposed || this.dead ? 0 : d,
      camera: this.ctx.camera,
    });

    if (this.streak) {
      this.streak.push(
        this.cu.blade(this.edge[0], 0.62, 0.02),
        this.cu.blade(this.edge[1], 0.96, 0.24),
      );

      if ((this.streakT -= dt) <= 0) {
        this.streak.end();
        this.streak = null;
      }
    }
  }
}

export const create = (s, t, o) => new Sobek(s, t, o);
