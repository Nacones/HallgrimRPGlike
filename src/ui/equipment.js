// Pantalla de equipo: el campeón en el centro con un hueco por pieza, sus cifras al lado y el baúl con todo lo comprado.
import {
  ELEM_PIECE,
  FORGE_MAX,
  GEAR_ORDER,
  GEAR_SLOT,
  PERK,
  SETS,
  describe,
  pieceEffect,
} from '../run/gear.js';
import { FOUR } from '../combat/set-skills.js';
import { ULTS } from '../combat/ultimate-rules.js';
import { closeDressingRoom, openDressingRoom, turnHero } from '../core/dressing-room.js';
import { itemIcon } from './item-icons.js';

const LEFT = ['cabeza', 'manto', 'torso'];
const RIGHT = ['manos', 'cintura', 'pies'];
/** el arma no se compra: cambia con el traje principal */
const ARMS = {
  guerrero: ['Espada y escudo', 'filo'],
  cazador: ['Arco', 'cuerda'],
  sacerdote: ['Báculo solar', 'vela'],
  brujo: ['Bastón de huesos', 'colmillo'],
  picaro: ['Dagas gemelas', 'filo'],
  mago: ['Báculo de Hécate', 'brasa'],
};
const signo = (x, u = '') =>
  `${x > 0 ? '+' : x < 0 ? '−' : ''}${String(Math.abs(x)).replace('.', ',')}${u}`;
const pct = (x) => Math.round(x * 1000) / 10;

/** filtro del baúl: se recuerda mientras dura la partida */
let only = null;

export { closeDressingRoom };

