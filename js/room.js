// HALLGRIM — gran salón-cripta nórdico brutalista (40x40). Todo procedural.
// Piezas: room-geo (geometría) · room-tex (texturas) · room-mat (materiales y sombra) · room-life (vida) · post (posproceso).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V3, rnd, R, clamp, sm, block, hull, horn, xf, Bag, setSeed } from './room-geo.js';
import { NOISE, makeTextures, canvas, clothAtlas, decalAtlas, runeAtlas, sealTex } from './room-tex.js';
import { makeShared, weather, bakeFloor, RIPPLE, ND } from './room-mat.js';
import { createLife } from './room-life.js';
import { EL } from './elements.js';
export { createPost } from './post.js';

export const bounds = 19.3;
const INLAY = [.012, .075, .125], EMBER = [2.2, .25, .02], VOID = .025;

export function createRoom(scene, renderer) {
  const T0 = performance.now(), tex = makeTextures(renderer), T1 = performance.now();
  tex.runes = runeAtlas();
  const S = makeShared(tex), time = S.uT, hero = S.uHero, pix = { value: 360 }, T2 = performance.now();
  setSeed(1234);
  const std = o => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, ...o }), n2 = k => new THREE.Vector2(k, k);
  const METAL = m => { m.defines.METAL = ''; return m; };
  const mats = {
    wall: weather(std({ ...tex.stone, color: 0xe6e2dc }), S),
    floor: weather(std({ ...tex.slab, color: 0xf2ece4, envMapIntensity: .8 }), S, { floor: 1 }),
    iron: weather(METAL(std({ ...tex.iron, metalness: 1, color: 0xffffff, envMapIntensity: 1.6 })), S),
    wood: weather(std({ ...tex.wood, color: 0xffffff }), S),
    glow: weather(std({ color: 0x000000, roughness: .6 }), S, { glow: 1 }),
    col: weather(std({ ...tex.stone, color: 0xe6e2dc }), S, { fade: 1 }),
    colGlow: weather(std({ color: 0x000000, roughness: .6 }), S, { fade: 1, glow: 1 }),
    swing: weather(METAL(std({ ...tex.iron, metalness: 1, envMapIntensity: 1.6 })), S, { swing: 1 })
  };
  scene.background = new THREE.Color(0x020204);
  scene.fog = new THREE.Fog(0x05060a, 36, 66);
  // entorno pequeño para dar cuerpo a metales y charcos
  {
    const es = new THREE.Scene(); es.background = new THREE.Color(0x07090e);
    const panel = (c, i, w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); es.add(m); };
    panel(0x8fb0e8, 3, 4, 4, -2, 8, 1); panel(0xff7a2a, 4, 1.5, 2, 7, 1, -5); panel(0xff7a2a, 4, 1.5, 2, -6, 1, 6);
    panel(0x506080, 1, 12, 2, 0, 2.5, -9); panel(0x303848, 1, 12, 3, 9, 3, 3); panel(0x5a7ab8, 1.2, 9, 4, -6, 4.5, -6); panel(0xc8d8ff, 3, 1, 3, -7, 5, -5); panel(0x17130f, 1, 14, 14, 0, -6, 0);
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(es, .04).texture; pm.dispose();
    scene.environmentIntensity = .6;
  }

  const bag = Bag(), colliders = [];
  const col = (x, z, r) => colliders.push({ x, z, r });
  const WATER = { x: 13.2, z: -12.8, rx: 7.2, rz: 6.6 };
  const wet = (x, z) => sm(1.15, .75, Math.hypot((x - WATER.x) / WATER.rx, (z - WATER.z) / WATER.rz));

  // ── suelo: losas irregulares (cortes recursivos inclinados) ──
  {
    const clip = (poly, nx, nz, c) => {
      const out = [];
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length], da = nx * a[0] + nz * a[1] - c, db = nx * b[0] + nz * b[1] - c;
        if (da <= 0) out.push(a);
        if (da * db < 0) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
      }
      return out;
    };
    const slabs = [];
    const split = (poly, depth) => {
      let x0 = 99, x1 = -99, z0 = 99, z1 = -99, area = 0;
      poly.forEach((p, i) => { const n = poly[(i + 1) % poly.length]; area += (p[0] * n[1] - n[0] * p[1]) / 2; x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); });
      area = Math.abs(area);
      if (depth > 4 && (area < 4.2 || (area < 8 && rnd() < .45))) { slabs.push(poly); return; }
      const a = (x1 - x0 > z1 - z0 ? 0 : Math.PI / 2) + R(-.27, .27), nx = Math.cos(a), nz = Math.sin(a), k = R(.38, .62);
      const c = nx * (x0 + (x1 - x0) * k) + nz * (z0 + (z1 - z0) * k);
      for (const s of [1, -1]) { const part = clip(poly, nx * s, nz * s, c * s); if (part.length > 2) split(part, depth + 1); }
    };
    for (const [ax, az] of [[-20, -20], [0, -20], [-20, 0], [0, 0]]) split([[ax, az], [ax + 20, az], [ax + 20, az + 20], [ax, az + 20]], 2);
    // una de cada nueve losas está partida en trozos; algunas faltan y dejan ver la tierra
    for (let i = slabs.length; i--;) if (rnd() < .12) { const p = slabs.splice(i, 1)[0], n = 1 + (rnd() * 3 | 0); let parts = [p]; for (let k = 0; k < n; k++) { let cx = 0, cz = 0; p.forEach(q => { cx += q[0] / p.length; cz += q[1] / p.length; }); const a = R(0, 3.14), nx = Math.cos(a), nz = Math.sin(a), c = nx * (cx + R(-.4, .4)) + nz * (cz + R(-.4, .4)); parts = parts.flatMap(q => [clip(q, nx, nz, c), clip(q, -nx, -nz, -c)]).filter(q => q.length > 2); } parts.forEach(q => { q.broken = 1; slabs.push(q); }); }
    for (const poly of slabs) {
      if (poly.length < 3) continue;
      let cx = 0, cz = 0; poly.forEach(p => { cx += p[0] / poly.length; cz += p[1] / poly.length; });
      const far = Math.hypot(cx, cz) > 7; if (poly.broken && far && rnd() < .16) continue;
      const sunk = far && rnd() < .13 ? R(.03, .06) : 0, tl = poly.broken && far ? 2.6 : 1;
      const ring = [];
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const n = Math.max(1, Math.round(L / .95));
        for (let k = 0; k < n; k++) {
          const t = k / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, dx = cx - x, dz = cz - z, d = Math.hypot(dx, dz) || 1;
          const in_ = R(.012, .028) + (rnd() < .1 ? R(.05, .18) : 0); ring.push([x + dx / d * in_, z + dz / d * in_, dx / d, dz / d]);
        }
      }
      const y0 = -R(.004, .026) - sunk, tx = R(-.01, .01) * tl, tz = R(-.01, .01) * tl;
      const Y = (x, z) => Math.min(0, y0 + tx * (x - cx) + tz * (z - cz));
      const top = ring.map(r => { const x = r[0] + r[2] * .05, z = r[1] + r[3] * .05; return [x, Y(x, z), z]; });
      const low = ring.map(r => [r[0], -.15, r[1]]), mid = ring.map(r => [r[0] + r[2] * .22, Y(r[0] + r[2] * .22, r[1] + r[3] * .22), r[1] + r[3] * .22]), cv = []; const cw = (...a) => { for (const v of a) cv.push(v, v, v); };
      const pos = [], C = [cx, Y(cx, cz), cz];
      for (let i = 0; i < ring.length; i++) {
        const j = (i + 1) % ring.length;
        pos.push(...C, ...mid[j], ...mid[i]); cw(1, 1, 1);
        pos.push(...mid[i], ...mid[j], ...top[j], ...mid[i], ...top[j], ...top[i]); cw(1, 1, .8, 1, .8, .8);
        pos.push(...top[i], ...top[j], ...low[j], ...top[i], ...low[j], ...low[i]); cw(1.15, 1.15, .22, 1.15, .22, .22);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cv, 3));
      const v = R(.72, 1.14) * (1 - .5 * wet(cx, cz)), w = R(-.05, .05);
      bag.add('floor', g, null, { tint: [v + w, v, v - w], tile: 3.4, grime: false, smooth: false });
    }
    for (let i = 0; i < 16; i++) bag.add('floor', new THREE.PlaneGeometry(10.1, 10.1), xf(-15 + (i % 4) * 10, -.13, -15 + (i >> 2) * 10, 0, -Math.PI / 2), { grime: false, tile: 3.4, tint: [.42, .34, .26] });
  }

  // lado 0: z=-20 (corre en x) · lado 1: x=-20 (corre en z); v = separación hacia dentro
  const wm = (side, u, y, v, ry = 0, rx = 0, rz = 0) => side === 0 ? xf(u, y, -20 + v, ry, rx, rz) : xf(-20 + v, y, u, Math.PI / 2 + ry, rx, rz);
  const GX = 2; // centro del portón
  const grates = [[0, 14, 3.05], [1, -12.5, 3.05]], AX = -6.9; // AX: arco con escalera

  // ── muros del fondo: sillares colosales ──
  for (const side of [0, 1]) {
    let y = -.1;
    [1.45, 1.15, 1.35, 1.05].forEach((rh, row) => {
      let u = -21 - R(0, 1);
      while (u < 20.3) {
        let len = R(2, 4.2); const end = Math.min(u + len, 20.4); len = end - u;
        const c = u + len / 2; u = end;
        if (len < .4) continue;
        const put = (a, b) => { if (b - a > .4) bag.add('wall', block(b - a - .05, rh - .05, 1.2, { b: .09, amp: .035, step: 1.1 }), wm(side, (a + b) / 2, y + rh / 2, -.6 + R(-.09, .11), R(-.012, .012)), { tint: R(.66, 1.08) }); };
        const l = c - len / 2, r = c + len / 2;
        if (side === 0 && row < 3 && Math.abs(c - GX) < 2.3 + len / 2) { put(l, Math.min(r, GX - 2.2)); put(Math.max(l, GX + 2.2), r); continue; } // hueco del portón
        if (side === 0 && row < 3 && Math.abs(c - AX) < 1.75 + len / 2) { put(l, Math.min(r, AX - 1.7)); put(Math.max(l, AX + 1.7), r); continue; }
        if (side === 1 && row > 0 && Math.abs(c - 6.2) < 1.2 + len / 2) { put(l, Math.min(r, 6.2 - R(1, 1.4))); put(Math.max(l, 6.2 + R(1, 1.4)), r); continue; } // boquete de las raíces
        if (row === 3 && rnd() < .2) continue;
        const h = row === 3 ? rh * R(.45, 1.15) : rh;
        bag.add('wall', block(len - .05, h - .05, 1.2, { b: .09, amp: .035, step: 1.1 }), wm(side, c, y + h / 2, -.6 + R(-.09, .11), R(-.012, .012)), { tint: R(.66, 1.08) });
      }
      y += rh;
    });
    for (let u = -16; u <= 16; u += 8) bag.add('wall', new THREE.PlaneGeometry(9, 4), wm(side, u, 2, -1.15), { grime: false, tint: VOID });
  }
  // contrafuertes macizos
  const butt = (side, u, h) => {
    bag.add('wall', block(1.35, h, .85, { b: .11, taper: .16, amp: .04, step: .9 }), wm(side, u, h / 2 - .05, .12), { tint: .92 });
    bag.add('wall', block(1.65, .45, 1.15, { b: .09, step: .9 }), wm(side, u, .16, .14), { tint: .8 });
    bag.add('wall', block(1.45, .34, .95, { b: .07, step: .9 }), wm(side, u, h + .06, .1, R(-.05, .05)), { tint: 1.05 });
  };
  for (const [u, h] of [[-19, 3.4], [-10.2, 4.3], [11.2, 3.6], [17.3, 3]]) butt(0, u, h);
  for (const [u, h] of [[-17, 4.2], [-8.3, 4.4], [3.3, 4.4], [8.6, 3.8], [19, 2.4]]) butt(1, u, h);

  // ── relieves rúnicos (glifos geométricos propios) ──
  const glyph = (m, s, key = 'wall', tint = 1.25, sec) => {
    const pt = () => [(Math.floor(rnd() * 3) - 1) * .3, (Math.floor(rnd() * 4) - 1.5) * .3];
    const bar = (a, b) => {
      const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (l < .1) return;
      const g = new THREE.BoxGeometry(l * s + .045 * s, .075 * s, .05);
      g.applyMatrix4(xf((a[0] + b[0]) / 2 * s, (a[1] + b[1]) / 2 * s, 0, 0, 0, Math.atan2(dy, dx)));
      bag.add(key, g, m, { tint, grime: false, sec });
    };
    const x = (Math.floor(rnd() * 3) - 1) * .15; bar([x, -.45], [x, .45]);
    let a = [x, pt()[1]]; for (let i = 0; i < 3; i++) { const b = pt(); bar(a, b); a = rnd() < .5 ? b : [x, pt()[1]]; }
  };
  const panel = (side, u, y, n, v = .06) => {
    const w = n * .52 + .3;
    bag.add('wall', block(w, 1.05, .16, { b: .04, amp: .008, step: 1 }), wm(side, u, y, v), { tint: .6 });
    for (const s of [-1, 1]) bag.add('wall', block(w + .16, .12, .26, { b: .025, amp: .008, step: 1.5 }), wm(side, u, y + s * .6, v), { tint: 1.15 });
    for (let i = 0; i < n; i++) glyph(wm(side, u + (i - (n - 1) / 2) * .52, y, v + .095), .75);
  };
  panel(0, 9.7, 1.8, 3); panel(1, -10.3, 1.9, 4); 

  // ── portón sellado ──
  {
    const gx = GX, z = -20;
    for (const s of [-1, 1]) {
      let y = -.05;
      for (const h of [1.3, 1.15, 1.1]) { bag.add('wall', block(.95, h - .04, 1.2, { b: .12, amp: .035 }), xf(gx + s * 2.62, y + h / 2, z - .2, R(-.02, .02)), { tint: R(.95, 1.15) }); y += h; }
      glyph(xf(gx + s * 2.62, 1.85, z + .43), .9, 'glow', INLAY);
      glyph(xf(gx + s * 2.62, .75, z + .43), .7, 'wall', 1.4);
      bag.add('iron', block(2.05, 3.35, .2, { b: .03, amp: .01, step: 1.2 }), xf(gx + s * 1.06, 1.68, z - .42), { tint: 1.35, tile: 2 });
      for (const y2 of [.42, 1.25, 2.6, 3.15]) {
        bag.add('iron', block(2.05, .2, .14, { b: .03, amp: .006, step: 1.2 }), xf(gx + s * 1.06, y2, z - .27), { tint: 1.05 });
        for (let i = 0; i < 7; i++) bag.add('iron', new THREE.ConeGeometry(.06, .1, 5), xf(gx + s * (.2 + i * .29), y2, z - .17, 0, Math.PI / 2), { tint: 1.25, grime: false });
      }
    }
    bag.add('wall', block(6.6, .95, 1.55, { b: .16, amp: .045 }), xf(gx, 3.98, z - .25), { tint: 1.08 });
    bag.add('wall', hull([[-.6, -.6, 0], [.6, -.6, 0], [.95, .5, 0], [-.95, .5, 0], [-.45, -.45, .4], [.45, -.45, .4], [.68, .4, .4], [-.68, .4, .4]]), xf(gx, 4.0, z + .4), { tint: 1.15 });
    glyph(xf(gx, 4.0, z + .82), .8, 'glow', INLAY);
    for (let i = 0; i < 11; i++) bag.add('wall', block(R(.45, .65), .55, .8, { b: .07 }), xf(gx - 2.95 + i * .59, 4.75 + R(-.05, .08), z - .3), { tint: R(.8, 1) });
    bag.add('iron', new THREE.CylinderGeometry(.85, .92, .14, 8), xf(gx, 1.92, z - .2, 0, Math.PI / 2), { tint: 1.1 });
    bag.add('iron', new THREE.TorusGeometry(.66, .07, 5, 8), xf(gx, 1.92, z - .11, 0, 0, Math.PI / 8), { tint: 1.5, grime: false });
    for (let i = 0; i < 3; i++) bag.add('iron', new THREE.TorusGeometry(.47, .04, 4, 3), xf(gx, 1.92, z - .1, 0, 0, i * Math.PI / 4.5 + .5), { tint: 1.7, grime: false });
    bag.add('glow', new THREE.OctahedronGeometry(.15), xf(gx, 1.92, z - .08), { tint: INLAY, grime: false });
    bag.add('glow', new THREE.BoxGeometry(.035, 3.2, .02), xf(gx, 1.68, z - .34), { tint: EMBER, grime: false });
    bag.add('wall', new THREE.PlaneGeometry(4.6, 3.7), xf(gx, 1.8, z - .6), { grime: false, tint: VOID });
    bag.add('wall', block(5.4, .12, 1, { b: .04 }), xf(gx, .01, z + .05), { tint: .75 });
  }

  // ── cabeza de bestia sobre altar (muro oeste, mira a +X) ──
  const AZ = -2.5;
  {
    const root = new THREE.Matrix4().makeTranslation(-20, 0, AZ).scale(V3(1.35, 1.35, 1.35));
    const B = (key, g, x, y, z, o, rx = 0, ry = 0, rz = 0) => bag.add(key, g, root.clone().multiply(xf(x, y, z, ry, rx, rz)), o);
    B('wall', block(1.5, .28, 4.4, { b: .07 }), .45, .1, 0, { tint: .85 });
    B('wall', block(1.1, .3, 3.5, { b: .07 }), .28, .38, 0, { tint: .95 });
    B('wall', block(.95, .62, 2.3, { b: .1, amp: .035 }), .22, .83, 0, { tint: 1.05 });
    for (let i = 0; i < 4; i++) glyph(root.clone().multiply(xf(.71, .83, -.75 + i * .5, Math.PI / 2)), .48, 'glow', INLAY);
    for (let i = 0; i < 9; i++) { const a = -1.9 + i * .475; B('wall', block(.5, 1.25, .46, { b: .1, taper: .55 }), .02, 2.35 + Math.cos(a) * 1.05, Math.sin(a) * 1.25, { tint: .7 + (i % 2) * .18 }, a); }
    const H = (pts, x, y, z, tint) => B('wall', hull(pts.concat(pts.map(p => [p[0], p[1], -p[2]]))), x, y, z, { tint, tile: 2.2 });
    H([[0, -.6, .7], [.55, -.45, .8], [0, .65, .95], [.6, .5, .8], [.85, .2, .45], [.85, -.3, .4], [0, .95, .4]], .05, 2.25, 0, 1.12); // cráneo
    H([[0, -.22, .46], [1.15, -.28, .26], [1.22, -.02, .2], [.9, .2, .22], [0, .42, .3], [1.2, -.3, .1]], .6, 2.02, 0, 1.3); // hocico
    H([[0, -.2, .5], [.85, -.16, .26], [.95, .02, .24], [0, .14, .5], [.7, -.32, .12]], .55, 1.36, 0, 1.0); // mandíbula
    H([[0, -.1, .92], [.5, -.16, .86], [.6, .08, .68], [.1, .28, .8], [.72, .1, 0], [.6, -.14, 0]], .48, 2.68, 0, 1.45); // ceño
    B('wall', block(.5, .3, .8, { amp: 0 }), .95, 1.66, 0, { grime: false, tint: VOID });
    const boneT = [1.4, 1.1, .75];
    for (const s of [-1, 1]) {
      B('wall', new THREE.SphereGeometry(.17, 8, 6), .86, 2.45, s * .45, { grime: false, tint: VOID });
      B('glow', new THREE.OctahedronGeometry(.075), 1.0, 2.44, s * .45, { grime: false, tint: EMBER });
      B('wall', new THREE.SphereGeometry(.07, 6, 5), 1.79, 2.02, s * .12, { grime: false, tint: VOID });
      B('wall', horn([[.4, 2.75, s * .72], [.45, 3.15, s * 1.35], [.6, 3.75, s * 1.55], [1.05, 4.1, s * 1.3]], .25, .02, 6, 12), 0, 0, 0, { tint: boneT });
      B('wall', horn([[.6, 1.95, s * .68], [.95, 1.45, s * 1.02], [1.35, 1.35, s * .92], [1.55, 1.85, s * .72]], .15, .015, 6), 0, 0, 0, { tint: [2, 1.6, 1.1] });
      for (let i = 0; i < 4; i++) B('wall', new THREE.ConeGeometry(.055, .24 - (i % 2) * .08, 5), 1.05 + i * .19, 1.73 - (i % 2 ? -.03 : .01), s * (.3 - i * .045), { tint: [2.3, 1.9, 1.3] }, Math.PI);
      B('wall', block(.6, .5, .5, { b: .12 }), .35, 1.45, s * 1.05, { tint: .9 });
    }
    for (const dz of [-2.3, 0, 2.3]) col(-19, AZ + dz, 1.35);
  }

  // ── columnas colosales ──
  const COLS = [[-12, -7, 7.2], [-12, 6.5, 6], [-6, -12, 6.6], [5.5, -11.5, 7], [12, -3.5, 5.4], [12, 7, 6.8], [-4.5, 12.5, 5.8], [7, 12.5, 4.6], [14, 14, 6.2]];
  COLS.forEach(([x, z, h], n) => {
    const sec = 'c' + n, w = 2.1, ry = R(-.09, .09), o = t => ({ tint: t, sec });
    bag.add('col', block(w * 1.4, .45, w * 1.4, { b: .1 }), xf(x, .14, z, ry), o(.8));
    bag.add('col', block(w * 1.18, .3, w * 1.18, { b: .08 }), xf(x, .5, z, ry + R(-.05, .05)), o(.95));
    let y = .62; const segs = 3, sh = (h - .62 - .75) / segs;
    for (let i = 0; i < segs; i++) {
      const k = 1 - i * .055;
      bag.add('col', block(w * k, sh - .05, w * k, { b: .13, amp: .05, step: .85, taper: .05 }), xf(x + R(-.04, .04), y + sh / 2, z + R(-.04, .04), ry + R(-.025, .025)), o(R(.84, 1.08)));
      y += sh;
    }
    for (const by of [.62 + sh, .62 + 2 * sh]) bag.add('col', block(w * .99, .15, w * .99, { b: .02, amp: .004, step: 1.5 }), xf(x, by, z, ry), o([.62, .36, .27]));
    const broken = n % 3 === 1;
    if (!broken) {
      bag.add('col', block(w * 1.15, .34, w * 1.15, { b: .08 }), xf(x, y + .16, z, ry), o(1.02));
      bag.add('col', block(w * 1.38, .42, w * 1.38, { b: .1, amp: .05 }), xf(x, y + .52, z, ry), o(.9));
    } else {
      bag.add('col', block(w * .6, .7, w * .55, { b: .15, amp: .12 }), xf(x - .3, y + .1, z - .25, ry + .5, .22, .12), o(1.05));
      bag.add('col', block(w * .45, .4, w * .6, { b: .1, amp: .1 }), xf(x + .45, y, z + .3, ry - .4, -.15, -.2), o(.9));
    }
    // runas en las dos caras que ve la cámara
    for (let i = 0; i < Math.min(5, Math.floor((h - 2) / .72)); i++) for (const side of [0, 1]) {
      const k = 1 - clamp((1.25 + i * .72 - .62) / sh | 0, 0, 2) * .055, lit = (i + n + side) % 3 === 0;
      glyph(xf(x, 0, z, ry + side * Math.PI / 2).multiply(xf(0, 1.25 + i * .72, w / 2 * k * .985 + .035)), .66, lit ? 'colGlow' : 'col', lit ? INLAY : .34, sec);
    }
    col(x, z, 1.45);
  });
  // ── muretes rotos cercanos (≤0.7) ──
  for (const side of [0, 1]) {
    let u = -20.2;
    while (u < 20.3) {
      const len = R(1.2, 3), c = u + len / 2; u += len + (rnd() < .18 ? R(.5, 1.4) : .04);
      if (c > 20.2) continue;
      const h = R(.25, .68), m = side ? xf(20.42, h / 2 - .08, c, Math.PI / 2 + R(-.05, .05)) : xf(c, h / 2 - .08, 20.42, R(-.05, .05));
      bag.add('wall', block(len, h, .7, { b: .09, amp: .045, step: 1.1 }), m, { tint: R(.6, .9) });
      if (rnd() < .4) bag.add('wall', block(R(.4, .7), R(.18, .3), R(.4, .6), { b: .08, amp: .05 }), side ? xf(20.4, h + .02, c + R(-.3, .3), R(0, 3), R(-.2, .2)) : xf(c + R(-.3, .3), h + .02, 20.4, R(0, 3), 0, R(-.2, .2)), { tint: R(.7, 1) });
    }
  }

  // ── rejillas lunares ──
  {
    const skyGeo = [];
    for (const [side, u, y] of grates) {
      for (const [du, dy, w, h] of [[0, .82, 2.1, .36], [0, -.82, 2.1, .36], [-.9, 0, .34, 1.3], [.9, 0, .34, 1.3]])
        bag.add('wall', block(w, h, .5, { b: .07 }), wm(side, u + du, y + dy, .07), { tint: 1.1 });
      for (let i = 0; i < 5; i++) bag.add('iron', new THREE.CylinderGeometry(.045, .045, 1.35, 5), wm(side, u - .56 + i * .28, y, .26), { grime: false });
      for (const dy of [-.25, .28]) bag.add('iron', new THREE.BoxGeometry(1.5, .08, .08), wm(side, u, y + dy, .27), { grime: false });
      skyGeo.push(new THREE.PlaneGeometry(1.5, 1.35).applyMatrix4(wm(side, u, y, .11)));
    }
    scene.add(new THREE.Mesh(mergeGeometries(skyGeo), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x6f93d0).multiplyScalar(1.5), fog: false })));
  }

  // ── braseros ──
  const braziers = [[-.6, -17.1], [4.6, -17.1], [-18.4, -9], [-18.4, 4], [18.3, -1], [18.3, 9], [2, 18.3], [-9.5, 18.3]].map(p => V3(p[0], 0, p[1]));
  for (const b of braziers) {
    const pts = [[.12, .82], [.3, .88], [.5, 1.02], [.6, 1.26], [.66, 1.3], [.6, 1.33], [.5, 1.2], [.0, 1.14]].map(p => new THREE.Vector2(p[0], p[1]));
    bag.add('iron', new THREE.LatheGeometry(pts, 9), xf(b.x, 0, b.z), { tint: 1.1, grime: false });
    for (let i = 0; i < 3; i++) { const a = i * 2.094 + .4, c = Math.cos(a), s = Math.sin(a); bag.add('iron', horn([[c * .52, 0, s * .52], [c * .28, .45, s * .28], [c * .2, .75, s * .2], [c * .52, 1.12, s * .52]], .075, .05, 4, 7), xf(b.x, 0, b.z), { grime: false }); }
    bag.add('iron', new THREE.TorusGeometry(.3, .04, 4, 9), xf(b.x, .46, b.z, 0, Math.PI / 2), { grime: false });
    for (let i = 0; i < 18; i++) { const a = R(0, 6.28), r = Math.sqrt(rnd()) * .46, hot = rnd() < .55; bag.add(hot ? 'glow' : 'wall', new THREE.DodecahedronGeometry(R(.07, .12), 0), xf(b.x + Math.cos(a) * r, 1.2 + R(0, .09), b.z + Math.sin(a) * r, R(0, 6), R(0, 6)), { grime: false, tint: hot ? EMBER : .08 }); }
    col(b.x, b.z, .6);
  }

  // ── foso de brasas pegado al muro norte ──
  const PIT = { x0: -17, x1: -10.6, z0: -20, z1: -17.6 };
  {
    const cx = (PIT.x0 + PIT.x1) / 2, w = PIT.x1 - PIT.x0;
    for (let x = PIT.x0; x < PIT.x1 - .1; x += 1.07) bag.add('wall', block(1.02, R(.34, .46), .5, { b: .09, amp: .045 }), xf(x + .53, .15, PIT.z1, R(-.05, .05)), { tint: R(.8, 1.05) });
    for (const x of [PIT.x0 - .1, PIT.x1 + .1]) for (let z = PIT.z0 + .5; z < PIT.z1; z += 1) bag.add('wall', block(.5, R(.34, .46), .96, { b: .09, amp: .045 }), xf(x, .15, z), { tint: R(.8, 1.05) });
    for (let i = 0; i < 110; i++) { const hot = rnd() < .28; bag.add(hot ? 'glow' : 'wall', new THREE.DodecahedronGeometry(R(.09, .2), 0), xf(R(PIT.x0 + .25, PIT.x1 - .25), R(.02, .1), R(PIT.z0 + .2, PIT.z1 - .35), R(0, 6), R(0, 6)), { grime: false, tint: hot ? [1.2, .11, .01] : .07 }); }
    for (let x = PIT.x0 + .8; x < PIT.x1; x += .55) bag.add('iron', new THREE.BoxGeometry(.08, .08, 2.5), xf(x, .4, -18.85), { grime: false, tint: .8 });
    const lava = new THREE.Mesh(new THREE.PlaneGeometry(w, PIT.z1 - PIT.z0).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      uniforms: { uT: time },
      vertexShader: 'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
      fragmentShader: `uniform float uT;varying vec3 w;${NOISE}
      void main(){vec2 p=w.xz*1.5;float n=fbm(p+vec2(uT*.05,-uT*.03));float c=abs(fbm(p*1.7+n*1.5+uT*.04)-.5);
      float k=smoothstep(.09,0.,c)+smoothstep(.58,.85,n)*.6;
      gl_FragColor=vec4(vec3(.035,.008,.004)+vec3(2.1,.36,.03)*k*(.75+.25*sin(uT*2.+n*20.)),1.);}`
    }));
    lava.position.set(cx, .012, (PIT.z0 + PIT.z1) / 2); scene.add(lava);
    for (const x of [-15.8, -13.8, -11.8]) col(x, -18.6, 1.25);
  }
  const sites = braziers.map(b => V3(b.x * .965, 2.15, b.z * .965));
  sites.push(V3(-13.8, 1.5, -18));

  // ── escombros, huesos y osario ──
  let rock, cluster, bone, skull;
  {
    rock = (x, z, s) => bag.add('wall', block(s, s * R(.4, .8), s * R(.6, 1), { b: s * .25, amp: s * .14, step: 2 }), xf(x, s * .18, z, R(0, 6), R(-.3, .3), R(-.3, .3)), { tint: R(.6, 1), tile: 1.5 });
    cluster = (x, z, n, sp, s) => { for (let i = 0; i < n; i++) rock(clamp(x + R(-sp, sp), -19.9, 19.9), clamp(z + R(-sp, sp), -19.9, 19.9), R(.09, s) * (i ? 1 : 2.1)); };
    for (const [x, z] of [[-19.2, -19.2], [-19.3, -5.6], [-19.2, 1.2], [-18.6, 19], [19.2, 19], [19.3, 4.5], [19, -19], [-7, -19.4], [12, 19.3], [-19.3, -15]]) cluster(x, z, 8, .65, .36);
    for (const [x, z] of COLS) { cluster(x - 1.5, z - .6, 4, .35, .22); cluster(x + .5, z + 1.55, 3, .3, .18); }
    cluster(WATER.x - 2, WATER.z + 1, 6, 1.4, .34); cluster(WATER.x + 3, WATER.z - 3, 6, 1, .4);
    for (let i = 0; i < 130; i++) { const a = R(-19.8, 19.8), e = R(18.6, 19.9) * (rnd() < .5 ? -1 : 1); rnd() < .5 ? rock(a, e, R(.05, .14)) : rock(e, a, R(.05, .14)); }
    for (let i = 0; i < 40; i++) { const a = R(0, 6.28), r = R(7.5, 17); rock(Math.cos(a) * r, Math.sin(a) * r, R(.04, .09)); }
    const boneT = () => { const v = R(1.1, 1.75); return [v, v * .84, v * .6]; };
    bone = (x, z, l, a, y = .045) => {
      const o = { smooth: true, grime: false, tint: boneT() };
      bag.add('wall', new THREE.CylinderGeometry(l * .05, l * .06, l, 4, 1, true), xf(x, y, z, a, 0, Math.PI / 2), o);
      for (const s of [-1, 1]) bag.add('wall', new THREE.OctahedronGeometry(l * .11, 0), xf(x + Math.cos(a) * s * l / 2, y, z - Math.sin(a) * s * l / 2), o);
    };
    skull = (x, y, z, a, rx = R(-.3, .2)) => {
      const m = xf(x, y, z, a, rx, R(-.3, .3)), t = boneT(), at = (g, tint, px, py, pz) => bag.add('wall', g.applyMatrix4(xf(px, py, pz)), m, { grime: false, tint });
      at(new THREE.IcosahedronGeometry(.14, 1), t, 0, .04, 0); at(new THREE.BoxGeometry(.14, .09, .1), t, 0, -.055, .105);
      for (const s of [-1, 1]) at(new THREE.TetrahedronGeometry(.052, 0), VOID, s * .052, .035, .128);
    };
    for (const [x, z, n] of [[-18, -16, 6], [-8, -18.5, 5], [-18.5, 0.8, 5], [14, 17.5, 7], [17.5, 3, 5], [15, -18, 6], [-1, 18.4, 5], [-17.5, -6, 4], [8.5, -18.6, 4], [-15.5, 3.5, 4], [17.5, -15, 5]]) {
      for (let i = 0; i < n; i++) bone(x + R(-.7, .7), z + R(-.7, .7), R(.25, .55), R(0, 6.3));
      skull(x + R(-.4, .4), .1, z + R(-.4, .4), R(-.5, 2)); if (rnd() < .5) skull(x + R(-.7, .7), .1, z + R(-.7, .7), R(-.5, 2));
    }
    // estantería de cráneos en el muro oeste
    for (let row = 0; row < 3; row++) {
      const y = .42 + row * .72, x = -19.55 - row * .1;
      bag.add('wall', block(9, .16, .95 - row * .2, { b: .03, amp: .012, step: 1.5 }), xf(x, y - .2, 13.2, Math.PI / 2), { tint: .9 });
      for (let z = 8.9; z < 17.6; z += .39) if (rnd() > .12) skull(x + .12, y, z + R(-.05, .05), Math.PI / 2 + R(-.3, .3), R(-.12, .12));
    }
    for (let z = 8.7; z <= 17.8; z += 2.25) bag.add('wall', block(.6, 2.5, .34, { b: .06 }), xf(-19.65, 1.2, z), { tint: 1.05 });
    for (const z of [9.5, 11.4, 13.3, 15.2, 17]) col(-19.85, z, 1);
    // montones
    for (const [x, z, r, ns, nb] of [[-15.6, 16.4, 1.3, 30, 34], [-10.8, 19.2, .9, 12, 16], [-18.4, 18.4, 1.4, 22, 20]]) {
      for (let i = 0; i < ns; i++) { const a = R(0, 6.28), d = Math.sqrt(rnd()) * r; skull(x + Math.cos(a) * d, .09 + (1 - d / r) * .55 * R(.6, 1), z + Math.sin(a) * d, R(-1, 2.5)); }
      for (let i = 0; i < nb; i++) { const a = R(0, 6.28), d = Math.sqrt(rnd()) * r * 1.35; bone(x + Math.cos(a) * d, z + Math.sin(a) * d, R(.3, .65), R(0, 6.3), .05 + Math.max(0, 1 - d / r) * .4); }
      if (r > 1) col(x, z, r * .85);
    }
    for (let i = 0; i < 70; i++) bone(R(-18.5, -10), R(9.5, 19), R(.2, .45), R(0, 6.3), .03);
  }
  // ── cadenas ──
  {
    const link = new THREE.TorusGeometry(.13, .04, 3, 7); link.scale(1, 1.5, 1);
    const chain = (a, b, sag, sc = 1, pv) => { // cadenas que se mecen: pivote por vértice
      const c = new THREE.QuadraticBezierCurve3(V3(...a), V3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - sag * 2, (a[2] + b[2]) / 2), V3(...b));
      const n = Math.max(2, Math.round(c.getLength() / (.3 * sc))), up = V3(0, 1, 0);
      for (let i = 0; i <= n; i++) {
        const t = i / n, p = c.getPointAt(t), d = c.getTangentAt(t);
        const q = new THREE.Quaternion().setFromUnitVectors(up, d).multiply(new THREE.Quaternion().setFromAxisAngle(up, (i % 2) * Math.PI / 2 + .35));
        const g = link.toNonIndexed(), N = g.attributes.position.count, w = new Float32Array(N * 4); for (let k = 0; k < N; k++) w.set(pv ? [pv[0], pv[1], pv[2], pv[3]] : [a[0], p.y + Math.sin(t * Math.PI) * 1.2, a[2], 3], k * 4);
        g.setAttribute('aSw', new THREE.BufferAttribute(w, 4)); bag.add('swing', g, new THREE.Matrix4().compose(p, q, V3(sc, sc, sc)), { smooth: true, grime: false, tint: 1.5 });
      }
    };
    chain([-1.2, 4.7, -19.2], [5.2, 4.7, -19.2], .8, 1.1);
    chain([GX - 1.9, 3.3, -19.95], [GX + 1.9, .5, -19.95], .08); chain([GX + 1.9, 3.3, -19.92], [GX - 1.9, .5, -19.92], .08);
    chain([-19.3, 4.4, -8.3], [-19.2, 4.6, -5], .7); chain([-19.2, 4.6, 0], [-19.3, 4.4, 3.3], .7);
    chain([-19.3, 4.3, 3.3], [-19.3, 3.9, 8.6], .9); chain([-10.2, 4.3, -19.3], [-17, 4, -19.6], 1);
    chain([11.2, 3.6, -19.3], [17.3, 3, -19.3], .6);
    // jaulas colgantes con restos
    for (const [x, z, y] of [[-9.6, -16.6, 2.3], [16.6, -16.2, 2.1], [-16.4, -5.6, 2.5]]) {
      const pv = [x, 7, z, 6], C = (g, m) => { g = g.index ? g.toNonIndexed() : g; const N = g.attributes.position.count, w = new Float32Array(N * 4); for (let k = 0; k < N; k++) w.set(pv, k * 4); g.setAttribute('aSw', new THREE.BufferAttribute(w, 4)); bag.add('swing', g, m, { grime: false, tint: 1.3 }); };
      chain([x, 7, z], [x, y + 1.5, z], 0, 1, pv);
      for (const [dy, r] of [[0, .5], [.75, .52], [1.3, .4]]) C(new THREE.TorusGeometry(r, .035, 4, 10), xf(x, y + dy, z, 0, Math.PI / 2));
      C(new THREE.CylinderGeometry(.48, .48, .05, 10), xf(x, y, z));
      for (let i = 0; i < 9; i++) { const a = i * .698; C(horn([[Math.cos(a) * .5, y, Math.sin(a) * .5], [Math.cos(a) * .53, y + .75, Math.sin(a) * .53], [Math.cos(a) * .38, y + 1.3, Math.sin(a) * .38], [0, y + 1.55, 0]], .022, .022, 4, 6).translate(x, 0, z), null); }
    }
    for (const [x, y, z] of [[-18.9, 1.4, -7], [-18.9, 1.6, 2], [-10.4, 1.7, -19.1], [-17, 1.2, -19.1], [9.5, 1.5, -19.4]]) chain([x, 6.5, z], [x + .15, y, z + .15], 0, 1.15, [x, 6.5, z, 5]);
  }
  // ── arco con escalera que sube a la oscuridad (muro norte) ──
  {
    for (let i = 0; i < 9; i++) bag.add('wall', block(i < 4 ? 3.5 - i * .22 : 2.6, .3, .5, { b: .05, amp: .02, step: .9 }), xf(AX + R(-.02, .02), .12 + i * .27, -18.1 - i * .42, R(-.01, .01)), { tint: R(.8, 1.05) });
    for (const s of [-1, 1]) {
      let y = -.05; for (const h of [.95, .8, .75]) { bag.add('wall', block(.72, h - .04, 1.3, { b: .09, amp: .03 }), xf(AX + s * 1.66, y + h / 2, -20.1, R(-.02, .02)), { tint: R(.95, 1.15) }); y += h; }
      bag.add('wall', block(.9, .24, 1.45, { b: .05 }), xf(AX + s * 1.62, 2.42, -20.1), { tint: 1.2 });
      bag.add('wall', block(.95, .8, 1.1, { b: .1 }), xf(AX + s * 1.75, 3.62, -20.3), { tint: .8 });
    }
    for (let i = 0; i < 9; i++) { const a = Math.PI * (i + .5) / 9; bag.add('wall', block(.6, .8, 1.35, { b: .07, amp: .025, taper: -.12 }), xf(AX + Math.cos(a) * 1.62, 2.5 + Math.sin(a) * 1.5, -20.1, 0, 0, a - Math.PI / 2), { tint: i === 4 ? 1.35 : R(.85, 1.1) }); }
    glyph(xf(AX, 4.02, -19.38), .6, 'glow', INLAY);
    bag.add('wall', new THREE.PlaneGeometry(4, 5), xf(AX, 2.4, -21.9), { grime: false, tint: .02 });
    col(AX - 1.3, -19.2, 1.1); col(AX + 1.3, -19.2, 1.1); col(AX, -19.4, 1.1);
  }

  // ── guerreros de piedra: dos centinelas flanquean el portón; otro vigila el oeste ──
  const headOf = (add, k = 0) => {
    const H = (pts, t, x = 0, y = 0, z = 0) => add(hull(pts.concat(pts.map(p => [-p[0], p[1], p[2]]))), xf(x, y, z), t);
    H([[.0, .42, -.05], [.2, .34, .02], [.27, .1, .12], [.27, .05, -.2], [.18, .3, -.2], [.25, -.12, .1], [.2, -.14, -.2]], 1.05); // yelmo
    H([[.30, .1, .1], [.30, .0, .1], [.0, .12, .31], [.0, .0, .33], [.28, .1, -.2], [.28, 0, -.2]], 1.35);              // aro
    H([[.035, .12, .31], [.03, -.16, .33], [.05, -.16, .22]], 1.4);                                                    // nasal
    H([[.21, -.1, .16], [.12, -.5, .26], [0, -.72, .24], [.2, -.1, -.02], [.06, -.42, .34], [0, -.12, .26]], .85);     // barba
    for (const s of [-1, 1]) { add(new THREE.BoxGeometry(.13, .055, .06), xf(s * .12, -.035, .245), VOID); if (k) add(horn([[s * .22, .16, -.02], [s * .46, .22, 0], [s * .56, .5, .06]], .075, .012, 6, 7), null, 1.25); }
    add(block(.07, .3, .5, { b: .02 }), xf(0, .42, -.03), 1.2);
  };
  const statue = (m, k = 0) => {
    const A = (g, mm, tint) => bag.add('wall', g, mm ? m.clone().multiply(mm) : m, { tint, tile: 2, grime: tint > .1 });
    A(block(1.9, .5, 1.5, { b: .09 }), xf(0, .2, 0), .85); A(block(1.6, .26, 1.25, { b: .06 }), xf(0, .56, 0), 1.05);
    A(block(1.2, 1.75, .8, { b: .16, taper: .16, amp: .02 }), xf(0, 1.5, -.05), .95);
    for (let i = 0; i < 7; i++) A(horn([[-.5 + i * .167, .7, .36], [-.44 + i * .147, 1.5, .33], [-.36 + i * .12, 2.3, .24]], .075, .04, 5, 5), null, .8 + (i % 2) * .3);
    A(block(1.02, .2, .74, { b: .05 }), xf(0, 2.34, 0), .75);
    const H = (pts, t) => A(hull(pts.concat(pts.map(p => [-p[0], p[1], p[2]]))), null, t);
    H([[.42, 2.35, .3], [.42, 2.35, -.3], [.66, 3.15, .28], [.68, 3.12, -.3], [.24, 3.42, -.2], [.2, 3.36, .22], [.3, 2.95, .44]], 1.08);
    for (const s of [-1, 1]) {
      A(hull([[s * .5, 3.38, -.3], [s * .5, 3.36, .32], [s * .98, 3.2, 0], [s * .9, 2.88, .3], [s * .9, 2.88, -.28], [s * .55, 2.92, .4], [s * .6, 3.46, 0]]), null, 1.2);
      A(horn([[s * .78, 3.1, 0], [s * .84, 2.72, .12], [s * .52, 2.44, .46], [s * .1, 2.36, .66]], .21, .13, 7, 10), null, .98);
    }
    A(block(.34, .26, .3, { b: .06 }), xf(0, 2.3, .68), 1.15);
    A(hull([[-.17, 2.05, .74], [.17, 2.05, .74], [-.17, 2.05, .62], [.17, 2.05, .62], [-.13, .95, .73], [.13, .95, .73], [0, .68, .67]]), null, 1.75); // mandoble
    A(block(.72, .12, .14, { b: .03 }), xf(0, 2.1, .68), 1.8); A(new THREE.OctahedronGeometry(.11), xf(0, 2.56, .68), 1.3);
    headOf((g, mm, t) => A(g, xf(0, 3.72, .1, 0, .12).multiply(mm || xf(0, 0, 0)), t), k);
    for (const s of [-1, 1]) if (k !== 2) bag.add('glow', new THREE.OctahedronGeometry(.028), m.clone().multiply(xf(s * .12, 3.66, .37)), { tint: [.05, .5, .85], grime: false });
  };
  statue(xf(-3.75, 0, -19.1, .1, 0, 0, 1.08), 1); statue(xf(7.75, 0, -19.1, -.1, 0, 0, 1.08), 1); statue(xf(-19.1, 0, -15.6, Math.PI / 2 - .1), 2);
  col(-3.75, -19, 1.15); col(7.75, -19, 1.15); col(-19, -15.6, 1.1);
  // el rey caído: cabeza y mano colosales hundidas en la zona inundada
  headOf((g, mm, t) => bag.add('wall', g, xf(14.9, .72, -13.6, .95, -.5, .55, 3.1).multiply(mm || xf(0, 0, 0)), { tint: t, tile: 3 }), 1); col(14.9, -13.6, 1.35);
  for (let i = 0; i < 4; i++) bag.add('wall', horn([[11.4 + i * .3, -.1, -16.6], [11.35 + i * .32, .75 + (i % 3) * .1, -16.4], [11.3 + i * .32, 1.05, -15.9], [11.3 + i * .3, .72, -15.55]], .17, .11, 6, 8), null, { tint: 1.05, tile: 2 }); col(11.8, -16.1, .75);
  bag.add('wall', block(2.4, .9, 1.4, { b: .16, amp: .07, taper: .2 }), xf(17.3, .2, -11.2, .5, .1, .2), { tint: .9 }); col(17.4, -11.2, 1.1);

  // ── raíces del fresno muerto: revientan el muro oeste y levantan las losas ──
  {
    const RT = (pts, r0, r1, seg = 14, t = 1) => bag.add('wood', horn(pts, r0, r1, 7, seg), null, { tint: [t, t * .95, t * .88], tile: 1.1, grime: false });
    for (let i = 0; i < 9; i++) { const z = 6.2 + R(-1.1, 1.1), z1 = 6.2 + (i - 4) * .5; RT([[-21.2, R(3.6, 5.4), z], [-19.9, R(2, 4), z + R(-.3, .3)], [-19.2 + R(0, .3), R(.7, 1.7), z1], [-18.3 + R(0, .5), .1, z1 + R(-.5, .5)], [-17.4, -.1, z1 * 1.12 - .8]], R(.2, .42), .13, 14, R(.8, 1.3)); }
    let k = 0; for (const [a, l] of [[-.85, 7], [-.5, 9], [-.2, 6.5], [.08, 10], [.32, 7.5], [.62, 9], [.95, 6]]) {
      let x = -18.6, z = 6.2 + a * 1.4, d = a; const p = []; for (let i = 0; i <= 7; i++) { p.push([x, i === 0 ? .25 : Math.sin(i * 2.1 + k) * .09 + .02 - (i === 7 ? .12 : 0), z]); d += R(-.38, .38); x += Math.cos(d) * l / 7; z += Math.sin(d) * l / 7; if (i > 1 && i < 6 && rnd() < .75) { const e = d + (rnd() < .5 ? -1 : 1) * R(.6, 1.1), m = l * .2; RT([[x, .03, z], [x + Math.cos(e) * m, .05, z + Math.sin(e) * m], [x + Math.cos(e + .5) * m * 2, -.06, z + Math.sin(e + .5) * m * 2]], .07, .015, 7); } }
      RT(p, .24 - k * .012, .03, 26, R(.85, 1.25)); k++;
      for (let q = 2; q < 5; q += 2) { const w = p[q]; bag.add('floor', block(R(.6, 1.1), .1, R(.5, .9), { b: .02, amp: .02 }), xf(w[0] + R(-.3, .3), .07, w[2] + R(-.4, .4), R(0, 6), R(-.22, .22), R(-.22, .22)), { tint: R(.8, 1.1), tile: 3.4, grime: false }); }
    }
    col(-18.9, 6.2, 1.55); cluster(-17.6, 6.4, 9, 1.5, .4);
    // raicillas que cuelgan
    for (let i = 0; i < 12; i++) { const z = 6.2 + R(-1.4, 1.4), y = R(1.6, 3.6); RT([[-19.6, y, z], [-19.2, y - .3, z + R(-.2, .2)], [-19.1, y - R(.7, 1.3), z + R(-.3, .3)]], .035, .008, 6); }
  }

  // ── sarcófagos abiertos ──
  const tombs = [[16.2, 4, 1.42], [-7.4, 16.2, .12], [16.3, -6.4, 1.72], [-15.4, -11.9, .25]];
  tombs.forEach(([x, z, ry], n) => {
    const m = xf(x, 0, z, ry), T = (key, g, mm, o) => bag.add(key, g, m.clone().multiply(mm), { tile: 2, ...o });
    T('wall', block(2.7, .22, 1.5, { b: .06 }), xf(0, .08, 0), { tint: .8 });
    for (const s of [-1, 1]) { T('wall', block(2.4, .72, .2, { b: .04, amp: .012 }), xf(0, .52, s * .5), { tint: 1.08 }); T('wall', block(.2, .72, 1.2, { b: .04, amp: .012 }), xf(s * 1.1, .52, 0), { tint: 1.0 }); }
    T('wall', new THREE.PlaneGeometry(2.1, .9), xf(0, .24, 0, 0, -Math.PI / 2), { grime: false, tint: .1 });
    for (let i = 0; i < 4; i++) glyph(m.clone().multiply(xf(-.75 + i * .5, .52, .61)), .5, n % 2 ? 'wall' : 'glow', n % 2 ? .4 : INLAY);
    // tapa corrida con la figura del muerto
    const lid = n % 2 ? xf(.35, .22, 1.15, .12, .62, 0) : xf(.55, .96, .3, .38, .06, .05), Ld = (g, mm, t) => bag.add('wall', g, m.clone().multiply(lid).multiply(mm), { tint: t, tile: 2 });
    Ld(block(2.35, .17, 1.12, { b: .04, amp: .012 }), xf(0, 0, 0), 1.1); Ld(hull([[-.8, .08, .22], [-.8, .08, -.22], [.75, .08, .16], [.75, .08, -.16], [-.6, .24, .13], [-.6, .24, -.13], [.6, .18, 0]]), xf(0, 0, 0), 1.3); Ld(new THREE.SphereGeometry(.15, 8, 6), xf(-.95, .14, 0), 1.35); Ld(block(1.1, .05, .09, { b: .015 }), xf(.05, .26, 0), 1.45);
    const at = (px, pz) => { const v = V3(px, 0, pz).applyMatrix4(m); return v; };
    let v = at(-.75, 0); skull(v.x, .36, v.z, ry + 1.2); for (let i = 0; i < 6; i++) { v = at(-.4 + i * .22, R(-.2, .2)); bone(v.x, v.z, R(.3, .5), ry + R(-.4, .4), .3); }
    for (const s of [-.75, .75]) { v = at(s, 0); col(v.x, v.z, .85); }
  });

  // ── armas de los caídos ──
  {
    const I = (g, m, t = 1.5) => bag.add('iron', g, m, { tint: t, grime: false, tile: 1.2 }), Wd = (g, m) => bag.add('wood', g, m, { grime: false, tile: .8, tint: 1.3 });
    const sword = (x, z, s = 1, tx = R(-.2, .2), tz = R(-.2, .2)) => { const m = xf(x, -.12 * s, z, R(0, 6.3), tx, tz, s); I(hull([[-.055, 0, 0], [.055, 0, 0], [0, 0, .016], [0, 0, -.016], [-.05, .9, 0], [.05, .9, 0], [0, .9, .016], [0, .9, -.016]]), m, 2); I(new THREE.BoxGeometry(.34, .05, .06), m.clone().multiply(xf(0, .92, 0)), 1.3); Wd(new THREE.CylinderGeometry(.022, .025, .22, 6), m.clone().multiply(xf(0, 1.05, 0))); I(new THREE.OctahedronGeometry(.05), m.clone().multiply(xf(0, 1.19, 0)), 1.6); };
    const spear = (x, z, s = 1, tx = R(-.35, .35), tz = R(-.35, .35)) => { const m = xf(x, -.1, z, R(0, 6.3), tx, tz, s); Wd(new THREE.CylinderGeometry(.022, .026, 2, 6).translate(0, 1, 0), m); I(hull([[-.07, 2, 0], [.07, 2, 0], [0, 2.38, 0], [0, 2.05, .02], [0, 2.05, -.02], [0, 1.9, 0]]), m, 1.9); };
    const axe = (x, z, s = 1) => { const m = xf(x, .55 * s, z, R(0, 6.3), R(-.3, .3), 2.6 + R(-.2, .2), s); Wd(new THREE.CylinderGeometry(.024, .03, 1.1, 6), m); I(hull([[.02, .5, .025], [.02, .5, -.025], [.02, .28, .025], [.02, .28, -.025], [.3, .62, 0], [.34, .4, 0], [.27, .14, 0]]), m, 1.8); };
    const shield = (x, z, y = .05, rx = R(-.12, .12), rz = R(-.12, .12)) => { const m = xf(x, y, z, R(0, 6), rx, rz); Wd(new THREE.CylinderGeometry(.43, .43, .045, 16), m); I(new THREE.TorusGeometry(.43, .025, 5, 18).rotateX(Math.PI / 2), m, 1.4); I(new THREE.SphereGeometry(.11, 8, 5, 0, 7, 0, 1.6), m.clone().multiply(xf(0, .02, 0)), 1.7); };
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) sword(GX + s * (2.1 + i * .12), -15.3 + i * 1.5, 1.12, R(-.06, .06), R(-.06, .06)); // avenida de espadas hacia el portón
    for (const [x, z] of [[-9.4, -4.2], [9.6, 3.6], [-1.8, 10.8], [9.2, -8.4], [-9.8, 10.2], [3.6, -13.6]]) { sword(x, z, 1.05); spear(x + R(-1, 1), z + R(-1, 1)); axe(x + R(-1.3, 1.3), z + R(-1.3, 1.3)); shield(x + R(-1, 1), z + R(-1, 1)); if (rnd() < .6) sword(x + R(-1.3, 1.3), z + R(-1.3, 1.3), .95, R(-.45, .45), R(-.45, .45)); }
    for (const [x, z] of [[-13.4, -6.2], [12.9, -5.2], [13.6, 8], [-5.8, -13.4]]) shield(x, z, .42, 1.25, 0);
  }

  // cera derretida y repisas para velas; todo lo rompible se junta aquí
  const candleSpots = [], cc = (x, z, n, sp = .32, y = 0) => { for (let i = 0; i < n; i++) candleSpots.push([x + R(-sp, sp), y, z + R(-sp, sp), R(.09, .34)]); };
  cc(-18.35, -3.6, 5, .3); cc(-18.35, -1.4, 5, .3); cc(-15.4, -10.8, 4); cc(14.9, 3.2, 4); cc(-6.2, 15.4, 5); cc(15.0, -7.4, 4); cc(-2.5, -17.3, 4, .25); cc(6.5, -17.3, 4, .25); cc(-5, -17.4, 3, .2); cc(-8.9, -17.4, 3, .2);
  for (const [x, z] of COLS) cc(x + 1.6, z + .2 + R(-.4, .4), 2, .16); cc(-17.6, 12.2, 5, .3); cc(-13.9, 8.2, 4); cc(10.6, 14.9, 3);
  const urnSpots = []; for (const [x, z, n] of [[-17.8, 9.4, 4], [-10.9, -8.2, 3], [17.9, 1.2, 4], [-11.3, 17.9, 4], [17.8, 15.3, 5], [9.4, -17.9, 4], [4.6, 18.4, 3], [13.8, -1.7, 3], [-17.6, -6.8, 2], [5.6, 14.6, 3], [-4.2, -10.4, 3], [18, -14.7, 3]]) for (let i = 0; i < n; i++) urnSpots.push([x + R(-.75, .75), z + R(-.75, .75), R(.8, 1.35)]);
  const skullSpots = []; for (const [x, z, n] of [[-14.2, 13.4, 7], [-12, 15.8, 6], [6.4, -6.2, 3], [-7.6, 5.6, 3], [10, 10.6, 4], [0, -10.6, 3], [16.8, 10.8, 3], [-10.6, -1.2, 3]]) for (let i = 0; i < n; i++) skullSpots.push([x + R(-1.2, 1.2), z + R(-1.2, 1.2)]);

  const baked = []; // manchas y sombras de contacto: van dentro de la textura del suelo
  bag.build(scene, mats, { floor: { cast: false }, glow: { cast: false }, colGlow: { cast: false }, swing: { cast: false } });
  const T3 = performance.now();
  // ── estandartes y tapices ──
  {
    const bm = weather(new THREE.MeshStandardMaterial({ map: clothAtlas(), alphaTest: .45, side: 2, roughness: .93, color: 0xffffff }), S, { cloth: 1, plain: 1 }), geos = [];
    const hang = (i, w, h, side, u, y, v) => {
      const g = new THREE.PlaneGeometry(w, h, 14, 18).translate(0, -h / 2, 0).applyMatrix4(wm(side, u, y, v)), n = g.attributes.position.count, a = new Float32Array(n * 4), t = g.attributes.uv;
      for (let k = 0; k < n; k++) { a.set([t.getX(k), t.getY(k), w, h], k * 4); t.setX(k, (i + .01 + t.getX(k) * .98) / 4); } g.setAttribute('aCl', new THREE.BufferAttribute(a, 4)); geos.push(g);
      bag2.add('iron', new THREE.CylinderGeometry(.04, .04, w + .4, 6), wm(side, u, y + .02, v).multiply(xf(0, 0, 0, 0, 0, Math.PI / 2)), { grime: false, tint: 1.6 });
      for (const s of [-1, 1]) { bag2.add('iron', new THREE.ConeGeometry(.075, .2, 6), wm(side, u, y + .02, v).multiply(xf(s * (w / 2 + .28), 0, 0, 0, 0, -s * Math.PI / 2)), { grime: false, tint: 1.6 }); bag2.add('iron', new THREE.CylinderGeometry(.025, .025, v, 4), wm(side, u, y + .02, v / 2).multiply(xf(s * w * .4, 0, 0, 0, Math.PI / 2)), { grime: false, tint: 1.4 }); }
    };
    const bag2 = Bag();
    hang(0, 1.2, 3, 0, -10.2, 4.15, .72); hang(1, 1.2, 3, 0, 11.2, 3.5, .72); hang(2, 1.75, 3.6, 0, 16.6, 3.9, .16); hang(0, 1.15, 2.9, 0, 5.75, 4.5, .55); hang(0, 1.15, 2.9, 0, -1.75, 4.5, .55);
    hang(0, 1.2, 3, 1, -8.3, 4.2, .72); hang(1, 1.2, 3, 1, 3.3, 4.2, .72); hang(3, 1.75, 3.6, 1, -6.55, 4.1, .16); hang(2, 1.6, 3.4, 1, 1.75, 4.1, .16); hang(0, 1.2, 2.9, 1, -17, 4, .72); hang(1, 1.1, 2.4, 1, 19, 2.6, .72);
    const b = new THREE.Mesh(mergeGeometries(geos), bm); b.receiveShadow = true; scene.add(b);
    bag2.build(scene, mats, { iron: { cast: false } });
  }

  // ── calcos: sello, sombras de contacto, grietas y sangre seca ──
  const radial = (stops) => canvas(128, 128, c => { const g = c.createRadialGradient(64, 64, 2, 64, 64, 64); for (const [k, v] of stops) g.addColorStop(k, v); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
  const flatQ = (x, z, w, h = w, y = .006, ry = 0) => new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2).rotateY(ry).translate(x, y, z);
  {
    const soft = radial([[0, 'rgba(0,0,0,.8)'], [.55, 'rgba(0,0,0,.45)'], [1, 'rgba(0,0,0,0)']]), cg = [];
    colliders.forEach(c => { if (Math.abs(c.x) < 18.8 && c.z > -18) cg.push(flatQ(c.x, c.z, c.r * 3.2)); });
    for (let u = -19; u <= 19; u += 2) { cg.push(flatQ(u, -19.9, 3.4, 1.7, .007), flatQ(-19.9, u, 1.7, 3.4, .007)); }
    baked.push(new THREE.Mesh(mergeGeometries(cg), new THREE.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })));
    const dg = [], D = (i, x, z, s, a = R(0, 6.28)) => { const g = flatQ(x, z, s, s, .005 + dg.length * .00005, a), u = g.attributes.uv; for (let k = 0; k < 4; k++) u.setXY(k, (i % 4 + .004 + u.getX(k) * .992) / 4, 1 - ((i >> 2) + 1 - (.004 + u.getY(k) * .992)) / 4); dg.push(g); };
    setSeed(77); const spot = (r0, r1) => { const a = R(0, 6.28), r = R(r0, r1); return [clamp(Math.cos(a) * r, -18.5, 18.5), clamp(Math.sin(a) * r, -17, 18.5)]; };
    for (let i = 0; i < 26; i++) D(i % 8, ...spot(3, 22), R(1.8, 4.2)); D(0, 0, 0, 3.4); D(2, -12, 6.5, 5.5); D(3, 12, 7, 5); D(4, 5.5, -11.5, 5);
    for (let i = 0; i < 17; i++) D(8 + i % 4, ...spot(2.5, 19), R(1.1, 2.9)); for (let i = 0; i < 6; i++) D(12, ...spot(3, 17), R(2.2, 3.6)); for (let i = 0; i < 12; i++) D(14, ...spot(2, 19), R(1.3, 2.4));
    for (let i = 0; i < 9; i++) D(15, R(-17, -9), R(3, 11), R(1.8, 3.2), R(-.5, .5)); for (const [x, z] of [[-13.8, -16.4], [-.6, -17], [4.6, -17], [-17.8, -9], [-17.8, 4]]) D(13, x, z, 3.4);
    const dm = new THREE.MeshStandardMaterial({ map: decalAtlas(), transparent: true, depthWrite: false, roughness: .82, polygonOffset: true, polygonOffsetFactor: -2 });
    const d = new THREE.Mesh(mergeGeometries(dg), dm); baked.push(d);
  }


  {
    // zona inundada: lámina de agua somera con ondas (y anillos alrededor del héroe)
    const water = new THREE.MeshStandardMaterial({ color: 0x0b1620, transparent: true, depthWrite: false, roughness: .07, metalness: .35, envMapIntensity: 3, polygonOffset: true, polygonOffsetFactor: -5 });
    water.onBeforeCompile = s => {
      s.uniforms.uT = time; s.uniforms.uHero = hero; s.uniforms.uDr = S.uDr;
      s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vW=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader = `uniform float uT;uniform vec3 uHero;uniform vec4 uDr[${ND}];varying vec3 vW;float wShore,wFoam;${NOISE}${RIPPLE}\n` + s.fragmentShader
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec2 p=vW.xz; vec2 q=(p-vec2(${WATER.x.toFixed(1)},${WATER.z.toFixed(1)}))/vec2(${WATER.rx.toFixed(1)},${WATER.rz.toFixed(1)});
          wShore=1.-(length(q)+(fbm(p*.55)-.5)*.55);
          vec2 g=vec2(vnz(p*1.7+vec2(uT*.35,0.))-.5, vnz(p*1.7+vec2(7.,-uT*.3))-.5)*.12
                +vec2(cos(dot(p,vec2(2.3,1.1))+uT*1.4), cos(dot(p,vec2(-1.3,2.6))-uT*1.1))*.018;
          vec2 d=p-uHero.xz;float r=length(d);float ring=sin(r*11.-uT*7.)*exp(-r*1.3)*smoothstep(.15,.5,r);
          g+=d/(r+.001)*ring*.35+rip(p)*.55; wFoam=max(0.,ring)*.35;
          normal=normalize(normal+(viewMatrix*vec4(g.x,0.,g.y,0.)).xyz); }`)
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directSpecular*=.12;')
        .replace('#include <opaque_fragment>', `outgoingLight+=vec3(.012,.028,.045)+vec3(.12,.2,.28)*(wFoam+smoothstep(.07,.015,wShore)*.22);
        diffuseColor.a=smoothstep(0.,.05,wShore)*(.5+.3*smoothstep(.05,.45,wShore));
        #include <opaque_fragment>`);
    };
    water.customProgramCacheKey = () => 'water';
    const wmesh = new THREE.Mesh(flatQ(WATER.x, WATER.z, WATER.rx * 2.6, WATER.rz * 2.6, .014), water);
    wmesh.receiveShadow = true; wmesh.renderOrder = 1; scene.add(wmesh);
  }
  // ── resplandor falso de cada fuego (compensa las luces reales que no le toquen) ──
  const uW = { value: new Array(sites.length).fill(0) };
  {
    const gg = sites.map((s, i) => {
      const g = flatQ(s.x * .97, s.z * .97, 8.5, 8.5, .016);
      g.setAttribute('aI', new THREE.Float32BufferAttribute(new Array(4).fill(i), 1)); return g;
    });
    const m = new THREE.Mesh(mergeGeometries(gg), new THREE.ShaderMaterial({
      uniforms: { uT: time, uW }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float aI;uniform float uT,uW[${sites.length}];varying vec2 v;varying float k;
      void main(){v=uv;k=(1.-.8*uW[int(aI+.5)])*(.9+.1*sin(uT*9.+aI*7.));gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: 'varying vec2 v;varying float k;void main(){float d=max(0.,1.-length(v-.5)*2.);gl_FragColor=vec4(vec3(.11,.036,.007)*d*d*k,1.);}'
    }));
    m.renderOrder = 2; scene.add(m);
  }

  // claro de luna difuso sobre el círculo central
  {
    const moonPool = new THREE.Mesh(flatQ(0, 0, 19, 19, .018), new THREE.MeshBasicMaterial({ map: radial([[0, 'rgba(90,125,200,1)'], [.45, 'rgba(60,90,160,.6)'], [1, 'rgba(0,0,0,0)']]), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .07 }));
    moonPool.renderOrder = 2; scene.add(moonPool);
  }

  // ── haces de luna ──
  {
    const pos = [], uv = [], patchG = [];
    const quad = (a, b, c, d, u0) => { pos.push(...a.toArray(), ...b.toArray(), ...c.toArray(), ...a.toArray(), ...c.toArray(), ...d.toArray()); uv.push(u0, 1, u0 + 1, 1, u0 + 1, 0, u0, 1, u0 + 1, 0, u0, 0); };
    for (const [side, u, y] of grates) {
      const at = (du, yy, v) => side === 0 ? V3(u + du, yy, -20 + v) : V3(-20 + v, yy, u - du);
      const top = [at(-.7, y + .6, .28), at(.7, y + .6, .28), at(.7, y - .6, .28), at(-.7, y - .6, .28)];
      const bot = [at(.3, 0, 3), at(2.9, 0, 3.4), at(2.6, 0, 6), at(0, 0, 5.6)];
      for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; quad(top[k], top[j], bot[j], bot[k], k); }
      quad(top[0].clone().lerp(top[3], .5), top[1].clone().lerp(top[2], .5), bot[1].clone().lerp(bot[2], .5), bot[0].clone().lerp(bot[3], .5), 7.5);
      const c = at(1.45, 0, 4.5); patchG.push(flatQ(c.x, c.z, 3.6, 4, .012, side ? 1.1 : .5));
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const shaft = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { uT: time, tN: S.tN }, transparent: true, depthWrite: false, side: 2, forceSinglePass: true, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform float uT;uniform sampler2D tN;varying vec2 v;
      void main(){float x=fract(v.x);float e=smoothstep(0.,.3,x)*smoothstep(1.,.7,x);
      float st=texture2D(tN,vec2(v.x*.9+uT*.005,v.y*.08)).r*texture2D(tN,vec2(v.x*2.4-uT*.009,v.y*.16+uT*.004)).g;
      float a=e*(.25+2.6*st*st)*smoothstep(0.,.3,v.y)*(.35+.65*v.y);
      gl_FragColor=vec4(vec3(.34,.5,.82)*a*.13,1.);}`
    }));
    shaft.renderOrder = 5; scene.add(shaft);
    const patch = canvas(256, 256, c => {
      const g2 = c.createRadialGradient(128, 128, 20, 128, 128, 126); g2.addColorStop(0, 'rgba(150,185,255,.8)'); g2.addColorStop(.6, 'rgba(120,160,240,.35)'); g2.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g2; c.fillRect(0, 0, 256, 256);
      c.globalCompositeOperation = 'destination-out'; c.fillStyle = 'rgba(0,0,0,.8)'; for (let i = 0; i < 5; i++) c.fillRect(42 + i * 38, 0, 9, 256); c.fillRect(0, 118, 256, 10);
    });
    const pm = new THREE.Mesh(mergeGeometries(patchG), new THREE.MeshBasicMaterial({ map: patch, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .15 }));
    pm.renderOrder = 2; scene.add(pm);
  }
  // ── claraboya: haz de luna sobre el sello ──
  {
    const g = new THREE.CylinderGeometry(3.1, 5.6, 11, 28, 1, true).translate(-1.6, 5.4, 1.4);
    { const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 1) { p.setX(i, p.getX(i) + 1.6); p.setZ(i, p.getZ(i) - 1.4); } else { p.setX(i, p.getX(i) - 1.6); p.setZ(i, p.getZ(i) + 1.4); } g.computeVertexNormals(); }
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: S, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: 2, forceSinglePass: true,
      vertexShader: 'varying vec2 v;varying vec3 n,e;void main(){v=uv;n=normal;e=cameraPosition-position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform float uT;uniform sampler2D tN;varying vec2 v;varying vec3 n,e;void main(){vec3 q=normalize(vec3(e.x,0.,e.z));float f=abs(dot(normalize(vec3(n.x,0.,n.z)),q));float s=texture2D(tN,vec2(v.x*2.+uT*.006,v.y*.12)).b*texture2D(tN,vec2(v.x*5.-uT*.009,v.y*.2+uT*.01)).g;gl_FragColor=vec4(vec3(.46,.58,.86)*f*f*smoothstep(0.,.35,v.y)*smoothstep(1.,.55,v.y)*(.25+2.4*s)*.034,1.);}' }));
    m.renderOrder = 5; scene.add(m);
  }

  // ── niebla baja: se aparta y deja surco al paso del jugador ──
  {
    const mist = new THREE.Mesh(new THREE.PlaneGeometry(40, 40, 72, 72).rotateX(-Math.PI / 2).translate(0, .32, 0), new THREE.ShaderMaterial({
      uniforms: S, transparent: true, depthWrite: false,
      // la estela del jugador y las zonas se resuelven por vértice; por píxel solo quedan dos lecturas
      vertexShader: `uniform vec3 uHero;uniform vec4 uTr[8];varying vec2 p;varying float aK;void main(){vec3 w=position;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);float clr=smoothstep(.7,2.9,length(w.xz-uHero.xz));vec2 push=vec2(0.);
      for(int i=0;i<8;i++){vec2 d=w.xz-uTr[i].xy;float l=length(d),k=uTr[i].w*smoothstep(2.1,.2,l);clr*=1.-.85*k;push+=d/(l+.2)*k*.05;}
      p=w.xz-push*8.;
      float zone=max(smoothstep(10.,3.,length(w.xz-vec2(13.,-13.))),smoothstep(10.,3.,length(w.xz-vec2(-15.,14.))));
      float edge=smoothstep(11.,19.,max(abs(w.x),abs(w.z)));aK=(.055+.20*zone+.10*edge)*clr;}`,
      fragmentShader: `uniform float uT;uniform sampler2D tN;varying vec2 p;varying float aK;void main(){if(aK<.004)discard;float a=texture2D(tN,p*.045+vec2(uT*.006,uT*.002)).r;float b=texture2D(tN,p*.09-vec2(uT*.004,uT*.009)).g;
      float m=smoothstep(.44,.70,(a+b)*.5);
      gl_FragColor=vec4(.085,.098,.12,m*aK);}`
    }));
    mist.renderOrder = 3; scene.add(mist);
  }

  // ── fuego, brasas, motas ──
  {
    const fg = [];
    const flame = (x, y, z, w, h, ph) => {
      const g = new THREE.PlaneGeometry(1, 1); g.translate(0, .5, 0);
      const c = [], s = [];
      for (let k = 0; k < 4; k++) { c.push(x, y, z); s.push(w, h, ph); }
      g.setAttribute('aC', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 3)); fg.push(g);
    };
    braziers.forEach((b, i) => {
      for (const [ox, oz, w, h, ph] of [[0, 0, 1.15, 1.55, 0], [.17, .08, .7, 1.05, 3.1], [-.18, -.06, .65, .95, 5.7]]) flame(b.x + ox, 1.12, b.z + oz, w, h, ph + i * 7);
    });
    for (let i = 0; i < 9; i++) flame(R(PIT.x0 + .6, PIT.x1 - .6), 0, R(-19.6, -18.3), R(.5, .9), R(.5, 1.1), R(0, 20));
    const flames = new THREE.Mesh(mergeGeometries(fg), new THREE.ShaderMaterial({
      uniforms: { uT: time }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec3 aC,aS;varying vec2 v;varying float ph;
      void main(){v=uv;ph=aS.z;vec3 d=cameraPosition-aC;vec3 r=normalize(vec3(d.z,0.,-d.x));
      vec3 p=aC+r*position.x*aS.x+vec3(0.,position.y*aS.y,0.)+normalize(vec3(d.x,0.,d.z))*.25;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `uniform float uT;varying vec2 v;varying float ph;${NOISE}
      void main(){vec2 p=v;float n=fbm(vec2(p.x*3.+ph,p.y*2.6-uT*2.6));float n2=fbm(vec2(p.x*7.-ph,p.y*5.-uT*4.3));
      p.x+=(n-.5)*.55*p.y;float w=(1.-p.y)*.62*smoothstep(0.,.18,p.y)+.04;
      float d=1.-abs(p.x-.5)/w;float a=clamp(d*1.6+(n2-.55)*1.9-p.y*.75,0.,1.)*smoothstep(1.,.75,v.y);
      vec3 c=mix(vec3(.55,.04,.005),vec3(1.,.34,.03),smoothstep(.1,.55,a));c=mix(c,vec3(1.,.82,.4),smoothstep(.65,1.,a));
      gl_FragColor=vec4(c*a*1.05,1.);}`
    }));
    flames.frustumCulled = false; flames.renderOrder = 6; scene.add(flames);

    // brasas (ancladas a cada fuego) y motas (siguen al héroe envolviéndose en una caja)
    const NE = 420, NM = 380, N = NE + NM, pos = new Float32Array(N * 3), s = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      if (i < NE) {
        const b = i % 10 < 8 ? braziers[i % 8] : null;
        pos.set(b ? [b.x + R(-.35, .35), 1.3, b.z + R(-.35, .35)] : [R(PIT.x0 + .3, PIT.x1 - .3), .15, R(-19.7, -18)], i * 3);
        s.set([rnd(), R(.25, .6), R(1.6, 3.6), 0], i * 4);
      } else { pos.set([R(0, 26), R(.2, 4.5), R(0, 26)], i * 3); s.set([rnd(), 0, R(.2, .6), 1], i * 4); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 4));
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { uT: time, uP: pix, uHero: hero }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `uniform float uT,uP;uniform vec3 uHero;attribute vec4 aS;varying vec3 c;
      void main(){float k=fract(aS.x+uT*aS.y);vec3 p=position;float sz;
      if(aS.w<.5){p.y+=k*aS.z;p.x+=sin(k*7.+aS.x*40.)*.3*k;p.z+=cos(k*9.+aS.x*23.)*.3*k;sz=.055*(1.-k*.6);c=mix(vec3(4.,1.5,.25),vec3(1.2,.1,0.),k)*(1.-k);}
      else{p.xz=mod(p.xz-uHero.xz+vec2(uT*.08,uT*.05),26.)-13.+uHero.xz;
        p+=vec3(sin(uT*aS.z+aS.x*30.),sin(uT*aS.z*.7+aS.x*11.),cos(uT*aS.z*.9+aS.x*17.))*.35;sz=.032;c=vec3(.2,.3,.5)*(.5+.5*sin(uT*1.3+aS.x*60.));}
      vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=max(1.5,sz*projectionMatrix[1][1]*uP/-m.z);}`,
      fragmentShader: 'varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*smoothstep(1.,.2,d),1.);}'
    }));
    pts.frustumCulled = false; pts.renderOrder = 6; scene.add(pts);
  }

  // ── polvo del techo ──
  const DN = 900, dPos = new Float32Array(DN * 3), dA = new Float32Array(DN * 3).fill(-100);
  const dGeo = new THREE.BufferGeometry();
  const dPosA = new THREE.BufferAttribute(dPos, 3).setUsage(THREE.DynamicDrawUsage), dAA = new THREE.BufferAttribute(dA, 3).setUsage(THREE.DynamicDrawUsage);
  dGeo.setAttribute('position', dPosA); dGeo.setAttribute('aS', dAA);
  const dust = new THREE.Points(dGeo, new THREE.ShaderMaterial({
    uniforms: { uT: time, uP: pix }, transparent: true, depthWrite: false,
    vertexShader: `uniform float uT,uP;attribute vec3 aS;varying float a;
    void main(){float t=uT-aS.x;vec3 p=position;p.y-=aS.y*t+2.2*t*t;a=step(0.,t)*step(t,2.2)*smoothstep(0.,.15,t)*.75;
    if(p.y<.03){a*=max(0.,1.-(.03-p.y)*1.5);p.y=.03;}
    vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=aS.z*projectionMatrix[1][1]*uP/-m.z*step(.001,a);}`,
    fragmentShader: 'varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(.13,.115,.098,a*.8*smoothstep(1.,.1,d));}'
  }));
  dust.frustumCulled = false; dust.renderOrder = 7; scene.add(dust);
  let dHead = 0, dEnd = -1; dust.visible = false;
  function shakeDust(amount = 1) {
    const streams = Math.round(2 + amount * 6), t = time.value, p = hero.value;
    for (let k = 0; k < streams; k++) {
      const x = clamp(p.x + (Math.random() - .5) * 14, -19.5, 19.5), z = clamp(p.z + (Math.random() - .5) * 14, -19.5, 19.5);
      const n = 12 + (amount * 20 | 0), t0 = t + Math.random() * .3, y = 4.2 + Math.random();
      for (let i = 0; i < n; i++) {
        const j = dHead * 3; dHead = (dHead + 1) % DN;
        dPos[j] = x + (Math.random() - .5) * .35; dPos[j + 1] = y + Math.random() * .5; dPos[j + 2] = z + (Math.random() - .5) * .35;
        dA[j] = t0 + Math.random() * .5; dA[j + 1] = .4 + Math.random() * 1.2; dA[j + 2] = .04 + Math.random() * (i % 9 ? .06 : .24);
      }
    }
    dPosA.needsUpdate = dAA.needsUpdate = true; dEnd = t + 3.2; dust.visible = true;
  }
  // ── vida ──
  setSeed(5150);
  const runes = []; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + Math.PI / 8; runes.push([Math.cos(a) * 7.35, Math.sin(a) * 7.35, 1.05, -a - Math.PI / 2]); }
  const freeAt = (x, z, m) => colliders.every(c => Math.hypot(c.x - x, c.z - z) > c.r + m) && !(x > PIT.x0 - 1 && x < PIT.x1 + 1 && z < PIT.z1 + 1);
  for (let k = 0; runes.length < 58 && k < 900; k++) { const x = R(-18.2, 18.2), z = R(-17.4, 18.2); if (Math.hypot(x, z) < 8.6 || !freeAt(x, z, .7) || runes.some(q => Math.hypot(q[0] - x, q[1] - z) < 3.1)) continue; runes.push([x, z, R(.8, 1.35), Math.floor(R(0, 4)) * Math.PI / 2 + R(-.2, .2)]); }
  const tufts = []; for (const [x, z, sp, n] of [[-15.5, 7, 3.6, 130], [-17.5, 14.5, 3, 40], [9.5, -9.5, 2.4, 45], [17.5, -17, 2, 30], [18.6, 12, 2.4, 35], [-10.5, 3.5, 2, 25]]) for (let i = 0; i < n; i++) { const q = x + R(-sp, sp) * (rnd() + .35), w = z + R(-sp, sp) * (rnd() + .35); if (Math.abs(q) < 19.6 && Math.abs(w) < 19.6 && freeAt(q, w, -.15)) tufts.push([q, w, R(.7, 1.35)]); }
  for (const [x, z] of COLS) for (let i = 0; i < 9; i++) { const a = R(0, 6.28); tufts.push([x + Math.cos(a) * 1.6, z + Math.sin(a) * 1.6, R(.5, 1)]); }
  for (let i = 0; i < 90; i++) { const a = R(-19, 19), e = R(18.7, 19.7); tufts.push(rnd() < .5 ? [e, a, R(.5, 1.2)] : [a, e, R(.5, 1.2)]); }
  const boneGeo = (() => { const p = (g, c) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const n = g.attributes.position.count; g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(n).fill(c).flat(), 3)); return g; }, t = [.25, .21, .15], d = [.02, .015, .012];
    return mergeGeometries([p(new THREE.SphereGeometry(.14, 10, 8).scale(.92, .95, 1.12).translate(0, .04, 0), t), p(new THREE.BoxGeometry(.13, .1, .1).translate(0, -.06, .11), t), ...[-1, 1].map(s => p(new THREE.SphereGeometry(.038, 6, 5).translate(s * .052, .03, .135), d)), p(new THREE.TetrahedronGeometry(.025).translate(0, -.01, .16), d)]); })();
  const perches = [[-12, 7.2, -7], [4.6, .05, 9.2], [-6, 6.6, -12], [20.35, .5, 5], [-5.6, .05, -7.4], [12, 5.4, -3.5], [9.6, .05, 6.4], [6.4, .5, 20.35], [-9, .05, 1.8], [2.2, .05, -11.4], [12, 6.8, 7], [-3.4, .05, 14.8], [15.2, 2.0, -13.7], [-18.2, 5.2, -4.4], [12.6, .05, 1.4], [-13.6, .05, 11.6]];
  const dens = [[-17.6, 17.6], [-8.8, 18.6], [-1.2, 18.7], [9, 18.6], [17.8, 17.8], [18.7, 6.4], [18.6, -3.4], [18.2, -8.8], [-14.4, 3.2], [-17.6, -11.2], [-9.6, -15.4], [-10, -10], [11.6, 5], [-13.8, 5]].filter(d => freeAt(d[0], d[1], .15));
  const drips = [[12.2, -11.4], [15.8, -9.8], [10.4, -13.6], [17.2, -15], [3.9, -14.6], [-8.6, -3.1], [-3.3, 8.8], [9.2, 1.4]];
  const life = createLife({ scene, S, tex, colliders, runes, seal: sealTex(), sites, candleSpots, urnSpots, skullSpots, perches, dens, drips, tufts, boneGeo });

  // ── luces: nº fijo (3 de fuego + 3 de pool) para no recompilar shaders ──
  const hemi = new THREE.HemisphereLight(0x78849c, 0x4a3324, 1.75); scene.add(hemi);
  const moon = new THREE.DirectionalLight(0xb6cbf0, 3.7);
  const SH = 15, mDir = V3(-6, 14, 5).normalize(), mR = V3(0, 1, 0).cross(mDir).normalize(), mU = mDir.clone().cross(mR);
  moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048);
  const sc = moon.shadow.camera; sc.left = -SH; sc.right = SH; sc.top = SH; sc.bottom = -SH; sc.near = 2; sc.far = 48;
  moon.shadow.bias = -.0004; moon.shadow.normalBias = .03;
  scene.add(moon, moon.target); scene.userData.moon = moon;
  const rim = new THREE.DirectionalLight(0x8fa9d8, 1.3); rim.position.set(-9, 6, -7); scene.add(rim);
  const fires = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xff8c42, 0, 19, 1.6); scene.add(l); return { l, site: -1, w: 0 }; });
  Object.assign(fires[0].l.shadow, { bias: -.004, normalBias: .05, radius: 2.2 }); fires[0].l.shadow.mapSize.set(512, 512); fires[0].l.shadow.camera.near = .4;

  // Caché de sombra: lo inmóvil se dibuja UNA vez en un mapa que cubre toda la sala; cada fotograma se copia el recorte alineado al texel y solo se añaden los objetos móviles.
  const statics = []; scene.traverse(o => { if (o.isMesh && o.layers.isEnabled(5)) statics.push(o); });
  let cache = null, cached = false, texel = 1, offX = 0, offY = 0;
  function setShadowQuality(n, point) {
    cached = n <= 2048; moon.shadow.radius = 2.6 * n / 2048; texel = 2 * SH / n;
    if (moon.shadow.mapSize.x !== n || !moon.shadow.map) { moon.shadow.mapSize.set(n, n); moon.shadow.map?.dispose(); moon.shadow.map?.depthTexture?.dispose(); moon.shadow.map = null; }
    for (const m of statics) m.castShadow = !cached;
    fires[0].l.castShadow = point;
    if (cached && cache?.width === 2 * n) return;
    cache?.depthTexture.dispose(); cache?.dispose(); cache = null; if (!cached) return;
    const dt = new THREE.DepthTexture(2 * n, 2 * n, THREE.UnsignedIntType); dt.compareFunction = THREE.LessEqualCompare; // mismo formato que el mapa de three
    cache = new THREE.WebGLRenderTarget(2 * n, 2 * n, { format: THREE.RedFormat, depthTexture: dt, generateMipmaps: false });
    const cam = new THREE.OrthographicCamera(-2 * SH, 2 * SH, 2 * SH, -2 * SH, sc.near, sc.far); cam.position.copy(mDir).multiplyScalar(24); cam.lookAt(0, 0, 0); cam.layers.set(5);
    const old = renderer.getRenderTarget(), au = renderer.shadowMap.autoUpdate, bg = scene.background, en = scene.environment, ov = scene.overrideMaterial, dm = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
    renderer.shadowMap.autoUpdate = false; scene.background = null; scene.overrideMaterial = dm; renderer.setRenderTarget(cache); renderer.clear(); renderer.render(scene, cam);
    renderer.setRenderTarget(old); renderer.shadowMap.autoUpdate = au; scene.background = bg; scene.environment = en; scene.overrideMaterial = ov; dm.dispose();
  }
  scene.userData.setShadowQuality = setShadowQuality;
  const gvp = moon.shadow.getViewport;
  moon.shadow.getViewport = function (i) {
    const map = moon.shadow.map;
    if (cached && cache && map && renderer.getRenderTarget() === map) {
      const gl = renderer.getContext(), n = map.width, src = renderer.properties.get(cache).__webglFramebuffer, dst = renderer.properties.get(map).__webglFramebuffer;
      const x0 = Math.max(0, offX), y0 = Math.max(0, offY), x1 = Math.min(cache.width, offX + n), y1 = Math.min(cache.height, offY + n);
      if (src && dst && x1 > x0 && y1 > y0) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, src); gl.blitFramebuffer(x0, y0, x1, y1, x0 - offX, y0 - offY, x1 - offX, y1 - offY, gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, dst); }
    }
    return gvp.call(this, i);
  };

  const score = new Float32Array(sites.length), want = [-1, -1, -1];
  function assignFires(dt, snap) {
    const p = hero.value;
    for (let i = 0; i < sites.length; i++) {
      score[i] = Math.hypot(sites[i].x - p.x + 1.5, sites[i].z - p.z + 1.5); // sesgo hacia arriba de pantalla
      for (let j = 0; j < 3; j++) if (fires[j].site === i) score[i] -= 1.5; // histéresis
    }
    for (let k = 0; k < 3; k++) {
      let best = 0; for (let i = 1; i < sites.length; i++) if (score[i] < score[best]) best = i;
      want[k] = best; score[best] = 1e9;
    }
    for (let j = 0; j < 3; j++) {
      const f = fires[j];
      if (f.site >= 0 && (want[0] === f.site || want[1] === f.site || want[2] === f.site)) f.w = snap ? 1 : Math.min(1, f.w + dt * 2.5);
      else {
        f.w = snap ? 0 : Math.max(0, f.w - dt * 2.5);
        if (f.w === 0) for (let k = 0; k < 3; k++) {
          const s = want[k];
          if (fires[0].site !== s && fires[1].site !== s && fires[2].site !== s) { f.site = s; f.l.position.copy(sites[s]); if (snap) f.w = 1; break; }
        }
      }
    }
    // la luz con sombra (ultra) se queda con el fuego más cercano: se funde la sombra, se intercambia y vuelve
    const a = fires[0], sh = a.l.shadow; if (a.l.castShadow) {
      if (a.site === want[0]) sh.intensity = Math.min(1, sh.intensity + dt * 2);
      else { sh.intensity = Math.max(0, sh.intensity - dt * 3); if (sh.intensity === 0) for (let j = 1; j < 3; j++) if (fires[j].site === want[0]) { const b = fires[j], q = b.site, w = b.w; b.site = a.site; b.w = a.w; a.site = q; a.w = w; a.l.position.copy(sites[a.site]); if (b.site >= 0) b.l.position.copy(sites[b.site]); break; } }
    }
  }
  const pool = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xffffff, 0, 9, 1.8); scene.add(l); return { l, t: 0, dur: 1, i: 0 }; });
  const air = scene.userData.air = [...fires, ...pool].map((f, i) => ({ p: f.l.position, c: f.l.color, k: 0, r: i < 3 ? 6.5 : 4.5 }));
  function pulseLight(pos, color, intensity = 20, dur = .3) {
    let s = pool[0]; for (const p of pool) if (p.t / p.dur < s.t / s.dur) s = p;
    s.l.position.copy(pos); if (s.l.position.y < .6) s.l.position.y = .6;
    s.l.color.set(color); s.i = intensity; s.t = s.dur = Math.max(.02, dur); s.l.intensity = intensity;
    if (pos.y < 3) life.light(pos.x, pos.z, s.l.color, Math.min(1.2, intensity * .035), 1.6 + intensity * .05);
  }
  const eCol = {}; for (const k in EL) eCol[k] = new THREE.Color(EL[k].color); const eDef = new THREE.Color(0x59c8ff), hv = V3(0, 0, 0);
  /** enciende runas, espanta cuervos y rompe objetos frágiles. strength 0..2 */
  function react(pos, element, strength = 1) {
    life.light(pos.x, pos.z, eCol[element] || eDef, .7 + strength * .9, 2.2 + strength * 2.2);
    if (strength > .5) life.scare(pos.x, pos.z, 5 + strength * 4);
    if (strength >= .8) { hv.copy(pos); hv.y = 0; life.hitProps(hv, .8 + strength * .8); }
  }

  // gradación por zonas: frío húmedo en el agua, ceniza en el osario, brasa junto al foso, verdor en las raíces
  const Z = (x, z, r, lift, mid, gain, sat) => ({ x, z, r, lift: V3(...lift), mid: V3(...mid), gain: V3(...gain), sat });
  const base = Z(0, 0, 0, [-.004, .002, .013], [1.02, 1.0, .985], [1.05, 1, .93], 1), zonesG = [Z(13.5, -13, 9, [-.010, .006, .018], [.93, 1.03, 1.05], [1, 1.02, 1], .92), Z(-14.5, 14.5, 9, [.002, .003, .008], [1.02, 1.01, .95], [1.04, 1, .92], .82), Z(-12.5, -15, 8, [.008, -.001, .006], [1.07, .99, .92], [1.08, .99, .88], 1.06), Z(-15, 6, 6.5, [-.004, .006, .008], [.99, 1.04, .93], [1.03, 1.02, .9], .98)];
  const grade = scene.userData.grade = { lift: base.lift.clone(), mid: base.mid.clone(), gain: base.gain.clone(), sat: 1 }, gt = { lift: V3(0, 0, 0), mid: V3(0, 0, 0), gain: V3(0, 0, 0), sat: 1 };
  function updGrade(dt) {
    gt.lift.copy(base.lift); gt.mid.copy(base.mid); gt.gain.copy(base.gain); gt.sat = base.sat;
    for (const q of zonesG) { const w = sm(q.r, q.r * .35, Math.hypot(hero.value.x - q.x, hero.value.z - q.z)); if (w > 0) { gt.lift.lerp(q.lift, w); gt.mid.lerp(q.mid, w); gt.gain.lerp(q.gain, w); gt.sat += (q.sat - gt.sat) * w; } }
    const k = dt > 0 ? 1 - Math.exp(-dt * 1.6) : 1; grade.lift.lerp(gt.lift, k); grade.mid.lerp(gt.mid, k); grade.gain.lerp(gt.gain, k); grade.sat += (gt.sat - grade.sat) * k;
  }

  const size = new THREE.Vector2(), c3 = V3(0, 0, 0), spawnPoints = [];
  for (const [x, z] of [[-8, -8], [0, -14], [8.5, -6], [15.5, 1], [15.5, -9.4], [8.5, 7], [1, 14.5], [-8, 8], [-15, 11.5], [-15.5, 0], [10, 17], [-9, -15]]) spawnPoints.push(V3(x, 0, z));

  let first = true;
  function update(t, dt = 0, playerPos) {
    time.value = t; if (playerPos) hero.value.copy(playerPos);
    renderer.getDrawingBufferSize(size); pix.value = size.y * .5;
    // sombra lunar: sigue al héroe en pasos de un texel (sin parpadeo); plano de luz fijo para que la caché encaje
    c3.set(hero.value.x - 1.5, 0, hero.value.z - 1.5);
    const a = Math.round(c3.dot(mR) / texel), b = Math.round(c3.dot(mU) / texel); offX = Math.round(SH / texel) + a; offY = Math.round(SH / texel) + b;
    moon.target.position.set(0, 0, 0).addScaledVector(mR, a * texel).addScaledVector(mU, b * texel);
    moon.position.copy(moon.target.position).addScaledVector(mDir, 24);
    moon.target.updateMatrixWorld();
    assignFires(dt, first); updGrade(first ? 0 : dt); first = false;
    for (let j = 0; j < 3; j++) {
      const f = fires[j], o = f.site * 17.3, k = .86 + .09 * Math.sin(t * 11 + o) + .06 * Math.sin(t * 23.7 + o * 2) + .05 * Math.sin(t * 5.3 + o);
      f.l.intensity = 60 * k * f.w; air[j].k = .030 * k * f.w;
    }
    uW.value.fill(0); for (let j = 0; j < 3; j++) if (fires[j].site >= 0) uW.value[fires[j].site] = fires[j].w;
    for (let j = 0; j < 3; j++) { const s = pool[j]; if (s.t > 0) { s.t = Math.max(0, s.t - dt); const k = s.t / s.dur; s.l.intensity = s.i * k * k; } air[3 + j].k = s.l.intensity * .0011; }
    life.update(t, dt, hero.value);
    if (dust.visible && t > dEnd) dust.visible = false;
  }
  setShadowQuality(2048, false);
  update(0, 0); first = true;
  { const fl = []; scene.updateMatrixWorld(true); scene.traverse(o => { if (o.isMesh && o.material === mats.floor) fl.push(o); }); bakeFloor(renderer, fl, S, 4096, baked); }
  // nada se compila después de la carga; las matrices estáticas no se recalculan
  scene.traverse(o => { if ((o.isMesh || o.isPoints) && !o.isInstancedMesh) { o.updateMatrix(); o.matrixAutoUpdate = false; } });
  return {
    update, colliders, spawnPoints, bounds, pulseLight, shakeDust, react, hitProps: life.hitProps, resetProps: life.resetProps, scare: life.scare,
    set onBreak(f) { life.onBreak = f; }, set onCrow(f) { life.onCrow = f; }, counts: life.counts,
    loadMs: performance.now() - T0, times: { texGPU: T1 - T0, runas: T2 - T1, geo: T3 - T2, resto: performance.now() - T3 }
  };
}
