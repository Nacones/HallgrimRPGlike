// Nombres de teclas y botones en pantalla. Cada indicación lleva las dos versiones y el CSS enseña la que toca:
// `con-control` en <html> cuando se juega con control y `ps` si sus botones son de PlayStation.

/** botón: [Xbox, PlayStation] */
const LABEL = {
  A: ['A', '✕'],
  B: ['B', '○'],
  X: ['X', '□'],
  Y: ['Y', '△'],
  LB: ['LB', 'L1'],
  RB: ['RB', 'R1'],
  LT: ['LT', 'L2'],
  RT: ['RT', 'R2'],
  SEL: ['Select', 'Share'],
  START: ['Start', 'Options'],
  UP: ['▲', '▲'],
  DOWN: ['▼', '▼'],
  LEFT: ['◀', '◀'],
  RIGHT: ['▶', '▶'],
  R3: ['R3', 'R3'],
  L3: ['L3', 'L3'],
  LS: ['Stick izq.', 'Stick izq.'],
  RS: ['Stick der.', 'Stick der.'],
  CROSS: ['✚', '✚'],
};

/** Tecla del juego → botón. «LT X» es una combinación. */
export const PAD_FOR = {
  Q: 'X',
  E: 'Y',
  R: 'B',
  F: 'LT X',
  C: 'LT Y',
  V: 'LT B',
  Espacio: 'A',
  Mayús: 'LB',
  Clic: 'RB',
  'Clic der': 'RT',
  'W A S D': 'LS',
  X: 'UP',
  1: 'DOWN',
  T: 'LEFT',
  M: 'RIGHT',
  H: 'R3',
  Z: 'L3',
  B: 'LT L3',
  G: 'SEL',
  I: 'LT RIGHT',
  N: 'LT UP',
};

export const glyph = (name) => {
  const side = (i) =>
    name
      .split(' ')
      .map((n) => LABEL[n]?.[i] ?? n)
      .join('+');
  return `<var class="gl" data-x="${side(0)}" data-p="${side(1)}"></var>`;
};

/** Dos textos: uno para teclado y otro para control. */
export const both = (keyboard, pad) =>
  `<var class="tc">${keyboard}</var><var class="ct">${pad}</var>`;

/** Contenido de un <kbd>: la tecla o su botón. */
export const keyLabel = (key, pad = PAD_FOR[key]) => (pad ? both(key, glyph(pad)) : key);

/** Tecla dibujada, para los avisos grandes. */
export const keycap = (k) =>
  /^clic/i.test(k)
    ? `<i class="kc kc-m${/der/i.test(k) ? ' r' : ''}"></i>`
    : `<i class="kc${k.length > 2 ? ' w' : ''}">${k}</i>`;

/** Botón de control dibujado. */
export const padcap = (name) =>
  `<i class="kc kc-p${(LABEL[name]?.[0] ?? name).length > 2 ? ' w' : ''}">${glyph(name)}</i>`;

const keys = (k) => (/^Clic/.test(k) ? keycap(k) : k.split(' ').map(keycap).join(''));

/** Aviso grande con las dos versiones. */
export const cue = (key, pad = PAD_FOR[key]) =>
  pad ? both(keys(key), pad.split(' ').map(padcap).join('')) : keys(key);
