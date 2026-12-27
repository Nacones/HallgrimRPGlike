// La puerta de la definitiva de Osvald. Es un modelo de Blender (tools/blender/puerta.py): se alza del suelo, respira noche por la rendija y se abre de golpe con el alba.
import * as THREE from 'three';

const URL = `${import.meta.env?.BASE_URL ?? './'}campeones/sacerdote_puerta.glb?v=1`;
/** media luz de la puerta y su alto, como en Blender */
const W = 0.84;
const H = 2.95;
const NIGHT = new THREE.Color(0.52, 0.24, 1);
const DAWN = new THREE.Color(1, 0.72, 0.3);

const NOISE = `float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return n2(p)*.5+n2(p*2.1+7.)*.25+n2(p*4.3+3.)*.125+n2(p*8.7)*.0625;}`;

const VERT =
  'varying vec2 vUv;varying vec3 vP;void main(){vUv=uv;vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';

const shader = (fragment, uniforms, o = {}) =>
  new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERT,
    fragmentShader: `varying vec2 vUv;varying vec3 vP;${NOISE}${fragment}`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    ...o,
  });

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** tirones de la puerta mientras él tira: tiempos de la animación, contados desde que empieza la noche */
const TUGS = [
  [0.12, 0.07],
  [0.38, 0.12],
  [0.66, 0.2],
];

