// Lo que los guardianes ponen en la sala: esferas, quistes, cubos, estatuas, islas y agua.
import * as THREE from 'three';
import { CAUSTIC, MIRROR, WU } from '../../world/water-light.js';
import { piece } from '../../world/egypt-pieces.js';

const STONE = 0xb08a58;

/** relieves dibujados una sola vez: grano de piedra, columnas de signos y venas */
const reliefs = {};

function relief(kind) {
  if (reliefs[kind]) {
    return reliefs[kind];
  }

  const N = 512;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const x = c.getContext('2d');
  let seed = 7;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  x.fillStyle = kind === 'venas' ? '#000' : '#a8a8a8';
  x.fillRect(0, 0, N, N);

  if (kind !== 'venas') {
    for (let i = 0; i < 5200; i++) {
      const g = 110 + r() * 120;
      x.fillStyle = `rgba(${g},${g},${g},.35)`;
      const s = 1 + r() * r() * 9;
      x.fillRect(r() * N, r() * N, s, s);
    }

    // grietas y desconchones
    x.strokeStyle = '#4a4a4a';

    for (let i = 0; i < 16; i++) {
      let a = r() * N;
      let b = r() * N;
      let w = r() * 6.28;
      x.lineWidth = 1 + r() * 1.6;
      x.beginPath();
      x.moveTo(a, b);

      for (let j = 0; j < 9; j++) {
        w += (r() - 0.5) * 1.3;
        a += Math.cos(w) * 22;
        b += Math.sin(w) * 22;
        x.lineTo(a, b);
      }

      x.stroke();
    }
  }

  if (kind === 'signos') {
    // cuatro caras, una columna de signos en cada una
    x.strokeStyle = x.fillStyle = '#383838';
    x.lineWidth = 5;

    for (let f = 0; f < 4; f++) {
      const o = (f + 0.5) * (N / 4);
      x.strokeRect(o - 30, 14, 60, N - 28);

      for (let i = 0; i < 8; i++) {
        const y = 50 + i * 58;
        const q = Math.floor(r() * 6);
        x.beginPath();

        if (q === 0) {
          x.arc(o, y, 14, 0, 7);
        } else if (q === 1) {
          x.moveTo(o - 18, y + 12);
          x.lineTo(o, y - 14);
          x.lineTo(o + 18, y + 12);
          x.closePath();
        } else if (q === 2) {
          for (let k = 0; k < 3; k++) {
            x.moveTo(o - 18, y - 10 + k * 10);
            x.bezierCurveTo(o - 6, y - 20 + k * 10, o + 6, y + k * 10, o + 18, y - 10 + k * 10);
          }
        } else if (q === 3) {
          x.moveTo(o, y - 2);
          x.lineTo(o, y + 18);
          x.moveTo(o - 12, y + 2);
          x.lineTo(o + 12, y + 2);
          x.moveTo(o + 7, y - 9);
          x.arc(o, y - 9, 7, 0, 7);
        } else if (q === 4) {
          x.ellipse(o, y, 18, 9, 0, 0, 7);
          x.moveTo(o + 4, y);
          x.arc(o, y, 4, 0, 7);
        } else {
          x.moveTo(o - 14, y + 14);
          x.lineTo(o - 14, y - 12);
          x.lineTo(o + 14, y - 12);
          x.lineTo(o + 14, y);
        }

        x.stroke();
      }
    }
  }

  if (kind === 'venas') {
    const rama = (a, b, w, l, n) => {
      x.lineWidth = w;
      x.strokeStyle = `rgba(255,255,255,${0.35 + w * 0.12})`;
      x.beginPath();
      x.moveTo(a, b);
      let q = l;

      for (let j = 0; j < 7; j++) {
        q += (r() - 0.5) * 0.9;
        a += Math.cos(q) * 17;
        b += Math.sin(q) * 17;
        x.lineTo(a, b);

        if (n && r() < 0.42) {
          rama(a, b, w * 0.6, q + (r() < 0.5 ? 0.8 : -0.8), n - 1);
          x.lineWidth = w;
          x.beginPath();
          x.moveTo(a, b);
        }
      }

      x.stroke();
    };

    for (let i = 0; i < 26; i++) {
      rama(r() * N, r() * N, 5, r() * 6.28, 2);
    }
  }

  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return (reliefs[kind] = t);
}

