import { expect, test } from '@playwright/test';

test('la definitiva se compra y se gasta, el instante retiene los golpes y los dúos salen en su orden', async ({
  page,
}) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => localStorage.setItem('hallgrim_aprendido', '1'));
  await page.goto('/?test');
  await page.waitForFunction(() => window.__game, null, { timeout: 180_000 });

  const out = await page.evaluate(() => {
    const g = window.__game;
    const { P, RUN: R } = g;
    const step = (n) => {
      for (let i = 0; i < n; i++) {
        g.step(1 / 30);
      }
    };
    g.start('guerrero');
    step(20);
    R.begin('guerrero');
    step(20);
    R.irA('cripta');
    step(20);
    R.escena.cancel?.();
    R.saltaEntrada?.();
    g.opts.godMode = true;
    g.clearAll();
    const o = {};
    const dummy = () => {
      g.clearAll();
      P.pos.set(0, 0, 0);
      const e = g.spawnAt('melee', 0, 2, null);
      step(60);
      Object.assign(e, { element: null, ward: false, maxHp: 90000, hp: 90000, costra: 0 });
      e.pos.set(0, 0, 2);
      return e;
    };

    // sin comprar no sale; comprada y llena, gasta la barra y pega
    P.alma = 100;
    g.CMD.ult();
    o.cerrada = P.alma;
    R.gold = 300;
    o.compra = [R.buy('ult'), R.gold, R.buy('ult')];
    let e = dummy();
    P.ry = 0;
    P.act = null;
    P.alma = 100;
    g.CMD.ult();
    o.gasta = P.alma;
    step(90);
    o.pega = 90000 - e.hp;

    // con el mundo quieto el golpe espera y luego cae
    e = dummy();
    P.instantes = 1;
    P.instCd = 0;
    g.CMD.instante();
    g.hurt(e, 100, { el: null });
    step(5);
    o.espera = 90000 - e.hp;
    step(80);
    o.cae = 90000 - e.hp;
    o.instantes = P.instantes;
    return o;
  });

  expect(errors).toEqual([]);
  expect(out.cerrada).toBe(100);
  expect(out.compra).toEqual([true, 60, false]);
  expect(out.gasta).toBe(0);
  expect(out.pega).toBeGreaterThan(100);
  expect(out.espera).toBe(0);
  expect(out.cae).toBeGreaterThan(20);
  expect(out.instantes).toBe(0);
});
