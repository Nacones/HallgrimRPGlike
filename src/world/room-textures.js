// HALLGRIM — máscaras, ruido y atlas de la sala. Las superficies PBR están en surfaces.js.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { rnd, R, clamp, setSeed } from './room-geometry.js';
import { PN, VS, createSurfaces } from './surfaces.js';

export const NOISE = `float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vnz(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}
float fbm(vec2 p){return .55*vnz(p)+.3*vnz(p*2.1+7.)+.15*vnz(p*4.3+3.);}`;

export function makeTextures(renderer, detail = 'alta') {
  const quad = new FullScreenQuad();
  const old = renderer.getRenderTarget();
  const out = {};
  const junk = [];

  const run = (rt, frag, uniforms) => {
    const m = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: VS,
      fragmentShader: frag,
      depthTest: false,
      depthWrite: false,
    });
    quad.material = m;
    renderer.setRenderTarget(rt);
    quad.render(renderer);
    junk.push(m);
  };

  const surfaces = createSurfaces((rt, frag, uniforms) => {
    const before = renderer.getRenderTarget();
    run(rt, frag, uniforms);
    renderer.setRenderTarget(before);
    junk.splice(0).forEach((j) => j.dispose());
  });
  surfaces.use('norte', detail);
  out.surfaces = surfaces;

  for (const k in surfaces.sets) {
    out[k] = surfaces.sets[k].maps;
  }

  // máscara del mundo (40×40 m): r=musgo g=humedad b=polvo a=hollín/sangre vieja. Rompe la repetición y cuenta la historia del suelo.
  const mk = new THREE.WebGLRenderTarget(1024, 1024, {
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    anisotropy: 4,
  });
  run(
    mk,
    PN +
      `float bl(vec2 p,vec2 c,vec2 r){return smoothstep(1.,.25,length((p-c)/r));}
   void main(){vec2 p=(v-.5)*40.;float a=fb(v,5.,6),b=fb(v+.37,9.,6),c=fb(v+.71,14.,5),d=fb(v+.17,34.,4);
    float edge=smoothstep(12.,19.8,max(abs(p.x),abs(p.y)));
    float roots=bl(p,vec2(-15.5,7.5),vec2(8.,7.)),wat=bl(p,vec2(13.2,-12.8),vec2(10.,9.));
    float moss=smoothstep(.50,.66,b*.6+a*.4+.13*roots+.12*wat+.05*edge-.03);
    float wet=smoothstep(.585,.615,a*.55+c*.45+.1*wat+(d-.5)*.03);
    float dust=smoothstep(.45,.65,c*.5+a*.5+.12*edge-.25*wat)*(1.-wet);
    float soot=bl(p,vec2(-13.8,-17.4),vec2(6.5,4.));
    vec2 B[8];B[0]=vec2(-.6,-17.);B[1]=vec2(4.6,-17.);B[2]=vec2(-18.,-9.);B[3]=vec2(-18.,4.);B[4]=vec2(18.,-1.);B[5]=vec2(18.,9.);B[6]=vec2(2.,18.);B[7]=vec2(-9.5,18.);
    for(int i=0;i<8;i++)soot=max(soot,bl(p,B[i],vec2(2.1)));
    soot=clamp(soot*(.35+b)*.9+.75*smoothstep(.6,.72,fb(v+.53,11.,5)),0.,1.);
    gl_FragColor=vec4(moss,wet,dust,soot);}`,
    { uS: { value: 5 } },
  );
  out.mask = mk.texture;

  // ruido fbm repetible para macrovariación, niebla y humo
  const nz = new THREE.WebGLRenderTarget(256, 256, {
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
  });
  run(
    nz,
    PN + 'void main(){gl_FragColor=vec4(fb(v,4.,5),fb(v+.4,8.,5),fb(v+.7,16.,4),fb(v+.2,4.,6));}',
    { uS: { value: 9 } },
  );
  out.noise = nz.texture;
  renderer.setRenderTarget(old);
  junk.splice(0).forEach((j) => j.dispose());
  return out;
}

