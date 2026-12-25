// Serket, la que Cierra las Gargantas. Su veneno se cuenta: ocho marcas y no vuelves a respirar. Los quistes del borde guardan la cura.
import { player } from '../../core/state.js';
import { buildAnomaly, loadAnomaly } from '../anomaly-model.js';
import { God, Prop, TAU, UP, V, clamp, ease, flat, rnd, sgn, wrap } from './god.js';
import { cyst, disc } from './props.js';

const VIO = 0xb050ff;
const S = 1.3;
const D = {
  type: 'serket',
  label: 'Serket, la que Cierra las Gargantas',
  hp: 18000,
  scale: S,
  element: 'sombra',
  color: VIO,
  light: 0xe0b8ff,
  radius: 1.7,
  height: 3.1,
  armor: 0.6,
  poise: 1200,
  gates: [0.76, 0.5, 0.24],
  bound: 14,
};

export async function load() {
  D.data = await loadAnomaly('serket');
}

/** reposo, alzada y clavada de la cola: giro de cada nudo */
const TAIL = {
  '': [0, 0, 0, 0, 0, 0, 0],
  carga: [-0.34, -0.2, -0.1, 0.05, 0.18, 0.2, 0.25],
  clava: [0.62, 0.42, 0.16, -0.12, -0.26, -0.3, -0.42],
  caido: [-0.5, -0.45, -0.4, -0.35, -0.2, 0, 0.1],
  barre: [-0.3, -0.35, -0.45, -0.5, -0.4, -0.2, 0],
};

/** mueve un cuerpo de Serket: vale para ella y para sus espejismos */
function rig(B) {
  const legs = [];

  for (const [s, g] of [
    ['R', -1],
    ['L', 1],
  ]) {
    for (let i = 0; i < 4; i++) {
      legs.push({
        g,
        i,
        f: B[`f${s}${i}`],
        t: B[`t${s}${i}`],
        ph: ((i + (g > 0 ? 1 : 0)) % 2) * 0.5,
      });
    }
  }

  const st = {
    tail: TAIL[''].slice(),
    to: TAIL[''],
    rate: 7,
    gait: 0,
    claw: 0.25,
    clawTo: 0.25,
    reach: 0,
    reachTo: 0,
    arms: 0,
    armsTo: 0,
    down: 0,
    downTo: 0,
    yaw: 0,
  };
  return {
    st,
    update(dt, t, v, look = 0) {
      const k = 1 - Math.exp(-dt * st.rate);

      for (let i = 0; i < 7; i++) {
        st.tail[i] += (st.to[i] - st.tail[i]) * k;
        B['cola' + i].rotation.set(
          st.tail[i] + Math.sin(t * 1.6 - i * 0.6) * 0.035,
          Math.sin(t * 1.1 - i * 0.5) * 0.05 + st.yaw * 0.16,
          0,
        );
      }

      const r = 1 - Math.exp(-dt * 9);
      st.claw += (st.clawTo - st.claw) * (1 - Math.exp(-dt * 18));
      st.reach += (st.reachTo - st.reach) * r;
      st.arms += (st.armsTo - st.arms) * r;
      st.down += (st.downTo - st.down) * r;
      st.gait += Math.abs(v) * dt * 0.5;
      const amp = clamp(Math.abs(v) / 3, 0, 1);

      for (const l of legs) {
        const w = (st.gait + l.ph) * TAU;
        l.f.rotation.set(
          0,
          -l.g * Math.cos(w) * 0.3 * amp,
          l.g * (Math.max(0, Math.sin(w)) * 0.26 * amp + st.down * 0.42),
        );
        l.t.rotation.z = -l.g * (Math.max(0, Math.sin(w)) * 0.22 * amp + st.down * 0.3);
      }

      for (const [s, g] of [
        ['R', -1],
        ['L', 1],
      ]) {
        const q = Math.sin(t * 1.3 + g) * 0.05;
        const e = g > 0 ? st.reach : -st.reach;
        // la pinza que ataca se abre hacia fuera y cierra por delante
        B[`q${s}0`].rotation.set(0, g * (0.12 + q) + e * 0.55, g * (0.16 - st.down * 0.4));
        B[`q${s}1`].rotation.set(-0.1 + q, g * 0.2 + e * 0.5, 0);
        B[`q${s}2`].rotation.set(0, e * 0.4, 0);
        B[`q${s}3`].rotation.set(0, -g * st.claw * 1.1 + g * 0.2, 0);
        B['ua' + s].rotation.set(-0.25 - st.arms * 0.7, 0, g * (0.1 + st.arms * 1.15));
        B['la' + s].rotation.set(-0.35 - st.arms * 0.5, 0, g * st.arms * 0.45);
      }

      B.cuerpo.position.y = 0.95 - st.down * 0.42 + Math.abs(Math.sin(st.gait * TAU * 2)) * 0.03;
      B.torso.rotation.set(0.05 + st.down * 0.5, look * 0.4, 0);
      B.pecho.rotation.set(Math.sin(t * 1.5) * 0.02 - st.arms * 0.12, look * 0.25, 0);
      B.head.rotation.set(st.down * 0.35, look * 0.4, Math.sin(t * 0.7) * 0.05);
    },
  };
}

