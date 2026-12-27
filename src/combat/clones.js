// Danza de Sombras: dobles que corren, eligen presa y golpean con las animaciones del pícaro.
import { TAU, clamp, vec3 } from '../core/math.js';
import { game, player, tasks } from '../core/state.js';
import { fx, scene } from '../core/engine.js';
import { sfx } from '../core/feedback.js';
import { loadChampion } from '../characters/champion-assets.js';
import { createFighter } from '../characters/fighter.js';
import { HEROES } from '../characters/heroes/index.js';
import { collide } from '../player/movement.js';
import { abilityKit as kit } from './ability-kit.js';
import { damageEnemy } from './damage.js';
import { enemiesNear } from './targeting.js';

const HERO = 'picaro';
const MAX = 4;
const VIOLET = 0x9a5cff;
const COMBO = ['light1', 'light2', 'light3'];
const pool = [];
let loading = null;

/** prepara los dobles al elegir al pícaro, para que la primera danza no dé un tirón */
export function prepareClones() {
  loading ??= (async () => {
    const model = await loadChampion(HERO);

    for (let i = 0; i < MAX; i++) {
      const f = createFighter(scene, { ...HEROES[HERO], emissive: VIOLET }, model);

      for (const m of f.mats) {
        m.color.setRGB(0.1, 0.07, 0.17);
        m.userData.u.uRimC.value.set(VIOLET);
        m.userData.u.uRim.value = 3.2;
      }

      f.alert = true;
      f.setVisible(false);
      f.setShadow(false);
      pool.push(f);
      await f.loadTextures(1024);
    }
  })().catch((e) => {
    loading = null;
    console.warn('sombras', e.message);
  });
  return loading;
}

const approach = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

