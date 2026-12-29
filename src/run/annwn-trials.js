// Las pruebas de Annwn: el portón que solo cede al peso, los molinos y la cacería que huele a los limpios.
import * as THREE from 'three';
import { block, setSeed, xf } from '../world/room-geometry.js';
import { mud } from './mud.js';
import { camera } from '../core/engine.js';

const TAU = Math.PI * 2;
const BRONCE = [1.5, 1.05, 0.5];

export function createAnnwnTrials({ X, grupo, add, bolsa, golpe, colAdd, colDel }) {
  const { P, fx, sfx, V, shake, ui, enemies, hurt } = X;
  const DT = {};

  // ───────────── EL PORTÓN: sin peso no se mueve
  {
    const Z = -4;
    const g = grupo('porton');
    setSeed(6101);
    bolsa(add(g, new THREE.Group()), (b) => {
      for (let i = 0; i < 30; i++) {
        const x = -9.4 + i * 0.65;

        if (Math.abs(x) < 2.5) {
          continue;
        }

        const h = 2.4 + 0.5 * Math.sin(i * 2.3) + 0.3 * Math.sin(i * 5.1);
        b.add(
          'wood',
          new THREE.CylinderGeometry(0.2, 0.27, h, 8),
          xf(x, h / 2 - 0.1, Z + Math.sin(i * 1.7) * 0.08, 0, 0, Math.sin(i * 3.3) * 0.05),
          { tint: [0.85, 0.75, 0.55] },
        );
        b.add('wood', new THREE.ConeGeometry(0.2, 0.42, 8), xf(x, h + 0.08, Z), {
          tint: [1, 0.85, 0.6],
        });
      }

      for (const s of [-1, 1]) {
        b.add('wood', block(6.8, 0.2, 0.16, { b: 0.04, amp: 0.02 }), xf(s * 5.9, 1.4, Z + 0.28), {
          tint: 0.9,
        });
        b.add('wall', block(0.8, 3.5, 0.8, { b: 0.12, amp: 0.06 }), xf(s * 2.6, 1.7, Z), {
          tint: [0.95, 1.05, 0.95],
        });
      }

      b.add('wall', block(6.4, 0.7, 0.9, { b: 0.12, amp: 0.05 }), xf(0, 3.6, Z), {
        tint: [0.95, 1.05, 0.95],
      });
    });
    const hojas = [-1, 1].map((s) => {
      const o = add(g, new THREE.Group());
      bolsa(o, (b) => {
        for (let i = 0; i < 5; i++) {
          b.add(
            'wood',
            block(0.4, 2.9, 0.16, { b: 0.03, amp: 0.02 }),
            xf(-s * (0.26 + i * 0.42), 1.5, 0),
            { tint: 0.85 + (i % 2) * 0.2 },
          );
        }

        for (const y of [0.6, 2.4]) {
          b.add('iron', block(2.1, 0.16, 0.24, { b: 0.03 }), xf(-s * 1.1, y, 0), { tint: BRONCE });
        }

        for (let i = 0; i < 4; i++) {
          b.add(
            'iron',
            new THREE.SphereGeometry(0.09, 8, 6),
            xf(-s * (0.4 + i * 0.48), 1.5, 0.12),
            {
              tint: BRONCE,
            },
          );
        }
      });
      o.position.set(s * 2.2, 0, Z);
      return { o, s };
    });
    const muro = Array.from({ length: 27 }, (_, i) => ({
      x: -9.1 + i * 0.7,
      z: Z,
      r: 0.42,
      h: 2.6,
    }));
    let roto = false;
    let k = 0;
    let dicho = 0;
    let golpeT = 0;

    const pega = (p, lvl) => {
      if (roto || Math.abs(p.z - Z) > 2.4 || Math.abs(p.x) > 3.2) {
        return;
      }

      golpeT = 0.4;

      if (!lvl) {
        sfx('resist', V(0, 1, Z));
        fx.burst('stone', V(p.x, 1.2, Z + 0.3), null, 0.4);

        if (performance.now() - dicho > 2500) {
          dicho = performance.now();
          ui.toast('Ni se mueve: te falta peso. Camina por el barro y vuelve a golpear fuerte');
        }

        return;
      }

      roto = true;
      sfx('slam_huge', V(0, 1, Z));
      sfx('shatter', V(0, 1, Z));
      shake(0.8);

      for (const x of [-1.4, 0, 1.4]) {
        fx.burst('stone', V(x, 1.2, Z), null, 1.4);
        fx.burst('dust', V(x, 0.4, Z), null, 1.8);
      }

      for (const c of muro) {
        if (Math.abs(c.x) < 2.1) {
          colDel(c);
        }
      }
    };

    let listo = false;
    DT.porton = {
      g,
      hud: () =>
        roto
          ? 'Cruza al otro lado'
          : mud.lvl
            ? 'Vas cargado: dale un golpe fuerte al portón'
            : 'El portón no cede. El barro pesa: úsalo',
      start() {
        roto = listo = false;
        k = 0;
        muro.forEach(colAdd);
        mud.onHeavy = pega;
      },
      end() {
        muro.forEach(colDel);
        mud.onHeavy = null;
      },
      premio: () => true,
      update(dt, t, st) {
        golpeT = Math.max(0, golpeT - dt);

        if (st.cleared && !roto) {
          roto = listo = true;
          k = 1;
          muro.filter((c) => Math.abs(c.x) < 2.1).forEach(colDel);
        }

        k = Math.min(1, k + (roto ? dt * 1.7 : 0));
        const e = 1 - (1 - k) ** 3;

        for (const { o, s } of hojas) {
          o.rotation.y = s * e * 1.75 + Math.sin(t * 55) * golpeT * 0.03;
          o.rotation.x = -e * 0.16;
        }

        if (roto && !listo && k >= 1) {
          listo = true;
          st.paso();
        }
      },
    };
  }

  // ───────────── LOS SIETE MOLINOS: cinco giran contra el muro, dos se pasean con su charco
  {
    const g = grupo('molinos');
    setSeed(6601);
    const rueda = (R0) => (b) => {
      const P3 = Math.PI / 2;

      for (const z of [-0.42, 0.42]) {
        b.add('wood', new THREE.TorusGeometry(R0, 0.12, 7, 44), xf(0, 0, z), { tint: 0.9 });
        b.add('wood', new THREE.TorusGeometry(R0 * 0.55, 0.08, 6, 32), xf(0, 0, z), { tint: 0.8 });
      }

      b.add('wood', new THREE.CylinderGeometry(0.24, 0.24, 1.7, 12).rotateX(P3), null, { tint: 1 });
      b.add('iron', new THREE.TorusGeometry(0.27, 0.05, 6, 20), xf(0, 0, 0.6), { tint: BRONCE });

      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        const m = xf(Math.cos(a) * R0, Math.sin(a) * R0, 0, 0, 0, a);
        b.add('wood', block(0.62, 0.09, 1.05, { b: 0.02, amp: 0.02 }), m, {
          tint: 0.75 + (i % 3) * 0.15,
        });

        if (i % 2) {
          for (const z of [-0.42, 0.42]) {
            b.add(
              'wood',
              block(R0, 0.12, 0.1, { b: 0.02 }),
              xf(Math.cos(a) * R0 * 0.5, Math.sin(a) * R0 * 0.5, z, 0, 0, a),
              { tint: 0.95 },
            );
          }
        }
      }
    };
    const fijos = [
      [-9, -13.2, 0, 2.6],
      [-3.2, -13.4, 0, 2.2],
      [4.2, -13.2, 0, 2.5],
      [-14.2, -4.4, TAU / 4, 2.6],
      [-14.2, 4, TAU / 4, 2.3],
    ].map(([x, z, ry, r], i) => {
      const eje = add(g, new THREE.Group());
      eje.position.set(x, r * 0.72, z);
      eje.rotation.y = ry;
      const o = add(eje, new THREE.Group());
      bolsa(o, rueda(r));
      return { o, v: (i % 2 ? -1 : 1) * (0.5 + i * 0.07) };
    });
    // piedras de moler tumbadas que viajan dentro de su charco
    const muelas = [0, 1].map((i) => {
      const o = add(g, new THREE.Group());
      bolsa(o, (b) => {
        b.add('wall', new THREE.CylinderGeometry(1.15, 1.22, 0.5, 30), xf(0, 0.3, 0), {
          tint: [1.15, 1.15, 1],
        });
        b.add('wood', new THREE.CylinderGeometry(0.16, 0.2, 1.7, 9), xf(0, 0.9, 0), { tint: 0.9 });
        b.add('wood', block(2.7, 0.16, 0.2, { b: 0.03 }), xf(0.4, 1.35, 0), { tint: 1 });

        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * TAU;
          b.add(
            'iron',
            block(0.85, 0.05, 0.08, { b: 0.01 }),
            xf(Math.cos(a) * 0.66, 0.57, Math.sin(a) * 0.66, -a),
            {
              tint: BRONCE,
            },
          );
        }
      });
      return { o, i, x: 0, z: 0, dado: 0 };
    });
    let T = 0;
    let calma = 0;
    const donde = (i, t) => {
      const a = t * 0.34 + i * Math.PI;
      return [Math.cos(a) * 7.4, Math.sin(a) * 5.2 + 0.4];
    };
    DT.molinos = {
      g,
      hud: () => 'Las muelas arrastran el barro: apártate de ellas',
      start() {
        T = 0;
        calma = 0;
      },
      end() {},
      premio: () => true,
      update(dt, t, st) {
        calma += ((st.cleared ? 1 : 0) - calma) * Math.min(1, dt);
        T += dt * (1 - calma);

        for (const q of fijos) {
          q.o.rotation.z += dt * q.v * (1 - calma * 0.75);
        }

        for (const q of muelas) {
          const [x, z] = donde(q.i, T);
          const vx = (x - q.x) / Math.max(dt, 1e-3);
          const vz = (z - q.z) / Math.max(dt, 1e-3);
          q.x = x;
          q.z = z;
          q.o.position.set(x, 0, z);
          q.o.rotation.y -= dt * 2.6 * (1 - calma);
          const pit = mud.pits[q.i];

          if (pit) {
            pit.x = x;
            pit.z = z;
          }

          if (st.cleared) {
            continue;
          }

          const dx = P.pos.x - x;
          const dz = P.pos.z - z;
          const d = Math.hypot(dx, dz);

          // el charco te lleva con él
          if (pit && Math.hypot(vx, vz) < 12 && d < 3.1 && d > 1.4) {
            P.pos.x += vx * dt * 0.75;
            P.pos.z += vz * dt * 0.75;
          }

          q.dado -= dt;

          if (d < 1.55 && q.dado <= 0) {
            q.dado = 0.8;
            golpe(P.maxHp * 0.12, dx, dz);
            P.push.add(V(dx, 0, dz).normalize().multiplyScalar(9));
            shake(0.3);
          }

          for (const e of enemies) {
            if (!e.dead && !e.limb && !(e._mu > t) && Math.hypot(e.pos.x - x, e.pos.z - z) < 1.7) {
              e._mu = t + 0.9;
              hurt(e, 46, {
                el: null,
                dir: V(e.pos.x - x, 0, e.pos.z - z).normalize(),
                knock: 7,
                heavy: true,
                noReact: true,
                shared: true,
              });
            }
          }

          if (Math.random() < dt * 5) {
            fx.burst('dust', V(x, 0.2, z), null, 0.8);
          }
        }
      },
    };
  }

  // ───────────── LA CACERÍA: los sabuesos persiguen al ciervo blanco. Solo huelen a quien pisa seco
  {
    const g = grupo('caceria');
    const HZ = 18;
    const V0 = 15;
    let ride = null;
    let stag = null;
    let T = 0;
    let n = 0;
    let z = 0;
    let fase = 'calma';
    let tocado = false;
    let listo = false;
    let said = 0;
    let luz = null;

    const linea = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uK: { value: 0 }, uT: { value: 0 } },
        vertexShader: `varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `varying vec2 vU;uniform float uK,uT;
