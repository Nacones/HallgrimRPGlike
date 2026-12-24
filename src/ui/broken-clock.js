// El reloj roto: motivo de toda la interfaz. Media esfera es de Chronos (minutos y números) y media de Kālī (filos); las separa una grieta violeta.
const R = Math.PI / 180;
const pt = (r, a) => `${(Math.cos(a * R) * r).toFixed(1)} ${(Math.sin(a * R) * r).toFixed(1)}`;
const arc = (r, a, b) => `M${pt(r, a)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${pt(r, b)}`;
const NUM = {
  '-90': 'XII',
  '-60': 'I',
  '-30': 'II',
  0: 'III',
  30: 'IV',
  60: 'V',
  90: 'VI',
  120: 'VII',
  150: 'VIII',
  '-180': 'IX',
  '-150': 'X',
  '-120': 'XI',
};
const norm = (a) => ((((a + 180) % 360) + 360) % 360) - 180;
let sd = 5;
const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;

/** a0: ángulo donde empieza la media esfera de Chronos (ocupa 180° en sentido horario) */
export function esfera(a0 = 90, manos = 1) {
  sd = 5;
  const ch = `<path class="l2" d="${arc(97, a0 + 2, a0 + 178)}"/><path class="l1" d="${arc(88, a0 + 3, a0 + 177)}"/><path class="l1" d="${arc(56, a0 + 6, a0 + 174)}"/><path class="l1" d="${arc(30, a0 + 10, a0 + 170)}"/>`;
  let t1 = '';
  let t2 = '';
  let ka = '';
  let gear = '';
  let nu = '';

  for (let a = Math.ceil(a0 / 6) * 6; a < a0 + 178; a += 6) {
    if (a < a0 + 3) {
      continue;
    }

    const g = norm(a) % 30 === 0;

    if (g) {
      t2 += `M${pt(84, a)}L${pt(96, a)}`;
    } else {
      t1 += `M${pt(90, a)}L${pt(95, a)}`;
    }

    if (g && a > a0 + 8 && a < a0 + 172) {
      nu += `<text x="${(Math.cos(a * R) * 72).toFixed(1)}" y="${(Math.sin(a * R) * 72).toFixed(1)}" transform="rotate(${norm(a) + 90} ${pt(72, a)})">${NUM[norm(a)] || ''}</text>`;
    }
  }

  for (let a = a0 + 8; a < a0 + 172; a += 10) {
    gear += `M${pt(56, a)}L${pt(50, a + 1.5)}L${pt(50, a + 5)}L${pt(56, a + 6.5)}`;
  }

  for (let i = 0; i < 12; i++) {
    const a = a0 + 186 + i * 14.4;
    const k = i % 3 ? 0 : 6;
    ka += `M${pt(58 - k, a)}Q${pt(80, a + 1)} ${pt(99 + k * 0.4, a + 15)}Q${pt(84, a + 11)} ${pt(62 - k, a + 8)}Z`;
  }

  const inn = Array.from({ length: 7 }, (_, i) => {
    const a = a0 + 192 + i * 24;
    return `M${pt(30, a)}Q${pt(42, a)} ${pt(52, a + 14)}Q${pt(42, a + 11)} ${pt(31, a + 9)}Z`;
  }).join('');
  const ux = Math.cos(a0 * R);
  const uy = Math.sin(a0 * R);
  const P = [];

  for (let s = -104; s <= 104; s += 13) {
    const o = Math.abs(s) > 100 ? 0 : (rnd() - 0.5) * 13;
    P.push([ux * s - uy * o, uy * s + ux * o]);
  }

  const gd = 'M' + P.map((p) => p.map((q) => q.toFixed(1)).join(' ')).join('L');
  let ram = '';

  for (const i of [3, 6, 9, 12]) {
    const [x, y] = P[i];
    const s = i % 2 ? 1 : -1;
    const l = 12 + rnd() * 14;
    ram += `M${x.toFixed(1)} ${y.toFixed(1)}l${(-uy * s * l * 0.5 + ux * 6).toFixed(1)} ${(ux * s * l * 0.5 + uy * 6).toFixed(1)}l${(-uy * s * l * 0.5 - ux * 3).toFixed(1)} ${(ux * s * l * 0.5 - uy * 3).toFixed(1)}`;
  }

  const mano = (c) =>
    `<g class="mano ${c}"><g class="tic"><path d="M-16 0L-6 -2.6L62 -1.5L70 -4L90 0L70 4L62 1.5L-6 2.6Z"/><circle r="5"/></g></g>`;
  return `<svg class="esfera" viewBox="-110 -110 220 220" aria-hidden="true"><g class="ch">${ch}<path class="l1" d="${t1}${gear}"/><path class="l3" d="${t2}"/>${nu}</g><g class="ka"><path d="${ka}"/><path class="in" d="${inn}"/><path class="l1" d="${arc(56, a0 + 186, a0 + 354)}"/></g><g class="gr"><path class="ha" d="${gd}"/><path class="nu" d="${gd}"/><path class="ra" d="${ram}"/></g><g class="vac"><circle class="h1" r="23"/><circle class="h2" r="20"/></g>${manos > 0 ? mano('m1') : ''}${manos > 1 ? mano('m2') : ''}</svg>`;
}

