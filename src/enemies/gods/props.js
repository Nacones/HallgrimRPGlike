// Lo que los guardianes ponen en la sala: esferas, quistes, cubos, estatuas, islas y agua.
import * as THREE from 'three';
import { CAUSTIC, MIRROR, WU } from '../../world/water-light.js';
import { piece } from '../../world/egypt-pieces.js';

const STONE = 0xb08a58;
const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...o });
const glow = (color, k = 1, o = {}) =>
  new THREE.MeshBasicMaterial({
    color: new THREE.Color(color).multiplyScalar(k),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    ...o,
  });

const mesh = (g, m, shadow = true) => {
  const q = new THREE.Mesh(g, m);
  q.castShadow = q.receiveShadow = shadow;
  return q;
};

const NOISE = `float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`;

/** esfera de plasma: `color` en el borde, `core` en las vetas */
export function plasma(r, color, core = 0xfff2d0, dark = 0) {
  const m = new THREE.ShaderMaterial({
    uniforms: {
      uT: { value: 0 },
      uC: { value: new THREE.Color(color) },
      uK: { value: new THREE.Color(core) },
      uD: { value: dark },
    },
    vertexShader:
      'varying vec3 vL,vN,vW;void main(){vL=position;vec4 q=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vW=q.xyz;gl_Position=projectionMatrix*q;}',
    fragmentShader: `varying vec3 vL,vN,vW;uniform float uT,uD;uniform vec3 uC,uK;${NOISE}void main(){
vec3 p=normalize(vL);float a=n3(p*3.5+vec3(0.,-uT*.8,uT*.2)),b=n3(p*9.+vec3(uT*.5,uT*1.1,0.));
float v=pow(1.-abs(a*2.-1.),3.)+.6*pow(1.-abs(b*2.-1.),5.),f=1.-abs(dot(normalize(vN),normalize(-vW)));
vec3 c=mix(uC*(.30+a*.75)+uK*v*.75,uC*.05+uC*pow(f,2.2)*2.6+uK*v*.18,uD);gl_FragColor=vec4((c+uC*pow(f,3.)*.5)*mix(.62,1.,uD),1.);
#include <colorspace_fragment>
}`,
  });
  const q = mesh(new THREE.SphereGeometry(r, 36, 24), m, false);
  q.userData.tick = (dt) => {
    m.uniforms.uT.value += dt;
  };
  return q;
}

/** obelisco que da sombra */
export function obelisk() {
  const g = new THREE.Group();
  const base = mesh(new THREE.BoxGeometry(1.7, 0.5, 1.7), std({ color: STONE }));
  base.position.y = 0.25;
  const col = mesh(
    new THREE.CylinderGeometry(0.46, 0.68, 3.6, 4).rotateY(Math.PI / 4),
    std({ color: 0xc09a66 }),
  );
  col.position.y = 2.3;
  const tip = mesh(
    new THREE.ConeGeometry(0.47, 0.7, 4).rotateY(Math.PI / 4),
    std({ color: 0xe0a040, metalness: 1, roughness: 0.32 }),
  );
  tip.position.y = 4.45;
  g.add(base, col, tip);
  return g;
}

/** quiste de veneno: racimo de huevos translúcidos */
export function cyst(color = 0xa040ff) {
  const g = new THREE.Group();
  const m = std({
    color: 0x2a1030,
    roughness: 0.25,
    emissive: color,
    emissiveIntensity: 0.55,
  });

  for (let i = 0; i < 7; i++) {
    const r = i ? 0.26 + (i % 3) * 0.07 : 0.55;
    const a = (i / 6) * Math.PI * 2;
    const q = mesh(new THREE.SphereGeometry(r, 18, 12), m);
    q.scale.y = 1.15;
    q.position.set(i ? Math.cos(a) * 0.52 : 0, r * 0.85, i ? Math.sin(a) * 0.52 : 0);
    g.add(q);
  }

  g.userData.tick = (dt, t) => {
    m.emissiveIntensity = 0.45 + 0.25 * Math.sin(t * 3);
  };
  return g;
}

