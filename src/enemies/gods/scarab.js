// Crías de Jepri: pequeñas, rápidas y muchas. Corren hacia su padre para curarlo; si te cruzas, muerden.
import * as THREE from 'three';
import { game, player } from '../../core/state.js';
import { NPC } from '../../core/config.js';
import { buildAnomaly, loadAnomaly } from '../anomaly-model.js';

const S = 0.4;
let data = null;

export async function loadScarab() {
  data ??= await loadAnomaly('jepri');
}

class Scarab {
  constructor(scene, god, pos) {
    Object.assign(this, {
      scene,
      god,
      type: 'escarabajo',
      label: 'Cría de Jepri',
      tier: 1,
      element: 'fuego',
      hp: 150 * NPC.hp,
      maxHp: 150 * NPC.hp,
      radius: 0.6,
      height: 0.9,
      kit: { ai: 'melee' },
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
      c: { mass: 1, scale: S },
      cool: Math.random(),
      ry: 0,
      g: Math.random(),
      stunT: 0,
    });
    this.pos = pos.clone();
    this.vel = new THREE.Vector3();
    this.push = new THREE.Vector3();
    this.dir = new THREE.Vector3(0, 0, 1);
    this.root = new THREE.Group();
    this.model = buildAnomaly(data, { color: 0xff9a2c });
    this.model.root.scale.setScalar(S);
    this.root.add(this.model.root);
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
    this.stunT = 2;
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
    this.model.uniforms.uF.value = 0.7;

    if (h.stagger !== 0) {
      this.stunT = Math.max(this.stunT, 0.22);

      if (h.dir) {
        this.vel.addScaledVector(h.dir, 5);
      }
    }

    if (this.hp <= 0) {
      this.dead = true;
      this.stateT = 0;
      this.ctx?.fx.burst('stone', this.pos.clone().setY(0.4), null, 0.8);
      return { killed: true };
    }

    return { killed: false };
  }
  update(dt, ctx) {
    this.ctx = ctx;
    this.stateT += dt;

    for (const k in this.status) {
      this.status[k] = Math.max(0, this.status[k] - dt);
    }

    this.pos.addScaledVector(this.vel, dt);
    this.vel.multiplyScalar(Math.exp(-dt * 7));
    const B = this.model.bones;

    if (this.dead) {
      this.model.root.rotation.z = Math.min(Math.PI, this.stateT * 9);
      this.model.root.position.y = Math.min(1, this.stateT * 3) * 1.6 * S;

      if (this.stateT > 1.4) {
        this.root.position.y -= dt;
      }

      if (this.stateT > 2.2) {
        this.removed = true;
      }

      this.model.frame(dt, ctx.camera);
      return;
    }

    if (this.state === 'spawn' && this.stateT > 0.5) {
      this.state = 'move';
    }

    this.stunT = Math.max(0, this.stunT - dt);
    const idle = this.stunT > 0 || this.status.freeze > 0 || this.status.root > 0;

    if (!idle && ctx.ai !== false && this.state === 'move') {
      const near = Math.hypot(player.pos.x - this.pos.x, player.pos.z - this.pos.z);
      const g = this.god && !this.god.dead ? this.god : null;
      const to = g && near > 4 ? g.pos : player.pos;
      const dx = to.x - this.pos.x;
      const dz = to.z - this.pos.z;
      const d = Math.hypot(dx, dz) || 1;
      const a = Math.atan2(dx, dz) - this.ry;
      this.ry += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 7);
      this.cool -= dt;

      if (to === player.pos && d < 1.5) {
        if (this.cool <= 0) {
          this.cool = 1.3;
          this.bite = 0.3;
          ctx.sfx('jaws', this.pos);
        }
      } else {
        const v = (this.status.slow > 0 ? 2 : 4.6) * dt;
        this.pos.x += (dx / d) * v;
        this.pos.z += (dz / d) * v;
        this.g += dt * 4;
      }

      if (g && to === g.pos && d < 2.4) {
        g.hp = Math.min(g.maxHp, g.hp + g.maxHp * 0.012);
        ctx.fx.nova(g.pos.clone().setY(0.05), { element: 'fuego', r: 3, dur: 0.3 });
        ctx.sfx('heal', g.pos);
        this.dead = true;
        this.stateT = 0;
      }
    }

    if (this.bite > 0 && (this.bite -= dt) <= 0) {
      this.dir.set(Math.sin(this.ry), 0, Math.cos(this.ry));
      ctx.meleeHit({
        pos: this.pos.clone(),
        dir: this.dir.clone(),
        range: 1.7,
        arc: 1.8,
        dmg: 15,
        heavy: false,
        e: this,
      });
    }

    this.dir.set(Math.sin(this.ry), 0, Math.cos(this.ry));
    this.root.position.set(this.pos.x, Math.min(0, this.stateT * 2 - 1), this.pos.z);
    this.root.rotation.y = this.ry;

    for (const [s, q] of [
      ['R', -1],
      ['L', 1],
    ]) {
      for (let i = 0; i < 3; i++) {
        const w = (this.g + ((i + (q > 0 ? 1 : 0)) % 2) * 0.5) * 6.283;
        B[`f${s}${i}`].rotation.set(0, -q * Math.cos(w) * 0.36, q * Math.max(0, Math.sin(w)) * 0.3);
      }

      B['ala' + s].scale.setScalar(0.6);
    }

    B.head.rotation.x = this.bite > 0 ? -0.4 : 0;
    this.model.frame(dt, ctx.camera);
  }
  dispose() {
    this.removed = true;
    this.root.removeFromParent();
    this.model.dispose();
  }
}

export const createScarab = (scene, type, { x, z }) =>
  new Scarab(scene, null, new THREE.Vector3(x, 0, z));

export function spawnScarab(scene, god, pos) {
  const e = new Scarab(scene, god, pos);
  god.ctx.enemies.push(e);
  game.run?.onSpawn?.(e);
  e.add = true;
  return e;
}
