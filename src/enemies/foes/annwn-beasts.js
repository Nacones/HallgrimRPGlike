// Los de Annwn sin cuerpo de hombre: el fuego fatuo que te lleva al fondo y la jauría que caza en grupo.
import * as THREE from 'three';
import { NPC } from '../../core/config.js';
import { player } from '../../core/state.js';
import { damageEnemy } from '../../combat/damage.js';
import { mud } from '../../run/mud.js';
import { buildAnomaly, loadAnomaly } from '../anomaly-model.js';

const TAU = Math.PI * 2;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = THREE.MathUtils.clamp;
let hound = null;

export async function loadBeasts() {
  hound ??= await loadAnomaly('sabueso');
}

/** lo que comparten: vida, estados, empujones y muerte */
class Beast {
  constructor(scene, o, { x, z }) {
    Object.assign(
      this,
      {
        scene,
        beast: true,
        tier: 1,
        dead: false,
        removed: false,
        state: 'spawn',
        stateT: 0,
        stateD: 0.5,
        exposed: 0,
        poise: 0,
        poiseMax: 0,
        aware: true,
        engaged: true,
        status: { burn: 0, freeze: 0, root: 0, slow: 0, blind: 0, curse: 0 },
        mark: null,
        cool: 1 + Math.random(),
        kit: { ai: 'melee' },
        ry: Math.random() * TAU,
        t: Math.random() * 9,
        stunT: 0,
        flash: 0,
      },
      o,
    );
    this.hp = this.maxHp = o.hp * NPC.hp;
    this.pos = V(x, 0, z);
    this.vel = V();
    this.push = V();
    this.dir = V(0, 0, 1);
    this.root = new THREE.Group();
    this.root.position.copy(this.pos);
    scene.add(this.root);
  }
  setMark(e) {
    this.mark = e || null;
  }
  alert() {}
  stun(s) {
    this.stunT = Math.max(this.stunT, s);
  }
  parried() {
    this.stunT = Math.max(this.stunT, 2);
  }
  applyStatus(n, s) {
    if (n in this.status) {
      this.status[n] = Math.max(this.status[n], s);
    }
  }
  hit(h = {}) {
    if (this.dead) {
      return { killed: false };
    }

    this.hp -= h.dmg || 0;
    this.flash = 1;

    if (h.stagger !== 0) {
      this.onHurt?.(h);

      if (h.dir) {
        this.vel.addScaledVector(h.dir, 3 + (h.knock || 0) * 0.5);
      }
    }

    if (this.hp <= 0) {
      this.dead = true;
      this.stateT = 0;
      this.onDie?.(h);
      return { killed: true };
    }

    return { killed: false };
  }
  get idle() {
    return this.stunT > 0 || this.status.freeze > 0 || this.status.root > 0;
  }
  turn(p, rate, dt) {
    const a = wrap(Math.atan2(p.x - this.pos.x, p.z - this.pos.z) - this.ry);
    this.ry += clamp(a, -rate * dt, rate * dt);
    return Math.abs(a);
  }
  update(dt, ctx) {
    this.ctx = ctx;
    this.t += dt;
    this.stateT += dt;
    this.stunT = Math.max(0, this.stunT - dt);
    this.exposed = Math.max(0, this.exposed - dt);
    this.flash = Math.max(0, this.flash - dt * 4);

    for (const k in this.status) {
      this.status[k] = Math.max(0, this.status[k] - dt);
    }

    this.pos.addScaledVector(this.vel, dt).addScaledVector(this.push, dt);
    this.vel.multiplyScalar(Math.exp(-dt * 7));
    this.push.multiplyScalar(Math.exp(-dt * 7));

    if (this.state === 'spawn' && this.stateT > this.stateD) {
      this.state = 'move';
    }

    if (!this.dead && !this.idle && ctx.ai !== false && this.state !== 'spawn') {
      this.think(dt, ctx);
    }

    const B = ctx.bounds - 0.8;
    this.pos.x = clamp(this.pos.x, -B, B);
    this.pos.z = clamp(this.pos.z, -B, B);
    this.dir.set(Math.sin(this.ry), 0, Math.cos(this.ry));
    this.root.position.x = this.pos.x;
    this.root.position.z = this.pos.z;
    this.root.rotation.y = this.ry;
    this.pose(dt, ctx);
  }
  dispose() {
    this.removed = true;
    this.root.removeFromParent();
  }
}

// ─────────────────────────── Fuego fatuo

