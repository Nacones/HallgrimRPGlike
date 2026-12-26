// Anomalías esculpidas en Blender: piedra con texturas horneadas, núcleos de luz y un hueso por cada pedazo.
import * as THREE from 'three';

/** carpeta de los modelos; el visor la cambia porque vive un nivel más abajo */
export const source = { base: `${import.meta.env?.BASE_URL ?? './'}anomalias/` };
const VERSION = '3';
const loads = {};

const NOISE = `float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`;

async function unzip(r) {
  const buffer = await r.arrayBuffer();
  const m = new Uint8Array(buffer, 0, 2);

  if (m[0] !== 0x1f || m[1] !== 0x8b) {
    return buffer;
  }

  const s = new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(s).arrayBuffer();
}

function geometry(buffer, start, m) {
  const g = new THREE.BufferGeometry();
  const q = new Uint16Array(buffer, start + m.p, m.n * 4);
  const pos = new Float32Array(m.n * 3);

  for (let i = 0; i < m.n; i++) {
    for (let k = 0; k < 3; k++) {
      pos[i * 3 + k] = m.lo[k] + (q[i * 4 + k] / 65535) * (m.hi[k] - m.lo[k]);
    }
  }

  // con `pe` cada vértice reparte su peso entre cuatro huesos; sin él, cada pedazo es rígido
  const w = m.pe ? new Uint8Array(buffer, start + m.pe, m.n * 4) : new Uint8Array(m.n * 4);

  if (!m.pe) {
    for (let i = 0; i < m.n; i++) {
      w[i * 4] = 255;
    }
  }

  // una normal nula daría un color imposible que el resplandor extiende a toda la imagen
  const nor = new Int8Array(buffer, start + m.nor, m.n * 4);

  for (let i = 0; i < m.n * 4; i += 4) {
    if (!nor[i] && !nor[i + 1] && !nor[i + 2]) {
      nor[i + 1] = 127;
    }
  }

  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
  g.setAttribute(
    'uv',
    new THREE.BufferAttribute(new Uint16Array(buffer, start + m.uv, m.n * 2), 2, true),
  );
  g.setAttribute(
    'skinIndex',
    new THREE.BufferAttribute(new Uint8Array(buffer, start + m.b, m.n * 4), 4),
  );
  g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4, true));
  const Index = m.w ? Uint32Array : Uint16Array;
  g.setIndex(new THREE.BufferAttribute(new Index(buffer, start + m.i, m.t * 3), 1));
  return g;
}

export async function texture(url, srgb) {
  const r = await fetch(url);
  const image = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none' });
  const t = new THREE.Texture(image);
  t.flipY = false;
  t.anisotropy = 4;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

/** descarga una vez la geometría y las texturas */
export function loadAnomaly(id) {
  loads[id] ??= (async () => {
    const url = (s) => `${source.base}${id}${s}?v=${VERSION}`;
    const [buffer, c, n, o, e] = await Promise.all([
      fetch(url('.bin')).then((r) => {
        if (!r.ok) {
          throw new Error(`anomalía ${id}: ${r.status}`);
        }

        return unzip(r);
      }),
      texture(url('_c.webp'), true),
      texture(url('_n.webp'), false),
      texture(url('_o.webp'), false),
      texture(url('_e.webp'), false),
    ]);
    const size = new DataView(buffer).getUint32(4, true);
    const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 8, size)));
    return {
      ...head,
      stone: geometry(buffer, 8 + size, head.meshes.cuerpo),
      core: geometry(buffer, 8 + size, head.meshes.luz),
      maps: { c, n, o, e },
    };
  })();
  loads[id].catch(() => {
    delete loads[id];
  });
  return loads[id];
}

const SKIN_HEAD = '#include <common>\n#include <skinning_pars_vertex>\n';

