// ÓSK, el Astrónomo Ciego (jefe). Su velo estelar se rompe pisando los sellos del suelo en el orden que muestran las estrellas sobre su cabeza.
import { BOSSES } from '../../data/bosses-data.js';
import { K, V3, rnd } from '../shared/foe-kit.js';

const TAU = Math.PI * 2;
const D = BOSSES.heraldo;
const I = {
  hip: [0, 0.1, 0],
  hipR: [0.02, 0.05, 0],
  spR: [0.04, 0, 0],
  chR: [0.05, 0, 0],
  hdR: [0.05, 0, 0.06],
  hR: [-0.42, 1.28, 0.4],
  dR: [-0.2, 0.9, 0.3],
  eR: [-1, -0.3, -0.5],
  hL: [0.44, 1.24, 0.38],
  eL: [1, -0.3, -0.5],
  fR: [-0.11, 0.14, -0.1],
  aR: [0.5, 0],
  fL: [0.11, 0.12, -0.02],
  aL: [0.5, 0],
  kR: [-0.15, 0, 1],
  kL: [0.15, 0, 1],
};
const osc = (a, b, n, k) =>
  Array.from({ length: n }, (_, i) => K(a + ((b - a) * (i + 1)) / n, k(i % 2 ? 1 : -1, i)));
const UP = {
  hip: [0, 0.34, -0.03],
  spR: [-0.1, 0, 0],
  chR: [-0.24, 0, 0],
  hdR: [-0.3, 0, 0],
  hR: [-0.62, 1.92, 0.08],
  hL: [0.62, 1.92, 0.08],
  fR: [-0.1, 0.36, -0.12],
  fL: [0.1, 0.34, -0.04],
};
const clips = {
  rise: {
    dur: 2.4,
    keys: [
      K(0, {
        ...I,
        hip: [0, -0.05, 0],
        spR: [0.45, 0, 0],
        chR: [0.45, 0, 0],
        hdR: [0.7, 0, 0],
        hR: [-0.16, 1.2, 0.36],
        hL: [0.16, 1.2, 0.36],
      }),
      K(1.0, { hip: [0, 0.1, 0] }),
      K(1.5, UP, 'out'),
      K(2.4, I),
    ],
  },
  orbes: {
    dur: 1.9,
    keys: [
      K(0, I),
      K(
        0.38,
        {
          hipR: [0, -0.35, 0],
          spR: [-0.03, -0.2, 0],
          chR: [-0.08, -0.35, 0],
          hdR: [0, 0.7, 0],
          hR: [-0.62, 1.62, -0.1],
          hL: [0.2, 1.45, 0.55],
        },
        'out',
      ),
      K(0.56, { hR: [-0.62, 1.66, -0.16] }),
      K(
        0.66,
        {
          hip: [0, 0.05, 0.14],
          hipR: [0.08, 0.2, 0],
          chR: [0.12, 0.25, 0],
          hdR: [-0.1, -0.4, 0],
          hR: [-0.1, 1.45, 0.68],
        },
        'in',
      ),
      ...osc(0.66, 1.35, 6, (s) => ({
        hR: [-0.1, 1.45 + 0.04 * s, s > 0 ? 0.7 : 0.48],
      })),
      K(1.9, I),
    ],
  },
  lluvia: {
    dur: 3.0,
    keys: [
      K(0, I),
      K(0.6, UP, 'out'),
      ...osc(0.6, 2.3, 6, (s) => ({
        ...UP,
        hip: [0.02 * s, 0.34 + 0.03 * s, -0.03],
        hR: [-0.62, 1.92 + 0.05 * s, 0.08],
        hL: [0.62, 1.92 - 0.05 * s, 0.08],
      })),
      K(3.0, I),
    ],
  },
  haz: {
    dur: 5.0,
    keys: [
      K(0, I),
      K(
        0.5,
        {
          hip: [0, 0.05, -0.05],
          spR: [0.2, 0, 0],
          chR: [0.2, 0, 0],
          hR: [-0.2, 1.3, 0.4],
          hL: [0.2, 1.3, 0.4],
        },
        'out',
      ),
      K(
        0.95,
        {
          hip: [0, 0.36, 0],
          hipR: [0, 0, 0],
          spR: [-0.05, 0, 0],
          chR: [-0.12, 0, 0],
          hdR: [-0.2, 0, 0],
          hR: [-0.88, 1.65, 0.05],
          hL: [0.88, 1.65, 0.05],
        },
        'out',
      ),
      ...osc(0.95, 4.3, 10, (s) => ({
        hip: [0.02 * s, 0.36 + 0.03 * s, 0],
        hR: [-0.88, 1.65 + 0.04 * s, 0.05],
        hL: [0.88, 1.65 - 0.04 * s, 0.05],
      })),
      K(5.0, I),
    ],
  },
  vacio: {
    dur: 2.7,
    keys: [
      K(0, I),
      K(
        0.5,
        {
          hip: [0, 0.16, -0.06],
          chR: [-0.12, 0, 0],
          hR: [-0.82, 1.45, 0.2],
          hL: [0.82, 1.45, 0.2],
        },
        'out',
      ),
      K(1.0, {}),
      ...osc(1.0, 1.8, 4, (s, i) => ({
        hR: [-0.7 + 0.12 * i, 1.42, 0.3 + 0.05 * i],
        hL: [0.7 - 0.12 * i, 1.42, 0.3 + 0.05 * i],
      })),
      K(
        1.95,
        {
          hip: [0, 0.0, 0.05],
          spR: [0.2, 0, 0],
          chR: [0.22, 0, 0],
          hR: [-0.12, 1.35, 0.55],
          hL: [0.12, 1.35, 0.55],
        },
        'in',
      ),
      K(2.1, { hR: [-0.8, 1.4, 0.2], hL: [0.8, 1.4, 0.2], chR: [-0.2, 0, 0] }, 'snap'),
      K(2.7, I),
    ],
  },
  salto: {
    dur: 1.1,
    keys: [
      K(0, I),
      K(
        0.35,
        {
          spR: [0.4, 0, 0],
          chR: [0.4, 0, 0],
          hdR: [0.5, 0, 0],
          hR: [-0.12, 1.2, 0.36],
          hL: [0.12, 1.2, 0.36],
        },
        'in',
      ),
      K(0.6, { ...UP, hip: [0, 0.2, 0] }, 'out'),
      K(1.1, I),
    ],
  },
  fase: {
    dur: 2.4,
    keys: [
      K(0, I),
      K(
        0.4,
        {
          hip: [0, -0.05, 0],
          spR: [0.45, 0, 0],
          chR: [0.45, 0, 0],
          hdR: [0.6, 0, 0],
          hR: [-0.15, 1.4, 0.35],
          hL: [0.15, 1.4, 0.35],
        },
        'out',
      ),
      K(0.95, {}),
      K(1.1, UP, 'snap'),
      K(1.9, {}),
      K(2.4, I),
    ],
  },
};

