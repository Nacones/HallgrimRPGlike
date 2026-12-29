import { expect, test } from '@playwright/test';
import { openGame } from './support/game-page.js';

test('el fragmento lleva a la segunda mazmorra y se puede recorrer hasta que Vharos te arroja a Annwn', async ({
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
    const gods = {};

    // cada sala se descarga una antes: se le da tiempo real a la red
    for (let i = 0; run.id !== 'juicio' && i < 4000; i++) {
      if (route.at(-1) !== run.id) {
        route.push(run.id);
      }

      const room = g.ROOMS[run.id];

      if (run.cleared) {
        run.escena.skip();
        const door = run.puertas.on && run.puertas.list[(route.length + 2) % 3];
        player.pos.set(door ? door.x : 0, 0, door ? door.z : -room.hz + 1.1);
        step(12);
        await wait(4);
      } else if (room.prueba) {
        // los corredores se ganan llegando al fondo
        for (const enemy of g.enemies) {
          if (!enemy.dead) {
            enemy.costra = 0;
            g.hurt(enemy, 99_999, { el: null, noReact: true });
          }
        }

        player.pos.set(0, 0, -room.hz + 2.2);
        step(12);
      } else if (room.dios) {
        const god = run.foe;

        if (god && !god.dead) {
          run.saltaEntrada();
          step(60);

          if (god.state === 'move') {
            // umbral a umbral: cada uno arranca su mecánica
            gods[god.type] ??= [];

            if (god.mode === 'combate' && !god.ward) {
              g.hurt(god, god.maxHp * 9, { el: null, noReact: true });
              step(4);
              gods[god.type].push(god.dead ? 'cae' : god.gate);
            } else if (god.mode === 'mecanica') {
              god.stopAll();
              god.mode = 'combate';
              god.ward = false;
              god.brk = null;
              god.interrupt(
                (function* () {
                  yield 0.1;
                })(),
              );
            }
          }
        } else {
          step(6);
          await wait(4);
        }
      } else {
        for (const enemy of g.enemies) {
          if (!enemy.dead) {
            enemy.hp = 1;
            enemy.costra = 0;
            g.hurt(enemy, 50, { el: 'fuego', noReact: true });
          }
        }

        step(10);
      }
    }

    // Vharos, a su tamaño: aguanta hasta que se le cierran los oídos
    for (let i = 0; i < 400 && run.foe?.type !== 'vharos'; i++) {
      step(6);
      await wait(20);
    }

    const boss = run.foe;
    step(420);
    boss.interrupt(boss.fin());
    step(120);
    const asks = !!boss.prompt;
    boss.prompt?.act();

    // con el último aliento te agarra y te arroja a Annwn
    for (let i = 0; i < 900 && run.id !== 'escudos'; i++) {
      step(3);
      await wait(4);
    }

    return {
      route,
      room: run.id,
      type: boss.type,
      gods,
      asks,
      dead: boss.dead,
    };
  });

  expect(result.route).toEqual([
    'orilla',
    'hojas',
    'hipostila',
    'nido',
    'soplos',
    'estanque',
    'barca',
    'necropolis',
    'garganta',
    'puertas',
    'patio',
    'oasis',
    'septima',
  ]);
  expect(result.gods).toEqual({
    jepri: [1, 2, 3, 'cae'],
    sobek: [1, 2, 3, 'cae'],
    serket: [1, 2, 3, 'cae'],
    apofis: [1, 2, 3, 'cae'],
  });
  expect(result.type).toBe('vharos');
  expect(result.asks).toBe(true);
  expect(result.dead).toBe(true);
  expect(result.room).toBe('escudos');
  game.expectNoErrors();
});
