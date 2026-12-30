// Hornea por clip: (1) camino de pronacion y giro de codo (programacion dinamica) y (2) direccion del arma, siempre alcanzable con la muneca FIRME.
// En los tajos la hoja va detras de la mano, en el plano del movimiento, y se suelta al impactar. node tools/animation/wrist_bake.mjs -> src/data/wrist-data.js. Repetir si cambian clips o topes.
import * as THREE from 'three';
import fs from 'fs';
// --capturados: rehace solo los golpes capturados y conserva lo demás
const SOLO = process.argv.includes('--capturados');
const out = import.meta.dirname + '/../../src/data/wrist-data.js';
const antes = SOLO ? await import(out + '?antes') : null;
const copia = SOLO ? fs.readFileSync(out) : null;
fs.writeFileSync(out, 'export const WRISTS={},FOE_WRISTS={};\n');
process.on('exit', (code) => {
  if (code && copia) {
    fs.writeFileSync(out, copia);
  }
});
// los campeones se leen del disco
globalThis.fetch = async (url) => {
  const f = `${import.meta.dirname}/../../public/${String(url).split('?')[0]}`;
  return f.endsWith('.bin')
    ? new Response(fs.readFileSync(f))
    : new Response(null, { status: 404 });
};
const { loadChampion } = await import('../../src/characters/champion-assets.js');
const { createFighter } = await import('../../src/characters/fighter.js');
const { _wristProbe, sampleClip, OFF, POSE_N } = await import('../../src/characters/rig.js');
const NP = 15;
const NW = 13;
const ph = (i) => -1.38 + (i * (1.43 + 1.38)) / (NP - 1);
const W = {};
const WF = {};
const V3 = THREE.Vector3;
const V = (x, y, z) => new V3(x, y, z);
const D = Math.PI / 180;
const cl = (x, a, b) => Math.min(b, Math.max(a, x));
const ss = (a, b, x) => {
  x = cl((x - a) / (b - a), 0, 1);
  return x * x * (3 - 2 * x);
};
const slerp = (a, b, t) => {
  const d = cl(a.dot(b), -1, 1);
  const th = Math.acos(d);
  const s = Math.sin(th);
  return s < 1e-3
    ? b.clone()
    : a
        .clone()
        .multiplyScalar(Math.sin((1 - t) * th) / s)
        .addScaledVector(b, Math.sin(t * th) / s)
        .normalize();
};
const smooth = (P, r, loop) => {
  for (let k = 0; k < r; k++) {
    const q = P.map((p) => p.clone());
    const n = P.length - 1;
    for (let i = 0; i <= n; i++) {
      const a = q[i ? i - 1 : loop ? n - 1 : 0];
      const b = q[i < n ? i + 1 : loop ? 1 : n];
      P[i].copy(a).addScaledVector(q[i], 2).add(b).normalize();
    }
  }
  return P;
};
// corte(clip)-> tajo fisico; los de dos manos y los conjuros solo se proyectan
const CUT = {
  guerrero: /^(light|heavy$|sk_fuego)/,
  brujo: /^(light|heavy$)/,
  picaro: /^(light|heavy$)/,
  sacerdote: /^light[12]$/,
  mago: /^$/,
  cazador: /^$/,
};
function lerp(a, b, u) {
  return a + (b - a) * u;
}
function bakeClip(h, c, hits, cut, neg) {
  const C = h.anim.clips[c];
  const cl0 = C;
  const n = Math.max(3, Math.ceil(cl0.dur * 60));
  const ht = hits(c);
  const SD = ['R', 'L'].filter((s) => h.weapon[s]);
  const run = () => {
    h.stop(0);
    for (let i = 0; i < 40; i++) {
      h.update(1 / 60);
    }
    const o = {};
    for (const s of SD) {
      o[s] = { rec: [], f: [], p: [], a: [], T: [] };
    }
    h.play(c, { fade: 0.001, hold: true });
    for (let i = 0; i < 24; i++) {
      h.anim.t = 0;
      h.update(1 / 60);
    }
    h.anim.t = 0;
    /* arranca ya en la primera pose */ for (let i = 0; i <= n; i++) {
      for (const s of SD) {
        h.rig.st['a' + s].rec = {};
      }
      h.update(i ? 1 / 60 : 1e-4);
      h.root.updateMatrixWorld(true);
      for (const s of SD) {
        const q = o[s];
        const B = h.rig.B;
        const e = V().setFromMatrixPosition(B['la' + s].matrixWorld);
        const w = V().setFromMatrixPosition(B['ha' + s].matrixWorld);
        const sh = V().setFromMatrixPosition(B['ua' + s].matrixWorld);
        q.rec.push(h.rig.st['a' + s].rec);
        q.p.push(w.clone().sub(sh));
        q.w = q.w || [];
        q.w.push(w.clone());
        q.f.push(w.clone().sub(e).normalize());
        q.a.push(V(0, 0, 1).transformDirection(h.rig['weapon' + s].matrixWorld));
      }
    }
    for (const s of SD) {
      h.rig.st['a' + s].rec = null;
    }
    return o;
  };
  const plan = (F, s) => {
    if (!F.every((f) => f.T)) {
      return null;
    }
    const S = NP * NW;
    const wv = (f, j) => f.lo + ((f.hi - f.lo) * j) / (NW - 1);
    let D = null;
    const bk = [];
    for (let i = 0; i <= n; i++) {
      const f = F[i];
      const t = i / 60;
      const near = Math.min(9, ...ht.map((x) => (t < x ? (x - t) / 0.06 : (t - x) / 0.09)));
      const wt = 1 + 7 * Math.exp(-near * near);
      const C = new Float64Array(S);
      for (let a = 0; a < NP; a++) {
        for (let b = 0; b < NW; b++) {
          const w = wv(f, b);
          const e = _wristProbe(s, f, ph(a), w, h.rig.grip['s' + s] > 0.5 ? 0.6 : 0.35);
          C[a * NW + b] =
            (wt * e * e) / (1 + 0.5 * e * e) +
            0.05 * (ph(a) / 1.4) ** 4 +
            0.03 * ph(a) ** 2 +
            0.16 * (w - f.a0) ** 2 +
            0.1 * (w / 1.5) ** 4;
        }
      }
      if (!D) {
        D = C;
        continue;
      }
      const E = new Float64Array(S);
      const B = new Int16Array(S);
      const g = F[i - 1];
      for (let a = 0; a < NP; a++) {
        for (let b = 0; b < NW; b++) {
          let m = 1e9;
          let k = 0;
          const w = wv(f, b);
          for (let a2 = Math.max(0, a - 2); a2 <= Math.min(NP - 1, a + 2); a2++) {
            for (let b2 = Math.max(0, b - 3); b2 <= Math.min(NW - 1, b + 3); b2++) {
              const dw = w - wv(g, b2);
              const q =
                D[a2 * NW + b2] +
                Math.max(0, Math.abs(dw) - 0.3) * 30 +
                1.2 * ((a - a2) * 0.2) ** 2 +
                1.2 * dw * dw;
              if (q < m) {
                m = q;
                k = a2 * NW + b2;
              }
            }
          }
          E[a * NW + b] = m + C[a * NW + b];
          B[a * NW + b] = k;
        }
      }
      bk.push(B);
      D = E;
    }
    let k = 0;
    for (let i = 1; i < S; i++) {
      if (D[i] < D[k]) {
        k = i;
      }
    }
    const P = [];
    for (let i = n; i >= 0; i--) {
      P.unshift([ph(Math.floor(k / NW)), wv(F[i], k % NW)]);
      if (i) {
        k = bk[i - 1][k];
      }
    }
    for (let r = 0; r < 2; r++) {
      const q = P.map((x) => x.slice());
      for (let i = 1; i < n; i++) {
        for (let j = 0; j < 2; j++) {
          P[i][j] = (q[i - 1][j] + 2 * q[i][j] + q[i + 1][j]) / 4;
        }
      }
    }
    return P.flat().map((x) => Math.round(x * 100) / 100);
  };
  C.wrist = null;
  C.blade = null;
  const v = new Float32Array(POSE_N);
  const A0 = {};
  for (const s of SD) {
    A0[s] = [];
    for (let i = 0; i <= n; i++) {
      sampleClip(C, Math.min(cl0.dur, i / 60), v);
      const k = OFF['d' + s];
      A0[s].push(V(v[k], v[k + 1], v[k + 2]));
    }
  }
  const act = SD.filter((s) => A0[s].every((d) => d.length() > 0.05));
  if (!act.length) {
    return null;
  }
  for (const s of act) {
    A0[s].forEach((d) => d.normalize());
  }
  let cur = A0;
  for (let it = 0; it < 3; it++) {
    const bl = { dt: 1 / 60 };
    const wr = { dt: 1 / 60 };
    for (const s of act) {
      bl[s] = cur[s].flatMap((d) => [d.x, d.y, d.z]);
    }
    C.blade = bl;
    C.wrist = null;
    let r = run();
    for (const s of act) {
      wr[s] = plan(r[s].rec, s);
    }
    C.wrist = wr;
    r = run();
    const nx = {};
    for (const s of act) {
      const q = r[s];
      const P = smooth(
        q.a.map((a) => a.clone()),
        it < 2 ? 1 : 2,
        cl0.loop,
      );
      if (it < 2 && cut(c) && !neg(s)) {
        const ng = neg(s);
        const vel = [];
        for (let i = 0; i <= n; i++) {
          const a = Math.max(0, i - 1);
          const b = Math.min(n, i + 1);
          vel.push(
            q.w[b]
              .clone()
              .sub(q.w[a])
              .multiplyScalar(60 / (b - a)),
          );
        }
        const sv = vel.map((_, i) => {
          const o = V();
          for (let d = -2; d <= 2; d++) {
            o.addScaledVector(vel[cl(i + d, 0, n)], [1, 2, 3, 2, 1][d + 2] / 9);
          }
          return o;
        });
        for (const H of ht) {
          const iH = Math.round(H * 60);
          let pk = 0;
          for (let i = Math.max(0, iH - 4); i <= Math.min(n, iH + 4); i++) {
            pk = Math.max(pk, sv[i].length());
          }
          if (pk < 1.5) {
            continue;
          }
          {
            const v = sv[cl(iH, 0, n)];
            const f = q.f[cl(iH, 0, n)];
            if (v.clone().addScaledVector(f, -v.dot(f)).length() < 0.6 * v.length()) {
              continue;
            }
          }
          let u = null;
          for (let i = Math.max(0, iH - 6); i <= Math.min(n, iH + 10); i++) {
            const t = i / 60 - H;
            const f = q.f[i];
            const p = sv[i].clone().addScaledVector(f, -sv[i].dot(f));
            const l = p.length();
            if (l > 0.5 * pk && sv[i].dot(sv[Math.min(n, iH)]) > 0) {
              u = p.normalize();
            } else if (u) {
              u.addScaledVector(f, -u.dot(f)).normalize();
            }
            if (!u) {
              continue;
            }
            const w = ss(-0.11, -0.05, t) * (1 - ss(0.07, 0.16, t));
            const th =
              (ng ? lerp(72, 52, ss(-0.07, 0.02, t)) : lerp(80, 33, ss(-0.06, 0.02, t))) * D;
            const d = f
              .clone()
              .multiplyScalar(Math.cos(th))
              .addScaledVector(u, (ng ? 1 : -1) * Math.sin(th))
              .normalize();
            P[i] = slerp(P[i], d, w);
          }
        }
        smooth(P, 1);
      }
      nx[s] = it < 2 && !(cut(c) && !neg(s)) ? cur[s] : P;
    }
    cur = nx;
  }
  const o = {};
  const r3 = (x) => Math.round(x * 100) / 100;
  const bl = { dt: 1 / 60 };
  for (const s of act) {
    bl[s] = cur[s].flatMap((d) => [r3(d.x), r3(d.y), r3(d.z)]);
  }
  C.blade = bl;
  C.wrist = null;
  const r = run();
  for (const s of act) {
    o[s] = plan(r[s].rec, s);
    o['b' + s] = bl[s];
  }
  return o;
}
for (const id of ['guerrero', 'cazador', 'sacerdote', 'brujo', 'picaro', 'mago', 'testerarosa']) {
  const def = (await import('../../src/characters/heroes/' + id + '.js')).default;
  const h = createFighter(new THREE.Scene(), def, await loadChampion(id));
  W[id] = {};
  for (const c in def.clips) {
    // el doble hereda lo del guerrero salvo en sus propias capturas
    if ((SOLO || id === 'testerarosa') && !def.clips[c].captured) {
      continue;
    }

    const o = bakeClip(
      h,
      c,
      (c) => (def.clips[c].events || []).filter((e) => e.name === 'hit').map((e) => e.t),
      (c) => !def.clips[c].captured && !!CUT[id]?.test(c),
      (s) => s === 'L' && id === 'picaro',
    );
    W[id][c] = o || undefined;
  }
}
// enemigos y jefes: solo sus ataques
const E = await import('../../src/enemies/enemy.js');
for (const id in SOLO ? {} : E.ENEMY_TYPES) {
  const e = E.createEnemy(new THREE.Scene(), id, { x: 0, z: 0 });
  const v = e.v;
  const A = v.anim;
  A.additive = null;
  A.onEvent = null;
  v.rig.model.position.y = 0;
  v.rig.root.rotation.set(0, 0, 0);
  v.rig.root.position.set(0, 0, 0);
  WF[id] = {};
  const h = {
    rig: v.rig,
    root: v.rig.root,
    anim: A,
    weapon: { R: v.x.wpR, L: v.x.wpL },
    stop: (f) => A.stop(f),
    play: (c, o) => A.play(c, o),
    update: (dt) => A.update(dt),
  };
  const hit = {};
  for (const k in E.ATTACKS[id]) {
    const a = E.ATTACKS[id][k];
    const c = a.clip || k;
    if (A.clips[c]) {
      hit[c] = (a.hits || []).map((q) => q.t);
    }
  }
  for (const c in hit) {
    const o = bakeClip(
      h,
      c,
      (c) => hit[c],
      (c) => !/thrust|riposte|shoot|volley|cast|bash|slam|mazazo|pisoton|embate/.test(c),
      () => false,
    );
    if (o) {
      WF[id][c] = o;
    }
  }
}
if (SOLO) {
  for (const id in antes.WRISTS) {
    W[id] = { ...antes.WRISTS[id], ...W[id] };
  }
  Object.assign(WF, antes.FOE_WRISTS);
}
fs.writeFileSync(
  out,
  '// generado por tools/animation/wrist_bake.mjs\nexport const WRISTS=' +
    JSON.stringify(W) +
    ';\nexport const FOE_WRISTS=' +
    JSON.stringify(WF) +
    ';\n',
);
console.log(fs.statSync(out).size >> 10, 'KB');
