import { expect, test } from '@playwright/test';
import { openGame } from './support/game-page.js';

test('el fragmento lleva a la segunda mazmorra y se puede recorrer hasta Vharos', async ({
  page,
}) => {
  const game = await openGame(page);

  const result = await page.evaluate(async () => {
    const g = window.__game;
    const { P: player } = g;
    const run = g.RUN;
    const wait = (ms) => new Promise((done) => setTimeout(done, ms));
    const step = (frames) => {
      for (let i = 0; i < frames; i++) {
        g.step(1 / 30);
      }
    };

    g.start('guerrero', 'mazmorra');
    run.escena.skip();
    step(30);
    run.escena.cancel();
    g.opts.godMode = true;
    run.irA('herida');
    step(10);
    run.titanDown();

    for (let i = 0; i < 900 && run.id !== 'orilla'; i++) {
      step(2);
      await wait(1);
    }

    for (let i = 0; i < 300 && !g.ROOMS.orilla; i++) {
      await wait(20);
    }

    await wait(1500);
    step(300);
    const route = [];

    for (let i = 0; run.id !== 'juicio' && i < 3000; i++) {
      if (route.at(-1) !== run.id) {
        route.push(run.id);
      }

      const room = g.ROOMS[run.id];

      if (run.cleared) {
        player.pos.set(0, 0, -room.hz + 1.1);
        step(12);
      } else if (room.prueba) {
        // los corredores se ganan llegando al fondo
        for (const enemy of g.enemies) {
          if (!enemy.dead) {
            g.hurt(enemy, 99_999, { el: null, noReact: true });
          }
        }

        player.pos.set(0, 0, -room.hz + 2.2);
        step(12);
      } else {
        for (const enemy of g.enemies) {
          if (!enemy.dead) {
            enemy.hp = 1;
            g.hurt(enemy, 50, { el: 'fuego', noReact: true });
          }
        }

        step(10);
      }
    }

    // Vharos: la campana lo llama, se estrella y queda abierto
    for (let i = 0; i < 60 && !run.foe; i++) {
      step(10);
    }

    step(20);
    run.saltaEntrada();
    step(90);
    const boss = run.foe;
    player.pos.set(-9.5, 0, 9);
    step(60);
    const bell = boss.bellNear(player.pos);
    boss.ring(bell);
    player.pos.set(0, 0, 15);
    let opened = 0;

    for (let i = 0; i < 300; i++) {
      step(1);
      opened = Math.max(opened, boss.exposed);
    }

    boss.exposed = 5;
    g.hurt(boss, 99_999, { el: null, noReact: true });
    step(300);
    await wait(100);
    return {
      route,
      room: run.id,
      type: boss.type,
      opened,
      dead: boss.dead,
      end: document.querySelector('.hgp-box')?.className,
    };
  });

  expect(result.route).toEqual(['orilla', 'hojas', 'hipostila', 'soplos', 'barca']);
  expect(result.type).toBe('vharos');
  expect(result.opened).toBeGreaterThan(3);
  expect(result.dead).toBe(true);
  expect(result.end).toContain('fin');
  game.expectNoErrors();
});
