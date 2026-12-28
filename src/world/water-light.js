// Agua y suelo mojado: reflejo plano de la sala y cáusticas que el agua proyecta en lo que tiene cerca.
import * as THREE from 'three';

export const NW = 4;

/** dibujo de cáusticas: los bordes de un mosaico de celdas, que se repite sin costura */
function causticMap(n = 256, cells = 7) {
  let s = 7;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const P = Array.from({ length: cells * cells }, () => [rnd(), rnd()]);
  const D = new Uint8Array(n * n);

  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const u = (x / n) * cells;
      const v = (y / n) * cells;
      const cx = Math.floor(u);
      const cy = Math.floor(v);
      let a = 9;
      let b = 9;

      for (let j = -1; j < 2; j++) {
        for (let i = -1; i < 2; i++) {
          const p = P[((cy + j + cells) % cells) * cells + ((cx + i + cells) % cells)];
          const d = Math.hypot(cx + i + p[0] - u, cy + j + p[1] - v);

          if (d < a) {
            b = a;
            a = d;
          } else if (d < b) {
            b = d;
          }
        }
      }

      const k = Math.max(0, 1 - (b - a) * 2.1);
      D[y * n + x] = 255 * (k * k * 0.75 + k * 0.25);
    }
  }

  const t = new THREE.DataTexture(D, n, n, THREE.RedFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
black.needsUpdate = true;

/** uniformes compartidos por el suelo, el agua, los muros y los personajes */
export const WU = {
  tCa: { value: causticMap() },
  uWt: { value: 0 },
  /** charcas de la sala: centro x, z y medios lados */
  uWa: { value: Array.from({ length: NW }, () => new THREE.Vector4(0, 0, -1, -1)) },
  uWn: { value: 0 },
  tRef: { value: black },
  uRM: { value: new THREE.Matrix4() },
  /** fuerza del reflejo: 0 apagado */
  uRS: { value: 0 },
};

/** dos capas que se cruzan; el rojo y el azul van un poco corridos, como en el agua de verdad */
export const CAUSTIC = `uniform sampler2D tCa;uniform float uWt;
vec3 caustic(vec2 p){vec2 a=p*.21+vec2(uWt*.021,uWt*.013),b=p.yx*.17-vec2(uWt*.017,uWt*.019);vec2 o=vec2(.0035,-.0025);
 vec3 k=min(vec3(texture2D(tCa,a-o).r,texture2D(tCa,a).r,texture2D(tCa,a+o).r),vec3(texture2D(tCa,b-o).r,texture2D(tCa,b).r,texture2D(tCa,b+o).r));return k*k*4.2;}`;

export const MIRROR = `uniform sampler2D tRef;uniform mat4 uRM;uniform float uRS;
vec3 mirror(vec2 p,vec2 n){vec4 q=uRM*vec4(p.x,0.,p.y,1.);vec2 u=q.xy/q.w+n;vec2 e=smoothstep(vec2(0.),vec2(.06),u)*smoothstep(vec2(1.),vec2(.94),u);return min(texture2D(tRef,u).rgb,vec3(3.))*e.x*e.y*uRS;}`;

/** pools: [{x,z,w,h}] en unidades del mundo */
export function setPools(pools = []) {
  WU.uWn.value = Math.min(NW, pools.length);
  pools.slice(0, NW).forEach((q, i) => WU.uWa.value[i].set(q.x, q.z, q.w / 2, q.h / 2));
}

/** cámara al otro lado del suelo. `size`: parte de la resolución; `every`: cada cuántos fotogramas */
export function createMirror(renderer, scene, camera, lu) {
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  const cam = new THREE.PerspectiveCamera();
  cam.layers.set(6);
  const BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  const at = new THREE.Vector3();
  const plane = new THREE.Plane();
  const clip = new THREE.Vector4();
  const q = new THREE.Vector4();
  let size = 0;
  let every = 1;
  let n = 0;
  let tags = 0;

  /** se refleja lo sólido y lo que arde; nunca el propio suelo ni el agua */
  function tag() {
    scene.traverse((o) => {
      if (o.isLight) {
        o.layers.enable(6);
      } else if (o.isMesh) {
        const m = Array.isArray(o.material) ? o.material[0] : o.material;

        if (
          (!m.transparent || o.name === 'llamas') &&
          m.name !== 'suelo' &&
          o.name !== 'room_floor'
        ) {
          o.layers.enable(6);
        } else {
          o.layers.disable(6);
        }
      }
    });
  }

  return {
    set(s, e = 1) {
      size = s;
      every = e;

      if (!s) {
        WU.uRS.value = 0;
      }
    },
    /** `on`: esta sala tiene dónde reflejarse */
    update(w, h, on) {
      if (!size || !on) {
        WU.uRS.value = 0;
        return;
      }

      const a = Math.max(8, Math.round(w * size));
      const b = Math.max(8, Math.round(h * size));

      if (rt.width !== a || rt.height !== b) {
        rt.setSize(a, b);
        n = 0;
      }

      if (n++ % every && WU.uRS.value) {
        return;
      }

      if (tags-- <= 0) {
        tags = 24;
        tag();
      }

      camera.updateMatrixWorld();
      cam.position.setFromMatrixPosition(camera.matrixWorld);
      camera.getWorldDirection(at).add(cam.position);
      cam.position.y *= -1;
      at.y *= -1;
      cam.up.set(0, 1, 0);
      cam.lookAt(at);
      cam.near = camera.near;
      cam.far = camera.far;
      cam.projectionMatrix.copy(camera.projectionMatrix);
      cam.updateMatrixWorld();
      WU.uRM.value.copy(BIAS).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);

      // el plano cercano se inclina hasta el suelo: lo de debajo no entra (sin planos de corte, que recompilarían todo)
      plane.normal.set(0, 1, 0);
      plane.constant = -0.03;
      plane.applyMatrix4(cam.matrixWorldInverse);
      clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
      const P = cam.projectionMatrix.elements;
      q.set(
        (Math.sign(clip.x) + P[8]) / P[0],
        (Math.sign(clip.y) + P[9]) / P[5],
        -1,
        (1 + P[10]) / P[14],
      );
      clip.multiplyScalar(2 / clip.dot(q));
      P[2] = clip.x;
      P[6] = clip.y;
      P[10] = clip.z + 1;
      P[14] = clip.w;
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();

      const old = renderer.getRenderTarget();
      const au = renderer.shadowMap.autoUpdate;
      const vi = lu.uVI.value.clone();
      const bg = scene.background;
      renderer.shadowMap.autoUpdate = false;
      scene.background = null;
      WU.uRS.value = 0;
      lu.uVI.value.copy(cam.matrixWorld);
      renderer.setRenderTarget(rt);
      renderer.clear();
      renderer.render(scene, cam);
      renderer.setRenderTarget(old);
      renderer.shadowMap.autoUpdate = au;
      scene.background = bg;
      lu.uVI.value.copy(vi);
      WU.tRef.value = rt.texture;
      WU.uRS.value = 1;
    },
    retag() {
      tags = 0;
    },
    rt,
  };
}
