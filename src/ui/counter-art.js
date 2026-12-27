// El puesto de cada tendero, dibujado: la repisa de frascos del usurero y la fila de piedras de Ebbe.

/** formas de frasco, con la base en y=0 */
const FRASCOS = [
  'M-5-46h10v10c0 5 13 9 13 22v8c0 4-3 6-7 6h-22c-4 0-7-2-7-6v-8c0-13 13-17 13-22z',
  'M-6-52H6v12l12 30c2 6-1 10-7 10h-22c-6 0-9-4-7-10l12-30z',
  'M-8-40H8v6c6 3 8 7 8 13V-6c0 4-2 6-6 6h-20c-4 0-6-2-6-6v-15c0-6 2-10 8-13z',
  'M-4-58h8v22c9 3 14 9 14 18 0 11-8 18-18 18s-18-7-18-18c0-9 5-15 14-18z',
];
const LUZ = ['#a98bff', '#e8a24c', '#7fb8c9', '#d86a4c', '#9fbf7a', '#d9c08a'];

function repisa(y, n, semilla, negra = -1) {
  let h = semilla;
  const rnd = () => (h = (h * 16807) % 2147483647) / 2147483647;
  let t = '';

  for (let i = 0; i < n; i++) {
    const x = 34 + (i * 232) / (n - 1);
    const f = FRASCOS[Math.floor(rnd() * FRASCOS.length)];
    const c = i === negra ? '#0b090d' : LUZ[Math.floor(rnd() * LUZ.length)];
    const k = (0.72 + rnd() * 0.32).toFixed(2);
    const lleno = 12 + Math.round(rnd() * 12);
    t += `<g transform="translate(${x.toFixed(0)} ${y}) scale(${k})"><ellipse class="hal" cy="-18" rx="34" ry="32" fill="${c}"/><path class="vid" d="${f}"/><clipPath id="f${semilla}${i}"><path d="${f}"/></clipPath><path clip-path="url(#f${semilla}${i})" fill="${c}" opacity=".85" d="M-26-${lleno}q13-5 26 0t26 0V2h-52z"/><path class="bri" d="M-9-8v-9"/><path class="tap" d="M-7-${i === negra ? 62 : 58}h14v9h-14z" transform="translate(0 ${f.includes('-40H') ? 14 : f.includes('-46h') ? 8 : f.includes('-52H') ? 2 : -4})"/></g>`;
  }

  return `${t}<path class="tabla" d="M4 ${y}h292l-3 11H8z"/><path class="veta" d="M20 ${y + 5}h90M150 ${y + 6}h120"/>`;
}

const vela = (x, y, a) =>
  `<g transform="translate(${x} ${y})"><circle class="hal v" cy="-${a + 10}" r="38"/><path class="cera" d="M-7 0v-${a}q7-5 14 0V0zM-7-${a - 8}q-3 8 0 12"/><path class="llama" d="M0-${a + 22}q8 11 0 19-8-8 0-19z"/></g>`;

const usurero = () =>
  `<svg class="puesto" viewBox="0 0 300 330" aria-hidden="true"><path class="nicho" d="M6 330V96C6 40 90 6 150 2c60 4 144 38 144 94v234z"/>${repisa(118, 5, 77)}${repisa(204, 6, 1291, 3)}${repisa(290, 5, 5003)}${vela(270, 118, 26)}${vela(28, 290, 34)}</svg>`;

const PIEDRA = 'M-13 0c-4-7 0-15 8-16 9-2 17 3 17 10 0 3-1 6-3 6z';

const ebbe = (n) => {
  let t = '';

  for (let i = 0; i < 9; i++) {
    const x = 60 + (i % 3) * 88 + (Math.floor(i / 3) % 2 ? 10 : 0);
    const y = 206 + Math.floor(i / 3) * 40;
    t += `<path class="pie${i < n ? ' on' : ''}" transform="translate(${x} ${y}) scale(${1 + (i % 4) * 0.12})" d="${PIEDRA}"/>`;
  }

  return `<svg class="puesto" viewBox="0 0 300 330" aria-hidden="true"><path class="nicho" d="M6 330V96C6 40 90 6 150 2c60 4 144 38 144 94v234z"/><path class="cayado" d="M196 318V92c0-40-54-40-54-4 0 18 22 20 26 6"/><path class="suelo" d="M6 180q70-16 144-4t144-6v160H6z"/>${t}${vela(52, 168, 30)}</svg>`;
};

export const counterArt = (pastor, piedras) => (pastor ? ebbe(piedras) : usurero());
