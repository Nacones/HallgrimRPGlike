import { expect, test } from '@playwright/test';
import { openGame } from './support/game-page.js';
import { walkTo } from './support/walk.js';

test('Annwn se recorre del portón al lomo de Mórghat y termina la partida', async ({ page }) => {
  const game = await openGame(page);
  await page.evaluate(async () => {
    const g = window.__game;
    g.start('guerrero', 'mazmorra');
    g.RUN.escena.skip();
    g.step(1 / 30);
    g.RUN.escena.cancel();
    g.opts.godMode = true;
    g.RUN.irA('escudos');

    for (let i = 0; i < 300 && !g.ROOMS.fondo; i++) {
      await new Promise((done) => setTimeout(done, 20));
    }
  });

  const walk = await walkTo(page, 'fondo');
  expect(walk.route).toEqual([
    'escudos',
    'tejos',
    'camino',
    expect.stringMatching(/luces|vado/),
    'laguna',
    'caldero',
    'llano',
    'caceria',
    'claro',
    'molinos',
    'ojo',
    'hogar',
    'cuervos',
  ]);
  expect(walk.gods).toEqual({
    dullahan: [1, 2, 'cae'],
    uisge: [1, 2, 'cae'],
    crom: [1, 2, 3, 'cae'],
    cernunnos: [1, 2, 3, 'cae'],
    balor: [1, 'cae'],
    morrigan: [1, 2, 3, 'cae'],
  });

  const end = await page.evaluate(async () => {
    const g = window.__game;
    const run = g.RUN;
    const wait = (ms) => new Promise((done) => setTimeout(done, ms));
    const step = (n) => {
      for (let i = 0; i < n; i++) {
        g.step(1 / 30);
      }
    };

    for (let i = 0; i < 400 && run.foe?.type !== 'morghat'; i++) {
      step(6);
      await wait(20);
    }

    const boss = run.foe;
    run.saltaEntrada();
    step(420);

    // la sacudida: agarrado a una lanza no pasa nada; suelto, te tira y duele
    g.opts.godMode = false;
    const hp = g.P.hp;
    boss.interrupt(boss.sacudida());

    for (let i = 0; i < 400 && g.P.hp === hp; i++) {
      g.P.pos.set(0, 0, 0);
      step(1);
    }

    const fell = g.P.hp < hp && g.P.alive;
    g.opts.godMode = true;
    step(200);
    boss.gate = 3;
    boss.hp = 1;
    boss.interrupt(boss.fin());

    for (let i = 0; i < 400 && !boss.prompt; i++) {
      step(2);
    }

    const asks = !!boss.prompt;
    boss.prompt?.act();

    for (let i = 0; i < 300 && !document.querySelector('.hgp-box.fin'); i++) {
      step(6);
      await wait(4);
    }

    return {
      fell,
      asks,
      dead: boss.dead,
      end: document.querySelector('.hgp-box')?.className,
      time: document.querySelector('.hgp')?.textContent.includes('Volver al menú'),
    };
  });

  expect(end).toMatchObject({ fell: true, asks: true, dead: true, time: true });
  game.expectNoErrors();
});