/** cubo de lapislázuli con aristas de oro */
export function cube(color = 0x3d7dff) {
  const g = new THREE.Group();
  const m = std({
    color: 0x0c2c8c,
    roughness: 0.22,
    emissive: color,
    emissiveIntensity: 0.35,
  });
  const q = mesh(new THREE.BoxGeometry(1.35, 1.35, 1.35), m);
  const e = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.38, 1.38, 1.38)),
    new THREE.LineBasicMaterial({ color: 0xffd070 }),
  );
  g.add(q, e);
  g.position.y = 1.15;
  g.userData.tick = (dt, t) => {
    g.rotation.y = t * 0.6;
    g.rotation.x = Math.sin(t * 0.7) * 0.25;
    g.position.y = 1.2 + Math.sin(t * 1.6) * 0.12;
  };
  return g;
}

/** estatua giratoria; mira hacia +Z y su frente se enciende al apuntar bien */
export function statue(name = 'guardian', s = 1.5) {
  const g = new THREE.Group();
  const spin = new THREE.Group();
  const base = mesh(new THREE.CylinderGeometry(0.95, 1.1, 0.4, 24), std({ color: 0x8a6a42 }));
  base.position.y = 0.2;
  const m = std({ color: 0xc6a06a, emissive: 0x40c8b0, emissiveIntensity: 0 });
  const q = mesh(piece(name), m);
  q.scale.setScalar(s);
  q.position.y = 0.4;
  const ray = mesh(
    new THREE.PlaneGeometry(0.32, 3.4).rotateX(-Math.PI / 2).translate(0, 0.08, 2.7),
    glow(0x40c8b0, 0.5),
    false,
  );
  spin.add(q, ray);
  g.add(base, spin);
  g.userData = { spin, m, ray };
  return g;
}

/** pilar djed de Osiris */
export function djed(color = 0x58d080) {
  const g = new THREE.Group();
  const m = std({ color: 0x3c8c58, roughness: 0.4, emissive: color, emissiveIntensity: 0.25 });
  const o = std({ color: 0xe0a040, metalness: 1, roughness: 0.35 });
  const c = mesh(new THREE.CylinderGeometry(0.17, 0.26, 1.7, 16), m);
  c.position.y = 0.85;
  g.add(c);

  for (let i = 0; i < 4; i++) {
    const q = mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.09, 20), i % 2 ? m : o);
    q.position.y = 1.15 + i * 0.18;
    g.add(q);
  }

  return g;
}

/** lanza clavada con un aro de luz */
export function spear(color = 0xff6a4a) {
  const g = new THREE.Group();
  const s = mesh(
    new THREE.CylinderGeometry(0.045, 0.045, 2.7, 8),
    std({ color: 0x3a2016, roughness: 0.6 }),
  );
  const h = mesh(
    new THREE.ConeGeometry(0.15, 0.6, 4),
    std({ color: 0xd08a40, metalness: 1, roughness: 0.3 }),
  );
  s.position.y = 1.35;
  h.position.y = 2.9;
  const r = mesh(
    new THREE.RingGeometry(0.75, 0.92, 40).rotateX(-Math.PI / 2),
    glow(color, 1.1, { side: 2 }),
    false,
  );
  r.position.y = 0.05;
  g.add(s, h, r);
  g.userData = { shaft: s, head: h, ring: r };
  return g;
}

/** isla redonda de piedra que asoma del agua */
export function island(r = 2.2) {
  const g = new THREE.Group();
  const q = mesh(new THREE.CylinderGeometry(r, r * 1.12, 0.36, 40), std({ color: 0x6e5c3e }));
  q.position.y = 0.05;
  const a = mesh(
    new THREE.RingGeometry(r * 0.82, r * 0.94, 48).rotateX(-Math.PI / 2),
    glow(0x50e0c8, 0.9),
    false,
  );
  a.position.y = 0.24;
  g.add(q, a);
  g.userData.ring = a;
  return g;
}

