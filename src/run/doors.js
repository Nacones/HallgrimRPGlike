// Las tres puertas en el mundo: arcos de piedra que se alzan frente a la salida, cada uno con su premio dentro y su cartel encima.
import * as THREE from 'three';
import { Bag, block, setSeed, xf } from '../world/room-geometry.js';
import { ROOMS } from '../world/dungeon-rooms.js';
import { PRIZES, RISKS } from './paths.js';
import { PRIZE_ART } from '../ui/door-art.js';

const GAP = 3.3;
const DEEP = 3.9;

const veil = (color) =>
  new THREE.ShaderMaterial({
    uniforms: {
      uT: { value: 0 },
      uK: { value: 0 },
      uC: { value: new THREE.Color(color) },
    },
    vertexShader:
      'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float uT,uK;uniform vec3 uC;varying vec2 vUv;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 p=(vUv-.5)*vec2(1.5,2.3);float r=length(p),a=atan(p.y,p.x);
 float s=n(vec2(a*1.6+r*3.4-uT*.55,r*4.+uT*.35))*.6+n(vec2(a*3.2-r*5.+uT*.4,r*7.))*.4;
 vec2 e=smoothstep(vec2(0.),vec2(.16,.1),vUv)*smoothstep(vec2(0.),vec2(.16,.1),1.-vUv);
 float edge=1.-e.x*e.y,core=smoothstep(.72,.0,r);
 float v=pow(s,2.2)*1.5+core*.42+edge*.55;
 gl_FragColor=vec4(uC*v*(.75+uK*.8),clamp(.5+v*.5,0.,.94));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
    transparent: true,
    side: THREE.DoubleSide,
  });

