// Los tres corredores de trampas de la segunda mazmorra. No se gana peleando: se gana llegando al otro lado.
import * as THREE from 'three';
import { block, horn, setSeed, xf } from '../world/room-geometry.js';

const TAU = Math.PI * 2;
const FILO = 0xffb45a;
const ROJO = 0xff5a30;
/** probabilidad de que el rey sin nombre salga al paso en cada corredor */
const LEGEND_CHANCE = 0.4;

export function createEgyptTrials({ X, grupo, add, bolsa, golpe, glowM, colAdd, colDel }) {
  const { P, fx, sfx, V, shake } = X;
  const DT = {};
  /** daño en parte de la vida: la trampa duele igual a cualquier campeón */
  const hiere = (k, dx, dz) => golpe(P.maxHp * k, dx, dz);
  const flat = (w, l) => new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2);

  /** lo común a los dos corredores: la meta, el rey que a veces espera y el aviso de cada tramo */
  const corredor = (g, o) => {
    let rey = 0; // 0 no viene · 1 vendrá · 2 peleando · 3 vencido
    let listo = false;
    return {
      g,
      hud: () =>
        rey === 2 ? 'El Rey sin Nombre no te deja pasar' : `Al otro lado: ${o.falta()} pasos`,
      start() {
        rey = Math.random() < LEGEND_CHANCE ? 1 : 0;
        listo = false;
        o.start();
      },
      end() {
        o.end();
      },
      /** para las pruebas automáticas */
      fuerza(v) {
        rey = v ? 1 : 0;
      },
      muere(e) {
        if (e.type === 'faraon') {
          rey = 3;
        }
      },
      premio: () => true,
      update(dt, t, st) {
        const quieto = st.cleared || rey === 2;
        o.update(dt, t, quieto);

        if (st.cleared) {
          return;
        }

        if (rey === 1 && P.pos.z < o.medio) {
          rey = 2;
          st.rey(V(0, 0, P.pos.z - 7));
        }

        if (rey === 3 && !listo) {
          listo = true;
          st.paso();
        }

        if (rey === 0 && !listo && P.pos.z < o.meta) {
          listo = true;
          st.paso();
        }
      },
    };
  };

  // ───────────── EL PASO DE LAS HOJAS: péndulos, púas por turnos y sierras en su carril
  {
    const g = grupo('hojas');
    setSeed(3201);
    const PEND = [13.2, 9.6, 6].map((z, i) => {
      const o = bolsa(add(g, new THREE.Group()), (b) => {
        b.add('iron', new THREE.CylinderGeometry(0.07, 0.07, 6.2, 8), xf(0, -3.1, 0), {
          tint: 1.2,
          grime: false,
        });
        const s = new THREE.Shape();
        s.absarc(0, -6.2, 1.35, Math.PI + 0.12, TAU - 0.12, false);
        s.quadraticCurveTo(0.5, -6.0, 0.16, -5.6);
        s.lineTo(-0.16, -5.6);
        s.quadraticCurveTo(-0.5, -6.0, -1.33, -6.36);
        b.add(
          'iron',
          new THREE.ExtrudeGeometry(s, {
            depth: 0.08,
            bevelEnabled: true,
            bevelSize: 0.05,
            bevelThickness: 0.05,
            bevelSegments: 1,
            curveSegments: 26,
          }).translate(0, 0, -0.04),
          null,
          { tint: [4.2, 3.2, 1.9], grime: false },
        );
        b.add('iron', new THREE.TorusGeometry(0.3, 0.07, 8, 20), xf(0, -5.6, 0), {
          tint: [2.2, 1.45, 0.5],
          grime: false,
        });
      });
      o.position.set(0, 7.2, z);
      const m = new THREE.Mesh(flat(11.4, 1.1), glowM(FILO, 0.5));
      m.position.set(0, 0.05, z);
      m.material.opacity = 0.16;
      add(g, m);
      const h = bolsa(add(g, new THREE.Group()), (b) => {
        b.add('wood', block(13.6, 0.4, 0.5, { b: 0.05, amp: 0.03 }), xf(0, 7.3, z), {
          tint: [1.2, 0.9, 0.6],
        });
      });
      return { o, h, z, w: 1.55 + i * 0.28, ph: i * 1.9, dado: 0, x: 0 };
    });

    // púas: seis filas de cinco losas
    const PUA = [];

    for (let f = 0; f < 6; f++) {
      for (let c = 0; c < 5; c++) {
        const x = (c - 2) * 2.45;
        const z = 1.4 - f * 1.75;
        const o = bolsa(add(g, new THREE.Group()), (b) => {
          for (let i = 0; i < 12; i++) {
            b.add(
              'iron',
              new THREE.ConeGeometry(0.075, 1.15, 5),
              xf(((i % 4) - 1.5) * 0.48, 0.55, (((i / 4) | 0) - 1) * 0.46),
              { tint: [3.6, 3, 2.3], grime: false },
            );
          }
        });
        o.position.set(x, -1.3, z);
        const m = new THREE.Mesh(flat(2.2, 1.55), glowM(ROJO, 0.9));
        m.position.set(x, 0.045, z);
        add(g, m);
        PUA.push({ o, m, x, z, f, c, dado: 0 });
      }
    }

    const SIERRA = [-11.2, -13.8, -16.4].map((z, i) => {
      const o = bolsa(add(g, new THREE.Group()), (b) => {
        const s = new THREE.Shape();

        for (let k = 0; k < 40; k++) {
          const a = (k / 40) * TAU;
          const r = k % 2 ? 1.12 : 0.88;
          s[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
        }

        b.add('iron', new THREE.ExtrudeGeometry(s, { depth: 0.09, bevelEnabled: false }), null, {
          tint: [4, 3.2, 2.2],
          grime: false,
        });
        b.add(
          'iron',
          new THREE.CylinderGeometry(0.34, 0.34, 0.24, 18).rotateX(Math.PI / 2),
          xf(0, 0, 0.04),
          { tint: [2.2, 1.45, 0.5], grime: false },
        );
      });
      const m = new THREE.Mesh(flat(12.2, 0.34), glowM(FILO, 0.8));
      m.position.set(0, 0.05, z);
      m.material.opacity = 0.35;
      add(g, m);
      return { o, z, v: 0.75 + i * 0.2, ph: i * 2.1, x: 0, dado: 0, chispa: 0 };
    });

    DT.hojas = corredor(g, {
      meta: -17.4,
      medio: 2.6,
      falta: () => Math.max(0, Math.round(P.pos.z + 17.4)),
      start() {
        for (const q of [...PEND, ...PUA, ...SIERRA]) {
          q.dado = 0;
        }
      },
      end() {},
      update(dt, t, quieto) {
        for (const q of PEND) {
          const a = quieto ? 0 : Math.sin(t * q.w + q.ph) * 0.92;
          q.o.rotation.z += (a - q.o.rotation.z) * (quieto ? Math.min(1, dt * 1.5) : 1);
          const x = Math.sin(q.o.rotation.z) * 6.9;

          if (!quieto) {
            q.dado -= dt;
            const baja = Math.cos(q.o.rotation.z) > 0.72;

            if (Math.sign(x) !== Math.sign(q.x)) {
              sfx('swing_heavy', V(0, 1, q.z), { vol: 0.45, pitch: 0.7 });
            }

            if (
              baja &&
              q.dado <= 0 &&
              Math.abs(P.pos.z - q.z) < 0.62 &&
              Math.abs(P.pos.x - x) < 1.35
            ) {
              q.dado = 0.9;
              hiere(0.24, Math.sign(x - q.x) || 1, 0.4);
              shake(0.3);
            }
          }

          q.x = x;
        }

        // cada losa avisa, sube y baja; el dibujo de losas cambia con cada pulso
        const paso = 1.55;
        const n = Math.floor(t / paso);
        const k = (t % paso) / paso;

        for (const q of PUA) {
          q.dado -= dt;
          const sube = !quieto && (q.f + q.c * 2 + n) % 3 !== 0 && (q.c + n + q.f) % 2 === 0;
          const y = sube && k > 0.55 ? 0 : -1.3;
          q.o.position.y += (y - q.o.position.y) * Math.min(1, dt * (y === 0 ? 26 : 8));
          q.m.material.opacity = sube ? (k < 0.55 ? 0.12 + k * 0.9 : 0.25) : 0.03;

          if (
            sube &&
            k > 0.55 &&
            k < 0.85 &&
            q.dado <= 0 &&
            Math.abs(P.pos.x - q.x) < 1.2 &&
            Math.abs(P.pos.z - q.z) < 0.88
          ) {
            q.dado = 1;
            hiere(0.2, 0, 1);
            sfx('dagger', P.pos);
          }
        }

        for (const q of SIERRA) {
          if (!quieto) {
            const x = Math.sin(t * q.v + q.ph) * 5.4;
            const v = Math.sign(x - q.x);
            q.o.rotation.z -= dt * 13 * v;
            q.x = x;
          }

          q.o.position.set(q.x, quieto ? -0.6 : 0.42, q.z);
          q.dado -= dt;

          if (quieto) {
            continue;
          }

          if ((q.chispa -= dt) <= 0) {
            q.chispa = 0.12;
            fx.burst('sparks', V(q.x, 0.1, q.z), null, 0.35);
          }

          if (q.dado <= 0 && Math.abs(P.pos.z - q.z) < 0.55 && Math.abs(P.pos.x - q.x) < 1.25) {
            q.dado = 0.8;
            hiere(0.22, Math.sign(P.pos.x - q.x) || 1, 0.3);
            shake(0.25);
          }
        }
      },
    });
  }

  // ───────────── EL CORREDOR DE LOS SOPLOS: dardos, cobras que escupen fuego y la bola de Jepri
  {
    const g = grupo('soplos');
    setSeed(3401);
    const BOCA = [14.4, 12.2, 10].map((z, i) => {
      bolsa(add(g, new THREE.Group()), (b) => {
        for (let k = 0; k < 3; k++) {
          b.add(
            'iron',
            new THREE.TorusGeometry(0.17, 0.06, 8, 16).rotateY(Math.PI / 2),
            xf(-7.0, 0.75 + k * 0.42, z + (k - 1) * 0.24),
            { tint: [2.2, 1.45, 0.5], grime: false },
          );
        }
      });
      const m = new THREE.Mesh(flat(14, 1.15), glowM(ROJO, 0.8));
      m.position.set(0, 0.05, z);
      add(g, m);
      return { z, m, ph: i * 0.75, tira: 0 };
    });
    const DARDO = Array.from({ length: 18 }, () => {
      const o = bolsa(add(g, new THREE.Group()), (b) => {
        b.add('iron', new THREE.CylinderGeometry(0.022, 0.022, 0.9, 5).rotateZ(Math.PI / 2), null, {
          tint: [1.6, 1.1, 0.5],
          grime: false,
        });
        b.add('iron', new THREE.ConeGeometry(0.06, 0.24, 5).rotateZ(-Math.PI / 2), xf(0.55, 0, 0), {
          tint: 1.8,
          grime: false,
        });
      });
      o.visible = false;
      return { o, on: false, x: 0, y: 0, z: 0 };
    });

    const COBRA = [
      [-6, 4.6, 1],
      [6, 1.8, -1],
      [-6, -1, 1],
      [6, -3.8, -1],
    ].map(([x, z, s], i) => {
      bolsa(add(g, new THREE.Group()), (b) => {
        b.add('wall', block(1.1, 0.5, 1.1, { b: 0.05, amp: 0.02 }), xf(x, 0.25, z), {
          tint: [1.7, 1.25, 0.8],
        });
        // cuello, capucha y cabeza que mira al pasillo
        b.add(
          'wall',
          horn(
            [
              [x, 0.4, z],
              [x - s * 0.22, 1.0, z],
              [x - s * 0.1, 1.6, z],
              [x + s * 0.22, 1.95, z],
              [x + s * 0.62, 1.86, z],
            ],
            0.24,
            0.15,
            10,
            18,
          ),
          null,
          { tint: [1.9, 1.35, 0.7], smooth: true, grime: false },
        );
        b.add(
          'wall',
          new THREE.SphereGeometry(0.5, 18, 12).scale(0.2, 0.9, 1),
          xf(x - s * 0.12, 1.42, z),
          { tint: [0.35, 1.1, 0.9], smooth: true, grime: false },
        );
      });
      const m = new THREE.Mesh(flat(10.6, 1.5), glowM(ROJO, 0.9));
      m.position.set(x + s * 5.9, 0.05, z);
      add(g, m);
      const c = { x, z, r: 0.62, h: 1.4 };
      return { x, z, s, m, c, ph: i % 2, dado: 0, sopla: 0, on: false };
    });

    // la bola: arenisca con el escarabajo grabado en oro
    const RADIO = 1.75;
    const bola = bolsa(add(g, new THREE.Group()), (b) => {
      const s = new THREE.IcosahedronGeometry(RADIO, 4);
      const p = s.attributes.position;

      for (let i = 0; i < p.count; i++) {
        const l = 1 + 0.018 * Math.sin(p.getX(i) * 7) * Math.sin(p.getY(i) * 6 + p.getZ(i) * 5);
        p.setXYZ(i, p.getX(i) * l, p.getY(i) * l, p.getZ(i) * l);
      }

      b.add('wall', s, null, { tint: [1.8, 1.3, 0.8], grime: false });

      for (const r of [0, Math.PI / 2]) {
        b.add('iron', new THREE.TorusGeometry(RADIO * 0.99, 0.09, 8, 48).rotateY(r), null, {
          tint: [2.3, 1.5, 0.5],
          grime: false,
        });
      }
    });
    const CARRIL = [-4.1, 0, 4.1];
    const pista = CARRIL.map((x) => {
      const m = new THREE.Mesh(flat(3.6, 14.4), glowM(ROJO, 0.7));
      m.position.set(x, 0.05, -11.6);
      add(g, m);
      return m;
    });
    let ruta = 1;
    let bz = 0;
    let bt = 0;
    let bdado = 0;

    DT.soplos = corredor(g, {
      meta: -18.4,
      medio: -4.8,
      falta: () => Math.max(0, Math.round(P.pos.z + 18.4)),
      start() {
        ruta = 1;
        bt = 0;
        bz = 1;

        for (const d of DARDO) {
          d.on = d.o.visible = false;
        }

        for (const c of COBRA) {
          c.dado = 0;
          c.on = false;
          colAdd(c.c);
        }
      },
      end() {
        for (const c of COBRA) {
          colDel(c.c);
        }
      },
      update(dt, t, quieto) {
        // dardos
        for (const b of BOCA) {
          const k = ((t + b.ph) % 2.25) / 2.25;
          const avisa = !quieto && k > 0.62;
          b.m.material.opacity = avisa ? (k - 0.62) * 1.1 : 0.02;

          if (!quieto && k < b.k) {
            sfx('bow', V(-6.4, 1, b.z), { vol: 0.6, pitch: 1.3 });

            for (let i = 0; i < 5; i++) {
              const d = DARDO.find((q) => !q.on);

              if (d) {
                Object.assign(d, {
                  on: true,
                  x: -7 - i * 0.55,
                  y: 0.75 + (i % 3) * 0.42,
                  z: b.z + ((i % 3) - 1) * 0.24,
                });
                d.o.visible = true;
              }
            }
          }

          b.k = k;
        }

        for (const d of DARDO) {
          if (!d.on) {
            continue;
          }

          d.x += dt * 21;
          d.o.position.set(d.x, d.y, d.z);

          if (Math.abs(d.x - P.pos.x) < 0.45 && Math.abs(d.z - P.pos.z) < 0.5) {
            d.on = d.o.visible = false;
            hiere(0.1, 1, 0);
          } else if (d.x > 7.2) {
            d.on = d.o.visible = false;
            fx.burst('sparks', V(7, d.y, d.z), null, 0.3);
          }
        }

        // cobras: dos soplan mientras las otras toman aire
        const T = 3.3;

        for (const c of COBRA) {
          const k = ((t + c.ph * (T / 2)) % T) / T;
          const sopla = !quieto && k > 0.52 && k < 0.88;
          const avisa = !quieto && k > 0.26 && k <= 0.52;
          c.m.material.opacity = sopla ? 0.55 : avisa ? (k - 0.26) * 1.9 : 0.02;
          c.dado -= dt;

          if (sopla && !c.on) {
            sfx('geyser', V(c.x, 1, c.z), { vol: 0.7 });
          }

          c.on = sopla;

          if (!sopla) {
            continue;
          }

          if ((c.sopla -= dt) <= 0) {
            c.sopla = 0.2;
            fx.cone(V(c.x + c.s * 0.8, 0.1, c.z), V(c.s, 0, 0), { element: 'fuego', len: 9.6 });
          }

          if (
            c.dado <= 0 &&
            Math.abs(P.pos.z - c.z) < 0.95 &&
            (P.pos.x - c.x) * c.s > 0.4 &&
            (P.pos.x - c.x) * c.s < 11.2
          ) {
            c.dado = 0.55;
            hiere(0.13, c.s, 0);
          }
        }

        // la bola rueda hacia ti por uno de tres carriles
        bt -= dt;
        bdado -= dt;

        if (quieto) {
          bola.visible = false;
          pista.forEach((m) => (m.material.opacity = 0));
          return;
        }

        if (bz <= 0 || bz > 1) {
          if (bt <= 0) {
            bz = 0.0001;
            bt = 1.05;
            const cerca = CARRIL.map((x, i) => [Math.abs(x - P.pos.x), i]).sort(
              (a, b) => a[0] - b[0],
            )[0][1];
            ruta = Math.random() < 0.62 ? cerca : (Math.random() * 3) | 0;
            sfx('quake', V(CARRIL[ruta], 0, -18), { vol: 0.55, pitch: 1.3 });
          }
        }

        const rueda = bt <= 0 && bz > 0 && bz <= 1;
        pista.forEach((m, i) => {
          const on = i === ruta && bz > 0 && bz <= 1;
          m.material.opacity +=
            ((on ? 0.34 + 0.16 * Math.sin(t * 16) : 0.02) - m.material.opacity) *
            Math.min(1, dt * 12);
        });
        bola.visible = rueda;

        if (rueda) {
          bz += dt / 1.75;
          const z = -18.6 + bz * 14.6;
          bola.position.set(CARRIL[ruta], RADIO, z);
          bola.rotation.x += (dt / 1.75) * 14.6 * (1 / RADIO);
          shake(0.06);

          if (Math.random() < dt * 22) {
            fx.burst('dust', V(CARRIL[ruta], 0.1, z - 1), null, 0.8);
          }

          if (bdado <= 0 && Math.hypot(P.pos.x - CARRIL[ruta], P.pos.z - z) < RADIO * 0.94) {
            bdado = 1.2;
            hiere(0.34, P.pos.x - CARRIL[ruta], 2);
            shake(0.5);
          }

          if (bz > 1) {
            const p = V(CARRIL[ruta], 0.1, z);
            fx.burst('stone', p, null, 2);
            fx.burst('dust', p, null, 1.6);
            fx.decal('crack', p, 3);
            sfx('slam_huge', p, { vol: 0.7 });
            bola.visible = false;
            bt = 1.15;
            bz = 2;
          }
        }
      },
    });
  }

  // ───────────── LAS DOCE PUERTAS: muros de fuego con un paso que se mueve, ojos que barren con luz y losas que se hunden
  {
    const g = grupo('puertas');
    setSeed(4501);
    const HUECO = 1.35;
    const llama = (w) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, 1.9, 1, 1).translate(0, 0.95, 0),
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          side: 2,
          blending: THREE.AdditiveBlending,
          uniforms: { uT: { value: 0 }, uW: { value: w }, uK: { value: 1 } },
          vertexShader:
            'varying vec2 v;uniform float uW;void main(){v=vec2(position.x,uv.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
          fragmentShader: `varying vec2 v;uniform float uT,uK;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);return mix(mix(h(i),h(i+vec2(1,0)),q.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),q.x),q.y);}
void main(){float a=n(vec2(v.x*1.8,v.y*2.6-uT*2.4))*.6+n(vec2(v.x*4.6,v.y*5.4-uT*4.1))*.4;
float f=smoothstep(.12,.7,a+.55-v.y*1.05);gl_FragColor=vec4(mix(vec3(.9,.16,.02),vec3(1.6,1.,.4),f*f)*f*uK,1.);}`,
        }),
      );
      m.frustumCulled = false;
      return m;
    };
    const MURO = [15.2, 12.2, 9.2].map((z, i) => {
      const a = add(g, llama(13.6));
      const b = add(g, llama(13.6));
      a.position.z = b.position.z = z;
      const s = new THREE.Mesh(flat(14, 0.7), glowM(ROJO, 0.7));
      s.position.set(0, 0.05, z);
      add(g, s);
      bolsa(add(g, new THREE.Group()), (q) => {
        for (const x of [-6.9, 6.9]) {
          q.add('wall', block(0.7, 2.4, 0.9, { b: 0.05, amp: 0.02 }), xf(x, 1.2, z), {
            tint: [1.7, 1.25, 0.8],
          });
        }
      });
      return { a, b, s, z, v: 0.85 + i * 0.22, ph: i * 2.1, dado: 0 };
    });

    // dos ojos sobre pedestal; cada uno gira dos haces
    const OJO = [
      [-2.6, 3.4, 1],
      [2.6, -2.2, -1],
    ].map(([x, z, s]) => {
      bolsa(add(g, new THREE.Group()), (q) => {
        q.add('wall', new THREE.CylinderGeometry(0.42, 0.6, 1.5, 12), xf(x, 0.75, z), {
          tint: [1.7, 1.25, 0.8],
        });
        q.add('iron', new THREE.TorusGeometry(0.42, 0.07, 8, 28), xf(x, 1.95, z, 0.6), {
          tint: [2.3, 1.5, 0.5],
          grime: false,
        });
      });
      const o = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 12), glowM(FILO, 2.4));
      o.position.set(x, 1.95, z);
      add(g, o);
      const r = new THREE.Group();
      r.position.set(x, 0.55, z);
      add(g, r);

      for (const e of [0, Math.PI]) {
        const m = new THREE.Mesh(
          new THREE.BoxGeometry(0.16, 0.16, 7.4).translate(0, 0, 3.7),
          glowM(FILO, 2.2),
        );
        m.rotation.y = e;
        r.add(m);
        const f = new THREE.Mesh(flat(0.9, 7.4).translate(0, -0.49, 3.7), glowM(ROJO, 0.6));
        f.rotation.y = e;
        r.add(f);
      }

      return { x, z, s, r, dado: 0, c: { x, z, r: 0.6, h: 1.5 } };
    });

    // losas: cuatro columnas y seis filas; las que se encienden se hunden
    const LOSA = [];

    for (let f = 0; f < 6; f++) {
      for (let c = 0; c < 4; c++) {
        const x = (c - 1.5) * 3.2;
        const z = -7.2 - f * 1.9;
        const m = new THREE.Mesh(flat(3, 1.74), glowM(ROJO, 0.9));
        m.position.set(x, 0.05, z);
        add(g, m);
        const p = new THREE.Mesh(
          flat(2.9, 1.64),
          new THREE.MeshBasicMaterial({ color: 0x050203, transparent: true, opacity: 0 }),
        );
        p.position.set(x, 0.045, z);
        add(g, p);
        LOSA.push({ m, p, x, z, f, c, mal: false, dado: 0 });
      }
    }

    let vuelta = -1;

    DT.puertas = corredor(g, {
      meta: -19.4,
      medio: -5,
      falta: () => Math.max(0, Math.round(P.pos.z + 19.4)),
      start() {
        vuelta = -1;
        OJO.forEach((o) => colAdd(o.c));
      },
      end() {
        OJO.forEach((o) => colDel(o.c));
      },
      update(dt, t, quieto) {
        for (const q of MURO) {
          const x = Math.sin(t * q.v + q.ph) * 4.3;
          const k = quieto ? 0 : 1;

          for (const [m, w, cx] of [
            [q.a, x - HUECO + 6.8, (x - HUECO - 6.8) / 2],
            [q.b, 6.8 - x - HUECO, (x + HUECO + 6.8) / 2],
          ]) {
            m.scale.x = Math.max(0.01, w / 13.6);
            m.position.x = cx;
            m.material.uniforms.uT.value = t;
            m.material.uniforms.uK.value +=
              (k - m.material.uniforms.uK.value) * Math.min(1, dt * 3);
          }

          q.s.material.opacity = quieto ? 0 : 0.22;
          q.dado -= dt;

          if (
            !quieto &&
            q.dado <= 0 &&
            Math.abs(P.pos.z - q.z) < 0.5 &&
            Math.abs(P.pos.x - x) > HUECO - 0.1
          ) {
            q.dado = 0.8;
            hiere(0.2, 0, 1);
            fx.burst('embers', V(P.pos.x, 1, q.z), null, 1.4);
            sfx('explosion', P.pos, { vol: 0.4, pitch: 1.4 });
          }
        }

        for (const o of OJO) {
          o.r.visible = !quieto;
          o.r.rotation.y += dt * o.s * 1.25;
          o.dado -= dt;

          if (quieto || o.dado > 0) {
            continue;
          }

          const dx = P.pos.x - o.x;
          const dz = P.pos.z - o.z;
          const d = Math.hypot(dx, dz);
          const a = Math.atan2(dx, dz) - o.r.rotation.y;
          const lado = Math.abs(Math.sin(a)) * d;

          if (d < 7.4 && lado < 0.42) {
            o.dado = 0.7;
            hiere(0.17, dx / d, dz / d);
            sfx('zap', P.pos, { vol: 0.6 });
          }
        }

        const paso = 1.75;
        const n = Math.floor(t / paso);
        const k = (t % paso) / paso;

        if (n !== vuelta) {
          vuelta = n;
          // siempre queda un camino: una columna segura que serpentea
          let c = (Math.random() * 4) | 0;

          for (let f = 0; f < 6; f++) {
            for (const q of LOSA) {
              if (q.f === f) {
                q.mal = q.c !== c && Math.random() < 0.72;
              }
            }

            c = Math.max(0, Math.min(3, c + ((Math.random() * 3) | 0) - 1));
          }
        }

        for (const q of LOSA) {
          const avisa = q.mal && !quieto;
          const cae = avisa && k > 0.6;
          q.m.material.opacity = avisa ? (cae ? 0.1 : 0.15 + k * 1.1) : 0.02;
          q.p.material.opacity += ((cae ? 0.94 : 0) - q.p.material.opacity) * Math.min(1, dt * 20);
          q.dado -= dt;

          if (
            cae &&
            k < 0.95 &&
            q.dado <= 0 &&
            Math.abs(P.pos.x - q.x) < 1.45 &&
            Math.abs(P.pos.z - q.z) < 0.85
          ) {
            q.dado = 1;
            hiere(0.2, 0, 1);
            fx.burst('dust', P.pos, null, 1.6);
            sfx('rocks', P.pos, { vol: 0.7 });
          }
        }
      },
    });
  }

  return DT;
}
