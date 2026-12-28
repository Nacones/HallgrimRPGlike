// El premio de cuatro piezas: una habilidad de ese traje se comporta distinto. Son dieciocho, tres por campeón.
import { game, player } from '../core/state.js';
import { SETS } from '../run/gear.js';
import { addArrows } from './quiver.js';
import { shadowWolf } from './shadow-wolf.js';

const dirOf = (a) => player.pos.clone().set(Math.sin(a), 0, Math.cos(a));

/** hero → conjunto → { text, run(G, i, S) }. Corre tras cada golpe de la habilidad que lleva su elemento */
export const FOUR = {
  guerrero: [
    {
      text: 'Tu Embestida Umbral deja un lobo de sombra que pelea a tu lado 7 latidos.',
      run: (G) => shadowWolf(7),
    },
    {
      text: 'Tu Escudo Tormenta llama tres rayos sobre los enemigos cercanos.',
      run(G) {
        const seen = [];

        for (let k = 0; k < 3; k++) {
          G.after(0.3 + k * 0.22, () => {
            const e = G.near(G.pos(), 10, seen)[0];

            if (!e) {
              return;
            }

            seen.push(e);
            const p = e.pos.clone().setY(0);
            G.fx.strike(p, { element: 'rayo', scale: 1 });
            G.area({ pos: p, r: 1.7, dmg: 34, el: 'rayo', status: ['stun', 0.6] });
            G.sfx('thunder', p, { vol: 0.5 });
          });
        }
      },
    },
    {
      text: 'Tu Tajo Volcánico abre otra fisura a tu espalda.',
      run(G) {
        const p = G.pos().setY(0.03);
        const d = dirOf(G.ry() + Math.PI);
        G.fx.groundSlash(p, d, 8, 0xff6a1f);
        G.line({ from: p, dir: d, len: 8, w: 1.4, speed: 30, dmg: 24, el: 'fuego' });

        for (let k = 0; k < 3; k++) {
          const q = p.clone().addScaledVector(d, 1.8 + k * 2.2);
          G.after(0.6 + k * 0.15, () => {
            G.fx.geyser?.(q, { element: 'fuego', scale: 1 });
            G.area({ pos: q, r: 1.7, dmg: 46, el: 'fuego', heavy: true, launch: 4 });
            G.sfx('geyser', q, { vol: 0.5 });
          });
        }
      },
    },
  ],
  cazador: [
    {
      text: 'Tu Molino de Escarcha deja un cepo helado en el sitio donde empezaste.',
      run(G, i) {
        if (i) {
          return;
        }

        G.trap({
          off: player.pos.clone().set(0, 0, 0),
          r: 1.3,
          arm: 0.35,
          life: 10,
          el: 'hielo',
          onFire(q) {
            G.fx.nova(q, { element: 'hielo', r: 3, dur: 0.5 });
            G.area({ pos: q, r: 3, dmg: 44, el: 'hielo', heavy: true, status: ['freeze', 2] });
          },
        });
      },
    },
    {
      text: 'En tu Paso del Cuervo, los cuervos te traen dos flechas.',
      run(G, i) {
        if (!i) {
          G.after(0.35, () => {
            addArrows(2);
            G.sfx('shield_catch', G.pos(), { vol: 0.5, pitch: 1.4 });
          });
        }
      },
    },
    {
      text: 'Tu Flecha del Alba deja un camino de luz que quema 4 latidos.',
      run(G, i) {
        if (i) {
          return;
        }

        const a = G.pos().setY(0.03);
        const d = G.fwd();

        for (let k = 0; k < 4; k++) {
          G.zone('sanctuary', a.clone().addScaledVector(d, 2.5 + k * 3), {
            r: 1.7,
            dur: 4,
            el: 'luz',
            dps: 20,
          });
        }
      },
    },
  ],
  sacerdote: [
    {
      text: 'Tu Himno suena otra vez un latido después, con la mitad de fuerza.',
      run(G, i) {
        if (i) {
          return;
        }

        G.after(1, () => {
          const p = G.pos().setY(0.05);
          G.fx.nova(p, { element: 'luz', r: 4.5, dur: 0.5 });
          G.wave({ pos: p, r: 4.5, dur: 0.35, dmg: 42, el: 'luz', knock: 5 });
          G.heal(12);
          G.sfx('cast_luz', p, { pitch: 1.2 });
        });
      },
    },
    {
      text: 'Al apagarse, tu Santuario de Piedra revienta y lanza a quien siga dentro.',
      run(G, i) {
        if (i) {
          return;
        }

        const p = G.pos().setY(0.05);
        G.after(6, () => {
          G.fx.nova(p, { element: 'tierra', r: 4.4, dur: 0.5 });
          G.fx.burst('stone', p, null, 2);
          G.area({ pos: p, r: 4.2, dmg: 90, el: 'tierra', heavy: true, launch: 7 });
          G.sfx('slam_huge', p, { vol: 0.6 });
          G.shake(0.5);
        });
      },
    },
    {
      text: 'Tu Martillo del Cielo deja el suelo en llamas 4 latidos.',
      run(G, i) {
        if (i === 2) {
          const e = G.near(G.aimPoint(13), 2.8)[0];
          const p = (e ? e.pos.clone() : G.aimPoint(13)).setY(0.03);
          G.after(0.25, () => G.zone('lava', p, { r: 2.8, dur: 4, el: 'fuego', dps: 22 }));
        }
      },
    },
  ],
  brujo: [
    {
      text: 'Al cerrarse, tu Abismo escupe cuatro almas que persiguen y te traen vida.',
      run(G, i, S) {
        if (i) {
          return;
        }

        const p = G.aimPoint(12);
        G.after((S.v === 1 ? 4.4 : S.v ? 1.1 : 2.6) + 0.1, () => {
          for (let k = 0; k < 4; k++) {
            G.shot({
              kind: 'soul',
              el: 'sombra',
              pos: p.clone().setY(1.2),
              dir: dirOf(k * 1.571 + 0.4),
              speed: 10,
              dmg: 22,
              range: 28,
              pierce: 2,
              home: 6,
              rehit: 0.5,
              r: 0.5,
              knock: 0.5,
              onHit(s, e) {
                G.drain(e, 4);
              },
            });
          }
        });
      },
    },
    {
      text: 'Tu Mandíbula vuelve a morder en el mismo sitio un latido después.',
      run(G, i) {
        if (i) {
          return;
        }

        const p = G.aimPoint(12);
        const f = G.fwd();
        G.after(1.15, () => {
          G.fx.jaws?.(p, dirOf(Math.atan2(f.x, f.z) + 1.57), { element: 'tierra', r: 3 });
          G.sfx('jaws', p);
          G.after(0.32, () => {
            G.area({
              pos: p,
              r: 3.2,
              dmg: 48,
              el: 'tierra',
              heavy: true,
              knock: 0,
              status: ['root', 1.2],
            });
            G.shake(0.4);
          });
        });
      },
    },
    {
      // el estallido está en la propia habilidad: solo ella sabe dónde acaba cada alma
      text: 'Tus Espectros de Escarcha estallan al irse.',
      run() {},
    },
  ],
  picaro: [
    {
      text: 'Tus Frascos de Brasa vuelven a estallar un latido después de caer.',
      run(G, i) {
        if (i) {
          return;
        }

        const p = G.aimPoint(10);
        G.after(1.6, () => G.boom(p, 3, { dmg: 60, el: 'fuego', launch: 4 }));
      },
    },
    {
      text: 'Tu Danza de Sombras empieza con un rugido que aturde alrededor.',
      run(G, i) {
        if (i) {
          return;
        }

        const p = G.pos().setY(0.05);
        G.fx.nova(p, { element: 'sombra', r: 4.4, dur: 0.45 });
        G.area({ pos: p, r: 4.4, dmg: 26, el: 'sombra', knock: 4, status: ['stun', 1.3] });
        G.sfx('brute_roar', p, { vol: 0.6, pitch: 1.2 });
        G.shake(0.4);
      },
    },
    {
      text: 'Tu Paso Relámpago se puede usar dos veces seguidas.',
      run() {},
    },
  ],
  mago: [
    {
      text: 'Tu Cadena de Rayos vuelve a saltar medio latido después, entre tres enemigos.',
      run(G, i) {
        if (i) {
          return;
        }

        G.after(0.85, () => {
          const set = [];
          let from = G.hand();

          for (let k = 0; k < 3; k++) {
            const e = G.near(k ? set[k - 1].pos : G.pos(), k ? 6 : 12, set)[0];

            if (!e) {
              return;
            }

            set.push(e);
            const to = G.mid(e, from.clone());
            G.bolt(from, to, 'rayo');
            G.hurt(e, 26, { el: 'rayo', knock: 1, stagger: 0.4 });
            from = to;
          }
        });
      },
    },
    {
      text: 'Al apagarse, tu Rayo Prisma estalla en el último sitio donde apuntaste.',
      run(G, i, S) {
        if (i) {
          return;
        }

        G.after((S.emp ? 1.7 : 1.1) + 0.05, () => {
          const p = G.aimPoint(13).setY(0.05);
          G.fx.strike(p, { element: 'luz', scale: 1.4 });
          G.fx.nova(p, { element: 'luz', r: 3.4, dur: 0.45 });
          G.area({ pos: p, r: 3.2, dmg: 74, el: 'luz', heavy: true, status: ['blind', 2] });
          G.sfx('thunder', p, { pitch: 1.4, vol: 0.6 });
          G.shake(0.35);
        });
      },
    },
    {
      text: 'Tu Orbe de Invierno lanza otro más pequeño hacia atrás.',
      run(G, i) {
        if (i) {
          return;
        }

        const d = dirOf(G.ry() + Math.PI);
        G.shot({
          kind: 'winterOrb',
          el: 'hielo',
          pos: G.pos().addScaledVector(d, 1).setY(1.2),
          dir: d,
          speed: 5,
          dmg: 14,
          range: 10,
          pierce: 99,
          r: 0.6,
          rehit: 0.7,
          knock: 1,
          status: ['slow', 2],
          onEnd(s) {
            G.fx.nova(s.pos.clone().setY(0.05), { element: 'hielo', r: 2.8, dur: 0.4 });
            G.area({ pos: s.pos, r: 2.8, dmg: 34, el: 'hielo', status: ['freeze', 1.2] });
          },
        });
      },
    },
  ],
};

/** ¿la habilidad de esta tecla tiene despierto el premio de cuatro piezas? */
export const fourOn = (slot) => {
  const L = SETS[game.heroId];
  return !!player.gear.four?.some((n) => L[n].el === slot);
};

export function runFour(G, slot, i, S) {
  for (const n of player.gear.four || []) {
    if (SETS[game.heroId][n].el === slot) {
      FOUR[game.heroId][n].run(G, i, S);
    }
  }
}
