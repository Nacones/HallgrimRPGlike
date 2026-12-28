// La página del mapa: el camino de la tierra dibujado a tinta en el Libro de Horas. Baja en tres renglones, como se lee un surco: ida, vuelta e ida.
import { stageOf } from '../run/progress.js';
import { ROOMS } from '../world/dungeon-rooms.js';

/** un dibujo por sala: lo que se recuerda de ella */
const DIBUJO = {
  umbral: 'M7 27V13a9 9 0 0 1 18 0v14M4 27h24M16 27V9M11 27V15M21 27V15',
  cripta: 'M11 4h10l5 9-5 15H11L6 13zM16 9v11M12 13h8',
  osario:
    'M7 15a9 9 0 1 1 18 0c0 4-3 5-3 8H10c0-3-3-4-3-8zM12 23v5M16 23v5M20 23v5M12 13v3M20 13v3M16 17v2',
  cisterna: 'M16 3c5 7 8 10 8 15a8 8 0 0 1-16 0c0-5 3-8 8-15zM4 29c4-3 8 3 12 0s8 3 12 0',
  reloj:
    'M16 6a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM16 10v6l5 3M16 2v4M16 26v4M2 16h4M26 16h4M6 6l3 3M26 26l-3-3M26 6l-3 3M6 26l3-3',
  mercado: 'M12 4h8M13 4v7L6 24c-1 3 0 5 3 5h14c3 0 4-2 3-5l-7-13V4M9 20h14',
  fragua: 'M3 11h20c0 5-3 7-7 7v5h5v4H8v-4h4v-5c-5 0-8-2-9-7zM23 11h6',
  galeria: 'M8 3v26M16 3v26M24 3v26M6 9h4M14 15h4M22 7h4M6 22h4M22 20h4',
  lecho: 'M4 9v18M4 21h24v6M28 21v-4c0-3-2-4-5-4H12v8M8 13a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  caida: 'M22 10l2 5 5 1-4 3 1 6-4-3-5 3 1-6-4-3 6-1zM4 4l10 8M3 11l7 5M11 3l6 5',
  capilla: 'M16 4v3M8 23c3-3 2-6 3-10 1-4 9-4 10 0s0 7 3 10zM5 23h22M14 23a2 2 0 0 0 4 0',
  fosa: 'M16 4v23M9 27h14M5 10l22-3M5 10l-3 8h6zM27 7l-3 8h6z',
  vacio: 'M16 5a11 11 0 1 0 11 11M16 10a6 6 0 1 0 6 6M16 15v2',
  antesala: 'M8 4h16M8 28h16M10 4c0 7 6 8 6 12s-6 5-6 12M22 4c0 7-6 8-6 12s6 5 6 12M12 26h8',
  trono: 'M5 24L3 9l7 6 6-10 6 10 7-6-2 15zM5 28h22',
  mesa: 'M4 14h24c0 8-5 12-12 12S4 22 4 14zM11 10c0-3 3-3 3-6M18 10c0-3 3-3 3-6',
  herida: 'M17 2l-5 9 6 4-7 6 5 3-3 6M12 11l-6-2M18 15l7-3M11 21l-5 3',
  orilla: 'M2 25c5-4 9 4 14 0s9 4 14 0M6 19a10 10 0 0 1 20 0M16 5v3M6 9l2 2M26 9l-2 2',
  hojas: 'M6 26L22 6l4-1-1 4L9 28zM26 26L10 6 6 5l1 4 16 19z',
  hipostila: 'M8 8h16M10 8c0-3-2-3-3-5h18c-1 2-3 2-3 5M11 8v17M21 8v17M8 25h16v4H8z',
  soplos: 'M3 11h16a4 4 0 1 0-4-4M3 17h22a4 4 0 1 1-4 4M3 23h11',
  casavida: 'M16 15c-6-4-6-12 0-12s6 8 0 12zM16 15v14M7 17h18',
  barca: 'M2 18c4 8 24 8 28 0M4 18h24M16 18V5l8 9h-8M2 28c5-3 9 2 14 0s9 3 14 0',
  nido: 'M16 3a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM10 17a6 7 0 0 1 12 0v6a6 6 0 0 1-12 0zM16 13v16M10 19l-6-2M22 19l6-2M10 24l-5 3M22 24l5 3',
  estanque:
    'M2 17c3-6 9-6 12-5l15 1-3 4-6 1-2 3-3-3-4 3-2-3c-3 1-5 1-7-1zM9 13v1M2 27c5-3 9 2 14 0s9 3 14 0',
  necropolis: 'M3 27L16 5l13 22zM16 5l3 22M10 15l8 1M7 21l11 1',
  garganta:
    'M9 26a4 4 0 1 1 6-4c4 0 9-1 9-8 0-5-5-7-7-4M17 10l-2-4M7 20l-4-3M11 17l-2-5M15 24l3 4M10 28l-1 2',
  puertas: 'M5 28V6h22v22M5 6l3-3h16l3 3M16 6v22M9 11h3M9 16h3M20 11h3M20 16h3M3 28h26',
  patio: 'M16 4a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM16 8v10M11 13h10M12 21l-3 8 7-3 7 3-3-8',
  oasis:
    'M16 29c0-8 1-11 3-15M19 14c-3-5-9-5-12-1 4-1 8 0 12 1zM19 14c3-5 8-4 10 0-4-1-7-1-10 0zM19 14c-1-5 2-9 6-9-3 2-5 5-6 9zM5 29h22',
  septima: 'M27 5c-8-3-14 1-9 6s2 8-4 7-9 2-6 6 12 3 17-1M27 5l2 3M27 5l-4 1M29 27l-5-1',
  juicio: 'M16 3v24M9 28h14M4 9h24M4 9l-3 9h7zM28 9l-3 9h7zM12 5l4-2 4 2',
};

