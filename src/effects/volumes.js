// Nubes de fuego, polvo y humo simuladas en 3D (tools/vfx/fluido.c) y guardadas fotograma a fotograma.
// Una sola llamada de dibujo para todas; cada elemento les da su color.
import * as THREE from 'three';

const CAP = 26;
const STRIDE = 16;
const COLS = 8;
const FRAMES = 64;

/** fila de la hoja y altura del centro de la imagen, en anchos de la nube */
const SHEET = {
  explosion: { row: 0, cy: 24 / 112, speed: 1.25 },
  ring: { row: 1, cy: 4 / 112, speed: 1.35 },
  column: { row: 2, cy: 46 / 112, speed: 1.1 },
};

const VS = `attribute vec4 iA,iB,iC,iD;uniform vec3 uR,uU,uF;uniform vec4 uLP[3];uniform vec3 uLC[3];
varying vec2 vUv;varying vec4 vF;varying vec3 vHot,vL;varying float vA;
void main(){
 float s=sign(iA.w),S=abs(iA.w);
 vec3 w=iA.xyz+(uR*position.x*s+uU*position.y)*S*.5+uF*S*.42;
 vUv=position.xy*.496+.5;
 float f=iC.x;vF=vec4(floor(f),min(floor(f)+1.,${FRAMES - 1}.),fract(f),iC.y);
 vHot=iB.rgb*iB.w;vA=iC.z;
 vec3 L=vec3(.30,.32,.38);
 for(int i=0;i<3;i++){vec3 q=uLP[i].xyz-iA.xyz;L+=uLC[i]*uLP[i].w*.8/(1.+dot(q,q)*.5);}
 vL=iD.rgb*min(L,vec3(1.6));
 gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`;
const FS = `uniform sampler2D map;varying vec2 vUv;varying vec4 vF;varying vec3 vHot,vL;varying float vA;
vec4 q(float f){vec2 c=vec2(mod(f,${COLS}.),floor(f/${COLS}.)+vF.w*${COLS}.);return texture2D(map,vec2((c.x+vUv.x)/${COLS}.,1.-(c.y+1.-vUv.y)/${COLS * 3}.));}
void main(){
 vec4 t=mix(q(vF.x),q(vF.y),vF.z);
 float a=clamp(t.a*1.04-.02,0.,1.);a=(1.-(1.-a)*(1.-a))*vA;
 float g=pow(t.g,1.5)*smoothstep(1.05,.55,t.r); // la brasa asoma por los huecos
 // la brasa pasa de rojo a su color más vivo según el calor
 vec3 fire=clamp(vHot*g*3.2-(1.-min(vHot,1.))*.42,0.,1.7)*sqrt(g);
 float k=.12+2.3*t.r*t.r*t.r;
 gl_FragColor=vec4(vL*k*a+fire*vA,a);
}`;

/**
 * @param {{blending: object, lights: {LP: object, LC: object}, addMesh: Function, camR: THREE.Vector3, camU: THREE.Vector3, camF: THREE.Vector3}} k
 */
export function createVolumes({ blending, LP, LC, addMesh, camR, camU, camF }) {
  const data = new Float32Array(CAP * STRIDE);
  const buffer = new THREE.InstancedInterleavedBuffer(data, STRIDE).setUsage(
    THREE.DynamicDrawUsage,
  );
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3),
  );
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
  ['iA', 'iB', 'iC', 'iD'].forEach((name, i) =>
    geometry.setAttribute(name, new THREE.InterleavedBufferAttribute(buffer, 4, i * 4)),
  );
  geometry.instanceCount = 0;

  const blank = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  blank.needsUpdate = true;
  const material = new THREE.ShaderMaterial({
    uniforms: {
      map: { value: blank },
      uR: { value: camR },
      uU: { value: camU },
      uF: { value: camF },
      uLP: { value: LP },
      uLC: { value: LC },
    },
    vertexShader: VS,
    fragmentShader: FS,
    ...blending,
    side: THREE.DoubleSide,
  });
  const mesh = addMesh(geometry, material, 11);
  let ready = false;

  if (typeof document !== 'undefined') {
    new THREE.TextureLoader().load(
      `${import.meta.env.BASE_URL}efectos/volumenes.webp?v=13`,
      (t) => {
        t.colorSpace = THREE.NoColorSpace;
        t.premultiplyAlpha = false;
        t.generateMipmaps = false;
        t.minFilter = THREE.LinearFilter;
        material.uniforms.map.value = t;
        ready = true;
      },
    );
  }

  const live = [];

  return {
    get ready() {
      return ready;
    },
    /**
     * @param {'explosion'|'ring'|'column'} kind
     * @param {{size: number, dur?: number, hot?: number[], heat?: number, smoke: number[], alpha?: number, from?: number, delay?: number}} o
     */
    spawn(
      kind,
      x,
      y,
      z,
      { size, dur, hot = [1, 0.5, 0.1], heat = 0, smoke, alpha = 1, from = 0, delay = 0 },
    ) {
      if (live.length >= CAP) {
        live.shift();
      }

      const sheet = SHEET[kind];
      live.push({
        row: sheet.row,
        x,
        y: y + sheet.cy * size,
        z,
        size: Math.random() < 0.5 ? -size : size,
        t: -delay,
        from,
        dur: dur || sheet.speed,
        hot,
        heat,
        smoke,
        alpha,
      });
    },
    step(dt, warm) {
      let n = 0;

      for (let i = live.length - 1; i >= 0; i--) {
        const p = live[i];
        p.t += dt;

        if (p.t >= p.dur) {
          live.splice(i, 1);
        }
      }

      for (const p of live) {
        if (p.t < 0) {
          continue;
        }

        const k = p.t / p.dur;
        // rápido al estallar, lento al disiparse
        const frame = Math.min(
          FRAMES - 1.001,
          (p.from + (1 - p.from) * (1 - (1 - k) ** 1.45)) * (FRAMES - 1),
        );
        data.set(
          [
            p.x,
            p.y,
            p.z,
            p.size,
            ...p.hot,
            p.heat,
            frame,
            p.row,
            p.alpha * Math.min(1, (1 - k) * 2.5, p.t * 9),
            0,
            ...p.smoke,
            0,
          ],
          n++ * STRIDE,
        );
      }

      if (warm && !n) {
        data.fill(0, 0, STRIDE);
        n = 1;
      }

      geometry.instanceCount = n;
      mesh.visible = n > 0;

      if (n) {
        buffer.clearUpdateRanges();
        buffer.addUpdateRange(0, n * STRIDE);
        buffer.needsUpdate = true;
      }
    },
    clear() {
      live.length = 0;
    },
  };
}
