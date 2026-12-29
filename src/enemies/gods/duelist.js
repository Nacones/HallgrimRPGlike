// Lo que comparten los señores de Annwn que pelean de pie: pisadas, estela del arma, tajos encadenados, saltos y caídas.
// Cada uno pone sus posturas, su arma y su manera de pelear.
import { player } from '../../core/state.js';
import { createBiped } from './biped.js';
import { God, V, clamp, ease, flat, sgn, wrap } from './god.js';

export class Duelist extends God {
  /** `K`: { S, P: posturas, guards: guardia de cada fase, blade: [z0, z1, f], cu: opciones del cuerpo } */
  constructor(scene, D, o, K) {
    super(scene, D, o);
    this.K = K;
    this.P = K.P;
    this.body.remove(this.model.root);
    this.body.scale.setScalar(1);
    this.lampara.intensity = 40;
    this.lampara.distance = 15;
    this.lampara.position.set(1.8, 4.4, 4.2);
    this.cu = createBiped(this.model, K.S, { step: (p, k) => this.footfall(p, k), ...K.cu });
    this.body.add(this.cu.group);
    this.edge = [V(), V()];
    this.air = K.air0 ?? 0;
    this.cu.mood(K.guards[0]);
  }
  footfall(p, k) {
    if (!this.ctx || this.air < -0.3) {
      return;
    }

    this.sfx('footstep_stone', p, { pitch: this.K.step || 0.5, vol: 1.3 * k });
    this.ctx.shake(0.05 * k);
    this.ctx.fx.burst('dust', p, null, 0.5 * k);
  }
  /** la estela de la hoja durante `T` segundos */
  slash(T, k = 1) {
    this.streak?.end();
    this.streak = this.ctx.fx.trail('pesado', {
      element: this.element,
      width: 1,
      life: 0.28,
      intensity: k,
    });
    this.streakT = T;
  }
  /** empuje corto hacia delante mientras golpea */
  *slide(d, T) {
    yield* this.moveTo(this.keep(this.pos.clone().addScaledVector(this.dir, d)), T);
  }
  /**
   * Tajos encadenados: cada uno sale de donde acabó el anterior.
   * `plan`: [{ a, b, c: posturas, w: preparación, dmg, r, arc, go: avance, line, circle, heavy }]
   */
  *chain(plan, { dist = 4.4, v = 5.6, rest = 0.8 } = {}) {
    yield* this.approach(dist, 2.4, v);
    const q = this.fast;
    const F = [];
    let t = 0;

    for (const p of plan) {
      const w = p.w * q;
      F.push(
        [t + w * 0.55, p.a],
        [t + w * 0.8, p.a],
        [t + w, p.b, 'in'],
        [t + w + 0.15, p.c || p.b],
      );
      t += w + 0.22;
    }

    F.push(
      [t + 0.35, plan[plan.length - 1].c || plan[plan.length - 1].b],
      [t + 0.95, this.stance()],
    );
    this.cu.play(F);

    for (const p of plan) {
      const w = p.w * q;
      const r = p.r || 5;

      if (p.circle) {
        yield* this.face(w * 0.5, 5);
        const c = this.pos.clone().addScaledVector(this.dir, p.circle);
        this.tele('circle', c, { r, dur: w * 0.5 });
        yield w * 0.36;
        this.slash(0.3, 2);
        this.run(this.slide(p.go ?? 1, 0.16));
        yield w * 0.14;
        this.sfx('swing_heavy', this.pos, { pitch: 0.55 });
        this.boom(c, r, 0.8);
        this.area({ shape: 'circle', pos: c, r, dmg: p.dmg });
        p.then?.(c);
      } else {
        const line = p.line && { dir: this.dir, len: r, w: p.line };
        this.tele(line ? 'line' : 'cone', this.pos, {
          ...(line || { r, arc: p.arc || 2.2 }),
          dur: w,
          unblockable: false,
        });
        yield* this.face(w * 0.7, 7);
        this.slash(0.32, 1.6);
        this.run(this.slide(p.go ?? 1.3, 0.2));
        yield w * 0.3;
        this.sfx('swing_heavy', this.pos, { pitch: p.pitch || 0.7 });
        this.melee({
          range: r - 0.2,
          arc: p.line ? 0.5 : (p.arc || 2.2) + 0.1,
          dmg: p.dmg,
          heavy: !!p.heavy,
        });
        this.ctx.shake(0.1);
        p.then?.(this.pos);
      }

      yield 0.22;
    }

    yield rest;
  }
  /** salta y cae sobre `to` con el golpe `b` */
  *leapOn(to, { up, b, T = 0.75, h = 3.2, r = 3.2, dmg = 46, back = 1.8 }) {
    this.tele('circle', to, { r, dur: T });
    this.cu.play([
      [0.2, up, 'out'],
      [T * 0.78, up],
      [T, b, 'in'],
      [T + 0.5, b],
      [T + 1.05, this.stance()],
    ]);
    this.sfx('leap', this.pos, { pitch: 0.6 });
    this.ctx.fx.burst('dust', this.pos, null, 1.6);
    this.run(
      (function* (g) {
        yield T * 0.7;
        g.slash(0.3, 2);
      })(this),
    );
    const off = this.pos.clone().sub(to).setY(0).normalize().multiplyScalar(back);
    yield* this.moveTo(this.keep(to.clone().add(off)), T, h, (k) => k);
    this.boom(to, r, 1);
    this.cu.jolt(-2);
    this.area({ shape: 'circle', pos: to, r, dmg });
  }
  stance() {
    return this.K.guards[Math.min(this.K.guards.length, this.phase) - 1];
  }
  onStop() {
    this.ward = this.free = false;
    this.cu?.fly(null);
    this.streak?.end();
    this.streak = null;

    if (this.state !== 'spawn') {
      this.air = 0;
    }

    this.reset?.();
  }
  *change(n) {
    this.cu.mood(this.K.guards[Math.min(this.K.guards.length - 1, n)]);
    this.cu.jolt(3, 1.5);
    yield* super.change(n);
  }
  hit(h = {}) {
    const r = super.hit(h);

    if (h.stagger !== 0 && !this.dead) {
      this.cu.jolt(h.heavy ? 1.4 : 0.5, sgn() * (h.heavy ? 1.1 : 0.4));
    }

    return r;
  }
  pose(n, T = 0) {
    const { P } = this;

    if (n === 'caido') {
      this.cu.play([
        [0.16, P.golpe, 'out'],
        [0.42, P.golpe],
        [0.85, P.caido, 'in'],
        [Math.max(1, T - 0.75), P.caido],
        [Math.max(1.3, T - 0.3), P.toma],
        [T + 0.1, this.stance()],
      ]);
    } else if (n === 'cambio') {
      this.cu.play([
        [0.14, P.golpe, 'out'],
        [0.45, P.golpe],
        [0.95, P.toma],
        [1.35, P.toma],
        [1.6, P.ruge, 'out'],
        [2.4, P.ruge],
        [2.9, this.stance()],
      ]);
      this.run(
        (function* (g) {
          yield 1.4;
          g.voice();
          g.ctx.shake(0.7);
          g.ctx.fx.nova(g.pos.clone().setY(0.05), { element: g.element, r: 8, dur: 0.6 });
          g.onRoar?.();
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
  voice() {
    this.sfx('brute_roar', this.pos, { pitch: 0.7 });
  }
  /** la entrada: [[t, postura, curva], …] y a los `T` segundos empieza a pelear */
  enter(F, T, start) {
    if (this.state !== 'spawn') {
      return;
    }

    if (!this.said && this.stateT > 0.1) {
      this.said = true;
      start?.();
      this.cu.play(F);
    }

    if (this.stateT > T && this.ctx.ai !== false) {
      this.state = 'move';
    }
  }
  animate(dt) {
    this.entrance?.(dt);

    if (this.dead && this.stateT > 3.2) {
      this.air = -Math.min(5, (this.stateT - 3.2) * 0.9);
    }

    this.live?.(dt);
    const d = wrap(Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z) - this.ry);
    this.cu.update(dt, {
      pos: this.pos,
      ry: this.ry,
      air: this.air,
      look: this.exposed || this.dead ? 0 : d,
      camera: this.ctx.camera,
    });

    if (this.streak) {
      const [a, b, f] = this.K.blade;
      this.streak.push(this.cu.blade(this.edge[0], a, 0.02), this.cu.blade(this.edge[1], b, f));

      if ((this.streakT -= dt) <= 0) {
        this.streak.end();
        this.streak = null;
      }
    }
  }
}

export { clamp, ease, flat };
