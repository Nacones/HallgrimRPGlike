import { expect, test } from '@playwright/test';

test('nada estorba delante de una puerta, en ninguna sala', async ({ page }) => {
  test.setTimeout(400_000);
  await page.addInitScript(() => localStorage.setItem('hallgrim_aprendido', '1'));
  await page.goto('/?test');
  await page.waitForFunction(() => window.__game, null, { timeout: 180_000 });
  const bad = await page.evaluate(async () => {
    window.requestAnimationFrame = () => 0;
    const g = window.__game;
    const R = g.RUN;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    g.start('guerrero', 'mazmorra');
    await wait(100);
    g.opts.godMode = true;
    const out = [];

    for (const [id, d] of Object.entries(g.ROOMS)) {
      if (!d.at || !d.exits.length) {
        continue;
      }

      R.escena.cancel?.();
      g.clearAll();
      R.irA(id);

      for (let i = 0; i < 400 && (R.id !== id || i < 12); i++) {
        g.sim(2);
        await wait(d.act > 1 && i < 12 ? 60 : 6);
      }

      for (const c of g.room.colliders) {
        for (const q of Object.values(g.stage.cur.gates)) {
          const along = q.s === 'n' ? c.x - q.u : c.z - q.u;
          const out_ = q.s === 'n' ? c.z + d.hz : c.x + d.hx;
          const r = (c.r || 0) - 0.15;

          if (Math.abs(along) < q.w + r && out_ < 3.4 + r) {
            out.push(`${id}: ${c.x.toFixed(1)}, ${c.z.toFixed(1)}`);
          }
        }
      }
    }

    return out;
  });
  expect(bad).toEqual([]);
});