export function danceOfShadows(n, dur) {
  const ready = prepareClones();

  if (pool.length < n) {
    ready.then(() => pool.length >= n && danceOfShadows(n, dur));
    return;
  }

  const team = pool.filter((f) => !f.root.visible).slice(0, n);
  const outfit = game.run?.outfit;

  team.forEach((f, i) => {
    const a = player.ry + ((i + 0.5) / team.length) * TAU;
    f.reset();
    f.setOutfit(outfit || ['cabeza', 'torso', 'manos', 'cintura', 'pies', 'manto']);
    f.root.position.set(player.pos.x + Math.sin(a) * 1.1, 0, player.pos.z + Math.cos(a) * 1.1);
    f.root.rotation.y = player.ry;
    f.setVisible(true, 1024);
    f.setAlpha(0);
    f.shadow = { prey: null, wait: 0.12 + i * 0.09, hit: -1, step: i, v: 0 };
    fx.burst('ash', f.root.position.clone().setY(1), null, 1.1);
    fx.ring(f.root.position.clone().setY(0.04), { color: VIOLET, r0: 0.2, r1: 1.3, dur: 0.4 });
  });

  let t = 0;
  let finale = false;

  const strike = (f, clip, dmg, speed) => {
    const s = f.shadow;
    const c = f.CLIPS[clip];
    f.play(clip, { speed });
    s.hit = (c.events?.find((e) => e.name === 'hit')?.t ?? 0.1) / speed;
    s.wait = (c.dur / speed) * 0.82;
    s.dmg = dmg;
    s.heavy = clip === 'heavy';
  };

  const think = (f, i, dt) => {
    const s = f.shadow;
    const p = f.root.position;

    if (!s.prey || s.prey.dead || s.prey.removed || s.prey.off) {
      const L = enemiesNear(player.pos, 13);
      s.prey = L.length ? L[i % L.length] : null;
    }

    s.wait -= dt;

    if (s.hit > 0 && (s.hit -= dt) <= 0) {
      const e = s.prey;

      if (e && !e.dead) {
        const dir = vec3(e.pos.x - p.x, 0, e.pos.z - p.z).normalize();
        damageEnemy(e, s.dmg, {
          el: 'sombra',
          dir,
          knock: s.heavy ? 5 : 1,
          stagger: s.heavy ? 0.7 : 0.2,
          heavy: s.heavy,
          noCrit: true,
        });
        fx.impact(e.pos.clone().setY(1.1), dir, { element: 'sombra', scale: s.heavy ? 1.3 : 0.7 });

        if (s.heavy) {
          // el remate abre púas de sombra que alcanzan a los de al lado
          fx.spikes(p.clone().setY(0.03), dir, { element: 'sombra', len: 3.4 });
          kit.area({
            pos: e.pos,
            r: 2.4,
            el: 'sombra',
            dmg: 16,
            noReact: true,
            noMark: true,
            noCrit: true,
          });
        } else if (s.step % 3 === 0) {
          kit.shot({
            kind: 'soul',
            el: 'sombra',
            pos: p.clone().setY(1.2),
            dir,
            speed: 11,
            range: 9,
            r: 0.4,
            dmg: 10,
            home: 5,
            noShake: true,
            noMark: true,
            noReact: true,
          });
        }
        sfx('dagger', e.pos, { vol: 0.55 });
      }
    }

    // sin presa vuelven a escoltar al campeón
    const e = s.prey;
    const tx = e ? e.pos.x : player.pos.x + Math.sin(i * 1.7) * 1.6;
    const tz = e ? e.pos.z : player.pos.z + Math.cos(i * 1.7) * 1.6;
    const dx = tx - p.x;
    const dz = tz - p.z;
    const d = Math.hypot(dx, dz) || 1;
    const reach = e ? (e.radius || 0.5) + 0.95 : 0.4;
    const busy = s.wait > 0;
    s.v += ((busy || d < reach ? 0 : 10.5) - s.v) * (1 - Math.exp(-dt * 14));
    // rodean a la presa en vez de amontonarse
    const bend = e && d > 2 ? (i % 2 ? 0.35 : -0.35) : 0;
    const a = Math.atan2(dx, dz) + bend;
    f.root.rotation.y = approach(f.root.rotation.y, a, 1 - Math.exp(-dt * 16));
    const step = Math.min(s.v * dt, Math.max(0, d - reach * 0.9));
    p.x += Math.sin(a) * step;
    p.z += Math.cos(a) * step;
    collide(p, 0.35);
    f.loco.vx = 0;
    f.loco.vz = s.v;

    if (!busy && e && d < reach + 0.15 && t < dur) {
      strike(f, COMBO[s.step++ % 3], 13, 1.15);
    }
  };

  const leave = () => {
    for (const f of team) {
      f.setVisible(false);
      f.setAlpha(1);
      f.setDissolve(0);
      f.shadow = null;
    }

    team.length = 0;
  };

  tasks.push({
    up(dt) {
      t += dt;

      if (!finale && t >= dur) {
        finale = true;

        // remate: todas caen a la vez
        for (const f of team) {
          const s = f.shadow;
          const e = s.prey;

          if (e && !e.dead) {
            const a = Math.atan2(f.root.position.x - e.pos.x, f.root.position.z - e.pos.z);
            const r = (e.radius || 0.5) + 0.95;
            f.root.position.set(e.pos.x + Math.sin(a) * r, 0, e.pos.z + Math.cos(a) * r);
            f.root.rotation.y = a + Math.PI;
            s.v = 0;
            strike(f, 'heavy', 28, 1.2);
          }
        }
      }

      const out = clamp((t - dur - 0.55) / 0.35, 0, 1);

      team.forEach((f, i) => {
        think(f, i, dt);
        f.setAlpha(Math.min(1, t / 0.25));
        f.flash(VIOLET, 0.2 + 0.05 * Math.sin(t * 9 + i));
        f.setDissolve(out);
        f.update(dt, dt);
      });

      if (out >= 1) {
        for (const f of team) {
          fx.burst('ash', f.root.position.clone().setY(1), null, 0.8);
        }

        leave();
        return false;
      }

      return team.length > 0;
    },
    end: leave,
  });
}
