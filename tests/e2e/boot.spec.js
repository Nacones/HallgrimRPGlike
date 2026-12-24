import { expect, test } from '@playwright/test';

test('el juego arranca, muestra el menú y deja empezar una partida con el teclado', async ({
  page,
}) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/');
  await page.waitForFunction(() => window.__game, null, { timeout: 180_000 });
  await expect(page.locator('#load')).toHaveCount(0);

  // Título → menú principal → elección de campeón → partida.
  await expect(async () => {
    await page.keyboard.press('Enter');
    await page.waitForTimeout(1500);
    expect(await page.evaluate(() => window.__game.RUN.active)).toBe(true);
  }).toPass({ timeout: 180_000 });

  expect(await page.evaluate(() => window.__game.RUN.id)).toBe('umbral');
  expect(errors).toEqual([]);
});

test('todas las voces se descargan y son audio válido', async ({ page }) => {
  await page.goto('/?test');
  await page.waitForFunction(() => window.__game, null, { timeout: 180_000 });

  const broken = await page.evaluate(async () => {
    const { narr } = window.__game;
    const context = new OfflineAudioContext(1, 1, 44100);
    const failed = [];

    for (const [room, verses] of Object.entries(narr.HISTORIA)) {
      const urls = await narr.load(room);

      for (const verse of Object.keys(verses)) {
        try {
          const response = await fetch(urls[verse]);
          const audio = await context.decodeAudioData(await response.arrayBuffer());

          if (Math.abs(audio.duration - verses[verse].d) > 1) {
            failed.push(`${room}/${verse}: dura ${audio.duration}`);
          }
        } catch (error) {
          failed.push(`${room}/${verse}: ${error.message}`);
        }
      }
    }

    return failed;
  });

  expect(broken).toEqual([]);
});

test('la galería enseña las cinco Anomalías', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/gallery/');
  await expect(page.locator('nav button')).toHaveCount(5);
  await expect(page.locator('#l')).toHaveCSS('opacity', '0', { timeout: 120_000 });
  expect(errors).toEqual([]);
});