export function paintEquipment(
  b,
  { h, B, R, P, c, EL, REL, UPG, svg, hex, inHisWords, cap, again },
) {
  b.classList.add('equipo');
  const W = R.puesto;
  const color = (n, s) => hex(EL[R.templeDe(n, s).el || SETS[c][n].el].color);
  const golpes = (t) =>
    t ? ` <i class="tm">${'◆'.repeat(t)}${'◇'.repeat(FORGE_MAX - t)}</i>` : '';
  const efecto = (n, s) => cap(inHisWords(describe(pieceEffect(c, n, s, R.templeDe(n, s).t))));

  // ---- el campeón y sus huecos
  const doll = h('section', 'eq-doll', b);
  doll.ariaLabel = 'Lo que llevas puesto';
  const cols = [h('div', 'eq-col', doll), h('div', 'eq-hero', doll), h('div', 'eq-col der', doll)];
  h('small', '', cols[1], 'Arrastra para girarlo');
  let x0 = null;

  cols[1].onpointerdown = (e) => {
    x0 = e.clientX;
    cols[1].setPointerCapture(e.pointerId);
  };

  cols[1].onpointermove = (e) => {
    if (x0 !== null) {
      turnHero((e.clientX - x0) * 0.012);
      x0 = e.clientX;
    }
  };

  cols[1].onpointerup = cols[1].onpointercancel = () => (x0 = null);

  const card = h('div', 'eq-ficha');

  /** la ficha enseña lo marcado, y compara con lo puesto */
  const ficha = (q, html) => {
    const ver = () => (card.innerHTML = html());
    q.onmouseenter = ver;
    q.addEventListener('focus', ver);
    return q;
  };

  const detalle = (n, s, puesta) => () => {
    const t = SETS[c][n];
    const q = R.templeDe(n, s);
    const el = EL[q.el || t.el];
    const otra = W[s];
    return `<small>${GEAR_SLOT[s]} · ${t.name}</small><h4 style="color:${hex(el.color)}">${t.pieces[s]}${golpes(q.t)}</h4><p>${efecto(n, s)}</p><p>${el.label} +${pct(ELEM_PIECE + q.t * 0.01)} %</p>${
      puesta || otra === undefined || otra === n
        ? ''
        : `<p class="vs">Ahora llevas <b>${SETS[c][otra].pieces[s]}</b>: ${efecto(otra, s).toLowerCase()}</p>`
    }<em>${puesta ? (R.oculta.includes(s) ? 'Elígela para que se vea' : 'Elígela para que no se vea') : 'Elígela para ponértela'}</em>`;
  };

  for (const [k, L] of [LEFT, RIGHT].entries()) {
    for (const s of L) {
      const n = W[s];
      const lleno = n !== undefined;
      const q = B(
        cols[k ? 2 : 0],
        `<i>${itemIcon(s, 'ropa')}</i><span><b>${lleno ? SETS[c][n].pieces[s] : GEAR_SLOT[s]}</b><small>${lleno ? `${SETS[c][n].name}${golpes(R.templeDe(n, s).t)}${R.oculta.includes(s) ? ' · oculta' : ''}` : 'Vacío'}</small></span>`,
        () => {
          if (lleno) {
            R.toggleGear(s);
          }

          again();
        },
        `eq-slot${lleno ? '' : ' vacio'}${R.oculta.includes(s) ? ' oculta' : ''}`,
      );

      if (lleno) {
        q.style.setProperty('--el', color(n, s));
        ficha(q, detalle(n, s, true));
      } else {
        ficha(
          q,
          () =>
            `<small>${GEAR_SLOT[s]}</small><h4>Hueco vacío</h4><p>Esta pieza la vende el usurero, en la sección Trajes.</p>`,
        );
      }
    }
  }

  const pie = h('div', 'eq-armas', doll);
  h(
    'div',
    'eq-slot fijo',
    pie,
    `<i>${itemIcon(ARMS[c][1], 'ropa')}</i><span><b>${ARMS[c][0]}</b><small>${R.upg.filo ? `Filo ${R.upg.filo}` : 'Sin afilar'}</small></span>`,
  );
  const u = ULTS[c];

  if (u) {
    h(
      'div',
      `eq-slot fijo${R.definitiva ? '' : ' vacio'}`,
      pie,
      `<i>${svg(u.el, EL)}</i><span><b>${u.name}</b><small>${R.definitiva ? 'Definitiva' : 'Definitiva sin aprender'}</small></span>`,
    ).style.setProperty('--el', hex(u.color));
  }

  // ---- cifras
  const lado = h('section', 'eq-cifras', b);
  h(
    'div',
    'eq-poder',
    lado,
    `<small>Poder</small><b>${R.poder()}</b>${R.pide ? `<small>la sala pide ${R.pide}</small>` : ''}`,
  );
  const g = P.gear;
  h(
    'dl',
    '',
    lado,
    [
      ['Vida', Math.round(P.maxHp)],
      ['Aliento', Math.round(P.staMax)],
      ['Daño', signo(pct(P.pow - 1), ' %')],
      ['Daño recibido', signo(pct(P.armor - 1), ' %')],
      ['Golpe certero', signo(pct(g.crit || 0), ' %')],
      ['Recarga', signo(-pct(g.cd || 0), ' %')],
    ]
      .map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`)
      .join(''),
  );
  const els = Object.entries(g.elems || {}).sort((p, q) => q[1] - p[1]);

  if (els.length) {
    h(
      'div',
      'eq-els',
      lado,
      els
        .map(
          ([e, v]) =>
            `<p style="--el:${hex(EL[e].color)}">${svg(e, EL)}<span>${EL[e].label}</span><b>+${Math.round(v * 100)} %</b><i><u style="width:${Math.min(100, v * 250)}%"></u></i></p>`,
        )
        .join(''),
    );
  }

  const tr = h('div', 'eq-trajes', lado, '<h3>Trajes</h3>');
  SETS[c].forEach((s, n) => {
    const k = GEAR_ORDER.filter((p) => W[p] === n).length;
    const mio = n === R.conj || R.armario[n].length > 0;
    const q = B(
      tr,
      `<b>${s.name}</b><span class="pips">${GEAR_ORDER.map((_, i) => `<i class="${i < k ? 'on' : ''}${i === 1 || i === 3 || i === 5 ? ' hito' : ''}"></i>`).join('')}</span>${n === R.conj ? '<small>principal</small>' : ''}`,
      () => {
        R.wearSet(n);
        again();
      },
      n === R.conj ? 'on' : '',
      !mio,
    );
    q.style.setProperty('--el', hex(EL[s.el].color));
    ficha(
      q,
      () =>
        `<small>${k} de 6 puestas</small><h4 style="color:${hex(EL[s.el].color)}">${s.name}</h4><p class="${k >= 2 ? 'si' : 'no'}"><b>2</b> Más daño de ${EL[s.el].label.toLowerCase()}</p><p class="${k >= 4 ? 'si' : 'no'}"><b>4</b> ${FOUR[c][n].text}</p><p class="${k >= 6 ? 'si' : 'no'}"><b>6</b> ${PERK[s.el][0]}. ${inHisWords(PERK[s.el][1])}</p><em>${!mio ? 'Sus piezas las vende el usurero' : n === R.conj ? 'Es tu traje principal: de él salen tus armas' : 'Elígelo para que sea el principal'}</em>`,
    );
  });
  card.innerHTML = '<p>Elige una pieza para ver lo que hace.</p>';

  // ---- baúl
  const baul = h('section', 'eq-baul', b);
  const piezas = GEAR_ORDER.flatMap((s) =>
    [0, 1, 2].filter((n) => R.armario[n].includes(s)).map((n) => [s, n]),
  );
  const rel = Object.keys(R.rel);
  const mejoras = Object.keys(UPG).filter((id) => R.upg[id]);
  const piedras = Object.entries(R.piedras || {});
  const total = piezas.length + rel.length + mejoras.length + piedras.length;
  h('h3', '', baul, `Baúl <small>${total === 1 ? '1 objeto' : `${total} objetos`}</small>`);
  const F = h('nav', '', baul);

  for (const [id, l] of [
    [null, 'Todo'],
    ['ropa', 'Piezas'],
    ['rel', 'Reliquias'],
    ['mas', 'Mejoras'],
  ]) {
    B(
      F,
      l,
      () => {
        only = id;
        again();
      },
      only === id ? 'on' : '',
    );
  }

  const G = h('div', 'eq-red', baul);
  let n0 = 0;
  const celda = (html, k, el, fn, info) => {
    n0++;
    const q = B(G, html, fn, `eq-obj ${k}`);

    if (el) {
      q.style.setProperty('--el', el);
    }

    return ficha(q, info);
  };

  if (!only || only === 'ropa') {
    for (const [s, n] of piezas) {
      const puesta = W[s] === n;
      const q = celda(
        `${itemIcon(s, 'ropa')}${puesta ? '<em>✓</em>' : ''}${R.templeDe(n, s).t ? `<u>+${R.templeDe(n, s).t}</u>` : ''}`,
        puesta ? 'puesta' : '',
        color(n, s),
        () => {
          R.ponePieza(s, n);
          again();
        },
        detalle(n, s, puesta),
      );
      q.ariaLabel = `${SETS[c][n].pieces[s]}${puesta ? ', puesta' : ''}`;
    }
  }

  if (!only || only === 'rel') {
    for (const id of rel) {
      celda(
        itemIcon(id, 'reliquia'),
        'reliquia',
        '#b79bff',
        () => {},
        () => `<small>Reliquia</small><h4>${REL[id][0]}</h4><p>${inHisWords(REL[id][1])}</p>`,
      ).ariaLabel = REL[id][0];
    }
  }

  if (!only || only === 'mas') {
    for (const id of mejoras) {
      celda(
        `${itemIcon(id, 'mejora')}<u>×${R.upg[id]}</u>`,
        'mejora',
        '#e2b45e',
        () => {},
        () =>
          `<small>Mejora</small><h4>${UPG[id].name}</h4><p>${UPG[id].desc} ${UPG[id].now(R.upg[id])}.</p>`,
      ).ariaLabel = UPG[id].name;
    }

    for (const [, nombre] of piedras) {
      celda(
        itemIcon('piedras', 'mejora'),
        'mejora',
        '#8fd0c0',
        () => {},
        () => `<small>Piedra de Ebbe</small><h4>${nombre}</h4>`,
      ).ariaLabel = nombre;
    }
  }

  // los huecos vacíos dicen cuánto cabe todavía
  for (; n0 < 24 || n0 % 6; n0++) {
    h('span', 'eq-obj nada', G);
  }

  baul.append(card);
  h(
    'p',
    'eq-oro',
    baul,
    `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M12 6l3 6-3 6-3-6z"/></svg><b>${R.gold}</b> de oro`,
  );

  const at = cols[1].getBoundingClientRect();
  openDressingRoom((at.left + at.width / 2) / innerWidth);
}