const far = (e, ctx) => {
  const p = ctx.player.pos;
  const B = (ctx.bounds || 19) - 3;
  let b = null;
  let s = -1;

  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + rnd(0, 0.5);
    const r = rnd(8, 11);
    const x = Math.max(-B, Math.min(B, p.x + Math.sin(a) * r));
    const z = Math.max(-B, Math.min(B, p.z + Math.cos(a) * r));
    const d = Math.hypot(x - p.x, z - p.z);

    if (d > s) {
      s = d;
      b = V3(x, 0, z);
    }
  }

  return b;
};

export default {
  id: 'heraldo',
  tier: 5,
  type: {
    label: 'Ósk, el Astrónomo Ciego',
    hp: 11000,
    speed: 3.2,
    walk: 1.9,
    radius: 0.6,
    height: 3,
    scale: 1.32,
    mass: 3.5,
    poiseMax: 280,
    ring: 9,
    reach: 20,
    cool: [0.7, 1.2],
    big: [1.1, 2],
    turn: 5,
    emI: 2.8,
    rim: 0.8,
    rimC: 0xb48cff,
    stop: 1.4,
  },
  data: D,
  variants: [{}],
  body: { h: 1.14, r: 0.13, a: 0.65, w: 0.19, k: 1.3 },
  idle: I,
  clips,
  chain: {
    orbes: 0.8,
    lluvia: 0.3,
    haz: 0.2,
    vacio: 0.4,
    salto: 0.3,
    fase: 0.3,
  },
  gait: {
    a: 1.4,
    b: 0.5,
    d0: 0.6,
    d1: 0.55,
    run: 9,
    lift: 0.02,
    crouch: 0,
    sway: 0.015,
    yaw: 0.03,
    roll: 0.02,
    bob: 0.02,
    arm: 0.02,
    lean: 0.09,
    hit: 0,
    w: 0.5,
  },
  cuts: ['head', 'uaR', 'uaL'],
  rag: {
    mass: 70,
    tools: {},
    toolMass: 0.01,
    radii: { torso: 0.13, pelvis: 0.13 },
  },
  anat: { com: 0.05, foot: 0, lock: 0, spring: 1.3 },
  crk: 0,
  blade: [0.1, 0.3],
  ai: 'ranged',
  phases: [0.6, 0.25],
  onSpawn(e) {
    e.away = 3;
    e.qi = 0;
  },
  onUpdate(e, dt) {
    e.away -= dt;
  },
  onPhase(e, n) {
    e.trans = n;
    e.c = { ...e.c, cool: [0.4, 0.9], big: [0.8, 1.5] };

    if (['move', 'attack', 'recover', 'hurt'].includes(e.state)) {
      e.startAttack('fase');
    }
  },
  brain(e, ctx, { dist, off, big }) {
    if (e.trans) {
      return 'fase';
    }

    if (dist < 4 && e.away <= 0) {
      e.away = rnd(4, 6);
      return 'salto';
    }

    if (e.cool > 0) {
      return null;
    }

    if (big) {
      const Q = ['lluvia', 'haz', 'vacio'];
      return Q[e.qi++ % 3];
    }

    return undefined;
  },
  attacks: {
    orbes: {
      min: 0,
      max: 26,
      first: 0.66,
      track: 0.1,
      run(e) {
        e.sfx('necro_cast');

        for (let i = 0; i < 4 + e.phase; i++) {
          e.at(0.66 + i * 0.16, () => {
            const c = e.aim(30, 0.35).sub(e.pos);
            const a = Math.atan2(c.x, c.z) + (i % 2 ? 0.12 : -0.06);

            const f = (o, s) => {
              const d = V3(Math.sin(a + o), 0, Math.cos(a + o));
              e.shoot('soul', {
                from: V3(e.pos.x + d.x, 1.2, e.pos.z + d.z),
                dir: d,
                speed: s,
                dmg: 26,
              });
            };

            f(0, 11.5);

            if (e.phase > 0) {
              f(0.38, 9.5);
              f(-0.38, 9.5);
            }

            e.sfx('necro_orb');
          });
        }
      },
    },
    // constelación: caen estrellas en cadena siguiendo un dibujo; la última siempre sobre ti
    lluvia: {
      big: true,
      min: 0,
      max: 40,
      first: 0.6,
      turn: 2,
      expose: 1.2,
      run(e, ctx) {
        e.sfx('charge_boss');
        const n = 9 + e.phase * 4;
        let c = e.aim(40);
        let a = rnd(0, TAU);

        for (let i = 0; i < n; i++) {
          e.at(0.6 + i * 0.15, () => {
            if (i % 4 === 3) {
              c = e.aim(40, 0.4);
            } else {
              a += rnd(1.2, 2.4);
              c = V3(c.x + Math.sin(a) * 2.7, 0, c.z + Math.cos(a) * 2.7);
            }

            const B = (ctx.bounds || 19) - 0.8;
            c.x = Math.max(-B, Math.min(B, c.x));
            c.z = Math.max(-B, Math.min(B, c.z));
            const p = c.clone();
            e.fall(p, {
              delay: 0.95,
              r: 1.5,
              dmg: 48,
              kind: 'star',
              scale: 0.62,
            });
            e.after(0.95, () => ctx.fx?.strike?.(p, { element: e.element, scale: 0.8 }));
          });
        }
      },
    },
    // brazos de luz que giran como un reloj: hay que correr con ellos
    haz: {
      big: true,
      min: 0,
      max: 40,
      first: 0.95,
      turn: 0,
      expose: 1.8,
      run(e, ctx) {
        e.sfx('charge_boss');
        const A = 2 + (e.phase > 0 ? 1 : 0);
        const s = Math.random() < 0.5 ? 1 : -1;
        const a0 = e.ry + 0.8;
        const W = 0.75 + 0.18 * e.phase;
        const len = 17;
        const c = e.pos.clone();
        const dir = (k) => V3(Math.sin(k), 0, Math.cos(k));

        for (let k = 0; k < A; k++) {
          e.tele('line', c, {
            dir: dir(a0 + (k * TAU) / A),
            len,
            w: 1.2,
            dur: 0.95,
            unblockable: true,
          });
        }

        e.at(0.95, () => {
          const B = Array.from({ length: A }, () =>
            ctx.fx?.beam?.({ element: e.element, width: 0.7 }),
          );
          let last = -9;
          e.task(
            (dt, t) => {
              if (t > 3.3 || e.dead || e.state !== 'attack') {
                return false;
              }

              for (let k = 0; k < A; k++) {
                const q = a0 + (k * TAU) / A + s * t * W * Math.min(1, t * 1.5);
                const d = dir(q);
                const o = V3(e.pos.x + d.x * 0.9, 1.1, e.pos.z + d.z * 0.9);
                B[k]?.set?.(o, o.clone().addScaledVector(d, len));

                if (
                  t - last > 0.35 &&
                  e.area({
                    shape: 'line',
                    pos: e.pos,
                    dir: d,
                    len,
                    w: 0.8,
                    dmg: 40,
                    heavy: false,
                    unblockable: true,
                  }) === 'hit'
                ) {
                  last = t;
                }
              }

              return true;
            },
            () => {
              for (const b of B) {
                b?.end?.();
              }
            },
          );
        });
      },
    },
    // el suelo tira de ti hacia el centro y luego colapsa
    vacio: {
      big: true,
      min: 0,
      max: 40,
      first: 1.0,
      turn: 1,
      expose: 1.4,
      run(e, ctx) {
        e.sfx('blackhole');
        const c = e.aim(9);
        e.at(0.35, () => {
          ctx.fx?.zone?.('blackhole', c, {
            r: 4.4,
            dur: 1.7,
            element: e.element,
          });
          e.tele('circle', c, { r: 3.9, dur: 1.6, unblockable: true });
          e.task((dt, t) => {
            const p = ctx.player;

            if (t < 1.6 && p?.push) {
              const x = c.x - p.pos.x;
              const z = c.z - p.pos.z;
              const d = Math.hypot(x, z) || 1;

              if (d < 11) {
                p.push.addScaledVector(V3(x / d, 0, z / d), dt * (26 + 6 * e.phase));
              }
            }

            return t < 1.6;
          });
        });
        e.at(1.95, () => {
          e.area({
            shape: 'circle',
            pos: c,
            r: 3.9,
            dmg: 70,
            heavy: true,
            unblockable: true,
          });
          ctx.fx?.nova?.(c, { element: e.element, r: 4.2, dur: 0.45 });
          e.sfx('explosion', c);
          e.shake(0.7);
        });
      },
    },
    salto: {
      manual: true,
      max: 99,
      first: 0.4,
      run(e, ctx) {
        const o = e.pos.clone();
        e.sfx('teleport_dark');
        e.at(0.38, () => {
          e.blink(far(e, ctx));
          e.face();
          ctx.fx?.telegraph?.('circle', o, {
            r: 2.6,
            dur: 0.6,
            unblockable: true,
            element: e.element,
          });
          e.after(0.6, () => {
            e.area({
              shape: 'circle',
              pos: o,
              r: 2.6,
              dmg: 44,
              heavy: true,
              unblockable: true,
            });
            ctx.fx?.nova?.(o, { element: e.element, r: 2.6, dur: 0.4 });
          });
        });
      },
    },
    fase: {
      big: true,
      max: 99,
      weight: 0,
      when: () => false,
      first: 1.1,
      turn: 0,
      run(e, ctx) {
        const c = e.pos.clone();
        e.sfx('boss_phase');
        e.tele('circle', c, { r: 5.5, dur: 1.1, unblockable: true });
        e.at(1.1, () => {
          e.trans = 0;
          ctx.fx?.phase?.(c, { element: e.element });
          e.area({
            shape: 'circle',
            pos: c,
            r: 5.5,
            dmg: 46,
            heavy: true,
            unblockable: true,
          });
          e.shake(0.9);
          ctx.mech?.phase?.(e, e.phase);
        });
      },
    },
  },
};