export class Serket extends God {
  constructor(scene, _, o) {
    super(scene, D, o);
    this.rig = rig(this.B);
    this.maxMarks = 8;
    this.markName = 'Veneno';
    this.markColor = '#c070ff';
    this.eggT = 6;
    this.air = -4;
    this.pools = [];
  }
  onFull() {
    this.cine.note('La garganta se cierra');
    this.smite(9);
  }
  menu() {
    const d = flat(this.pos, player.pos);
    return {
      aguijon: 3,
      pinzas: d < 7 ? 2.8 : 1.2,
      escupe: d > 5 ? 2.2 : 1,
      danza: 1.8,
      radios: this.phase > 1 ? 2 : 0.8,
      carrera: this.phase > 1 ? 1.6 : 0.6,
    };
  }
  tail(n, rate = 8) {
    this.rig.st.to = TAIL[n];
    this.rig.st.rate = rate;
  }

  // ---------------- ataques
  /** picadas rápidas; la última se puede parar y deja la cola clavada */
  *aguijon() {
    yield* this.approach(6.5, 1.8, 6.5);
    const n = 1 + this.phase;

    for (let i = 0; i < n; i++) {
      const fin = i === n - 1;
      const T = (fin ? 0.85 : 0.6) * this.fast;
      this.tail('carga', 11);
      const p = this.aim(0.2);

      if (flat(p, this.pos) > 7) {
        const d = V(p.x - this.pos.x, 0, p.z - this.pos.z).normalize();
        p.copy(this.pos).addScaledVector(d, 7);
      }

      this.tele('circle', p, { r: 1.7, dur: T, unblockable: !fin });
      yield* this.face(T - 0.1, 7, p);
      this.tail('clava', 30);
      yield 0.1;
      this.sfx('swing_light', p, { pitch: 0.7 });
      this.ctx.fx.burst('stone', p, null, 0.8);
      const r = this.area({
        shape: 'circle',
        pos: p,
        r: 1.7,
        dir: V(player.pos.x - this.pos.x, 0, player.pos.z - this.pos.z).normalize(),
        dmg: fin ? 46 : 28,
        unblockable: !fin,
        heavy: fin,
      });

      if (r === 'parry') {
        this.ctx.slowmo(0.4);
        this.sfx('guard_break');
        this.tip('parada', 'Su aguijón quedó clavado');
        this.rig.st.downTo = 0.6;
        this.exposed = 4;
        yield 4;
        this.rig.st.downTo = 0;
        break;
      }

      if (r === 'miss') {
        this.ctx.zone('curse', p, { r: 1.5, dur: 3, dps: 12, element: 'sombra' });
      }

      yield fin ? 0.8 : 0.16;
    }

    this.tail('');
  }
  *pinzas() {
    yield* this.approach(4.6, 2.2, 7);
    const n = this.phase + 1;

    for (let i = 0; i < n; i++) {
      const g = i % 2 ? 1 : -1;
      const T = 0.58 * this.fast;
      this.rig.st.reachTo = -g * 1.1;
      this.rig.st.clawTo = 0.9;
      this.tele('cone', this.pos, { r: 5.4, arc: 1.7, dur: T, unblockable: false });
      yield* this.face(T, 6);
      this.rig.st.reachTo = g * 0.9;
      this.rig.st.clawTo = 0;
      this.sfx('jaws', this.pos, { pitch: 0.9 });
      this.melee({ range: 5.2, arc: 1.8, dmg: 32 });
      yield 0.2;
    }

    // abrazo final con las dos: solo se esquiva hacia atrás o por el centro
    this.rig.st.reachTo = 0;
    this.rig.st.clawTo = 1;
    this.tele('cone', this.pos, { r: 6, arc: 2.6, dur: 0.8 * this.fast });
    yield 0.8 * this.fast;
    this.rig.st.clawTo = 0;
    this.sfx('jaws', this.pos, { pitch: 0.6 });
    this.ctx.shake(0.3);
    this.area({ shape: 'cone', pos: this.pos, r: 6, arc: 2.6, dmg: 40, marks: 2 });
    yield 0.3;
    this.rig.st.clawTo = 0.25;
    yield 0.5;
  }
  *escupe() {
    this.rig.st.armsTo = 1;
    this.tail('carga', 9);
    yield* this.face(0.45, 7);
    const n = 5 + (this.phase > 2 ? 2 : 0);

    for (let k = 0; k < (this.phase > 1 ? 2 : 1); k++) {
      const a0 = this.ry;
      const off = k ? 0.17 : 0;
      const L = Array.from({ length: n }, (_, i) => a0 + (i - (n - 1) / 2) * 0.34 + off);

      for (const a of L) {
        this.tele('line', this.pos, {
          dir: V(Math.sin(a), 0, Math.cos(a)),
          len: 15,
          w: 1.3,
          dur: 0.85 * this.fast,
        });
      }

      yield 0.85 * this.fast;
      this.sfx('zone_sombra', this.pos);

      for (const a of L) {
        const d = V(Math.sin(a), 0, Math.cos(a));
        this.ctx.fx.fissure(this.pos, d, { element: 'sombra', len: 14, dur: 0.9 });
        this.area({
          shape: 'line',
          pos: this.pos,
          dir: d,
          len: 15,
          w: 1.3,
          dmg: 28,
          heavy: false,
        });
      }

      yield 0.35;
    }

    this.rig.st.armsTo = 0;
    this.tail('');
    yield 0.6;
  }
  /** rodea a su presa mientras siembra charcos por donde pasa */
  *danza() {
    const g = sgn();
    let t = 0;
    let k = 0.4;
    const T = 2.8;

    while (t < T) {
      t += this.dt;
      const d = flat(this.pos, player.pos) || 1;
      const a = Math.atan2(this.pos.x - player.pos.x, this.pos.z - player.pos.z);
      const na = a + (g * 7.5 * this.dt) / Math.max(4, d);
      const r = d + (6 - d) * Math.min(1, this.dt * 2);
      this.pos.set(player.pos.x + Math.sin(na) * r, 0, player.pos.z + Math.cos(na) * r);
      this.fake = 6;
      this.turnTo(player.pos, 9);

      if ((k -= this.dt) < 0) {
        k = 0.75 - this.phase * 0.1;
        this.tail('clava', 26);
        this.drop(this.aim(0.35), 1.6, 0.7 * this.fast, 26);
        this.run(
          (function* (q) {
            yield 0.3;
            q.tail('carga', 14);
          })(this),
        );
      }

      yield;
    }

    this.fake = 0;
    this.tail('');
    yield 0.5;
  }
  /** ocho radios que giran: se baila entre ellos */
  *radios() {
    yield* this.moveTo(V(0, 0, 0), 0.8, 1.6);
    this.rig.st.armsTo = 1;
    this.tail('carga', 8);
    this.sfx('charge_boss', this.pos, { pitch: 1.1 });
    let a0 = Math.random() * TAU;

    for (let k = 0; k < 2 + this.phase; k++) {
      const T = (k ? 0.8 : 1.15) * this.fast;

      for (let i = 0; i < 6; i++) {
        const a = a0 + (i / 6) * TAU;
        this.tele('line', this.pos, {
          dir: V(Math.sin(a), 0, Math.cos(a)),
          len: 17,
          w: 2.4,
          dur: T,
        });
      }

      yield T;
      this.sfx('explosion', this.pos, { vol: 0.5, pitch: 1.2 });
      this.ctx.shake(0.25);
      let hit = false;

      for (let i = 0; i < 6; i++) {
        const a = a0 + (i / 6) * TAU;
        const d = V(Math.sin(a), 0, Math.cos(a));
        this.ctx.fx.fissure(this.pos, d, { element: 'sombra', len: 15, dur: 0.6 });

        if (!hit) {
          hit =
            this.area({ shape: 'line', pos: this.pos, dir: d, len: 17, w: 2.4, dmg: 30 }) !==
            'miss';
        }
      }

      a0 += TAU / 12;
    }

    this.rig.st.armsTo = 0;
    this.tail('');
    yield 0.8;
  }
  *carrera() {
    for (let i = 0; i < this.phase; i++) {
      const T = 0.75 * this.fast;
      yield* this.face(0.25, 12);
      const len = 15;
      this.tele('line', this.pos, { dir: this.dir, len, w: 3.4, dur: T });
      this.rig.st.clawTo = 1;
      yield T;
      const a = this.pos.clone();
      const to = this.keep(a.clone().addScaledVector(this.dir, len), 1);
      let t = 0;
      let hit = false;
      this.fake = 14;
      this.sfx('leap', this.pos, { pitch: 0.8 });

      while (t < 0.5) {
        t += this.dt;
        this.pos.lerpVectors(a, to, ease(Math.min(1, t / 0.5)));

        if (!hit && flat(this.pos, player.pos) < 2.1) {
          hit = this.area({ shape: 'circle', pos: this.pos.clone(), r: 2, dmg: 40 }) !== 'miss';
        }

        yield;
      }

      this.fake = 0;
      this.rig.st.clawTo = 0.25;
      yield 0.2;
    }

    yield 0.6;
  }

