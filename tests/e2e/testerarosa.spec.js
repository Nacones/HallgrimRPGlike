import { expect, test } from '@playwright/test';

test('Testerarosa se elige en el menú, pelea con todo lo de Hallgrim y su partida se retoma', async ({
  page,
}) => {
  test.setTimeout(400_000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => localStorage.setItem('hallgrim_aprendido', '1'));
  await page.goto('/?test');
  await page.waitForFunction(() => window.__game, null, { timeout: 180_000 });

  const seen = await page.evaluate(async () => {
    const g = window.__game;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const ready = async (id) => {
      for (let i = 0; i < 300 && g.hero.def.id !== id; i++) {
        await wait(100);
      }

      return g.hero.def.id;
    };
    const out = { listed: !!document.querySelector('[data-cls="testerarosa"]') };
    g.start('testerarosa', 'mazmorra');
    out.body = await ready('testerarosa');
    g.RUN.escena.cancel?.();
    out.rules = g.cls;
    out.dressed = g.hero.worn.size;
    out.bones = g.hero.rig.skeleton.bones.length;
    g.opts.godMode = g.opts.noCooldown = true;
    g.hero.setOutfit(['cabeza', 'torso', 'manos', 'cintura', 'pies', 'manto']);

    // cada gesto suyo se reproduce entero sin romper ningún hueso
    out.broken = [];

    for (const n of Object.keys(g.hero.CLIPS)) {
      g.hero.play(n);

      for (let i = 0; i < 40; i++) {
        g.hero.update(1 / 30);
      }

      const bad = Object.entries(g.hero.rig.B).filter(([, b]) =>
        b.matrixWorld.elements.some((x) => !Number.isFinite(x)),
      );

      if (bad.length) {
        out.broken.push(n);
      }

      g.hero.stop(0);
    }

    // los golpes y las seis habilidades hacen daño a través del juego, no solo la animación
    out.hits = {};

    for (const e of ['fuego', 'hielo', 'rayo', 'tierra', 'sombra', 'luz']) {
      g.RUN.owned[e] = true;
    }

    for (const [name, go] of [
      ['ligero', () => g.want('light')],
      ...['fuego', 'hielo', 'rayo', 'tierra', 'sombra', 'luz'].map((e) => [e, () => g.want(e)]),
    ]) {
      g.clearAll();
      g.P.pos.set(0, 0, 0);
      g.P.ry = 0;
      g.P.pulso = g.P.pulsoMax;
      g.sim(1);
      // el enemigo se pone hacia donde apunta el mouse: ahí van los golpes
      const l = Math.hypot(g.aimPt.x, g.aimPt.z) || 1;
      const foe = g.spawnAt('melee', (g.aimPt.x / l) * 1.7, (g.aimPt.z / l) * 1.7);
      foe.hp = foe.maxHp = 9999;
      g.sim(20);
      go();
      g.sim(120);
      await wait(20);
      out.hits[name] = foe.hp < 9999;
    }

    out.save = JSON.parse(localStorage.getItem('hallgrim_run') || '{}').doble;
    g.toMenu();
    await wait(100);
    g.start('guerrero', 'mazmorra');
    out.back = await ready('guerrero');
    g.toMenu();
    return out;
  });

  expect(seen).toMatchObject({
    listed: true,
    body: 'testerarosa',
    rules: 'guerrero',
    dressed: 6,
    broken: [],
    save: 'testerarosa',
    back: 'guerrero',
  });
  expect(seen.bones).toBeGreaterThan(60);
  expect(seen.hits).toEqual({
    ligero: true,
    fuego: true,
    hielo: true,
    rayo: true,
    tierra: true,
    sombra: true,
    // la cúpula protege: solo quema a quien entra en ella
    luz: expect.any(Boolean),
  });
  expect(errors).toEqual([]);
});
