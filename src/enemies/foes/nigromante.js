// NIGROMANTE (tier 4): fragil pero letal. Cortina de orbes en espiral con huecos, prision que se cierra, desvanecerse y alzar muertos.
import { FOES } from '../../data/foes-data.js';
import { K, V3, rnd } from '../shared/foe-kit.js';

const TAU = Math.PI * 2;
const I = {
  hip: [0, 0.05, 0],
  hipR: [0.02, 0.12, 0],
  spR: [0.08, 0, 0],
  chR: [0.12, -0.08, 0],
  hdR: [0.02, 0, 0.05],
  hR: [-0.42, 1.2, 0.26],
  dR: [-0.04, 1, 0.1],
  eR: [-1, -0.2, -0.6],
  hL: [0.34, 1.24, 0.44],
  eL: [1, -0.4, -0.4],
  fR: [-0.12, 0.06, -0.06],
  kR: [-0.15, 0, 1],
  fL: [0.12, 0.06, 0.06],
  kL: [0.15, 0, 1],
};

const breathe = (a, b, n, k) => {
  const o = [];

  for (let i = 0; i < n; i++) {
    const t = a + ((b - a) * (i + 1)) / n;
    const s = i % 2 ? 1 : -1;
    o.push(K(t, k(s, i)));
  }

  return o;
};

