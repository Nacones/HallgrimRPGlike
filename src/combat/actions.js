// Acciones animadas: arranque, estelas y eventos de los clips.
import { randomBetween, vec3 } from '../core/math.js';
import { game, player } from '../core/state.js';
import { fighters } from '../core/engine.js';
import { abilityKit } from './ability-kit.js';
import { lightningBolt } from './areas.js';
import { damageEnemy } from './damage.js';
import { reduceCooldowns } from './passives.js';
import { fireProjectile } from './projectiles.js';
import { addPulse } from './pulse.js';
import { bodyCenter, sfx } from '../core/feedback.js';
import { ui } from '../ui/interface.js';

const clipEventTime = (n, k, d) =>
  game.hero.anim.clips[n]?.events?.find((e) => e.name === k)?.t ?? d;

export function endTrails() {
  game.trail?.end();
  game.trail2?.end();
  game.trail = game.trail2 = null;
}

export function startAction(name, o = {}) {
  if (!game.hero.anim.clips[name]) {
    console.warn('sin clip', game.heroId, name);
    name = 'light1';
  }

  const d = game.hero.play(name, {
    ...(o.fade != null && { fade: o.fade }),
    speed: o.speed || 1,
    hold: !!o.hold,
  });
  endTrails();
  const sp = o.speed || 1;
  game.fired = 0;
  player.act = {
    name,
    t: 0,
    dur: o.loop ? 1e9 : d,
    sp,
    ht: clipEventTime(name, 'hit', 0.15) / sp,
    et: (o.end ?? clipEventTime(name, 'end', (game.hero.anim.clips[name].dur || 0.5) * 0.8)) / sp,
    ...o,
  };
  return player.act;
}

const onClipEvent = (n) => {
  if (n === 'hit' && player.act) {
    const a = player.act;
    a.fired = true;
    a.hit?.(game.fired++);
  }
};

export function wireHero(f) {
  f.anim.onEvent = onClipEvent;
  f.onStep = () =>
    sfx('footstep_stone', player.pos, {
      vol: 0.35,
      pitch: randomBetween(0.9, 1.1),
    });
}

Object.values(fighters).forEach(wireHero);

export const trailColor = () =>
  game.heroId === 'picaro'
    ? 0xd9c2ff
    : game.heroId === 'sacerdote'
      ? 0xffe2a0
      : game.heroId === 'brujo'
        ? 0x9dffc0
        : 0x9fdcff;

export const denyCommand = (k) => {
  ui.flashSkill(k);
  game.buffered = null;
};

export const shootArrow = (a, o) =>
  fireProjectile({
    kind: 'arrowHero',
    pos: abilityKit.at(0.8, 1.35),
    dir: vec3(Math.sin(a), 0, Math.cos(a)),
    speed: 27,
    range: 17,
    r: 0.2,
    knock: 1.5,
    stagger: 0.25,
    onHit(s, e) {
      if (!s._c) {
        s._c = 1;
        reduceCooldowns(0.16);
        addPulse(2.6);
      }

      for (const R of abilityKit.rods) {
        if (Math.hypot(e.pos.x - R.pos.x, e.pos.z - R.pos.z) < 9 && !e.dead) {
          lightningBolt(R.pos, bodyCenter(e).clone(), 'rayo');
          damageEnemy(e, 16, {
            el: 'rayo',
            dir: s.dir.clone(),
            knock: 1,
            quiet: true,
          });
        }
      }
    },
    ...o,
  });
