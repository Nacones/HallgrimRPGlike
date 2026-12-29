// Pruebas de sala: reloj, lecho, caída, balanza, vacío y mesa. Los objetos se crean una vez al cargar; cada sala solo los enciende.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Bag, block, xf, horn, setSeed, R } from '../world/room-geometry.js';

import { createAnnwnTrials } from './annwn-trials.js';
import { createEgyptTrials } from './egypt-trials.js';

const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);

const sm = (t) => {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
};

const GRIS = 0xcfc4a6;
const VIO = 0x9a6cff;
const ORO = 0xffcf70;

export function createPruebas(X, { glowM, dyn, colAdd, colDel }) {
  const { P, ctx, room, fx, ui, sfx, enemies, scene, V, shake, incoming, hurt, titan, CAM } = X;
  const all = [];

  const grupo = (n) => {
    const g = new THREE.Group();
    g.name = 'prueba_' + n;
    g.visible = false;
    scene.add(g);
    all.push(g);
    return g;
  };

  const add = (g, o) => {
    g.add(o);
    return o;
  };

  const flat = (g) => g.rotateX(-Math.PI / 2);

  const bolsa = (g, f) => {
    const b = Bag();
    f(b);
    b.build(g, room.mats);
    dyn(g);
    return g;
  };

  const golpe = (d, dx, dz) => {
    const l = Math.hypot(dx, dz) || 1;
    return incoming(d, false, V(dx / l, 0, dz / l), null, null, true);
  };

  const llamaEn = (x, y, z, L) =>
    mergeGeometries(
      L.map(([w, h, ph]) => {
        const g = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
        const c = [];
        const s = [];

        for (let k = 0; k < 4; k++) {
          c.push(x, y, z);
          s.push(w, h, ph + x);
        }

        g.setAttribute('aC', new THREE.Float32BufferAttribute(c, 3));
        g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 3));
        return g;
      }),
    );
  const viva = (e) => !e.dead && !e.limb;
  const DT = {};

  // ───────────── EL RELOJ: dos manecillas barren la sala; al cruzarse, la campanada
  {
    const g = grupo('reloj');
    setSeed(901);
    bolsa(add(g, new THREE.Group()), (b) => {
      b.add('iron', new THREE.CylinderGeometry(1.0, 1.25, 0.5, 14), xf(0, 0.25, 0), { tint: 1.1 });
      b.add('iron', new THREE.CylinderGeometry(0.55, 0.7, 1.3, 12), xf(0, 0.8, 0), { tint: 1.3 });
      b.add('iron', new THREE.SphereGeometry(0.42, 12, 8), xf(0, 1.6, 0), {
        tint: 1.5,
      });

      for (let i = 0; i < 8; i++) {
        b.add(
          'iron',
          block(0.25, 0.3, 0.5, { b: 0.05 }),
          xf(
            Math.cos((i * TAU) / 8) * 1.2,
            0.3,
            Math.sin((i * TAU) / 8) * 1.2,
            (-i * TAU) / 8 + Math.PI / 2,
          ),
          { tint: 1.2 },
        );
      }
    });
    const A = bolsa(add(g, new THREE.Group()), (b) => {
      b.add('iron', block(9.4, 0.22, 0.62, { b: 0.06, amp: 0.03 }), xf(4.9, 0.95, 0), {
        tint: 1.25,
      });
      b.add(
        'iron',
        new THREE.ConeGeometry(0.72, 2.2, 4).rotateZ(-Math.PI / 2).scale(1, 0.3, 1),
        xf(10.4, 0.95, 0),
        { tint: 1.45 },
      );
      b.add(
        'iron',
        new THREE.TorusGeometry(0.95, 0.16, 6, 18).rotateX(Math.PI / 2),
        xf(6.6, 0.95, 0),
        { tint: 1.4 },
      );
      b.add('iron', block(2.6, 0.3, 0.9, { b: 0.08, amp: 0.04 }), xf(-1.7, 0.95, 0), { tint: 1.1 });

      for (let i = 0; i < 6; i++) {
        b.add('glow', new THREE.BoxGeometry(0.5, 0.03, 0.06), xf(1.8 + i * 0.75, 1.08, 0), {
          tint: [1.1, 0.95, 0.6],
          grime: false,
        });
      }
    });
    const K = bolsa(add(g, new THREE.Group()), (b) => {
      b.add(
        'iron',
        horn(
          [
            [0, 1.25, 0],
            [2.2, 1.25, 0.25],
            [4.6, 1.25, 0.1],
            [6.6, 1.25, -0.2],
            [8.0, 1.25, -0.7],
          ],
          0.34,
          0.02,
          6,
          22,
        ),
        null,
        { tint: [1.35, 0.75, 0.6] },
      );
      b.add(
        'iron',
        horn(
          [
            [0, 1.25, 0],
            [-1.2, 1.25, 0.2],
            [-2.0, 1.25, 0.8],
          ],
          0.3,
          0.04,
          6,
          8,
        ),
        null,
        { tint: [1.3, 0.7, 0.55] },
      );
      b.add(
        'glow',
        horn(
          [
            [1.0, 1.42, 0.1],
            [3, 1.42, 0.28],
            [5, 1.42, 0.02],
            [7.2, 1.42, -0.4],
          ],
          0.05,
          0.02,
          4,
          16,
        ),
        null,
        { tint: [0.9, 0.45, 2.2], grime: false },
      );
    });

    const barrido = (c, l, w) => {
      const m = new THREE.Mesh(
        flat(new THREE.PlaneGeometry(l, w)).translate(l / 2 + 0.8, 0.05, 0),
        glowM(c, 0.5),
      );
      m.renderOrder = 4;
      return m;
    };

    const sA = add(A, barrido(GRIS, 10.4, 1.5));
    const sK = add(K, barrido(VIO, 7.6, 1.5));
    sA.material.opacity = sK.material.opacity = 0.28;
    const onda = add(
      g,
      new THREE.Mesh(flat(new THREE.RingGeometry(0.93, 1, 72)), glowM(GRIS, 1.1)),
    );
    onda.position.y = 0.07;

    const rueda = (r, n, x, y, z, ry, s) => {
      const q = add(g, new THREE.Group());
      const w = add(q, new THREE.Group());
      q.position.set(x, y, z);
      q.rotation.y = ry;
      bolsa(w, (b) => {
        b.add('iron', new THREE.TorusGeometry(r, r * 0.1, 6, 28), null, {
          tint: 1.15,
        });

        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU;
          b.add(
            'iron',
            block(r * 0.22, r * 0.2, r * 0.22, { b: 0.03 }),
            xf(Math.cos(a) * r * 1.12, Math.sin(a) * r * 1.12, 0, 0, 0, a),
            { tint: 1.2 },
          );
        }

        for (let i = 0; i < 4; i++) {
          b.add(
            'iron',
            block(r * 2, r * 0.12, r * 0.1, { b: 0.02 }),
            xf(0, 0, 0, 0, 0, (i * Math.PI) / 4),
            { tint: 1 },
          );
        }

        b.add(
          'iron',
          new THREE.CylinderGeometry(r * 0.2, r * 0.2, r * 0.3, 10).rotateX(Math.PI / 2),
          null,
          { tint: 1.5 },
        );
      });
      return { w, s };
    };

    const ruedas = [
      rueda(1.7, 14, -6.2, 3.2, -13.4, 0, 0.5),
      rueda(1.05, 9, -8.95, 2.3, -13.3, 0, -0.78),
      rueda(2.0, 16, -13.4, 3.0, 5.6, Math.PI / 2, -0.42),
      rueda(1.1, 9, -13.3, 4.2, 2.5, Math.PI / 2, 0.76),
    ];
    // las doce horas de la esfera: marcas de bronce en el piso
    const HORA = 8.4;
    const horas = Array.from({ length: 12 }, (_, i) => {
      const f = (i * TAU) / 12;
      return { f, x: Math.cos(f) * HORA, z: Math.sin(f) * HORA };
    });
    bolsa(add(g, new THREE.Group()), (b) => {
      horas.forEach(({ f, x, z }, i) => {
        const big = i % 3 === 0;
        b.add(
          'iron',
          block(big ? 1.5 : 1, 0.07, big ? 0.42 : 0.26, { b: 0.02 }),
          xf(x, 0.02, z, -f),
          {
            tint: [1.5, 1.2, 0.75],
          },
        );
      });
    });
    // la hora encendida: quien la pisa a tiempo pone la Rueda de su lado
    const plato = add(g, new THREE.Group());
    const disco = add(
      plato,
      new THREE.Mesh(flat(new THREE.CircleGeometry(1.25, 40)), glowM(ORO, 0.7)),
    );
    const cerco = add(
      plato,
      new THREE.Mesh(flat(new THREE.RingGeometry(0.94, 1, 48)), glowM(ORO, 1.3)),
    );
    disco.position.y = 0.06;
    cerco.position.y = 0.075;
    plato.visible = false;
    const cA = new THREE.Color(GRIS);
    const cK = new THREE.Color(VIO);
    const cO = new THREE.Color(ORO);
    const col = { x: 0, z: 0, r: 1.35, h: 1.5 };
    /** cruces de los brazos: uno enciende una hora, el siguiente da la campanada */
    let cruces;
    /** lo que falta para que se apague la hora encendida */
    let queda;
    /** segundos con la Rueda a favor */
    let favor;
    let a;
    let k;
    let cd;
    let dif;
    let stop;
    let tic;
    DT.reloj = {
      g,
      hud: () =>
        favor > 0
          ? 'La Rueda siega para ti'
          : plato.visible
            ? 'Pisa la hora encendida antes de la campanada'
            : 'Los brazos de la Rueda barren la sala: crúzalos esquivando',
      start() {
        a = 0.6;
        k = 3.6;
        cd = [0, 0];
        dif = 0;
        stop = 1;
        tic = 0;
        cruces = 0;
        queda = favor = 0;
        plato.visible = false;
        colAdd(col);
        onda.visible = false;
      },
      end() {
        colDel(col);
      },
      update(dt, t, st) {
        stop += ((st.cleared ? 0 : 1) - stop) * Math.min(1, dt * 0.8);
        favor = Math.max(0, favor - dt);
        const tuya = favor > 0;
        const v = (1 + Math.max(0, st.wave) * 0.16) * (tuya ? 1.7 : 1);
        tic += dt;
        const lat = 0.55 + 0.45 * Math.pow(Math.max(0, Math.sin(tic * TAU)), 4) * 2; // la de Chronos avanza a tirones, como un segundero viejo
        a += dt * 0.36 * v * lat * stop;
        k -= dt * 0.74 * v * stop;
        A.rotation.y = -a;
        K.rotation.y = -k;

        for (const r of ruedas) {
          r.w.rotation.z += dt * r.s * (stop * 0.85 + 0.15);
        }

        sA.material.opacity = (tuya ? 0.5 : 0.28) * stop;
        sK.material.opacity = (tuya ? 0.5 : 0.3) * stop;
        sA.material.color.lerp(tuya ? cO : cA, Math.min(1, dt * 6));
        sK.material.color.lerp(tuya ? cO : cK, Math.min(1, dt * 6));

        if (plato.visible) {
          queda -= dt;
          cerco.scale.setScalar(1.25 + Math.max(0, queda) * 0.28);
          disco.material.opacity = 0.35 + 0.2 * Math.sin(t * 7);
          const cerca = Math.hypot(P.pos.x - plato.position.x, P.pos.z - plato.position.z) < 1.45;

          if (queda <= 0 || st.cleared) {
            plato.visible = false;
          } else if (P.alive && cerca) {
            plato.visible = false;
            favor = 6;
            sfx('parry', P.pos, { vol: 0.9, pitch: 0.55 });
            sfx('reaction_quake', V(), { vol: 0.4, pitch: 0.8 });
            shake(0.3);
            fx.ring(P.pos.clone().setY(0.06), { color: ORO, r0: 0.6, r1: 5, dur: 0.55 });
          }
        }

        if (stop > 0.3) {
          for (const [i, an, L, d] of [
            [0, a, 11.2, 22],
            [1, k, 8.2, 26],
          ]) {
            cd[i] -= dt;
            const c = Math.cos(an);
            const s = Math.sin(an);

            const roza = (p, r) => {
              const l = p.x * c + p.z * s;
              const q = Math.abs(p.x * s - p.z * c);
              return l > 1.2 && l < L + r && q < 0.42 + r;
            };

            const dir = i ? 1 : -1;

            if (!tuya && cd[i] <= 0 && P.alive && roza(P.pos, P.radius)) {
              const r = golpe(d, s * dir, -c * dir);
              cd[i] = r === 'dodge' ? 0.35 : 0.9;

              if (r !== 'dodge') {
                P.push.set(s * dir * 7, 0, -c * dir * 7);
                shake(0.4);
                sfx('hit_heavy', P.pos);
              }
            }

            for (const e of enemies) {
              if (viva(e) && !(e._rj > t) && roza(e.pos, e.radius)) {
                e._rj = t + (tuya ? 0.7 : 1.2);
                hurt(e, tuya ? 95 : 46, {
                  el: null,
                  noReact: true,
                  heavy: true,
                  knock: 6,
                  stagger: 0.5,
                  dir: V(s * dir, 0, -c * dir),
                });
              }
            }
          }
        }

        const q = (((a - k) % TAU) + TAU) % TAU;

        const cruce = stop > 0.5 && q < dif - 3;

        // la campanada llega un cruce sí y otro no: en medio se enciende una hora
        if (cruce && ++cruces % 2) {
          const lejos = horas.filter((h) => {
            const d = Math.hypot(P.pos.x - h.x, P.pos.z - h.z);
            return d > 5 && d < 13;
          });
          const h = lejos[(Math.random() * lejos.length) | 0] || horas[0];
          plato.position.set(h.x, 0, h.z);
          plato.visible = true;
          queda = 5;
          sfx('rune', plato.position, { vol: 0.8, pitch: 0.8 });
        } else if (cruce) {
          plato.visible = false;
          onda.visible = true;
          onda.userData = { r: 1.4, hit: false, m: new Set() };
          sfx('reaction_quake', V(), { vol: 0.5, pitch: 0.5 });
          sfx('parry', V(), { vol: 0.8, pitch: 0.35 });
          shake(0.35);
          fx.ring(V(0, 0.06, 0), { color: GRIS, r0: 0.8, r1: 3.4, dur: 0.5 });
        }

        dif = q;

        if (onda.visible) {
          const o = onda.userData;
          o.r += dt * 8.5;
          onda.scale.setScalar(o.r);
          onda.material.opacity = Math.max(0, 1 - o.r / 17);
          const d = Math.hypot(P.pos.x, P.pos.z);

          if (!o.hit && !tuya && Math.abs(d - o.r) < 0.5) {
            o.hit = true;
            golpe(15, P.pos.x, P.pos.z);
          }

          for (const e of enemies) {
            if (viva(e) && !o.m.has(e) && Math.abs(Math.hypot(e.pos.x, e.pos.z) - o.r) < 0.7) {
              o.m.add(e);
              hurt(e, 20, {
                el: null,
                noReact: true,
                stagger: 0.9,
                heavy: true,
                dir: e.pos.clone().setY(0).normalize(),
              });
            }
          }

          if (o.r > 17) {
            onda.visible = false;
          }
        }
      },
    };
  }

  // ───────────── EL LECHO: media sala desgasta y media corta; la frontera gira
  {
    const g = grupo('lecho');

    const med = (c) => {
      const m = add(
        g,
        new THREE.Mesh(flat(new THREE.CircleGeometry(11.6, 48, 0, Math.PI)), glowM(c, 0.5)),
      );
      m.position.y = 0.045;
      m.renderOrder = 3;
      return m;
    };

    const mA = med(GRIS);
    const mK = med(VIO);
    mK.userData.f = Math.PI;
    mA.material.opacity = 0.1;
    mK.material.opacity = 0.16;
    setSeed(77);
    const pts = [];

    for (let i = 0; i <= 30; i++) {
      pts.push([-11.6 + (i * 23.2) / 30, i % 30 ? R(-0.28, 0.28) : 0]);
    }

    const sh = (w, c, o) => {
      const p = [];
      const id = [];
      pts.forEach(([x, z], i) => {
        p.push(x, 0, z - w, x, 0, z + w);

        if (i) {
          id.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
        }
      });
      const G2 = new THREE.BufferGeometry();
      G2.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      G2.setIndex(id);
      const m = add(g, new THREE.Mesh(G2, glowM(c, 1.4)));
      m.position.y = 0.06;
      m.material.opacity = o;
      m.renderOrder = 4;
      return m;
    };

    const l1 = sh(0.05, 0xe2d4ff, 1);
    const l2 = sh(0.34, VIO, 0.28);

    const orbe = (c, r) => {
      const o = add(g, new THREE.Group());
      add(o, new THREE.Mesh(new THREE.IcosahedronGeometry(r * 0.7, 2), glowM(c, 0.9)));
      const h = add(
        o,
        new THREE.Mesh(new THREE.TorusGeometry(r * 1.9, 0.025, 4, 40), glowM(c, 0.7)),
      );
      const h2 = add(
        o,
        new THREE.Mesh(new THREE.TorusGeometry(r * 2.4, 0.018, 4, 40), glowM(c, 0.5)),
      );
      return { o, h, h2 };
    };

    const oA = orbe(0xd8c89a, 0.34);
    const oK = orbe(VIO, 0.3);
    let a;
    let v;

    const cara = (p) => p.x * Math.sin(a) + p.z * Math.cos(a) < 0;
    DT.lecho = {
      g,
      hud: () =>
        cara(P.pos)
          ? 'El lado de Chronos: aquí todos van a medio paso'
          : 'El lado de Kālī: aquí todo golpe duele más',
      start() {
        a = 0.5;
        v = 1;
      },
      end() {
        ctx.tempo = ctx.zonaDmg = null;
      },
      tempo: (e) => (cara(e) ? 0.5 : 1.22),
      dmg: (e) => (cara(e.pos) ? 1 : 1.6),
      update(dt, t, st) {
        v += ((st.cleared ? 0.12 : 1 + Math.max(0, st.wave) * 0.45) - v) * Math.min(1, dt);
        a += dt * 0.17 * v;

        for (const m of [mA, mK, l1, l2]) {
          m.rotation.y = a + (m.userData.f || 0);
        }

        ctx.tempo = st.cleared ? null : (p) => (cara(p) ? 0.5 : 1.22);
        ctx.zonaDmg = st.cleared ? null : (e) => (cara(e.pos) ? 1 : 1.6);
        l2.material.opacity = 0.22 + 0.1 * Math.sin(t * 3);
        const d = st.cleared ? 1.0 : 3.2 + Math.sin(t * 0.4) * 1.5;
        const y = 2.9 + Math.sin(t * 0.9) * 0.2;
        oA.o.position.set(Math.sin(t * 0.5) * d, y, Math.cos(t * 0.5) * d);
        oK.o.position.set(-Math.sin(t * 0.5) * d, y + 0.2, -Math.cos(t * 0.5) * d);

        for (const [q, s] of [
          [oA, 1],
          [oK, -2.6],
        ]) {
          q.h.rotation.x = t * s;
          q.h2.rotation.y = t * s * 0.7;
        }

        if (Math.random() < dt * 5) {
          fx.burst('sparks', Math.random() < 0.5 ? oA.o.position : oK.o.position, null, 0.12);
        }
      },
    };
  }

  // ───────────── LA CAÍDA: los dioses caen como plomo; detrás de sus restos no llega la luz de la brecha
  {
    const g = grupo('caida');

    const dios = (i) => {
      const o = add(g, new THREE.Group());
      const in_ = add(o, new THREE.Group());
      setSeed(500 + i * 13);
      bolsa(in_, (b) => {
        const T = [1.15, 1.15, 1.3];
        const t = (k) => T.map((v) => v * k); // cabeza colosal de plomo, volcada
        b.add(
          'wall',
          new THREE.SphereGeometry(1, 16, 12).scale(1.02, 1.28, 1.08),
          xf(0, 1.15, 0, i, 0.5 + i * 0.2, 0.4),
          { tint: t(0.75), smooth: true, grime: false },
        );
        const M = xf(0, 1.15, 0, i, 0.5 + i * 0.2, 0.4);
        const m = (x, y, z, a = 0, c = 0, d = 0) => M.clone().multiply(xf(x, y, z, a, c, d));
        b.add('wall', block(1.5, 0.3, 0.5, { b: 0.09, amp: 0.04 }), m(0, 0.3, 0.86), {
          tint: t(0.9),
        });
        b.add('wall', block(0.34, 0.75, 0.5, { b: 0.09, amp: 0.04 }), m(0, -0.06, 1.05), {
          tint: t(0.95),
        });

        for (const e of [-1, 1]) {
          b.add('wall', new THREE.SphereGeometry(0.17, 8, 6), m(e * 0.38, 0.06, 0.96), {
            tint: 0.06,
            grime: false,
          });
          b.add('glow', new THREE.SphereGeometry(0.05, 6, 5), m(e * 0.38, 0.06, 1.1), {
            tint: [0.8, 0.5, 1.9],
            grime: false,
          });
          b.add('wall', block(0.5, 0.3, 0.3, { b: 0.08 }), m(e * 0.5, -0.32, 0.8), {
            tint: t(0.85),
          });
        }

        b.add('wall', block(0.75, 0.13, 0.25, { b: 0.05 }), m(0, -0.58, 0.92), {
          tint: t(0.6),
        });

        for (let k = 0; k < 7; k++) {
          b.add(
            'wall',
            block(0.22, 0.6, 0.3, { b: 0.08, amp: 0.05 }),
            m(-0.6 + k * 0.2, -0.95 - (k % 2) * 0.16, 0.62),
            { tint: t(0.8) },
          );
        }

        for (let k = 0; k < 9; k++) {
          const a = (k / 9) * TAU;

          if (k % 4 !== i % 4) {
            b.add(
              'iron',
              new THREE.ConeGeometry(0.15, R(0.5, 0.95), 5),
              m(Math.cos(a) * 0.82, 0.98, Math.sin(a) * 0.82, 0, 0, -Math.cos(a) * 0.35),
              { tint: [1.5, 1.2, 0.7] },
            );
          }
        }

        b.add(
          'iron',
          new THREE.TorusGeometry(0.88, 0.11, 6, 22).rotateX(Math.PI / 2),
          m(0, 0.72, 0),
          { tint: [1.5, 1.2, 0.7] },
        );

        for (let k = 0; k < 6; k++) {
          b.add(
            'wall',
            block(R(0.3, 0.7), R(0.25, 0.5), R(0.3, 0.7), {
              b: 0.08,
              amp: 0.1,
            }),
            xf(R(-1.4, 1.4), 0.15, R(-1.2, 1.2), R(0, 3)),
            { tint: t(0.7) },
          );
        }
      });
      o.visible = false;
      const s = add(
        o,
        new THREE.Mesh(
          flat(new THREE.PlaneGeometry(2.6, 5)).translate(0, 0.06, 2.9),
          new THREE.MeshBasicMaterial({
            color: 0x0a1230,
            transparent: true,
            opacity: 0,
            depthWrite: false,
          }),
        ),
      );
      s.renderOrder = 4;
      const s2 = add(
        o,
        new THREE.Mesh(
          flat(new THREE.RingGeometry(1.0, 1.06, 4, 1, Math.PI / 4))
            .scale(1.7, 1, 3.4)
            .translate(0, 0.07, 2.9),
          glowM(0x7fb0ff, 1.1),
        ),
      );
      return {
        o,
        in_,
        s,
        s2,
        c: { x: 0, z: 0, r: 1.35, h: 2.2 },
        on: false,
        t: 0,
      };
    };

    const D = [0, 1, 2, 3].map(dios);
    const luz = add(
      g,
      new THREE.Mesh(new THREE.PlaneGeometry(27, 7).translate(0, 3.4, 0), glowM(0xc9b4ff, 1.3)),
    );
    const luz2 = add(
      g,
      new THREE.Mesh(
        flat(new THREE.PlaneGeometry(27, 5)).translate(0, 0.08, -2.5),
        glowM(VIO, 0.9),
      ),
    );
    const aviso = add(
      g,
      new THREE.Mesh(flat(new THREE.PlaneGeometry(26, 1.1)), glowM(0xc9b4ff, 1)),
    );
    let t0;
    let n;
    let hitP;
    let hitE;
    let fase;
    const salva = (p, m = 1.3) =>
      D.some((d) => d.on && p.z > d.c.z + 0.2 && p.z < d.c.z + 5.4 && Math.abs(p.x - d.c.x) < m);

    const quita = (d) => {
      if (!d.on && !d.o.visible) {
        return;
      }

      if (d.on) {
        colDel(d.c);
        fx.burst('stone', V(d.c.x, 0.8, d.c.z), null, 2.2);
        sfx('shatter', V(d.c.x, 0, d.c.z), { vol: 0.5, pitch: 0.6 });
      }

      d.on = d.o.visible = false;
      d.t = 0;
    };

    const cae = (d, x, z) => {
      d.c.x = x;
      d.c.z = z;
      d.t = -1.35;
      d.o.position.set(x, 0, z);
      d.o.visible = false;
      fx.telegraph?.('circle', V(x, 0.03, z), {
        r: 2,
        dur: 1.35,
        unblockable: true,
        element: 'sombra',
      });
    };

    DT.caida = {
      g,
      hud: () =>
        fase === 'luz' || fase === 'barre'
          ? salva(P.pos)
            ? 'A cubierto'
            : 'Viene la luz: ponte detrás de un dios caído'
          : 'Están cayendo: aléjate de las marcas',
      start() {
        t0 = 2.5;
        n = 0;
        fase = '';

        for (const d of D) {
          d.on = d.o.visible = false;
          d.t = 0;
        }

        luz.visible = luz2.visible = aviso.visible = false;
      },
      end() {
        for (const d of D) {
          if (d.on) {
            colDel(d.c);
          }

          d.on = false;
          d.o.visible = false;
        }
      },
      update(dt, t, st) {
        const H = 12.4;

        for (const d of D) {
          if (d.t < 0) {
            d.t += dt;
            const k = -d.t / 0.32;

            if (d.t > -0.32) {
              d.o.visible = true;
              d.in_.position.y = Math.max(0, k) * 15;
              d.s.visible = d.s2.visible = false;
            }

            if (d.t >= 0) {
              d.t = 1;
              d.on = true;
              d.in_.position.y = 0;
              d.s.visible = d.s2.visible = true;
              d.s.material.opacity = d.s2.material.opacity = 0;
              colAdd(d.c);
              const p = V(d.c.x, 0.1, d.c.z);
              fx.burst('stone', p, null, 2.4);
              fx.burst('dust', p, null, 2);
              fx.decal('crack', p, 4);
              fx.ring(p, { color: 0xb9a6ff, r0: 0.6, r1: 3.6, dur: 0.4 });
              sfx('slam_huge', p);
              shake(0.7);
              const q = V(P.pos.x - d.c.x, 0, P.pos.z - d.c.z);

              if (q.length() < 2.3) {
                golpe(30, q.x, q.z);
              }

              for (const e of enemies) {
                if (viva(e) && Math.hypot(e.pos.x - d.c.x, e.pos.z - d.c.z) < 2.4) {
                  hurt(e, 130, {
                    el: null,
                    noReact: true,
                    heavy: true,
                    launch: 4,
                    dir: V(e.pos.x - d.c.x, 0, e.pos.z - d.c.z).normalize(),
                  });
                }
              }
            }
          }
        }

        if (Math.random() < dt * 1.6) {
          const p = V(rnd(-12, 12), 0.1, rnd(-12, 12));
          fx.burst('ash', p.setY(rnd(3, 6)), null, 0.5);
        }

        if (st.cleared) {
          luz.visible = luz2.visible = aviso.visible = false;
          fase = '';

          for (const d of D) {
            d.s.visible = d.s2.visible = false;
          }

          return;
        }

        t0 -= dt;

        if (!fase && t0 <= 0) {
          fase = 'caen';
          t0 = 3.4;
          n++;

          for (const d of D) {
            quita(d);
          }

          const S = [];

          for (let i = 0; i < (n > 2 ? 4 : 3); i++) {
            let x;
            let z;
            let k = 0;

            do {
              x = i ? rnd(-9.5, 9.5) : Math.max(-9.5, Math.min(9.5, P.pos.x));
              z = i ? rnd(-8.5, 5) : Math.max(-8.5, Math.min(5.5, P.pos.z));
            } while (++k < 30 && S.some((q) => Math.hypot(q[0] - x, q[1] - z) < 5));

            S.push([x, z]);
            cae(D[i], x, z);
          }
        } else if (fase === 'caen' && t0 <= 0) {
          fase = 'luz';
          t0 = 3.3;
          aviso.visible = true;
          sfx('boss_phase', V(0, 0, -H), { vol: 0.5, pitch: 1.4 });
          ui.cine.note('La luz', 'Ponte detrás de un dios caído');
        } else if (fase === 'luz') {
          const k = 1 - t0 / 3.3;
          aviso.position.set(0, 0.08, -H);
          aviso.material.opacity = 0.25 + 0.6 * k * (0.6 + 0.4 * Math.sin(t * (8 + k * 22)));
          aviso.scale.z = 1 + k * 2;

          for (const d of D) {
            if (d.on) {
              d.s.material.opacity = Math.min(0.55, k * 2);
              d.s2.material.opacity = Math.min(0.9, k * 3);
            }
          }

          if (t0 <= 0) {
            fase = 'barre';
            t0 = 0.75;
            hitP = false;
            hitE = new Set();
            luz.visible = luz2.visible = true;
            aviso.visible = false;
            sfx('blackhole', V(), { vol: 0.7, pitch: 1.6 });
            shake(0.8);
          }
        } else if (fase === 'barre') {
          const z = -H + (1 - t0 / 0.75) * (H * 2);
          luz.position.z = luz2.position.z = z;
          const o = Math.min(1, t0 * 5);
          const q = X.opts.destellos ? 0.35 : 1;
          luz.material.opacity = 0.42 * o * q;
          luz2.material.opacity = 0.5 * o * q;

          if (!hitP && z > P.pos.z) {
            hitP = true;

            if (salva(P.pos)) {
              fx.ring(P.pos.clone().setY(0.06), {
                color: 0x7fb0ff,
                r0: 0.4,
                r1: 1.7,
                dur: 0.4,
              });
              sfx('block', P.pos, { vol: 0.6 });
            } else {
              golpe(46, 0, 1);
            }
          }

          for (const e of enemies) {
            if (viva(e) && !hitE.has(e) && z > e.pos.z) {
              hitE.add(e);

              if (!salva(e.pos, 1.5)) {
                hurt(e, 120, {
                  el: null,
                  noReact: true,
                  heavy: true,
                  stagger: 1.2,
                  dir: V(0, 0, 1),
                });
              }
            }
          }

          if (t0 <= 0) {
            luz.visible = luz2.visible = false;
            fase = '';
            t0 = 3.6;

            for (const d of D) {
              d.s.visible = d.s2.visible = false;
            }
          }
        }
      },
    };
  }

  // ───────────── LA BALANZA: quien muere en un plato pesa; el barro traga al que se queda quieto
  {
    const g = grupo('fosa');
    const N = 4;

    const plato = (x) => {
      const o = add(g, new THREE.Group());
      o.position.set(x, 0, 0);
      setSeed(40 + x);
      bolsa(o, (b) => {
        b.add('iron', new THREE.CylinderGeometry(2.9, 2.7, 0.16, 30), xf(0, 0.03, 0), {
          tint: 1.05,
        });
        b.add(
          'iron',
          new THREE.TorusGeometry(2.9, 0.13, 6, 40).rotateX(Math.PI / 2),
          xf(0, 0.12, 0),
          { tint: 1.4 },
        );
        b.add(
          'iron',
          new THREE.TorusGeometry(1.7, 0.05, 5, 34).rotateX(Math.PI / 2),
          xf(0, 0.11, 0),
          { tint: 1.5 },
        );

        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * TAU + 0.5;

          for (let k = 0; k < 30; k++) {
            const t = k / 30;
            const r = 2.85 * (1 - t);
            b.add(
              'iron',
              new THREE.TorusGeometry(0.1, 0.026, 4, 8).scale(1, 1.45, 1),
              xf(Math.cos(a) * r, 0.2 + t * 7.4, Math.sin(a) * r, k % 2 ? 1.57 : 0),
              { grime: false, tint: 1.2 },
            );
          }
        }
      });
      const L = [];

      for (let i = 0; i < N; i++) {
        const a = (i - 1.5) * 0.4 + Math.PI / 2;
        const m = add(o, new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 0), glowM(VIO, 1.6)));
        m.position.set(Math.cos(a) * 3.2, 0.3, Math.sin(a) * 3.2);
        L.push(m);
      }

      const h = add(o, new THREE.Mesh(flat(new THREE.CircleGeometry(2.75, 40)), glowM(VIO, 0.5)));
      h.position.y = 0.14;
      return { o, x, L, h, n: 0, y: 0, f: 0 };
    };

    const Q = [plato(-6.4), plato(6.4)];
    let quieto;
    let bur;
    let tick;
    let bajas;
    const firme = (p) =>
      Math.abs(p.x) < 1.9 ||
      Math.abs(p.z) > 9.6 ||
      Q.some((q) => Math.hypot(p.x - q.x, p.z) < 2.95);
    DT.fosa = {
      g,
      meta: N,
      hud: () => `Peso ${Q.map((q) => '◆'.repeat(q.n) + '◇'.repeat(N - q.n)).join('  ·  ')}`,
      start() {
        quieto = 0;
        bur = 0;
        tick = 0;
        bajas = 0;

        for (const q of Q) {
          q.n = 0;
          q.y = 0;
          q.f = 0;
        }
      },
      end() {
        P.lodo = 1;
        ctx.tempo = null;
      },
      premio: () => bajas < 20,
      lleno: () => Q.every((q) => q.n >= N),
      muere(e) {
        bajas++;

        for (const q of Q) {
          if (q.n < N && Math.hypot(e.pos.x - q.x, e.pos.z) < 3.25) {
            q.n = Math.min(N, q.n + (e.tier >= 3 ? 2 : 1));
            q.f = 1;
            const p = V(q.x, 0.2, 0);
            fx.ring(p, { color: VIO, r0: 0.6, r1: 3.1, dur: 0.5 });
            fx.pillar?.(p, { color: VIO, h: 3.5, dur: 0.6 });
            sfx('slam_huge', p, { vol: 0.5, pitch: 0.8 });
            shake(0.3);

            if (q.n >= N) {
              ui.toast('El plato ha tocado fondo');
            }

            return true;
          }
        }

        return false;
      },
      update(dt, t, st) {
        for (const q of Q) {
          q.y += (-q.n * 0.035 - q.y) * Math.min(1, dt * 3);
          q.o.position.y = q.y;
          q.f = Math.max(0, q.f - dt);
          q.h.material.opacity = 0.1 + q.f * 0.6 + (st.cleared ? 0 : 0.05 * Math.sin(t * 2 + q.x));
          q.L.forEach((m, i) => {
            const on = i < q.n;
            m.scale.setScalar(on ? 1.25 + 0.15 * Math.sin(t * 5 + i) : 0.55);
            m.material.opacity = on ? 1 : 0.35;
            m.rotation.y = t + i;
          });
        }

        const f = firme(P.pos);
        ctx.tempo = (p) => (firme(p) ? 1 : 0.68);

        if ((bur -= dt) < 0) {
          bur = 0.35;
          const p = V(rnd(-11, 11), 0.05, rnd(-9, 9));

          if (!firme(p)) {
            fx.burst('dust', p, null, 0.35);
          }
        }

        if (f || st.cleared || !P.alive) {
          quieto = 0;
          P.lodo = f ? 1 : 0.8;
          return;
        }

        const mv = Math.hypot(P.vel.x, P.vel.z) > 1.2;
        quieto = mv ? Math.max(0, quieto - dt * 2) : quieto + dt;
        P.lodo = quieto > 1.6 ? 0.34 : 0.62;

        if (quieto > 1.6 && (tick -= dt) < 0) {
          tick = 0.5;
          P.hp = Math.max(1, P.hp - 5);
          fx.ring(P.pos.clone().setY(0.06), {
            color: 0x6b4a2c,
            r0: 1.4,
            r1: 0.3,
            dur: 0.5,
          });

          if (quieto < 2.2) {
            ui.toast('El barro tira de ti: muévete');
          }
        }
      },
    };
  }

  // ───────────── EL VACÍO: el suelo se borra a trozos; lo que esté encima también
  {
    const g = grupo('vacio');
    const W = 4.6;
    const L = [];
    const voidM = new THREE.ShaderMaterial({
      name: 'vacio',
      uniforms: { uT: { value: 0 } },
      vertexShader:
        'varying vec2 v;void main(){v=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform float uT;varying vec2 v;float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){vec2 p=v*.085;float r=length(p),a=1.7/(r+.25)+uT*.10;p=mat2(cos(a),-sin(a),sin(a),cos(a))*p;float c=n(p*3.+uT*.05)*.6+n(p*7.-uT*.08)*.4,f=pow(1.-abs(c*2.-1.),6.);vec3 k=vec3(.010,.006,.026)+vec3(.10,.045,.30)*c*c*smoothstep(1.7,.2,r)+vec3(.60,.32,1.5)*f*.55*smoothstep(1.9,.3,r);k*=smoothstep(.10,.42,r);gl_FragColor=vec4(k,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
    });
    const fondo = add(g, new THREE.Mesh(flat(new THREE.PlaneGeometry(70, 70)), voidM));
    fondo.position.y = -8;
    fondo.renderOrder = -5;
    fondo.userData.fondo = true;

    for (let i = 0; i < 25; i++) {
      const x = ((i % 5) - 2) * W;
      const z = (Math.floor(i / 5) - 2) * W;
      const o = add(g, new THREE.Group());
      setSeed(600 + i);
      const in_ = bolsa(add(o, new THREE.Group()), (b) => {
        const m = i % 3;
        const t = R(0.86, 1.08);

        if (m === 0) {
          b.add(
            'wall',
            block(W - 0.1, 0.5, W - 0.1, { b: 0.08, amp: 0.03, step: 0.9 }),
            xf(0, -0.25, 0),
            { tint: t },
          );
        } else if (m === 1) {
          for (const e of [-1, 1]) {
            b.add(
              'wall',
              block(W / 2 - 0.08, 0.5, W - 0.1, {
                b: 0.07,
                amp: 0.03,
                step: 0.9,
              }),
              xf((e * W) / 4, -0.25, 0),
              { tint: t * R(0.92, 1.06) },
            );
          }
        } else {
          for (const e of [-1, 1]) {
            for (const q of [-1, 1]) {
              b.add(
                'wall',
                block(W / 2 - 0.08, 0.5, W / 2 - 0.08, {
                  b: 0.07,
                  amp: 0.03,
                  step: 0.9,
                }),
                xf((e * W) / 4, -0.25, (q * W) / 4),
                { tint: t * R(0.9, 1.08) },
              );
            }
          }
        }

        for (let k = 0; k < 7; k++) {
          b.add(
            'wall',
            block(R(0.8, 1.7), R(0.8, 1.8), R(0.8, 1.7), {
              b: 0.16,
              amp: 0.16,
              step: 0.6,
            }),
            xf(R(-1.4, 1.4), -0.9 - R(0, 0.7), R(-1.4, 1.4), R(0, 3)),
            { tint: t * 0.55 },
          );
        }
      });
      in_.traverse((q) => {
        if (q.isMesh) {
          q.castShadow = false;
        }
      });
      o.position.set(x, 0, z);
      const l = add(
        g,
        new THREE.Mesh(flat(new THREE.PlaneGeometry(W - 0.3, W - 0.3)), glowM(VIO, 0.9)),
      );
      const l2 = add(
        g,
        new THREE.Mesh(
          flat(new THREE.RingGeometry(0.94, 1, 4, 1, Math.PI / 4)).scale(
            (W - 0.3) / 1.414,
            1,
            (W - 0.3) / 1.414,
          ),
          glowM(0xe2d4ff, 1.2),
        ),
      );
      l.position.set(x, 0.04, z);
      l2.position.set(x, 0.05, z);
      L.push({ o, in_, l, l2, x, z, st: 0, t: 0 });
    }

    const esq = [];
    setSeed(88);

    for (let i = 0; i < 9; i++) {
      const o = add(g, new THREE.Group());
      bolsa(o, (b) =>
        b.add(
          'wall',
          block(R(0.5, 1.3), R(0.6, 1.6), R(0.5, 1.2), {
            b: 0.16,
            amp: 0.2,
            step: 0.5,
          }),
          null,
          { tint: 0.7 },
        ),
      );
      const a = (i / 9) * TAU;
      esq.push({ o, a, r: R(14.5, 17), y: R(-3, 1.5), s: R(0.2, 0.6) });
    }

    const PAT = [
      (i, j) => (i + j) % 2 === 0,
      (i, j) => (i + j) % 2 === 1,
      (i, j) => i % 2 === 1,
      (i, j) => j % 2 === 1,
      (i, j) => i === 2 || j === 2,
      (i, j) => (i === 0 || i === 4 || j === 0 || j === 4) && !(i === 2 || j === 2),
      (i, j) => Math.abs(i - 2) + Math.abs(j - 2) <= 1,
      (i, j) => i < 2,
      (i, j) => i > 2,
      (i, j) => j < 2,
      (i, j) => j > 2,
    ];
    let t0;
    let ult;

    const de = (p) => {
      const i = Math.round(p.x / W) + 2;
      const j = Math.round(p.z / W) + 2;
      return i < 0 || j < 0 || i > 4 || j > 4 ? null : L[j * 5 + i];
    };

    DT.vacio = {
      g,
      sinSombra: true,
      hud: () => 'Lo que brilla va a olvidarse: sal de ahí',
      start() {
        t0 = 5;
        ult = -1;

        for (const q of L) {
          q.st = 0;
          q.t = 0;
          q.o.position.y = 0;
          q.o.visible = true;
          q.l.material.opacity = q.l2.material.opacity = 0;
        }
      },
      end() {},
      hueco: (p) => {
        const q = de(p);
        return !!q && q.st === 2 && q.o.position.y < -0.9;
      },
      update(dt, t, st) {
        voidM.uniforms.uT.value = t % 1000;

        for (const e of esq) {
          e.a += dt * 0.03 * e.s;
          e.o.position.set(Math.cos(e.a) * e.r, e.y + Math.sin(t * e.s) * 0.5, Math.sin(e.a) * e.r);
          e.o.rotation.set(t * e.s * 0.3, t * e.s * 0.2, 0);
        }

        if (!st.cleared && (t0 -= dt) <= 0) {
          const v = Math.max(0, st.wave);
          t0 = 5.2 - v * 0.5;
          let p;

          do {
            p = (Math.random() * PAT.length) | 0;
          } while (p === ult);

          ult = p;
          L.forEach((q, n) => {
            if (!q.st && PAT[p](n % 5, (n / 5) | 0)) {
              q.st = 1;
              q.t = 1.7 - v * 0.12;
            }
          });

          for (const e of enemies) {
            e._salta = Math.random() < 0.55;
          }

          sfx('telegraph', P.pos, { vol: 0.8, pitch: 0.7 });
        }

        for (const q of L) {
          if (!q.st) {
            q.o.position.x += (q.x - q.o.position.x) * 0.3;
            continue;
          }

          q.t -= dt;

          if (q.st === 1) {
            const k = Math.max(0, q.t);
            q.l.material.opacity =
              0.12 + 0.5 * (1 - k / 1.7) * (0.65 + 0.35 * Math.sin(t * (10 + (1.7 - k) * 14)));
            q.l2.material.opacity = 0.95;
            q.o.position.set(
              q.x + rnd(-1, 1) * 0.02 * (1.7 - k),
              0,
              q.z + rnd(-1, 1) * 0.02 * (1.7 - k),
            );

            if (q.t <= 0) {
              q.st = 2;
              q.t = 2.1;
              q.l.material.opacity = q.l2.material.opacity = 0;
              q.v = 0;
              fx.burst('stone', V(q.x, 0, q.z), null, 0.8);
              sfx('icewall', V(q.x, 0, q.z), { vol: 0.35, pitch: 0.6 });
            }
          } else if (q.st === 2) {
            q.v += dt * 34;
            q.o.position.y = Math.max(-16, q.o.position.y - q.v * dt);

            if (q.o.position.y <= -7.8) {
              q.o.visible = false;
            }

            if (q.t <= 0) {
              q.st = 3;
              q.t = 0.7;
              q.o.visible = true;
            }
          } else {
            const k = sm(1 - q.t / 0.7);
            q.o.position.y = -7 * (1 - k);

            if (q.t <= 0) {
              q.st = 0;
              q.o.position.set(q.x, 0, q.z);
              fx.burst('dust', V(q.x, 0.05, q.z), null, 0.7);
            }
          }
        }

        if (
          P.alive &&
          P.act?.name !== 'dash' &&
          !(P.leapT > 0) &&
          !(P.iframes > 0) &&
          this.hueco(P.pos)
        ) {
          let b = null;
          let bd = 1e9;

          for (const q of L) {
            if (!q.st) {
              const d = Math.hypot(q.x - P.pos.x, q.z - P.pos.z);

              if (d < bd) {
                bd = d;
                b = q;
              }
            }
          }

          fx.nova(P.pos.clone().setY(0.05), {
            element: 'sombra',
            r: 2,
            dur: 0.4,
          });
          sfx('blackhole', P.pos, { vol: 0.6 });
          golpe(28, 0, 1);

          if (b) {
            P.pos.set(b.x, 0, b.z);
            P.act = null;
            P.push.set(0, 0, 0);
            P.vel.set(0, 0, 0);
          }

          P.iframes = 1.1;
          shake(0.6);
          fx.nova(P.pos.clone().setY(0.05), {
            element: 'sombra',
            r: 1.6,
            dur: 0.35,
          });
        }

        for (const e of enemies) {
          if (
            viva(e) &&
            e._salta &&
            !e.launched &&
            e.state !== 'stun' &&
            !(e.status?.freeze > 0 || e.status?.root > 0)
          ) {
            const q = de(e.pos);

            if (q && q.st === 1 && q.t < 0.75) {
              let b = null;
              let bd = 1e9;

              for (const s of L) {
                if (!s.st) {
                  const d = Math.hypot(s.x - e.pos.x, s.z - e.pos.z);

                  if (d < bd) {
                    bd = d;
                    b = s;
                  }
                }
              }

              if (b) {
                const k = Math.min(1, (dt * 8) / Math.max(0.1, bd));
                e.pos.x += (b.x - e.pos.x) * k;
                e.pos.z += (b.z - e.pos.z) * k;
              }
            }
          }
        }

        for (const e of enemies) {
          if (viva(e) && !e.launched && this.hueco(e.pos)) {
            fx.nova(e.pos.clone().setY(0.05), {
              element: 'sombra',
              r: 1.6,
              dur: 0.35,
            });
            sfx('enemy_die', e.pos);
            // la caída mata a cualquiera: ni escudo ni protección lo sostienen
            e.hp = 1;
            e.costra = 0;
            hurt(e, 99, { el: null, noReact: true, noCrit: true, dot: true, pierceWard: true });

            if (e.dead && e.root) {
              e.root.visible = false;
            }
          }
        }
      },
    };
  }

  // ───────────── LA MESA: apagar las cuatro velas; detrás, la Anomalía
  {
    const g = grupo('mesa');
    const ux = Math.SQRT1_2;
    const uz = -Math.SQRT1_2;
    const at = (u, v = 0) => [1.4 + u * ux + v * Math.SQRT1_2, 1.4 + u * uz + v * Math.SQRT1_2];
    const ry = Math.PI / 4;
    const S = [];

    for (let i = 0; i < 4; i++) {
      const u = (i - 1.5) * 3.1;
      const [x, z] = at(u);
      const o = add(g, new THREE.Group());
      o.position.set(x, 0, z);
      o.rotation.y = ry;
      setSeed(700 + i);
      const in_ = bolsa(add(o, new THREE.Group()), (b) => {
        b.add('wall', block(3.06, 0.26, 1.9, { b: 0.06, amp: 0.025 }), xf(0, 0.98, 0), {
          tint: 1.12,
        });
        b.add('wall', block(0.7, 0.9, 1.2, { b: 0.08, amp: 0.04, taper: 0.1 }), xf(0, 0.43, 0), {
          tint: 0.9,
        });
        b.add('wood', new THREE.BoxGeometry(3.04, 0.02, 0.8), xf(0, 1.12, 0), {
          tint: [0.62, 0.13, 0.12],
        });

        for (const e of [-1, 1]) {
          for (const q of [-0.8, 0.8]) {
            b.add(
              'iron',
              new THREE.CylinderGeometry(0.24, 0.17, 0.035, 14),
              xf(q, 1.135, e * 0.62),
              { tint: 1.7, grime: false },
            );
            b.add(
              'iron',
              new THREE.LatheGeometry(
                [
                  [0.02, 0],
                  [0.09, 0],
                  [0.03, 0.05],
                  [0.03, 0.14],
                  [0.09, 0.2],
                  [0.1, 0.32],
                ].map((p) => new THREE.Vector2(...p)),
                10,
              ),
              xf(q + 0.36, 1.12, e * 0.5),
              { tint: [1.8, 1.4, 0.8], grime: false },
            );
          }
        }

        b.add('iron', new THREE.CylinderGeometry(0.05, 0.16, 0.34, 8), xf(0, 1.28, 0), {
          tint: 1.5,
          grime: false,
        });
        b.add('wall', new THREE.CylinderGeometry(0.085, 0.11, 0.5, 9), xf(0, 1.68, 0), {
          tint: [2.4, 2.1, 1.6],
          grime: false,
        });

        for (let k = 0; k < 3; k++) {
          if (i !== 1 || k) {
            b.add(
              'wall',
              new THREE.SphereGeometry(0.09, 7, 6),
              xf(R(-0.9, 0.9), 1.18, R(-0.3, 0.3)),
              { tint: [1.2, 0.5, 0.4], grime: false },
            );
          }
        }
      });
      const f = add(g, new THREE.Group());
      const fl = add(
        f,
        new THREE.Mesh(
          llamaEn(x, 1.92, z, [
            [0.42, 0.85, 0],
            [0.26, 0.55, 3],
          ]),
          room.flameMat,
        ),
      );
      fl.frustumCulled = false;
      fl.renderOrder = 6;
      S.push({
        o,
        in_,
        f,
        fl,
        x,
        z,
        u,
        k: 0,
        out: false,
        c: [-1.0, 0, 1.0].map((q) => {
          const [a, b] = at(u + q);
          return { x: a, z: b, r: 0.95, h: 1.1 };
        }),
      });
    }

    let n;
    let paso;
    let T;
    let cam;
    const luzP = V();
    const W3 = (x, y, d) => V((x + d) * Math.SQRT1_2, y, (d - x) * Math.SQRT1_2);
    DT.mesa = {
      g,
      hud: () => (n < 4 ? `Velas encendidas: ${4 - n}` : ''),
      start() {
        n = 0;
        paso = 0;
        T = 0;
        cam = null;

        for (const s of S) {
          s.k = 0;
          s.out = false;
          s.in_.position.y = 0;
          s.in_.rotation.set(0, 0, 0);
          s.o.visible = s.f.visible = true;

          for (const c of s.c) {
            colAdd(c);
          }
        }

        titan.fondo(true, 0.3, 0.2);
        CAM.fogT = 1;
      },
      end() {
        for (const s of S) {
          for (const c of s.c) {
            colDel(c);
          }
        }

        P.cine = null;
        CAM.cine = null;
        ui.cine.bars(false);
        ui.cine.prompt(null);
        ui.cine.skip(false);
        titan.fondo(false);
        CAM.fogT = 0;
      },
      cerca() {
        let b = null;
        let bd = 2.7;

        for (const s of S) {
          if (!s.out) {
            const d = Math.hypot(P.pos.x - s.x, P.pos.z - s.z);

            if (d < bd) {
              bd = d;
              b = s;
            }
          }
        }

        return b;
      },
      punto: (s) => luzP.set(s.x, 2.7, s.z),
      etiqueta: 'Apagar la vela',
      usa(s, st) {
        s.out = true;
        s.f.visible = false;
        n++;
        fx.burst('ash', V(s.x, 2.1, s.z), null, 0.6);
        fx.ring(V(s.x, 0.06, s.z), {
          color: VIO,
          r0: 0.4,
          r1: 3 + n,
          dur: 0.7,
        });
        sfx('dash', V(s.x, 0, s.z), { pitch: 0.5 });
        titan.fondo(true, 0.3 + n * 0.11, 0.2 + n * 0.25);
        shake(0.12 + n * 0.07);
        st.voz(n < 4 ? 'v' + n : 'b');

        if (n === 4) {
          paso = 1;
          T = 0;
          sfx('quake', V(), { vol: 0.9 });
        }
      },
      saltar(st) {
        if (paso === 1 && T > 1.5) {
          paso = 2;
          st.fin();
        }
      },
      get cine() {
        return paso === 1;
      },
      update(dt, t, st) {
        for (const s of S) {
          if (s.out && s.k < 1) {
            const a = s.k;
            s.k = Math.min(1, s.k + dt / 2.2);
            const k = s.k;
            s.in_.position.y = -4.2 * k * k;
            s.in_.rotation.set(k * 0.22, 0, k * (s.u > 0 ? 0.16 : -0.16));

            if (Math.random() < dt * 26) {
              fx.burst('stone', V(s.x + rnd(-1, 1), 0.5, s.z + rnd(-1, 1)), null, 0.4);
            }

            if (a < 0.5 && k >= 0.5) {
              for (const c of s.c) {
                colDel(c);
              }
            }

            if (k >= 1) {
              s.in_.position.y = -30;
            }
          }
        }

        if (paso === 1) {
          T += dt;

          if (!cam) {
            cam = 1;
            titan.asoma();
            ui.cine.bars(true);
            ui.cine.skip(true);
            P.act = null;
            P.vel.set(0, 0, 0);
          }

          const k = sm(T / 5);
          const p = W3(2.6 - k * 2.2, 2.2 + k * 0.8, 13.5 + k * 3.5);
          const l = W3(0, 2.2 + k * 5.2, -9);
          P.cine = CAM.cine = { p, l, cut: T < 0.1, in: 0.9, fov: 38 + k * 5 };

          if (T < 6) {
            shake(0.05);
          }

          const [hx, hz] = [P.pos.x, P.pos.z];
          P.ry += (Math.atan2(-9 * 0.7 - hx, -9 * 0.7 - hz) - P.ry) * Math.min(1, dt * 3);

          if (T > 3 && T < 3 + dt) {
            ui.cine.title('Anomalía', 'Hijo de un latido robado');
            sfx('boss_phase', V(), { vol: 0.8, pitch: 0.5 });
          }

          if (T > st.dur + 1.2) {
            paso = 2;
            st.fin();
          }
        }
      },
    };
  }

  Object.assign(DT, createEgyptTrials({ X, grupo, add, bolsa, golpe, glowM, colAdd, colDel }));

  Object.assign(DT, createAnnwnTrials({ X, grupo, add, bolsa, golpe, colAdd, colDel }));

  let cur = null;
  const api = {
    get cur() {
      return cur;
    },
    usar(id) {
      if (cur) {
        cur.end();
        cur.g.visible = false;
        cur = null;
      }

      ctx.tempo = ctx.zonaDmg = null;
      P.lodo = 1;

      if (id && DT[id]) {
        cur = DT[id];
        cur.g.visible = true;
        cur.start();
      }

      return cur;
    },
    ver(v) {
      for (const g of all) {
        g.visible = v;
        g.traverse((o) => {
          if (o !== g) {
            o.visible = true;
          }
        });
      }
    },
  };
  return api;
}
