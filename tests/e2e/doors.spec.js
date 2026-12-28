import { expect, test } from '@playwright/test';

const TABLE = {
  n: 60,
  total: 200,
  bowls: ['vida', 'frasco', 'aguante', 'vista', 'cambio', 'reliquias1', 'juramentos'],
  oaths: [],
};

test('las tres puertas pagan lo que prometen y los recuerdos quedan para la próxima partida', async ({
  page,
}) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript((table) => {
    localStorage.setItem('hallgrim_aprendido', '1');
    localStorage.setItem('hallgrim_mesa', localStorage.getItem('hallgrim_mesa') || table);
  }, JSON.stringify(TABLE));
  await page.goto('/?test');
  await page.waitForFunction(() => window.__game, null, { timeout: 180_000 });

  const result = await page.evaluate(() => {
    const g = window.__game;
    const { P, RUN: R } = g;
    const step = (n) => {
      for (let i = 0; i < n; i++) {
        g.step(1 / 30);
      }
    };
    const out = { premios: {} };
    g.start('guerrero');
    step(30);
    g.RUN.begin('guerrero');
    step(30);
    out.frascos = R.potMax;
    out.vida = P.maxHp;

    // jurar y desdecirse solo se puede en La Víspera
    out.jura = [R.jurar('velas'), R.jurar('precio'), [...R.jura]];
    out.precio = R.precio(90);
    R.jurar('precio');
    g.opts.godMode = true;

    /** pone el pie en la puerta i y espera a estar al otro lado */
    const cross = (i) => {
      const from = R.id;
      const o = R.puertas.list[i];

      for (let k = 0; k < 200 && R.id === from; k++) {
        P.pos.set(o.x, 0, o.z);
        step(2);
      }

      step(20);
      R.escena.cancel?.();
      return o;
    };

    for (const id of ['cripta', 'mercado', 'fragua', 'lecho', 'caida', 'capilla']) {
      R.irA(id);
      step(5);
      R.pacifica();
      step(45);
      const doors = R.puertas.list;
      const o = cross(2);
      const paso = { ...R.paso };
      // la Bolsa del Avaro, si tocó por azar, cambiaría las cuentas del oro
      delete R.rel.avaro;
      const before = {
        gold: R.gold,
        pts: R.pts,
        rel: Object.keys(R.rel).length,
        cofres: R.cofres.length,
        purse: R.pagado[R.id] || 0,
      };
      R.pacifica();
      step(80);
      out.premios[o.prize] = {
        paso: paso.prize === o.prize && paso.risk === o.risk,
        to: o.to === R.id,
        tres: doors.length === 3,
        gold: R.gold - before.gold - ((R.pagado[R.id] || 0) - before.purse),
        n: o.n,
        pts: R.pts - before.pts,
        rel: Object.keys(R.rel).length - before.rel,
        cofres: R.cofres.length - before.cofres,
        saldado: R.paso === null,
      };
    }

    // cambiar los premios, una sola vez por tierra
    R.irA('fragua');
    step(5);
    R.pacifica();
    step(45);
    const first = R.puertas.list.map((q) => q.prize);
    P.pos.set(R.puertas.list[1].x, 0, R.puertas.list[1].z + 1.6);
    step(3);
    R.interactuar();
    out.cambia = first.join() !== R.puertas.list.map((q) => q.prize).join();
    const second = R.puertas.list.map((q) => q.prize).join();
    step(3);
    R.interactuar();
    out.unaVez = second === R.puertas.list.map((q) => q.prize).join();
    out.recuerdos = [R.recuerdos, R.memo.n];

    // Mala hierba: la primera caída de la tierra no lo es
    g.opts.godMode = false;
    const hit = () => g.incoming(99999, true, P.pos.clone().set(0, 0, 1), null, null, true);
    P.iframes = 0;
    hit();
    out.resiste = P.alive;

    // tres velas: a la tercera caída se acaba, y los recuerdos se quedan
    out.caidas = [];

    for (let i = 0; i < 3; i++) {
      step(90);
      P.iframes = 0;
      P.act = null;
      hit();
      step(60);
      R.respawn();
      step(60);
      out.caidas.push([P.alive, g.panels.open]);
    }

    out.guardada = localStorage.getItem('hallgrim_run');
    return out;
  });

  expect(result.frascos).toBe(3);
  expect(result.vida).toBeGreaterThan(200);
  expect(result.jura).toEqual([true, true, ['velas', 'precio']]);
  expect(result.precio).toBe(120);

  const { oro, don, reliquia, cofre } = result.premios;

  for (const p of Object.values(result.premios)) {
    expect(p).toMatchObject({ paso: true, to: true, tres: true, saldado: true });
  }

  expect(don.pts).toBeGreaterThanOrEqual(1);
  expect(reliquia.rel).toBe(1);
  expect(cofre.cofres).toBe(1);

  if (oro) {
    expect(oro.gold).toBe(oro.n);
  }

  expect(result.cambia).toBe(true);
  expect(result.unaVez).toBe(true);
  expect(result.recuerdos[0]).toBeGreaterThan(5);
  expect(result.resiste).toBe(true);
  expect(result.caidas).toEqual([
    [true, false],
    [true, false],
    [false, true],
  ]);
  expect(result.guardada).toBeNull();
  await expect(page.locator('.hgp-win h2')).toHaveText('La última vela');

  // otra visita: los recuerdos siguen ahí
  const kept = result.recuerdos[1];
  await page.reload();
  await page.waitForFunction(() => window.__game, null, { timeout: 180_000 });
  // lo que no guarda la mesa lo guarda la copia, en la sala donde cayó
  const memo = await page.evaluate(() => {
    const { n, fall } = window.__game.RUN.memo;
    return { n, left: fall?.n || 0, cls: fall?.cls };
  });
  expect(memo.cls).toBe('guerrero');
  expect(memo.left).toBeGreaterThan(0);
  expect(Math.ceil(memo.n + memo.left)).toBeGreaterThanOrEqual(kept);
  expect(errors).toEqual([]);
});
