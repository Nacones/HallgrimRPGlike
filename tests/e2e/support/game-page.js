import { expect } from '@playwright/test';

/** Abre el juego en modo de prueba (sin bucle propio) y vigila los errores de la página. */
export async function openGame(page) {
  const errors = [];

  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?test');
  await page.waitForFunction(() => window.__game, null, { timeout: 180_000 });

  return {
    errors,
    expectNoErrors: () => expect(errors).toEqual([]),
  };
}
