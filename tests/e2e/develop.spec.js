import { expect, test } from '@playwright/test';

const SAVE = JSON.stringify({ cls: 'mago', id: 'capilla', lvl: 5, progress: 5.2, time: 600 });

test('desde Desarrollo se prueba todo sin tocar la partida guardada', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript((save) => localStorage.setItem('hallgrim_run', save), SAVE);
  await page.goto('/?test');
  await page.waitForFunction(() => window.__game, null, { timeout: 180_000 });
  const run = (fn, arg) => page.evaluate(fn, arg);
  const press = (text) =>
    run((t) => {
      const b = [...document.querySelectorAll('.dv-b, .hgp-box button')].find(
        (q) => q.offsetParent && q.textContent.trim().startsWith(t),
      );
      b.click();
    }, text);
  const state = () =>
    run(() => {
      const { RUN: R } = window.__game;
      return {
        id: R.id,
        lvl: R.lvl,
        gold: R.gold,
        dones: Object.values(R.vup).reduce((a, b) => a + Number(b), 0),
        piezas: R.armario.map((a) => a.length),
        foe: R.foe?.type,
      };
    });

  // la portada enseña la partida y deja Desarrollo al borde
  await run(() => window.__game.ui.menu.show('principal'));
  await expect(page.locator('.mn-save')).toContainText('Capilla del Último Canto');
  await page.locator('.mn-i.borde').click();
  await expect(page.locator('.mn-desarrollo')).toBeVisible();

  // campo de pruebas: nivel, dones, traje y compra
  await press('Campo de pruebas');
  await run(() => window.__game.sim(30));
  await run(() => window.__game.panels.workshop());
  await press('12');
  await press('Encender todos');
  await run(() => document.querySelector('.taller section:nth-of-type(3) button').click());
  let s = await state();
  expect(s).toMatchObject({ id: 'campo', lvl: 12, gold: 9999, piezas: [6, 0, 0] });
  expect(s.dones).toBeGreaterThan(60);
  await run(() => {
    window.__game.panels.shop();
    document.querySelector('.hgp-shop .buy:not([aria-disabled="true"])').click();
  });
  s = await state();
  expect(s.gold).toBe(9999);
  expect(s.piezas[1] + s.piezas[2]).toBe(1);

  // un jefe suelto y el salto a la segunda fase
  await run(() => {
    window.__game.panels.close();
    window.__game.toMenu();
  });
  await expect(page.locator('.mn-desarrollo')).toBeVisible();
  await press('Ysolde');
  await run(() => window.__game.sim(240));
  expect(await state()).toMatchObject({ id: 'trono', foe: 'reina' });

  await run(() => window.__game.toMenu());
  await press('Fase 2');
  await expect(async () => {
    await run(() => window.__game.sim(10));
    expect(await state()).toMatchObject({ id: 'orilla', lvl: 8 });
    expect(await run(() => window.__game.stage.cur?.d?.name ?? 'La Orilla de Arena')).toBe(
      'La Orilla de Arena',
    );
  }).toPass({ timeout: 60_000 });

  expect(await run(() => localStorage.getItem('hallgrim_run'))).toBe(SAVE);
  expect(errors).toEqual([]);
});