const wispGeo = {
  core: new THREE.SphereGeometry(0.17, 16, 12),
  veil: new THREE.SphereGeometry(0.42, 18, 14),
  tail: new THREE.ConeGeometry(0.2, 0.95, 12, 1, true).translate(0, 0.42, 0),
};
const veilMat = () =>
  new THREE.ShaderMaterial({
    name: 'fatuo',
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uT: { value: 0 }, uC: { value: new THREE.Color(0x60ffb0) }, uK: { value: 1 } },
    vertexShader: `uniform float uT;varying vec3 vN,vP;varying float vY;void main(){vec3 p=position;vY=p.y;p.xz+=vec2(sin(uT*5.+p.y*7.),cos(uT*4.3+p.y*6.))*.05*(1.+p.y);vec4 m=modelViewMatrix*vec4(p,1.);vP=m.xyz;vN=normalMatrix*normal;gl_Position=projectionMatrix*m;}`,
    fragmentShader: `uniform float uK;uniform vec3 uC;varying vec3 vN,vP;varying float vY;void main(){float f=abs(dot(normalize(vN),normalize(vP)));gl_FragColor=vec4(uC*pow(f,2.2)*.75*uK*smoothstep(1.,.1,vY),1.);}`,
  });

class Wisp extends Beast {
  constructor(scene, _, o) {
    super(
      scene,
      {
        type: 'fatuo',
        label: 'Fuego fatuo',
        element: o.element || 'luz',
        hp: 64,
        radius: 0.55,
        height: 1.7,
        c: { mass: 0.6, scale: 1 },
      },
      o,
    );
    this.cool = 1.6 + Math.random() * 2;
    this.side = Math.random() < 0.5 ? -1 : 1;
    this.y = 1.25;
    this.core = new THREE.Mesh(
      wispGeo.core,
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0xd8ffe8).multiplyScalar(2.6) }),
    );
    this.mat = veilMat();
    this.veil = new THREE.Mesh(wispGeo.veil, this.mat);
    this.tail = new THREE.Mesh(wispGeo.tail, this.mat);
    this.body = new THREE.Group();
    this.body.add(this.core, this.veil, this.tail);
    this.root.add(this.body);
  }
  /** desviada: vuela contra el que tengas delante */
  parried() {
    this.turnBack();
  }
  onHurt(h) {
    if (h.heavy && this.state !== 'vuelta') {
      this.turnBack();
    }
  }
  turnBack() {
    const { ctx } = this;
    const f = V(Math.sin(player.ry), 0, Math.cos(player.ry));
    let best = null;
    let bk = 1e9;

    for (const e of ctx?.enemies || []) {
      if (e === this || e.dead || e.off || e.type === 'fatuo') {
        continue;
      }

      const d = V(e.pos.x - player.pos.x, 0, e.pos.z - player.pos.z);
      const l = d.length();
      const k = l * (1.6 - d.normalize().dot(f));

      if (l < 16 && k < bk) {
        bk = k;
        best = e;
      }
    }

    this.state = 'vuelta';
    this.stateT = 0;
    this.stunT = 0;
    this.prey = best;
    this.aimDir = f;
    this.vel.set(0, 0, 0);
    this.mat.uniforms.uC.value.set(0xffe090);
    ctx?.sfx('parry', this.pos);
  }
  blow(mine) {
    const { ctx } = this;
    const p = this.pos.clone().setY(0.05);
    ctx.fx.nova(p, { element: 'luz', r: 2.6, dur: 0.35 });
    ctx.fx.burst('embers', p.clone().setY(1), null, 1.4);
    ctx.sfx('explosion', p);

    if (mine) {
      // contra los suyos
      for (const e of ctx.enemies) {
        if (e !== this && !e.dead && !e.off && flat(e.pos, p) < 2.8 + (e.radius || 0.5)) {
          damageEnemy(e, 170, {
            el: 'luz',
            dir: V(e.pos.x - p.x, 0, e.pos.z - p.z).normalize(),
            knock: 6,
            heavy: true,
            noReact: true,
            shared: true,
          });
        }
      }
    } else if (
      ctx.areaHit({
        e: this,
        shape: 'circle',
        pos: p,
        r: 2.4,
        dmg: 22,
        unblockable: true,
        dir: this.dir,
      }) === 'hit'
    ) {
      mud.load(1);
    }

    this.hp = 0;
    this.dead = true;
    this.stateT = 0;
  }
  think(dt, ctx) {
    const d = flat(this.pos, player.pos);
    this.turn(player.pos, 5, dt);
    const slow = this.status.slow > 0 ? 0.5 : 1;

    if (this.state === 'vuelta') {
      const to = this.prey && !this.prey.dead ? this.prey.pos : this.pos.clone().add(this.aimDir);
      const v = V(to.x - this.pos.x, 0, to.z - this.pos.z);
      const l = v.length();
      this.pos.addScaledVector(v.normalize(), Math.min(l, 17 * dt));

      if ((this.prey && l < 0.9) || this.stateT > 1.4) {
        this.blow(true);
      }

      return;
    }

    if (this.state === 'embiste') {
      // baja la luz, tiembla y se lanza despacio: hay tiempo de devolverla
      if (this.stateT < 0.7) {
        return;
      }

      const v = V(player.pos.x - this.pos.x, 0, player.pos.z - this.pos.z);
      this.pos.addScaledVector(v.normalize(), 7.4 * slow * dt);

      if (d < 1.25) {
        const r = ctx.meleeHit({
          pos: this.pos.clone(),
          dir: v.clone(),
          range: 1.6,
          arc: 6,
          dmg: 4,
          heavy: false,
          e: this,
        });

        if (this.state === 'embiste' && r !== 'parry') {
          this.blow(false);
        }
      } else if (this.stateT > 3.2) {
        this.state = 'move';
        this.cool = 2.4;
      }

      return;
    }

    // ronda: se aleja despacio, hacia el barro más cercano, para que la sigas
    let to = null;

    for (const q of mud.pits) {
      if (!to || flat(q, this.pos) < flat(to, this.pos)) {
        to = q;
      }
    }

    const a = Math.atan2(this.pos.x - player.pos.x, this.pos.z - player.pos.z) + this.side * 0.5;
    const want = V(player.pos.x + Math.sin(a) * 5.2, 0, player.pos.z + Math.cos(a) * 5.2);

    if (to) {
      want.lerp(V(to.x, 0, to.z), 0.35);
    }

    const v = want.sub(this.pos).setY(0);
    const l = v.length();
    this.pos.addScaledVector(v.normalize(), Math.min(l, 2.7 * slow * dt));
    this.cool -= dt;

    if (
      this.cool <= 0 &&
      d < 11 &&
      ctx.enemies.filter((e) => e.type === 'fatuo' && e.state === 'embiste').length < 2
    ) {
      this.state = 'embiste';
      this.stateT = 0;
      ctx.sfx('charge_boss', this.pos);
      ctx.fx.ring(this.pos.clone().setY(0.05), { color: 0x80ffc0, r0: 1.4, r1: 0.3, dur: 0.7 });
    }
  }
  pose(dt) {
    const at = this.state === 'embiste' ? 0.95 : this.state === 'vuelta' ? 1.1 : 1.35;
    this.y += (at + Math.sin(this.t * 2.3) * 0.14 - this.y) * Math.min(1, dt * 5);
    const born = Math.min(1, this.state === 'spawn' ? this.stateT / 0.5 : 1);
    const gone = this.dead ? Math.max(0, 1 - this.stateT * 5) : 1;
    const shake = this.state === 'embiste' && this.stateT < 0.7 ? 0.05 : 0;
    this.body.position.set(
      Math.sin(this.t * 70) * shake,
      this.y + Math.cos(this.t * 63) * shake,
      0,
    );
    this.body.scale.setScalar(
      born * gone * (1 + 0.1 * Math.sin(this.t * 6) + (this.state === 'embiste' ? 0.35 : 0)),
    );
    this.mat.uniforms.uT.value = this.t;
    this.mat.uniforms.uK.value = 1 + this.flash * 2;

    if (this.dead && this.stateT > 0.25) {
      this.removed = true;
    }
  }
  dispose() {
    super.dispose();
    this.mat.dispose();
    this.core.material.dispose();
  }
}