export function canvas(w, h, draw, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);

  if (srgb) {
    t.colorSpace = THREE.SRGBColorSpace;
  }

  t.anisotropy = 8;
  return t;
}

// ── atlas de telas: 0 estandarte rojo · 1 estandarte ceniza · 2 tapiz de la nave · 3 tapiz del lobo y el árbol ──
export function clothAtlas() {
  setSeed(4242);
  return canvas(2048, 1280, (c, W, H) => {
    const w = 512;
    const bone = '#a8946c';

    const cell = (i, base, fn) => {
      c.save();
      c.beginPath();
      c.rect(i * w, 0, w, H);
      c.clip();
      c.translate(i * w, 0);
      const g = c.createLinearGradient(0, 0, 0, H);
      base.forEach((k, j) => g.addColorStop(j / (base.length - 1), k));
      c.fillStyle = g;
      c.fillRect(0, 0, w, H);
      fn();

      for (let k = 0; k < 1500; k++) {
        c.fillStyle = `rgba(${rnd() < 0.6 ? '0,0,0' : '150,110,80'},${R(0.03, 0.11)})`;
        c.fillRect(R(0, w), R(0, H), R(1, 4), R(10, 110));
      }

      for (let y = 0; y < H; y += 4) {
        c.fillStyle = 'rgba(0,0,0,.09)';
        c.fillRect(0, y, w, 1.5);
      } // trama

      for (let k = 0; k < 9; k++) {
        const x = R(0, w);
        const y = R(H * 0.3, H);
        const r = R(30, 120);
        const q = c.createRadialGradient(x, y, 0, x, y, r);
        q.addColorStop(0, 'rgba(8,3,2,.55)');
        q.addColorStop(1, 'rgba(8,3,2,0)');
        c.fillStyle = q;
        c.fillRect(x - r, y - r, r * 2, r * 2);
      }

      c.restore();
    };

    const emblem = (col, v) => () => {
      c.strokeStyle = col;
      c.fillStyle = col;
      c.lineWidth = 9;
      c.strokeRect(30, 30, w - 60, H - 60);
      c.lineWidth = 3;
      c.strokeRect(48, 48, w - 96, H - 96);

      for (let y = 90; y < H - 80; y += 46) {
        for (const x of [66, w - 66]) {
          c.beginPath();
          c.moveTo(x - 9, y);
          c.lineTo(x, y - 14);
          c.lineTo(x + 9, y);
          c.lineTo(x, y + 14);
          c.fill();
        }
      }

      c.lineWidth = 24;
      c.lineJoin = 'miter';
      c.beginPath();

      if (v) {
        c.arc(256, 470, 130, 0, 7);
        c.moveTo(256, 260);
        c.lineTo(256, 760);

        for (const s of [-1, 1]) {
          c.moveTo(256, 640);
          c.lineTo(256 + s * 105, 760);
          c.moveTo(256 + s * 130, 470);
          c.lineTo(256 + s * 60, 410);
          c.moveTo(256 + s * 130, 470);
          c.lineTo(256 + s * 60, 530);
        }
      } else {
        c.moveTo(256, 230);
        c.lineTo(256, 830);

        for (const y of [330, 470, 610]) {
          c.moveTo(125, y + 110);
          c.lineTo(256, y);
          c.lineTo(387, y + 110);
        }
      }

      c.stroke();
    };

    cell(0, ['#5a1210', '#470d0c', '#1c0605'], emblem(bone, 0));
    cell(1, ['#2b3138', '#23272d', '#0c0d10'], emblem('#8f8f88', 1));

    const border = () => {
      c.fillStyle = '#6d5530';
      c.fillRect(0, 0, w, 70);
      c.fillRect(0, H - 170, w, 70);
      c.fillStyle = '#3a0f0c';

      for (let x = 0; x < w; x += 64) {
        for (const y of [0, H - 170]) {
          c.beginPath();
          c.moveTo(x, y + 70);
          c.lineTo(x + 32, y + 8);
          c.lineTo(x + 64, y + 70);
          c.fill();
        }
      }
    };

    cell(2, ['#4a3c26', '#3b3323', '#241a12'], () => {
      // nave bajo el sol negro
      border();
      c.strokeStyle = '#1d1712';
      c.fillStyle = '#7b2016';
      c.beginPath();
      c.arc(256, 250, 92, 0, 7);
      c.fill();
      c.lineWidth = 7;

      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8;
        c.beginPath();
        c.moveTo(256 + Math.cos(a) * 104, 250 + Math.sin(a) * 104);
        c.lineTo(256 + Math.cos(a) * 140, 250 + Math.sin(a) * 140);
        c.stroke();
      }

      c.fillStyle = '#17110d';
      c.beginPath();
      c.moveTo(60, 700);
      c.quadraticCurveTo(256, 880, 452, 700);
      c.lineTo(486, 590);
      c.lineTo(420, 690);
      c.quadraticCurveTo(256, 760, 92, 690);
      c.lineTo(26, 590);
      c.fill();
      c.fillRect(248, 430, 14, 300);
      c.fillStyle = '#8b7a55';
      c.beginPath();
      c.moveTo(130, 450);
      c.lineTo(382, 450);
      c.quadraticCurveTo(410, 560, 380, 650);
      c.lineTo(132, 650);
      c.quadraticCurveTo(100, 560, 130, 450);
      c.fill();
      c.fillStyle = '#6b1a13';

      for (let i = 0; i < 4; i++) {
        c.fillRect(140 + i * 64, 452, 32, 196);
      }

      for (let i = 0; i < 9; i++) {
        c.fillStyle = i % 2 ? '#7b2016' : '#8b7a55';
        c.beginPath();
        c.arc(112 + i * 36, 722 + Math.sin((i / 8) * Math.PI) * 42, 21, 0, 7);
        c.fill();
      }

      c.strokeStyle = '#7f8a86';
      c.lineWidth = 9;

      for (let k = 0; k < 4; k++) {
        c.beginPath();

        for (let x = 0; x <= w; x += 8) {
          c.lineTo(x, 890 + k * 44 + Math.sin(x * 0.05 + k) * 14);
        }

        c.stroke();
      }
    });
    cell(3, ['#30382f', '#283027', '#14180f'], () => {
      // lobo y árbol
      border();
      c.strokeStyle = '#8d7a4e';
      c.lineCap = 'round';

      const br = (x, y, a, l, k) => {
        const x2 = x + Math.cos(a) * l;
        const y2 = y + Math.sin(a) * l;
        c.lineWidth = k * 4.6;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x2, y2);
        c.stroke();

        if (k > 1) {
          for (const s of [-1, 1]) {
            br(x2, y2, a + s * R(0.3, 0.62), l * R(0.68, 0.82), k - 1);
          }
        }
      };

      br(256, 690, -Math.PI / 2, 135, 6);

      for (const s of [-1, 0, 1]) {
        br(256, 690, Math.PI / 2 + s * 0.8, 60, 3);
      }

      c.fillStyle = '#15100c';
      c.beginPath();
      [
        [70, 960],
        [110, 850],
        [96, 790],
        [150, 820],
        [180, 860],
        [330, 850],
        [440, 800],
        [420, 870],
        [400, 980],
        [370, 980],
        [360, 910],
        [220, 920],
        [200, 1000],
        [170, 1000],
        [165, 920],
        [120, 930],
        [100, 980],
      ].forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...p));
      c.fill();
      c.fillStyle = '#b02a16';
      c.beginPath();
      c.arc(118, 848, 7, 0, 7);
      c.fill();
    });
    // desgarros
    c.globalCompositeOperation = 'destination-out';

    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.moveTo(i * w, H);
      let y = H - 90;
      const top = i < 2 ? 380 : 120;

      for (let x = 0; x <= w; x += 18) {
        y = clamp(y + R(-110, 110), H - top, H - 14);
        c.lineTo(i * w + x, y);
        c.lineTo(i * w + x + 8, y - R(0, 60));
      }

      c.lineTo(i * w + w, H);
      c.fill();

      for (let k = 0; k < 12; k++) {
        c.beginPath();
        c.ellipse(
          i * w + R(20, w - 20),
          R(H * 0.35, H - 120),
          R(4, 20),
          R(12, 80),
          R(-0.4, 0.4),
          0,
          7,
        );
        c.fill();
      }
    }
  });
}

