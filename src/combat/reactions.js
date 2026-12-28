// Reacciones al combinar dos elementos.
import { TAU, vec3 } from '../core/math.js';
import { game, player } from '../core/state.js';
import { tmp } from '../core/scratch.js';
import { fx, room } from '../core/engine.js';
import { createZone, damageArea, heal, lightningBolt, runAfter } from './areas.js';
import { damageEnemy } from './damage.js';
import { reduceCooldowns } from './passives.js';
import { fireProjectile } from './projectiles.js';
import { addPulse, damageShell, hasRelic } from './pulse.js';
import { PULSO } from './resources.js';
import { applyBurn, applyStatus } from './statuses.js';
import { chargeBond } from './summons.js';
import { enemiesNear } from './targeting.js';
import { bodyCenter, elementColor, hitStop, sfx, shake, toScreen } from '../core/feedback.js';
import { ui } from '../ui/interface.js';

const REACTION_HIT = { rx: true, noReact: true, noMark: true, noCrit: true };

export function triggerReaction(r, e, base, dir, el = r.b) {
  room.react?.(e.pos, r.b, 1);
  const p = e.pos.clone().setY(0.05);
  const c = bodyCenter(e);
  const A = (rad, o) => damageArea({ pos: p, r: rad, ...REACTION_HIT, ...o });
  fx.reaction?.(r.id, c);
  sfx('reaction_' + r.id, p);
  shake(0.3);
  const s = toScreen(tmp.copy(c).setY((e.height || 1.8) + 0.7));
  ui.reaction?.(s.x, s.y, r.name, r.a, r.b);
  room.pulseLight(c, elementColor(r.a), 16, 0.3);
  player.sta = Math.min(player.staMax, player.sta + 10);
  player.reac++;
  addPulse(PULSO.reaccion);
  reduceCooldowns(1.1);
  damageShell(e, 100);

  if (hasRelic('colmillo')) {
    heal(player.maxHp * 0.05);
  }

  chargeBond(el, e);
  game.run?.apunta?.('mezcla');

  switch (r.id) {
    case 'vapor':
      createZone('steam', p, { r: 3.2, dur: 2.5, dps: 0 });
      A(3.2, { dmg: 30 + base * 0.4, status: ['blind', 3] });
      break;
    case 'sobrecarga':
      A(4.2, { dmg: 42 + base * 0.4, heavy: true, launch: 7 });
      hitStop(0.06);
      break;
    case 'magma':
      A(2.8, { dmg: 26 });
      createZone('lava', p, { r: 2.8, dur: 5, el: 'fuego', dps: 16 });
      break;
    case 'fuego_negro':
      for (const q of enemiesNear(p, 4.5).slice(0, 7)) {
        applyBurn(q, 5, 16);
        damageEnemy(q, 18, { ...REACTION_HIT, el: 'sombra' });
      }

      break;
    case 'nova_solar':
      A(4.5, { dmg: 38, knock: 6 });
      heal(16);
      break;
    case 'superconductor':
      {
        let a = c;
        const set = [e];
        damageEnemy(e, 28, { ...REACTION_HIT });
        e.stun(1.2);

        for (let i = 0; i < 5; i++) {
          const n = enemiesNear(a, 6, set)[0];

          if (!n) {
            break;
          }

          set.push(n);
          const b = bodyCenter(n);
          runAfter(0.05 * (i + 1), () => {
            lightningBolt(a, b, 'rayo');
            damageEnemy(n, 28, { ...REACTION_HIT, el: 'rayo' });

            if (!n.dead) {
              n.stun(1.2);
            }
          });
          a = b;
        }
      }

      break;
    case 'permafrost':
      damageEnemy(e, 24, REACTION_HIT);
      applyStatus(e, 'freeze', 3);
      e._expose = game.time + 4;
      break;
    case 'noche_eterna':
      A(4.5, { dmg: 20, status: ['freeze', 1.6] });

      for (const q of enemiesNear(p, 4.5)) {
        applyStatus(q, 'slow', 4);
      }

      break;
    case 'prisma':
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        fireProjectile({
          kind: 'shard',
          el: 'luz',
          pos: c.clone().add(tmp.set(Math.sin(a) * 0.7, 0, Math.cos(a) * 0.7)),
          dir: vec3(Math.sin(a), 0, Math.cos(a)),
          speed: 20,
          dmg: 24,
          r: 0.3,
          range: 9,
          pierce: 2,
          ...REACTION_HIT,
          skip: e,
        });
      }

      damageEnemy(e, 30, REACTION_HIT);
      break;
    case 'magnetismo':
      createZone('storm', p, { r: 5.5, dur: 0.7, dps: 0, pull: 26 });
      runAfter(0.7, () =>
        damageArea({
          pos: p,
          r: 3,
          dmg: 34,
          status: ['stun', 1.3],
          ...REACTION_HIT,
        }),
      );
      break;
    case 'tormenta_vacio':
      for (let i = 0; i < 3; i++) {
        runAfter(0.12 + i * 0.22, () => {
          const q = enemiesNear(p, 8)[(Math.random() * 4) | 0] || enemiesNear(p, 8)[0];

          if (q) {
            fx.strike(q.pos.clone().setY(0), { element: 'sombra', scale: 0.9 });
            damageArea({
              pos: q.pos.clone(),
              r: 1.8,
              dmg: 36,
              ...REACTION_HIT,
              knock: 3,
            });
            sfx('thunder', q.pos, { vol: 0.5, pitch: 0.7 });
            shake(0.2);
          }
        });
      }

      break;
    case 'juicio_celeste':
      fx.strike(p, { element: 'luz', scale: 1.6 });
      damageEnemy(e, 75, { ...REACTION_HIT, crit: true, heavy: true });
      hitStop(0.08);
      break;
    case 'tumba':
      applyStatus(e, 'root', 3);

      if (!e.dead && e.hp < e.maxHp * (e.tier >= 4 ? 0.1 : e.tier >= 3 ? 0.2 : 0.4)) {
        damageEnemy(e, e.hp + 5, { ...REACTION_HIT, heavy: true, crit: true });
      } else {
        damageEnemy(e, 34, REACTION_HIT);
      }

      break;
    case 'floracion':
      A(3.4, { dmg: 16, status: ['root', 2.5] });
      heal(22);
      player.barrier = Math.max(player.barrier, 35);
      break;
    case 'eclipse':
      // `base` ya trae la fuerza del campeón: no se vuelve a multiplicar
      damageEnemy(e, Math.min(150, 55 + base * 0.9), {
        ...REACTION_HIT,
        shared: true,
        crit: true,
        heavy: true,
        launch: 4,
      });
      game.slowMotionT = game.slowMotionMax = 0.3;
      hitStop(0.1);
      break;
  }
}