const clips = {
  rise: {
    dur: 1.3,
    keys: [
      K(0, {
        ...I,
        hip: [0, -0.1, 0],
        spR: [0.45, 0, 0],
        chR: [0.45, 0, 0],
        hdR: [0.75, 0, 0],
        hR: [-0.16, 1.2, 0.3],
        dR: [0.05, 1, 0],
        hL: [0.14, 1.24, 0.32],
      }),
      K(0.7, { hip: [0, 0.1, 0] }),
      K(
        0.98,
        {
          hip: [0, 0.24, -0.05],
          spR: [-0.15, 0, 0],
          chR: [-0.3, 0, 0],
          hdR: [-0.45, 0, 0],
          hR: [-0.62, 1.62, 0.1],
          dR: [-0.3, 1, 0.1],
          hL: [0.7, 1.66, 0.12],
        },
        'out',
      ),
      K(1.3, I),
    ],
  },
  lanza: {
    dur: 1.7,
    keys: [
      K(0, I),
      K(
        0.4,
        {
          hip: [0, 0.05, -0.12],
          hipR: [-0.02, -0.35, 0],
          spR: [-0.05, -0.2, 0],
          chR: [-0.08, -0.35, 0],
          hdR: [0, 0.75, 0],
          hR: [-0.5, 1.5, -0.14],
          dR: [0.15, 0.7, 0.7],
          eR: [-1, 0.2, -0.4],
          hL: [0.2, 1.45, 0.6],
        },
        'out',
      ),
      K(0.62, {
        hip: [0, 0.06, -0.16],
        chR: [-0.12, -0.42, 0],
        hR: [-0.48, 1.56, -0.22],
      }),
      K(
        0.72,
        {
          hip: [0, 0, 0.2],
          hipR: [0.14, 0.2, 0],
          spR: [0.18, 0.12, 0],
          chR: [0.2, 0.3, 0],
          hdR: [-0.3, -0.45, 0],
          hR: [-0.1, 1.46, 0.68],
          dR: [0.08, 0.3, 1],
          hL: [0.5, 1.2, -0.05],
        },
        'in',
      ),
      K(0.84, { hip: [0, 0.02, 0.1], hR: [-0.2, 1.46, 0.42] }, 'out'),
      K(0.97, { hip: [0, 0, 0.2], hR: [-0.06, 1.44, 0.7], dR: [0.1, 0.26, 1] }, 'in'),
      K(1.12, { hR: [-0.2, 1.46, 0.44] }, 'out'),
      K(1.22, { hip: [0, -0.02, 0.24], hR: [-0.04, 1.42, 0.72] }, 'in'),
      K(1.36, { hR: [-0.1, 1.38, 0.6] }),
      K(1.7, I),
    ],
  },
  empuje: {
    dur: 1.35,
    keys: [
      K(0, I),
      K(
        0.36,
        {
          hip: [-0.03, 0, -0.08],
          hipR: [0.02, -0.5, 0],
          spR: [0.05, -0.3, 0],
          chR: [0, -0.5, 0],
          hdR: [-0.05, 1.1, 0],
          hR: [-0.6, 1.3, -0.28],
          dR: [-0.7, 0.45, -0.7],
          eR: [-1, 0.2, -0.2],
          hL: [0.1, 1.3, 0.55],
        },
        'out',
      ),
      K(0.5, { hR: [-0.56, 1.34, -0.34] }),
      K(
        0.6,
        {
          hip: [0, -0.05, 0.12],
          hipR: [0.12, 0.3, 0],
          spR: [0.12, 0.25, 0],
          chR: [0.12, 0.45, 0],
          hdR: [-0.2, -0.7, 0],
          hR: [0.02, 1.2, 0.66],
          dR: [0.5, 0.05, 1],
          hL: [0.66, 1.4, -0.1],
        },
        'in',
      ),
      K(0.72, { hR: [0.36, 1.2, 0.42], dR: [1, 0.15, 0.1] }, 'out'),
      K(0.95, { hR: [0.34, 1.22, 0.4] }),
      K(1.35, I),
    ],
  },
  // asciende con los brazos abiertos y gira
  cortina: {
    dur: 4.7,
    keys: [
      K(0, I),
      K(
        0.45,
        {
          hip: [0, -0.08, 0],
          hipR: [0.15, 0, 0],
          spR: [0.25, 0, 0],
          chR: [0.25, 0, 0],
          hdR: [0.4, 0, 0],
          hR: [-0.24, 1.12, 0.42],
          dR: [0.1, 1, 0.1],
          hL: [0.22, 1.1, 0.46],
        },
        'out',
      ),
      K(
        0.92,
        {
          hip: [0, 0.42, 0],
          hipR: [-0.06, 0, 0],
          spR: [-0.15, 0, 0],
          chR: [-0.28, 0, 0],
          hdR: [-0.35, 0, 0],
          hR: [-0.44, 2.0, 0.1],
          dR: [-0.1, 1, 0.05],
          eR: [-1, -0.2, -0.3],
          hL: [0.56, 1.92, 0.12],
          eL: [1, -0.2, -0.3],
          fR: [-0.1, 0.3, -0.12],
          fL: [0.1, 0.34, -0.04],
        },
        'out',
      ),
      ...breathe(0.92, 4.0, 8, (s) => ({
        hip: [0.03 * s, 0.42 + 0.03 * s, 0],
        hR: [-0.44, 2.0 + 0.03 * s, 0.1],
        hL: [0.58, 1.9 - 0.05 * s, 0.14 + 0.04 * s],
      })),
      K(
        4.3,
        {
          hip: [0, -0.04, 0.05],
          hipR: [0.2, 0, 0],
          spR: [0.35, 0, 0],
          chR: [0.3, 0, 0],
          hdR: [0.35, 0, 0.1],
          hR: [-0.4, 1.05, 0.3],
          dR: [-0.05, 1, 0.12],
          hL: [0.36, 0.9, 0.3],
          fR: [-0.12, 0.06, -0.06],
          fL: [0.12, 0.06, 0.06],
        },
        'in',
      ),
      K(4.7, I),
    ],
  },
  // la mano izquierda se cierra y arrastra el anillo hacia el centro
  prision: {
    dur: 3.3,
    keys: [
      K(0, I),
      K(
        0.45,
        {
          hip: [0, 0.08, -0.1],
          hipR: [-0.02, 0.35, 0],
          spR: [-0.05, 0.2, 0],
          chR: [-0.12, 0.35, 0],
          hdR: [0, -0.7, 0],
          hL: [0.72, 1.62, -0.02],
          eL: [1, -0.1, -0.4],
          hR: [-0.4, 1.2, 0.32],
        },
        'out',
      ),
      K(0.75, { hL: [0.7, 1.68, -0.08] }),
      K(
        0.9,
        {
          hip: [0, 0.02, 0.14],
          hipR: [0.08, -0.15, 0],
          spR: [0.12, -0.1, 0],
          chR: [0.15, -0.3, 0],
          hdR: [-0.2, 0.4, 0],
          hL: [0.08, 1.5, 0.7],
          eL: [1, -0.2, 0],
        },
        'in',
      ),
      ...breathe(0.9, 2.35, 5, (s, i) => ({
        hL: [0.08 + 0.03 * i + 0.012 * s, 1.5 - 0.04 * i, 0.7 - 0.03 * i],
      })),
      K(
        2.7,
        {
          hip: [0, -0.04, -0.05],
          spR: [0.25, 0.1, 0],
          chR: [0.25, 0.2, 0],
          hL: [0.34, 1.05, 0.24],
        },
        'in',
      ),
      K(2.9, {}),
      K(3.3, I),
    ],
  },
  desvanecer: {
    dur: 1.25,
    keys: [
      K(0, I),
      K(
        0.4,
        {
          hip: [0, -0.18, 0],
          hipR: [0.2, 0.3, 0],
          spR: [0.4, 0.1, 0],
          chR: [0.45, 0.2, 0],
          hdR: [0.6, 0, 0],
          hR: [-0.12, 1.1, 0.3],
          dR: [0.1, 1, 0.1],
          hL: [0.1, 1.14, 0.34],
        },
        'in',
      ),
      K(0.52, { hip: [0, -0.1, 0] }),
      K(
        0.72,
        {
          hip: [0, 0.2, -0.04],
          hipR: [-0.05, 0, 0],
          spR: [-0.15, 0, 0],
          chR: [-0.3, 0, 0],
          hdR: [-0.35, 0, 0],
          hR: [-0.62, 1.5, 0.1],
          dR: [-0.3, 1, 0.1],
          hL: [0.7, 1.55, 0.1],
        },
        'out',
      ),
      K(1.25, I),
    ],
  },
  alzar: {
    dur: 2.4,
    keys: [
      K(0, I),
      K(
        0.55,
        {
          hip: [0, 0.12, -0.06],
          hipR: [-0.04, 0, 0],
          spR: [-0.1, 0, 0],
          chR: [-0.2, -0.1, 0],
          hdR: [-0.2, 0, 0],
          hR: [-0.4, 1.72, 0.24],
          dR: [0, 1, 0.05],
          hL: [0.36, 0.78, 0.46],
        },
        'out',
      ),
      K(0.8, { hR: [-0.4, 1.78, 0.22] }),
      K(
        0.9,
        {
          hip: [0, -0.1, 0.06],
          hipR: [0.18, 0, 0],
          spR: [0.22, 0, 0],
          chR: [0.22, 0, 0],
          hdR: [-0.1, 0, 0],
          hR: [-0.4, 1.08, 0.34],
          hL: [0.34, 0.66, 0.5],
        },
        'in',
      ),
      K(
        1.45,
        {
          hip: [0, 0.14, -0.04],
          hipR: [-0.04, 0, 0],
          spR: [-0.12, 0, 0],
          chR: [-0.28, 0, 0],
          hdR: [-0.4, 0, 0],
          hR: [-0.42, 1.2, 0.3],
          hL: [0.46, 1.92, 0.3],
          eL: [1, -0.2, -0.2],
        },
        'io',
      ),
      K(1.8, { hL: [0.48, 1.96, 0.26] }),
      K(2.4, I),
    ],
  },
};
const tip = (e) => V3(e.pos.x + e.dir.x * 0.95, 1.25, e.pos.z + e.dir.z * 0.95);