// ── atlas de calcos 4×4: filas 0-1 grietas · fila 2 sangre seca · fila 3 arrastre, hollín, arañazos, raicillas ──
export function decalAtlas() {
  setSeed(909);
  return canvas(2048, 2048, (c) => {
    const N = 512;

    const cell = (i, fn) => {
      c.save();
      c.beginPath();
      c.rect((i % 4) * N + 2, (i >> 2) * N + 2, N - 4, N - 4);
      c.clip();
      c.translate((i % 4) * N + N / 2, (i >> 2) * N + N / 2);
      fn(i);
      c.restore();
    };

    const crack = (x, y, a, w, l) => {
      while (l > 0 && w > 0.5) {
        a += R(-0.55, 0.55);
        const s = R(10, 26);
        const x2 = x + Math.cos(a) * s;
        const y2 = y + Math.sin(a) * s;
        c.lineWidth = w + 2;
        c.strokeStyle = 'rgba(150,146,140,.28)';
        c.beginPath();
        c.moveTo(x + 2, y + 2);
        c.lineTo(x2 + 2, y2 + 2);
        c.stroke();
        c.lineWidth = w;
        c.strokeStyle = 'rgba(6,5,5,.94)';
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x2, y2);
        c.stroke();

        if (rnd() < 0.2) {
          crack(x2, y2, a + (rnd() < 0.5 ? -1 : 1) * R(0.5, 1.2), w * 0.6, l * 0.5);
        }

        x = x2;
        y = y2;
        w *= 0.955;
        l -= s;

        if (Math.hypot(x, y) > 236) {
          return;
        }
      }
    };

    c.lineCap = 'round';

    for (let i = 0; i < 8; i++) {
      cell(i, () => {
        if (i < 5) {
          const n = 4 + (i % 3);

          for (let k = 0; k < n; k++) {
            crack(0, 0, (k * 6.28) / n + R(-0.3, 0.3), R(5, 9), 250);
          }

          c.fillStyle = 'rgba(6,5,5,.8)';

          for (let k = 0; k < 14; k++) {
            const a = R(0, 6.28);
            const r = R(0, 34);
            c.beginPath();
            c.moveTo(Math.cos(a) * r, Math.sin(a) * r);

            for (let j = 0; j < 4; j++) {
              c.lineTo(Math.cos(a) * r + R(-13, 13), Math.sin(a) * r + R(-13, 13));
            }

            c.fill();
          }
        } else {
          crack(-230, R(-40, 40), 0, 9, 480);
          crack(-120, 0, 0.4, 5, 300);
        }
      });
    }

    const blob = (x, y, r, col) => {
      c.fillStyle = col;
      c.beginPath();

      for (let k = 0; k <= 14; k++) {
        const a = (k / 14) * 6.283;
        const q = r * R(0.82, 1.14);
        c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
      }

      c.fill();
    };

    for (let i = 8; i < 12; i++) {
      cell(i, () => {
        for (const [col, k] of [
          ['rgba(34,7,5,.5)', 1.12],
          ['rgba(26,4,3,.72)', 1],
          ['rgba(14,2,2,.5)', 0.72],
        ]) {
          setSeed(i * 31);

          for (let j = 0; j < 10; j++) {
            blob(R(-60, 60), R(-55, 55), R(40, 85) * k, col);
          }
        }

        for (let j = 0; j < 90; j++) {
          const a = R(0, 6.28);
          const d = R(70, 240);
          c.save();
          c.rotate(a);
          blob(d, 0, R(1.5, 11) * (1.2 - d / 260), 'rgba(28,5,4,.75)');

          if (rnd() < 0.3) {
            c.fillStyle = 'rgba(28,5,4,.6)';
            c.fillRect(d - R(10, 60), -1.5, R(20, 50), 3);
          }

          c.restore();
        }
      });
    }

    cell(12, () => {
      for (let k = 0; k < 70; k++) {
        c.strokeStyle = `rgba(30,6,4,${R(0.08, 0.4)})`;
        c.lineWidth = R(2, 16);
        const y = R(-80, 80);
        c.beginPath();
        c.moveTo(-240, y);
        c.bezierCurveTo(-80, y + R(-40, 40), 80, y + R(-40, 40), R(60, 240), y + R(-60, 60));
        c.stroke();
      }
    });
    cell(13, () => {
      const g = c.createRadialGradient(0, 0, 10, 0, 0, 245);
      g.addColorStop(0, 'rgba(4,3,3,.9)');
      g.addColorStop(0.5, 'rgba(6,5,5,.5)');
      g.addColorStop(1, 'rgba(6,5,5,0)');
      c.fillStyle = g;
      c.fillRect(-256, -256, 512, 512);
    });
    cell(14, () => {
      for (let k = 0; k < 4; k++) {
        c.save();
        c.translate(R(-10, 10), -75 + k * 50);
        c.fillStyle = 'rgba(8,7,7,.85)';
        c.beginPath();
        c.moveTo(-220 + k * 14, 0);
        c.quadraticCurveTo(0, -26, 215 - k * 20, -4);
        c.quadraticCurveTo(0, 2, -220 + k * 14, 0);
        c.fill();
        c.restore();
      }
    });
    cell(15, () => {
      const g = (x, y, a, w, l) => {
        while (l > 0 && w > 0.8) {
          a += R(-0.3, 0.3);
          const x2 = x + Math.cos(a) * 14;
          const y2 = y + Math.sin(a) * 14;
          c.strokeStyle = 'rgba(34,24,15,.95)';
          c.lineWidth = w;
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(x2, y2);
          c.stroke();

          if (rnd() < 0.16) {
            g(x2, y2, a + R(-1.1, 1.1), w * 0.6, l * 0.6);
          }

          x = x2;
          y = y2;
          w *= 0.97;
          l -= 14;
        }
      };

      for (let k = 0; k < 5; k++) {
        g(-235, -90 + k * 42, R(-0.2, 0.2), R(8, 14), 440);
      }
    });
  });
}

