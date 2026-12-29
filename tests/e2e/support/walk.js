/** Se ejecuta dentro de la página: recorre salas hasta `last`. Devuelve la ruta y lo que hizo cada dios */
export async function walkTo(page, last, limit = 4000) {
  return page.evaluate(
    async ([last, limit]) => {
      const g = window.__game;
      const { P: player } = g;
      const run = g.RUN;
      const wait = (ms) => new Promise((done) => setTimeout(done, ms));
      const step = (frames) => {
        for (let i = 0; i < frames; i++) {
          g.step(1 / 30);
        }
      };
      const kill = (enemy) => {
        // el escudo solo cede ante su elemento: aquí se retira antes del golpe
        enemy.costra = 0;
        enemy.hp = 1;
        g.hurt(enemy, 99_999, { el: null, noReact: true });
      };
      const route = [];
      const gods = {};

      // cada sala se descarga una antes: se le da tiempo real a la red
      for (let i = 0; run.id !== last && i < limit; i++) {
        if (route.at(-1) !== run.id) {
          route.push(run.id);
        }

        const room = g.ROOMS[run.id];
        run.escena.skip();

        if (run.cleared) {
          const door = run.puertas.on && run.puertas.list[(route.length + 2) % 3];
          player.pos.set(door ? door.x : 0, 0, door ? door.z : -room.hz + 1.1);
          step(12);
          await wait(4);
        } else if (room.dios) {
          const god = run.foe;

          if (!god || god.dead) {
            step(6);
            await wait(4);
            continue;
          }

          run.saltaEntrada();
          step(60);

          if (god.state !== 'move') {
            continue;
          }

          // umbral a umbral: cada uno arranca su mecánica
          gods[god.type] ??= [];

          if (god.mode === 'combate' && !god.ward) {
            g.hurt(god, god.maxHp * 9, { el: null, noReact: true });
            step(4);
            gods[god.type].push(god.dead ? 'cae' : god.gate);
          } else if (god.mode === 'mecanica') {
            god.stopAll();
            god.mode = 'combate';
            god.ward = false;
            god.brk = null;
            god.interrupt(
              (function* () {
                yield 0.1;
              })(),
            );
          }
        } else {
          g.enemies.filter((e) => !e.dead).forEach(kill);

          if (room.prueba === 'porton') {
            // sin peso no se abre: primero el barro, luego el golpe fuerte
            const [x, z] = room.barro[0];
            player.pos.set(x, 0, z);
            step(90);
            player.pos.set(0, 0, -2.6);
            g.mud.onHeavy?.(player.pos, g.mud.lvl);
            step(40);
          } else if (room.prueba && !room.waves) {
            // los corredores se ganan llegando al fondo
            player.pos.set(0, 0, -room.hz + 2.2);
          }

          step(12);
          await wait(1);
        }
      }

      return {
        route,
        gods,
        room: run.id,
        cleared: run.cleared,
        left: g.enemies.filter((e) => !e.dead).map((e) => [e.type, e.hp, e.state, e.costra]),
      };
    },
    [last, limit],
  );
}
