import { expect, test } from '@playwright/test';

test('cada ajuste gráfico se aplica, todo se rompe al golpe y toda luz tiene de dónde salir', async ({
  page,
}) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on(
    'console',
    (m) =>
      m.type() === 'error' && /WebGL|Shader/.test(m.text()) && errors.push(m.text().slice(0, 300)),
  );
  await page.addInitScript(() => localStorage.setItem('hallgrim_aprendido', '1'));
  await page.goto('/?test');
  await page.waitForFunction(() => window.__game, null, { timeout: 180_000 });

  const r = await page.evaluate(async () => {
    const g = window.__game;
    const { applyOption, setQuality, CHOICES, post, room } = g;
    const o = {};
    g.start('guerrero', 'mazmorra');
    g.sim(20);
    g.RUN.escena.cancel?.();
    g.RUN.irA('mercado');
    g.sim(20);

    const set = (k, v) => {
      g.opts[k] = v;
      applyOption(k, v);
    };

    setQuality('media');
    o.media = [room.tex.surfaces.detail, post.main.samples];
    set('bordes', 'muy finos');
    o.msaa = post.main.samples;
    set('bordes', 'auto');
    o.vuelve = post.main.samples;
    set('texturas', 'baja');
    o.textura = room.tex.surfaces.sets.stone.rt.width;
    set('escala', '60 %');
    o.escala = g.renderer.getPixelRatio();
    set('sombras', 'baja');
    set('oclusion', 'alta');
    set('particulas', 'pocas');
    g.draw();

    for (const k of ['escala', 'sombras', 'oclusion', 'particulas']) {
      set(k, CHOICES[k][0]);
    }

    // romper: los trozos salen y el paso queda libre
    const B = g.stage.ambience.breakables;
    const barrel = B.whole.find((q) => q.id === 'barril');
    const n = room.colliders.length;
    room.hitProps({ x: barrel.x, y: 0, z: barrel.z }, 0.2, { x: 1, z: 0 }, 4);
    o.roto = [B.whole.includes(barrel), B.stats.trozos > 8, room.colliders.length < n];

    for (let i = 0; i < 240; i++) {
      B.update(1 / 60, []);
    }

    o.quietos = B.stats.despiertos;

    // luces: cada una tiene cerca una llama, algo que brilla, agua o un claro de cielo
    set('vida', false);
    set('vida', true);
    o.sinFuente = [];

    for (const id in g.ROOMS) {
      const d = g.ROOMS[id];

      if (d.open || d.vacio || id === 'fragua' || id === 'caida') {
        continue; // la lava y la herida del cielo alumban por su cuenta
      }

      const s = g.stage.show(d);

      for (const l of s.light.lamps) {
        const ok =
          s.emit.some(
            (e) => (e.t !== 'brillo' || e.k >= 0.4) && Math.hypot(e.x - l.x, e.z - l.z) < 1.8,
          ) ||
          s.pools.some(
            (p) => Math.abs(p.x - l.x) < p.w / 2 + 0.6 && Math.abs(p.z - l.z) < p.h / 2 + 0.6,
          );

        if (!ok) {
          o.sinFuente.push(`${id} ${l.x.toFixed(1)} ${l.y.toFixed(1)} ${l.z.toFixed(1)}`);
        }
      }
    }

    g.draw();
    return o;
  });

  expect(errors).toEqual([]);
  expect(r.media).toEqual(['media', 0]);
  expect(r.msaa).toBe(4);
  expect(r.vuelve).toBe(0);
  expect(r.textura).toBe(512);
  expect(r.escala).toBeCloseTo(0.6);
  expect(r.roto).toEqual([false, true, true]);
  expect(r.quietos).toBe(0);
  expect(r.sinFuente).toEqual([]);
});
