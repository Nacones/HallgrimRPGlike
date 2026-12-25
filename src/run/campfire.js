// Lo que hace que la partida pese: los cinco compañeros junto al fuego, los frascos con su recuerdo, las nueve piedras de Ebbe y el oro que se queda donde caes.
import * as THREE from 'three';
import { game } from '../core/state.js';
import { JUNTO, QUIEN, PIEDRAS } from '../story/dialogues.js';

const TAU = Math.PI * 2;
const H = ['guerrero', 'cazador', 'sacerdote', 'brujo', 'picaro', 'mago'];
const SITIO = { umbral: [4.4, 5.2, 2.5], antesala: [-3.4, 4.0, 2.35] };

export function createFuego(X, R) {
  const { P, V, scene, fx, sfx, room, getCls, toScreen, ui } = X;
  const F = X.fighters;
  const g = new THREE.Group();
  g.name = 'fuego';
  scene.add(g);
  const glow = (c, k = 1) =>
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(c).multiplyScalar(k),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: 2,
    });

  const add = (o) => {
    g.add(o);
    o.visible = false;
    return o;
  };

  // frasco: vidrio oscuro con una luz dentro
  const fr = add(new THREE.Group());
  const vid = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        [0.02, 0],
        [0.24, 0.02],
        [0.33, 0.18],
        [0.34, 0.42],
        [0.22, 0.62],
        [0.1, 0.7],
        [0.1, 0.84],
        [0.14, 0.88],
      ].map((p) => new THREE.Vector2(...p)),
      14,
    ),
    new THREE.MeshStandardMaterial({
      color: 0x4a3a78,
      roughness: 0.15,
      metalness: 0.2,
      transparent: true,
      opacity: 0.72,
      emissive: 0x3a1f88,
      emissiveIntensity: 0.7,
    }),
  );
  const alma = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 1), glow(0xb48cff, 2.4));
  const aro = new THREE.Mesh(
    new THREE.RingGeometry(0.8, 0.9, 40).rotateX(-Math.PI / 2),
    glow(0xb48cff, 0.8),
  );
  vid.castShadow = true;
  alma.position.y = 0.36;
  aro.position.y = 0.05;
  fr.add(vid, alma, aro);
  const pi = add(new THREE.Group());
  const can = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 9, 7).scale(1, 0.62, 0.8),
    new THREE.MeshStandardMaterial({
      color: 0xcfc4ac,
      roughness: 0.8,
      emissive: 0xffc46a,
      emissiveIntensity: 0.25,
    }),
  );
  const des = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), glow(0xffd890, 0.9));
  can.position.y = 0.1;
  des.position.y = 0.24;
  pi.add(can, des);
  const hu = add(new THREE.Group());
  const h1 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.26, 1), glow(0xffc65a, 2));
  const h2 = new THREE.Mesh(
    new THREE.RingGeometry(0.6, 0.7, 36).rotateX(-Math.PI / 2),
    glow(0xffc65a, 0.9),
  );
  h1.position.y = 1.1;
  h2.position.y = 0.05;
  hu.add(h1, h2);
  let sent = [];
  let n = 0;
  let vk = 0;
  const dicho = {};
  const asalto = { f: null, t: 0, cd: 0 };
  const libre = (x, z, r) => !room.colliders.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + r);
  const dist = (o) => Math.hypot(P.pos.x - o.x, P.pos.z - o.z);

  const suelta = () => {
    for (const s of sent) {
      F[s.id].lookAt = null;
      F[s.id].setShadow(true);

      if (s.id !== getCls()) {
        F[s.id].setVisible(false);
      }
    }

    sent = [];

    if (asalto.f) {
      if (asalto.id !== getCls()) {
        asalto.f.setVisible(false);
      }

      asalto.f = null;
    }
  };

  const api = {
    frasco: null,
    piedra: null,
    suelta,
    entra(id, d) {
      suelta();
      fr.visible = pi.visible = hu.visible = false;
      api.frasco = api.piedra = null;
      const s = SITIO[id];

      if (s) {
        let k = 0;

        for (const h of H) {
          const i = k++;

          if (h === getCls()) {
            continue;
          }

          const a = (i / 7) * TAU + 0.3;
          const x = s[0] + Math.cos(a) * s[2];
          const z = s[1] + Math.sin(a) * s[2];
          const f = F[h];
          f.reset();
          f.setVisible(true, 1024);
          f.setShadow(game.quality === 'alta' || game.quality === 'ultra');
          f.root.position.set(x, 0, z);
          f.root.rotation.y = Math.atan2(s[0] - x, s[1] - z);
          f.loco.vx = f.loco.vz = 0;

          for (let j = 0; j < 3; j++) {
            f.update(0.03 + i * 0.11, 0.03);
          }

          sent.push({ id: h, x, z, ry: f.root.rotation.y, f });
          room.colliders.push({ x, z, r: 0.42 });
        }
      }

      if (d.waves || id === 'fosa') {
        const c = [
          [-1, -1],
          [1, 1],
          [-1, 1],
          [1, -1],
        ];
        const q = d.at[1] % 4;

        for (let i = 0; i < 4 && !api.piedra; i++) {
          for (let j = 0; j < 6; j++) {
            const [a, b] = c[(q + i) % 4];
            const x = a * (d.hx - 1.3 - j * 0.45);
            const z = b * (d.hz - 1.3 - (j % 3) * 0.5);

            if (!libre(x, z, 0.5)) {
              continue;
            }

            api.piedra = { x, z };
            break;
          }
        }

        if (api.piedra && !R.piedras[id]) {
          pi.position.set(api.piedra.x, 0, api.piedra.z);
          pi.visible = true;
        } else {
          api.piedra = null;
        }
      }

      const q = R.huella;

      if (q && q.id === id) {
        hu.position.set(q.x, 0, q.z);
        hu.visible = true;
      }
    },
    pon(q) {
      let x = 0;
      let z = 1;

      for (let i = 0; i < 30 && !libre(x, z, 0.9); i++) {
        const a = i * 1.1;
        x = Math.cos(a) * (1 + i * 0.25);
        z = Math.sin(a) * (1 + i * 0.25);
      }

      api.frasco = { ...q, x, z };
      fr.position.set(x, 0, z);
      fr.visible = true;
      fx.ring(V(x, 0.06, z), { color: 0xb48cff, r0: 0.3, r1: 3, dur: 0.9 });
      sfx('rune', V(x, 0, z), { pitch: 0.6 });
    },
    quitaFrasco() {
      api.frasco = null;
      fr.visible = false;
    },
    cerca() {
      if (api.frasco && dist(api.frasco) < 1.7) {
        return {
          p: V(api.frasco.x, 1.5, api.frasco.z),
          l: 'Tomar el frasco',
          f: () => X.panels.frasco(api.frasco),
        };
      }

      if (api.piedra && dist(api.piedra) < 1.5) {
        return {
          p: V(api.piedra.x, 0.9, api.piedra.z),
          l: 'Recoger la piedra',
          f: () => {
            const nombre = PIEDRAS[Object.keys(R.piedras).length] || PIEDRAS[8];
            R.piedras[R.id] = nombre;
            api.piedra = null;
            pi.visible = false;
            sfx('rune', P.pos, { pitch: 1.5, vol: 0.6 });
            ui.cine.note(
              nombre,
              `Un nombre de oveja, rayado en una piedra. ${Object.keys(R.piedras).length} de nueve`,
            );
            R.guardar();
          },
        };
      }

      let b = null;
      let bd = 1.7;

      for (const s of sent) {
        const d = dist(s);

        if (d < bd) {
          bd = d;
          b = s;
        }
      }

      if (b) {
        return {
          p: V(b.x, 2.35, b.z),
          l: 'Hablar con ' + QUIEN[b.id],
          f: () => api.habla(b),
        };
      }

      return null;
    },
    habla(s) {
      const L = JUNTO[s.id];
      const a = R.id === 'antesala';
      const k = s.id + R.id;
      const i = (dicho[k] = (dicho[k] ?? -1) + 1);
      const t = R.bebi.includes(s.id)
        ? L.o
        : a && R.vinc.includes(s.id) && i % 3 === 0
          ? L.v
          : L[a ? 'a' : 'u'][i % 2];
      ui.cine.habla(QUIEN[s.id], t);
      s.f.lookAt = P.pos;
      s.mira = 7;
      sfx('ui_click');
    },
    /** los que aún te recuerdan golpean contigo cuando combinas elementos */
    vinculo(e) {
      if (!R.vinc.length || asalto.cd > 0 || asalto.f || !e || e.dead) {
        return;
      }

      const id = R.vinc[vk++ % R.vinc.length];
      const f = F[id];

      if (!f || id === getCls()) {
        return;
      }

      const a0 = Math.atan2(P.pos.x - e.pos.x, P.pos.z - e.pos.z);
      const lado = Math.sin(a0 + 1.6) + Math.cos(a0 + 1.6) > 0 ? 1.6 : -1.6;
      const a = a0 + lado;
      const r = (e.radius || 0.5) + 1.2;
      f.reset();
      f.root.position.set(e.pos.x + Math.sin(a) * r, 0, e.pos.z + Math.cos(a) * r);
      f.root.rotation.y = a + Math.PI;
      f.loco.vx = f.loco.vz = 0;
      f.setVisible(true, 1024);
      f.setAlpha(0.8);
      f.play('heavy', { speed: 1.35 });
      f.flash(0xb79bff, 1);
      Object.assign(asalto, { f, id, e, t: 0, hit: false, cd: 9 });
      fx.swap?.(f.root.position.clone().setY(0.05), 0xb79bff);
      sfx('swap', e.pos, { vol: 0.5, pitch: 1.3 });
      const s = toScreen(V(f.root.position.x, 2.3, f.root.position.z));
      ui.damage(s.x, s.y, QUIEN[id], 'parry');
    },
    update(dt, t) {
      n++;
      asalto.cd -= dt;
      const A = asalto;

      if (A.f) {
        A.t += dt;
        A.f.flash(0x7a48ff, 0.62);
        A.f.update(dt, dt);

        if (!A.hit && A.t > 0.42) {
          A.hit = true;

          if (!A.e.dead) {
            X.hurt(A.e, 42 + R.lvl * 7, {
              el: null,
              noReact: true,
              heavy: true,
              shared: true,
              stagger: 0.6,
            });
          }

          fx.slam?.(V(A.e.pos.x, 0.05, A.e.pos.z), {
            element: 'sombra',
            r: 1.8,
          });
        }

        if (A.t > 0.95) {
          A.f.setAlpha(1);

          if (A.id !== getCls()) {
            A.f.setVisible(false);
          }

          A.f = null;
        }
      }

      if (sent.length) {
        for (let j = 0; j < sent.length; j++) {
          const s = sent[j];

          if ((j + n) % 2) {
            continue;
          }

          s.f.update(dt * 2, dt * 2);

          if (s.mira > 0 && (s.mira -= dt * 2) <= 0) {
            s.f.lookAt = null;
          }
        }
      }

      if (fr.visible) {
        alma.scale.setScalar(1 + 0.2 * Math.sin(t * 3));
        alma.rotation.y = t;
        aro.scale.setScalar(1 + 0.06 * Math.sin(t * 2.2));
      }

      if (pi.visible) {
        des.quaternion.copy(X.ctx.camera.quaternion);
        const k = Math.max(0, Math.sin(t * 1.7)) ** 6;
        des.scale.setScalar(0.2 + k);
        des.rotateZ(t);
      }

      if (hu.visible) {
        h1.position.y = 1.1 + 0.1 * Math.sin(t * 2.4);
        h1.rotation.y = t;

        if (Math.hypot(P.pos.x - hu.position.x, P.pos.z - hu.position.z) < 1.3 && P.alive) {
          hu.visible = false;
          const o = R.huella?.oro || 0;
          R.huella = null;
          R.gain(0, o);
          ui.toast(`Recuperas ${o} de oro de donde caíste`);
          sfx('fury_max', P.pos, { vol: 0.6 });
        }
      }
    },
    ver(v) {
      fr.visible = pi.visible = hu.visible = v;
    },
  };
  return api;
}
