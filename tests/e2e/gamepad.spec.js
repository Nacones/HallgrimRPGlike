import { expect, test } from '@playwright/test';

/** Control de mentira: el juego lo ve como si estuviera conectado por USB. */
async function plugPad(page, id, mapping, axes) {
  await page.addInitScript(
    ([padId, padMapping, padAxes]) => {
      const pad = {
        id: padId,
        mapping: padMapping,
        index: 0,
        connected: true,
        axes: padAxes,
        buttons: Array.from({ length: padMapping ? 17 : 12 }, () => ({ pressed: false, value: 0 })),
        rumbles: 0,
        vibrationActuator: {
          playEffect() {
            pad.rumbles++;
            return Promise.resolve('complete');
          },
        },
      };
      window.__pad = pad;
      navigator.getGamepads = () => [pad];
    },
    [id, mapping, axes],
  );
}

const frames = (page, n) =>
  page.evaluate(
    (count) =>
      new Promise((done) => {
        const tick = () => (count-- > 0 ? requestAnimationFrame(tick) : done());
        tick();
      }),
    n,
  );

async function tap(page, i) {
  await page.evaluate((k) => (window.__pad.buttons[k] = { pressed: true, value: 1 }), i);
  await frames(page, 2);
  await page.evaluate((k) => (window.__pad.buttons[k] = { pressed: false, value: 0 }), i);
  await frames(page, 2);
}

const ready = async (page) => {
  await page.goto('/');
  await page.waitForFunction(() => window.__game, null, { timeout: 180_000 });
  await frames(page, 2);
};

test('se juega solo con el control, del título a la pelea', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await plugPad(page, 'Xbox 360 Controller (XInput STANDARD GAMEPAD)', 'standard', [0, 0, 0, 0]);
  await ready(page);

  const menu = () => page.evaluate(() => window.__game.MENU.v);
  await tap(page, 0);
  expect(await menu()).toBe('principal');
  await expect(page.locator('html')).toHaveClass(/con-control/);

  await tap(page, 0); // Nueva partida
  expect(await menu()).toBe('clase');
  await tap(page, 0);
  expect(await menu()).toBe('prologo');
  await tap(page, 1); // saltar el prólogo
  expect(await page.evaluate(() => window.__game.RUN.active)).toBe(true);

  // caminar, esquivar y golpear
  await expect(async () => {
    await page.evaluate(() => (window.__pad.axes[0] = 1));
    await frames(page, 20);
    const moved = await page.evaluate(() => {
      window.__pad.axes[0] = 0;
      return window.__game.P.vel.length();
    });
    expect(moved).toBeGreaterThan(1);
    await tap(page, 0);
    await frames(page, 6);
    expect(await page.evaluate(() => window.__game.P.esquivas || 0)).toBeGreaterThan(0);
  }).toPass({ timeout: 240_000 });

  // pausa, seguir y dones
  await tap(page, 9);
  expect(await menu()).toBe('pausa');
  await tap(page, 1);
  await tap(page, 14);
  expect(await page.evaluate(() => window.__game.panels.open)).toBe(true);
  await tap(page, 1);
  expect(await page.evaluate(() => window.__game.panels.open)).toBe(false);

  // al desconectarlo, el juego se detiene
  await page.evaluate(() => {
    navigator.getGamepads = () => [];
    const event = new Event('gamepaddisconnected');
    event.gamepad = window.__pad;
    dispatchEvent(event);
  });
  await frames(page, 2);
  expect(await menu()).toBe('pausa');
  await expect(page.locator('html')).not.toHaveClass(/con-control/);
  expect(errors).toEqual([]);
});

test('un control USB genérico entra al menú y se puede configurar', async ({ page }) => {
  await plugPad(page, 'USB Gamepad (Vendor: 0079 Product: 0006)', '', [
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    9 / 7,
  ]);
  await ready(page);
  await tap(page, 2); // su botón de abajo
  expect(await page.evaluate(() => window.__game.MENU.v)).toBe('principal');

  await page.evaluate(() => {
    window.__game.ui.menu.show('opciones');
    window.__game.ui.menu.nav('prev');
  });
  await page.getByRole('button', { name: 'Configurar botones' }).click();
  await expect(page.locator('.mn-map-q')).toContainText('botón de abajo');
  // cada paso caduca con el reloj: se espera tiempo, no fotogramas
  await page.waitForTimeout(1200);
  await tap(page, 5); // se le asigna otro
  await expect(page.locator('.mn-map-q')).toContainText('botón de la derecha', { timeout: 60_000 });
  await page.keyboard.press('Escape');
  expect(await page.evaluate(() => window.__game.MENU.v)).toBe('opciones');
});