const minions = (e, ctx) => {
  let n = 0;

  for (const o of ctx.enemies) {
    if (
      !o.dead &&
      o.type === (e.kit.minion ?? 'melee') &&
      (o.owner === e || o.pos.distanceToSquared(e.pos) < 196)
    ) {
      n++;
    }
  }

  return n;
};

/** sitio libre a 8-10 m del jugador */
const spot = (e, ctx) => {
  const p = ctx.player.pos;
  const B = (ctx.bounds || 19.3) - 1.6;
  const o = V3();
  let best = null;
  let bs = -1e9;

  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + rnd(0, 0.5);
    const r = rnd(8, 10.5);
    o.set(p.x + Math.sin(a) * r, 0, p.z + Math.cos(a) * r);
    let s =
      -Math.max(0, Math.abs(o.x) - B) * 3 -
      Math.max(0, Math.abs(o.z) - B) * 3 +
      Math.min(5, o.distanceTo(e.pos)) * 0.4;

    for (const c of ctx.colliders || []) {
      if (Math.hypot(o.x - c.x, o.z - c.z) < c.r + 1) {
        s -= 9;
      }
    }

    if (s > bs) {
      bs = s;
      best = o.clone();
    }
  }

  best.x = Math.max(-B, Math.min(B, best.x));
  best.z = Math.max(-B, Math.min(B, best.z));
  return best;
};

