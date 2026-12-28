// Herramientas que reciben las habilidades (skills.js) para actuar sobre el mundo.
import { TAU, angleDelta, clamp, vec3 } from '../core/math.js';
import { CFG, options } from '../core/config.js';
import {
  aim,
  aimPoint,
  enemies,
  forward,
  game,
  player,
  projectiles,
  tasks,
} from '../core/state.js';
import { dirT, tmp } from '../core/scratch.js';
import { fx, openDoor, room, scene } from '../core/engine.js';
import { createZone, damageArea, heal, lightningBolt, runAfter } from './areas.js';
import { danceOfShadows } from './clones.js';
import { damageEnemy } from './damage.js';
import { meleeStrike } from './melee.js';
import { MAX_BARRIER, MAX_FURY, reduceCooldowns } from './passives.js';
import { oficio } from './craft.js';
import { fireProjectile } from './projectiles.js';
import { soulPaid } from './ultimate-rules.js';
import { applyStatus } from './statuses.js';
import { kindle } from './vigil.js';
import { directionTo, distanceToLine, enemiesNear, nearestToAim } from './targeting.js';
import { bodyCenter, elementColor, hitStop, sfx, shake } from '../core/feedback.js';
import { enemyContext, hiddenPlayer } from '../enemies/enemy-context.js';
import { addAfterimage } from '../player/afterimages.js';
import { collide } from '../player/movement.js';

/** arcos lanzados que aún no vuelven */
const flying = new Set();

