// LA HERIDA (fondo): eclipse con corona, nubes en espiral iluminadas, desgarro vertical, islas y cadenas que flotan. Un plano de cara a la cámara más geometría horneada.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { block, xf, R, Bag, setSeed } from './room-geometry.js';

const FS = `uniform float uT,uK,uOpen;uniform vec3 uA,uB;varying vec2 v;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);return mix(mix(h(i),h(i+vec2(1,0)),q.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),q.x),q.y);}
float f(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
void main(){vec2 p=v;float r=length(p),a=atan(p.y,p.x);float tw=1.9/(r+.35);vec2 q=mat2(cos(tw+uT*.018),-sin(tw+uT*.018),sin(tw+uT*.018),cos(tw+uT*.018))*p;
 float c=f(q*2.3+vec2(uT*.012,0.)),c2=f(q*5.1-vec2(0.,uT*.02)+c*1.4);float cl=smoothstep(.30,.78,c*.62+c2*.42);
 float R0=.30,d=r-R0;float lit=exp(-max(d,0.)*4.2);vec3 col=mix(vec3(.004,.004,.011),vec3(.030,.020,.075),lit);col+=uA*cl*(lit*.85+.035)*(.35+.9*smoothstep(.2,.8,c2));col+=uB*cl*pow(lit,3.2)*.34;
 vec2 ca=p/(r+.001);float ray=n(ca*3.4+uT*.03)*n(ca*8.-uT*.05+7.);col+=uA*ray*exp(-max(d,0.)*3.2)*.55*smoothstep(-.01,.1,d);
 float cr=exp(-abs(d)*46.)+.5*exp(-max(d,0.)*13.);cr*=.75+.5*n(ca*3.+uT*.2);col+=(uA*1.2+vec3(.55,.5,.7))*cr*smoothstep(-.02,.004,d);col+=uB*exp(-abs(d-.012)*90.)*1.1*(.6+.4*sin(a+uT*.2));
 float jag=(n(vec2(p.y*3.1,1.))-.5)*.16+(n(vec2(p.y*11.,5.))-.5)*.05;float w=(.012+.030*n(vec2(p.y*6.,uT*.25)))*uOpen*smoothstep(1.02,.2,abs(p.y));float tx=abs(p.x-jag*smoothstep(.0,.5,abs(p.y)));float tear=smoothstep(w,w*.25,tx)*step(R0,r);col+=(uA+vec3(.9))*tear*2.2+uA*exp(-tx*13.)*.55*uOpen*smoothstep(1.05,.3,abs(p.y))*smoothstep(R0-.02,R0+.08,r);
 col*=smoothstep(R0-.012,R0+.004,r)+.0;col*=smoothstep(1.,.62,abs(p.y))*smoothstep(1.55,1.0,abs(p.x));gl_FragColor=vec4(col*uK,1.);
 #include <tonemapping_fragment>
}`;