export async function createOpenDoor(scene) {
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const { scene: model } = await new GLTFLoader().loadAsync(URL);
  const root = new THREE.Group();
  root.name = 'puerta';
  root.visible = false;
  const u = {
    uGlow: { value: new THREE.Color(0, 0, 0) },
    uGone: { value: 0 },
    uT: { value: 0 },
    uDay: { value: 0 },
    uK: { value: 0 },
  };
  const part = {};

  model.traverse((o) => {
    if (!o.isMesh) {
      return;
    }

    part[o.name] = o;
    o.castShadow = true;
    o.receiveShadow = true;
    const m = o.material;

    if (m.userData.ready) {
      return;
    }

    m.userData.ready = true;
    m.side = THREE.FrontSide;

    // el oro se enciende con la Vigilia y, al irse, la piedra se deshace en brasas
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uGlow: u.uGlow, uGone: u.uGone });
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vDoor;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDoor=position;');
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\nvarying vec3 vDoor;uniform vec3 uGlow;uniform float uGone;${NOISE}`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `float gN=fb(vDoor.xy*2.6+vDoor.z*1.7)*1.15+vDoor.y*.05;float gE=uGone*1.35-gN;if(gE>0.)discard;
totalEmissiveRadiance+=uGlow*metalnessFactor*.9+vec3(1.,.55,.16)*smoothstep(-.09,0.,gE)*step(.001,uGone)*5.;`,
        );
    };
  });

  const [left, right] = [part.hojaL, part.hojaR];
  root.add(model);

  // lo que hay detrás: la noche con estrellas que se traga la luz y, después, el alba
  const beyond = new THREE.Mesh(
    new THREE.PlaneGeometry(W * 2 + 0.04, H - 0.2),
    shader(
      `uniform float uT,uDay,uK;void main(){vec2 p=vP.xy;float r=length(p*vec2(1.,.62)),a=atan(p.y,p.x);
float s=fb(vec2(a*1.6+r*3.-uT*1.4,r*3.2+uT*1.9));vec3 n=mix(vec3(.012,.004,.035),vec3(.30,.10,.85),pow(s,2.2)*2.2);
vec2 g=p*13.;vec2 c=floor(g);float st=step(.93,h2(c))*smoothstep(.24,.0,length(fract(g)-.5))*(.5+.5*sin(uT*7.+h2(c)*40.));n+=st*vec3(.8,.75,1.)*2.;n*=smoothstep(0.,.35,r)*.9+.1;
float d=smoothstep(1.5,.0,length(p-vec2(0.,-.25)));float ray=.6+.4*n2(vec2(atan(p.y+.25,p.x)*7.,uT*1.6));
vec3 l=vec3(1.,.5,.13)*(.55+d*1.5)*ray+vec3(1.,.84,.5)*pow(d,3.2)*2.6+vec3(1.,.95,.8)*smoothstep(.5,.4,length(p-vec2(0.,-.1)))*2.2;
gl_FragColor=vec4(mix(n*1.35,l,uDay),uK);}`,
      { uT: u.uT, uDay: u.uDay, uK: u.uK },
    ),
  );
  beyond.position.set(0, 0.3 + (H - 0.24) / 2, -0.1);
  beyond.renderOrder = 2;
  root.add(beyond);

  // la luz que cae al suelo delante de la puerta
  const FL = 11;
  const spill = new THREE.Mesh(
    new THREE.PlaneGeometry(9, FL).rotateX(-Math.PI / 2).translate(0, 0.045, FL / 2 + 0.3),
    shader(
      `uniform float uT,uDay,uK;void main(){float z=1.-vUv.y;z=1.-z;float y=(1.-vUv.y);float half_=mix(.1,.5,y);float x=abs(vUv.x-.5)/half_;
float ray=.55+.45*n2(vec2((vUv.x-.5)/(half_)*9.,uT*.9));float f=smoothstep(1.,.35,x)*pow(1.-y,1.35)*smoothstep(0.,.03,y);
gl_FragColor=vec4(vec3(1.,.66,.28)*f*ray*uDay*uK*1.5,1.);}`,
      { uT: u.uT, uDay: u.uDay, uK: u.uK },
      { blending: THREE.AdditiveBlending },
    ),
  );
  spill.renderOrder = 3;
  root.add(spill);

  // haces en el aire
  const shafts = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0),
    shader(
      `uniform float uDay,uK;void main(){float f=smoothstep(0.,.5,vUv.x)*smoothstep(1.,.5,vUv.x)*pow(1.-vUv.y,1.5);gl_FragColor=vec4(vec3(1.,.74,.36)*f*uDay*uK*.55,1.);}`,
      { uDay: u.uDay, uK: u.uK },
      {
        blending: THREE.AdditiveBlending,
        vertexShader:
          'varying vec2 vUv;varying vec3 vP;void main(){vUv=uv;vP=position;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
      },
    ),
    11,
  );
  const dummy = new THREE.Object3D();

  for (let i = 0; i < 11; i++) {
    const a = (i / 10 - 0.5) * 1.5;
    dummy.position.set(Math.sin(a) * 0.5, 1.5 + Math.cos(i * 2.3) * 0.7, 0.05);
    dummy.rotation.set(0, 0, 0);
    dummy.lookAt(Math.sin(a) * 9, 0.2 + Math.cos(i * 1.7) * 0.9, 9);
    dummy.rotateX(Math.PI / 2);
    dummy.rotateY(i * 0.9);
    dummy.scale.set(0.9 + (i % 3) * 0.35, 7 + (i % 4), 1);
    dummy.updateMatrix();
    shafts.setMatrixAt(i, dummy.matrix);
  }

  shafts.frustumCulled = false;
  shafts.renderOrder = 4;
  root.add(shafts);

  // las doce velas del marco: seis por lado, las mismas que enseña la interfaz
  const candles = new THREE.InstancedMesh(
    new THREE.CircleGeometry(0.085, 14),
    new THREE.MeshBasicMaterial({ toneMapped: false }),
    12,
  );
  const tone = new THREE.Color();

  for (let i = 0; i < 12; i++) {
    // a su derecha las de noche y a su izquierda las de alba, igual que en su altar
    dummy.position.set((i < 6 ? -1 : 1) * (W + 0.55), 0.62 + (i % 6) * 0.5, 0.332);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    candles.setMatrixAt(i, dummy.matrix);
    candles.setColorAt(i, tone.set(0, 0, 0));
  }

  candles.frustumCulled = false;
  root.add(candles);

  // jirones de noche que corren hacia la rendija
  const N = 34;
  const wisps = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1),
    shader(
      `uniform float uK,uDay;void main(){float f=smoothstep(0.,.8,vUv.y)*smoothstep(1.,.9,vUv.y)*smoothstep(0.,.5,vUv.x)*smoothstep(1.,.5,vUv.x);gl_FragColor=vec4(vec3(.42,.17,1.)*f*uK*(1.-uDay)*1.5,1.);}`,
      { uK: u.uK, uDay: u.uDay },
      {
        blending: THREE.AdditiveBlending,
        vertexShader:
          'varying vec2 vUv;varying vec3 vP;void main(){vUv=uv;vP=position;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
      },
    ),
    N,
  );
  wisps.frustumCulled = false;
  wisps.renderOrder = 4;
  root.add(wisps);
  const seeds = Array.from({ length: N }, (_, i) => ({
    a: ((i * 0.618) % 1) * 2.5 - 1.25,
    h: 0.25 + ((i * 0.377) % 1) * 2.1,
    p: (i * 0.731) % 1,
    r: 5 + ((i * 0.267) % 1) * 4,
  }));
  scene.add(root);

  let t = -1;
  let tNight = -1;
  let tDawn = -1;
  let size = 1;
  let lit = 12;

  function pose() {
    // sube con un golpe seco y se asienta
    const up = Math.min(1, t / 0.3);
    const rise = 1 - Math.pow(1 - up, 3);
    model.position.y = (rise - 1) * 4.6 + Math.sin(Math.min(1, t / 0.55) * Math.PI) * 0.05;
    beyond.visible = up >= 1;
    let open = 0;

    if (tDawn >= 0) {
      const k = Math.min(1, tDawn / 0.13);
      open =
        0.39 +
        (2.0 - 0.39) * (1 - (1 - k) ** 2) +
        Math.exp(-tDawn * 7) * Math.sin(tDawn * 26) * 0.12;
    } else if (tNight >= 0) {
      for (const [at, by] of TUGS) {
        open += by * smooth(at, at + 0.14, tNight);
      }
    }

    left.rotation.y = -open;
    right.rotation.y = open;
    const night = tNight >= 0 ? smooth(0, 0.25, tNight) : 0;
    const day = tDawn >= 0 ? smooth(0, 0.07, tDawn) : 0;
    const gone = tDawn >= 0 ? smooth(1.0, 1.75, tDawn) : 0;
    u.uDay.value = day;
    u.uK.value = Math.max(night, day) * (1 - smooth(0.75, 1.25, tDawn));
    u.uGone.value = gone;
    u.uGlow.value
      .copy(NIGHT)
      .lerp(DAWN, day)
      .multiplyScalar((0.08 + night * 0.26 + day * 0.42) * rise);

    // las velas suben una a una y se apagan al irse la puerta
    for (let i = 0; i < 12; i++) {
      const on = i < lit ? smooth(0.18 + i * 0.022, 0.24 + i * 0.022, t) * (1 - gone) : 0;
      const f = on * (2.4 + 0.5 * Math.sin(t * 17 + i * 2.1));
      tone.copy(i < 6 ? NIGHT : DAWN).multiplyScalar(f + 0.02);
      candles.setColorAt(i, tone);
    }

    candles.position.y = model.position.y;
    candles.visible = gone < 0.35;
    candles.instanceColor.needsUpdate = true;
    wisps.visible = tNight >= 0 && tDawn < 0.1;
    spill.visible = shafts.visible = tDawn >= 0;

    if (wisps.visible) {
      for (let i = 0; i < N; i++) {
        const s = seeds[i];
        const q = (s.p + tNight * 1.5) % 1;
        const r = s.r * (1 - q) ** 1.5;
        const a = s.a * (1 - q * 0.55) + (1 - q) * 0.5;
        const x = Math.sin(a) * r;
        const z = Math.cos(a) * r;
        dummy.position.set(x, 1.5 + (s.h - 1.5) * (1 - q * 0.7), z);
        dummy.lookAt(0, 1.5, 0);
        dummy.rotateX(Math.PI / 2);
        dummy.scale.set(0.1 + q * 0.06, 0.6 + q * 2, 1);
        dummy.updateMatrix();
        wisps.setMatrixAt(i, dummy.matrix);
      }

      wisps.instanceMatrix.needsUpdate = true;
    }
  }

  return {
    root,
    /** k: fuerza con la que se abre. Con seis velas sale más pequeña y con medio marco a oscuras */
    open(pos, ry, k) {
      size = k < 1 ? 0.74 : 1;
      lit = k < 1 ? 6 : 12;
      t = 0;
      tNight = tDawn = -1;
      root.position.copy(pos).setY(0);
      root.rotation.y = ry;
      root.scale.setScalar(size);
      root.visible = true;
      pose();
      return {
        night() {
          tNight = 0;
        },
        dawn() {
          tNight = Math.max(tNight, 0);
          tDawn = 0;
        },
      };
    },
    close() {
      t = -1;
      root.visible = false;
    },
    update(dt) {
      if (t < 0) {
        return;
      }

      t += dt;
      u.uT.value += dt;
      tNight = tNight >= 0 ? tNight + dt : tNight;
      tDawn = tDawn >= 0 ? tDawn + dt : tDawn;

      // si la animación se corta antes del alba, la puerta no se queda en la sala
      if (tDawn > 1.8 || (tDawn < 0 && t > 3)) {
        this.close();
        return;
      }

      pose();
    },
  };
}
