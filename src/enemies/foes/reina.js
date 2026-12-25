// YSOLDE, Reina del Invierno (jefe). Su égida de escarcha solo cae si llevas la Brasa Eterna a los tres braseros apagados, mientras el frío te muerde lejos del fuego.
import { BOSSES } from '../../data/bosses-data.js';
import { K, V3, rnd } from '../shared/foe-kit.js';

const TAU = Math.PI * 2;
const D = BOSSES.reina;
const I = {
  hip: [0, -0.02, 0],
  hipR: [0, -0.2, 0.02],
  spR: [0.0, -0.05, -0.02],
  chR: [-0.02, -0.08, -0.02],
  hdR: [0.02, 0.3, 0.03],
  hR: [-0.42, 1.22, 0.18],
  dR: [-0.1, 1, 0.1],
  eR: [-0.9, -0.3, -0.6],
  hL: [0.33, 1.18, 0.3],
  eL: [1, -0.4, -0.5],
  fR: [-0.12, 0, -0.1],
  fL: [0.11, 0, 0.12],
  kR: [-0.2, 0, 1],
  kL: [0.2, 0, 1],
};
const clips = {
  rise: {
    dur: 2.2,
    keys: [
      K(0, {
        ...I,
        hip: [0, -0.18, 0],
        spR: [0.35, 0, 0],
        chR: [0.35, 0, 0],
        hdR: [0.6, 0, 0],
        hL: [0.12, 1.2, 0.34],
      }),
      K(0.9, { hip: [0, -0.05, 0] }),
      K(
        1.4,
        {
          hip: [0, 0.04, -0.03],
          spR: [-0.12, 0, 0],
          chR: [-0.22, 0, 0],
          hdR: [-0.25, 0, 0],
          hR: [-0.62, 1.5, 0.1],
          hL: [0.66, 1.55, 0.1],
        },
        'out',
      ),
      K(2.2, I),
    ],
  },
  guja: {
    dur: 1.95,
    keys: [
      K(0, I),
      K(
        0.38,
        {
          hip: [-0.03, -0.08, -0.12],
          hipR: [0.02, -0.55, 0],
          spR: [0.03, -0.25, 0],
          chR: [0, -0.45, 0],
          hdR: [0, 1.05, 0],
          hR: [-0.55, 1.35, -0.18],
          dR: [-0.55, 0.3, -0.8],
          hL: [0.1, 1.35, 0.45],
        },
        'out',
      ),
      K(0.52, { chR: [0, -0.52, 0] }),
      K(
        0.62,
        {
          hip: [0.02, -0.14, 0.14],
          hipR: [0.12, 0.2, 0],
          spR: [0.1, 0.15, 0],
          chR: [0.1, 0.28, 0],
          hdR: [-0.15, -0.35, 0],
          hR: [-0.05, 1.18, 0.62],
          dR: [0.25, -0.02, 1],
          hL: [0.55, 1.2, -0.05],
        },
        'in',
      ),
      K(
        0.74,
        {
          hipR: [0.08, 0.45, 0],
          chR: [0.06, 0.55, 0],
          hR: [0.34, 1.16, 0.4],
          dR: [1, 0.05, 0.0],
        },
        'out',
      ),
      K(0.9, {}),
      K(
        1.0,
        {
          hip: [-0.02, -0.13, 0.16],
          hipR: [0.08, -0.15, 0],
          chR: [0.05, -0.25, 0],
          hdR: [-0.1, 0.4, 0],
          hR: [-0.12, 1.3, 0.62],
          dR: [-0.3, 0.15, 1],
        },
        'in',
      ),
      K(
        1.12,
        {
          hipR: [0.02, -0.45, 0],
          chR: [-0.03, -0.5, 0],
          hR: [-0.55, 1.45, 0.2],
          dR: [-1, 0.35, 0],
        },
        'out',
      ),
      K(1.3, {}),
      K(1.95, I),
    ],
  },
  lanzas: {
    dur: 1.8,
    keys: [
      K(0, I),
      K(
        0.42,
        {
          hip: [0, 0.04, -0.08],
          hipR: [-0.03, 0.25, 0],
          spR: [-0.06, 0.15, 0],
          chR: [-0.15, 0.3, 0],
          hdR: [0, -0.6, 0],
          hL: [0.62, 1.72, 0.02],
          hR: [-0.45, 1.2, 0.1],
        },
        'out',
      ),
      K(0.6, { hL: [0.6, 1.78, -0.04] }),
      K(
        0.7,
        {
          hip: [0, -0.05, 0.14],
          hipR: [0.08, -0.15, 0],
          spR: [0.1, -0.1, 0],
          chR: [0.12, -0.25, 0],
          hdR: [-0.15, 0.4, 0],
          hL: [0.1, 1.45, 0.62],
        },
        'in',
      ),
      K(0.95, { hL: [0.55, 1.6, 0.18] }),
      K(1.12, { hL: [0.08, 1.42, 0.64] }, 'in'),
      K(1.35, {}),
      K(1.8, I),
    ],
  },
  ventisca: {
    dur: 3.1,
    keys: [
      K(0, I),
      K(
        0.55,
        {
          hip: [0, 0.1, -0.02],
          spR: [-0.12, 0, 0],
          chR: [-0.26, 0, 0],
          hdR: [-0.32, 0, 0],
          hR: [-0.55, 1.85, 0.06],
          dR: [-0.1, 1, 0.05],
          hL: [0.62, 1.85, 0.06],
        },
        'out',
      ),
      K(0.8, {}),
      K(
        0.92,
        {
          hip: [0, -0.12, 0.05],
          hipR: [0.12, 0, 0],
          spR: [0.2, 0, 0],
          chR: [0.18, 0, 0],
          hdR: [-0.05, 0, 0],
          hR: [-0.4, 1.12, 0.4],
          hL: [0.46, 1.0, 0.42],
        },
        'in',
      ),
      K(1.7, {
        hip: [0, 0.06, 0],
        spR: [-0.05, 0, 0],
        chR: [-0.15, 0, 0],
        hR: [-0.52, 1.7, 0.1],
        hL: [0.58, 1.7, 0.1],
      }),
      K(
        1.9,
        {
          hip: [0, -0.12, 0.05],
          spR: [0.2, 0, 0],
          chR: [0.18, 0, 0],
          hR: [-0.4, 1.12, 0.4],
          hL: [0.46, 1.0, 0.42],
        },
        'in',
      ),
      K(2.5, {}),
      K(3.1, I),
    ],
  },
  picos: {
    dur: 2.2,
    keys: [
      K(0, I),
      K(
        0.4,
        {
          hip: [0, 0.06, -0.05],
          spR: [-0.08, 0, 0],
          chR: [-0.18, -0.1, 0],
          hR: [-0.3, 1.72, 0.28],
          dR: [0, -1, 0.15],
        },
        'out',
      ),
      K(0.62, {}),
      K(
        0.7,
        {
          hip: [0, -0.26, 0.08],
          hipR: [0.18, 0, 0],
          spR: [0.22, 0, 0],
          chR: [0.22, 0, 0],
          hdR: [-0.25, 0, 0],
          hR: [-0.22, 1.18, 0.42],
          hL: [0.4, 0.9, 0.3],
        },
        'in',
      ),
      K(1.6, {}),
      K(2.2, I),
    ],
  },
  desliz: {
    dur: 1.5,
    keys: [
      K(0, I),
      K(
        0.35,
        {
          hip: [0, -0.1, 0],
          spR: [0.3, 0, 0],
          chR: [0.35, 0.1, 0],
          hdR: [0.4, 0, 0],
          hR: [-0.2, 1.2, 0.35],
          hL: [0.15, 1.25, 0.35],
        },
        'in',
      ),
      K(
        0.62,
        {
          hip: [-0.02, -0.05, -0.08],
          hipR: [0, -0.5, 0],
          spR: [0, -0.2, 0],
          chR: [-0.03, -0.45, 0],
          hdR: [0, 1, 0],
          hR: [-0.58, 1.45, -0.12],
          dR: [-0.5, 0.5, -0.75],
        },
        'out',
      ),
      K(0.8, {}),
      K(
        0.9,
        {
          hip: [0.02, -0.15, 0.16],
          hipR: [0.12, 0.3, 0],
          chR: [0.1, 0.45, 0],
          hdR: [-0.15, -0.6, 0],
          hR: [0.08, 1.1, 0.6],
          dR: [0.5, -0.1, 1],
        },
        'in',
      ),
      K(1.1, { hR: [0.3, 1.08, 0.42], dR: [1, 0, 0.1] }, 'out'),
      K(1.5, I),
    ],
  },
  fase: {
    dur: 2.4,
    keys: [
      K(0, I),
      K(
        0.35,
        {
          hip: [0, -0.3, 0],
          hipR: [0.3, 0, 0],
          spR: [0.4, 0, 0],
          chR: [0.4, 0, 0],
          hdR: [0.5, 0, 0],
          hL: [0.1, 1.1, 0.4],
        },
        'out',
      ),
      K(0.95, {}),
      K(
        1.1,
        {
          hip: [0, 0.14, 0],
          spR: [-0.2, 0, 0],
          chR: [-0.4, 0, 0],
          hdR: [-0.5, 0, 0],
          hR: [-0.72, 1.65, 0.0],
          hL: [0.78, 1.65, 0.0],
        },
        'snap',
      ),
      K(1.9, {}),
      K(2.4, I),
    ],
  },
};

