// Materiales vivos del entorno: haces de luz, lava, agua, bruma, motas. Uno de cada, compartidos por todas las salas (nada se compila al cambiar de sala).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LU } from './baked-light.js';
import { CAUSTIC, MIRROR, WU } from './water-light.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

export function stageFx(room) {
  const S = room.S;
  const uT = S.uT;
  const tN = S.tN;
  const uHero = S.uHero;
  const base = { uT, tN, uHero };
  const add = {
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  };
  const VW =
    'varying vec3 vW;varying vec2 v;varying vec3 vC;attribute vec3 aK;void main(){v=uv;vC=aK;vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}';
  const haz = new THREE.ShaderMaterial({
    name: 'haz',
    uniforms: base,
    ...add,
    side: 2,
    vertexShader: VW,
    fragmentShader: `uniform float uT;uniform sampler2D tN;varying vec3 vW;varying vec2 v;varying vec3 vC;void main(){float n=texture2D(tN,vec2(v.x*.55+vW.x*.03,v.y*.16-uT*.012)).r*texture2D(tN,vec2(v.x*1.3-uT*.006,vW.y*.05+.4)).g*3.2;float e=smoothstep(0.,.3,v.x)*smoothstep(1.,.7,v.x);float h=smoothstep(0.,.22,v.y)*smoothstep(1.,.72,v.y);gl_FragColor=vec4(vC*e*h*(.35+n),1.);}`,
  });
  const lava = new THREE.ShaderMaterial({
    name: 'lava',
    uniforms: base,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    transparent: true,
    depthWrite: false,
    vertexShader: VW,
    fragmentShader: `uniform float uT;uniform sampler2D tN;varying vec3 vW;varying vec2 v;varying vec3 vC;void main(){vec2 p=vW.xz;float a=texture2D(tN,p*.16+vec2(uT*.010,uT*.006)).r,b=texture2D(tN,p.yx*.34-vec2(uT*.017,0.)).g,edge=1.-abs(v.x*2.-1.);edge+= (texture2D(tN,p*.5).b-.5)*.7;if(edge<.06)discard;
     float c=smoothstep(.40,.62,a*.6+b*.45);float hot=smoothstep(.10,.75,edge)*(1.-c*.92);vec3 col=mix(vec3(.028,.012,.009),vec3(1.5,.20,.012),smoothstep(.05,.45,hot));col=mix(col,vec3(3.0,1.05,.16),smoothstep(.5,.95,hot));col*=.85+.15*sin(uT*1.3+p.x*.6+p.y*.4);
     gl_FragColor=vec4(col*vC,smoothstep(.06,.16,edge));}`,
  });
  const agua = new THREE.ShaderMaterial({
    name: 'agua_sala',
    uniforms: { ...base, tLA: LU.tLA, tLB: LU.tLB, uLE: LU.uLE, ...WU },
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    vertexShader: VW,
    fragmentShader: `${CAUSTIC}${MIRROR}uniform float uT,uLE;uniform vec3 uHero;uniform sampler2D tN,tLA,tLB;varying vec3 vW;varying vec2 v;varying vec3 vC;void main(){vec2 p=vW.xz;float e=min(min(v.x,1.-v.x),min(v.y,1.-v.y));e=v.y>1.5?1.:e;float sh=smoothstep(0.,.05,e+(texture2D(tN,p*.21).r-.5)*.05);if(sh<.02)discard;
     vec2 g=(texture2D(tN,p*.12+uT*vec2(.011,-.008)).rg-.5)*.20+(texture2D(tN,p.yx*.27-uT*vec2(.014,.009)).gr-.5)*.14;vec2 d=p-uHero.xz;float r=length(d);if(r<3.){g+=d/(r+.01)*sin(r*11.-uT*7.)*exp(-r*1.3)*.34*smoothstep(.1,.5,r);}
     vec3 N=normalize(vec3(g.x,1.,g.y)),V=normalize(cameraPosition-vW);float F=.03+.97*pow(1.-max(0.,dot(N,V)),4.);vec2 lu=p/uLE+.5;vec3 la=texture2D(tLA,lu+g*.03).rgb,lb=normalize(texture2D(tLB,lu).xyz+vec3(0.,.001,0.));
     vec3 cau=caustic(p+g*2.2);
     vec3 c=vC*(.05+.10*cau)+la*vC*(.35+cau*.55)+la*pow(max(0.,dot(N,normalize(lb+V))),180.)*.7+(la*.30+vC*.22)*F;vec3 rf=mirror(p,g*.10);float rk=.62+.38*F;c=mix(c,c*.72,step(.001,uRS))+rf*rk;gl_FragColor=vec4(c,min(1.,sh*(.62+.3*F+min(.3,dot(rf,vec3(.33))*rk*1.5))));}`,
  });
  const bruma = new THREE.ShaderMaterial({
    name: 'bruma',
    uniforms: { ...base, tLA: LU.tLA, uLE: LU.uLE, uTr: S.uTr },
    transparent: true,
    depthWrite: false,
    vertexShader: VW,
    fragmentShader: `uniform float uT,uLE;uniform vec3 uHero;uniform sampler2D tN,tLA;varying vec3 vW;varying vec2 v;varying vec3 vC;void main(){vec2 p=vW.xz;float n=texture2D(tN,p*.030+vec2(uT*.0045,uT*.002)).r*.6+texture2D(tN,p.yx*.075-vec2(uT*.007,-uT*.003)).g*.4;float a=smoothstep(.44,.72,n);float deep=smoothstep(-.6,-1.6,vW.y);a=mix(a*.30,.35+a*.65,deep);
     float ed=v.x;a*=mix(1.,smoothstep(0.,.5,ed),deep);a*=mix(smoothstep(.3,2.2,length(p-uHero.xz)),1.,deep);vec3 la=texture2D(tLA,p/uLE+.5).rgb;gl_FragColor=vec4(vC*(1.+.0*n)+la*.10*(1.-deep),a*mix(.55,1.,deep));}`,
  });
  const cielo = new THREE.ShaderMaterial({
    name: 'cielo',
    uniforms: base,
    transparent: true,
    depthWrite: false,
    side: 2,
    vertexShader: VW,
    fragmentShader: `uniform float uT;uniform sampler2D tN;varying vec3 vW;varying vec2 v;varying vec3 vC;void main(){vec2 p=vec2(vW.x+vW.z,vW.y);
     float n=texture2D(tN,p*vec2(.013,.024)+vec2(uT*.0016,0.)).r*.6+texture2D(tN,p*vec2(.031,.06)-vec2(uT*.0027,uT*.0006)).g*.4;
     float h=v.y,g=exp(-h*3.1)*(.55+1.5*smoothstep(.3,.72,n));gl_FragColor=vec4(vC*g*1.9,smoothstep(1.,.55,h));}`,
  });
  const motas = new THREE.ShaderMaterial({
    name: 'motas',
    uniforms: { ...base, tLA: LU.tLA, uLE: LU.uLE, uPx: { value: 400 } },
    ...add,
    vertexShader: `attribute vec4 aM;attribute vec3 aK;uniform float uT,uLE,uPx;uniform sampler2D tLA;varying vec3 c;void main(){vec3 p=position;float t=uT*aM.x;p.y=mod(p.y+t*aM.y,5.2)+.1;p.x+=sin(t*.9+aM.z)*.5;p.z+=cos(t*.7+aM.z*1.7)*.5;vec3 l=texture2D(tLA,p.xz/uLE+.5).rgb;c=aK*(aM.w>.5?vec3(1.):.12+l*1.1)*(.5+.5*sin(uT*(1.+aM.x)+aM.z*9.))*smoothstep(0.,.6,p.y)*smoothstep(5.2,3.4,p.y);vec4 q=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;gl_PointSize=clamp(uPx*(aM.w>.5?.10:.065)/-q.z,1.,7.);}`,
    fragmentShader:
      'varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*max(0.,1.-d)*1.2,1.);}',
  });

  const col = (g, c) => {
    const n = g.attributes.position.count;
    const a = new Float32Array(n * 3);

    for (let i = 0; i < n; i++) {
      a.set(c, i * 3);
    }

    g.setAttribute('aK', new THREE.BufferAttribute(a, 3));
    g.deleteAttribute('normal');
    return g.index ? g.toNonIndexed() : g;
  };

  const quad = (a, b, c, d) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3),
    );
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 1, 1, 0, 0, 0], 2));
    return g;
  };

  const mk = (list, m, name, order) => {
    if (!list.length) {
      return null;
    }

    const o = new THREE.Mesh(mergeGeometries(list), m);
    o.name = name;
    o.renderOrder = order;
    o.frustumCulled = false;
    list.length = 0;
    return o;
  };

  return {
    list() {
      return { haz: [], lava: [], agua: [], bruma: [], cielo: [], pools: [] };
    },
    /** haz de luz entre una abertura (centro alto, medio ancho) y el suelo; 3 láminas cruzadas */
    haz(L, x, y, z, tx, tz, w, w2, c, vert) {
      const A = V3(x, y, z);
      const B = V3(tx, 0, tz);
      const D = B.clone().sub(A).normalize();
      const side = vert ? V3(1, 0, 0) : V3(-D.z, 0, D.x).normalize();
      const up = D.clone().cross(side).normalize();

      for (const [s, k] of [
        [side, 1],
        [up, 0.7],
        [side.clone().add(up).normalize(), 0.8],
      ]) {
        L.haz.push(
          col(
            quad(
              A.clone().addScaledVector(s, -w).toArray(),
              A.clone().addScaledVector(s, w).toArray(),
              B.clone().addScaledVector(s, w2).toArray(),
              B.clone().addScaledVector(s, -w2).toArray(),
            ),
            c.map((q) => q * k),
          ),
        );
      }
    },
    /** cinta por puntos (lava): ancho variable */
    cinta(L, pts, w, c = [1, 1, 1], y = 0.012) {
      for (let i = 0; i < pts.length - 1; i++) {
        const p = (k) => pts[Math.max(0, Math.min(pts.length - 1, k))];

        const n = (k) => {
          const a = p(k - 1);
          const b = p(k + 1);
          const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
        };

        const W = (k) => ((p(k)[2] ?? 1) * w) / 2;
        const a = p(i);
        const b = p(i + 1);
        const na = n(i);
        const nb = n(i + 1);
        const wa = W(i);
        const wb = W(i + 1);
        L.lava.push(
          col(
            quad(
              [a[0] - na[0] * wa, y, a[1] - na[1] * wa],
              [a[0] + na[0] * wa, y, a[1] + na[1] * wa],
              [b[0] + nb[0] * wb, y, b[1] + nb[1] * wb],
              [b[0] - nb[0] * wb, y, b[1] - nb[1] * wb],
            ),
            c,
          ),
        );
      }
    },
    agua(L, x, z, w, d, c, y = 0.012) {
      L.pools.push({ x, z, w, h: d });
      L.agua.push(col(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, y, z), c));
    },
    bruma(L, hx, hz, c, deep) {
      L.bruma.push(
        col(new THREE.PlaneGeometry(hx * 2, hz * 2).rotateX(-Math.PI / 2).translate(0, 0.42, 0), c),
      ); // y el abismo: faldones que se pierden en la niebla

      for (const [a, b] of [
        [
          [hx, hz],
          [hx, -hz - 6],
        ],
        [
          [-hx - 6, hz],
          [hx, hz],
        ],
      ]) {
        const o = a[0] === b[0] ? [16, 0] : [0, 16];
        const g = quad(
          [a[0], -1.9, a[1]],
          [b[0], -1.9, b[1]],
          [b[0] + o[0], -3.2, b[1] + o[1]],
          [a[0] + o[0], -3.2, a[1] + o[1]],
        );
        g.attributes.uv.array.set([0, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0]);
        L.bruma.push(col(g, deep));
      }
    },
    /** la noche detrás de los muros: bruma iluminada desde abajo, para que torres y árboles tengan silueta */
    cielo(L, hx, hz, h, c) {
      const y0 = h - 3;
      const y1 = h + 15;
      const X = -hx - 11;
      const Z = -hz - 11;

      for (const g of [
        quad([X, y1, Z], [hx + 30, y1, Z], [hx + 30, y0, Z], [X, y0, Z]),
        quad([X, y1, hz + 30], [X, y1, Z], [X, y0, Z], [X, y0, hz + 30]),
      ]) {
        L.cielo.push(col(g, c));
      }
    },
    motas(n, hx, hz, c, ember, rng) {
      const p = new Float32Array(n * 3);
      const m = new Float32Array(n * 4);
      const k = new Float32Array(n * 3);

      for (let i = 0; i < n; i++) {
        p.set([(rng() * 2 - 1) * hx, rng() * 5, (rng() * 2 - 1) * hz], i * 3);
        m.set(
          [
            0.5 + rng(),
            ember ? 0.5 + rng() * 0.6 : 0.05 + rng() * 0.1,
            rng() * 6.28,
            ember ? 1 : 0,
          ],
          i * 4,
        );
        k.set(c, i * 3);
      }

      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(p, 3));
      g.setAttribute('aM', new THREE.BufferAttribute(m, 4));
      g.setAttribute('aK', new THREE.BufferAttribute(k, 3));
      const o = new THREE.Points(g, motas);
      o.frustumCulled = false;
      o.renderOrder = 7;
      o.name = 'motas';
      return o;
    },
    build(L) {
      return [
        mk(L.cielo, cielo, 'cielo', -1),
        mk(L.lava, lava, 'lava', 1),
        mk(L.agua, agua, 'agua', 1),
        mk(L.bruma, bruma, 'bruma', 3),
        mk(L.haz, haz, 'haces', 7),
      ].filter(Boolean);
    },
    /** una muestra diminuta de cada material, para compilar en la carga */
    muestra() {
      const L = this.list();
      this.cinta(
        L,
        [
          [0, 0],
          [1, 0],
        ],
        0.2,
      );
      this.agua(L, 0, 0, 0.2, 0.2, [0.01, 0.01, 0.01]);
      this.bruma(L, 0.1, 0.1, [0, 0, 0], [0, 0, 0]);
      this.cielo(L, 0.1, 0.1, 0, [0, 0, 0]);
      this.haz(L, 0, 1, 0, 0, 0.1, 0.1, 0.1, [0.01, 0.01, 0.01]);
      return this.build(L);
    },
    px(h) {
      motas.uniforms.uPx.value = h * 2.4;
    },
  };
}