// ─────────────────────────── La Jauría de Arawn

const pack = (ctx) => ctx.enemies.filter((e) => e.type === 'sabueso' && !e.dead);
/** quién ladra y cuándo toca otra vez; se comparte entre todos */
const hunt = { barker: null, next: 0, order: 0, said: false };
const S = 1.08;
const GAIT = { faR: 0, faL: 0.12, baR: 0.5, baL: 0.62 };

class Hound extends Beast {
  constructor(scene, _, o) {
    super(
      scene,
      {
        type: 'sabueso',
        label: 'Sabueso de Arawn',
        element: o.element || 'hielo',
        hp: 210,
        tier: 2,
        radius: 0.6,
        height: 1.35,
        c: { mass: 0.9, scale: S },
      },
      o,
    );
    this.model = buildAnomaly(hound, { color: 0xff2a18 });
    this.model.root.scale.setScalar(S);
    this.root.add(this.model.root);
    this.slot = Math.random() * TAU;
    this.speed = 0;
    this.g = Math.random();
    this.v = { head: 0, jaw: 0, crouch: 0, pitch: 0, ear: 0, side: 0, y: 0 };
    this.goal = { ...this.v };
  }
  onHurt(h) {
    // callar al que ladra: la jauría duda
    if (hunt.barker === this && this.state === 'ladra') {
      this.hush();
      return;
    }

    if (this.state !== 'salta' || h.heavy) {
      this.stunT = Math.max(this.stunT, h.heavy ? 0.6 : 0.22);
    }
  }
  parried() {
    this.stunT = 2;
    this.exposed = 2;
    this.state = 'move';
  }
  hush() {
    const { ctx } = this;
    hunt.barker = null;
    hunt.next = ctx.time + 4.5;
    ctx.sfx('guard_break', this.pos);
    ctx.say?.('Callaste al que ladraba: la jauría duda');

    for (const e of pack(ctx)) {
      e.state = 'move';
      e.stunT = Math.max(e.stunT, 2);
      e.exposed = Math.max(e.exposed, 2);
      e.cool = 2.6;
    }
  }
  run(p, v, dt) {
    const a = this.turn(p, 9, dt);
    const to = v * (a > 1.3 ? 0.45 : 1) * (this.status.slow > 0 ? 0.55 : 1);
    this.speed += (to - this.speed) * Math.min(1, dt * 6);
    this.pos.x += Math.sin(this.ry) * this.speed * dt;
    this.pos.z += Math.cos(this.ry) * this.speed * dt;
  }
  think(dt, ctx) {
    const P = player.pos;
    const d = flat(this.pos, P);
    const L = pack(ctx);
    this.cool -= dt;

    if (this.state === 'ladra') {
      this.turn(P, 6, dt);
      this.speed *= Math.exp(-dt * 8);

      if (((this.stateT * 3) | 0) !== this.bark) {
        this.bark = (this.stateT * 3) | 0;
        ctx.sfx('brute_roar', this.pos);
        ctx.fx.ring(this.pos.clone().setY(0.06), { color: 0xff5040, r0: 0.5, r1: 3.2, dur: 0.35 });
      }

      if (this.stateT > 1.5) {
        this.state = 'move';
        hunt.barker = null;
        hunt.next = ctx.time + 5.2;
        // todos a la vez, uno detrás de otro
        L.filter((e) => !e.idle).forEach((e, i) => {
          e.state = 'espera';
          e.stateT = -i * 0.3;
        });
      }

      return;
    }

    if (this.state === 'espera') {
      this.turn(P, 8, dt);
      this.speed *= Math.exp(-dt * 6);

      if (this.stateT > 0) {
        this.lunge(ctx, d);
      }

      return;
    }

    if (this.state === 'salta') {
      const T = this.leap;

      if (this.stateT < T.wind) {
        this.turn(P, 7, dt);
        this.speed = 0;
        T.dir.set(Math.sin(this.ry), 0, Math.cos(this.ry));
      } else if (this.stateT < T.wind + T.fly) {
        this.pos.addScaledVector(T.dir, T.v * dt);

        if (!T.hit && flat(this.pos, P) < 1.35) {
          T.hit = true;
          const r = ctx.meleeHit({
            pos: this.pos.clone(),
            dir: T.dir.clone(),
            range: 1.7,
            arc: 2.6,
            dmg: 17,
            heavy: false,
            e: this,
          });
          ctx.sfx('jaws', this.pos);

          if (r === 'hit' && mud.lvl === 0) {
            player.push.addScaledVector(T.dir, 7);
          }
        }
      } else if (this.stateT > T.wind + T.fly + 0.45) {
        this.state = 'move';
        this.cool = 2 + Math.random() * 1.6;
        this.slot += Math.PI * (0.6 + Math.random() * 0.8);
      }

      return;
    }

    // ronda: cada uno en su sitio del círculo, girando todos hacia el mismo lado
    const i = L.indexOf(this);
    const a = ctx.time * 0.55 + (i / Math.max(1, L.length)) * TAU;
    const r = 5.4 + Math.sin(this.t * 0.9) * 0.6;
    const want = V(P.x + Math.sin(a) * r, 0, P.z + Math.cos(a) * r);
    const far = flat(this.pos, want);

    if (far > 0.5) {
      this.run(want, Math.min(8.4, 2.4 + far * 1.7), dt);
    } else {
      this.turn(P, 6, dt);
      this.speed *= Math.exp(-dt * 5);
    }

    if (L.length > 1) {
      if (!hunt.barker || hunt.barker.dead || hunt.barker.state !== 'ladra') {
        if (ctx.time > hunt.next && i === hunt.order % L.length && d < 9) {
          hunt.order++;
          hunt.barker = this;
          this.state = 'ladra';
          this.stateT = 0;
          this.bark = -1;

          if (!hunt.said) {
            hunt.said = true;
            ctx.say?.('Uno ladra y los demás saltan. Golpea al que ladra');
          }

          return;
        }
      }
    }

    // el último, o el impaciente, salta sin orden
    if (this.cool <= 0 && d < 7 && (L.length < 3 || Math.random() < dt * 0.35)) {
      this.lunge(ctx, d);
    }
  }
  lunge(ctx, d) {
    this.state = 'salta';
    this.stateT = 0;
    const v = 14;
    this.leap = {
      wind: 0.42,
      fly: clamp((d + 1.2) / v, 0.28, 0.6),
      v,
      dir: this.dir.clone(),
      hit: false,
    };
    ctx.fx.ring(this.pos.clone().setY(0.05), { color: 0xff5040, r0: 1, r1: 0.4, dur: 0.4 });
  }
  onDie() {
    if (hunt.barker === this) {
      hunt.barker = null;
    }

    this.speed = 0;
    this.fall = Math.random() < 0.5 ? -1 : 1;
    this.ctx?.sfx('enemy_die', this.pos);
    this.ctx?.fx.burst('blood', this.pos.clone().setY(0.7), null, 1);
  }
  pose(dt, ctx) {
    const { bones: B } = this.model;
    const { v, goal: G } = this;
    const T = this.leap;
    const s = this.state;
    const wind = s === 'salta' && this.stateT < T.wind;
    const fly = s === 'salta' && !wind && this.stateT < T.wind + T.fly;
    const hurt = this.stunT > 0;
    const run = clamp(this.speed / 7, 0, 1);
    const barkK = s === 'ladra' ? Math.max(0, Math.sin(this.stateT * 3 * TAU)) : 0;
    Object.assign(G, {
      head:
        s === 'ladra'
          ? -0.75 + barkK * 0.3
          : wind
            ? 0.35
            : fly
              ? -0.35
              : hurt
                ? 0.7
                : 0.12 + run * 0.12,
      jaw:
        s === 'ladra'
          ? 0.15 + barkK * 0.6
          : wind
            ? 0.25
            : fly
              ? 0.7
              : 0.06 + 0.05 * Math.sin(this.t * 7),
      crouch: wind ? 0.24 : hurt ? 0.14 : s === 'espera' ? 0.12 : 0,
      pitch: wind ? 0.16 : fly ? -0.22 : hurt ? 0.08 : 0,
      ear: s === 'ladra' ? 0.5 : wind || hurt ? -0.5 : 0,
      y: fly ? 0.45 * Math.sin(clamp((this.stateT - T.wind) / T.fly, 0, 1) * Math.PI) : 0,
    });
    const k = 1 - Math.exp(-dt * (wind || fly ? 20 : 11));

    for (const n in G) {
      v[n] += (G[n] - v[n]) * k;
    }

    if (this.dead) {
      // cae de lado y se la traga el lodo
      const u = Math.min(1, this.stateT * 2.6);
      const e = 1 - (1 - u) ** 3;
      this.model.root.rotation.z = this.fall * 1.45 * e;
      this.model.root.position.y = 0.16 * e;
      B.head.rotation.x = 0.3 * e;

      for (const n of ['faR', 'faL', 'baR', 'baL']) {
        B[n].rotation.x = (n[0] === 'f' ? -0.35 : 0.3) * e;
      }

      if (this.stateT > 1.6) {
        this.root.position.y -= dt * 0.5;
      }

      if (this.stateT > 3.2) {
        this.removed = true;
      }

      this.model.uniforms.uE.value = Math.max(0, 1 - this.stateT);
      this.model.frame(dt, ctx.camera);
      return;
    }

    // trote por diagonales y galope por pares, según la prisa
    this.g += dt * (1.1 + this.speed * 0.34) * (this.speed > 0.15 ? 1 : 0);
    const gal = clamp((this.speed - 3.6) / 2, 0, 1);
    const amp = Math.min(1, this.speed / 2) * (0.42 + 0.34 * gal);
    const phase = (n) => {
      const trot = n === 'faR' || n === 'baL' ? 0 : 0.5;
      return (this.g + trot * (1 - gal) + GAIT[n] * gal) * TAU;
    };
    const breath = Math.sin(this.t * (3 + run * 4));

    for (const c of ['R', 'L']) {
      const f = phase('fa' + c);
      const b = phase('ba' + c);
      const lift = Math.max(0, Math.sin(f)) * amp;
      const liftB = Math.max(0, Math.sin(b)) * amp;
      B['fa' + c].rotation.x = -Math.cos(f) * amp - v.crouch * 2.2 + (fly ? -0.9 : 0);
      B['ft' + c].rotation.x = lift * 1.9 + v.crouch * 4.2 + (fly ? 0.35 : 0);
      B['fp' + c].rotation.x = lift * 0.9 - v.crouch * 2 + 0.05;
      B['ba' + c].rotation.x = -Math.cos(b) * amp - v.crouch * 2.4 + (fly ? 0.95 : 0);
      B['bt' + c].rotation.x = liftB * 1.1 + v.crouch * 4.4 + (fly ? 0.2 : 0);
      B['bp' + c].rotation.x = -liftB * 0.8 - v.crouch * 2 - (fly ? 0.5 : 0);
      B['or' + c].rotation.x = v.ear + breath * 0.05 - run * 0.3;
    }

    const bob = Math.sin(this.g * TAU * (gal > 0.5 ? 1 : 2));
    B.cuerpo.position.y = 0.86 - v.crouch * 0.9 + bob * 0.035 * amp * 2 + v.y;
    B.cuerpo.rotation.set(v.pitch + bob * 0.13 * gal, 0, 0);
    B.pecho.rotation.set(-bob * 0.12 * gal + breath * 0.012, 0, 0);
    // la cabeza mira a la presa aunque el cuerpo vaya de lado
    const look = clamp(
      wrap(Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z) - this.ry),
      -1.1,
      1.1,
    );
    v.side += (look - v.side) * Math.min(1, dt * 7);
    B.cuello.rotation.set(v.head * 0.55 + run * 0.35, v.side * 0.5, 0);
    B.head.rotation.set(v.head * 0.45 - run * 0.3, v.side * 0.45, 0);
    B.jaw.rotation.x = v.jaw;