export default {
  id: 'nigromante',
  tier: 4,
  type: {
    label: 'Nigromante',
    hp: 480,
    speed: 2.9,
    walk: 1.7,
    radius: 0.5,
    height: 2.6,
    scale: 1.12,
    mass: 1.6,
    poiseMax: 120,
    ring: 8.5,
    reach: 14,
    cool: [1.1, 2],
    big: [2.6, 4.4],
    turn: 5.5,
    emI: 2.8,
    rim: 0.65,
    rimC: 0x9a78d8,
    stop: 1.2,
  },
  data: FOES.nigromante,
  variants: [{}, { tint: { robe: [1.5, 0.8, 0.8] } }, { tint: { robe: [0.7, 1.1, 1.25] } }],
  body: { h: 1.12, r: 0.13, a: 0.63, w: 0.18, k: 1.15 },
  idle: I,
  clips,
  chain: {
    lanza: 0.8,
    empuje: 1.1,
    cortina: 0.4,
    prision: 0.7,
    desvanecer: 0.3,
    alzar: 0.8,
  },
  gait: {
    a: 1.3,
    b: 0.5,
    d0: 0.6,
    d1: 0.55,
    run: 9,
    lift: 0.05,
    crouch: 0,
    sway: 0.018,
    yaw: 0.03,
    roll: 0.02,
    bob: 0.012,
    arm: 0.02,
    lean: 0.1,
    hit: 0,
    w: 0.6,
  },
  cuts: ['head', 'uaR', 'uaL', 'spine'],
  rag: {
    mass: 58,
    tools: { R: 0.75 },
    toolMass: 0.014,
    radii: { torso: 0.12, pelvis: 0.13 },
  },
  anat: { com: 0.1, foot: 0, lock: 0, spring: 1.3 },
  crk: 0,
  blade: [0.5, 0.95],
  ai: 'ranged',
  phases: [0.5],
  onSpawn(e) {
    e.away = 0;
    e.first3 = 0;
  },
  onUpdate(e, dt) {
    e.away = Math.max(0, (e.away || 0) - dt);
  },
  onPhase(e) {
    e.c = { ...e.c, cool: [0.6, 1.3], big: [1.6, 2.8] };
    e.cool = Math.min(e.cool, 0.3);
  },
  // si se le echan encima, primero se escapa; si no puede, barre con el baculo
  brain(e, ctx, { dist }) {
    if (dist < 3.6 && e.away <= 0) {
      e.away = rnd(5, 7);
      return 'desvanecer';
    }

    if (dist < 3 && e.cool <= 0) {
      return 'empuje';
    }
  },
  attacks: {
    lanza: {
      min: 3,
      max: 14,
      weight: 1,
      first: 0.72,
      track: 0.1,
      run(e) {
        const f = (da) => () => {
          const d = e.aim(30, 0.35).sub(e.pos).setY(0).normalize();
          const a = Math.atan2(d.x, d.z) + da;
          e.shoot('soul', {
            from: tip(e),
            dir: V3(Math.sin(a), 0, Math.cos(a)),
            speed: 10.5,
            dmg: 34,
          });
          e.sfx('necro_orb');
        };

        e.sfx('necro_cast');
        e.at(0.72, f(0));
        e.at(0.97, f(0.05));
        e.at(1.22, f(-0.05));
      },
    },
    empuje: {
      max: 3.2,
      weight: 0.4,
      hits: [
        {
          t: 0.6,
          shape: 'cone',
          r: 3.5,
          arc: 2.6,
          dmg: 40,
          heavy: true,
          tele: 0.6,
        },
      ],
    },
    // espiral de orbes: cada brazo deja huecos de dos orbes; se cruza por el hueco o con dash
    cortina: {
      big: true,
      min: 2.5,
      max: 13,
      cd: [9, 13],
      weight: 1.2,
      first: 0.95,
      track: 0.4,
      turn: 3,
      expose: 1.5,
      run(e, ctx) {
        e.sfx('necro_cast');
        const c = e.pos.clone();
        const A = e.phase > 0 ? 4 : 3;
        const s = Math.random() < 0.5 ? 1 : -1;
        const a0 = rnd(0, TAU);

        if (ctx.fx?.telegraph) {
          e.tele('circle', c, { r: 1.7, dur: 0.95, unblockable: true });
        }

        e.at(0.95, () =>
          e.area({
            shape: 'circle',
            pos: e.pos,
            r: 1.7,
            dmg: 60,
            heavy: true,
            unblockable: true,
          }),
        );
        e.every(0.95, 3.95, 0.15, (i) => {
          if (!(i % 2)) {
            e.sfx('necro_orb');
          }

          for (let k = 0; k < A; k++) {
            if ((i + k * 2) % 6 > 3) {
              continue;
            }

            const a = a0 + (k * TAU) / A + s * i * 0.15 * 1.05;
            const d = V3(Math.sin(a), 0, Math.cos(a));
            e.shoot('soul', {
              from: V3(e.pos.x + d.x * 0.8, 1.1, e.pos.z + d.z * 0.8),
              dir: d,
              speed: 5.4,
              dmg: 46,
            });
          }
        });
      },
    },
    // anillo que se cierra sobre el jugador con dos puertas, y remate en el centro
    prision: {
      big: true,
      min: 3,
      max: 14,
      cd: [8, 12],
      weight: 1.2,
      first: 0.9,
      track: 0.3,
      expose: 1.5,
      run(e, ctx) {
        e.sfx('necro_cast');
        const c = e.aim(16);
        const g = rnd(0, TAU);
        const R = 6.4;
        e.tele('ring', c, {
          r0: R - 0.5,
          r: R + 0.3,
          dur: 0.9,
          unblockable: true,
        });
        e.at(0.9, () => {
          e.wave(c, {
            r0: R,
            r1: 0.9,
            speed: 3.3,
            w: 0.75,
            h: 1.7,
            gaps:
              e.phase > 0
                ? [[g, 0.42]]
                : [
                    [g, 0.42],
                    [g + Math.PI, 0.42],
                  ],
            dmg: 70,
            heavy: true,
            unblockable: true,
          });
        });
        e.at(1.5, () => e.tele('circle', c, { r: 2.6, dur: 1.1, unblockable: true }));
        e.at(2.6, () => {
          e.area({
            shape: 'circle',
            pos: c,
            r: 2.6,
            dmg: 90,
            heavy: true,
            unblockable: true,
          });
          ctx.fx?.nova?.(c, {
            element: e.element || 'sombra',
            r: 2.6,
            dur: 0.5,
          });
          e.sfx('slam_huge', c);
          e.shake(0.5);
        });
      },
    },
    // se pliega, deja una bomba de almas donde estaba y reaparece lejos
    desvanecer: {
      max: 99,
      weight: 0,
      when: () => false,
      first: 0.42,
      run(e, ctx) {
        const o = e.pos.clone();
        e.sfx('teleport_dark');
        e.at(0.42, () => {
          const p = spot(e, ctx);
          e.blink(p);
          e.face();
          ctx.fx?.telegraph?.('circle', o, {
            r: 2.5,
            dur: 0.75,
            unblockable: true,
            element: e.element,
          });
          e.after(0.75, () => {
            e.area({
              shape: 'circle',
              pos: o,
              r: 2.5,
              dmg: 62,
              heavy: true,
              unblockable: true,
            });
            ctx.fx?.nova?.(o, {
              element: e.element || 'sombra',
              r: 2.5,
              dur: 0.45,
            });
            e.sfx('explosion', o);
          });
        });
      },
    },
    alzar: {
      big: true,
      min: 4,
      max: 16,
      cd: [15, 20],
      weight: 1.5,
      first: 0.9,
      expose: 1.2,
      when: (e, ctx) => minions(e, ctx) < 2,
      run(e, ctx) {
        e.sfx('necro_cast');
        e.at(0.9, () => {
          e.shake(0.25);

          for (const s of [-1, 1]) {
            const x = e.pos.x + e.dir.x * 1.6 + e.dir.z * 2 * s;
            const z = e.pos.z + e.dir.z * 1.6 - e.dir.x * 2 * s;
            ctx.fx?.pillar?.(V3(x, 0.02, z), {
              color: 0x9a4dff,
              h: 2.2,
              dur: 0.7,
            });
            e.at(1.4, () => {
              const m = e.summon(e.kit.minion ?? 'melee', x, z);

              if (m) {
                m.owner = e;
              }
            });
          }
        });
      },
    },
  },
};