/** medallón del HUD: la experiencia recorre el aro, que está partido */
export const medalla = () => {
  let t = '';
  let k = '';

  for (let i = 0; i < 12; i++) {
    const a = i * 30 - 90;

    if (a >= 90 || a <= -90) {
      t += `M${pt(i % 3 ? 40 : 37, a)}L${pt(44, a)}`;
    }
  }

  for (let i = 0; i < 6; i++) {
    const a = -84 + i * 29;
    k += `M${pt(33, a)}Q${pt(43, a + 2)} ${pt(52, a + 22)}Q${pt(42, a + 17)} ${pt(35, a + 13)}Z`;
  }

  return `<svg class="hg-dial" viewBox="-60 -60 120 120" aria-hidden="true"><circle class="f" r="45"/><path class="k" d="${k}"/><path class="t" d="${t}"/><circle class="a" r="48" pathLength="100"/><circle class="x" r="48" pathLength="100"/><path class="g" d="M4 -56L-3 -43L5 -36M-4 56L3 45L-5 37"/></svg>`;
};

// ───── grietas como imagen: separadores, selector y cortes de la barra de jefe
const uri = (s) => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;

export function pintarGrietas() {
  sd = 11;

  const zig = (w, y, a, st) => {
    const L = [];

    for (let x = 0; x <= w; x += st * (0.6 + rnd() * 0.8)) {
      L.push([x, y + (rnd() - 0.5) * a]);
    }

    L.push([w, y]);
    return 'M' + L.map((p) => p.map((q) => q.toFixed(1)).join(' ')).join('L');
  };

  const css = document.documentElement.style;
  const l = zig(1200, 6, 6, 34);
  css.setProperty(
    '--grieta',
    uri(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 12" preserveAspectRatio="none"><path d="${l}" fill="none" stroke="#7d4a30" stroke-width="1.6" vector-effect="non-scaling-stroke"/><path d="${zig(420, 6, 7, 30)}" transform="translate(390)" fill="none" stroke="#a98bff" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>`,
    ),
  );
  // selector: fisura que se abre desde la punta de la manecilla y se cierra hacia la derecha
  const N = 26;
  const U = [];
  const D = [];

  for (let i = 0; i <= N; i++) {
    const x = (i / N) * 600;
    const w = (i === 0 ? 2 : 19) * Math.pow(1 - i / N, 0.55);
    U.push([x, 30 - w * (0.62 + rnd() * 0.5)]);
    D.push([x, 30 + w * (0.62 + rnd() * 0.5)]);
  }

  const pg =
    'M' + [...U, ...D.reverse()].map((p) => p.map((q) => q.toFixed(1)).join(' ')).join('L') + 'Z';
  const fis = (c1, c2, c3) =>
    uri(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 60" preserveAspectRatio="none"><defs><linearGradient id="g"><stop stop-color="${c1}" stop-opacity=".95"/><stop offset=".5" stop-color="${c2}" stop-opacity=".72"/><stop offset="1" stop-color="${c2}" stop-opacity="0"/></linearGradient></defs><path d="${pg}" fill="url(#g)"/><path d="${pg}" fill="none" stroke="${c3}" stroke-width="1.5" stroke-opacity=".9" vector-effect="non-scaling-stroke"/></svg>`,
    );
  css.setProperty('--fisura', fis('#4a2aa8', '#23124f', '#b79bff'));
  css.setProperty('--fisura-roja', fis('#8c1d14', '#3d0a08', '#ff8a70'));
  css.setProperty(
    '--corte',
    uri(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 14 24" preserveAspectRatio="none"><path d="M9 0L3 7L8 11L2 18L6 24L11 24L8 18L13 11L8 7L14 0Z" fill="#0a080d"/><path d="M10 0L5.500 7L10 11L5 18L8 24" fill="none" stroke="#b79bff" stroke-width="1.800"/></svg>',
    ),
  );
}

// ───── prólogo (texto de la biblia narrativa)
export const PROLOGO = [
  [
    'Esto no es una canción.',
    'Las canciones perdonan. Esto es una cuenta, y alguien tiene que saldarla.',
  ],
  [
    'Chronos era el número. Kālī, el silencio entre un número y el siguiente.',
    'Trabajaban espalda con espalda desde el principio de las cosas. La ley era una sola: que no se tocaran. Se vieron la cara sobre un pastor que moría en la nieve.',
  ],
  [
    'Para quererse arrancaron un hueco al mundo, y el cielo se vino abajo por él.',
    'Los dioses cayeron al barro, y el barro no les hizo sitio. De sus oficios rotos quedaron pedazos. Quien toma uno hereda un don, y lo paga alguien que lo quiso, olvidándolo un poco.',
  ],
  [
    'Seis herederos esperan junto a la reja. Han servido siete cuencos, y nadie sabe para quién es el último.',
    'Abajo, algo borra el mundo valle a valle. Los sabios lo llaman Anomalía. Baja. Donde cese el acero, los ecos te dirán su verdadero nombre.',
  ],
];

const CAIDA = [
  'Se te acabó la cuenta antes que el camino.',
  'Un latido menos. El mundo ya ha perdido tantos.',
  'La Rueda siguió sin ti. Lleva siglos practicando.',
  'Kālī te habría dado un final. Aquí solo hay una pausa.',
  'Llegaste a tu hora. No era la que esperabas.',
  'El barro te conoce. Ya ha tenido dioses encima.',
  'Quien muere a deshora, se levanta a deshora.',
];
let ci = (Math.random() * CAIDA.length) | 0;

export const caida = () => CAIDA[(ci = (ci + 1) % CAIDA.length)];
export const LEMA = {
  umbral: 'Toda noche empieza por la tarde.',
  cripta: 'Aquí duerme el primero al que le sobró un latido.',
  osario: 'Días gastados, apilados hasta el techo.',
  cisterna: 'El agua espera a alguien que ya vino.',
  reloj: 'Dos horas distintas, y las dos te alcanzan.',
  mercado: 'Fía de todo, menos tiempo.',
  fragua: 'El último golpe aún no ha caído.',
  galeria: 'Cosen la noche para que no se cierre.',
  lecho: 'Aquí nadie contaba.',
  caida: 'El cielo pesaba más de lo que rezaban.',
  capilla: 'Rezaron hasta quedarse sin aire.',
  fosa: 'La tierra también lleva su cuenta.',
  vacio: 'Primero olvida el suelo. Después, a ti.',
  antesala: 'Falta una. Siempre falta una.',
  trono: 'Lo jurado se rompe por donde se quiso.',
  mesa: 'Cuatro velas, y nadie que las sople.',
};