// ── runas: atlas 4×4 de glifos propios, y sello central ──
export function runeAtlas() {
  setSeed(777);
  return canvas(
    1024,
    1024,
    (c) => {
      c.fillStyle = '#000';
      c.fillRect(0, 0, 1024, 1024);
      c.strokeStyle = '#fff';
      c.lineCap = 'square';

      for (let i = 0; i < 16; i++) {
        c.save();
        c.translate((i % 4) * 256 + 128, (i >> 2) * 256 + 128);
        c.lineWidth = 15;
        c.beginPath();
        c.moveTo(0, -88);
        c.lineTo(0, 88);
        const n = 2 + (i % 3);

        for (let k = 0; k < n; k++) {
          const s = rnd() < 0.5 ? -1 : 1;
          const y = -70 + (k * 140) / n + R(-6, 6);
          const l = R(38, 68);
          c.moveTo(0, y);
          c.lineTo(s * l, y + R(-46, 46));

          if (rnd() < 0.5) {
            c.lineTo(0, y + R(30, 60));
          }
        }

        c.stroke();

        if (i % 8 === 1) {
          c.lineWidth = 7;
          c.beginPath();
          c.moveTo(0, -112);
          c.lineTo(100, 0);
          c.lineTo(0, 112);
          c.lineTo(-100, 0);
          c.closePath();
          c.stroke();
        }

        if (i % 8 === 3) {
          c.lineWidth = 7;
          c.beginPath();
          c.arc(0, 0, 108, 0, 7);
          c.stroke();
        }

        c.restore();
      }

      c.globalCompositeOperation = 'multiply';

      for (let i = 0; i < 1500; i++) {
        c.fillStyle = `rgba(0,0,0,${R(0.1, 0.6)})`;
        c.beginPath();
        c.arc(R(0, 1024), R(0, 1024), R(1, 5), 0, 7);
        c.fill();
      }
    },
    false,
  );
}

