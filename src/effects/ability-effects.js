// HALLGRIM — efectos de habilidades: telégrafos de suelo, destrezas y jefes. Comparte lotes, partículas y sólidos con effects.js y element-effects.js.
import * as THREE from 'three';

const TAU = Math.PI * 2;

/* ───── telégrafo ─────
   Un lote instanciado dibujado dos veces: relleno+borde bajo los efectos, y solo el borde/frente por encima de ellos (así fuego y humo no lo tapan).
   Campo de distancia en METROS: borde de grosor constante. vQ=(forma,t,imparable,I) vR=(r|len, r0|w|arco, destello, r0 del cono) */
const TVS = `attribute vec3 iP,iX,iY,iC;attribute vec4 iQ,iR;varying vec2 vP;varying vec3 vC;flat varying vec4 vQ,vR;
void main(){vQ=iQ;vR=iR;vC=iC;vec2 h=vec2(length(iX),length(iY));float s=iQ.x;float off=s>2.5?(iR.y<3.1?iR.x*.5:0.):s>1.5?iR.x*.5:0.;vP=position.xy*h+vec2(off,0.);vec4 mv=viewMatrix*vec4(iP+iX*position.x+iY*position.y,1.);mv.xyz+=normalize(-mv.xyz)*.08;gl_Position=projectionMatrix*mv;}`;
const TFS = `uniform sampler2D noise;uniform float uT,uTop;varying vec2 vP;varying vec3 vC;flat varying vec4 vQ,vR;
#define S(a,b,x) smoothstep(a,b,x)
void main(){int sh=int(vQ.x+.5);float t=vQ.y,un=vQ.z,I=vQ.w,R=vR.x,fl=vR.z,l=length(vP),d,u,f; // d: distancia al borde (dentro>0) · u: coordenada de llenado en m · f: frente en m
 if(sh==0){d=R-l;u=l;f=R*t;}
 else if(sh==1){d=min(R-l,l-vR.y);u=l-vR.y;f=(R-vR.y)*t;}
 else if(sh==2){d=min(min(vP.x,R-vP.x),vR.y*.5-abs(vP.y));u=vP.x;f=R*t;}
 else{float an=vR.y*.5-abs(atan(vP.y,vP.x));float sd=an>1.5707?l:an<-1.5707?-l:l*sin(an);d=vR.y>6.2?R-l:min(R-l,sd);if(vR.w>.01)d=min(d,l-vR.w);u=l;f=mix(vR.w,R,t);}
 vec2 np=vP*.11;float nA=textureLod(noise,np*1.3+.2,0.).r,nB=textureLod(noise,np*3.1,0.).g;d+=((nA-.5)*.16+(nB-.5)*.07)*mix(.12,1.25,un); // lo imparable es una grieta; lo que se para, un arco limpio
 float px=max(fwidth(vP.x),fwidth(vP.y))*.75,w=max(.05,px*1.5);if(d<-.32)discard;
 float late=S(.72,1.,t),pul=.5+.5*sin(uT*mix(9.,26.,late));
 vec3 base=mix(vec3(.80,.86,.94),vec3(.90,.045,.012),un),hot=mix(vec3(1.,1.,.98),vec3(1.,.36,.13),un); // señales fijas: pálido se para, rojo se esquiva
 float in1=S(-px,px,d),line=1.-S(w-px,w+px,abs(d-w)); // borde nítido, siempre hacia dentro
 float w2=max(.018,px*.8);float line2=(1.-S(w2-px*.7,w2+px*.7,abs(d-w*3.6)))*in1; // filo interior
 float shd=(1.-S(.0,.17+px,abs(d-w)-w)); // contorno negro: contraste sobre cualquier fondo
 float fr=1.-S(w*.8-px,w*.8+px,abs(u-f));fr*=in1*step(.02,t)*(1.-step(.001,fl));
 float done=S(px,-px,u-f)*in1;
 // textura: imparable = franjas diagonales; parable = muescas limpias
 float hx=(vP.x+vP.y)*.7071;float stripe=S(.5-px*2.,.5+px*2.,abs(fract(hx*1.25-uT*.35)-.5)*2.);float dots=S(.80,.9,sin(hx*7.)*sin((vP.x-vP.y)*.7071*7.));
 float vein=pow(max(0.,1.-abs(textureLod(noise,np*1.7+vec2(uT*.004,0.),0.).r-textureLod(noise,np.yx*2.3,0.).g)*3.2),5.);float pat=vein*(.55+.45*pul)*mix(.1,1.2,un);float n=textureLod(noise,vP*.13,.5).r;float inner=exp(-max(d,0.)*2.3);
 vec3 c;float a;
 vec3 lc=mix(base*1.12,hot*1.2,late*pul*.75);
 if(uTop>.5){float e=max(line*(.35+.75*S(.35,.6,nB*.6+nA*.45)),fr*.8);a=e*(.80+.2*late);c=mix(lc,hot*1.15,fr*(1.-line))*a;}
 else{float fa=in1*(.13+.34*pat+.17*inner)+done*(.15+.42*pat+.08*late*pul);
  c=mix(base,hot,pat*(.25+.5*late))*(.16+.55*n*n+.9*pat)*fa;c+=mix(base*.5,vC*.5,un)*line2;a=clamp(fa*1.05+line2*.4,0.,.72);
  a=max(a,shd*.72);line*=.40+.70*S(.35,.6,nB*.6+nA*.45);c=mix(c,lc,line);a=max(a,line);c+=base*exp(-abs(d-w)*7.)*.20;c=mix(c,hot*1.15,fr*.9);a=max(a,fr*.9);c+=base*exp(-abs(u-f)*5.)*step(u,f)*in1*.28;}
 if(fl>0.){float k=1.-fl;k*=k;float fill=in1*k;float ex=exp(-max(-d,0.)*9.)*step(d,0.)*k;c=c*k+mix(base,hot,k*.75)*(fill*(.55+.5*n)+line*k*.8)*(1.-uTop*.55)+base*ex*.7*(1.-uTop);a=clamp(a*k+fill*.42,0.,1.);}
 c*=I;a*=I;if(a<.006&&c.r<.006)discard;gl_FragColor=vec4(c,a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
const SHAPE = { circle: 0, ring: 1, line: 2, cone: 3 };
const FLASH = 0.2;

export function createV3(K) {
  const { batch, bcard, quad, addTop, EL, clamp } = K;
  const el = (id) => EL[id];
  const Tb = batch(quad(new THREE.InstancedBufferGeometry()), 64, TVS, TFS, 3.6, THREE.DoubleSide, {
    uTop: { value: 0 },
  });
  addTop(Tb, 15, { uTop: { value: 1 } });
  const DARK = [0.5, 0.5, 0.5];
  const tels = Array.from({ length: 64 }, () => ({
    on: false,
    gen: 0,
    sh: 0,
    pos: new THREE.Vector3(),
    dir: new THREE.Vector3(1, 0, 0),
    r: 1,
    b: 0,
    r0: 0,
    dur: 1,
    t: 0,
    un: 0,
    c: DARK,
    out: -1,
  }));

  /** Aviso en el suelo; se llena en `dur` s y destella justo en el golpe. circle{r} · ring{r0,r} · line{len,w=ancho TOTAL} desde pos hacia dir · cone{r|len, arc=ángulo TOTAL, r0?}. pos/dir devueltos son vivos (se pueden mover). */
  function telegraph(
    shape,
    pos,
    {
      dir,
      r,
      r0 = 0,
      len,
      w = 1.6,
      arc = 1.6,
      dur = 0.9,
      unblockable = false,
      element,
      soft = false,
    } = {},
  ) {
    let s = tels.find((o) => !o.on);

    if (!s) {
      s = tels[0];

      for (const o of tels) {
        if (o.dur - o.t < s.dur - s.t) {
          s = o;
        }
      }
    }

    const g = ++s.gen;
    const sh = SHAPE[shape] ?? 0;
    s.on = true;
    s.sh = sh;
    s.pos.copy(pos);

    if (dir) {
      s.dir.set(dir.x, 0, dir.z);
    }

    if (!dir || s.dir.lengthSq() < 1e-6) {
      s.dir.set(1, 0, 0);
    }

    s.dir.normalize();
    s.r = sh === 2 ? (len ?? r ?? 6) : (r ?? len ?? 2.5);
    s.b = sh === 1 ? r0 : sh === 2 ? w : arc;
    s.r0 = r0;
    s.dur = Math.max(dur, 0.05);
    s.t = 0;
    s.out = -1;
    s.un = unblockable && !soft ? 1 : 0;
    s.k = soft ? 0.45 : 1;
    s.c = el(element) ? el(element).c : DARK;
    return {
      pos: s.pos,
      dir: s.dir,
      get alive() {
        return s.on && s.gen === g;
      },
      get t() {
        return s.gen === g ? Math.min(1, s.t / s.dur) : 1;
      },
      /** cancela sin destello */ end() {
        if (s.gen === g && s.on && s.out < 0) {
          s.out = 0;
        }
      },
      /** adelanta el golpe a ahora */ hit() {
        if (s.gen === g && s.on) {
          s.t = Math.max(s.t, s.dur);
        }
      },
      set(o) {
        if (s.gen !== g) {
          return;
        }

        if (o.r !== undefined || o.len !== undefined) {
          s.r = o.r ?? o.len;
        }

        if (o.r0 !== undefined) {
          s.r0 = o.r0;

          if (s.sh === 1) {
            s.b = o.r0;
          }
        }
      },
    };
  }

  function stepTel(dt) {
    for (const s of tels) {
      if (!s.on) {
        continue;
      }

      s.t += dt;
      let I = Math.min(1, s.t / 0.07 + 0.25) * s.k;
      let fl = 0;

      if (s.out >= 0) {
        s.out += dt;
        I *= 1 - s.out / 0.14;

        if (I <= 0) {
          s.on = false;
          continue;
        }
      } else if (s.t >= s.dur) {
        fl = (s.t - s.dur) / FLASH + 0.001;

        if (fl >= 1) {
          s.on = false;
          continue;
        }
      }

      const m = 0.34;
      const l = Math.hypot(s.dir.x, s.dir.z) || 1;
      const dx = s.dir.x / l;
      const dz = s.dir.z / l;
      let hx = s.r + m;
      let hy = hx;
      let off = 0;

      if (s.sh === 2) {
        hx = s.r * 0.5 + m;
        hy = s.b * 0.5 + m;
        off = s.r * 0.5;
      } else if (s.sh === 3 && s.b < 3.1) {
        hx = s.r * 0.5 + m;
        hy = s.r * Math.sin(s.b * 0.5) + m;
        off = s.r * 0.5;
      }

      bcard(
        Tb,
        s.sh,
        s.pos.x + dx * off,
        0.04,
        s.pos.z + dz * off,
        dx * hx,
        0,
        dz * hx,
        -dz * hy,
        0,
        dx * hy,
        s.c,
        Math.min(1, s.t / s.dur),
        s.un,
        I,
        s.r,
        s.b,
        fl,
        s.r0,
      );
    }
  }

  /* ───── geometrías propias ───── */
  const {
    volumes,
    rnd,
    sst,
    cnt,
    T,
    D,
    solid,
    putSolid,
    prop,
    debris,
    putDecal,
    smoke,
    sparks,
    flash,
    pulse,
    getRib,
    pushRib,
    finish,
    BURST,
    tcard,
    heat,
    angOf,
  } = K;
  const { BOUNCE, FLICK, SOFT, COOL } = K.FL;
  const { ice, stone, arrows } = K.solids;
  const {
    flat,
    bill,
    stand,
    along,
    tFlat,
    tStand,
    tShell,
    mt,
    gl,
    puff,
    flames,
    dark,
    embers,
    motes,
    shards,
    leaves,
    rocks,
    bolt,
    later,
    nova0,
    nova,
    PT,
    Vb,
    Sb,
    root,
    slab,
    C,
  } = K.P;
  const { VOID, ROCK, BLACKSMOKE, FROSTMIST, POISON, CLOUD } = C;
  const F = EL.fuego;
  const I_ = EL.hielo;
  const G_ = EL.tierra;
  const S_ = EL.sombra;
  const L_ = EL.luz;
  const ID = Object.keys(EL);
  const elm = (id, d) => EL[id] || EL[d];
  const SM = [2, 3, 13];
  const sm = () => SM[(Math.random() * 3) | 0];

  // triángulo orientado hacia fuera de un punto interior
  const outTri = (Pp, Gg) => (a, b, c, g, cx, cy, cz) => {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const s =
      nx * (a[0] + b[0] + c[0] - 3 * cx) +
      ny * (a[1] + b[1] + c[1] - 3 * cy) +
      nz * (a[2] + b[2] + c[2] - 3 * cz);
    Pp.push(...a, ...(s >= 0 ? b : c), ...(s >= 0 ? c : b));
    Gg.push(...(s >= 0 ? g : [g[0], g[2], g[1]]));
  };

  function geoFang() {
    const Pp = [];
    const Gg = [];
    const t = outTri(Pp, Gg);
    const n = 6;
    const m = 7;
    const rg = [];

    for (let i = 0; i <= n; i++) {
      const k = i / n;
      const r = 0.19 * (1 - k) ** 0.72 + 0.003;
      const cz = 0.42 * k * k;
      const a = [];

      for (let j = 0; j < m; j++) {
        const q = (j / m) * TAU;
        const e = 1 + 0.13 * (j % 2);
        a.push([Math.cos(q) * r * e * 0.85, k, cz + Math.sin(q) * r * e]);
      }

      rg.push([a, cz, k]);
    }

    for (let i = 0; i < n; i++) {
      const [A, z0, y0] = rg[i];
      const [B, z1, y1] = rg[i + 1];
      const g0 = (1 - y0) ** 3;
      const g1 = (1 - y1) ** 3;

      for (let j = 0; j < m; j++) {
        const k = (j + 1) % m;
        t(A[j], A[k], B[k], [g0, g0, g1], 0, (y0 + y1) / 2, (z0 + z1) / 2);
        t(A[j], B[k], B[j], [g0, g1, g1], 0, (y0 + y1) / 2, (z0 + z1) / 2);
      }
    }

    return finish(Pp, Gg);
  }

  function geoSword() {
    // punta en y=0, 2.15 m; canal rúnico que brilla
    const Pp = [];
    const Gg = [];
    const t = outTri(Pp, Gg);
    const sec = [
      [0, 0.001],
      [0.16, 0.085],
      [0.5, 0.1],
      [1.5, 0.125],
    ];
    const pt = (y, w) => [
      [w, y, 0],
      [w * 0.32, y, 0.022],
      [-w * 0.32, y, 0.022],
      [-w, y, 0],
      [-w * 0.32, y, -0.022],
      [w * 0.32, y, -0.022],
    ];
    const gw = [0, 0.75, 0.75, 0, 0.75, 0.75];

    for (let i = 0; i < 3; i++) {
      const A = pt(...sec[i]);
      const B = pt(...sec[i + 1]);
      const cy = (sec[i][0] + sec[i + 1][0]) / 2;

      for (let j = 0; j < 6; j++) {
        const k = (j + 1) % 6;
        t(A[j], A[k], B[k], [gw[j], gw[k], gw[k]], 0, cy, 0);
        t(A[j], B[k], B[j], [gw[j], gw[k], gw[j]], 0, cy, 0);
      }
    }

    const box = (x0, x1, y0, y1, z) => {
      const c = [
        [x0, y0, -z],
        [x1, y0, -z],
        [x1, y1, -z],
        [x0, y1, -z],
        [x0, y0, z],
        [x1, y0, z],
        [x1, y1, z],
        [x0, y1, z],
      ];
      const o = [0, 0, 0];
      const X = (x0 + x1) / 2;
      const Y = (y0 + y1) / 2;

      for (const [a, b, d, e] of [
        [0, 1, 2, 3],
        [4, 5, 6, 7],
        [0, 1, 5, 4],
        [3, 2, 6, 7],
        [0, 3, 7, 4],
        [1, 2, 6, 5],
      ]) {
        t(c[a], c[b], c[d], o, X, Y, 0);
        t(c[a], c[d], c[e], o, X, Y, 0);
      }
    };

    box(-0.34, 0.34, 1.48, 1.57, 0.04);
    box(-0.4, -0.3, 1.42, 1.6, 0.055);
    box(0.3, 0.4, 1.42, 1.6, 0.055);
    box(-0.035, 0.035, 1.57, 2.0, 0.035);
    box(-0.075, 0.075, 2.0, 2.13, 0.06);
    return finish(Pp, Gg);
  }

  const fang = solid(geoFang(), 72, 0x7d7360, 0.62, 0, 0.1, true);
  const swords = solid(geoSword(), 40, 0x59616e, 0.32, 0.75, 0.35, true);

  const M = new THREE.Matrix4();
  const Q = new THREE.Quaternion();
  const Q2 = new THREE.Quaternion();
  const E = new THREE.Euler();
  const S = new THREE.Vector3();
  const W = new THREE.Vector3();
  const A = new THREE.Vector3();
  const B = new THREE.Vector3();
  const N = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  const ZP = new THREE.Vector3(0, 0, 1);
  const loc = (t, o) => (t.isObject3D ? t.getWorldPosition(o) : o.copy(t));
  const pool = (n, f) =>
    Array.from({ length: n }, () => ({
      on: false,
      gen: 0,
      t: 0,
      out: -1,
      ...f(),
    }));
  const hold = (t) => (t.isObject3D ? t : new THREE.Vector3().copy(t));

  const grab = (a) => {
    let s = null;

    for (const o of a) {
      if (!o.on) {
        s = o;
        break;
      }
    }

    if (!s) {
      s = a[0];

      for (const o of a) {
        if (o.t > s.t) {
          s = o;
        }
      }
    }

    s.gen++;
    s.on = true;
    s.t = 0;
    s.out = -1;
    return s;
  };

  // dirección: Vector3 o ángulo como rotation.y → (sin a, cos a)
  const dirOf = (d, o) => {
    if (typeof d === 'number') {
      o.set(Math.sin(d), 0, Math.cos(d));
    } else if (d) {
      o.set(d.x, 0, d.z);
    } else {
      o.set(0, 0, 1);
    }

    if (o.lengthSq() < 1e-6) {
      o.set(0, 0, 1);
    }

    return o.normalize();
  };

  const back = (o, a = 1.9) => 1 + (a + 1) * (o - 1) ** 3 + a * (o - 1) ** 2;

  const drops = (n, x, y, z, v, up, c, k = 3, s = 0.05) => {
    for (let i = cnt(n); i--;) {
      const a = rnd(TAU);
      const q = v * rnd(0.3, 1);
      gl(
        T.ember,
        x,
        y,
        z,
        Math.cos(a) * q,
        up * rnd(0.5, 1),
        Math.sin(a) * q,
        rnd(0.7, 1.2),
        s * rnd(0.6, 1.3),
        s * 0.4,
        c,
        k,
        1,
        12,
        0.25,
        0.022,
        BOUNCE | COOL,
      );
    }
  };

  const BLOOD = [0.1, 0.002, 0.003];
  const LIFE = [1, 0.035, 0.05];
  const LIFEH = [1, 0.22, 0.16];
  const RAGE = [1, 0.045, 0.02];
  const ZEROC = [0, 0, 0];

  /* ───── géiser ───── */
  function geyser(pos, { element = 'fuego', scale = 1 } = {}) {
    const e = elm(element, 'fuego');
    const s = scale;
    loc(pos, A);
    const x = A.x;
    const z = A.z;
    heat(x, 1.1 * s, z, 0.3 * s, 1.5 * s, 0.7, 0.45);
    volumes.spawn('column', x, 0, z, { size: 5 * s, ...CLOUD[e.i], alpha: 0.7 });

    if (e.i === 0) {
      tStand(13, x, 0, z, 0.62 * s, 3.4 * s, e.c, 1, 0.62);
      later(0.05, () => tStand(13, x + rnd(-0.12, 0.12), 0, z, 0.42 * s, 2.4 * s, e.c, 1, 0.5));
      tFlat(0, x, z, 0.95 * s, e.c, 1, 1.5, 1);
      tShell(3, x, 0.15, z, 0.3 * s, e.c, 1, 0.24, 0.8, 0.7);
      drops(16 * s, x, 0.5, z, 2.6, 8 * Math.sqrt(s), e.c, 2.8, 0.055 * s);
      rocks(5 * s, x, 0, z, 2.4, 6.5, 0.13 * s, e.c, 1.8);
      smoke(3, x, 1.2 * s, z, 0.7, 2.2, 0.25 * s, 0.75 * s, 1.1, BLACKSMOKE, 1, 0.6);
      embers(9 * s, x, 0.4, z, 0.35, e.hot, 4.5, 1);
      putDecal(D.scorch, x, z, 1.7 * s, 1.7 * s, rnd(TAU), 9, 0, e.c, 2.4, 1, 0.05);
    } else if (e.i === 1) {
      prop(true, x, z, 1.25 * s, 2.1 * s, 1.25 * s, 0.05, rnd(6), 0.05, 0, 0.7, e.c, 1);

      for (let i = 0; i < 5; i++) {
        mt(
          SM[i % 3],
          x,
          0.3,
          z,
          rnd(-0.4, 0.4),
          rnd(3, 6.5) * s,
          rnd(-0.4, 0.4),
          0.8,
          0.22 * s,
          0.75 * s,
          FROSTMIST,
          0.9,
          0.45,
          2,
          1.8,
          0,
          SOFT,
          0.2,
          1,
        );
      }

      shards(18 * s, x, 0.6, z, 2.6, 7, 0.06 * s);
      nova0(x, z, e, 1.3 * s, 0.3, 0.8);
    } else if (e.i === 2) {
      for (let i = 0; i < 4; i++) {
        bolt(
          x + rnd(-0.1, 0.1),
          0.05,
          z + rnd(-0.1, 0.1),
          x + rnd(-0.8, 0.8) * s,
          rnd(2.4, 3.6) * s,
          z + rnd(-0.8, 0.8) * s,
          0.11 * s,
          rnd(0.2, 0.36),
          e.c,
          3,
          i * 0.04,
          0.12,
        );
      }

      sparks(22 * s, x, 0.1, z, 0, 1, 0, 0.4, 5, 13, e.c, 4, 0.5, 0.02);
      nova0(x, z, e, 1.4 * s, 0.3, 1);
    } else if (e.i === 3) {
      prop(slab, x, z, 1.1 * s, 2 * s, 1.1 * s, 0.06, rnd(6), 0.06, 0, 0.7, e.c, 0.9);

      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU;
        prop(
          false,
          x + Math.cos(a) * 0.6 * s,
          z + Math.sin(a) * 0.6 * s,
          0.4 * s,
          0.7 * s,
          0.35 * s,
          Math.sin(a) * 0.6,
          -a,
          -Math.cos(a) * 0.6,
          0.03,
          0.7,
          e.c,
          0.3,
        );
      }

      rocks(11 * s, x, 0.3, z, 2.6, 8, 0.15 * s);
      smoke(6, x, 0.3, z, 1, 3, 0.3 * s, 0.9 * s, 1.1, ROCK, 1, 0.55);
      leaves(5, x, 0.6, z, 2, 5);
    } else if (e.i === 4) {
      tStand(10, x, 0, z, 0.75 * s, 3.3 * s, VOID, 1, 0.7);
      dark(8, x, 0.3, z, 0.25, 0.8, 4.5, 0.34 * s, 0.7);
      nova0(x, z, e, 1.4 * s, 0.34, 0.9);
    } else {
      tStand(2, x, 0, z, 0.5 * s, 5 * s, e.c, 0.95, 0.5, 0.6).narrow = 1;
      tFlat(8, x, z, 0.95 * s, e.c, 1, 0.6, 1);
      motes(12 * s, x, 0.1, z, 0.5 * s, e.c, 3.4, 0.9);
    }

    pulse(x, 1.2 * s, z, e.c, e.i === 4 ? 6 : e.i === 3 ? 5 : 24 * s, 0.3);
  }

  /** grieta que late cada vez más rápido durante `dur` */
  function fissure(pos, dir, { element = 'fuego', len = 8, dur = 1.4 } = {}) {
    const e = elm(element, 'fuego');
    loc(pos, A);
    dirOf(dir, N);
    const x = A.x;
    const z = A.z;
    const dx = N.x;
    const dz = N.z;
    const o = putDecal(
      D.crackL,
      x + dx * len * 0.5,
      z + dz * len * 0.5,
      len * 1.05,
      Math.min(1.9, len * 0.3),
      angOf(dx, dz),
      dur + 6,
      0,
      e.c,
      3.6,
      0.9,
      0.14,
    );
    o.beat = dur;
    const n = Math.round(dur / 0.09);

    for (let i = 0; i < n; i++) {
      later(i * 0.09, () => {
        const q = rnd(len);

        if (e.i === 0) {
          embers(2, x + dx * q, 0.03, z + dz * q, 0.15, e.hot, 1.6, 0.8);

          if (i % 3 === 0) {
            flames(1, x + dx * q, 0.05, z + dz * q, 0.1, 0.2, 1, 0.16, 0.4);
          }
        } else {
          motes(1, x + dx * q, 0.03, z + dz * q, 0.2, e.c, 1, 0.8);
        }
      });
    }
  }

  /* ───── muralla: arco convexo hacia dir ───── */
  const walls = pool(5, () => ({
    n: 0,
    x: 0,
    z: 0,
    dur: 1,
    e: I_,
    p: new Float32Array(26 * 8),
  }));

  function wall(pos, dir, { element = 'hielo', len = 5, dur = 5 } = {}) {
    const w = grab(walls);
    const g = w.gen;
    const e = (w.e = elm(element, 'hielo'));
    const q = w.p;
    loc(pos, A);
    dirOf(dir, N);
    const dx = N.x;
    const dz = N.z;
    const x = (w.x = A.x);
    const z = (w.z = A.z);
    const m = (w.n = Math.min(26, Math.round(len * 4.2)));
    const R = len * 0.85;
    w.dur = dur;

    for (let i = 0; i < m; i++) {
      const u = ((i + 0.5) / m) * 2 - 1;
      const a = (u * len * 0.5) / R;
      const row = i % 2;
      const lat = Math.sin(a) * (R + row * 0.18);
      const fw = (Math.cos(a) - 1) * R + (row ? 0.16 : -0.1);
      const o = i * 8;
      q[o] = x + dx * fw + dz * lat;
      q[o + 1] = z + dz * fw - dx * lat;
      q[o + 2] = (row ? 1.45 : 2.15) * (1 - 0.32 * u * u) * rnd(0.86, 1.14);
      q[o + 3] = Math.atan2(dx, dz) + a + rnd(-0.3, 0.3);
      q[o + 4] = (row ? 0.2 : -0.05) + rnd(-0.06, 0.06);
      q[o + 5] = -u * 0.22 + rnd(-0.07, 0.07);
      q[o + 6] = Math.abs(u) * 0.16;
      q[o + 7] = rnd(0.95, 1.25);
      later(q[o + 6], () => {
        if (e.i === 1) {
          puff(1, q[o], 0.1, q[o + 1], 0.15, 1.2, 0.5, 0.2, 0.65, 0.8, FROSTMIST, 0.85, 0.42);

          if (row) {
            shards(2, q[o], 0.5, q[o + 1], 2, 3, 0.05);
          }
        } else {
          rocks(1, q[o], 0, q[o + 1], 2, 3.5, 0.12);
        }
      });
    }

    putDecal(D.crackL, x, z, len * 1.1, 1.3, angOf(dz, -dx), dur + 3, 0, e.c, 2.2, 1.2, 0.16);
    pulse(x, 1, z, e.c, 20, 0.3);
    return {
      pos: new THREE.Vector3(x, 0, z),
      get alive() {
        return w.on && w.gen === g;
      },
      end() {
        if (w.gen === g && w.on && w.out < 0) {
          w.out = 0;
        }
      },
      shatter(v) {
        if (w.gen !== g || !w.on) {
          return;
        }

        w.on = false;

        if (v) {
          dirOf(v, B);
        } else {
          B.set(dx, 0, dz);
        }

        const fx = B.x;
        const fz = B.z;
        const c = e.c;

        for (let i = 0; i < w.n; i++) {
          const o = i * 8;
          const h = q[o + 2];

          for (let k = 0; k < (K.qual < 1 ? 2 : 4); k++) {
            debris(
              e.i === 1,
              q[o],
              h * (0.15 + 0.24 * k),
              q[o + 1],
              fx * rnd(5, 12) + rnd(-2, 2),
              rnd(0.5, 4),
              fz * rnd(5, 12) + rnd(-2, 2),
              rnd(0.12, 0.3),
              c,
              1,
            );
          }

          if (i % 2) {
            puff(
              1,
              q[o],
              0.6,
              q[o + 1],
              0.2,
              1.5,
              0.6,
              0.25,
              0.85,
              0.9,
              e.i === 1 ? FROSTMIST : ROCK,
              0.9,
              0.45,
            );

            for (let k = cnt(4); k--;) {
              mt(
                T.crystal,
                q[o],
                rnd(0.3, h),
                q[o + 1],
                fx * rnd(6, 15),
                rnd(-0.5, 3),
                fz * rnd(6, 15),
                rnd(0.4, 0.8),
                rnd(0.05, 0.1),
                0.02,
                e.hot,
                rnd(0.5, 1),
                1,
                9,
                0.6,
                0.012,
                BOUNCE,
              );
            }
          }
        }

        tFlat(22, x, z, 6, c, 0.9, 0.36, 1, 0.16, 0, Math.atan2(-fz, fx));
        heat(x + fx, 1, z + fz, 0.5, 3.4, 0.9, 0.35);
        sparks(18, x, 1, z, fx, 0.2, fz, 0.8, 4, 12, e.hot, 3, 0.4, 0.018);
        pulse(x, 1.2, z, c, 34, 0.25);
      },
    };
  }

  function stepWalls(dt) {
    for (const w of walls) {
      if (!w.on) {
        continue;
      }

      w.t += dt;

      if (w.t >= w.dur && w.out < 0) {
        w.out = 0;
      }

      let f = 1;

      if (w.out >= 0) {
        w.out += dt;
        f = 1 - w.out / 0.5;

        if (f <= 0) {
          w.on = false;
          continue;
        }
      }

      const k = w.e.i === 3 ? slab : ice;
      const q = w.p;

      for (let i = 0; i < w.n; i++) {
        const o = i * 8;
        const r = clamp((w.t - q[o + 6]) / 0.16);

        if (r <= 0) {
          continue;
        }

        const h = q[o + 2];
        const b = back(r, 1.4);
        M.compose(
          S.set(q[o], -0.05 - h * (1 - Math.min(b, 1)) - h * (1 - f) * (1 - f), q[o + 1]),
          Q.setFromEuler(E.set(q[o + 4], q[o + 3], q[o + 5], 'YXZ')),
          W.set(h * 0.92 * q[o + 7], h * Math.max(b, 0.1), h * 0.92 * q[o + 7]),
        );
        putSolid(
          k,
          M,
          w.e.c,
          0.62 + 0.5 * Math.max(0, 1 - w.t * 2) + 0.1 * Math.sin(w.t * 2 + i),
          1.7,
          1.55,
          1.35,
        );
      }
    }
  }

  /* ───── flecha clavada que late ───── */
  const stk = pool(10, () => ({
    o: null,
    e: F,
    dur: 1,
    ph: 0,
    y: 1.2,
    d: new THREE.Vector3(),
  }));

  function sticky(target, { element = 'fuego', dur = 1.5, dir, y } = {}) {
    const s = grab(stk);
    const g = s.gen;
    s.o = hold(target);
    s.e = elm(element, 'fuego');
    s.dur = dur;
    s.ph = 0;
    s.y = y ?? (target.isObject3D ? 1.15 : target.y);

    if (dir) {
      s.d.copy(dir).normalize();
    } else {
      s.d.set(-0.6, -0.35, -0.7).normalize();
    }

    return {
      end() {
        if (s.gen === g) {
          s.on = false;
        }
      },
    };
  }

  function stepStk(dt) {
    for (const s of stk) {
      if (!s.on) {
        continue;
      }

      s.t += dt;

      if (s.t > s.dur + 0.4 || (s.o.isObject3D && !s.o.parent)) {
        s.on = false;
        continue;
      }

      const k = clamp(s.t / s.dur);
      const c = s.e.c;
      const d = s.d;
      loc(s.o, A);
      const x = A.x;
      const y = s.y;
      const z = A.z;
      s.ph += dt * (2.2 + 13 * k * k);
      const nb = s.ph >= 1;

      if (nb) {
        s.ph %= 1;
      }

      const b = (1 - s.ph) ** 2.5;
      const tx = x - d.x * 0.42;
      const ty = y - d.y * 0.42;
      const tz = z - d.z * 0.42;
      M.compose(
        S.set(x - d.x * 0.36, y - d.y * 0.36, z - d.z * 0.36),
        Q.setFromUnitVectors(ZP, d),
        W.set(1.35, 1.35, 1.35),
      );
      putSolid(arrows, M, c, 1.5 + b * 5);
      const R = 0.24 + 0.34 * b + 0.12 * k;
      bill(5, tx, ty, tz, R, R, c, 1, 0, 0.35 + b, s.e.i, s.t * 3, 0.05);
      bill(1, tx, ty, tz, 0.13 + 0.15 * b, 0.13 + 0.15 * b, c, 0, 0, 0.7 + b * 0.8, 1);
      flat(21, x, z, 1.15 + 0.35 * k, 0, c, k, 0.3, 0.6 + 0.5 * b);

      if (nb) {
        flash(T.star, tx, ty, tz, 0.3 + 0.35 * k, 0.1, s.e.hot, 1.3, 0.08);
        sparks(3 + 5 * k, tx, ty, tz, 0, 0.5, 0, 1, 1.5, 5, c, 3.6, 0.3, 0.015);
        pulse(tx, ty, tz, c, 5 + 14 * k, 0.1);
      }

      if (Math.random() < dt * (12 + 30 * k) * K.qual) {
        if (s.e.i === 0) {
          embers(1, tx, ty, tz, 0.06, s.e.hot, 1.6, 0.6);
        } else {
          motes(1, tx, ty - 0.2, tz, 0.1, c, 0.6, 0.5);
        }
      }
    }
  }

  /* ───── ataduras ───── */
  const teth = pool(14, () => ({ a: null, b: null, e: G_, z: 0, seed: 0 }));

  function tether(getA, getB, { element = 'tierra' } = {}) {
    const s = grab(teth);
    const g = s.gen;
    s.a = getA;
    s.b = getB;
    s.e = elm(element, 'tierra');
    s.z = 0;
    s.seed = rnd(TAU);
    return {
      end() {
        if (s.gen === g && s.on && s.out < 0) {
          s.out = 0;
        }
      },
    };
  }

  let tpx = 0;
  let tpz = 0;
  let tsag = 0;

  const tAt = (s, u, o) => {
    const w = Math.sin(u * Math.PI);
    const q = 0.13 * Math.sin(u * 9 + s.seed + s.t * 2) * w;
    o.lerpVectors(A, B, u);
    o.y -= tsag * w * (1 + 0.1 * Math.sin(s.t * 9));
    o.x += tpx * q;
    o.z += tpz * q;
    return o;
  };

  function stepTeth(dt) {
    for (const s of teth) {
      if (!s.on) {
        continue;
      }

      s.t += dt;
      let f = clamp(s.t / 0.18);

      if (s.out >= 0) {
        s.out += dt;
        f *= 1 - s.out / 0.25;

        if (f <= 0) {
          s.on = false;
          continue;
        }
      }

      const a = s.a();

      if (a) {
        A.copy(a);
      }

      const b = s.b();

      if (b) {
        B.copy(b);
      }

      if (!a || !b) {
        if (s.out < 0) {
          s.out = 0;
        }

        continue;
      }

      const L = A.distanceTo(B);
      const c = s.e.c;
      const i0 = s.e.i;

      if (L < 0.15) {
        continue;
      }

      tpx = (B.z - A.z) / L;
      tpz = -(B.x - A.x) / L;
      tsag = Math.min(0.55, 0.12 * L);

      if (i0 === 3 || i0 === 1) {
        const n = Math.min(12, Math.max(3, Math.ceil(L / 0.42)));

        for (let i = 0; i < n; i++) {
          const u0 = i / n;

          if (u0 > f) {
            break;
          }

          tAt(s, u0, S);
          tAt(s, Math.min(1, (i + 1.5) / n), W);
          N.subVectors(W, S);
          const l = N.length() || 1;
          const th = i0 === 3 ? 1.5 : 0.6;
          Q.setFromUnitVectors(UP, N.divideScalar(l)).multiply(
            Q2.setFromAxisAngle(UP, i * 2.4 + s.seed),
          );
          M.compose(S, Q, W.set(th, l, th));
          putSolid(
            i0 === 3 ? root : ice,
            M,
            c,
            0.5 + 1.6 * Math.max(0, Math.sin(s.t * 7 - i * 0.8)) ** 4,
            1.7,
            1.6,
            1.4,
          );
        }

        if (i0 === 3 && Math.random() < dt * 5) {
          tAt(s, rnd(), S);
          leaves(1, S.x, S.y, S.z, 0.4, 0.5);
        }
      } else if (i0 === 2) {
        s.z -= dt;

        if (s.z <= 0) {
          s.z = 0.07;
          bolt(A.x, A.y, A.z, B.x, B.y, B.z, 0.08, 0.11, c, 1, 0, 0.1);
        }
      } else {
        for (let i = 0; i < 9; i++) {
          tAt(s, i / 9, S);
          const x = S.x;
          const y = S.y;
          const z = S.z;
          tAt(s, Math.min(1, (i + 1.1) / 9), S);
          along(
            6,
            x,
            y,
            z,
            S.x,
            S.y,
            S.z,
            (i0 === 4 ? 0.17 : 0.2) * f,
            c,
            0,
            s.seed + i * 0.2,
            1,
            14,
            i0 === 5 ? 6 : i0,
          );
        }

        if (Math.random() < dt * 14) {
          tAt(s, rnd(), S);

          if (i0 === 4) {
            dark(1, S.x, S.y, S.z, 0.05, 0.2, 0.2, 0.14, 0.4);
          } else {
            motes(1, S.x, S.y - 0.2, S.z, 0.1, c, 0.3, 0.5);
          }
        }
      }
    }
  }

  /* ───── sagrario de hielo ───── */
  const blks = pool(4, () => ({ o: null, dur: 1, seed: 0 }));

  function breakBlk(s) {
    s.on = false;
    loc(s.o, A);
    const x = A.x;
    const z = A.z;

    for (let i = cnt(34); i--;) {
      const a = rnd(TAU);
      const v = rnd(3, 8);
      debris(
        true,
        x + Math.cos(a) * 0.4,
        rnd(0.2, 1.9),
        z + Math.sin(a) * 0.4,
        Math.cos(a) * v,
        rnd(1, 5),
        Math.sin(a) * v,
        rnd(0.12, 0.32),
        I_.c,
        1.1,
      );
    }

    shards(40, x, 1.1, z, 9, 5, 0.075);
    puff(9, x, 0.4, z, 0.4, 5, 0.7, 0.28, 0.95, 1, FROSTMIST, 0.9, 0.45);
    tShell(2, x, 1, z, 0.9, I_.c, 1, 0.3, 1.8);
    tcard(8, 1, x, 1.1, z, 1.7, 1.7, I_.hot, 1, 0.3);
    heat(x, 1, z, 0.4, 3.8, 1, 0.4);
    pulse(x, 1.3, z, I_.c, 44, 0.35);
  }

  function iceblock(target, { dur = 1.2 } = {}) {
    const s = grab(blks);
    const g = s.gen;
    s.o = hold(target);
    s.dur = dur;
    s.seed = rnd(TAU);
    loc(s.o, A);
    puff(6, A.x, 0.3, A.z, 0.3, 2, 0.5, 0.25, 0.7, 0.8, FROSTMIST, 0.9, 0.45);
    shards(10, A.x, 0.3, A.z, 2.5, 3.5, 0.05);
    pulse(A.x, 1, A.z, I_.c, 20, 0.3);
    return {
      get alive() {
        return s.gen === g && s.on;
      },
      shatter() {
        if (s.gen === g && s.on) {
          breakBlk(s);
        }
      },
      end() {
        if (s.gen === g) {
          s.on = false;
        }
      },
    };
  }

  function stepBlks(dt) {
    for (const s of blks) {
      if (!s.on) {
        continue;
      }

      s.t += dt;

      if (s.t >= s.dur) {
        breakBlk(s);
        continue;
      }

      loc(s.o, A);
      const x = A.x;
      const z = A.z;
      const k = clamp(s.t / 0.2);
      const b = back(k, 1.6);
      const cr = s.t / s.dur;

      for (let i = 0; i < 11; i++) {
        const a = s.seed + (i / 11) * TAU;
        const big = i % 3 === 0;
        const h = (big ? 2.35 : i % 3 === 1 ? 1.75 : 1.2) * b;
        const q = big ? 0.4 : 0.52;
        const sh = cr > 0.8 ? rnd(-0.015, 0.015) : 0;
        M.compose(
          S.set(x + Math.cos(a) * q + sh, -0.06, z + Math.sin(a) * q + sh),
          Q.setFromEuler(E.set(Math.sin(a) * 0.13, a * 3, -Math.cos(a) * 0.13, 'XYZ')),
          W.set(h * 0.55, h, h * 0.55),
        );
        putSolid(ice, M, I_.c, 0.4 + cr * cr * 1.1);
      }

      bcard(
        Sb,
        4,
        x,
        1.12,
        z,
        0.82 * b,
        1.3 * b,
        0.82 * b,
        0,
        0,
        0,
        I_.c,
        0,
        s.seed,
        0.95,
        0,
        0,
        0,
        0,
      );
      flat(9, x, z, 1.75, s.t * 0.7, I_.c, 0, 0.3, 0.9, k, 0.5);
      bill(5, x, 2.75, z, 0.3 * b, 0.3 * b, L_.c, 1, 0, 0.8, 1, s.t * 2, 0.05);

      if (Math.random() < dt * 20) {
        gl(
          T.plus,
          x + rnd(-0.6, 0.6),
          rnd(0.2, 1),
          z + rnd(-0.6, 0.6),
          0,
          rnd(0.8, 1.5),
          0,
          0.8,
          0.07,
          0.04,
          [0.6, 0.9, 0.6],
          1.4,
          1,
          0,
          0,
          0,
          0,
        );
      }
    }
  }

  /* ───── mandíbula ───── */
  const jw = pool(5, () => ({ x: 0, z: 0, a: 0, r: 2, e: G_, bit: false }));

  function jaws(pos, dir, { element = 'tierra', r = 2.4 } = {}) {
    const s = grab(jw);
    dirOf(dir, N);
    loc(pos, A);
    s.x = A.x;
    s.z = A.z;
    s.a = Math.atan2(N.x, N.z);
    s.r = r;
    s.e = elm(element, 'tierra');
    s.bit = false;
    putDecal(D.crackR, A.x, A.z, r * 2.3, r * 2.3, rnd(TAU), 7, 0, s.e.c, 1.6, 0.9, 0.1);
    smoke(6, A.x, 0.1, A.z, r, 0.6, 0.25, 0.8, 0.9, ROCK, 1, 0.5);
    rocks(6, A.x, 0, A.z, r, 4, 0.13);
  }

  function stepJaws(dt) {
    for (const s of jw) {
      if (!s.on) {
        continue;
      }

      s.t += dt;

      if (s.t > 0.95) {
        s.on = false;
        continue;
      }

      const t = s.t;
      const up = back(clamp(t / 0.14), 1.2);
      const sn = clamp((t - 0.17) / 0.09) ** 2;
      const dn = sst(0.7, 0.95, t);
      const n = 7;
      const r = s.r;
      const e = s.e;
      flat(18, s.x, s.z, r * 1.25, 0, ZEROC, 0, 0, 0.8 * (1 - dn), 1, 1.1);

      for (let sd = -1; sd <= 1; sd += 2) {
        for (let i = 0; i < n; i++) {
          const u = ((i + 0.5) / n) * 2 - 1 + (sd * 0.5) / n;
          const a = s.a + (sd > 0 ? 0 : Math.PI);
          const R = r * (0.95 - 0.62 * sn) * (1 - 0.22 * u * u);
          const L = u * r * 0.92;
          const dx = Math.sin(a);
          const dz = Math.cos(a);
          const h = (1.65 - 0.6 * u * u) * r * 0.5 * up;
          M.compose(
            S.set(s.x + dx * R + dz * L, -0.08 - h * 1.1 * dn, s.z + dz * R - dx * L),
            Q.setFromEuler(E.set(-0.6 + 1.12 * sn, a + Math.PI + u * 0.18, 0, 'YXZ')),
            W.set(h * 0.62, h, h * 0.62),
          );

          if (e.i === 1) {
            putSolid(fang, M, e.c, 0.8, 0.7, 1.6, 2.4);
          } else if (e.i === 4) {
            putSolid(fang, M, VOID, 1.4, 0.15, 0.1, 0.2);
          } else {
            putSolid(fang, M, e.c, 0.28);
          }
        }
      }

      if (!s.bit && t > 0.24) {
        s.bit = true;
        rocks(12, s.x, 0.7, s.z, 4, 5, 0.15, e.c, 0.3);
        smoke(7, s.x, 0.3, s.z, 2.4, 0.7, 0.3, 0.95, 1, ROCK, 1, 0.55);
        sparks(14, s.x, 0.9, s.z, 0, 0.5, 0, 1, 3, 9, F.c, 4, 0.4, 0.018);
        nova0(s.x, s.z, e, r * 1.25, 0.32, 1);
        heat(s.x, 0.8, s.z, 0.3, r * 1.3, 0.8, 0.3);

        if (e.i === 4) {
          dark(7, s.x, 0.4, s.z, 0.4, 2, 0.8, 0.4, 0.7);
        }

        if (e.i === 1) {
          shards(16, s.x, 0.7, s.z, 4, 4, 0.06);
        }

        pulse(s.x, 1, s.z, e.c, 14, 0.2);
      }
    }
  }

  /* ───── robo de vida ───── */
  const drn = pool(24, () => ({
    a: new THREE.Vector3(),
    m: new THREE.Vector3(),
    to: null,
    ty: 1.1,
    dur: 0.5,
    r: null,
    rg: 0,
  }));

  function drain(from, to, { n = 3, color } = {}) {
    loc(from, A);

    if (from.isObject3D) {
      A.y += 1.1;
    }

    const ax = A.x;
    const ay = A.y;
    const az = A.z;
    const tt = hold(to);
    loc(to, B);

    for (let i = Math.max(1, Math.round(n * K.qual)); i--;) {
      const s = grab(drn);

      if (s.r && s.r.gen === s.rg) {
        s.r.open = false;
      }

      s.a.set(ax + rnd(-0.15, 0.15), ay + rnd(-0.3, 0.3), az + rnd(-0.15, 0.15));
      s.to = tt;
      s.ty = to.isObject3D ? 1.1 : 0;
      s.m.set(
        (ax + B.x) / 2 + rnd(-1.1, 1.1),
        Math.max(ay, 1.1) + rnd(0.1, 1.3),
        (az + B.z) / 2 + rnd(-1.1, 1.1),
      );
      s.dur = rnd(0.32, 0.55);
      s.r = getRib(true, color || LIFE, 0.11, 0.2, 1.5);
      s.rg = s.r ? s.r.gen : -1;
    }

    for (let i = cnt(6); i--;) {
      mt(
        T.drop,
        ax,
        ay,
        az,
        rnd(-1.6, 1.6),
        rnd(0.2, 2.4),
        rnd(-1.6, 1.6),
        0.5,
        rnd(0.02, 0.04),
        0.01,
        BLOOD,
        1.2,
        1,
        9,
        0.5,
        0.02,
        0,
      );
    }
  }

  function stepDrn(dt) {
    for (const s of drn) {
      if (!s.on) {
        continue;
      }

      s.t += dt;
      loc(s.to, B);
      B.y += s.ty;
      const k = clamp(s.t / s.dur) ** 1.4;
      const i = 1 - k;
      const x = s.a.x * i * i + 2 * s.m.x * i * k + B.x * k * k;
      const y = s.a.y * i * i + 2 * s.m.y * i * k + B.y * k * k;
      const z = s.a.z * i * i + 2 * s.m.z * i * k + B.z * k * k;

      if (s.r && s.r.gen === s.rg && dt > 0) {
        pushRib(s.r, x, y, z, x, y + 1, z);
        s.r.len += 6 * dt;
      }

      bill(1, x, y, z, 0.075, 0.075, LIFE, 0, 0, 1.1, 1);

      if (Math.random() < dt * 26 * K.qual) {
        mt(
          T.drop,
          x,
          y,
          z,
          rnd(-0.5, 0.5),
          rnd(-0.4, 0.4),
          rnd(-0.5, 0.5),
          0.35,
          0.026,
          0.01,
          BLOOD,
          1.3,
          1,
          5,
          1,
          0.015,
          0,
        );
      }

      if (s.t >= s.dur) {
        s.on = false;

        if (s.r && s.r.gen === s.rg) {
          s.r.open = false;
        }

        s.r = null;
        flash(T.glow, x, y, z, 0.16, 0.34, LIFEH, 0.6, 0.16);

        for (let j = cnt(2); j--;) {
          gl(
            T.plus,
            x + rnd(-0.25, 0.25),
            y,
            z + rnd(-0.25, 0.25),
            0,
            rnd(0.8, 1.4),
            0,
            0.55,
            0.06,
            0.04,
            LIFEH,
            1.6,
            1,
            0,
            0,
            0,
            0,
          );
        }
      }
    }
  }

  /* ───── escudo del sacerdote · veneno · furia ───── */
  const bars = pool(4, () => ({ o: null, k: 0, p: 0, want: false }));

  function barrier(target, on = true) {
    let s = null;

    for (const b of bars) {
      if (b.on && b.o === target) {
        s = b;
      }
    }

    if (!on) {
      if (s && s.want) {
        s.want = false;
        loc(target, A);

        for (let i = cnt(10); i--;) {
          const a = rnd(TAU);
          mt(
            T.crystal,
            A.x + Math.cos(a) * 0.6,
            rnd(0.4, 1.8),
            A.z + Math.sin(a) * 0.6,
            Math.cos(a) * 2.4,
            rnd(0.5, 2.4),
            Math.sin(a) * 2.4,
            0.6,
            0.055,
            0.02,
            L_.c,
            rnd(0.6, 1.1),
            1,
            8,
            0.5,
            0,
            0,
            0,
            8,
          );
        }
      }

      return;
    }

    if (!s) {
      s = grab(bars);
      s.o = target;
      s.k = 0;
    }

    if (!s.want || s.p < 0.3) {
      loc(target, A);
      motes(3, A.x, 0.5, A.z, 0.5, L_.c, 1.2, 0.5);
    }

    s.want = true;
    s.p = 1;
  }

  function stepBars(dt) {
    for (const s of bars) {
      if (!s.on) {
        continue;
      }

      s.t += dt;
      s.k = clamp(s.k + (s.want ? dt * 6 : -dt * 7));
      s.p = Math.max(0, s.p - dt * 3.2);

      if (!s.want && s.k <= 0) {
        s.on = false;
        continue;
      }

      loc(s.o, A);
      const x = A.x;
      const y = A.y;
      const z = A.z;
      const g = 0.8 + 0.2 * s.k;
      bcard(
        Sb,
        0,
        x,
        y + 1.02,
        z,
        0.74 * g,
        1.16 * g,
        0.74 * g,
        0,
        0,
        0,
        L_.c,
        0,
        0.4,
        0.42 * s.k + 0.5 * s.p,
        s.p * 0.7,
        0,
        0,
        0,
      );

      for (let i = 0; i < 3; i++) {
        const a = s.t * 1.5 + (i / 3) * TAU;
        const c = Math.cos(a);
        const n = Math.sin(a);
        const h = 0.27 + 0.07 * s.p;
        bcard(
          Vb,
          5,
          x + c * 0.82,
          y + 1.05 + 0.08 * Math.sin(s.t * 2 + i * 2),
          z + n * 0.82,
          -n * h,
          0,
          c * h,
          0,
          h * 1.15,
          0,
          L_.c,
          1,
          0,
          (0.7 + 0.6 * s.p) * s.k,
          5,
          i,
          0.035,
          0,
        );
      }
    }
  }

  BURST.poison = (x, y, z, s, d) => {
    const l = Math.hypot(d.x, d.z) || 1;
    const dx = d.x / l;
    const dz = d.z / l;

    for (let i = cnt(11 * s); i--;) {
      mt(
        T.drop,
        x,
        y,
        z,
        dx * rnd(0.5, 3.4) + rnd(-1.2, 1.2),
        rnd(0.4, 2.8),
        dz * rnd(0.5, 3.4) + rnd(-1.2, 1.2),
        0.9,
        rnd(0.018, 0.04),
        0.016,
        POISON,
        rnd(0.3, 0.75),
        1,
        12,
        0.4,
        0.018,
        0,
      );
    }

    for (let i = cnt(3); i--;) {
      mt(
        T.splat,
        x,
        y,
        z,
        dx + rnd(-0.6, 0.6),
        rnd(0.3, 1.2),
        dz + rnd(-0.6, 0.6),
        0.22,
        0.05 * s,
        0.13 * s,
        POISON,
        0.5,
        0.95,
        5,
        1.5,
        0,
        0,
        0,
        rnd(-3, 3),
      );
    }

    mt(
      sm(),
      x,
      y,
      z,
      dx * 0.5,
      0.3,
      dz * 0.5,
      0.5,
      0.09,
      0.26 * s,
      [0.03, 0.1, 0.015],
      1,
      0.4,
      0,
      2,
      0,
      SOFT,
    );
    flash(T.glow, x, y, z, 0.1 * s, 0.24 * s, POISON, 0.7, 0.12);
  };

  function poisonTick(pos, stacks = 1) {
    loc(pos, A);
    const y = pos.isObject3D ? 1.1 : A.y;

    for (let i = cnt(2 + stacks); i--;) {
      gl(
        T.mote,
        A.x + rnd(-0.25, 0.25),
        y + rnd(-0.4, 0.4),
        A.z + rnd(-0.25, 0.25),
        rnd(-0.4, 0.4),
        rnd(0.6, 1.6),
        rnd(-0.4, 0.4),
        rnd(0.35, 0.7),
        0.035,
        0.07,
        POISON,
        1.6,
        1,
        0,
        1,
        0,
        0,
      );
    }

    mt(sm(), A.x, y, A.z, 0, 0.6, 0, 0.6, 0.12, 0.32, [0.03, 0.1, 0.015], 1, 0.35, 0, 1, 0, SOFT);
  }

  const fur = pool(4, () => ({ o: null, k: 0, want: 0, acc: 0 }));

  function fury(target, frac = 0) {
    let s = null;

    for (const b of fur) {
      if (b.on && b.o === target) {
        s = b;
      }
    }

    if (!s) {
      if (!(frac > 0)) {
        return;
      }

      s = grab(fur);
      s.o = target;
      s.k = 0;
      s.acc = 0;
    }

    s.want = clamp(frac);
  }

  function stepFur(dt) {
    for (const s of fur) {
      if (!s.on) {
        continue;
      }

      s.t += dt;
      s.k += (s.want - s.k) * Math.min(1, dt * 6);

      if (s.want <= 0 && s.k < 0.02) {
        s.on = false;
        continue;
      }

      loc(s.o, A);
      const x = A.x;
      const y = A.y;
      const z = A.z;
      const k = s.k;
      const bt = 0.5 + 0.5 * Math.sin(s.t * (4 + 7 * k));
      flat(18, x, z, 0.7 + 0.55 * k, 0, RAGE, 0, 0, (0.07 + 0.2 * k) * (0.75 + 0.25 * bt));

      if (k > 0.6) {
        flat(1, x, z, 0.55 + 0.5 * k, 0, RAGE, 0, 0.3, (k - 0.6) * 1.4, 1);
      }

      s.acc += dt * (3 + 34 * k * k) * K.qual;

      while (s.acc > 1) {
        s.acc--;
        const a = rnd(TAU);
        const q = rnd(0.18, 0.5);
        gl(
          T.ember,
          x + Math.cos(a) * q,
          y + rnd(0.05, 1.5),
          z + Math.sin(a) * q,
          rnd(-0.25, 0.25),
          rnd(0.7, 1.9),
          rnd(-0.25, 0.25),
          rnd(0.4, 0.9),
          rnd(0.018, 0.034),
          0.006,
          RAGE,
          4,
          1,
          -0.6,
          0.6,
          0.02,
          FLICK | COOL,
          3,
        );
      }
    }
  }

  /* ───── jefes: espadas, anillo con huecos, torbellino, fase ───── */
  const sws = pool(40, () => ({
    x: 0,
    z: 0,
    d: 1,
    e: S_,
    hit: false,
    stay: 2,
    q: new THREE.Quaternion(),
    s: 1,
  }));

  function sword(pos, { delay = 0.8, element = 'sombra', stay = 1.8, scale = 1.25 } = {}) {
    const s = grab(sws);
    const g = s.gen;
    loc(pos, A);
    s.x = A.x;
    s.z = A.z;
    s.d = Math.max(0.05, delay);
    s.e = elm(element, 'sombra');
    s.hit = false;
    s.stay = stay;
    s.s = scale;
    s.q.setFromEuler(E.set(rnd(-0.13, 0.13), rnd(TAU), rnd(-0.13, 0.13), 'XYZ'));
    return {
      end() {
        if (s.gen === g && s.on) {
          if (s.t < s.d) {
            s.on = false;
          } else {
            s.t = Math.max(s.t, s.d + s.stay);
          }
        }
      },
    };
  }

  const small = (e, x, y, z) => {
    if (e.i === 0) {
      flames(3, x, y, z, 0.15, 1.4, 1.2, 0.26, 0.4);
    } else if (e.i === 4) {
      dark(3, x, y, z, 0.15, 1.4, 0.6, 0.26, 0.5);
    } else if (e.i === 1) {
      shards(6, x, y, z, 3, 3, 0.05);
    } else if (e.i === 2) {
      bolt(x, 0.1, z, x + rnd(-1, 1), 0.1, z + rnd(-1, 1), 0.05, 0.15, e.c, 1);
    } else if (e.i === 5) {
      motes(4, x, y, z, 0.3, e.c, 1.4, 0.6);
    }
  };

  function stepSws(dt) {
    for (const s of sws) {
      if (!s.on) {
        continue;
      }

      s.t += dt;
      const fT = Math.min(0.34, s.d);
      const k = (s.t - s.d + fT) / fT;
      const c = s.e.c;
      const x = s.x;
      const z = s.z;

      if (k < 0) {
        const a = clamp(s.t / 0.2);
        bcard(
          Vb,
          5,
          x,
          6.2,
          z,
          0.7 * a,
          0,
          0,
          0,
          0,
          0.7 * a,
          c,
          1,
          0,
          a * 0.8,
          s.e.i,
          s.t * 2,
          0.05,
          0,
        );
        continue;
      }

      const age = s.t - s.d;
      const u = age - s.stay;

      if (u > 0.4) {
        s.on = false;
        continue;
      }

      const h = k < 1 ? 13 * (1 - k * k) : -0.32 * s.s - (u > 0 ? 2.4 * s.s * (u / 0.4) ** 2 : 0);
      const wob = age > 0 ? Math.sin(age * 46) * 0.06 * Math.exp(-age * 9) : 0;
      Q2.setFromEuler(E.set(wob, 0, wob * 0.7, 'XYZ'));
      M.compose(S.set(x, h, z), Q.copy(s.q).multiply(Q2), W.setScalar(s.s));
      putSolid(swords, M, c, k < 1 ? 2.2 : 0.5 + 2 * Math.exp(-age * 2.5));

      if (k < 1) {
        along(9, x, h + 6.5, z, x, h - 0.2, z, 0.26, c, 0, 0.3, 0.9 * Math.min(1, k * 3));
      } else if (!s.hit) {
        s.hit = true;
        putDecal(D.crackR, x, z, 2, 2, rnd(TAU), 6, 0, c, 2.6, 0.8, 0.05);
        nova0(x, z, s.e, 1.3, 0.26, 0.9);
        sparks(12, x, 0.1, z, 0, 0.8, 0, 0.9, 3, 9, F.c, 4, 0.4, 0.018);
        smoke(3, x, 0.12, z, 1.6, 0.5, 0.2, 0.65, 0.8, ROCK, 1, 0.5);
        rocks(3, x, 0, z, 2.6, 4, 0.11, c, 0.4);
        small(s.e, x, 0.3, z);
        pulse(x, 0.8, z, c, 12, 0.16);
      }
    }
  }

  const shk = pool(14, () => ({
    p: new THREE.Vector3(),
    r0: 0,
    r1: 8,
    dur: 1,
    gc: new Float32Array(4),
    gh: new Float32Array(4),
    ng: 0,
    e: G_,
    seed: 0,
    acc: 0,
    h: null,
  }));

  const wrap = (a) => {
    a %= TAU;
    return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a;
  };

  const inGap = (s, w, pad) => {
    for (let i = 0; i < s.ng; i++) {
      if (Math.abs(wrap(w - s.gc[i])) < s.gh[i] + pad) {
        return true;
      }
    }

    return false;
  };

  /** r avanza LINEAL de r0 a r1 en dur (r1<r0 = se cierra). gap = ángulo TOTAL del hueco centrado en gapDir (Vector3 o ángulo rotation.y); o gaps:[[dir,total],…] hasta 4. */
  function shockring(
    pos,
    {
      r0 = 0.6,
      r1 = 11,
      dur = 1.4,
      gap = 0,
      gapDir = 0,
      gaps,
      element = 'tierra',
      soft = false,
    } = {},
  ) {
    const s = grab(shk);
    const g = s.gen;
    loc(pos, s.p);
    s.r0 = r0;
    s.r1 = r1;
    s.dur = dur;
    s.e = elm(element, 'tierra');
    s.seed = Math.random();
    s.acc = 0;
    // un eco: la misma onda, baja y tenue
    s.k = soft ? 0.38 : 1;
    const L = gaps || (gap > 0 ? [[gapDir, gap]] : []);
    s.ng = Math.min(4, L.length);

    for (let i = 0; i < s.ng; i++) {
      dirOf(L[i][0], N);
      s.gc[i] = Math.atan2(N.x, N.z);
      s.gh[i] = L[i][1] * 0.5;
    }

    for (let i = 1; i < s.ng; i++) {
      for (let j = i; j > 0 && s.gc[j] < s.gc[j - 1]; j--) {
        const a = s.gc[j];
        const b = s.gh[j];
        s.gc[j] = s.gc[j - 1];
        s.gh[j] = s.gh[j - 1];
        s.gc[j - 1] = a;
        s.gh[j - 1] = b;
      }
    }

    if (r1 > r0) {
      heat(s.p.x, 0.5, s.p.z, 0.5, 3, 0.8, 0.4);
      smoke(4, s.p.x, 0.1, s.p.z, 2, 0.6, 0.3, 0.9, 0.9, ROCK, 1, 0.5);
    }

    return (s.h = {
      r: r0,
      pos: s.p,
      get alive() {
        return s.gen === g && s.on;
      },
      end() {
        if (s.gen === g && s.on && s.out < 0) {
          s.out = 0;
        }
      },
    });
  }

  function stepShk(dt) {
    for (const s of shk) {
      if (!s.on) {
        continue;
      }

      s.t += dt;
      let I = clamp(s.t / 0.08) * s.k;
      const k = s.t / s.dur;

      if (k >= 1 && s.out < 0) {
        s.out = 0;
      }

      if (s.out >= 0) {
        s.out += dt;
        I *= 1 - s.out / 0.18;

        if (I <= 0) {
          s.on = false;
          continue;
        }
      }

      const r = (s.h.r = s.r0 + (s.r1 - s.r0) * Math.min(1, k));
      const cl = s.r1 < s.r0;
      const x = s.p.x;
      const z = s.p.z;
      const c = s.e.c;
      const i0 = s.e.i;
      const R = r + 2;
      const sg = cl ? -1 : 1;

      if (!s.ng) {
        flat(23, x, z, R, 0, c, cl ? 1 : 0, s.seed, I, r / R, 9);
      } else {
        for (let i = 0; i < s.ng; i++) {
          const j = (i + 1) % s.ng;
          const a = s.gc[i] + s.gh[i];
          const b = s.gc[j] - s.gh[j] + (j <= i ? TAU : 0);

          if (b <= a) {
            continue;
          }

          const m = (a + b) / 2;
          flat(
            23,
            x,
            z,
            R,
            Math.atan2(-Math.cos(m), Math.sin(m)),
            c,
            cl ? 1 : 0,
            s.seed,
            I,
            r / R,
            (b - a) / 2,
          );
        }
      }

      const n = Math.min(60, Math.max(8, Math.round((r * TAU) / 0.72)));

      for (let i = 0; i < n; i++) {
        const w = (i / n) * TAU + s.seed;

        if (inGap(s, w, 0.25 / Math.max(r, 0.5))) {
          continue;
        }

        const p = PT[(i * 7 + ((s.seed * 72) | 0)) % 72];
        const dx = Math.sin(w);
        const dz = Math.cos(w);
        const j = r - (0.18 + p[3] * 0.3) * sg;
        const h = (0.42 + 0.5 * p[4]) * I * (1 + 0.25 * Math.sin(s.t * 22 + i * 1.7));

        if (i0 === 3 || i0 === 1) {
          M.compose(
            S.set(x + dx * j, -0.1 + h * 0.15, z + dz * j),
            Q.setFromEuler(E.set(0.5 * sg, w, p[3] - 0.5, 'YXZ')),
            W.set(h * 0.95, h * (i0 === 1 ? 1.5 : 1.15), h * 0.85),
          );
          putSolid(i0 === 1 ? ice : stone, M, c, i0 === 1 ? 0.9 : 0.5);
        } else {
          stand(
            0,
            x + dx * j,
            0,
            z + dz * j,
            h * 0.55,
            h * 1.7,
            i0 === 4 ? VOID : c,
            0,
            p[4],
            I,
            i0 === 0 ? 0 : i0 === 4 ? 1 : 2,
            0.7,
          );
        }
      }

      s.acc += dt * Math.min(r, 8) * 9 * K.qual * s.k;

      while (s.acc > 1) {
        s.acc--;
        const w = rnd(TAU);

        if (inGap(s, w, 0)) {
          continue;
        }

        const dx = Math.sin(w);
        const dz = Math.cos(w);
        const X = x + dx * r;
        const Z = z + dz * r;

        if (Math.random() < 0.5) {
          mt(sm(), X, 0.1, Z, 0, 0.5, 0, 0.7, 0.16, 0.5, ROCK, 1, 0.4, 0, 1, 0, SOFT);
        } else {
          gl(
            T.spark,
            X,
            0.1,
            Z,
            dx * 2 * sg,
            rnd(1.5, 4),
            dz * 2 * sg,
            0.4,
            0.016,
            0.006,
            c,
            3,
            1,
            9,
            0.5,
            0.03,
            BOUNCE,
          );
        }
      }
    }
  }

  const whs = pool(5, () => ({
    o: null,
    r: 2,
    e: F,
    acc: 0,
    rib: [null, null],
    rg: [0, 0],
  }));

  const relW = (s) => {
    for (let i = 0; i < 2; i++) {
      const r = s.rib[i];

      if (r && r.gen === s.rg[i]) {
        r.open = false;
      }

      s.rib[i] = null;
    }
  };

  function whirl(target, { element = 'fuego', r = 2 } = {}) {
    const s = grab(whs);
    const g = s.gen;
    relW(s);
    s.o = hold(target);
    s.r = r;
    s.e = elm(element, 'fuego');
    s.acc = 0;

    for (let i = 0; i < 2; i++) {
      s.rib[i] = getRib(false, s.e.c, 0.42, 0.17, 1.5);
      s.rg[i] = s.rib[i] ? s.rib[i].gen : -1;
    }

    return {
      end() {
        if (s.gen === g && s.on && s.out < 0) {
          s.out = 0;
          relW(s);
        }
      },
    };
  }

  function stepWhs(dt) {
    for (const s of whs) {
      if (!s.on) {
        continue;
      }

      s.t += dt;

      if (s.o.isObject3D && !s.o.parent && s.out < 0) {
        s.out = 0;
        relW(s);
      }

      let f = clamp(s.t / 0.2);

      if (s.out >= 0) {
        s.out += dt;
        f *= 1 - s.out / 0.25;

        if (f <= 0) {
          s.on = false;
          continue;
        }
      }

      loc(s.o, A);
      const x = A.x;
      const z = A.z;
      const r = s.r;
      const c = s.e.c;
      const sp = s.t * 17;

      for (let i = 0; i < 2; i++) {
        const rb = s.rib[i];

        if (rb && rb.gen === s.rg[i] && dt > 0) {
          const a = sp + i * Math.PI;
          const y = 1.05 + (i ? 0.28 : -0.2);
          const ca = Math.cos(a);
          const sa = Math.sin(a);
          pushRib(rb, x + ca * r * 0.35, y, z + sa * r * 0.35, x + ca * r, y, z + sa * r);
          rb.len += r * 17 * dt;
        }
      }

      for (let i = 0; i < 3; i++) {
        const q = r * (0.9 + 0.1 * i);
        const y = 0.55 + i * 0.42;
        K.card(
          7,
          x,
          y,
          z,
          q,
          0,
          0,
          0,
          0,
          q,
          c,
          0,
          0.2 + i * 0.3,
          (0.75 - 0.15 * i) * f,
          -sp / Math.PI + i * 0.33,
        );
      }

      flat(18, x, z, r * 1.25, 0, c, 0, 0, 0.22 * f);
      flat(19, x, z, r * 1.1, sp * 0.3, c, 0, 0.4, 0.5 * f, 1);
      s.acc += dt * 60 * K.qual;

      while (s.acc > 1) {
        s.acc--;
        const a = rnd(TAU);
        const ca = Math.cos(a);
        const sa = Math.sin(a);

        if (Math.random() < 0.45) {
          mt(
            sm(),
            x + ca * r * 0.9,
            0.1,
            z + sa * r * 0.9,
            -sa * 4 + ca,
            0.7,
            ca * 4 + sa,
            0.6,
            0.16,
            0.55,
            ROCK,
            1,
            0.4,
            0,
            1.6,
            0,
            SOFT,
          );
        } else if (s.e.i === 0) {
          embers(1, x + ca * r, 1, z + sa * r, 0.1, F.hot, 1.2, 0.5);
        } else {
          gl(
            T.spark,
            x + ca * r,
            rnd(0.7, 1.4),
            z + sa * r,
            -sa * 7,
            rnd(-0.5, 1.5),
            ca * 7,
            0.3,
            0.016,
            0.006,
            c,
            3,
            1,
            4,
            1,
            0.03,
            BOUNCE,
          );
        }
      }
    }
  }

  /** cambio de fase: .42 s de implosión y estallido */
  function phase(pos, { element = 'sombra' } = {}) {
    const e = elm(element, 'sombra');
    const c = e.c;
    loc(pos, A);
    const X = A.x;
    const Z = A.z;
    const P0 = new THREE.Vector3(X, 0, Z);
    heat(X, 1.3, Z, 4, 0.5, -1, 0.45);
    tFlat(21, X, Z, 4.2, c, 0.9, 0.42, 0, 0.9, 0);

    for (let i = cnt(46); i--;) {
      const a = rnd(TAU);
      const q = rnd(2.5, 4.5);
      const v = q / 0.42;
      gl(
        T.spark,
        X + Math.cos(a) * q,
        rnd(0.2, 2.4),
        Z + Math.sin(a) * q,
        -Math.cos(a) * v,
        0,
        -Math.sin(a) * v,
        0.4,
        0.02,
        0.008,
        c,
        3,
        1,
        0,
        0,
        0.05,
        0,
      );
    }

    if (e.i === 4) {
      for (let i = cnt(14); i--;) {
        const a = rnd(TAU);
        mt(
          sm(),
          X + Math.cos(a) * 3.4,
          rnd(0.2, 2),
          Z + Math.sin(a) * 3.4,
          -Math.cos(a) * 7,
          0,
          -Math.sin(a) * 7,
          0.45,
          0.4,
          0.15,
          VOID,
          1,
          0.9,
          0,
          0,
          0,
          SOFT,
          0,
          2,
          2,
        );
      }
    }

    later(0.42, () => {
      nova(P0, { element: ID[e.i], r: 8, dur: 0.7 });
      later(0.12, () => nova0(X, Z, e, 9.5, 0.75, 0.9));
      tShell(e.i === 4 ? 1 : 2, X, 1.2, Z, 1.6, c, 1, 0.55, 1.6);
      tcard(8, 1, X, 1.5, Z, 3.2, 3.2, c, 1.2, 0.45);
      tStand(
        e.i === 4 ? 10 : e.i === 0 ? 13 : 2,
        X,
        0,
        Z,
        1.5,
        7,
        e.i === 4 ? VOID : c,
        1,
        1,
        e.i === 0 || e.i === 4 ? 0 : 0.6,
        0.75,
      );
      putDecal(D.crackR, X, Z, 8, 8, rnd(TAU), 14, 0, c, 2.3, 2.4, 0.2);

      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU + rnd(-0.1, 0.1);
        const q = 3.1 + (i % 2) * 0.8;
        const h = rnd(1, 1.7);
        prop(
          e.i === 1 ? true : i % 2 ? slab : false,
          X + Math.cos(a) * q,
          Z + Math.sin(a) * q,
          h * 0.8,
          h,
          h * 0.7,
          Math.sin(a) * 0.5,
          -a,
          -Math.cos(a) * 0.5,
          0.04 * (i % 3),
          1.8,
          c,
          1.6,
        );
      }

      rocks(20, X, 0.3, Z, 6, 9, 0.22, c, 1);
      sparks(40, X, 1, Z, 0, 0.5, 0, 1, 6, 16, c, 4, 0.7, 0.024);
      smoke(12, X, 0.2, Z, 5, 0.8, 0.4, 1.3, 1.3, ROCK, 1, 0.5);
      heat(X, 1, Z, 0.6, 8, 1.4, 0.6);
      pulse(X, 2, Z, c, 70, 0.7);
    });
  }

  const all = [walls, stk, teth, blks, jw, drn, bars, fur, sws, shk, whs];

  function step(dt) {
    stepTel(dt);
    stepWalls(dt);
    stepStk(dt);
    stepTeth(dt);
    stepBlks(dt);
    stepJaws(dt);
    stepDrn(dt);
    stepBars(dt);
    stepFur(dt);
    stepSws(dt);
    stepShk(dt);
    stepWhs(dt);
  }

  function clear() {
    for (const s of tels) {
      s.on = false;
      s.gen++;
    }

    for (const a of all) {
      for (const s of a) {
        s.on = false;
        s.gen++;
      }
    }

    for (const s of drn) {
      s.r = null;
    }

    for (const s of whs) {
      s.rib[0] = s.rib[1] = null;
    }
  }

  return {
    step,
    clear,
    api: {
      telegraph,
      geyser,
      fissure,
      wall,
      sticky,
      tether,
      iceblock,
      jaws,
      drain,
      barrier,
      poisonTick,
      fury,
      sword,
      shockring,
      whirl,
      phase,
    },
  };
}