export function createRift(room) {
  const g = new THREE.Group();
  g.name = 'herida';
  const u = {
    uT: { value: 0 },
    uK: { value: 0.72 },
    uOpen: { value: 1 },
    uA: { value: new THREE.Color(0.62, 0.42, 1.55) },
    uB: { value: new THREE.Color(1.9, 0.95, 0.34) },
  };
  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(190, 122),
    new THREE.ShaderMaterial({
      name: 'cielo_herida',
      uniforms: u,
      depthWrite: false,
      fog: false,
      vertexShader:
        'varying vec2 v;void main(){v=(uv-.5)*2.*vec2(1.5625,1.);gl_Position=vec4(position.xy,0.,1.);}',
      depthTest: false,
      fragmentShader: FS,
    }),
  );
  // Se pinta aparte, a menor tamaño y unas quince veces por segundo: va tan despacio que no se nota, y la pantalla
  // solo copia la imagen donde no hay nada delante.
  const target = new THREE.WebGLRenderTarget(1024, 656, {
    type: THREE.HalfFloatType,
    depthBuffer: false,
  });
  const quad = new FullScreenQuad(sky.material);
  sky.material = new THREE.ShaderMaterial({
    name: 'cielo_herida_copia',
    uniforms: { t: { value: target.texture } },
    depthWrite: false,
    fog: false,
    vertexShader:
      'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:
      'uniform sampler2D t;varying vec2 v;void main(){gl_FragColor=vec4(texture2D(t,v).rgb,1.);}',
  });
  let next = 0;
  sky.renderOrder = 50;
  sky.frustumCulled = false;
  sky.userData.keep = true;
  g.add(sky);
  // islas: solo siluetas con canto iluminado
  setSeed(311);
  const b = Bag();
  const W = (x, y, z) => [x * 0.7071 - z * 0.7071, y, -(x * 0.7071) - z * 0.7071]; // x = derecha de pantalla, z = hacia el fondo

  const isle = (x, y, z, s) => {
    for (let i = 0; i < 9; i++) {
      const a = R(0, 6.28);
      const q = R(0, 1.5) * s;
      const k = R(0.8, 1.7) * s;
      const p = W(
        x + Math.cos(a) * q,
        y - R(0, 1.6) * s * (1 - (q / s) * 0.4),
        z + Math.sin(a) * q,
      );
      b.add(
        'wall',
        block(k * 1.5, k * R(0.8, 1.5), k * 1.2, {
          b: 0.3 * s,
          amp: 0.28 * s,
          step: 1.2,
        }),
        xf(...p, a, R(-0.3, 0.3), R(-0.3, 0.3)),
        { tint: R(0.45, 0.8) },
      );
    }
  };

  isle(-21, -3, 12, 2.6);
  isle(22, -5, 10, 3);
  isle(-30, 3, 26, 3.6);
  isle(31, 1, 24, 3.2);
  isle(-15, -11, 6, 2.2);
  isle(16, -12, 5, 2.4);
  isle(-24, -14, 2, 2);
  isle(25, -15, 0, 2);

  const col = (x, y, z, h, r, lean) => {
    const p = W(x, y, z);

    for (let i = 0; i < h; i++) {
      b.add(
        'wall',
        block(r * (2 - i * 0.03), 2.2, r * (2 - i * 0.03), {
          b: 0.22,
          amp: 0.12,
          step: 1,
        }),
        xf(
          p[0] + lean * i * 0.7,
          p[1] + i * 2.25,
          p[2] - lean * i * 0.7,
          0.78 + i * 0.04,
          0,
          lean * 0.3,
        ),
        { tint: R(0.5, 0.75) },
      );
    }
  };

  col(-21.5, -1, 12.5, 6, 1.1, -0.1);
  col(22.4, -3, 10.5, 7, 1.2, 0.08);
  col(-18.7, -1, 14, 3, 0.9, 0.05);
  col(30.5, 3, 24, 5, 1.3, -0.08);
  col(-30, 6, 26, 5, 1.3, 0.1);

  const chain = (A, B, sag, n, s) => {
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const p = W(
        A[0] + (B[0] - A[0]) * t,
        A[1] + (B[1] - A[1]) * t - Math.sin(t * Math.PI) * sag,
        A[2] + (B[2] - A[2]) * t,
      );
      b.add(
        'iron',
        new THREE.TorusGeometry(0.62 * s, 0.17 * s, 5, 9).scale(1.5, 1, 1),
        xf(...p, 0.78, i % 2 ? 1.57 : 0, (B[1] - A[1]) * 0.02),
        { grime: false, tint: 1.1 },
      );
    }
  };

  chain([-22, 8, 13], [-6, 13, 15], 3.4, 17, 0.8);
  chain([23, 9, 11.5], [6, 12, 15], 3.8, 18, 0.8);
  chain([-30, 14, 26], [0, 24, 22], 5, 30, 1);
  chain([30, 12, 24], [0, 24, 22], 6, 30, 1);
  b.build(g, room.mats);
  g.traverse((o) => {
    if (o.isMesh && o !== sky) {
      o.castShadow = false;
      o.layers.disable(5);
      o.userData.keep = true;
    }
  });
  return {
    g,
    u,
    sky,
    place(cam) {
      sky.quaternion.copy(cam.quaternion);
    },
    update(t, renderer) {
      u.uT.value = t % 1000;

      if (renderer && (t >= next || t < next - 1)) {
        next = t + 1 / 15;
        const before = renderer.getRenderTarget();
        renderer.setRenderTarget(target);
        quad.render(renderer);
        renderer.setRenderTarget(before);
      }
    },
  };
}