/** monta una Anomalía: `bones` son grupos que se giran a mano; `glow` y `flash` se cambian en cada cuadro */
export function buildAnomaly(data, { color = 0xa060ff } = {}) {
  const root = new THREE.Group();
  const bones = {};
  const rest = {};
  const list = [];

  for (const b in data.bones) {
    const o = (bones[b] = new THREE.Bone());
    o.name = b;
    list.push(o);
  }

  for (const b in data.bones) {
    const { p, r } = data.bones[b];
    const q = r ? data.bones[r].p : [0, 0, 0];
    bones[b].position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    rest[b] = bones[b].position.clone();
    (r ? bones[r] : root).add(bones[b]);
  }

  // los pedazos rígidos ya vienen relativos a su hueso; los cuerpos de una pieza, en metros del modelo
  const skeleton = new THREE.Skeleton(
    list,
    list.map(({ name }) => {
      const m = new THREE.Matrix4();
      const { p } = data.bones[name];
      return data.suave ? m.makeTranslation(-p[0], -p[1], -p[2]) : m;
    }),
  );
  const U = {
    uT: { value: 0 },
    uE: { value: 1 },
    uC: { value: new THREE.Color(color) },
    uF: { value: 0 },
  };
  const { c, n, o, e } = data.maps;
  const stoneM = new THREE.MeshStandardMaterial({
    map: c,
    normalMap: n,
    aoMap: o,
    roughnessMap: o,
    metalnessMap: o,
    roughness: 1,
    metalness: 1,
    emissiveMap: e,
    emissive: 0xffffff,
    // las texturas vienen con la V hacia abajo
    normalScale: new THREE.Vector2(1, -1),
  });

  stoneM.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vL;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=position;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vL;uniform float uT,uE,uF;uniform vec3 uC;${NOISE}`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `{float g=texture2D(emissiveMap,vEmissiveMapUv).r;float p=.55+.45*n3(vL*9.+vec3(0.,-uT*1.6,0.));
totalEmissiveRadiance=uC*(g*g*4.2+g*.12)*p*uE+vec3(1.,.95,.9)*uF*.6;
float fr=pow(1.-saturate(dot(normalize(vViewPosition),normal)),3.);totalEmissiveRadiance+=uC*fr*.045*uE;}`,
      );
  };

  const coreM = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `${SKIN_HEAD}varying vec3 vL,vN,vW;void main(){vL=position;
#include <beginnormal_vertex>
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <begin_vertex>
#include <skinning_vertex>
vec4 q=modelViewMatrix*vec4(transformed,1.);vN=normalMatrix*objectNormal;vW=q.xyz;gl_Position=projectionMatrix*q;}`,
    fragmentShader: `varying vec3 vL,vN,vW;uniform float uT,uE;uniform vec3 uC;${NOISE}void main(){
float a=n3(vL*14.+vec3(0.,-uT*1.5,uT*.3)),b=n3(vL*33.+vec3(uT*.7,uT*2.1,0.)),f=pow(1.-abs(a*2.-1.),7.)+.7*pow(1.-abs(b*2.-1.),9.),r=abs(dot(vN,-vW))/max(length(vN)*length(vW),1e-5);
gl_FragColor=vec4((uC*.16+uC*f*1.9+vec3(1.,.9,1.05)*pow(f,3.)*.6)*(.35+.65*r)*uE,1.);
#include <colorspace_fragment>
}`,
  });

  for (const [g, m, shade] of [
    [data.stone, stoneM, true],
    [data.core, coreM, false],
  ]) {
    const mesh = new THREE.SkinnedMesh(g, m);
    mesh.bind(skeleton, new THREE.Matrix4());
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = shade;
    root.add(mesh);
  }

  // el vórtice del pecho y los fuegos: láminas que miran a la cámara
  const faces = [];
  const card = (bone, at, w, h, fragment, blending) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: 2,
        blending,
        uniforms: { ...U, uK: { value: at[0] * 7 } },
        vertexShader:
          'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec2 v;uniform float uT,uE,uK;uniform vec3 uC;${NOISE}void main(){${fragment}
#include <colorspace_fragment>
}`,
      }),
    );
    m.scale.set(w, h, 1);
    m.position.set(...at);
    m.renderOrder = 3;
    m.frustumCulled = false;
    bones[bone].add(m);
    faces.push(m);
    return m;
  };

  if (bones.vortice) {
    card(
      'vortice',
      [0, 0, 0],
      data.vr * 2.9,
      data.vr * 2.9,
      `float r=length(v),a=atan(v.y,v.x);if(r>1.)discard;float sw=r*7.-uT*1.5;
float s=n3(vec3(cos(a+sw*.55)*2.2,sin(a+sw*.55)*2.2,r*5.-uT*.8));float hole=smoothstep(.36,.44,r),ring=exp(-abs(r-.47)*17.);
vec3 c=(uC*pow(s,1.5)*2.6)*pow(1.-r,.75)*hole+(uC+.5)*ring*hole*1.5;gl_FragColor=vec4(c*uE,max(1.-hole,smoothstep(1.,.62,r)*(.45+.55*s)));`,
      THREE.NormalBlending,
    );
  }

  for (const [b, p, s] of data.fuego) {
    const q = data.bones[b].p;
    card(
      b,
      [p[0] - q[0], p[1] - q[1] + s * 0.7, p[2] - q[2]],
      s * 1.5,
      s * 2.5,
      `float y=v.y*.5+.5,n=n3(vec3(v.x*2.4,y*2.6-uT*2.3,uK))*.62+n3(vec3(v.x*6.,y*6.-uT*3.7,uK+4.))*.38;
float w=(1.-y)*.85+.05,d=1.-abs(v.x+(n-.5)*.9*y)/w;float f=clamp(d*1.7,0.,1.)*smoothstep(0.,.10,y)*smoothstep(1.,.35,y+(.5-n)*.8);f*=smoothstep(.22,.62,n+.35*(1.-y));
gl_FragColor=vec4(mix(uC*.5,uC+.45,pow(f,3.))*f*uE,1.);`,
      THREE.AdditiveBlending,
    );
  }

  const Q = new THREE.Quaternion();
  return {
    root,
    bones,
    rest,
    uniforms: U,
    materials: [stoneM, coreM],
    /** gira las láminas hacia la cámara y avanza el brillo */
    frame(dt, camera) {
      U.uT.value += dt;
      U.uF.value = Math.max(0, U.uF.value - dt * 5);

      for (const m of faces) {
        m.parent.getWorldQuaternion(Q).invert();
        m.quaternion.copy(Q.multiply(camera.quaternion));
      }
    },
    dispose() {
      root.removeFromParent();
      stoneM.dispose();
      coreM.dispose();
      skeleton.dispose();

      for (const m of faces) {
        m.geometry.dispose();
        m.material.dispose();
      }
    },
  };
}