void main(){float a=smoothstep(1.,.0,vU.y)*smoothstep(0.,.06,vU.x)*smoothstep(1.,.94,vU.x);
float f=.55+.45*sin(vU.y*26.+uT*9.+sin(vU.x*22.)*1.4);gl_FragColor=vec4(vec3(1.,.16,.07)*a*f*uK,1.);}`,
      }),
    );
    linea.userData.keep = true;
    linea.scale.set(17.4, 1, 7);
    add(g, linea);
    luz = add(g, new THREE.PointLight(0xff4020, 0, 14, 1.6));

    DT.caceria = {
      g,
      hud: () =>
        fase === 'calma'
          ? 'Avanza de charco en charco hasta la salida'
          : mud.muddy(P.pos)
            ? 'El barro te tapa: no te muevas de aquí'
            : 'Vienen los sabuesos: métete en un charco de barro',
      start() {
        T = 0;
        n = 0;
        fase = 'calma';
        listo = tocado = false;
        // van con los moradores de Annwn: no pesan en la primera descarga
        Promise.all([
          import('../enemies/foes/annwn-beasts.js'),
          import('../enemies/gods/annwn-props.js'),
        ]).then(async ([beasts, { whiteStag }]) => {
          await beasts.loadBeasts();
          ride ??= beasts.createRide(g, 6, 15.4);

          if (!stag) {
            stag = whiteStag(0xe8f4ff);
            g.add(stag);
          }
        });
      },
      end() {
        linea.material.uniforms.uK.value = 0;
        luz.intensity = 0;
      },
      premio: () => true,
      /** para las pruebas: en qué punto va la cacería */
      get fase() {
        return fase;
      },
      update(dt, t, st) {
        T += dt;
        const u = linea.material.uniforms;
        u.uT.value = t;
        const ctx = { camera, time: t };

        if (st.cleared && fase === 'calma') {
          u.uK.value *= Math.exp(-dt * 4);
          return;
        }

        if (fase === 'calma') {
          u.uK.value *= Math.exp(-dt * 5);
          luz.intensity *= Math.exp(-dt * 5);

          if (T > Math.max(3.7, 5 - n * 0.25) && ride) {
            fase = 'cuerno';
            T = 0;
            sfx('charge_boss', V(0, 1, -HZ));

            if (said++ < 2) {
              ui.toast('Suenan los cuernos. En el barro no te huelen');
            }
          }
        } else if (fase === 'cuerno') {
          u.uK.value += (0.75 - u.uK.value) * Math.min(1, dt * 3);
          linea.position.set(0, 0.09, -HZ + 3.4);
          luz.position.set(0, 2.4, -HZ + 1.5);
          luz.intensity = 26 * u.uK.value * (0.8 + 0.2 * Math.sin(t * 17));
          shake(0.03 + T * 0.03);

          if (T > 1.9) {
            fase = 'corren';
            T = 0;
            z = -HZ - 3;
            tocado = false;
            n++;
            sfx('brute_roar', V(0, 1, -HZ));
          }
        } else {
          z += V0 * dt;
          linea.position.z = Math.min(HZ - 3.4, z + 3.6);
          u.uK.value = 0.9;
          luz.position.z = z + 1;
          luz.intensity = 26;
          shake(0.09);

          if (((T * 7) | 0) !== (((T - dt) * 7) | 0)) {
            sfx('footstep_stone', V(0, 0, z));
            fx.burst('dust', V((Math.random() - 0.5) * 15, 0.2, z - 0.6), null, 0.9);
          }

          if (!tocado && Math.abs(P.pos.z - z) < 1.1) {
            tocado = true;

            if (mud.muddy(P.pos)) {
              fx.ring(P.pos.clone().setY(0.1), { color: 0x9ad8a0, r0: 0.6, r1: 2.4, dur: 0.6 });

              if (said < 4) {
                said = 4;
                ui.toast('Pasaron de largo. Corre al siguiente charco');
              }
            } else {
              golpe(P.maxHp * 0.24, 0, 1);
              P.push.add(V(0, 0, 15));
              shake(0.6);
              sfx('jaws', P.pos);
              ui.toast('Te olieron. Espera cada pasada hundido en un charco');
            }
          }

          if (z > HZ + 7) {
            fase = 'calma';
            T = 0;
          }
        }

        const corre = fase === 'corren';
        ride?.set(z, V0, corre, dt, ctx);

        if (stag) {
          stag.visible = corre;
          stag.position.set(Math.sin(z * 0.24) * 2.2, 0, z + 5.4);
          stag.userData.run(t, 1.2);
        }

        if (!listo && !st.cleared && P.pos.z < -HZ + 2.9) {
          listo = true;
          st.paso();
        }
      },
    };
  }

  return DT;
}