export function sealTex() {
  return canvas(
    2048,
    2048,
    (c) => {
      c.fillStyle = '#000';
      c.fillRect(0, 0, 2048, 2048);
      c.translate(1024, 1024);
      c.scale(2, 2);
      c.strokeStyle = '#fff';

      const circ = (r, l) => {
        c.lineWidth = l;
        c.beginPath();
        c.arc(0, 0, r, 0, 7);
        c.stroke();
      };

      circ(490, 7);
      circ(462, 3);
      circ(352, 5);
      circ(338, 2);
      circ(150, 6);
      circ(136, 2);
      circ(503, 2);
      circ(262, 2);
      c.lineWidth = 5;

      for (const rot of [0, Math.PI / 4]) {
        c.beginPath();

        for (let i = 0; i <= 4; i++) {
          const a = rot + (i * Math.PI) / 2;
          c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 338, Math.sin(a) * 338);
        }

        c.stroke();
      }

      setSeed(99);

      for (let i = 0; i < 24; i++) {
        c.save();
        c.rotate((i * Math.PI) / 12);
        c.translate(0, -407);
        c.lineWidth = 6;
        c.beginPath();
        c.moveTo(0, -36);
        c.lineTo(0, 36);

        for (let k = 0; k < 2; k++) {
          const y = R(-28, 28);
          c.moveTo(0, y);
          c.lineTo(R(-26, 26), y + R(-26, 26));
        }

        c.stroke();
        c.restore();
      }

      for (let i = 0; i < 48; i++) {
        c.save();
        c.rotate((i * Math.PI) / 24);
        c.fillStyle = '#fff';
        c.fillRect(-1.5, -500, 3, i % 2 ? 8 : 14);
        c.restore();
      }

      for (let i = 0; i < 8; i++) {
        c.save();
        c.rotate((i * Math.PI) / 4 + Math.PI / 8);
        c.lineWidth = 5;
        c.beginPath();
        c.moveTo(0, -155);
        c.lineTo(30, -215);
        c.lineTo(0, -255);
        c.lineTo(-30, -215);
        c.closePath();
        c.moveTo(0, -180);
        c.lineTo(0, -240);
        c.stroke();
        c.restore();
      }

      c.lineWidth = 9;
      c.beginPath();
      c.moveTo(0, -118);
      c.lineTo(0, 118);

      for (const y of [-80, -25, 30]) {
        c.moveTo(-62, y + 50);
        c.lineTo(0, y);
        c.lineTo(62, y + 50);
      }

      c.stroke();
      c.globalCompositeOperation = 'multiply';

      for (let i = 0; i < 2600; i++) {
        c.fillStyle = `rgba(0,0,0,${R(0.15, 0.8)})`;
        const a = R(0, 6.28);
        const r = Math.sqrt(rnd()) * 505;
        c.beginPath();
        c.arc(Math.cos(a) * r, Math.sin(a) * r, R(1, 7), 0, 7);
        c.fill();
      }
    },
    false,
  );
}