test('la fase 3 se juega desde Desarrollo: cada sala, cada jefe y cada mecánica', async ({
  page,
}) => {
  test.setTimeout(900_000);
  const BOSSES = [
    'Dullahan',
    'Each-Uisge',
    'Crom Cruach',
    'Cernunnos',
    'Balor',
    'La Morrígan',
    'Mórghat',
  ];
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?test');
  await page.waitForFunction(() => window.__game, null, { timeout: 180_000 });

  const seen = await page.evaluate(async (BOSSES) => {
    const g = window.__game;
    const R = g.RUN;
    const wait = (ms) => new Promise((done) => setTimeout(done, ms));
    const until = async (ok, n = 500) => {
      for (let i = 0; i < n && !ok(); i++) {
        g.sim(5);
        await wait(6);
      }
    };
    const press = async (text, scope = '.dv-b, .hgp-box button') => {
      const b = [...document.querySelectorAll(scope)].find(
        (q) => q.offsetParent && q.textContent.trim().startsWith(text),
      );
      b.click();
      await wait(120);
    };
    const menu = async () => {
      if (R.active) {
        g.toMenu();
      } else {
        g.ui.menu.show('desarrollo');
      }

      await wait(120);
    };
    const ready = () => {
      R.saltaEntrada();
      return R.foe && !R.desde && /combate|mecanica/.test(R.foe.mode);
    };
    const out = { rooms: [], steps: [], wins: [] };

    await menu();
    const rooms = [...document.querySelectorAll('.dv-f.f3 .sa .dv-b')].map((b) => b.textContent);

    for (const name of rooms) {
      await menu();
      await press(name, '.dv-f.f3 .sa .dv-b');
      await until(
        () => g.stage.cur && (R.foe || g.enemies.length || R.cleared || g.ROOMS[R.id].prueba),
        160,
      );
      out.rooms.push([g.ROOMS[R.id].name === name, R.lvl >= 15, R.upg.filo >= 4]);
    }

    for (const name of BOSSES) {
      await menu();
      await press(name, '.dv-f.f3 .dv-b');
      g.opts.godMode = true;
      await until(ready);

      for (const { n, name: step } of R.taller.steps.slice(1)) {
        g.panels.workshop();
        await press(step);
        await until(() => !R.foe, 100);
        await until(ready);
        await until(() => R.foe.gate >= Math.min(n, R.foe.D.gates.length), 60);
        out.steps.push([step, R.foe.gate, R.foe.hp < R.foe.maxHp * 0.75]);
      }

      // el último paso lo deja casi vencido: un golpe y se acaba
      R.foe.exposed = 9;
      // al gigante se le golpea en la llaga, y solo mientras está abierta
      if (R.foe.llaga) {
        R.foe.interrupt(R.foe.open(7));
        await until(() => !R.foe.llaga.off, 100);
      }

      g.hurt(R.foe.llaga ?? R.foe, 99_999, { el: null, heavy: true, noReact: true });
      await until(() => {
        // si el golpe cayó a mitad de un gesto que lo protege, se repite
        if (R.foe && !R.foe.dead && !R.foe.llaga && R.foe.mode === 'combate') {
          g.hurt(R.foe, 99_999, { el: null, heavy: true, noReact: true });
        }

        R.foe?.prompt?.act();
        return document.querySelector('.hgp-box.fin');
      }, 900);
      out.wins.push(document.querySelector('.hgp-box.fin')?.textContent.includes(name));
    }

    return out;
  }, BOSSES);

  expect(seen.rooms).toHaveLength(15);
  expect(seen.rooms.flat().every(Boolean)).toBe(true);
  expect(seen.steps).toEqual([
    ['La cabeza vigila', 1, true],
    ['El oro lo espanta', 2, true],
    ['Casi vencido', 2, true],
    ['La brida', 1, true],
    ['Pegado a su lomo', 2, true],
    ['Casi vencido', 2, true],
    ['Las piedras encendidas', 1, true],
    ['No te arrodilles', 2, true],
    ['La cara despierta', 3, true],
    ['Casi vencido', 3, true],
    ['Los ciervos blancos', 1, true],
    ['Las tres bellotas', 2, true],
    ['La rueda de raíces', 3, true],
    ['Casi vencido', 3, true],
    ['Vuelve a mirar', 1, true],
    ['Casi vencido', 1, true],
    ['Las tres hermanas', 1, true],
    ['Las tres hogueras', 2, true],
    ['Contra el viento', 3, true],
    ['Casi vencido', 3, true],
    ['Los tres clavos', 1, true],
    ['Suelta algo', 2, true],
    ['La nuca', 3, true],
    ['Casi vencido', 3, true],
  ]);
  expect(seen.wins).toEqual(BOSSES.map(() => true));
  expect(errors).toEqual([]);
});