  // ---------------- quistes y cura
  egg() {
    const n = this.props.filter((p) => p.egg).length;

    if (n >= 3) {
      return;
    }

    let p;
    let k = 0;

    do {
      const a = rnd(0, TAU);
      p = V(Math.sin(a) * 12.4, 0, Math.cos(a) * 12.4);
    } while (++k < 20 && this.props.some((q) => q.egg && flat(q.pos, p) < 7));

    const m = cyst(VIO);
    const e = new Prop(this, m, p, {
      r: 0.95,
      h: 1.3,
      hp: this.maxHp * 0.0027,
      tick: (q, dt) => m.userData.tick(dt, q.t),
      die: (q) => this.pool(q.pos),
    });
    e.egg = true;
    this.ctx.fx.burst('dust', p, null, 1);
    this.tip('quiste', 'Rompe los quistes del borde: su charco limpia el veneno');
  }
  pool(p) {
    this.sfx('shatter', p);
    this.ctx.fx.nova(p.clone().setY(0.05), { element: 'luz', r: 3, dur: 0.4 });
    this.ctx.fx.zone('sanctuary', p.clone().setY(0.03), { r: 2.4, dur: 6, element: 'luz' });
    this.pools.push({ p: p.clone(), t: 6, k: 0 });
  }

  // ---------------- mecánicas
  /** siete escorpiones: la sala se enciende por sectores y estalla en el mismo orden */
  *gate1() {
    this.ward = true;
    yield* this.moveTo(V(0, 0, 0), 0.8, 2);
    this.rig.st.armsTo = 1;
    this.tail('carga');
    this.cine.title('Los siete escorpiones', 'Recuerda el orden en que se encienden');
    yield 1.6;
    const N = 7;

    for (let r = 0; r < 2; r++) {
      const L = Array.from({ length: N }, (_, i) => i).sort(() => Math.random() - 0.5);
      const a0 = rnd(0, TAU);
      const T = r ? 0.5 : 0.62;
      const dirs = L.map((i) => a0 + (i / N) * TAU);
      const say = (i) => ({
        dir: V(Math.sin(dirs[i]), 0, Math.cos(dirs[i])),
        r: 14.5,
        arc: (TAU / N) * 0.98,
      });

      for (let i = 0; i < N; i++) {
        this.tele('cone', V(), { ...say(i), dur: T });
        this.sfx('rune', player.pos, { pitch: 0.7 + i * 0.12 });
        this.enc.set('siete', { label: 'Memoriza', n: i + 1, max: N, color: '#c070ff' });
        yield T;
      }

      yield 0.7;

      for (let i = 0; i < N; i++) {
        this.enc.set('siete', {
          label: 'Estallan en ese orden',
          n: N - i,
          max: N,
          color: '#ff8ad0',
          tone: 'peligro',
        });
        const o = say(i);
        this.ctx.fx.cone?.(V(0, 0.05, 0), o.dir, { element: 'sombra', r: 14, arc: o.arc });

        for (let k = 2; k < 14; k += 3) {
          this.ctx.fx.spikes?.(V().addScaledVector(o.dir, k), { element: 'sombra', r: 1.4 });
        }

        this.sfx('explosion', V().addScaledVector(o.dir, 6), { vol: 0.7 });
        this.ctx.shake(0.3);
        const a = Math.abs(wrap(Math.atan2(player.pos.x, player.pos.z) - dirs[i]));

        if (a < TAU / N / 2 && Math.hypot(player.pos.x, player.pos.z) > 0.8) {
          this.smite(0.3);
          this.addMark(2);
        } else {
          this.good = (this.good || 0) + 1;
        }

        yield r ? 0.72 : 0.85;
      }
    }

    this.enc.clear('siete');
    this.ward = false;
    this.rig.st.armsTo = 0;
    this.tail('');
    this.fast = 0.92;

    if (this.good >= 12) {
      this.win('Ninguno te alcanzó');
      yield* this.open(6, 'Se quedó sola: golpea');
    } else {
      yield 0.8;
    }
  }
  /** espejismos: cuatro Serket y una sola con ojos de oro */
  *gate2() {
    this.ward = true;
    this.cine.title('Silencio', 'Solo una tiene los ojos de oro. Golpéala');
    this.ctx.dim(0.55);
    let miss = 0;

    for (let r = 0; r < 2; r++) {
      this.ctx.fx.phase?.(this.pos, { element: 'sombra' });
      this.sfx('blackhole', this.pos, { vol: 0.6 });
      const a0 = rnd(0, TAU);
      const real = (Math.random() * 4) | 0;
      const at = (i) =>
        V(Math.sin(a0 + (i * TAU) / 4) * 8.4, 0, Math.cos(a0 + (i * TAU) / 4) * 8.4);
      const fakes = [];
      this.pos.copy(at(real));
      this.model.uniforms.uC.value.setHex(0xffb030);

      for (let i = 0; i < 4; i++) {
        if (i !== real) {
          const m = buildAnomaly(D.data, { color: VIO });
          m.root.scale.setScalar(S);
          const q = rig(m.bones);
          const p = new Prop(this, m.root, at(i), {
            r: 1.6,
            h: 3,
            hp: this.maxHp * 0.0018,
            tick: (e, dt) => {
              q.update(dt, this.t + i * 2, 0);
              m.frame(dt, this.ctx.camera);
              e.mesh.rotation.y = Math.atan2(player.pos.x - e.pos.x, player.pos.z - e.pos.z);
            },
            die: (e) => {
              miss++;
              this.addMark(2);
              this.ctx.fx.nova(e.pos.clone().setY(0.05), { element: 'sombra', r: 4, dur: 0.4 });
              this.sfx('shatter', e.pos);
            },
          });
          p.model = m;
          q.st.armsTo = 0.6;
          fakes.push(p);
        }
      }

      this.ward = false;
      this.rig.st.armsTo = 0.6;
      this.brk = { hp: this.maxHp * 0.0032, max: 1 };
      let t = 0;
      let k = 1.4;
      const T = 11 - r * 2;

      while (t < T && this.brk.hp > 0) {
        t += this.dt;
        this.turnTo(player.pos, 9);
        this.enc.set('ojos', {
          label: 'Encuentra a la verdadera',
          frac: 1 - t / T,
          color: '#ffcf70',
          tone: T - t < 3 ? 'peligro' : '',
        });

        if ((k -= this.dt) < 0) {
          k = 0.9;
          this.drop(this.aim(0.3), 1.6, 0.85, 24);
        }

        yield;
      }

      const ok = this.brk.hp <= 0;
      this.brk = null;

      for (const p of fakes) {
        p.model.dispose();
        p.quit();
      }

      if (!ok) {
        miss += 2;
        this.addMark(3);
        this.smite(0.4);
      } else {
        this.sfx('crit', this.pos);
        this.ctx.slowmo(0.35);
      }

      yield 0.6;
    }

    this.enc.clear('ojos');
    this.model.uniforms.uC.value.setHex(VIO);
    this.ctx.dim(1);
    this.rig.st.armsTo = 0;
    this.fast = 0.85;

    if (miss < 2) {
      this.win('Ya no puede esconderse');
      yield* this.open(6, 'Golpea');
    }
  }
  /** abrazo: el cerco se cierra y hay que parar tres picadas mientras rompes su postura */
  *gate3() {
    yield* this.moveTo(V(0, 0, 0), 0.8, 2);
    this.rig.st.armsTo = 1;
    let R = 13;
    const ring = disc(0.985, 1.012, VIO, 1);
    const wall = disc(1.012, 2.6, VIO, 0.12);
    this.scene.add(ring, wall);
    this.extra.push(ring, wall);
    let k = 0;
    let s = 2;
    const ok = yield* this.star(this.maxHp * 0.045, 18, 'Rompe su postura', {
      tick: (f) => {
        R = 13 - 7.2 * f;
        ring.scale.set(R, 1, R);
        wall.scale.set(R, 1, R);
        this.turnTo(player.pos, 5);

        if (Math.hypot(player.pos.x, player.pos.z) > R && (k -= this.dt) < 0) {
          k = 0.6;
          this.area({ shape: 'circle', pos: player.pos.clone(), r: 1, dmg: 18, heavy: false });
          this.tip('cerco', 'El cerco envenena: quédate dentro');
        }

        if ((s -= this.dt) < 0) {
          s = 2.5;
          this.tail('carga', 14);
          const p = this.aim(0.2);
          this.tele('circle', p, { r: 1.8, dur: 0.85, unblockable: false });
          this.run(
            (function* (q) {
              yield 0.75;
              q.tail('clava', 32);
              yield 0.1;
              const r = q.area({
                shape: 'circle',
                pos: p,
                r: 1.8,
                dir: V(player.pos.x - q.pos.x, 0, player.pos.z - q.pos.z).normalize(),
                dmg: 40,
                unblockable: false,
              });

              if (r === 'parry' && q.brk) {
                q.brk.hp -= q.brk.max * 0.28;
                q.sfx('guard_break');
              }
            })(this),
          );
        }
      },
    });
    ring.removeFromParent();
    wall.removeFromParent();
    this.rig.st.armsTo = 0;
    this.tail('');

    if (ok) {
      this.cleanMarks(4);
      yield* this.open(6.5, 'Se le abrió la coraza');
    } else {
      this.boom(V(), 8, 1.4);
      this.smite(0.7);
      this.addMark(3);
      yield 0.8;
    }

    this.fast = 0.76;
  }
  onRa() {
    for (const p of this.props.slice()) {
      if (p.egg) {
        p.break();
      }
    }
  }

