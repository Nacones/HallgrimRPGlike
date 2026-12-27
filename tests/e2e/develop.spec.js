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
