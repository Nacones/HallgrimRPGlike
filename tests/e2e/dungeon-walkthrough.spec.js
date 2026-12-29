import { expect, test } from '@playwright/test';
import { openGame } from './support/game-page.js';

test('la mazmorra se puede recorrer desde La Víspera hasta la Herida', async ({ page }) => {
  const game = await openGame(page);

  const result = await page.evaluate(() => {
    const g = window.__game;
    const { P: player } = g;
    const step = (frames) => {
      for (let i = 0; i < frames; i++) {
        g.step(1 / 30);
      }
    };

    g.start('guerrero');
    step(30);
    g.opts.godMode = true;
    g.RUN.begin('guerrero');
    const run = g.RUN;
    step(30);

    const clearEnemies = () => {
      for (const enemy of g.enemies) {
        if (enemy.dead || enemy.limb || enemy.titan) {
          continue;
        }

        enemy.ward = false;

        // La fosa solo cuenta a los que caen por un borde.
        if (run.id === 'fosa') {
          enemy.pos.set(run.kills % 2 ? -6.4 : 6.4, 0, 0);
        }

        enemy.hp = 1;
        enemy.costra = 0;
        g.hurt(enemy, 50, { el: null, noReact: true });
      }
    };

    // La mesa se resuelve sentándose en los cuatro sitios, no peleando.
    const solveTable = () => {
      const trial = run.prueba;

      if (!trial.cine) {
        for (let u = -6; u <= 6; u += 0.8) {
          player.pos.set(2.6 + u * 0.707, 0, 2.6 - u * 0.707);
          step(1);

          if (trial.cerca()) {
            run.interactuar();
            step(4);
          }
        }
      }

      step(20);
    };

    const leaveRoom = (room, turn) => {
      if (room.eco) {
        player.pos.set(room.eco[0], 0, room.eco[1]);
        step(2);
        run.interactuar();
        step(3);
      }

      // unas veces la puerta tranquila, otras la de riesgo
      if (run.puertas.on) {
        const door = run.puertas.list[turn % 3];
        player.pos.set(door.x, 0, door.z);
        step(12);
        return;
      }

      const north = room.exits[turn % room.exits.length] === 'n';
      player.pos.set(north ? 0 : -room.hx + 1.1, 0, north ? -room.hz + 1.1 : 0);
      step(12);
    };

    const route = [];
    let turn = 0;

    for (let i = 0; run.id !== 'herida' && i < 4000; i++) {
      if (route.at(-1) !== run.id) {
        route.push(run.id);
      }

      if (run.cleared) {
        leaveRoom(g.ROOMS[run.id], turn++);
      } else if (run.id === 'mesa') {
        solveTable();
      } else {
        clearEnemies();
        step(10);
      }
    }

    step(60);

    return {
      route,
      finalRoom: run.id,
      bossAlive: !!run.foe,
      savedRoom: JSON.parse(localStorage.hallgrim_run).id,
    };
  });

  expect(result.route[0]).toBe('umbral');
  expect(result.route).toContain('trono');
  expect(result.finalRoom).toBe('herida');
  expect(result.bossAlive).toBe(true);
  expect(result.savedRoom).toBe('herida');
  game.expectNoErrors();
});