    for (let i = 0; i < 4; i++) {
      B['cola' + i].rotation.set(
        (s === 'ladra' ? -0.35 : hurt ? 0.3 : -0.1 - run * 0.16) + Math.sin(this.t * 3 - i) * 0.06,
        Math.sin(this.t * 4 - i * 0.7) * 0.1,
        0,
      );
    }

    this.root.position.y = Math.min(0, this.state === 'spawn' ? this.stateT * 2.4 - 1.2 : 0);
    this.model.uniforms.uF.value = this.flash * 0.6;
    this.model.uniforms.uE.value = s === 'ladra' ? 2.4 : 1;
    this.model.frame(dt, ctx.camera);
  }
  dispose() {
    super.dispose();
    this.model.dispose();
  }
}

export const createWisp = (scene, type, o) => new Wisp(scene, type, o);
export const createHound = (scene, type, o) => new Hound(scene, type, o);

/** la cacería de Arawn: una fila de sabuesos que cruza la sala de punta a punta. No se le puede pegar */
export function createRide(scene, n, ancho) {
  if (!hound) {
    return null;
  }

  const dogs = Array.from({ length: n }, (_, i) => {
    const d = new Hound(scene, 'sabueso', { x: (i / (n - 1) - 0.5) * ancho, z: 0 });
    d.state = 'move';
    d.stateT = 9;
    d.ry = d.root.rotation.y = 0;
    d.off = (i % 2) * 0.9 + Math.random() * 0.4;
    d.root.visible = false;
    return d;
  });
  return {
    dogs,
    /** `z`: por dónde va la primera línea; `on`: si se ve */
    set(z, v, on, dt, ctx) {
      for (const d of dogs) {
        d.root.visible = on;

        if (on) {
          d.speed = v * 0.62;
          d.t += dt;
          d.pos.z = z - d.off;
          d.root.position.set(d.pos.x, 0, d.pos.z);
          d.pose(dt, ctx);
        }
      }
    },
  };
}
