// 36 habilidades: una por elemento y clase, cada una con 2 variantes de talento. `G` es la API de ability-kit.js (ya traducida si el jugador le cambió el elemento).
// run(G,i,S) se llama en cada evento `hit` del clip (i = número de golpe). S={v:0|1|2, emp:runas del mago gastadas}. start (opcional) al iniciar el clip. sig = habilidad inicial de la clase.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const dirA = (a) => V(Math.sin(a), 0, Math.cos(a));
const side = (d) => V(d.z, 0, -d.x);

export const SKILLS = {
  guerrero: {
    fuego: {
      name: 'Tajo Volcánico',
      cd: 12,
      cost: 120,
      desc: 'Abre una fisura que late y revienta en columnas de fuego, una tras otra.',
      v: [
        ['Falla Triple', 'Tres fisuras en abanico que golpean al instante, sin columnas.'],
        ['Corazón de Magma', 'Menos columnas, pero más grandes y dejan charcos de lava.'],
      ],
      run(G, i, S) {
        const d = G.fwd();
        const p = G.at(1.4);
        const a = G.ry();
        G.melee({
          range: 3,
          arc: 2.2,
          dmg: 42,
          el: 'fuego',
          heavy: true,
          knock: 5,
        });

        if (S.v === 1) {
          for (const o of [-0.42, 0, 0.42]) {
            const q = dirA(a + o);
            G.fx.groundSlash(p, q, 11, 0xff6a1f);
            G.line({
              from: p,
              dir: q,
              len: 11,
              w: 1.3,
              speed: 34,
              dmg: 58,
              el: 'fuego',
              heavy: true,
              launch: 3,
            });
          }

          G.shake(0.5);
          return;
        }

        G.fx.groundSlash(p, d, 11, 0xff6a1f);
        G.line({
          from: p,
          dir: d,
          len: 11,
          w: 1.2,
          speed: 30,
          dmg: 24,
          el: 'fuego',
        });
        const n = S.v ? 3 : 6;
        const g = S.v ? 3.4 : 1.9;

        for (let k = 0; k < n; k++) {
          const q = p.clone().addScaledVector(d, 1 + k * g);
          G.after(0.85 + k * 0.15, () => {
            G.fx.geyser?.(q, { element: 'fuego', scale: S.v ? 1.5 : 1 });
            G.area({
              pos: q,
              r: S.v ? 2.3 : 1.6,
              dmg: S.v ? 78 : 58,
              el: 'fuego',
              heavy: true,
              launch: 5,
            });

            if (S.v) {
              G.zone('lava', q, { r: 1.9, dur: 4, el: 'fuego', dps: 18 });
            }

            G.sfx('geyser', q, { vol: 0.7 });
            G.shake(0.22);
          });
        }
      },
    },
    hielo: {
      name: 'Muralla Glacial',
      cd: 16,
      cost: 140,
      desc: 'Alza un muro de hielo que bloquea 5 latidos. Rómpelo con un golpe pesado: estalla en esquirlas.',
      v: [
        ['Bastión', 'El muro dura 8 latidos y te da 50 de escudo.'],
        ['Avalancha', 'El muro revienta solo al instante y arrasa hacia delante.'],
      ],
      run(G, i, S) {
        G.melee({
          range: 3.6,
          arc: 2.2,
          dmg: 40,
          el: 'hielo',
          heavy: true,
          knock: 7,
          status: ['freeze', 1.4],
        });
        G.sfx('icewall');
        G.dust(0.6);
        G.shake(0.5);

        if (S.v === 1) {
          G.barrier(50);
        }

        const W = G.wall({
          el: 'hielo',
          dur: S.v === 1 ? 8 : 5,
          onShatter(p, d) {
            const a = Math.atan2(d.x, d.z);

            for (let k = 0; k < 13; k++) {
              G.shot({
                kind: 'shard',
                el: 'hielo',
                pos: p
                  .clone()
                  .add(dirA(a + (k - 6) * 0.25).multiplyScalar(0.5))
                  .setY(1),
                dir: dirA(a + (k - 6) * 0.11),
                speed: 26,
                dmg: 34,
                range: 13,
                r: 0.32,
                pierce: 3,
                heavy: true,
                knock: 5,
                status: ['slow', 2],
              });
            }
          },
        });

        if (S.v === 2) {
          const f = G.fwd();
          G.after(0.45, () => W.shatter(f));
        }
      },
    },
    rayo: {
      name: 'Escudo Tormenta',
      cd: 8,
      sig: true,
      needShield: true,
      desc: 'Lanza el escudo: rebota entre enemigos descargando rayos y vuelve.',
      v: [
        ['Martillo de Trueno', 'Solo 2 rebotes, pero cada impacto pega más del doble y aturde.'],
        [
          'Tormenta Errante',
          'Hasta 13 rebotes. Cada impacto recarga un poco tus demás habilidades.',
        ],
      ],
      run(G, i, S) {
        G.throwShield({
          dmg: S.v === 1 ? 82 : 36,
          el: 'rayo',
          bounces: S.v === 1 ? 2 : S.v ? 13 : 7,
          onHit(s, e) {
            if (S.v === 1) {
              G.status(e, 'stun', 1.1);
            }

            if (S.v === 2) {
              G.cool(0.4, 'rayo');
            }

            const n = G.near(e.pos, 5, [e])[0];

            if (n) {
              G.bolt(G.mid(e), G.mid(n), 'rayo');
              G.hurt(n, 20, {
                el: 'rayo',
                dir: n.pos.clone().sub(e.pos).normalize(),
                knock: 1,
              });
            }
          },
        });
      },
    },
    tierra: {
      name: 'Sismo',
      cd: 13,
      cost: 160,
      needShield: true,
      desc: 'Golpea el suelo: ola radial de roca que lanza a los enemigos.',
      v: [
        ['Corazón del Sismo', 'Primero atrae a todos hacia ti y luego estalla.'],
        ['Réplicas', 'Tres ondas seguidas, cada una más amplia.'],
      ],
      run(G, i, S) {
        const p = G.at(0.7);

        const hit = (r, dmg) => {
          G.fx.nova(p, { element: 'tierra', r, dur: 0.6 });
          G.fx.decal('crack', p, r * 0.75);
          G.fx.burst('stone', p, null, 2);
          G.wave({
            pos: p,
            r,
            dur: 0.4,
            dmg,
            el: 'tierra',
            heavy: true,
            knock: 4,
            launch: 6.5,
          });
          G.ring(p, 12, (d) =>
            G.shot({
              kind: 'quake',
              pos: p.clone().addScaledVector(d, 0.7),
              dir: d,
              speed: 12,
              decel: 9,
              dmg: 0,
              range: r * 0.83,
              ghost: true,
            }),
          );
          G.dust(1);
          G.shake(0.8);
          G.sfx('slam_huge', p, { vol: 0.6 });
        };

        if (S.v === 1) {
          G.zone('storm', p, {
            r: 8,
            dur: 0.55,
            dps: 0,
            pull: 30,
            el: 'tierra',
          });
          G.after(0.55, () => hit(5, 104));
          return;
        }

        if (S.v === 2) {
          hit(4, 34);
          G.after(0.5, () => hit(6, 40));
          G.after(1, () => hit(8, 48));
          return;
        }

        hit(6.5, 66);
        G.stop(0.07);
      },
    },
    sombra: {
      name: 'Embestida Umbral',
      cd: 9,
      cost: 110,
      needShield: true,
      rush: true,
      desc: 'Carga envuelto en sombra: atraviesa, arrastra y estrella a los enemigos.',
      v: [
        ['Toro Negro', 'Carga el doble de lejos y el choque final pega el doble.'],
        ['Arremetida Férrea', 'Al chocar ganas 45 de escudo y 4 de Furia.'],
      ],
      rushOpts: (v) => ({
        time: v === 1 ? 1.25 : 0.7,
        speed: 15,
        dmg: 44,
        end: v === 1 ? 60 : 28,
        el: 'sombra',
        bar: v === 2 ? 45 : 0,
      }),
    },
    luz: {
      name: 'Grito del Alba',
      cd: 20,
      cost: 200,
      needShield: true,
      desc: 'Alzas el escudo: cúpula de luz de 4 latidos que deshace saetas y quema a quien entre.',
      v: [
        [
          'Grito de Guerra',
          'Sin cúpula: aturde alrededor, llena media Furia y pegas un 30 % más durante 7 latidos.',
        ],
        ['Égida Andante', 'La cúpula camina contigo 5 latidos, pero es más pequeña.'],
      ],
      run(G, i, S) {
        const p = G.pos().setY(0);

        if (S.v === 1) {
          G.fx.nova(p, { element: 'luz', r: 5.5, dur: 0.5 });
          G.area({
            pos: p,
            r: 5.5,
            dmg: 20,
            el: 'luz',
            knock: 6,
            status: ['stun', 1.3],
          });
          G.fury(6);
          G.buff('grito', 'Grito de guerra', 7, { dmg: 1.3 });
          G.shake(0.5);
          G.sfx('charge_boss', p, { vol: 0.5 });
          return;
        }

        G.dome({
          r: S.v ? 2.7 : 3.6,
          dur: S.v ? 5 : 4,
          el: 'luz',
          dps: S.v ? 20 : 28,
          follow: !!S.v,
        });
        G.area({ pos: p, r: 3.6, dmg: 36, el: 'luz', knock: 10 });
        G.shake(0.3);
      },
    },
  },
  cazador: {
    fuego: {
      name: 'Flecha de Brea Viva',
      cd: 8,
      sig: true,
      desc: 'Se clava y late hasta estallar. Cada flecha que aciertes la hace más fuerte; un tajo la revienta al instante y te devuelve dos flechas.',
      v: [
        ['Racimo', 'Al estallar suelta cinco brasas pequeñas.'],
        ['Brea Ardiente', 'Explosión menor, pero deja un charco en llamas que frena.'],
      ],
      run(G, i, S) {
        const bang = (p, n) => {
          if (S.v === 1) {
            G.boom(p, 2.2, { dmg: 52 + n * 20, el: 'fuego', launch: 4 });

            for (let k = 0; k < 5; k++) {
              const q = p.clone().add(dirA(k * 1.257 + 0.4).multiplyScalar(2.9));
              G.after(0.18 + k * 0.06, () => G.boom(q, 1.7, { dmg: 36, el: 'fuego', small: true }));
            }
          } else if (S.v === 2) {
            G.boom(p, 2.4, { dmg: 44 + n * 16, el: 'fuego', small: true });
            G.zone('burn', p, {
              r: 3.2,
              dur: 6,
              el: 'fuego',
              dps: 26,
              slow: true,
            });
          } else {
            G.boom(p, 2.6 + n * 0.5, {
              dmg: 82 + n * 34,
              el: 'fuego',
              launch: 6,
            });
          }
        };

        G.shot({
          kind: 'arrowBoom',
          el: 'fuego',
          pos: G.at(0.9, 1.35),
          dir: G.fwd(),
          speed: 28,
          dmg: 22,
          range: 18,
          r: 0.28,
          onHit(s, e) {
            if (!e.dead) {
              G.stick(e, { dur: 3, el: 'fuego', onBoom: bang });
            } else {
              bang(e.pos.clone().setY(0.05), 0);
            }
          },
          onEnd(s) {
            if (!s.hits.size) {
              bang(s.pos.clone().setY(0.05), 0);
            }
          },
        });
      },
    },
    hielo: {
      name: 'Molino de Escarcha',
      cd: 10,
      cost: 110,
      desc: 'Avanzas girando con las cuchillas heladas. Las vueltas frenan y la última congela.',
      v: [
        ['Vendaval', 'Las vueltas arrastran a los enemigos hacia ti y dejan el suelo helado.'],
        ['Molino con Cepo', 'Al frenar saltas atrás y dejas una trampa que congela.'],
      ],
      start(G) {
        G.iframes(0.3);
      },
      run(G, i, S) {
        const p = G.pos();
        const last = i === 3;
        G.area({
          pos: p,
          r: last ? 3.4 : 2.8,
          dmg: last ? 46 : 24,
          el: 'hielo',
          heavy: last,
          knock: S.v === 1 ? -4 : last ? 5 : 1.5,
          status: last && S.v !== 2 ? ['freeze', 1.6] : ['slow', 1.5],
        });

        G.sfx('swing_heavy', p, { pitch: 1 + i * 0.1, vol: 0.7 });

        if (!last) {
          G.push(G.fwd(), 8);
          G.fx.ring(p.setY(0.05), { color: 0x9fe0ff, r0: 1, r1: 2.8, dur: 0.25 });
          return;
        }

        G.fx.nova(p.setY(0.05), { element: 'hielo', r: 3.4, dur: 0.45 });
        G.shake(0.4);

        if (S.v === 1) {
          G.zone('frost', p, { r: 3.6, dur: 4, el: 'hielo', slow: true, dps: 6 });
        } else if (S.v === 2) {
          G.trap({
            off: V(),
            r: 1.2,
            arm: 0.3,
            life: 12,
            el: 'hielo',
            onFire(q) {
              G.fx.nova(q, { element: 'hielo', r: 3, dur: 0.5 });
              G.area({ pos: q, r: 3, dmg: 52, el: 'hielo', heavy: true, status: ['freeze', 2.4] });
            },
          });
          G.leap(-6, 0.28);
          G.iframes(0.32);
        }
      },
    },
    rayo: {
      name: 'Arco del Trueno',
      cd: 14,
      cost: 160,
      desc: 'Lanzas el arco girando: corta a la ida, a la vuelta y descarga rayos. Mientras vuela, peleas a patadas.',
      v: [
        ['Filos Gemelos', 'Dos arcos abren en curva a cada lado, algo más débiles.'],
        [
          'Rueda del Trueno',
          'Se queda girando casi tres latidos donde apuntas y frena a quien muerde.',
        ],
      ],
      run(G, i, S) {
        const d = Math.max(4, Math.min(S.v === 2 ? 11 : 9.5, G.aimDist()));

        for (const side of S.v === 1 ? [-1, 1] : [0]) {
          G.throwBow({
            dist: d,
            side,
            stay: S.v === 2 ? 2.8 : 0.3,
            r: 1.7,
            dmg: S.v === 1 ? 20 : S.v ? 19 : 30,
            every: S.v === 2 ? 0.36 : 0.3,
            status: S.v === 2 ? ['slow', 1] : undefined,
            el: 'rayo',
          });
        }

        G.shake(0.25);
      },
    },
    tierra: {
      name: 'Raíces Atadoras',
      cd: 14,
      cost: 140,
      desc: 'Una flecha que ata hasta 5 enemigos y los junta. Mientras están atados, cada tajo te da una flecha de más. Al final los aplasta.',
      v: [
        ['Selva Viva', 'Ata a 8 y los retiene casi el doble de tiempo.'],
        ['Hilera de Espinas', 'En vez de atar, una línea de estacas brota hacia delante.'],
      ],
      run(G, i, S) {
        if (S.v === 2) {
          const p = G.at(1);
          const d = G.fwd();
          G.fx.spikes(p, d, { element: 'tierra', len: 12 });
          G.line({
            from: p,
            dir: d,
            len: 12,
            w: 1.5,
            speed: 26,
            dmg: 92,
            el: 'tierra',
            heavy: true,
            launch: 5,
            status: ['root', 1.5],
          });
          G.shake(0.4);
          return;
        }

        G.shot({
          kind: 'arrowHero',
          el: 'tierra',
          pos: G.at(0.9, 1.35),
          dir: G.fwd(),
          speed: 26,
          dmg: 18,
          range: Math.min(15, G.aimDist()),
          r: 0.25,
          onEnd(s) {
            const p = s.pos.clone().setY(0.03);
            const dur = S.v ? 3.4 : 1.9;
            G.zone('roots', p, { r: 2, dur: dur + 0.3, el: 'tierra', dps: 0 });

            for (const e of G.near(p, S.v ? 6.5 : 5.5)) {
              e._presa = G.time() + dur;
            }

            G.tie(p, {
              r: S.v ? 6.5 : 5.5,
              max: S.v ? 8 : 5,
              dur,
              pull: 4.2,
              dmg: 16,
              el: 'tierra',
              onEnd(q) {
                G.fx.spikes(q, dirA(0), { element: 'tierra', len: 2 });
                G.area({
                  pos: q,
                  r: 2.8,
                  dmg: 64,
                  el: 'tierra',
                  heavy: true,
                  launch: 4,
                });
                G.shake(0.4);
              },
            });
          },
        });
      },
    },
    sombra: {
      name: 'Paso del Cuervo',
      cd: 11,
      cost: 120,
      desc: 'Te deshaces en cuervos, y cruzas cortando a todos en tu camino. Dos cuervos se quedan picoteando.',
      v: [
        ['Bandada', 'Cruzas menos, pero sueltas seis cuervos.'],
        ['Emboscada', 'Apareces a la espalda de quien apuntas y tu próximo golpe es certero.'],
      ],
      run(G, i, S) {
        const from = G.pos();
        const prey = S.v === 2 && G.nearAim(11);
        const d = G.fwd();
        G.iframes(0.4);
        G.fx.burst('ash', from.clone().setY(1), null, 1.6);

        if (prey) {
          G.behind(prey);
          G.hurt(prey, 64, { el: 'sombra', heavy: true, stagger: 0.6, dir: G.fwd() });
          G.P.crit = 3;
        } else {
          const to = G.blink(S.v === 1 ? 4.5 : 7);
          const L = Math.hypot(to.x - from.x, to.z - from.z);
          for (const e of G.near(from, L + 3)) {
            if (G.onLine(e, from, d, L + 1.2) < 1.9) {
              G.hurt(e, 54, { el: 'sombra', knock: 1, stagger: 0.5, dir: d.clone() });
            }
          }
        }

        G.fx.burst('ash', G.pos().setY(1), null, 1.6);
        G.sfx('swing_heavy', G.pos(), { pitch: 1.25 });
        const n = S.v === 1 ? 6 : 2;

        for (let k = 0; k < n; k++) {
          G.shot({
            kind: 'raven',
            el: 'sombra',
            pos: from.clone().setY(1.6),
            dir: dirA(G.ry() + (k - (n - 1) / 2) * 0.7),
            speed: 11,
            dmg: S.v === 1 ? 8 : 12,
            range: 32,
            pierce: 4,
            home: 7,
            rehit: 0.55,
            r: 0.4,
            knock: 1,
          });
        }
      },
    },
    luz: {
      name: 'Flecha del Alba',
      cd: 20,
      cost: 220,
      desc: 'Vacías el carcaj en un solo disparo que lo atraviesa todo y ciega. Cuantas más flechas tengas, más fuerte.',
      v: [
        ['Tres Albas', 'Tres flechas en abanico, cada una más débil.'],
        ['Aurora', 'Pega menos, pero te cura por cada enemigo que atraviesa.'],
      ],
      run(G, i, S) {
        const d = G.fwd();
        const a = G.ry();
        const n = G.emptyQuiver();
        const k = (0.42 + 0.116 * n) * (S.v === 1 ? 0.38 : S.v ? 0.62 : 1);

        for (const o of S.v === 1 ? [-0.2, 0, 0.2] : [0]) {
          G.shot({
            kind: 'dawn',
            el: 'luz',
            pos: G.at(1.2, 1.3),
            dir: dirA(a + o),
            speed: 36,
            dmg: Math.round(165 * k),
            range: 36,
            pierce: 99,
            r: 0.8,
            w: 1,
            heavy: true,
            launch: 4,
            status: ['blind', 3],
            onHit() {
              if (S.v === 2) {
                G.heal(12);
              }
            },
          });
        }

        G.push(d, -9);
        G.shake(0.6);
        G.light(G.at(1, 1.4), 0xfff1cf, 30, 0.3);
      },
    },
  },
  sacerdote: {
    rayo: {
      name: 'Martillo del Cielo',
      cd: 9,
      cost: 160,
      desc: 'Tres martillazos de rayo, cada uno mayor que el anterior. Cada enemigo al que alcanzan te da 6 de escudo.',
      v: [
        ['Sentencia Única', 'Un solo martillo colosal que aturde 2 latidos.'],
        ['Tormenta de Martillos', 'Nueve martillos pequeños caen alrededor del objetivo.'],
      ],
      run(G, i, S) {
        const e = G.near(G.aimPoint(13), 2.8)[0];
        const c = e ? e.pos.clone() : G.aimPoint(13);

        const fall = (p, k, dmg, big) => {
          G.fx.ring(p.clone().setY(0.05), {
            color: 0xffe13a,
            r0: 1.6 * k + 0.4,
            r1: 0.2,
            dur: 0.16,
            y: 0.05,
          });
          G.after(0.16, () => {
            G.fx.strike(p, { element: 'rayo', scale: k });
            const n = G.area({
              pos: p,
              r: 1.3 + k,
              dmg,
              el: 'rayo',
              heavy: big,
              launch: big ? 5 : 0,
              stagger: 0.6,
              status: big ? ['stun', S.v === 1 ? 2 : 1.2] : undefined,
            });

            if (n) {
              G.barrier(n * (S.v === 1 ? 14 : S.v ? 3 : 6));
            }

            G.sfx('thunder', p, { pitch: 1.3 - k * 0.25 });
            G.shake(0.2 + k * 0.25);
          });
        };

        if (S.v === 1) {
          if (i === 2) {
            fall(c, 2.4, 170, true);
          }

          return;
        }

        if (S.v === 2) {
          for (let k = 0; k < 3; k++) {
            G.after(k * 0.09, () =>
              fall(c.clone().add(dirA(rnd(0, TAU)).multiplyScalar(rnd(0, 2.8))), 0.7, 26, false),
            );
          }

          return;
        }

        fall(c, [0.7, 1, 1.7][i] ?? 1, [24, 36, 78][i] ?? 36, i === 2);
      },
    },
    tierra: {
      name: 'Santuario de Piedra',
      cd: 16,
      cost: 170,
      desc: 'Un círculo de 6 latidos que te cura y frena a los demás. Dentro, tus golpes dan el doble de escudo y el escudo no se deshace.',
      v: [
        ['Tierra Quemada', 'No cura: castiga con fuerza a quien lo pise.'],
        ['Refugio', 'Cura más y ninguna saeta entra.'],
      ],
      run(G, i, S) {
        const p = G.pos().setY(0.03);
        G.zone('sanctuary', p, {
          r: 4,
          dur: 6,
          el: 'tierra',
          dps: S.v === 1 ? 34 : 8,
          slow: true,
          heal: S.v === 1 ? 0 : S.v ? 10 : 6,
          block: S.v === 2,
        });
        G.tick(6, 0.1, () => {
          if (G.pos().setY(0.03).distanceTo(p) < 4) {
            G.P.holyT = G.time() + 0.25;
          }
        });
        G.area({ pos: p, r: 4, dmg: 18, el: 'tierra', knock: 8 });
        G.shake(0.3);
      },
    },
    hielo: {
      name: 'Sagrario de Hielo',
      cd: 9,
      vigil: 40,
      cost: 180,
      desc: 'Te encierras 1.2 latidos: nada te toca, te curas 35, sales con 60 de escudo y estallas congelando.',
      v: [
        ['Letargo', '2.2 latidos encerrado, pero te curas 80.'],
        ['Estallido Gélido', 'Medio latido, cura mínima y el doble de daño.'],
      ],
      run(G, i, S) {
        G.sfx('iceblock');
        G.iceblock(S.v === 1 ? 2.2 : S.v ? 0.5 : 1.2, () => {
          const p = G.pos().setY(0.05);
          G.heal(S.v === 1 ? 80 : S.v ? 10 : 35);
          G.barrier(S.v === 2 ? 30 : 60);
          G.fx.nova(p, { element: 'hielo', r: 5.5, dur: 0.5 });
          G.wave({
            pos: p,
            r: 5.5,
            dur: 0.25,
            dmg: S.v === 2 ? 120 : 60,
            el: 'hielo',
            heavy: true,
            status: ['freeze', 2.4],
          });
          G.shake(0.6);
        });
      },
    },
    luz: {
      name: 'Himno',
      cd: 6,
      vigil: 30,
      sig: true,
      desc: 'Consume tu escudo de fe y lo convierte en un estallido de luz: cuanto más escudo, más daño. Te cura 30.',
      v: [
        ['Coro', 'No gasta el escudo, pero el estallido es más débil.'],
        ['Castigo', 'El escudo se convierte en columnas de luz sobre los 6 enemigos más cercanos.'],
      ],
      run(G, i, S) {
        const b = G.P.barrier;
        const p = G.pos().setY(0.05);
        const r = 4 + b * 0.035;

        if (S.v !== 1) {
          G.P.barrier = 0;
        }

        G.heal(S.v === 1 ? 20 : 30);

        if (S.v === 2) {
          G.near(p, 13)
            .slice(0, 6)
            .forEach((e, k) =>
              G.after(0.1 * k, () => {
                if (e.dead) {
                  return;
                }

                G.fx.strike(e.pos.clone().setY(0), {
                  element: 'luz',
                  scale: 1,
                });
                G.hurt(e, 46 + b * 1.35, {
                  el: 'luz',
                  heavy: true,
                  stagger: 0.7,
                });
                G.sfx('thunder', e.pos, { vol: 0.5 });
              }),
            );
          G.shake(0.4);
          return;
        }

        G.fx.nova(p, { element: 'luz', r, dur: 0.6 });

        for (let k = 0; k < 3 + b / 25; k++) {
          G.fx.strike(p.clone().add(dirA(k * 2.4).multiplyScalar(r * 0.6)), {
            element: 'luz',
            scale: 0.6,
          });
        }

        G.wave({
          pos: p,
          r,
          dur: 0.4,
          dmg: (40 + b * 1.5) * (S.v ? 0.55 : 1),
          el: 'luz',
          heavy: b > 40,
          knock: 8,
          status: ['blind', 2],
        });
        G.shake(0.3 + b * 0.005);
      },
    },
    /** la definitiva: noche y alba. S.k = 1 con las doce velas, 0.3 con seis */
    sombra: {
      name: 'La Puerta Abierta',
      cd: 3,
      ult: true,
      clip: 'puerta',
      cost: 260,
      desc: 'Una vez cerró una puerta y nunca se lo perdonó. Esta la abre: la noche arrastra hacia ella a todos y, de golpe, sale el alba, que hiere, te cura y te cubre de escudo. Pide las doce velas; con seis se abre un 70 % más débil.',
      v: [
        [
          'Medianoche',
          'La noche hiere el doble y arrastra más lejos. El alba sale con la mitad de fuerza.',
        ],
        [
          'Mediodía',
          'La noche arrastra sin herir. El alba cura el doble y te llena el escudo entero.',
        ],
      ],
      nodes: {
        el: [
          'Rescoldo',
          'Al cerrarse la puerta te quedan dos velas encendidas.',
          'Tras la definitiva',
        ],
        r: [
          'Yesca',
          (n) => `Cada golpe y cada esquiva perfecta encienden un ${n * 6} % más de Vigilia.`,
        ],
        m: ['Los de fuera', 'Cada enemigo que la noche arrastra te da 12 de escudo.'],
      },
      run(G, i, S) {
        if (i === 0) {
          G.iframes(2.5);
          S.at = G.at(-1.7);
          S.front = G.at(0.9);
          S.door = G.door(S.at, G.ry(), S.k);
          G.sfx('slam_huge', undefined, { pitch: 0.7 });
          G.area({ pos: G.at(0.4), r: 3, dmg: 20 * S.k, el: 'sombra', knock: 0 });
          G.shake(0.5);
        } else if (i === 1) {
          // la noche: todos hacia la puerta
          const r = (S.v === 1 ? 10 : 8) * (S.k < 1 ? 0.8 : 1);
          const dmg = (S.v === 1 ? 36 : S.v ? 0 : 18) * S.k;
          const seen = new Set();
          S.door.night();
          G.sfx('cast_sombra', undefined, { pitch: 0.6 });
          G.zone('curse', S.front, { r: r * 0.6, dur: 1.15, el: 'sombra', dps: 0 });
          G.tick(1.1, 0.18, () => {
            if (S.day) {
              return;
            }

            for (const e of G.near(S.front, r)) {
              if (!seen.has(e)) {
                seen.add(e);
                G.status(e, 'slow', 3);

                if (S.rank('m')) {
                  G.barrier(12);
                }
              }

              G.pull(e, S.front, 15);

              if (dmg) {
                G.hurt(e, dmg, { el: 'sombra', knock: 0, stagger: 0.25, noReact: true });
              }
            }

            G.shake(0.12);
          });
        } else {
          // el alba
          const p = S.front.clone().setY(0.05);
          const r = S.k < 1 ? 7 : 10;
          S.day = true;
          S.door.dawn();
          G.dawn(p, r, S.k);
          G.wave({
            pos: p,
            r,
            dur: 0.35,
            dmg: 270 * S.k * (S.v === 1 ? 0.5 : 1),
            el: 'luz',
            heavy: true,
            launch: S.k < 1 ? 4 : 8,
            knock: 10,
            stagger: 1,
            // la noche ya los marcó: sin esto cada enemigo dispararía su propio eclipse sobre todos los demás
            noReact: true,
            status: ['blind', 3],
          });
          G.heal((S.v === 2 ? 110 : 55) * S.k);
          G.barrier((S.v === 2 ? 120 : 60) * S.k);
          G.shake(S.k < 1 ? 0.5 : 1);

          if (S.rank('el')) {
            G.after(0.7, () => G.kindle(20));
          }
        }
      },
    },
  },
  brujo: {
    fuego: {
      name: 'Pira de Almas',
      cd: 12,
      cost: 120,
      desc: 'Quemas 12 de tu vida para prender un círculo. Cada enemigo alcanzado te devuelve 9.',
      v: [
        ['Pira Voraz', 'La pira tira de los enemigos hacia el centro mientras arde.'],
        ['Cadáver Ardiente', 'Quien muera marcado por la pira explota sobre los demás.'],
      ],
      run(G, i, S) {
        const p = G.aimPoint(12);
        G.blood(12);
        G.fx.geyser?.(p, { element: 'fuego', scale: 1.3 });
        G.sfx('geyser', p);
        G.after(0.18, () => {
          const L = G.near(p, 3.5);

          for (const e of L) {
            G.drain(e, 9);

            if (S.v === 2) {
              e._pyre = {
                until: G.time() + 6,
                fn: (q) => G.boom(q, 2.8, { dmg: 70, el: 'fuego', launch: 4 }),
              };
            }
          }

          G.area({
            pos: p,
            r: 3.5,
            dmg: 62,
            el: 'fuego',
            heavy: true,
            knock: 2,
          });
          G.zone('lava', p, {
            r: 3,
            dur: S.v === 1 ? 4.5 : 3.5,
            el: 'fuego',
            dps: S.v === 1 ? 20 : 15,
            pull: S.v === 1 ? 7 : 0,
          });
          G.shake(0.45);
        });
      },
    },
    hielo: {
      name: 'Espectros de Escarcha',
      cd: 12,
      cost: 120,
      desc: 'Tres almas heladas persiguen a tus enemigos, los frenan y te traen vida.',
      v: [
        ['Legión', 'Siete almas menores.'],
        ['Alma Encadenada', 'Una sola alma que no muere: golpea sin parar durante 5 latidos.'],
      ],
      run(G, i, S) {
        const n = S.v === 1 ? 7 : S.v ? 1 : 3;

        for (let k = 0; k < n; k++) {
          G.shot({
            kind: 'soul',
            el: 'hielo',
            pos: G.at(0.6, 1.4),
            dir: dirA(G.ry() + (k - (n - 1) / 2) * 0.55),
            speed: S.v === 2 ? 12 : 9.5,
            dmg: S.v === 1 ? 16 : S.v ? 26 : 34,
            range: S.v === 2 ? 60 : 32,
            pierce: S.v === 2 ? 99 : 2,
            home: S.v === 2 ? 9 : 6,
            rehit: 0.5,
            r: 0.5,
            knock: 0.5,
            status: ['slow', 2],
            onHit(s, e) {
              G.drain(e, S.v === 1 ? 2 : 4);
            },
            // traje del Mictlán: al irse, cada alma estalla
            onEnd: S.four
              ? (s) => {
                  const q = s.pos.clone().setY(0.05);
                  G.fx.nova(q, { element: 'hielo', r: 2.2, dur: 0.35 });
                  G.area({ pos: q, r: 2.2, dmg: S.v === 1 ? 18 : 36, el: 'hielo' });
                }
              : undefined,
          });
        }

        G.sfx('necro_orb');
      },
    },
    rayo: {
      name: 'Vínculo Voraz',
      cd: 14,
      cost: 150,
      desc: 'Encadenas hasta 3 enemigos y les bebes la vida 3 latidos.',
      v: [
        ['Un Solo Amo', 'Un único objetivo, el triple de daño y de vida.'],
        ['Cadena Rota', 'Al terminar, los vínculos estallan y aturden.'],
      ],
      run(G, i, S) {
        const L = G.near(G.pos(), 9.5).slice(0, S.v === 1 ? 1 : 3);

        if (!L.length) {
          G.cool(8, null, 'rayo');
          return;
        }

        const h = L.map((e) =>
          G.fx.tether?.(
            () => G.hand(),
            () => G.mid(e, V()),
            { element: 'rayo' },
          ),
        );
        G.tick(
          3,
          0.3,
          (k) => {
            L.forEach((e, j) => {
              if (e.dead || Math.hypot(e.pos.x - G.P.pos.x, e.pos.z - G.P.pos.z) > 13) {
                h[j]?.end?.();
                h[j] = null;
                return;
              }

              G.hurt(e, S.v === 1 ? 25 : 9, {
                el: 'rayo',
                knock: 0,
                stagger: 0.12,
                quiet: true,
              });
              G.drain(e, S.v === 1 ? 5 : 1.8);
            });
          },
          () => {
            for (const x of h) {
              x?.end?.();
            }

            if (S.v === 2) {
              for (const e of L) {
                if (!e.dead) {
                  G.area({
                    pos: e.pos.clone(),
                    r: 2.2,
                    dmg: 46,
                    el: 'rayo',
                    heavy: true,
                    status: ['stun', 1.4],
                  });
                }
              }
            }
          },
        );
      },
    },
    tierra: {
      name: 'Mandíbula',
      cd: 9,
      sig: true,
      desc: 'Dos filas de colmillos se cierran donde apuntas: atrapan y trituran.',
      v: [
        ['Doble Mordida', 'Muerde dos veces seguidas, con menos daño cada una.'],
        ['Fauces Hambrientas', 'Cada enemigo mordido te cura 14.'],
      ],
      run(G, i, S) {
        const p = G.aimPoint(12);
        const f = G.fwd();

        const bite = (d, f2) => {
          G.fx.jaws?.(p, f2, { element: 'tierra', r: 3 });
          G.sfx('jaws', p);
          G.after(0.32, () => {
            const L = G.near(p, 3.2);

            for (const e of L) {
              e.pos.lerp(p, e.tier >= 3 ? 0.2 : 0.6).setY(0);

              if (S.v === 2) {
                G.drain(e, 14);
              }
            }

            G.area({
              pos: p,
              r: 3.2,
              dmg: d,
              el: 'tierra',
              heavy: true,
              knock: 0,
              status: ['root', 1.8],
            });
            G.shake(0.6);
            G.dust(0.5);
          });
        };

        bite(S.v === 1 ? 46 : 70, f);

        if (S.v === 1) {
          G.after(0.75, () => bite(46, side(f)));
        }
      },
    },
    sombra: {
      name: 'Abismo',
      cd: 24,
      cost: 240,
      desc: 'Una sima atrae a todos hacia el centro y se cierra.',
      v: [
        ['Noche sin Orilla', 'Dura casi el doble y muerde más.'],
        ['Derrumbe', 'Un solo latido, pero al cerrarse pega más del doble.'],
      ],
      run(G, i, S) {
        const p = G.aimPoint(12);
        const t = S.v === 1 ? 4.4 : S.v ? 1.1 : 2.6;
        G.zone('blackhole', p, {
          r: 6,
          dur: t,
          el: 'sombra',
          dps: S.v === 1 ? 18 : 10,
          pull: S.v === 2 ? 24 : 13,
        });
        G.sfx('blackhole', p);
        G.after(t, () => {
          G.fx.nova(p, { element: 'sombra', r: 4, dur: 0.45 });
          G.area({
            pos: p,
            r: 3.6,
            dmg: S.v === 2 ? 150 : 60,
            el: 'sombra',
            heavy: true,
            launch: 6,
          });
          G.shake(0.7);
        });
      },
    },
    luz: {
      name: 'Mirada Profana',
      cd: 16,
      cost: 180,
      channel: 1,
      desc: 'Haz de luz corrupta que sigue tu puntería y te alimenta.',
      v: [
        ['Ojo Insomne', 'El haz dura el doble.'],
        ['Mirada Doble', 'Dos haces cruzados, algo más cortos.'],
      ],
      run(G, i, S) {
        const o = {
          el: 'luz',
          dur: S.v === 1 ? 1.9 : 1,
          len: S.v === 2 ? 12 : 16,
          w: 0.6,
          dmg: S.v === 2 ? 10 : 14,
          every: 0.1,
          leech: 0.1,
        };

        if (S.v === 2) {
          G.channelBeam({ ...o, off: 0.16 });
          G.channelBeam({ ...o, off: -0.16 });
        } else {
          G.channelBeam(o);
        }
      },
    },
  },
  picaro: {
    fuego: {
      name: 'Frascos de Brasa',
      cd: 11,
      cost: 120,
      desc: 'Tres frascos en arco que dejan fuego.',
      v: [
        ['Frasco Pesado', 'Un único frasco enorme.'],
        ['Reguero', 'Cinco frascos en línea hacia delante.'],
      ],
      run(G, i, S) {
        const c = G.aimPoint(10);
        const f = G.fwd();
        const s = side(f);
        const L =
          S.v === 1
            ? [c]
            : S.v
              ? [1, 2, 3, 4, 5].map((k) => G.at(k * 2.1))
              : [-1, 0, 1].map((k) => c.clone().addScaledVector(s, k * 2.1));
        L.forEach((p, k) =>
          G.bomb(p, {
            t: S.v === 2 ? 0.28 + k * 0.09 : 0.5 + Math.abs(k - 1) * 0.07,
            el: 'fuego',
            onLand(q) {
              G.boom(q, S.v === 1 ? 4 : 2.2, {
                dmg: S.v === 1 ? 128 : 48,
                el: 'fuego',
                launch: 3,
                small: S.v !== 1,
              });
              G.zone('burn', q, {
                r: S.v === 1 ? 3 : 1.6,
                dur: 3.5,
                el: 'fuego',
                dps: 12,
              });
            },
          }),
        );
      },
    },
    hielo: {
      name: 'Dagas del Eco',
      cd: 9,
      cost: 110,
      desc: 'Siete dagas se clavan y al instante vuelven a tu mano, cortando otra vez.',
      v: [
        ['Puño de Hielo', 'Cuatro dagas muy juntas que pegan casi el doble.'],
        ['Nova de Dagas', 'Catorce dagas en todas direcciones, sin retorno.'],
      ],
      run(G, i, S) {
        const L = [];
        const n = S.v === 1 ? 4 : S.v ? 14 : 7;
        const g = S.v === 1 ? 0.06 : S.v ? TAU / 14 : 0.16;

        for (let k = 0; k < n; k++) {
          G.shot({
            kind: 'frostDagger',
            el: 'hielo',
            pos: G.at(0.3, 1.15),
            dir: dirA(G.ry() + (k - (n - 1) / 2) * g),
            speed: 26,
            dmg: S.v === 1 ? 38 : S.v ? 30 : 20,
            range: 9,
            r: 0.25,
            pierce: 1,
            knock: 1,
            status: ['slow', 2.5],
            onEnd(s) {
              L.push(s.pos.clone().setY(1));
            },
          });
        }

        if (S.v !== 2) {
          G.after(0.95, () => {
            G.sfx('dagger');
            G.returnShots(L, { el: 'hielo', dmg: S.v ? 44 : 26 });
          });
        }
      },
    },
    rayo: {
      name: 'Paso Relámpago',
      cd: 7,
      sig: true,
      desc: 'Cruzas como el rayo, cortando todo en la línea.',
      v: [
        ['Eco del Corte', 'Medio latido después, el mismo corte se repite solo.'],
        ['Por la Espalda', 'Apareces detrás del enemigo que apuntas con un golpe certero.'],
      ],
      start(G) {
        G.iframes(0.4);
      },
      run(G, i, S) {
        if (i) {
          return;
        }

        const a = G.pos();

        if (S.v === 2) {
          const e = G.near(G.aimPoint(10), 3.5)[0] || G.nearAim(10);

          if (e) {
            G.behind(e);
            G.bolt(a.clone().setY(1), G.pos().setY(1), 'rayo');
            G.hurt(e, 74, {
              el: 'rayo',
              crit: true,
              heavy: true,
              stagger: 0.8,
            });
            G.sfx('teleport');
            G.shake(0.35);
            return;
          }
        }

        const b = G.blink(Math.min(9, Math.max(3, G.aimDist())));
        const d = b.clone().sub(a).setY(0);
        const L = d.length();

        const cut = () => {
          G.bolt(a.clone().setY(1), b.clone().setY(1), 'rayo');
          G.lineHit(a, d, L + 1.2, 1.5, {
            dmg: 70,
            el: 'rayo',
            knock: 2,
            stagger: 0.6,
          });
        };

        if (L > 0.1) {
          d.divideScalar(L);
          cut();

          if (S.v === 1) {
            G.after(0.5, () => {
              cut();
              G.sfx('thunder', b, { vol: 0.5, pitch: 1.4 });
            });
          }
        }

        G.sfx('teleport');
        G.shake(0.3);
      },
    },
    tierra: {
      name: 'Abrojos de Piedra',
      cd: 13,
      cost: 130,
      desc: 'Siembra púas que frenan y sangran 6 latidos.',
      v: [
        ['Púas Tóxicas', 'Cada pisada suma una carga de veneno.'],
        ['Zarzas de Hierro', 'Los que estén dentro quedan clavados 2 latidos.'],
      ],
      run(G, i, S) {
        const p = G.at(2.4, 0);
        G.zone('caltrops', p, {
          r: 3,
          dur: 6,
          el: 'tierra',
          dps: S.v === 2 ? 14 : 22,
          slow: true,
          venom: S.v === 1,
        });

        if (S.v === 2) {
          G.area({ pos: p, r: 3, dmg: 30, el: 'tierra', status: ['root', 2] });
        }
      },
    },
    sombra: {
      name: 'Danza de Sombras',
      cd: 20,
      cost: 220,
      desc: 'Invisible 3 latidos; dos sombras atacan y tu próximo golpe es certero.',
      v: [
        ['Asesino', 'Sin sombras: invisible 5 latidos y corres más.'],
        ['Teatro', 'Cuatro sombras durante 5 latidos, pero apenas te ocultas.'],
      ],
      run(G, i, S) {
        G.stealth(S.v === 1 ? 5 : S.v ? 1.2 : 3);

        if (S.v !== 1) {
          G.clones(S.v ? 4 : 2, S.v ? 5 : 3);
        }

        G.fx.burst('ash', G.pos().setY(1), null, 1.5);
      },
    },
    luz: {
      name: 'Espejo Cegador',
      cd: 14,
      cost: 140,
      desc: 'Cono de luz: ciega y tu próximo golpe a cada uno es certero.',
      v: [
        ['Destello Total', 'En todas direcciones, con menos alcance.'],
        ['Espejo Vivo', 'Además devuelve las saetas que vengan hacia ti.'],
      ],
      run(G, i, S) {
        const p = G.at(0.6, 1);
        const d = G.fwd();
        const R = S.v === 1 ? 5.2 : 7;

        if (S.v === 1) {
          G.fx.nova(G.pos().setY(0.05), { element: 'luz', r: R, dur: 0.4 });
        } else {
          G.fx.cone(p, d, { element: 'luz', len: 7 });
        }

        for (const e of G.near(G.pos(), R)) {
          const x = e.pos.x - G.P.pos.x;
          const z = e.pos.z - G.P.pos.z;
          const L = Math.hypot(x, z) || 1;

          if (S.v === 1 || (x * d.x + z * d.z) / L > 0.55) {
            G.hurt(e, 36, {
              el: 'luz',
              dir: V(x / L, 0, z / L),
              knock: 4,
              stagger: 0.6,
              status: ['blind', 3.5],
              expose: 5,
            });
          }
        }

        if (S.v === 2) {
          G.reflect(8);
          G.iframes(0.5);
        }

        G.shake(0.25);
      },
    },
  },
  mago: {
    fuego: {
      name: 'Meteorito',
      cd: 10,
      sig: true,
      desc: 'Cae una roca ardiente donde apuntas. Con runas: caen tres.',
      v: [
        ['Lluvia de Ascuas', 'Siete meteoros pequeños repartidos por la zona.'],
        ['Cometa', 'Cae casi al instante, en un punto pequeño, y aturde.'],
      ],
      run(G, i, S) {
        const c = G.aimPoint(14);

        const one = (p, t, sc, r, dmg, o = {}) => {
          G.fx.meteor(p, { delay: t, scale: sc });

          if (sc > 0.7) {
            G.sfx('meteor', p);
          }

          G.after(t, () => {
            G.boom(p, r, {
              dmg,
              el: 'fuego',
              launch: sc > 0.7 ? 7 : 2,
              small: sc < 0.7,
              ...o,
            });

            if (sc > 0.7) {
              G.zone('lava', p, { r: r * 0.7, dur: 4, el: 'fuego', dps: 15 });
              G.fx.decal('scorch', p, r);
              G.dust(1);
              G.shake(0.8);
            }
          });
        };

        if (S.v === 1) {
          for (let k = 0; k < (S.emp ? 13 : 7); k++) {
            one(
              c.clone().add(dirA(rnd(0, TAU)).multiplyScalar(rnd(0.3, 4))),
              0.5 + k * 0.12,
              0.5,
              2,
              40,
            );
          }

          return;
        }

        if (S.v === 2) {
          one(c, 0.35, 0.8, 2.2, S.emp ? 210 : 124, {
            status: ['stun', S.emp ? 2.2 : 1.4],
          });
          return;
        }

        one(c, 0.75, 1, 3.8, 84);

        if (S.emp) {
          for (let k = 0; k < 2; k++) {
            one(c.clone().addScaledVector(side(G.fwd()), k ? 3.6 : -3.6), 1 + k * 0.2, 1, 3.4, 72);
          }
        }
      },
    },
    hielo: {
      name: 'Orbe de Invierno',
      cd: 13,
      cost: 140,
      desc: 'Orbe lento que dispara esquirlas a los cercanos. Con runas: el doble de grande y congela.',
      v: [
        ['Ventisca', 'No avanza: una tormenta de hielo se queda donde apuntas.'],
        ['Nova Glacial', 'Estallido inmediato a tu alrededor que congela.'],
      ],
      run(G, i, S) {
        const E = S.emp ? 1.5 : 1;

        if (S.v === 2) {
          const p = G.pos().setY(0.05);
          const r = 5 * E;
          G.fx.nova(p, { element: 'hielo', r, dur: 0.5 });
          G.wave({
            pos: p,
            r,
            dur: 0.25,
            dmg: 60 * E,
            el: 'hielo',
            heavy: true,
            status: ['freeze', S.emp ? 3 : 1.8],
          });
          G.shake(0.4);
          return;
        }

        if (S.v === 1) {
          const p = G.aimPoint(13);
          const r = 3.6 * E;
          G.zone('frost', p, {
            r,
            dur: 5,
            el: 'hielo',
            dps: 26 * E,
            slow: true,
          });
          G.tick(5, 0.28, () => {
            const q = p.clone().add(dirA(rnd(0, TAU)).multiplyScalar(rnd(0, r)));
            G.fx.spikes(q, dirA(rnd(0, TAU)), { element: 'hielo', len: 1.2 });

            if (S.emp) {
              for (const e of G.near(q, 1)) {
                G.status(e, 'freeze', 1);
              }
            }
          });
          return;
        }

        G.shot({
          kind: 'winterOrb',
          el: 'hielo',
          pos: G.at(1, 1.2),
          dir: G.fwd(),
          speed: 4.2,
          dmg: 18 * E,
          range: 15,
          pierce: 99,
          r: 0.9 * E,
          rehit: 0.8,
          knock: 1,
          status: ['slow', 2],
          every: S.emp ? 0.12 : 0.22,
          onEvery(s) {
            const e = G.near(s.pos, 7)[0];
            const d = e ? e.pos.clone().sub(s.pos).setY(0).normalize() : dirA(rnd(0, TAU));
            G.shot({
              kind: 'shard',
              el: 'hielo',
              pos: s.pos.clone(),
              dir: d,
              speed: 19,
              dmg: 11,
              range: 7,
              r: 0.2,
              knock: 0.5,
              noShake: true,
            });
          },
          onEnd(s) {
            const r = 3.5 * E;
            G.fx.nova(s.pos.clone().setY(0.05), {
              element: 'hielo',
              r,
              dur: 0.4,
            });
            G.area({
              pos: s.pos,
              r,
              dmg: 30 * E,
              el: 'hielo',
              status: ['freeze', S.emp ? 2.6 : 1.5],
            });
          },
        });
      },
    },
    rayo: {
      name: 'Cadena de Rayos',
      cd: 8,
      cost: 120,
      desc: 'Salta entre 6 enemigos. Con runas: salta 12 veces y puede repetir.',
      v: [
        ['Arco del Trueno', 'Solo 2 saltos, pero el doble de daño y aturde.'],
        ['Trueno Dormido', 'El último alcanzado queda como asta que fulmina 4 latidos.'],
      ],
      run(G, i, S) {
        let from = G.hand();
        const set = [];
        let e = G.near(G.aimPoint(12), 4)[0] || G.nearAim(12);

        if (!e) {
          G.bolt(from, G.at(7, 1.2), 'rayo');
          G.cool(4, null, 'rayo');
          return;
        }

        const n = S.v === 1 ? (S.emp ? 4 : 2) : S.emp ? 12 : 6;
        let last = e;

        for (let k = 0; k < n && e; k++) {
          const a = from;
          const t = e;
          last = t;
          set.push(e);

          if (S.emp && set.length > 2) {
            set.shift();
          }

          from = G.mid(e, V());
          G.after(k * 0.07, () => {
            G.bolt(a, G.mid(t, V()), 'rayo');
            G.hurt(t, S.v === 1 ? 70 : 30 - k, {
              el: 'rayo',
              dir: t.pos.clone().sub(a).setY(0).normalize(),
              knock: 2,
              stagger: 0.5,
              heavy: S.v === 1,
            });

            if (S.v === 1) {
              G.status(t, 'stun', 1.2);
            }

            G.sfx('impact_rayo', t.pos);
          });
          e = G.near(e.pos, 6, set)[0];
        }

        if (S.v === 2) {
          G.after(n * 0.07, () =>
            G.rod(last.pos.clone().setY(0.03), {
              r: 4.5,
              dur: S.emp ? 7 : 4,
              el: 'rayo',
              every: 0.45,
              dmg: 15,
            }),
          );
        }

        G.shake(0.25);
      },
    },
    tierra: {
      name: 'Monolitos',
      cd: 14,
      cost: 150,
      desc: 'Tres hileras de obsidiana brotan en abanico. Con runas: cinco y lanzan por los aires.',
      v: [
        ['Prisión de Obsidiana', 'Un anillo de roca encierra y clava al grupo que apuntas.'],
        ['Baluarte', 'Un muro que bloquea 5 latidos y te da 40 de escudo.'],
      ],
      run(G, i, S) {
        if (S.v === 1) {
          const p = G.aimPoint(12);
          const r = S.emp ? 4.6 : 3.2;

          for (let k = 0; k < 10; k++) {
            const a = (k / 10) * TAU;
            G.fx.spikes(p.clone().add(dirA(a).multiplyScalar(r)), dirA(a + 1.57), {
              element: 'tierra',
              len: 1.4,
            });
          }

          G.area({
            pos: p,
            r,
            dmg: S.emp ? 96 : 58,
            el: 'tierra',
            heavy: true,
            knock: 0,
            status: ['root', S.emp ? 4 : 2.6],
          });
          G.sfx('slam_huge', p, { vol: 0.6 });
          G.shake(0.45);
          return;
        }

        if (S.v === 2) {
          G.barrier(S.emp ? 80 : 40);
          G.sfx('icewall');
          G.wall({
            el: 'tierra',
            dur: S.emp ? 8 : 5,
            onShatter(p, d) {
              G.area({
                pos: p,
                r: 4,
                dmg: 90,
                el: 'tierra',
                heavy: true,
                launch: 6,
              });
              G.fx.burst('stone', p, d, 2);
            },
          });
          G.shake(0.4);
          return;
        }

        const p = G.at(1);
        const a = G.ry();
        const L = S.emp ? [-0.7, -0.35, 0, 0.35, 0.7] : [-0.4, 0, 0.4];

        for (const o of L) {
          const d = dirA(a + o);
          G.fx.spikes(p, d, { element: 'tierra', len: 9 });
          G.line({
            from: p,
            dir: d,
            len: 9,
            w: 1,
            speed: 24,
            dmg: 56,
            el: 'tierra',
            heavy: true,
            launch: S.emp ? 6 : 2,
          });
        }

        G.shake(0.5);
        G.sfx('slam_huge', p, { vol: 0.5 });
      },
    },
    sombra: {
      name: 'Salto entre Horas',
      cd: 10,
      cost: 130,
      desc: 'Te desvaneces hacia delante y donde estabas estalla el vacío. Con runas: estalla en ambos lados.',
      v: [
        ['Grieta', 'En tu lugar queda una pequeña sima.'],
        ['Hora Devuelta', 'A los 2 latidos vuelves al punto de partida con 45 de escudo.'],
      ],
      start(G) {
        G.iframes(0.45);
      },
      run(G, i, S) {
        if (i) {
          return;
        }

        const a = G.pos().setY(0.05);
        const b = G.blink(Math.min(9, Math.max(3.5, G.aimDist()))).setY(0.05);
        G.sfx('teleport_dark');

        const pop = (p) => {
          G.fx.nova(p, { element: 'sombra', r: 3.2, dur: 0.4 });
          G.area({
            pos: p,
            r: 3.2,
            dmg: 66,
            el: 'sombra',
            heavy: true,
            launch: 3,
          });
          G.shake(0.3);
        };

        if (S.v === 1) {
          G.zone('blackhole', a, {
            r: 4.2,
            dur: 1.8,
            el: 'sombra',
            dps: 18,
            pull: 14,
          });
          G.after(1.8, () => pop(a));
        } else {
          G.after(0.2, () => pop(a));
        }

        if (S.emp) {
          G.after(0.3, () => pop(b));
        }

        if (S.v === 2) {
          G.after(2, () => {
            if (!G.P.alive) {
              return;
            }

            G.moveTo(a);
            G.barrier(45);
            G.sfx('teleport_dark');
            G.fx.nova(a, { element: 'sombra', r: 2.4, dur: 0.35 });
          });
        }
      },
    },
    luz: {
      name: 'Rayo Prisma',
      cd: 16,
      cost: 190,
      channel: 1,
      desc: 'Haz canalizado que sigue tu puntería. Con runas: más ancho y dura más.',
      v: [
        ['Espectro', 'El haz se abre en tres.'],
        ['Foco', 'Haz fino cuyo daño crece mientras lo mantienes.'],
      ],
      run(G, i, S) {
        const o = {
          el: 'luz',
          dur: S.emp ? 1.7 : 1.1,
          len: 16,
          w: S.emp ? 1 : 0.6,
          dmg: S.v === 1 ? 5.4 : S.v ? 6.5 : 11.5,
          every: 0.14,
          ramp: S.v === 2 ? 1.6 : 0,
        };

        if (S.v === 1) {
          for (const f of [-0.28, 0, 0.28]) {
            G.channelBeam({ ...o, off: f });
          }
        } else {
          G.channelBeam(o);
        }
      },
    },
  },
};
// ---- ARMAS. Cada una con su cadencia (spd = velocidad de la animación), daño, alcance y peso. sta = aguante del golpe fuerte. poise = cuánto rompe la postura. move = cuánto puedes caminar mientras pegas.
export const BASIC = {
  guerrero: {
    arma: 'Espada y escudo',
    l: [
      { dmg: 32, range: 2.4, arc: 2.4, lunge: 1.2, spd: 0.92 },
      { dmg: 32, range: 2.4, arc: 2.4, lunge: 1.2, spd: 0.92 },
      { dmg: 56, range: 2.7, arc: 1.7, lunge: 1.8, big: 1, spd: 0.95 },
    ],
    h: {
      dmg: 96,
      range: 3.2,
      arc: 3,
      lunge: 1.7,
      launch: 4.5,
      wave: 56,
      spd: 0.95,
      charge: 0.9,
      sta: 18,
    },
    snd: ['swing_light', 'swing_heavy'],
    speed: 5.4,
    move: 0.3,
    poise: 1.15,
    stat: ['Media', 'Alto', 'Medio'],
  },
  cazador: {
    arma: 'Arco de cuchillas',
    bow: true,
    // flechas al vuelo: una por clic
    l: [
      { dmg: 32, spd: 1 },
      { dmg: 32, spd: 1 },
      { dmg: 38, spd: 1 },
    ],
    // flecha cargada: medio latido justo, y de sombra (la oscuridad de este mundo)
    h: { dmg: 22, el: 'sombra', spd: 1, charge: 0.5, sta: 9 },
    // giros: débiles, pero llenan el carcaj
    bash: [
      { dmg: 15, range: 2.5, arc: 6.3, lunge: 0.7, spd: 1.05 },
      { dmg: 15, range: 2.5, arc: 6.3, lunge: 0.6, spd: 1.05 },
      { dmg: 17, range: 2.8, arc: 6.3, lunge: 1.1, spd: 1 },
    ],
    // con el arco en el aire
    kick: [
      { dmg: 20, range: 2.4, arc: 1.6, lunge: 1.1, spd: 1.1 },
      { dmg: 22, range: 2.5, arc: 3.0, lunge: 0.5, spd: 1.1 },
      { dmg: 36, range: 2.7, arc: 2.4, lunge: 1.5, spd: 1.05 },
    ],
    snd: ['bow', 'bow_heavy'],
    speed: 5.8,
    move: 0.5,
    poise: 0.8,
    stat: ['Media', 'Medio', 'Muy largo'],
  },
  sacerdote: {
    arma: 'Maza de hierro',
    l: [
      { dmg: 44, range: 2.4, arc: 2.3, lunge: 1, spd: 0.7 },
      { dmg: 44, range: 2.4, arc: 2.3, lunge: 1, spd: 0.7 },
      { dmg: 78, range: 2.6, arc: 2.1, lunge: 1.4, big: 1, spd: 0.72 },
    ],
    h: {
      dmg: 128,
      range: 3,
      arc: 2.5,
      lunge: 1.3,
      launch: 6,
      spd: 0.78,
      charge: 1.15,
      sta: 24,
    },
    snd: ['mace', 'mace'],
    speed: 4.9,
    move: 0.22,
    poise: 1.9,
    stat: ['Muy lenta', 'Muy alto', 'Medio'],
  },
  brujo: {
    arma: 'Hoz ritual',
    l: [
      { dmg: 21, range: 2.3, arc: 2.6, lunge: 1, spd: 1.04 },
      { dmg: 21, range: 2.3, arc: 2.6, lunge: 1, spd: 1.04 },
      { dmg: 19, range: 2.5, arc: 6.3, lunge: 1.3, big: 1, spd: 1 },
    ],
    h: {
      dmg: 66,
      range: 2.9,
      arc: 3.6,
      lunge: 1.1,
      launch: 3.5,
      spd: 1,
      charge: 0.8,
      sta: 15,
    },
    snd: ['sickle', 'sickle'],
    speed: 5.3,
    move: 0.34,
    poise: 0.9,
    stat: ['Rápida', 'Medio', 'Medio'],
  },
  picaro: {
    arma: 'Dagas gemelas',
    l: [
      { dmg: 15, range: 1.9, arc: 2.2, lunge: 1.4, spd: 1.38 },
      { dmg: 15, range: 1.9, arc: 2.2, lunge: 1.4, spd: 1.38 },
      { dmg: 30, range: 2.1, arc: 5.5, lunge: 1.6, big: 1, spd: 1.22 },
    ],
    h: {
      dmg: 84,
      range: 2.4,
      arc: 1.8,
      lunge: 3,
      launch: 2,
      spd: 1.25,
      charge: 0.55,
      sta: 13,
    },
    snd: ['dagger', 'dagger'],
    speed: 6.3,
    move: 0.45,
    poise: 0.6,
    stat: ['Muy rápida', 'Bajo', 'Corto'],
  },
  mago: {
    arma: 'Bastón rúnico',
    l: [
      { dmg: 24, range: 2.8, arc: 2.5, lunge: 0.7, spd: 0.88 },
      { dmg: 24, range: 2.8, arc: 2.5, lunge: 0.7, spd: 0.88 },
      { dmg: 36, range: 3, arc: 3.2, lunge: 0.9, big: 1, spd: 0.85 },
    ],
    h: {
      dmg: 70,
      range: 3.6,
      arc: 2.8,
      lunge: 0.6,
      launch: 4,
      spd: 0.95,
      charge: 0.9,
      sta: 17,
      blast: 1,
    },
    snd: ['mace', 'swing_heavy'],
    speed: 5.2,
    move: 0.4,
    poise: 1,
    stat: ['Media', 'Medio', 'Largo'],
  },
};
export const PASSIVE = {
  guerrero: {
    name: 'Furia',
    desc: 'Cada golpe sube un 4 % tu suerte de golpe certero (hasta 48 %), y la furia te descubre: con ella llena recibes un 25 % más. Se enfría si dejas de pegar. El golpe fuerte lanza una onda.',
  },
  cazador: {
    name: 'Cinco flechas',
    desc: 'Tus flechas pegan fuerte, pero solo llevas cinco. La cargada es de sombra. No vuelven solas: de cerca giras con las cuchillas, pega poco, y cada vuelta que hiere te devuelve una. Si toda la rueda acierta, te cura y te vuelve invisible.',
  },
  sacerdote: {
    name: 'Escudo de fe',
    desc: 'Tus golpes básicos te dan escudo: 25 % del daño causado. En la pelea se deshace poco a poco. Cada golpe y cada esquiva perfecta encienden además tu Vigilia: doce velas que pagan dos de tus dones y la definitiva.',
  },
  brujo: {
    name: 'Sed de vida',
    desc: 'Tus golpes cuerpo a cuerpo te curan el 15 % del daño. Si te falta pulso, tus dones se pagan con sangre.',
  },
  picaro: {
    name: 'Veneno',
    desc: 'Cada golpe envenena, hasta 8 veces. Tienes más aliento que nadie y menos vida.',
  },
  mago: {
    name: 'Tres runas',
    desc: 'Cada golpe de bastón que acierta enciende una runa. Con tres, tu siguiente habilidad sale potenciada. Cada golpe que recibes apaga una.',
  },
};
export const PARRY = {
  guerrero: [
    'Represalia',
    'Aturde al agresor, llena Furia y tu próximo golpe fuerte es un contragolpe certero.',
  ],
  cazador: [
    'Salto del Halcón',
    'Saltas atrás, disparas tres flechas al agresor y quedas invisible un instante.',
  ],
  sacerdote: ['Mano Abierta', 'Destello que ciega alrededor, te cura 20 y te da 40 de escudo.'],
  brujo: [
    'Deuda de Sangre',
    'Maldices al agresor, le robas 28 de vida y recortas 2 latidos tus recargas.',
  ],
  picaro: [
    'Contrafilo',
    'Apareces a su espalda, le clavas 4 cargas de veneno y tu próximo golpe es certero.',
  ],
  mago: [
    'Hora Quieta',
    'Frenas el tiempo a tu alrededor 3 latidos y ganas una runa. Una saeta detenida te da las tres.',
  ],
};