const std = (o) =>
  new THREE.MeshStandardMaterial({
    roughness: 0.85,
    metalness: 0,
    bumpMap: relief('piedra'),
    bumpScale: 2.2,
    ...o,
  });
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
    std({ color: 0x9a7a50, map: relief('signos'), bumpMap: relief('signos'), bumpScale: 5 }),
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
  // piel mate y oscura; lo que brilla son las venas
  const m = std({
    color: 0x3a1c40,
    roughness: 0.38,
    emissive: color,
    emissiveMap: relief('venas'),
    emissiveIntensity: 0.55,
    bumpMap: relief('venas'),
    bumpScale: 6,
  });
  const silk = std({ color: 0x8d7f92, roughness: 0.95 });

  for (let i = 0; i < 8; i++) {
    const r = i ? 0.2 + (i % 3) * 0.07 : 0.52;
    const a = (i / 7) * Math.PI * 2;
    const s = new THREE.SphereGeometry(r, 22, 16);
    const P = s.attributes.position;

    // bultos irregulares, afilados hacia arriba como un huevo
    for (let k = 0; k < P.count; k++) {
      const [x, y, z] = [P.getX(k), P.getY(k), P.getZ(k)];
      const w =
        1 + 0.07 * Math.sin(x * 11 + i * 2) * Math.cos(z * 9 - i) + 0.05 * Math.sin(y * 13 + i);
      const n = 1 - 0.22 * Math.max(0, y / r);
      P.setXYZ(k, x * w * n, y * 1.35 * w, z * w * n);
    }

    s.computeVertexNormals();
    const q = mesh(s, m);
    q.rotation.set(i ? Math.sin(a) * 0.35 : 0, a, i ? -Math.cos(a) * 0.35 : 0);
    q.position.set(i ? Math.cos(a) * 0.52 : 0, r * 0.95, i ? Math.sin(a) * 0.52 : 0);
    g.add(q);

    // hebras que lo atan al suelo
    if (i) {
      const h = mesh(new THREE.CylinderGeometry(0.012, 0.03, 0.75, 5), silk);
      h.position.set(Math.cos(a + 0.4) * 0.82, 0.24, Math.sin(a + 0.4) * 0.82);
      h.rotation.set(Math.sin(a + 0.4) * -0.95, 0, Math.cos(a + 0.4) * 0.95);
      g.add(h);
    }
  }

  g.userData.tick = (dt, t) => {
    m.emissiveIntensity = 1.5 + 0.9 * Math.sin(t * 3);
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

/** sello del suelo: losa oscura, aro y una figura que se enciende con `set(0..1)` */
export function seal(color, form, r = 1.8) {
  const g = new THREE.Group();
  const base = mesh(new THREE.CylinderGeometry(r, r * 1.06, 0.1, 40), std({ color: 0x2a2430 }));
  base.position.y = 0.05;
  const S = new THREE.Shape();
  const n = { triangulo: 3, cuadrado: 4, circulo: 28, estrella: 10 }[form];

  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2 + (n === 4 ? Math.PI / 4 : 0);
    const q = r * 0.56 * (form === 'estrella' && i % 2 ? 0.45 : 1);
    S[i ? 'lineTo' : 'moveTo'](Math.sin(a) * q, Math.cos(a) * q);
  }

  const fig = mesh(new THREE.ShapeGeometry(S).rotateX(-Math.PI / 2), glow(color, 0.5), false);
  const ring = mesh(
    new THREE.RingGeometry(r * 0.84, r * 0.96, 48).rotateX(-Math.PI / 2),
    glow(color, 0.5),
    false,
  );
  fig.position.y = ring.position.y = 0.12;
  fig.renderOrder = ring.renderOrder = 2;
  g.add(base, fig, ring);
  g.userData.set = (k) => {
    fig.material.opacity = 0.34 + 0.66 * k;
    ring.material.opacity = 0.3 + 0.7 * k;
    fig.scale.setScalar(1 + 0.22 * k);
  };
  return g;
}

/** hueco a otro sitio: centro negro, brazos que caen girando y un borde que quema. Mide un metro de radio */
export function portal(rim = 0x7a5cff, deep = 0x2f6b3a) {
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uT: { value: 0 },
      uA: { value: new THREE.Color(rim) },
      uB: { value: new THREE.Color(deep) },
    },
    vertexShader:
      'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 v;uniform float uT;uniform vec3 uA,uB;${NOISE}void main(){
float r=length(v),a=atan(v.y,v.x);
float w=n3(vec3(cos(a)*2.2,sin(a)*2.2,uT*.7))*.16;float R=.80+w;
if(r>1.)discard;
float s=a+log(r+.06)*3.4+uT*2.6;
float arms=n3(vec3(cos(s)*2.4,sin(s)*2.4,r*5.-uT*1.8));arms=pow(arms,2.2)*smoothstep(.10,.55,r);
float fine=n3(vec3(cos(s*1.0)*6.,sin(s*1.0)*6.,r*12.-uT*3.));
vec3 c=mix(uB,uA,smoothstep(.25,.8,r))*(arms*2.6+fine*fine*.5*smoothstep(.2,.7,r));
float edge=exp(-abs(r-R)*16.);c+=uA*edge*3.2+vec3(.9,.85,1.)*exp(-abs(r-R)*48.)*1.4;
float al=smoothstep(R+.10,R-.01,r)+edge*.9;
gl_FragColor=vec4(c,clamp(al,0.,1.));
#include <colorspace_fragment>
}`,
  });
  const q = mesh(new THREE.PlaneGeometry(2, 2), m, false);
  q.renderOrder = 4;
  q.frustumCulled = false;
  q.userData.tick = (dt) => {
    m.uniforms.uT.value += dt;
  };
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
    seal(0xffffff, 'circulo', 0.1),
    portal(),
  );
  g.position.y = -40;
  return g;
}