test('tienda, dones y confirmaciones se manejan con el control', async ({ page }) => {
  await plugPad(page, 'Xbox 360 Controller (XInput STANDARD GAMEPAD)', 'standard', [0, 0, 0, 0]);
  await ready(page);
  await tap(page, 0);
  await page.mouse.click(5, 5); // tras un clic, el navegador ya no dibuja el foco por su cuenta
  await page.evaluate(() => {
    const g = window.__game;
    g.start('guerrero', 'mazmorra');
    g.ui.menu.hide();
    g.ui.menu.playing = true;
    g.RUN.escena.cancel?.();
    g.RUN.irA('mercado');
  });
  await page.waitForFunction(() => window.__game.RUN.id === 'mercado');
  await frames(page, 10);
  await page.evaluate(() => {
    const g = window.__game;
    g.RUN.saltaEntrada?.();
    g.RUN.gold = 400;
    g.RUN.pts = 3;
    g.clearAll();
  });
  const run = (key) => page.evaluate((k) => window.__game.RUN[k], key);
  const marked = page.locator('.hgp-box .pf');
  await tap(page, 6);

  // comprar dos veces seguidas: la selección sigue ahí después de cada compra
  await page.evaluate(() => window.__game.panels.shop());
  await expect(marked).toHaveCount(1);
  await tap(page, 0);
  const left = await run('gold');
  expect(left).toBeLessThan(400);
  await expect(marked).toHaveCount(1);
  await tap(page, 0);
  expect(await run('gold')).toBeLessThan(left);
  await tap(page, 1);

  // sin oro también se puede recorrer, y no se compra nada
  await page.evaluate(() => {
    window.__game.RUN.gold = 0;
    window.__game.panels.shop();
  });
  const before = await marked.textContent();
  await tap(page, 15);
  expect(await marked.textContent()).not.toBe(before);
  await tap(page, 0);
  expect(await run('gold')).toBe(0);
  await tap(page, 1);

  // dones: A entrega, X devuelve
  await tap(page, 14);
  await expect(marked).toHaveCount(1);
  await tap(page, 0);
  expect(await run('pts')).toBe(2);
  await tap(page, 2);
  expect(await run('pts')).toBe(3);
  await tap(page, 0);

  // olvidar los dones pregunta: B dice que no y A otra vez, que sí
  const forget = page.locator('.tl-x');
  await expect(async () => {
    await tap(page, 13);
    await expect(forget).toHaveClass(/pf/, { timeout: 200 });
  }).toPass();
  await tap(page, 0);
  await expect(forget).toHaveClass(/arma/);
  await tap(page, 1);
  await expect(forget).not.toHaveClass(/arma/);
  expect(await run('pts')).toBe(2);
  await tap(page, 0);
  await tap(page, 0);
  expect(await run('pts')).toBe(3);
  await tap(page, 1);
  expect(await page.evaluate(() => window.__game.panels.open)).toBe(false);

  // pausa: la pregunta de salir se cancela con B sin cerrar la pausa y se acepta con A
  await tap(page, 9);
  const quit = page.locator('.mn-pausa .sale');
  await expect(async () => {
    await tap(page, 13);
    await expect(quit).toHaveClass(/\bon\b/, { timeout: 200 });
  }).toPass();
  await tap(page, 0);
  await expect(quit).toHaveClass(/arm/);
  await tap(page, 1);
  await expect(quit).not.toHaveClass(/arm/);
  expect(await page.evaluate(() => window.__game.ui.menu.id)).toBe('pausa');
  await tap(page, 0);
  await tap(page, 0);
  await expect.poll(() => run('active')).toBe(false);
});
