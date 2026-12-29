// Las tres puertas: están en el muro desde que se entra, cerradas. Al dejar la sala en paz suben las rejas y cada una enseña su premio.
import * as THREE from 'three';
import { ROOMS } from '../world/dungeon-rooms.js';
import { PRIZES, RISKS } from './paths.js';
import { PRIZE_ART } from '../ui/door-art.js';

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

export function createDoors(X, { cross, layer, stage }) {
  const { P, V, scene, fx, sfx, shake, toScreen } = X;
  const root = new THREE.Group();
  root.name = 'puertas';
  root.visible = false;
  scene.add(root);

  // el velo que llena el vano cuando sube la reja, con el color de lo que paga
  const veilAt = () => {
    const g = new THREE.Group();
    const m = veil(0xffffff);
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(2, 3.45), m);
    plane.position.y = 1.7;
    g.add(plane);
    const disc = new THREE.CircleGeometry(2.1, 32).rotateX(-Math.PI / 2);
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
    glow.position.set(0, 0.07, 1.5);
    g.add(glow);
    root.add(g);
    const tag = document.createElement('div');
    tag.className = 'pt';
    tag.hidden = true;
    layer.append(tag);
    return { g, m, plane, glow, tag, k: 0, gate: null };
  };

  const A = [0, 1, 2].map(veilAt);
  let list = [];
  let near = -1;
  let gone = false;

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
      return list.map((o, i) => ({ ...o, x: A[i].gate.pos.x, z: A[i].gate.pos.z }));
    },
    /** abre las tres rejas del muro. `ahead(to)`: premios que hay detrás de la puerta siguiente */
    rise(doors, ahead) {
      list = doors;
      beyond = ahead;
      told = null;
      gone = false;
      root.visible = true;

      list.forEach((o, i) => {
        const a = A[i];
        const q = stage().gates[`p${i}`];
        const color = PRIZES[o.prize].color;
        a.gate = q;
        a.k = 0;
        // el velo queda detrás de la reja, dentro del grueso del muro
        a.g.position.set(q.pos.x, 0, q.pos.z);
        a.g.rotation.y = q.s === 'n' ? 0 : Math.PI / 2;
        a.g.translateZ(-1.65);
        a.plane.scale.x = q.w;
        a.m.uniforms.uC.value.setHex(color);
        a.glow.material.color.setHex(color);
        write(o, i);
        q.open = true;
        fx.ring?.(V(q.pos.x, 0.06, q.pos.z), { color, r0: 0.3, r1: 2.2, dur: 0.9 });
      });

      sfx('quake', V(A[1].gate.pos.x, 0, A[1].gate.pos.z), { vol: 0.7 });
      shake(0.35);
    },
    /** cambia los premios sin volver a abrir las rejas */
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
      }
    },
    /** ¿está el campeón junto a las puertas? */
    close: () => near >= 0,
    update(dt, t, quiet) {
      if (!list.length) {
        return;
      }

      near = -1;
      let nd = 3.6;

      list.forEach((_, i) => {
        const p = A[i].gate.pos;
        const q = Math.hypot(P.pos.x - p.x, P.pos.z - p.z);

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
        const p = a.gate.pos;
        const u = a.m.uniforms;
        u.uT.value = t + i * 7;
        u.uK.value += ((near === i ? 1 : 0) - u.uK.value) * Math.min(1, dt * 8);
        a.glow.material.opacity = e * (0.3 + 0.35 * u.uK.value);
        a.tag.hidden = quiet || a.k < 0.6;

        if (!a.tag.hidden) {
          const s = toScreen(V(a.g.position.x, 2.05, a.g.position.z));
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
          a.gate.k > 0.6 &&
          Math.hypot(P.pos.x - p.x, P.pos.z - p.z) < 1
        ) {
          gone = true;
          cross(o);
        }
      });
    },
    /** para compilar los materiales antes de jugar */
    ver(v) {
      root.visible = v;
    },
  };
  return api;
}