/** anillo inundado: agua por fuera de `uR`; crece hacia dentro */
export function water(size = 34, color = 0x0a4a48) {
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uT: { value: 0 },
      uR: { value: 40 },
      uC: { value: new THREE.Color(color) },
      uA: { value: 0.86 },
      ...WU,
    },
    vertexShader:
      'varying vec3 vP;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}',
    fragmentShader: `varying vec3 vP;uniform float uT,uR,uA;uniform vec3 uC;${NOISE}${CAUSTIC}${MIRROR}void main(){
vec2 q=vP.xz;float w=n3(vec3(q*1.1+vec2(uT*.35,-uT*.2),uT*.35)),w2=n3(vec3(q*2.7-vec2(uT*.5,uT*.3),uT*.6+7.));
float d=length(q)+(w-.5)*.9-uR;if(d<0.)discard;float foam=exp(-d*3.2),l=pow(1.-abs(w*2.-1.),9.)+.6*pow(1.-abs(w2*2.-1.),12.);
vec3 c=uC*(.55+.7*w)+vec3(.35,.75,.7)*l*.55+vec3(.75,.9,.86)*foam*.75;c+=caustic(q+w)*vec3(.05,.13,.11)*exp(-max(d,0.)*.25)+mirror(q,vec2(w-.5,w2-.5)*.05)*.55;gl_FragColor=vec4(c,min(1.,uA*smoothstep(0.,.5,d)+foam*.6));
#include <colorspace_fragment>
}`,
  });
  const q = mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), m, false);
  q.position.y = 0.09;
  q.renderOrder = 1;
  q.userData.u = m.uniforms;
  return q;
}

/** cúpula translúcida */
export function dome(r, color) {
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: 2,
    blending: THREE.AdditiveBlending,
    uniforms: { uT: { value: 0 }, uC: { value: new THREE.Color(color) }, uK: { value: 1 } },
    vertexShader:
      'varying vec3 vL,vN,vW;void main(){vL=position;vec4 q=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vW=q.xyz;gl_Position=projectionMatrix*q;}',
    fragmentShader: `varying vec3 vL,vN,vW;uniform float uT,uK;uniform vec3 uC;${NOISE}void main(){
float f=1.-abs(dot(normalize(vN),normalize(-vW)));float n=n3(vL*1.6+vec3(0.,-uT*.6,0.));
gl_FragColor=vec4(uC*(pow(f,2.4)*1.3+.10+.35*pow(1.-abs(n*2.-1.),8.))*uK,1.);
#include <colorspace_fragment>
}`,
  });
  const q = mesh(new THREE.SphereGeometry(r, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), m, false);
  q.userData = {
    u: m.uniforms,
    tick: (dt) => {
      m.uniforms.uT.value += dt;
    },
  };
  return q;
}

/** aro plano de color en el suelo */
export function disc(r0, r1, color, k = 1) {
  const q = mesh(
    new THREE.RingGeometry(r0, r1, 64).rotateX(-Math.PI / 2),
    glow(color, k, { side: 2 }),
    false,
  );
  q.position.y = 0.06;
  q.renderOrder = 2;
  return q;
}

/** Una muestra de cada objeto de las mecánicas, escondida: así su material ya está preparado cuando haga falta. */
export function samples() {
  const g = new THREE.Group();
  g.name = 'muestras_dioses';
  g.visible = false;
  g.add(
    plasma(0.1, 0xffffff),
    obelisk(),
    cyst(),
    cube(),
    statue(),
    djed(),
    spear(),
    island(),
    water(1),
    dome(0.1, 0xffffff),
    disc(0, 0.1, 0xffffff),
  );
  g.position.y = -40;
  return g;
}