export function createDoors(X, { cross, layer }) {
  const { P, V, scene, room, fx, sfx, shake, toScreen } = X;
  const root = new THREE.Group();
  root.name = 'puertas';
  root.visible = false;
  scene.add(root);

  const arch = (i) => {
    const g = new THREE.Group();
    const bag = Bag();
    setSeed(211 + i * 17);

    for (const s of [-1, 1]) {
      let y = 0;

      for (let k = 0; k < 4; k++) {
        const h = 0.66 - k * 0.03;
        bag.add(
          'wall',
          block(0.52 - k * 0.03, h, 0.58 - k * 0.03, { b: 0.07, amp: 0.045 }),
          xf(s * (0.98 + (k % 2) * 0.03), y + h / 2, 0, k * 0.09 * s, 0, s * 0.012 * k),
          { tint: 1.08 },
        );
        y += h - 0.02;
      }
    }

    bag.add(
      'wall',
      block(2.72, 0.44, 0.7, { b: 0.09, amp: 0.05 }),
      xf(0, 2.68, 0, 0, 0, i % 2 ? 0.022 : -0.018),
      { tint: 1.14 },
    );
    bag.add('wall', block(0.62, 0.34, 0.76, { b: 0.08, amp: 0.03 }), xf(0, 2.98, 0), { tint: 1.2 });
    bag.add('wall', block(2.5, 0.12, 0.95, { b: 0.04, amp: 0.02 }), xf(0, 0.02, 0), { tint: 0.95 });
    bag.build(g, room.mats);
    g.traverse((o) => {
      if (o.isMesh) {
        o.layers.disable(5);
        o.castShadow = o.receiveShadow = true;
        o.userData.keep = true;
      }
    });
    const m = veil(0xffffff);
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.44), m);
    plane.position.y = 1.28;
    g.add(plane);
    const disc = new THREE.CircleGeometry(1.9, 32).rotateX(-Math.PI / 2);
    // luz que se apaga hacia fuera: blanco en el centro, negro en el borde
    disc.setAttribute(
      'color',
      new THREE.BufferAttribute(
        new Float32Array(disc.attributes.position.count * 3).fill(1, 0, 3),
        3,
      ),
    );
    const glow = new THREE.Mesh(
      disc,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    glow.position.set(0, 0.07, 0.5);
    g.add(glow);
    root.add(g);
    const tag = document.createElement('div');
    tag.className = 'pt';
    tag.hidden = true;
    layer.append(tag);
    return { g, m, glow, tag, k: 0, c: [-1, 1].map(() => ({ x: 0, z: 0, r: 0.42 })) };
  };

  const A = [0, 1, 2].map(arch);
  let list = [];
  let near = -1;
  let gone = false;

  const free = (x, z, r) =>
    !room.colliders.some((c) => Math.hypot(c.x - x, c.z - z) < (c.r || 0) + r);

  /** sitio para los tres arcos: en fila frente al muro del fondo, donde no estorben */
  function place(d) {
    let best = null;

    for (let z = -d.hz + 2.2; z < -d.hz + 6.5; z += 0.4) {
      for (let x = 0; x < d.hx - GAP - 1; x += 0.4) {
        for (const s of x ? [-1, 1] : [1]) {
          const cx = x * s;
          let bad = 0;

          for (const k of [-1, 0, 1]) {
            for (const [ox, oz] of [
              [0, 0],
              [-1, 0],
              [1, 0],
              [0, 1.3],
            ]) {
              bad += free(cx + k * GAP + ox, z + oz, 0.45) ? 0 : 1;
            }
          }

          const cost = bad * 4 + x * 0.6 + (z + d.hz) * 0.5;

          if (!best || cost < best.cost) {
            best = { x: cx, z, cost };
          }
        }
      }
    }

    return best;
  }

  const css = (p) => '#' + p.color.toString(16).padStart(6, '0');

  const write = (o, i) => {
    const p = PRIZES[o.prize];
    A[i].tag.style.setProperty('--c', css(p));
    A[i].tag.innerHTML = `<i>${PRIZE_ART[o.prize]}</i><b>${o.n ? `${o.n} de oro` : p.name}</b>`;
    A[i].tag.classList.toggle('riesgo', !!o.risk);
  };

  /** la letra pequeña de la puerta que se tiene delante, siempre en el mismo sitio */
  const info = document.createElement('div');
  info.className = 'pt-info';
  info.hidden = true;
  layer.append(info);
  let told = null;
  let beyond = null;

  const tell = (o) => {
    info.hidden = !o;

    if (!o || told === o) {
      return;
    }

    told = o;
    const p = PRIZES[o.prize];
    const fork = new Set(list.map((q) => q.to)).size > 1;
    const ahead = beyond?.(o.to);
    info.style.setProperty('--c', css(p));
    info.innerHTML = `<b>${o.n ? `${o.n} de oro` : p.name}</b><p>${p.tip || 'Al dejar la sala en paz'}</p>${o.risk ? `<p class="ri">${RISKS[o.risk]}</p>` : ''}${fork ? `<p class="de">Hacia ${ROOMS[o.to].name}</p>` : ''}${ahead?.length ? `<p class="de">Y detrás: ${ahead.map((q) => PRIZE_ART[q]).join('')}</p>` : ''}`;
  };

  const api = {
    get on() {
      return list.length > 0;
    },
    get list() {
      return list.map((o, i) => ({ ...o, x: A[i].g.position.x, z: A[i].g.position.z }));
    },
    /** alza los arcos. `ahead(to)`: premios que hay detrás de la puerta siguiente */
    rise(doors, d, ahead) {
      list = doors;
      beyond = ahead;
      told = null;
      gone = false;
      const at = place(d);
      root.visible = true;

      list.forEach((o, i) => {
        const a = A[i];
        a.k = 0;
        a.g.position.set(at.x + (i - 1) * GAP, -DEEP, at.z);
        a.m.uniforms.uC.value.setHex(PRIZES[o.prize].color);
        a.glow.material.color.setHex(PRIZES[o.prize].color);
        write(o, i);
        a.c.forEach((c, k) => {
          c.x = a.g.position.x + (k ? 1 : -1) * 1.0;
          c.z = at.z;
          room.colliders.push(c);
        });
        fx.ring?.(V(a.g.position.x, 0.06, at.z), {
          color: PRIZES[o.prize].color,
          r0: 0.3,
          r1: 2.2,
          dur: 0.9,
        });
      });

      sfx('quake', V(at.x, 0, at.z), { vol: 0.7 });
      shake(0.35);
    },
    /** cambia los premios sin volver a alzar los arcos */
    swap(doors) {
      list = doors;
      told = null;
      list.forEach((o, i) => {
        A[i].m.uniforms.uC.value.setHex(PRIZES[o.prize].color);
        A[i].glow.material.color.setHex(PRIZES[o.prize].color);
        write(o, i);
      });
      sfx('rune', P.pos, { pitch: 1.3 });
    },
    clear() {
      list = [];
      near = -1;
      root.visible = false;
      tell(null);

      for (const a of A) {
        a.tag.hidden = true;
        a.c.forEach((c) => {
          const i = room.colliders.indexOf(c);

          if (i >= 0) {
            room.colliders.splice(i, 1);
          }
        });
      }
    },
    /** ¿está el campeón junto a los arcos? */
    close: () => near >= 0,
    update(dt, t, quiet) {
      if (!list.length) {
        return;
      }

      near = -1;
      let nd = 3.6;

      list.forEach((_, i) => {
        const p = A[i].g.position;
        const q = Math.hypot(P.pos.x - p.x, P.pos.z - p.z - 0.6);

        if (q < nd) {
          nd = q;
          near = i;
        }
      });

      if (near < 0) {
        tell(null);
      }

      list.forEach((o, i) => {
        const a = A[i];
        a.k = Math.min(1, a.k + dt / (0.85 + i * 0.18));
        const e = 1 - Math.pow(1 - a.k, 3);
        const p = a.g.position;
        p.y = -DEEP * (1 - e);
        const u = a.m.uniforms;
        u.uT.value = t + i * 7;
        u.uK.value += ((near === i ? 1 : 0) - u.uK.value) * Math.min(1, dt * 8);
        a.glow.material.opacity = e * (0.3 + 0.35 * u.uK.value);
        a.tag.hidden = quiet || a.k < 0.6;

        if (!a.tag.hidden) {
          const s = toScreen(V(p.x, 1.45, p.z));
          a.tag.classList.toggle('cerca', near === i);
          a.tag.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px) translate(-50%,-50%)`;
        }

        if (near === i) {
          tell(quiet ? null : o);
        }

        if (
          !gone &&
          !quiet &&
          a.k >= 1 &&
          Math.abs(P.pos.x - p.x) < 0.75 &&
          Math.abs(P.pos.z - p.z) < 0.5
        ) {
          gone = true;
          cross(o);
        }
      });
    },
    /** para compilar los materiales antes de jugar */
    ver(v) {
      root.visible = v;
      A.forEach((a) => (a.g.position.y = 0));
    },
  };
  return api;
}