const L = (e, ctx, o, a, len, w, t0, dur, dmg) => {
  const d = V3(Math.sin(a), 0, Math.cos(a));
  const p = o.clone();
  e.at(t0, () => e.tele('line', p, { dir: d, len, w, dur, unblockable: true }));
  e.at(t0 + dur, () => {
    e.area({
      shape: 'line',
      pos: p,
      dir: d,
      len,
      w,
      dmg,
      heavy: true,
      unblockable: true,
    });
    ctx.fx?.spikes?.(p, d, { element: e.element, len });
    e.sfx('icewall', p);
    e.shake(0.3);
  });
};

export default {
  id: 'reina',
  tier: 5,
  type: {
    label: 'Ysolde, Reina del Invierno',
    hp: 11000,
    speed: 3.6,
    walk: 1.8,
    radius: 0.6,
    height: 2.8,
    scale: 1.28,
    mass: 4,
    poiseMax: 300,
    ring: 6,
    reach: 3.6,
    cool: [0.5, 1],
    big: [1.2, 2.2],
    turn: 5.5,
    emI: 2.6,
    rim: 0.9,
    rimC: 0x9fd8ff,
    stop: 1.5,
  },
  data: D,
  variants: [{}, { skip: ['hielo'] }],
  body: { h: 1.12, r: 0.14, a: 0.58, w: 0.18, k: 1.3 },
  idle: I,
  clips,
  chain: {
    guja: 1,
    lanzas: 0.8,
    ventisca: 0.5,
    picos: 0.9,
    desliz: 0.7,
    fase: 0.3,
  },
  gait: {
    a: 1.2,
    b: 0.5,
    d0: 0.6,
    d1: 0.55,
    run: 9,
    lift: 0.05,
    crouch: 0,
    sway: 0.02,
    yaw: 0.05,
    roll: 0.02,
    bob: 0.012,
    arm: 0.03,
    lean: 0.07,
    hit: 0,
    w: 0.6,
  },
  cuts: ['head', 'uaR', 'uaL'],
  rag: {
    mass: 90,
    tools: { R: 0.9 },
    toolMass: 0.02,
    radii: { torso: 0.13, pelvis: 0.14 },
  },
  anat: { com: 0.1, foot: 0, lock: 0, spring: 1.2 },
  crk: 0,
  blade: [0.8, 1.35],
  ai: 'melee',
  phases: [0.66, 0.33],
  onSpawn(e) {
    e.slip = 2;
    e.setVar(0);
  },
  onUpdate(e, dt) {
    e.slip -= dt;
  },
  onPhase(e, n) {
    e.trans = n;
    e.c = { ...e.c, speed: 3.6 + 0.4 * n, cool: [0.3, 0.7], big: [0.9, 1.6] };

    if (['move', 'attack', 'recover', 'hurt'].includes(e.state)) {
      e.startAttack('fase');
    }
  },
  brain(e, ctx, { dist, off, big }) {
    if (e.trans) {
      return 'fase';
    }

    if (e.slip <= 0 && dist > 5) {
      e.slip = rnd(5, 8);
      return 'desliz';
    }

    if (e.cool > 0 || Math.abs(off) > 0.9) {
      return null;
    }

    if (dist > 4.2) {
      if (big) {
        return e.lastAtk === 'ventisca' ? 'picos' : Math.random() < 0.5 ? 'ventisca' : 'picos';
      }

      return 'lanzas';
    }

    return undefined;
  },
  attacks: {
    guja: {
      max: 3.9,
      first: 0.62,
      track: 0.12,
      turn: 6,
      hits: [
        { t: 0.62, range: 3.7, arc: 2.6, dmg: 38 },
        { t: 1.0, range: 3.7, arc: 2.6, dmg: 44, heavy: true },
      ],
      lunge: [
        { t: 0.5, v: 7 },
        { t: 0.88, v: 7 },
      ],
    },
    lanzas: {
      min: 2.5,
      max: 26,
      first: 0.7,
      track: 0.1,
      run(e, ctx) {
        e.sfx('cast_hielo');
        const V = (t, n, sp) =>
          e.at(t, () => {
            const c = e.aim(30, 0.25).sub(e.pos);
            const a = Math.atan2(c.x, c.z);

            for (let i = 0; i < n; i++) {
              const q = a + (i - (n - 1) / 2) * sp;
              const d = V3(Math.sin(q), 0, Math.cos(q));
              e.shoot('shard', {
                from: V3(e.pos.x + d.x * 1.1, 1.2, e.pos.z + d.z * 1.1),
                dir: d,
                speed: 14,
                dmg: 26,
              });
            }

            e.sfx('necro_orb');
          });
        V(0.7, 5 + e.phase * 2, 0.2);
        V(1.12, 4 + e.phase * 2, 0.2);
      },
    },
    // anillos con huecos: hay que cruzar por la puerta
    ventisca: {
      big: true,
      min: 0,
      max: 24,
      first: 0.92,
      turn: 1.5,
      expose: 1.3,
      cd: [7, 10],
      run(e, ctx) {
        e.sfx('charge_boss');
        const c = e.pos.clone();
        e.tele('circle', c, { r: 2.4, dur: 0.9, unblockable: true });
        const w = (t, fuerte) =>
          e.at(t, () => {
            const g = rnd(0, TAU);
            e.wave(c, {
              fuerte,
              r0: 1.2,
              r1: 22,
              speed: 7.5 + e.phase,
              w: 1,
              gaps:
                e.phase > 1
                  ? [[g, 0.42]]
                  : [
                      [g, 0.45],
                      [g + Math.PI, 0.45],
                    ],
              dmg: 44,
              heavy: true,
              unblockable: true,
            });
            ctx.fx?.nova?.(c, { element: e.element, r: 3, dur: 0.4 });
            e.sfx('icewall');
            e.shake(0.35);
          });
        w(0.92, false);
        w(1.9, e.phase === 0);

        if (e.phase > 0) {
          w(2.5, true);
        }
      },
    },
    picos: {
      big: true,
      min: 2,
      max: 26,
      first: 0.7,
      turn: 3,
      expose: 1,
      cd: [5, 8],
      run(e, ctx) {
        e.sfx('charge_boss');
        const o = V3();
        e.at(0.3, () => {
          o.copy(e.pos);
          const c = e.aim(30).sub(o);
          const a = Math.atan2(c.x, c.z);
          L(e, ctx, o, a, 17, 1.7, 0.0 + 0.3, 0.75, 58);

          for (const s of [-1, 1]) {
            L(e, ctx, o, a + s * 0.36, 16, 1.6, 0.72, 0.7, 50);

            if (e.phase > 0) {
              L(e, ctx, o, a + s * 0.72, 14, 1.6, 1.1, 0.65, 50);
            }
          }
        });
      },
    },
    desliz: {
      manual: true,
      max: 99,
      first: 0.9,
      turn: 6,
      track: 0.12,
      run(e, ctx) {
        e.sfx('teleport_dark');
        e.at(0.36, () => {
          const p = e.aim(40);
          const a = rnd(0, TAU);
          ctx.fx?.nova?.(e.pos.clone(), { element: e.element, r: 2, dur: 0.3 });
          e.blink(V3(p.x + Math.sin(a) * 2.4, 0, p.z + Math.cos(a) * 2.4));
          e.face();
        });
      },
      hits: [{ t: 0.9, range: 3.7, arc: 2.4, dmg: 46, tele: 0.42 }],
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