const POR_FILA = 5;
const ANCHO = 1000;
const ALTO = 640;
const BASE = 168;
const FILA = 178;

/** rasgueo de la pluma: el mismo tramo sale siempre igual */
function trazo([x1, y1], [x2, y2]) {
  const giro = Math.abs(x1 - x2) < 150 && Math.abs(y1 - y2) > 100;
  const s = ((x1 * 7 + y1 * 3) % 13) - 6;

  if (giro) {
    // el camino dobla en el margen y sigue en el renglón de abajo
    const f = x1 > ANCHO / 2 ? 1 : -1;
    return `M${x1 + f * 30} ${y1}C${x1 + f * 92} ${y1 + 12} ${x2 + f * 92} ${y2 - 12} ${x2 + f * 30} ${y2}`;
  }

  return `M${x1} ${y1}Q${(x1 + x2) / 2} ${(y1 + y2) / 2 + s} ${x2} ${y2}`;
}

/** dónde cae cada sala de una tierra */
export function placeRooms(act) {
  const ids = Object.keys(ROOMS).filter((id) => (ROOMS[id].act ?? 1) === act);
  const juntas = {};

  for (const id of ids) {
    (juntas[ROOMS[id].at[1]] ??= []).push(id);
  }

  const P = {};

  for (const k in juntas) {
    const fila = Math.floor(k / POR_FILA);
    const c = k % POR_FILA;
    const x = 118 + (fila % 2 ? POR_FILA - 1 - c : c) * 191;
    const L = juntas[k].sort((a, b) => ROOMS[a].at[0] - ROOMS[b].at[0]);
    L.forEach((id, i) => {
      P[id] = [x, BASE + fila * FILA + (L.length > 1 ? (i ? 50 : -50) : 0)];
    });
  }

  return P;
}

const parte = (t) => {
  const w = t.split(' ');
  let a = '';

  while (w.length && (a + w[0]).length < Math.max(12, t.length / 2 + 1)) {
    a += (a ? ' ' : '') + w.shift();
  }

  return w.length ? [a, w.join(' ')] : [a];
};

/** R: partida. nota: lo que el campeón apuntó al margen de esta sala, y quién es */
export function drawRoute(R, nota) {
  const act = ROOMS[R.id]?.act ?? 1;
  const st = stageOf(R.id);
  const P = placeRooms(act);
  let camino = '';
  let salas = '';

  for (const id in P) {
    const d = ROOMS[id];
    // la última sala no tiene reja que la anuncie, pero el camino llega
    const sigue = Object.values(d.next || {});
    const sola = Object.keys(P).find((q) => ROOMS[q].at[1] === d.at[1] + 1);

    for (const q of sigue.length || !sola ? sigue : [sola]) {
      if (P[q]) {
        const hecho = R.visited.includes(id) && R.visited.includes(q);
        camino += `<path class="${hecho ? 'ido' : ''}" d="${trazo(P[id], P[q])}"/>`;
      }
    }

    const [x, y] = P[id];
    const aqui = R.id === id;
    const vista = R.visited.includes(id);
    const k = `sala${aqui ? ' aqui' : vista ? ' vista' : ''}${d.boss ? ' jefe' : d.shop ? ' tienda' : ''}`;
    const r = d.boss ? 30 : 25;
    const marco = d.boss
      ? `<path class="mar" d="M0 -${r + 5}L${r + 5} 0 0 ${r + 5}-${r + 5} 0z"/>`
      : `<circle class="mar" r="${r}"/>`;
    const L = parte(d.name);
    const txt = L.map((t, i) => `<tspan x="0" dy="${i ? 17 : 0}">${t}</tspan>`).join('');
    salas += `<g class="${k}" transform="translate(${x} ${y})">${aqui ? '<path class="gr" d="M-4-58L5-46-5-39 5-30M25-20L38-24 40-35 54-38M-25-20L-38-24-40-35-54-38"/>' : ''}${marco}<path class="dib" transform="translate(-16 -16)" d="${DIBUJO[id] || DIBUJO.umbral}"/><text y="${r + (d.boss ? 24 : 19)}">${txt}</text></g>`;
  }

  const letra = st.name.replace(/^La /, '');
  return `<svg class="ruta t${act}" viewBox="0 0 ${ANCHO} ${ALTO}" role="img" aria-label="Mapa de ${st.name}">
<g class="cen"><path d="M26 26H974V614H26z"/><path d="M34 34H966V606H34z"/>${[
    [26, 26, 0],
    [974, 26, 90],
    [974, 614, 180],
    [26, 614, 270],
  ]
    .map(
      ([x, y, a]) =>
        `<g transform="translate(${x} ${y}) rotate(${a})">${act === 2 ? '<path class="flor" d="M4 4c20 0 34 14 34 34C18 38 4 24 4 4zM4 4c26-6 44 2 54 14M4 4c-6 26 2 44 14 54"/>' : '<path class="flor" d="M4 60C4 30 30 4 60 4M4 44c14 2 22-6 20-20M44 4c2 14-6 22-20 20M12 12l18 18"/>'}</g>`,
    )
    .join('')}</g>
<g class="cap"><path class="cj" d="M78 50h50v50H78z"/><text class="ini" x="103" y="91">${letra[0].toUpperCase()}</text><text class="tit" x="134" y="90">${letra.slice(1)}</text><text class="sub" x="922" y="70">Nivel ${st.from} a ${st.to} · vas en el ${R.lvl}</text></g>
<g class="cam">${camino}</g>${salas}
${nota ? `<text class="nota" x="500" y="622">${nota[0]} <tspan class="fir">${nota[1]}</tspan></text>` : ''}</svg>`;
}