export const abilityKit = {
  fx,
  P: player,
  after: runAfter,
  area: damageArea,
  zone: createZone,
  near: enemiesNear,
  bolt: lightningBolt,
  hurt: damageEnemy,
  heal,
  shake,
  sfx,
  mid: bodyCenter,
  stop: hitStop,
  fwd: () => forward(vec3()),
  pos: () => player.pos.clone(),
  ry: () => player.ry,
  dust: (a) => room.shakeDust(a),
  light: (p, c, i, d) => room.pulseLight(p, c, i, d),
  iframes: (t) => {
    player.iframes = Math.max(player.iframes, t);
  },
  push: (d, k) => player.push.addScaledVector(d, k),
  at: (d, y = 0.03) => player.pos.clone().addScaledVector(forward(dirT), d).setY(y),
  hand: () => player.pos.clone().addScaledVector(forward(dirT), 0.6).setY(1.35),
  aimDist: () => Math.hypot(aimPoint.x - player.pos.x, aimPoint.z - player.pos.z),
  aimPoint(max) {
    const d = vec3(aimPoint.x - player.pos.x, 0, aimPoint.z - player.pos.z);
    const L = d.length();

    if (L > max) {
      d.multiplyScalar(max / L);
    }

    const p = player.pos.clone().add(d);
    p.x = clamp(p.x, -CFG.hx, CFG.hx);
    p.z = clamp(p.z, -CFG.hz, CFG.hz);
    return p.setY(0);
  },
  nearAim: (max) => nearestToAim(max, 0.5),
  time: () => game.time,
  status: applyStatus,
  cool: (s, skip, only) => reduceCooldowns(s, skip, only),
  fury(n) {
    player.fury = Math.min(MAX_FURY, player.fury + n);
    player.furyT = oficio('m') ? 7 : 5;
    fx.fury?.(game.hero.root, player.fury / MAX_FURY);
  },
  barrier(n) {
    player.barrier = Math.min(MAX_BARRIER + 30, Math.max(player.barrier, 0) + n);
    sfx('barrier_gain', player.pos, { vol: 0.6 });
  },
  blood(n) {
    soulPaid(n);
    player.hp = Math.max(1, player.hp - n);
    fx.burst('blood', player.pos.clone().setY(1.2), null, 0.7);
  },
  buff(id, label, t, o) {
    player.dmgB = o.dmg || 1;
    player.dmgT = t;
    buffs.set(id, { id, label, end: game.time + t });
  },
  drain(e, n) {
    if (!player.alive) {
      return;
    }

    const h = Math.min(player.maxHp - player.hp, n);
    player.hp += Math.max(0, h);

    if (!(e._dr > game.time)) {
      e._dr = game.time + 0.18;
      fx.drain?.(bodyCenter(e, vec3()), player.pos.clone().setY(1.2));
      sfx('drain', player.pos, { vol: 0.35 });
    }
  },
  tick(dur, every, fn, end) {
    let t = 0;
    let k = 0;
    let i = 0;
    tasks.push({
      up(dt) {
        t += dt;
        k -= dt;

        if (k <= 0) {
          k += every;
          fn(i++);
        }

        if (t >= dur || !player.alive) {
          end?.();
          return false;
        }

        return true;
      },
      end() {
        end?.();
      },
    });
  },
  behind(e) {
    addAfterimage();
    const a = e.ry ?? Math.atan2(player.pos.x - e.pos.x, player.pos.z - e.pos.z);
    player.pos.set(
      e.pos.x - Math.sin(a) * (e.radius + 0.9),
      0,
      e.pos.z - Math.cos(a) * (e.radius + 0.9),
    );
    collide(player.pos, player.radius);
    player.ry = Math.atan2(e.pos.x - player.pos.x, e.pos.z - player.pos.z);
    game.hero.root.rotation.y = player.ry;
  },
  moveTo(p) {
    addAfterimage();
    player.pos.copy(p).setY(0);
    collide(player.pos, player.radius);
  },
  reflect(r) {
    for (const s of projectiles.slice()) {
      if (
        s.owner === 'enemy' &&
        !s.dead &&
        Math.hypot(s.pos.x - player.pos.x, s.pos.z - player.pos.z) < r
      ) {
        s.dead = true;
        fireProjectile({
          kind: s.kind,
          el: 'luz',
          pos: s.pos.clone(),
          dir: s.dir.clone().negate(),
          speed: s.speed * 1.6,
          dmg: s.dmg * 1.6,
          r: s.r + 0.1,
          range: 20,
          pierce: 1,
          heavy: true,
        });
      }
    }
  },
  melee: (o) => meleeStrike({ ...o }),
  shot: (o) => fireProjectile(o),
  throwShield(o) {
    player.shield = false;
    game.hero.setShieldVisible(false);
    sfx('shield_throw');
    const s = fireProjectile({
      kind: 'shield',
      pos: abilityKit.at(0.9, 1.15),
      dir: forward(vec3()),
      speed: 20,
      dmg: o.dmg,
      el: o.el,
      r: 0.45,
      range: 13,
      pierce: 99,
      knock: 4,
      stagger: 0.6,
      shield: true,
      b: o.bounces,
      onHit: o.onHit,
    });

    if (!s) {
      player.shield = true;
      game.hero.setShieldVisible(true);
      return;
    }

    const m = game.hero.shieldMesh.clone(true);
    m.visible = true;
    m.position.set(0, 0, 0);
    m.rotation.set(0, 0, 0);
    s.vis.obj.add(m);
  },
  boom(p, r, o) {
    fx.burst('stone', p, null, o.small ? 0.7 : 1.4);
    fx.nova(p, { element: o.el, r, dur: 0.35 });
    damageArea({ pos: p, r, heavy: !o.small, ...o });
    sfx(o.small ? 'bomb' : 'explosion', p);
    shake(o.small ? 0.25 : 0.5);
    room.pulseLight(p.clone().setY(1), elementColor(o.el), o.small ? 14 : 26, 0.3);
    fx.decal('scorch', p, r * 0.8);
  },
  ring(p, n, f) {
    for (let i = 0; i < n; i++) {
      const a = player.ry + (i / n) * TAU;
      f(vec3(Math.sin(a), 0, Math.cos(a)), i);
    }
  },
  line(o) {
    const hit = new Set();
    let L = 0;
    let n = 0;
    tasks.push({
      up(dt) {
        L += o.speed * dt;

        while (o.tick && n * 1.6 < L && n * 1.6 < o.len) {
          o.tick(o.from.clone().addScaledVector(o.dir, n * 1.6), n);
          n++;
        }

        for (const e of enemies) {
          if (e.dead || hit.has(e)) {
            continue;
          }

          const x = (e.pos.x - o.from.x) * o.dir.x + (e.pos.z - o.from.z) * o.dir.z;

          if (x < L + 0.5 && x > -0.5 && distanceToLine(e, o.from, o.dir, o.len) < o.w) {
            hit.add(e);
            damageEnemy(e, o.dmg, { ...o, dir: o.dir.clone() });
          }
        }

        return L < o.len;
      },
    });
  },
  lineHit(p, d, L, w, o) {
    for (const e of enemies) {
      if (!e.dead && distanceToLine(e, p, d, L) < w) {
        damageEnemy(e, o.dmg, { ...o, dir: d.clone() });
      }
    }
  },
  /** arrastra a un enemigo hacia un punto; a los grandes, mucho menos */
  pull(e, p, k) {
    const d = directionTo(e, p);
    const far = Math.hypot(e.pos.x - p.x, e.pos.z - p.z);
    const f = (e.tier >= 5 ? 0.08 : e.tier >= 3 ? 0.4 : 1) * k * Math.min(1, far / 2.5);
    e.vel.x -= d.x * f;
    e.vel.z -= d.z * f;
  },
  kindle: (n) => kindle(n, 'don'),
  /** la puerta de la definitiva: { night(), dawn() } */
  door(p, ry, k) {
    const h = openDoor.open(p, ry, k);
    room.pulseLight(p.clone().setY(1.6), 0x7a3cff, 14, 0.6);
    fx.burst('stone', p.clone().setY(0.1), null, 1.6);
    fx.ring(p.clone().setY(0.05), { color: 0x9a5cff, r0: 0.6, r1: 4.5 * k + 1.5, dur: 0.5 });
    return {
      night() {
        h.night();
        enemyContext.gloom(k < 1 ? 0.7 : 0.52);
        room.pulseLight(p.clone().setY(1.8), 0x7a3cff, 26, 1.2);
      },
      dawn() {
        h.dawn();
        enemyContext.gloom(1);
      },
    };
  },
  /** el alba sale de golpe por la puerta */
  dawn(p, r, k) {
    if (player.act) {
      player.act.lock = false;
    }

    fx.nova(p, { element: 'luz', r, dur: 0.7 });
    fx.nova(p, { element: 'luz', r: r * 0.55, dur: 0.4 });
    fx.pillar(player.pos.clone().setY(0.03), { color: 0xffd27a, h: 9 * k + 3, dur: 0.8, w: 1.4 });

    for (let i = 0; i < (k < 1 ? 4 : 9); i++) {
      runAfter(0.06 + i * 0.045, () => {
        const a = i * 2.4;
        fx.strike(p.clone().add(vec3(Math.sin(a) * r * 0.62, 0, Math.cos(a) * r * 0.62)), {
          element: 'luz',
          scale: 0.7,
        });
      });
    }

    room.pulseLight(player.pos.clone().setY(2.2), 0xffc060, k < 1 ? 34 : 60, 0.9);
    game.flash = options.destellos ? 0.04 : k < 1 ? 0.08 : 0.15;
    game.slowMotionT = game.slowMotionMax = k < 1 ? 0.2 : 0.4;
    hitStop(0.09);
    sfx('explosion', player.pos, { vol: 0.8, pitch: 0.8 });
    sfx('fury_max', player.pos, { pitch: 0.8 });
    sfx('thunder', player.pos, { vol: 0.6, pitch: 0.7 });
  },
  wave(o) {
    const hit = new Set();
    let t = 0;
    tasks.push({
      up(dt) {
        t += dt;
        const r = o.r * Math.min(1, t / o.dur);

        for (const e of enemiesNear(o.pos, r)) {
          if (!hit.has(e)) {
            hit.add(e);
            damageEnemy(e, o.dmg, { ...o, dir: directionTo(e, o.pos) });
          }
        }

        return t < o.dur;
      },
    });
  },
  trap(o) {
    const p = player.pos
      .clone()
      .add(o.off || tmp.set(0, 0, 0))
      .setY(0.03);
    const h = fx.zone?.('trap', p, { r: o.r, dur: o.life, element: o.el });
    let t = 0;
    tasks.push({
      up(dt) {
        t += dt;

        if (t > o.arm && enemiesNear(p, o.r).length) {
          h?.end?.();
          o.onFire(p);
          return false;
        }

        if (t >= o.life) {
          h?.end?.();
        }

        return t < o.life;
      },
      end() {
        h?.end?.();
      },
    });
  },
  leap(v, t) {
    player.leapV.copy(forward(dirT)).multiplyScalar(v / t);
    player.leapT = t;
    fx.burst('dust', tmp.copy(player.pos).setY(0.1), null, 1);
  },
  dome(o) {
    const z = createZone('dome', player.pos, { ...o, block: true });
    return z;
  },
  orbit(o) {
    const h = fx.orbit?.(game.hero.root, { element: o.el, r: o.r, dur: o.dur });
    let t = 0;
    let k = 0;
    const anchor = game.hero.root;
    buffs.set('orbit', {
      id: 'orbit',
      label: 'Incensario',
      end: game.time + o.dur,
    });
    tasks.push({
      up(dt) {
        t += dt;
        k -= dt;

        if (k <= 0) {
          k = o.every;

          for (const e of enemiesNear(player.pos, o.r + 0.5)) {
            damageEnemy(e, o.dmg, {
              el: o.el,
              knock: 2,
              quiet: true,
              stagger: 0.15,
              dir: directionTo(e, player.pos),
            });
          }
        }

        if (anchor !== game.hero.root && !anchor.visible) {
          anchor.position.copy(player.pos);
        }

        if (t >= o.dur) {
          h?.end?.();
        }

        return t < o.dur;
      },
      end() {
        h?.end?.();
      },
    });
  },
  channelBeam(o) {
    const b = fx.beam?.({ element: o.el, width: o.w });
    let t = 0;
    let k = 0;
    const me = player.act;

    if (me) {
      me.et = o.dur + 0.35;
      me.dur = Math.max(me.dur, o.dur + 0.4);
    }

    sfx('zone_luz');
    tasks.push({
      up(dt) {
        t += dt;
        k -= dt;

        if (!player.alive || player.act !== me || t > o.dur) {
          b?.end?.();
          return false;
        }

        if (me._rt !== game.time) {
          me._rt = game.time;
          player.ry += clamp(angleDelta(Math.atan2(aim.x, aim.z), player.ry), -2.6 * dt, 2.6 * dt);
        }

        const oy = player.ry + (o.off || 0);
        const d = vec3(Math.sin(oy), 0, Math.cos(oy));
        const a = abilityKit.hand();
        let L = o.len;

        for (const c of room.colliders) {
          const x = (c.x - a.x) * d.x + (c.z - a.z) * d.z;

          if (x > 0 && x < L && Math.abs((c.x - a.x) * d.z - (c.z - a.z) * d.x) < c.r) {
            L = Math.max(1, x - c.r);
          }
        }

        b?.set?.(a, a.clone().addScaledVector(d, L));

        if (k <= 0) {
          k = o.every;

          for (const e of enemies) {
            if (!e.dead && distanceToLine(e, a, d, L) < o.w) {
              damageEnemy(e, o.dmg * (1 + (o.ramp || 0) * Math.min(1, t / o.dur)), {
                el: o.el,
                dir: d,
                leech: o.leech,
                knock: 0.8,
                stagger: 0.15,
                quiet: true,
                noCrit: true,
              });
            }
          }

          shake(0.07);
        }

        return true;
      },
      end() {
        b?.end?.();
      },
    });
  },
  bomb(p, o) {
    const a = abilityKit.at(0.5, 1.4);
    const v = fx.projectile('bomb', { element: o.el });

    if (!v) {
      return runAfter(o.t, () => o.onLand(p));
    }

    let t = 0;
    tasks.push({
      up(dt) {
        t += dt;
        const u = Math.min(1, t / o.t);
        v.obj.position.lerpVectors(a, p, u);
        v.obj.position.y = 1.4 * (1 - u) + Math.sin(u * Math.PI) * 2.2;
        v.update(dt);

        if (u >= 1) {
          v.end(p);
          o.onLand(p.clone().setY(0.05));
          return false;
        }

        return true;
      },
      end() {
        v.end();
      },
    });
  },
  wall(o) {
    const f = forward(vec3());
    const h = fx.wall?.(player.pos.clone().addScaledVector(f, 2.6).setY(0), f, {
      element: o.el,
      len: 5.6,
      dur: o.dur,
    });
    const cs = [];

    for (let i = -3; i <= 3; i++) {
      const a = player.ry + i * 0.3;
      const c = {
        x: player.pos.x + Math.sin(a) * 2.9,
        z: player.pos.z + Math.cos(a) * 2.9,
        r: 0.55,
        wall: true,
      };
      cs.push(c);
      room.colliders.push(c);
    }

    let t = 0;
    let done = false;
    const W = {
      pos: player.pos.clone().addScaledVector(f, 2.9),
      shatter(d) {
        if (done) {
          return;
        }

        fin();
        h?.shatter?.(d);
        sfx('shatter', W.pos);
        shake(0.5);
        o.onShatter(W.pos, d.clone());
      },
    };

    const fin = () => {
      done = true;

      for (const c of cs) {
        const i = room.colliders.indexOf(c);

        if (i >= 0) {
          room.colliders.splice(i, 1);
        }
      }

      const i = walls.indexOf(W);

      if (i >= 0) {
        walls.splice(i, 1);
      }
    };

    walls.push(W);
    tasks.push({
      up(dt) {
        t += dt;

        if (done) {
          return false;
        }

        if (t > o.dur) {
          fin();
          h?.end?.();
          return false;
        }

        return true;
      },
      end() {
        fin();
        h?.end?.();
      },
    });
    return W;
  },
  stick(e, o) {
    if (e._sk) {
      e._sk.n++;
      e._sk.t = Math.min(e._sk.t, 0.35);
      return;
    }

    const S = (e._sk = { t: o.dur, n: 1 });
    const h = fx.sticky?.(e.root, { element: o.el, dur: o.dur });
    let k = 0;
    tasks.push({
      up(dt) {
        S.t -= dt;
        k -= dt;

        if (k <= 0) {
          k = Math.max(0.07, S.t * 0.22);
          sfx('sticky_tick', e.pos, { pitch: 1.6 - S.t * 0.4, vol: 0.6 });
        }

        if (S.t <= 0 || e.dead) {
          h?.end?.();
          e._sk = null;
          o.onBoom(e.pos.clone().setY(0.05), S.n);
          return false;
        }

        return true;
      },
      end() {
        h?.end?.();
        e._sk = null;
      },
    });
  },
  /** vacía el carcaj y dice cuántas flechas enteras había */
  emptyQuiver() {
    const n = options.noCooldown ? 5 : Math.floor(player.carcaj);
    player.carcaj = 0;
    return n;
  },
  onLine: distanceToLine,
  /** el arco de cuchillas sale girando, muerde donde llega y vuelve a la mano */
  throwBow(o) {
    const hero = game.hero;
    const W = hero.weapon;

    if (!W.copy) {
      return;
    }

    const color = elementColor(o.el);
    const m = W.copy();
    const from = player.pos.clone().setY(1.15);
    const dir = forward(vec3());
    const to = from.clone().addScaledVector(dir, o.dist);
    const out = 0.16 + o.dist * 0.03;
    const last = new Map();
    let t = 0;
    let k = 0;
    m.position.copy(from);
    scene.add(m);
    player.bowOut = true;
    W.L.visible = false;
    flying.add(m);
    sfx('shield_throw', player.pos, { pitch: 0.9 });

    const end = (caught) => {
      m.removeFromParent();

      // con dos arcos en el aire, la mano espera al segundo
      if (flying.delete(m) && !flying.size) {
        player.bowOut = false;
        W.L.visible = true;

        if (caught && player.alive && !player.act && game.hero === hero) {
          hero.play('atrapa', { fade: 0.05 });
        }
      }
    };

    const back = from.clone();
    tasks.push({
      up(dt) {
        t += dt;
        const lat = (o.side || 0) * 3.2;

        if (t < out + o.stay) {
          const u = Math.min(1, t / out);
          m.position.lerpVectors(from, to, 1 - (1 - u) ** 2);
          m.position.x += dir.z * lat * Math.sin(u * Math.PI);
          m.position.z -= dir.x * lat * Math.sin(u * Math.PI);
          back.copy(m.position);
        } else {
          const u = Math.min(1, (t - out - o.stay) / (out * 1.05));
          m.position.lerpVectors(back, tmp.copy(player.pos).setY(1.15), u * u);
          m.position.x += dir.z * lat * 0.5 * Math.sin(u * Math.PI);
          m.position.z -= dir.x * lat * 0.5 * Math.sin(u * Math.PI);

          if (u >= 1) {
            sfx('block', player.pos, { vol: 0.5, pitch: 1.3 });
            end(true);
            return false;
          }
        }

        m.rotation.y -= dt * 24;
        m.rotation.z = Math.sin(t * 7) * 0.12;

        if ((k -= dt) <= 0) {
          k = 0.13;
          fx.ring(m.position.clone(), {
            color,
            r0: 0.5,
            r1: 1.25,
            dur: 0.2,
            y: m.position.y,
          });
          sfx('swing_light', m.position, { pitch: 1.3, vol: 0.35 });
        }

        for (const e of enemiesNear(m.position, o.r - 0.5)) {
          if (!(last.get(e) > t)) {
            last.set(e, t + o.every);
            damageEnemy(e, o.dmg, {
              el: o.el,
              knock: 1,
              stagger: 0.3,
              status: o.status,
              dir: directionTo(e, m.position),
            });
            lightningBolt(m.position.clone(), bodyCenter(e).clone(), o.el);
          }
        }

        return true;
      },
      end: () => end(false),
    });
  },
  rods: [],
  rod(p, o) {
    const z = createZone('rod', p, { r: o.r, dur: o.dur, el: o.el, dps: 0 });
    const R = { pos: p.clone().setY(1.5), z };
    abilityKit.rods.push(R);
    let k = 0.3;
    tasks.push({
      up(dt) {
        if ((k -= dt) <= 0) {
          k = o.every;

          for (const e of enemiesNear(p, o.r).slice(0, 2)) {
            lightningBolt(R.pos, bodyCenter(e).clone(), o.el);
            damageEnemy(e, o.dmg, {
              el: o.el,
              knock: 0.5,
              stagger: 0.25,
              dir: directionTo(e, p),
              quiet: true,
            });
          }

          sfx('rod', p, { vol: 0.5 });
        }

        if (z.t <= 0) {
          abilityKit.rods.splice(abilityKit.rods.indexOf(R), 1);
          return false;
        }

        return true;
      },
      end() {
        abilityKit.rods.length = 0;
      },
    });
  },
  tie(p, o) {
    const L = enemiesNear(p, o.r).slice(0, o.max);
    const c = p.clone().setY(0.4);
    const hs = L.map((e) =>
      fx.tether?.(
        () => c,
        () => bodyCenter(e, vec3()),
        { element: o.el },
      ),
    );

    for (const e of L) {
      damageEnemy(e, o.dmg, { el: o.el, knock: 0, dir: directionTo(e, p) });
      applyStatus(e, 'root', o.dur);
    }

    let t = 0;
    tasks.push({
      up(dt) {
        t += dt;

        for (const e of L) {
          if (!e.dead) {
            const d = directionTo(e, p);
            const D = Math.hypot(e.pos.x - p.x, e.pos.z - p.z);

            if (D > 0.9) {
              const k = (e.tier >= 3 ? 0.35 : 1) * o.pull * dt;
              e.pos.x -= d.x * k;
              e.pos.z -= d.z * k;
            }
          }
        }

        if (t > o.dur) {
          for (const h of hs) {
            h?.end?.();
          }

          o.onEnd(p);
          return false;
        }

        return true;
      },
      end() {
        for (const h of hs) {
          h?.end?.();
        }
      },
    });
  },
  iceblock(t, cb) {
    const h = fx.iceblock?.(game.hero.root, { dur: t });
    player.iframes = Math.max(player.iframes, t + 0.15);
    const a = player.act;

    if (a) {
      a.et = t + 0.1;
      a.dur = Math.max(a.dur, t + 0.15);
    }

    runAfter(t, () => {
      h?.shatter?.();
      sfx('shatter');
      cb();
    });
  },
  returnShots(list, o) {
    for (const p of list) {
      fireProjectile({
        kind: 'frostDagger',
        el: o.el,
        pos: p,
        dir: player.pos.clone().sub(p),
        speed: 8,
        dmg: o.dmg,
        r: 0.3,
        range: 40,
        pierce: 99,
        toP: true,
        knock: -2,
        stagger: 0.3,
        noShake: true,
      });
    }
  },
  blink(d) {
    addAfterimage();
    const dir = forward(vec3());
    const a = player.pos.clone();

    for (let i = 0; i < 20; i++) {
      player.pos.addScaledVector(dir, d / 20);
      const x = player.pos.x;
      const z = player.pos.z;
      collide(player.pos, player.radius);

      if (Math.hypot(player.pos.x - x, player.pos.z - z) > 0.3) {
        break;
      }
    }

    fx.burst('sparks', a.setY(1), null, 0.8);
    return player.pos.clone();
  },
  stealth(t) {
    player.stealth = t;
    player.crit = t + 0.5;
    game.hero.setAlpha?.(0.28);
    hiddenPlayer.pos.copy(player.pos);
    buffs.set('stealth', {
      id: 'stealth',
      label: 'Invisible',
      end: game.time + t,
    });
  },
  clones: danceOfShadows,
};

export const buffs = new Map();

export const walls = [];