  // ---------------- cuerpo
  pose(n) {
    const q = this.rig.st;
    q.downTo = n === 'caido' || n === 'muerte' ? 1 : 0;

    if (n === 'caido' || n === 'muerte') {
      this.tail('caido', 5);
      q.clawTo = 0.6;
    } else if (!n) {
      this.tail('');
      q.clawTo = 0.25;
      q.reachTo = 0;
    }
  }
  onStop() {
    this.fake = 0;
    this.rig.st.armsTo = 0;
  }
  animate(dt) {
    if (this.state === 'spawn') {
      this.air = -4 * (1 - ease(clamp(this.stateT / 1.4, 0, 1)));

      if (this.air < -0.1 && Math.random() < dt * 14) {
        this.ctx.fx.burst('dust', this.pos, null, 1.6);
      }

      this.rig.st.armsTo = this.stateT > 1.2 && this.stateT < 3 ? 1 : 0;

      if (this.stateT > 2.2 && this.ctx.ai !== false) {
        this.state = 'move';
        this.paintMarks();
      }
    } else if (!this.dead) {
      if ((this.eggT -= dt) < 0) {
        this.eggT = this.marks > 3 ? 7 : 12;
        this.egg();
      }

      for (const p of this.pools.slice()) {
        p.t -= dt;

        if (flat(p.p, player.pos) < 2.4 && (p.k -= dt) < 0) {
          p.k = 0.45;
          this.cleanMarks(1);
        }

        if (p.t <= 0) {
          this.pools.splice(this.pools.indexOf(p), 1);
        }
      }
    }

    const l = wrap(Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z) - this.ry);
    this.rig.update(dt, this.t, this.fake || this.speed, clamp(l, -0.9, 0.9));
    this.body.rotation.z = this.dead ? Math.min(0.5, this.stateT * 0.4) : 0;
    this.glow = 0.9 + this.rig.st.arms * 0.8;
    void UP;
  }
}

export const create = (s, t, o) => new Serket(s, t, o);
