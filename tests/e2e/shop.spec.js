import { expect, test } from '@playwright/test';

test('el mostrador, el yunque, los encargos y la balanza cobran lo justo y se guardan', async ({
  page,
}) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => localStorage.setItem('hallgrim_aprendido', '1'));
  await page.goto('/?test');
  await page.waitForFunction(() => window.__game, null, { timeout: 180_000 });

  const a = await page.evaluate(() => {
    const g = window.__game;
    const R = g.RUN;
    const step = (n) => {
      for (let i = 0; i < n; i++) {
        g.step(1 / 30);
      }
    };
    const o = {};
    g.start('picaro');
    step(20);
    R.begin('picaro');
    step(20);
    R.escena.cancel?.();
    R.irA('mercado');
    step(20);
    R.gold = 1000;

    // renovar: cambia lo que hay y cada vez cuesta más
    const antes = [...R.oferta];
    o.renueva = [R.precioRenovar, R.renueva(), R.precioRenovar, R.gold];
    o.otras = R.oferta.filter((r) => !antes.includes(r)).length;

    // apartar una
    o.guardada = R.oferta[1];
    R.aparta(o.guardada);

    // cuatro piezas del Tengu: el paso se puede dar dos veces
    for (let i = 0; i < 4; i++) {
      R.buy('ropa', 2);
    }

    o.cuatro = [...g.P.gear.four];
    o.traje = R.conj;
    const oro = R.gold;
    R.vende('ropa', 2);
    o.venta = [R.gold - oro, R.armario[2].length, g.P.gear.four.length];
    R.buy('ropa', 2);
    o.yunque = [R.forja(2, 'cintura'), R.temple['2cintura'].t, R.forja(2, 'cintura', 'hielo')];
    o.ofrece = R.ofrece.length;
    o.acepta = [R.acepta(R.ofrece[0]), R.ofrece.length, R.encargo.id];

    R.owned.rayo = true;
    g.opts.noCooldown = false;
    g.P.pulso = 100;
    g.CMD.rayo();
    step(20);
    o.paso1 = g.P.paso2 > 0;
    g.P.pulso = 100;
    g.CMD.rayo();
    step(2);
    o.paso2 = g.P.paso2;

    R.irA('antesala');
    step(20);
    o.vuelve = R.oferta[0] === o.guardada && R.apartada === null;
    o.cerrado = R.encargo === null;

    R.gold = 500;
    R.irA('umbral');
    return o;
  });

  expect(errors).toEqual([]);
  expect(a.renueva).toEqual([20, true, 40, 980]);
  expect(a.otras).toBeGreaterThan(0);
  expect(a.cuatro).toEqual([2]);
  expect(a.traje).toBe(2);
  expect(a.venta[0]).toBeGreaterThan(0);
  expect(a.venta.slice(1)).toEqual([3, 0]);
  expect(a.yunque).toEqual([true, 1, false]);
  expect(a.ofrece).toBe(2);
  expect(a.acepta.slice(0, 2)).toEqual([true, 0]);
  expect(a.paso1).toBe(true);
  expect(a.paso2).toBe(0);
  expect(a.vuelve).toBe(true);
  expect(a.cerrado).toBe(true);

  // en Egipto el frasco pesa, la balanza presta una vez y todo sigue ahí al continuar
  await page.evaluate(() => window.__game.RUN.irA('barca'));
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const g = window.__game;

          for (let i = 0; i < 20; i++) {
            g.step(1 / 30);
          }

          return g.RUN.id === 'barca' && g.RUN.presta;
        }),
      { timeout: 120_000 },
    )
    .toBe(true);
  const b = await page.evaluate(() => {
    const { P, RUN: R } = window.__game;
    const oro = R.gold;
    P.hp = 20;
    R.potion();
    const frasco = R.carga;
    R.pideOro();
    const tinta = R.forja(2, 'cintura', 'hielo');
    const s = JSON.parse(localStorage.getItem('hallgrim_run'));
    return {
      frasco,
      carga: R.carga,
      oro: R.gold - oro,
      otra: R.pideOro(),
      tinta,
      s,
      el: P.gear.elems,
    };
  });
  expect(b.frasco).toBe(1);
  expect(b.carga).toBe(3);
  expect(b.oro).toBe(70 - 35);
  expect(b.otra).toBe(false);
  expect(b.tinta).toBe(true);
  expect(b.el.hielo).toBeGreaterThan(0);
  expect(b.s.carga).toBe(3);
  expect(b.s.temple['2cintura']).toEqual({ t: 1, el: 'hielo' });
  expect(errors).toEqual([]);
});
