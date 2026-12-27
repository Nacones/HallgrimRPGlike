import { expect, test } from '@playwright/test';
import { openGame } from './support/game-page.js';

const HEROES = ['guerrero', 'cazador', 'sacerdote', 'brujo', 'picaro', 'mago'];

test.describe('las habilidades funcionan con cada variante y elemento', () => {
  for (const heroId of HEROES) {
    test(heroId, async ({ page }) => {
      const game = await openGame(page);

      const result = await page.evaluate((hero) => {
        const g = window.__game;
        const { P: player } = g;
        const ELEMENTS = ['fuego', 'hielo', 'rayo', 'tierra', 'sombra', 'luz'];
        const failures = [];
        let cast = 0;

        g.start(hero);
        g.sim(120);
        Object.assign(g.opts, { enemyAI: false, godMode: true, noCooldown: true });

        const prepare = (variant) => {
          g.clearAll();
          player.act = null;
          player.pos.set(0, 0, 0);
          player.ry = 0;
          player.shield = true;
          player.runes = hero === 'mago' && variant ? 3 : 0;

          const front = g.spawnAt('brute', 0, hero === 'cazador' ? 5 : 2.6);
          const side = g.spawnAt('melee', 1.6, 4);
          g.sim(70);

          for (const enemy of [front, side]) {
            enemy.hp = enemy.maxHp = 1e6;
          }

          const aim = g.V(front.pos.x, 1, front.pos.z).project(g.camera);
          g.mouse.x = (aim.x * 0.5 + 0.5) * innerWidth;
          g.mouse.y = (-aim.y * 0.5 + 0.5) * innerHeight;

          return front;
        };

        const slots = ELEMENTS.filter((slot) => g.SKILLS[hero][slot]);

        slots.forEach((slot, index) => {
          for (let variant = 0; variant < 3; variant++) {
            const elements = variant ? [slot, ELEMENTS[(index + 1 + variant) % 6]] : ELEMENTS;

            for (const element of elements) {
              const name = `${slot} v${variant} ${element}`;
              const front = prepare(variant);
              g.TAL[hero][slot] = { v: variant, el: element };
              cast++;

              try {
                g.want(slot);
                g.sim(240);
              } catch (error) {
                failures.push(`${name}: ${error.message}`);
              }

              if (!Number.isFinite(player.pos.x + player.hp + front.pos.x + front.hp)) {
                failures.push(`${name}: valores no numéricos`);
              }
            }
          }

          g.TAL[hero][slot] = { v: 0, el: slot };
        });

        return { cast, failures, slots: slots.length };
      }, heroId);

      expect(result.failures).toEqual([]);
      expect(result.slots).toBe(heroId === 'sacerdote' ? 5 : 6);
      expect(result.cast).toBe(result.slots * 10);
      game.expectNoErrors();
    });
  }
});
