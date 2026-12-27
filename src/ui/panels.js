// Paneles de la mazmorra: talentos (T), tienda (X), mapa (M), estado de la partida, avisos, fundido y victoria. El juego se pausa con un panel abierto.
import { ECOS, slotKey, slotsOf } from '../core/config.js';
import { itemIcon } from './item-icons.js';
import {
  GEAR_ORDER,
  GEAR_SLOT,
  SETS,
  describe,
  gearPrice,
  nextGear,
  pieceEffect,
  setPrice,
} from '../run/gear.js';
import { ROOMS, UPG } from '../run/run.js';
import { pintarArbol } from '../combat/talent-tree.js';
import { HISTORIA, CANTO, PARTES } from '../story/verses.js';
import { REL } from '../combat/resources.js';
import { inHisWords } from '../combat/vigil.js';
import { QUIEN, JARRA } from '../story/dialogues.js';
import { glyph, keyLabel } from './glyphs.js';
import { createPanelFocus } from './panel-focus.js';
import { cancelQuestion, twice } from './twice.js';
import { MARGEN, USURERO, EBBE, EPILOGO } from '../story/lore.js';

const ICON = {
  fuego:
    'M13 1c1 5-5 7-5 12 0 2 1 3 2 3-1-3 2-5 3-7 0 4 4 5 3 9 2-1 3-3 2-6 3 3 3 5 2 8-1 3-4 4-8 4s-8-3-8-8C4 9 12 8 13 1z',
  hielo:
    'M10.8 1h2.4v22h-2.4zM3.07 18.54 1.87 16.46 20.93 5.46 22.13 7.54zM1.87 7.54 3.07 5.46 22.13 16.46 20.93 18.54z',
  rayo: 'M14 1 4 14h6l-2 9 12-14h-7l3-8z',
  tierra: 'M1 22 8 9l4 7 3-4 8 10zM9 1h6l3 3-3 4H9L6 4z',
  sombra: 'M15 2C8 3 3 7 3 13s5 10 11 10c3 0 6-2 7-5-5 2-11-1-11-7 0-4 2-7 5-9z',
  luz: 'M12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zM12 0l2 5h-4zM12 24l-2-5h4zM0 12l5-2v4zM24 12l-5 2v-4z',
};
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
const cap = (t) => t[0].toUpperCase() + t.slice(1);
const svg = (e, EL) =>
  `<svg viewBox="-1 -1 26 26" fill="${hex(EL[e].color)}" aria-label="${EL[e].label}"><path d="${ICON[e]}"/></svg>`;

export function createPanels({
  getRun,
  TAL,
  SKILLS,
  PARRY,
  BASIC,
  ELS,
  EL,
  LABEL,
  getCls,
  sfx,
  canvas,
  refresh,
  onQuit,
  getNarr,
}) {
  const root = document.createElement('div');
  root.className = 'hg hgp';
  document.body.append(root);

  const h = (t, c, p, html) => {
    const e = document.createElement(t);

    if (c) {
      e.className = c;
    }

    if (html != null) {
      e.innerHTML = html;
    }

    p?.append(e);
    return e;
  };

  const hudEl = h('div', 'hgp-hud', root);
  const goalEl = h('div', 'hgp-goal', root);
  const ban = h('div', 'hgp-ban', root);
  const veil = h('div', 'hgp-veil', root);
  // vínculo: cargas que faltan para que acuda un compañero, y quién acaba de llegar
  const noiseEl = h('div', 'hgp-ruido', root, '<b>Ruido</b><i><u></u><s></s></i><small></small>');
  noiseEl.hidden = true;
  let noiseText = '';

  /** cuánto te oye Vharos: pasada la marca sabe dónde estás */
  function noise(e) {
    noiseEl.hidden = !e;

    if (!e) {
      return;
    }

    noiseEl.children[1].children[0].style.transform = `scaleX(${e.noise.toFixed(3)})`;
    const heard = e.ear.k > 0.12 && !e.ear.bell;
    const text =
      e.exposed > 0 ? 'Aturdido' : e.ear.bell ? 'Va a la campana' : heard ? 'Te oye' : 'Te busca';

    if (text !== noiseText) {
      noiseText = text;
      noiseEl.children[2].textContent = text;
      noiseEl.classList.toggle('oye', text === 'Te oye');
    }
  }

  const bondEl = h('div', 'hgp-lazo', root, '<div></div><p></p>');
  bondEl.hidden = true;
  let bondLast = '';

  function bond(d) {
    const key = JSON.stringify(d);

    if (key === bondLast) {
      return;
    }

    bondLast = key;
    const [pips, text] = bondEl.children;
    bondEl.style.setProperty(
      '--el',
      d.el ? '#' + EL[d.el].color.toString(16).padStart(6, '0') : '#b79bff',
    );
    pips.innerHTML = Array.from(
      { length: d.need },
      (_, i) => `<i class="${d.name || i < d.charge ? 'on' : ''}"></i>`,
    ).join('');
    text.innerHTML = d.name
      ? `<b>${d.name} acude</b><small>${d.deed}</small>`
      : d.charge
        ? `<small>${d.need - d.charge === 1 ? 'Una reacción más y acude un aliado' : `Vínculo ${d.charge} de ${d.need}`}</small>`
        : '<small>Combina elementos para llamar a un aliado</small>';
    bondEl.classList.toggle('viene', !!d.name);
  }

  // aviso de dones sin repartir: se queda a la vista hasta gastarlos
  const donEl = h(
    'button',
    'hgp-don',
    root,
    '<i></i><span><b></b><small></small></span><kbd></kbd>',
  );
  donEl.type = 'button';
  donEl.tabIndex = -1;
  donEl.hidden = true;
  donEl.onclick = () => open('t');
  let dones = 0;

  const avisaDones = (n) => {
    donEl.hidden = !n;

    if (n) {
      donEl.querySelector('i').innerHTML = `<em>${n}</em>`;
      donEl.querySelector('b').textContent = n === 1 ? 'Un don sin usar' : `${n} dones sin usar`;
      donEl.querySelector('small').textContent = 'Repártelo y hazte más fuerte';
      donEl.querySelector('kbd').innerHTML = keyLabel('T');
    }

    if (n > dones) {
      donEl.classList.remove('nuevo');
      void donEl.offsetWidth;
      donEl.classList.add('nuevo');
    }

    dones = n;
  };

  hudEl.hidden = goalEl.hidden = true;
  const box = h('div', 'hgp-box', root);
  box.hidden = true;

  for (const ev of ['mousedown', 'mouseup', 'wheel', 'contextmenu', 'click']) {
    box.addEventListener(ev, (e) => e.stopPropagation());
  }

  box.setAttribute('role', 'dialog');
  const focus = createPanelFocus(box);
  const conControl = () => document.documentElement.classList.contains('con-control');
  let mode = null;
  let last = '';

  const close = () => {
    const f = solo;
    solo = null;

    if (mode === 'h') {
      if (getNarr()?.id !== getRun()?.id && !getRun()?.active) {
        getNarr()?.stop();
      }
    }

    mode = null;
    box.hidden = true;
    canvas.focus();
    f?.();
  };

  /** lo que no se puede pulsar sigue siendo visitable: con control hay que poder leerlo */
  const cierra = (b, off = true) => {
    b.ariaDisabled = off ? 'true' : null;
  };

  /** vuelve a dibujar un panel sin perder el sitio donde se estaba leyendo */
  const redibuja = (pinta) => {
    const y = focus.scroller()?.scrollTop || 0;
    pinta();
    const s = focus.scroller();

    if (s) {
      s.scrollTop = y;
    }
  };

  const B = (p, html, fn, c = '', off = false) => {
    const b = h('button', c, p, html);
    b.type = 'button';
    cierra(b, off);

    b.onclick = () => {
      sfx('ui_click');

      if (b.ariaDisabled !== 'true') {
        return fn();
      }

      b.classList.remove('niega');
      void b.offsetWidth;
      b.classList.add('niega');
    };

    return b;
  };

  const TABS = () => {
    const R = getRun();
    return [
      ['t', 'Dones', 'T'],
      ...(R.active ? [['m', 'Mapa', 'M'], ...(ECOS ? [['h', 'Libro de Horas', 'H']] : [])] : []),
      ...(R.canShop() ? [['x', 'Usurero', 'X']] : []),
    ];
  };

  function frame(title, sub, tabs = true) {
    box.textContent = '';
    const w = h('div', 'hgp-win', box);
    const hd = h('header', '', w);

    if (tabs) {
      const n = h('nav', '', hd, `<kbd>${keyLabel('Q', 'LB')}</kbd>`);

      for (const [id, l, k] of TABS()) {
        B(n, `${l}<kbd class="tc">${k}</kbd>`, () => open(id), id === mode ? 'on' : '');
      }

      h('kbd', '', n, keyLabel('E', 'RB'));
    }

    h('div', 'hgp-tt', hd, `<h2>${title}</h2><p>${sub || ''}</p>`);

    if (tabs) {
      B(hd, `<kbd>${keyLabel('Esc', 'B')}</kbd> Volver`, close, 'hgp-x');
    }

    h(
      'p',
      'hgp-pie ct',
      w,
      `<kbd>${glyph('CROSS')}</kbd> Moverse <kbd>${glyph('A')}</kbd> Elegir${tabs ? ` <kbd>${glyph('B')}</kbd> Volver` : ''}`,
    );
    return h('div', 'hgp-body', w);
  }

  function talents() {
    box.textContent = '';
    pintarArbol(box, {
      R: getRun(),
      TAL,
      SKILLS,
      ELS,
      SLOTS: slotsOf(getCls()),
      EL,
      key: (s) => slotKey(getCls(), s),
      cls: getCls(),
      nombre: LABEL[getCls()][1],
      svg,
      hex,
      sfx,
      refresh,
      tabs: (hd) => {
        const n = h('nav', '', hd, `<kbd>${keyLabel('Q', 'LB')}</kbd>`);

        for (const [id, l, k] of TABS()) {
          B(n, `${l}<kbd class="tc">${k}</kbd>`, () => open(id), id === mode ? 'on' : '');
        }

        h('kbd', '', n, keyLabel('E', 'RB'));
        B(hd, `<kbd>${keyLabel('Esc', 'B')}</kbd> Volver`, close, 'hgp-x');
      },
    });
  }

  let dk = 0;
  let dt = 0;

  const dicho = (L) => {
    if (performance.now() - dt > 1500) {
      dk++;
    }

    dt = performance.now();
    return L[dk % L.length];
  };

  const MONEDA =
    '<svg class="mon" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.6"/><path d="M10 4.5l3.4 5.5-3.4 5.5L6.6 10z"/></svg>';
  let gasto = 0;

  /** tienda: arriba el oro que llevas; cada cosa dice qué es, qué te da y cuánto cuesta o cuánto te falta */
  function shop() {
    const R = getRun();
    const c = getCls();
    const ebbe = R.id === 'antesala';
    const b = frame(
      ebbe ? 'Ebbe, el pastor' : 'El Usurero de Instantes',
      `${dicho(ebbe ? EBBE : USURERO)} Tus pociones se rellenan aquí.`,
    );
    h(
      'div',
      'hgp-bolsa',
      b,
      `${MONEDA}<span>Tu oro</span><b>${R.gold}</b>${gasto ? `<em>−${gasto}</em>` : ''}<small></small>`,
    );
    gasto = 0;
    const pend = [];
    let cur = null;

    const seccion = (t, sub) => {
      const e = h('section', 'hgp-sec', b, `<h3>${t}</h3><p>${sub}</p>`);
      cur = h('div', 'hgp-shop', e);
    };

    /** o: icono, nombre, clase de objeto, efecto, cambio [antes, después], precio, estado cerrado, compra */
    const ficha = (o) => {
      const falta = o.precio - R.gold;
      const a = h(
        'article',
        `${o.k || ''}${o.hecho ? ' own' : falta > 0 ? ' caro' : ' puede'}`,
        cur,
        `<div class="cab">${o.ico}<div><small>${o.tipo}</small><h4>${o.nombre}</h4></div></div><p>${o.efecto}</p>${o.cambio ? `<p class="cam"><span>${o.cambio[0]}</span><i>→</i><b>${o.cambio[1]}</b></p>` : ''}${o.pie ? `<small>${o.pie}</small>` : ''}`,
      );

      if (!o.hecho) {
        pend.push(o.precio);
      }

      const q = B(
        a,
        o.hecho
          ? `<span>${o.hecho}</span>`
          : `<span>${falta > 0 ? `Te faltan ${falta}` : o.verbo || 'Comprar'}</span><b>${MONEDA}${o.precio}</b>`,
        () => {
          gasto = o.precio;
          o.compra();
          redibuja(shop);
        },
        'buy',
        !!o.hecho || falta > 0,
      );

      if (!o.hecho && falta <= 0) {
        q.title = `Te quedarían ${-falta} de oro`;
      }
    };

    // ---- equipo
    const pieza = nextGear(R.ropa);
    const otros = [1, 2].filter((n) => !R.conjs.includes(n));

    if (pieza || otros.length) {
      seccion('Equipo', 'Se pone al comprarlo y cambia tu aspecto.');
    }

    if (pieza) {
      ficha({
        ico: itemIcon(pieza, 'ropa'),
        tipo: `Pieza · ${GEAR_SLOT[pieza]}`,
        nombre: SETS[c][R.conj].pieces[pieza],
        efecto: cap(inHisWords(describe(pieceEffect(c, R.conj, pieza)))),
        pie: `Llevas ${R.ropa.length} de 6 piezas`,
        precio: gearPrice(R.ropa),
        compra: () => R.buy('ropa', pieza),
      });
    }

    for (const n of otros) {
      const s = SETS[c][n];
      ficha({
        k: 'rel',
        ico: itemIcon('torso', 'conjunto'),
        tipo: 'Conjunto completo',
        nombre: s.name,
        efecto: `Con las seis piezas: ${inHisWords(describe(s.full))}.`,
        pie: 'Los jefes también lo sueltan',
        precio: setPrice(n),
        compra: () => R.buy('conjunto', n),
      });
    }

    // ---- mejoras
    seccion('Mejoras', 'Duran toda la partida y se acumulan.');

    for (const u in UPG) {
      const U = UPG[u];
      const n = R.upg[u] || 0;
      const lleno = n >= U.max;
      ficha({
        k: 'up',
        ico: itemIcon(u, 'mejora'),
        tipo: `Mejora · nivel ${n} de ${U.max}`,
        nombre: U.name,
        efecto: U.desc,
        cambio: lleno ? null : [U.now(n), U.now(n + 1)],
        hecho: lleno ? 'Al máximo' : '',
        precio: U.cost(n),
        verbo: 'Mejorar',
        compra: () => R.buy('up', u),
      });
    }

    // ---- habilidades
    const faltan = slotsOf(c).filter((s) => !SKILLS[c][s].sig && !R.owned[s]);

    if (faltan.length) {
      seccion('Habilidades', 'Cada una queda en su tecla en cuanto la aprendes.');
    }

    for (const s of faltan) {
      const k = SKILLS[c][s];
      ficha({
        ico: svg(s, EL),
        tipo: `${k.ult ? 'Sombra y luz' : EL[s].label} · tecla <kbd>${keyLabel(slotKey(c, s))}</kbd>`,
        nombre: k.name,
        efecto: k.desc,
        pie: k.ult
          ? 'Definitiva: seis o doce velas'
          : `${k.vigil ? `Quema ${k.vigil / 10} velas · recarga` : 'Recarga'} ${k.cd} latidos`,
        precio: k.cost,
        verbo: 'Aprender',
        compra: () => R.buy('skill', s),
      });
    }

    // ---- reliquias
    const rel = R.oferta || [];

    if (rel.length || ebbe) {
      seccion('Reliquias', 'Cambian tu forma de pelear. Solo hay las que ves aquí.');
    }

    for (const id of rel) {
      const n = REL[id][0];
      const d = inHisWords(REL[id][1]);
      ficha({
        k: 'rel',
        ico: itemIcon(id, 'reliquia'),
        tipo: 'Reliquia',
        nombre: n,
        efecto: d,
        hecho: R.rel[id] ? 'Es tuya' : '',
        precio: R.precioRel,
        compra: () => R.buy('rel', id),
      });
    }

    if (ebbe) {
      const np = Object.keys(R.piedras || {}).length;
      const a = h(
        'article',
        'rel',
        cur,
        `<div class="cab">${itemIcon('piedras', 'reliquia')}<div><small>${np} de nueve</small><h4>Las piedras de Ebbe</h4></div></div><p>${np ? 'Llevas ' + Object.values(R.piedras).join(', ') + '.' : 'No llevas ninguna. Estaban por el camino, una en cada sala.'} ${np >= 9 ? 'Están todas.' : ''}</p><small>Cada una te da 6 de vida; las nueve, algo más</small>`,
      );
      B(
        a,
        `<span>${R.devueltas ? 'Devueltas' : 'Ponerlas en fila'}</span>`,
        () => {
          R.devuelvePiedras();
          redibuja(shop);
        },
        'buy',
        !np || R.devueltas,
      );
    }

    const caben = pend.filter((p) => p <= R.gold).length;
    b.querySelector('.hgp-bolsa small').textContent = !pend.length
      ? 'Ya lo tienes todo'
      : caben
        ? `Te alcanza para ${caben} de ${pend.length}`
        : `Lo más barato cuesta ${Math.min(...pend)}`;
  }

  const lista = (L) => {
    const n = L.map((i) => QUIEN[i]);
    return n.length > 1 ? n.slice(0, -1).join(', ') + ' y ' + n[n.length - 1] : n[0];
  };

  let jar = null;

  function frasco(q) {
    jar = q || jar;
    const R = getRun();
    const b = frame('El recuerdo de ' + QUIEN[jar.h], JARRA.replace('{q}', QUIEN[jar.h]), false);
    const g = h('div', 'hgp-jar', b);
    const n = REL[jar.rel][0];
    const d = inHisWords(REL[jar.rel][1]);
    const A = h(
      'article',
      'beber',
      g,
      `<h3>Beberlo</h3><p>Ganas una reliquia: <b>${n}</b>. ${d}</p><small>${QUIEN[jar.h]} te olvida para siempre.</small>`,
    );
    const C = h(
      'article',
      'guardar',
      g,
      `<h3>Guardarlo para ${QUIEN[jar.h]}</h3><p>Cuando hagas estallar dos elementos, ${QUIEN[jar.h]} saldrá de la nada y golpeará contigo.</p><small>No ganas la reliquia.</small>`,
    );
    B(
      A,
      'Beber',
      () => {
        close();
        R.elige(true);
      },
      'buy',
    );
    B(
      C,
      'Guardar',
      () => {
        close();
        R.elige(false);
      },
      'buy',
    );
  }

  function map() {
    const R = getRun();
    const b = frame(
      'Las horas rotas',
      R.active
        ? `Nivel ${R.lvl} · ${R.kills} bajas · ${R.deaths} ${R.deaths === 1 ? 'muerte' : 'muertes'}`
        : '',
    );
    const X = (i) => 40 + i[1] * 86;
    const Y = (i) => 190 + (i[0] - 3) * 84;
    let L = '';
    let N = '';

    const acto = ROOMS[R.id]?.act ?? 1;

    for (const id in ROOMS) {
      const r = ROOMS[id];

      if ((r.act ?? 1) !== acto) {
        continue;
      }

      const a = acto === 1 ? r.at : [r.at[0], r.at[1] * 1.08];

      for (const s in r.next) {
        const n = ROOMS[r.next[s]].at;
        const q = acto === 1 ? n : [n[0], n[1] * 1.08];
        const on = R.visited.includes(id) && R.visited.includes(r.next[s]);
        L += `<path d="M${X(a)} ${Y(a)}L${X(q)} ${Y(q)}" stroke="${on ? '#d9cfb8' : '#3a3e46'}" stroke-width="${on ? 3 : 2}" stroke-dasharray="${on ? '' : '4 5'}"/>`;
      }

      const v = R.visited.includes(id);
      const cur = R.id === id;
      const rr = r.boss ? 21 : r.shop ? 13 : 15;
      N += `<g transform="translate(${X(a)} ${Y(a)})" opacity="${v || r.boss ? 1 : 0.62}"><rect x="${-rr}" y="${-rr}" width="${rr * 2}" height="${rr * 2}" transform="rotate(45) scale(.8)" fill="${cur ? '#b79bff' : v ? '#4a3d34' : '#131216'}" stroke="${r.boss ? '#c23a28' : r.shop ? '#e6c49a' : '#857c6c'}" stroke-width="2"/><text x="0" y="${acto === 2 ? (a[0] < 3 ? -30 : [-30, 42, -56, 68][r.at[1] % 4]) : a[0] < 3 || (a[0] === 3 && r.at[1] % 2) ? -30 : 42}" text-anchor="middle" fill="${cur ? '#d3c2ff' : '#cfc6b0'}" font-size="15">${r.name}</text></g>`;
    }

    h(
      'div',
      'hgp-map',
      b,
      `<svg viewBox="-40 20 1330 340" role="img" aria-label="Mapa de salas">${L}${N}</svg><ul><li><i style="border-color:#e6c49a"></i>Usurero</li><li><i style="border-color:#857c6c"></i>Combate</li><li><i style="border-color:#c23a28"></i>Jefes</li></ul>`,
    );

    if (R.active) {
      const cj = h('div', 'hgp-conj', b, '<h3>Conjuntos</h3>');
      SETS[getCls()].forEach((s, n) => {
        const mio = R.conjs.includes(n);
        const q = B(
          cj,
          `${itemIcon(['cabeza', 'torso', 'manto'][n], 'conjunto')}<b>${s.name}</b><span>${mio ? cap(inHisWords(describe(s.full))) + ' con las seis piezas' : 'Véncelo a un jefe o cómpralo al usurero'}</span><small>${n === R.conj ? 'Puesto' : mio ? 'Vestir' : 'Sin conseguir'}</small>`,
          () => {
            R.wearSet(n);
            redibuja(map);
          },
          n === R.conj ? 'on' : '',
        );
        cierra(q, !mio);
      });

      const eq = h('div', 'hgp-equipo', b, '<h3>Piezas</h3>');

      for (const s of GEAR_ORDER) {
        const on = R.ropa.includes(s);
        const q = B(
          eq,
          on
            ? `<small>${GEAR_SLOT[s]}</small><b>${SETS[getCls()][R.conj].pieces[s]}</b><span>${cap(inHisWords(describe(pieceEffect(getCls(), R.conj, s))))}${R.oculta.includes(s) ? ' · oculta' : ''}</span>`
            : `<small>${GEAR_SLOT[s]}</small><b>Sin hallar</b><span>Vence otra sala</span>`,
          () => {
            R.toggleGear(s);
            redibuja(map);
          },
          on ? (R.oculta.includes(s) ? 'off' : 'on') : '',
        );
        cierra(q, !on);
        q.title = on ? 'Mostrar u ocultar' : '';
      }

      const L = Object.keys(R.rel || {});
      h(
        'div',
        'hgp-lleva',
        b,
        `${L.length ? '<h3>Reliquias</h3>' + L.map((i) => `<p><b>${REL[i][0]}</b> ${inHisWords(REL[i][1])}</p>`).join('') : ''}${R.vinc.length ? `<p><b>Te recuerdan:</b> ${R.vinc.map((i) => QUIEN[i]).join(', ')}</p>` : ''}${R.bebi.length ? `<p><b>Te han olvidado:</b> ${R.bebi.map((i) => QUIEN[i]).join(', ')}</p>` : ''}${Object.keys(R.piedras).length ? `<p><b>Piedras:</b> ${Object.values(R.piedras).join(', ')}</p>` : ''}`,
      );
    }

    if (R.active) {
      twice(
        B(b, 'Salir al menú principal', () => {}, 'quit'),
        '¿Salir? El avance queda en la última sala.',
        () => {
          close();
          onQuit();
        },
      );
    }
  }

  /** el Libro de Horas: a la izquierda los cantos, a la derecha la página. Lo oído en cualquier partida queda leído */
  let hoja = null;
  let LIB = null;

  const leidos = () => {
    try {
      return JSON.parse(localStorage.getItem('hallgrim_libro') || '{}');
    } catch {
      return {};
    }
  };

  function cronica() {
    const R = getRun();
    const N = getNarr();
    const Q = leidos();
    const ids = ['prologo', ...Object.keys(CANTO), 'nombres'];
    const ok = (id) => id === 'prologo' || (id === 'nombres' ? Q.final : Q[id]);
    const b = frame(
      'Libro de Horas',
      'Donde callan las armas hablan los ecos, y aquí queda escrito.',
      !solo,
    );
    b.classList.add('lb');

    if (solo) {
      B(box.querySelector('header'), `<kbd>${keyLabel('Esc', 'B')}</kbd> Volver`, close, 'hgp-x');
    }

    const n = h('nav', 'lb-i', b);
    const a = h('article', 'lb-p', b);
    a.tabIndex = 0;
    const tit = (id) =>
      id === 'prologo'
        ? ['', 'Antes de abrir']
        : id === 'nombres'
          ? ['', 'Los nombres']
          : CANTO[id];

    if (!hoja || !ok(hoja)) {
      hoja =
        R?.active && ok(R.id) && CANTO[R.id]
          ? R.id
          : [...ids].reverse().find((i) => i !== 'nombres' && ok(i));
    }

    const pinta = () => {
      n.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x.dataset.id === hoja));
      const [c, t] = tit(hoja);
      const m = R?.active && MARGEN[getCls()]?.[hoja];
      const P = LIB[hoja];
      a.innerHTML = `${c ? `<small>Canto ${c}</small>` : ''}<h3>${t}</h3>`;
      const ks = ['v1', 'v2', 'v3', 'b', 'f2', 'f3', 'e'].filter((k) => HISTORIA[hoja]?.[k]);

      if (ks.length) {
        const q = B(
          a,
          '<i></i>Oír a los ecos',
          () => {
            if (q.classList.contains('on')) {
              return N.stop();
            }

            q.classList.add('on');
            const id = hoja;
            ks.forEach((k, i) =>
              N.say(id, k, {
                cola: i > 0,
                done: (v) => {
                  if (i === ks.length - 1 || !v) {
                    q.classList.remove('on');
                  }
                },
              }),
            );
          },
          'lb-o',
        );
      }

      if (m) {
        h('aside', '', a, `${m}<b>${LABEL[getCls()][1]}, al margen</b>`);
      }

      for (const x of P) {
        h('p', /^—/.test(x) ? 'd' : '', a).textContent = x;
      }

      const v = ids.filter(ok);
      const k = v.indexOf(hoja);

      if (v[k + 1]) {
        B(a, `Pasar la página: ${tit(v[k + 1])[1]}`, () => ve(v[k + 1]), 'lb-s');
      }

      a.scrollTop = 0;
    };

    const ve = (id) => {
      hoja = id;
      pinta();
      n.querySelector('.on')?.scrollIntoView({ block: 'nearest' });
    };

    for (const id of ids) {
      if (PARTES[id]) {
        h('h4', '', n, `<small>${PARTES[id][0]}</small>${PARTES[id][1]}`);
      }

      const [c, t] = tit(id);
      const y = ok(id);
      const q = B(n, `<b>${c}</b><span>${y ? t : 'Página por oír'}</span>`, () => ve(id), '', !y);
      q.dataset.id = id;
    }

    if (LIB) {
      pinta();
    } else {
      import('../story/book.js').then((m) => {
        LIB = m.LIBRO;

        if (mode === 'h') {
          pinta();
        }
      });
    }
  }

  function victory(R) {
    mode = 'fin';
    box.hidden = false;
    box.className = 'hgp-box fin';
    const c = getCls();
    const b = frame(
      R.trialOn ? 'Anomalía duerme' : 'Dos',
      R.trialOn ? 'Tiene los ojos apretados, como quien hace trampas al dormirse.' : EPILOGO[c],
      false,
    );
    h(
      'dl',
      'hgp-end',
      b,
      [
        [
          'Horas gastadas',
          `${Math.floor(R.time / 60)}:${String(Math.floor(R.time % 60)).padStart(2, '0')}`,
        ],
        ['Nivel', R.lvl],
        ['Bajas', R.kills],
        ['Muertes', R.deaths],
      ]
        .map(([a, v]) => `<div><dt>${a}</dt><dd>${v}</dd></div>`)
        .join(''),
    );

    if (!R.trialOn) {
      h(
        'p',
        'hgp-mem',
        b,
        `${R.bebi.length ? lista(R.bebi) + (R.bebi.length > 1 ? ' pasaron a tu lado y te saludaron con la cabeza, como a cualquiera.' : ' pasó a tu lado y te saludó con la cabeza, como a cualquiera.') : ''} ${R.vinc.length ? lista(R.vinc) + (R.vinc.length > 1 ? ' te esperaban junto al fuego. Te habían guardado sitio.' : ' te esperaba junto al fuego. Te había guardado sitio.') : ''} ${R.nueve ? 'Ebbe contó hasta nueve. Le salió la cuenta.' : ''}`,
      );
    }

    const w = h('div', 'hgp-fb', b);

    if (ECOS && !R.trialOn) {
      B(
        w,
        'Leer el Libro de Horas',
        () => {
          hoja = 'final';
          libro(onQuit);
        },
        'quit',
      );
    }

    B(
      w,
      'Volver al menú principal',
      () => {
        close();
        onQuit();
      },
      'quit',
    );
    focus.first();
  }

  /** el libro fuera de la partida: desde el menú principal o al terminar */
  let solo = null;

  const libro = (fin) => {
    solo = fin || (() => {});
    open('h');
  };

  const open = (m) => {
    mode = m;
    box.className = 'hgp-box';
    box.hidden = false;
    ({ t: talents, x: shop, m: map, h: cronica, j: frasco })[m]();

    if (conControl() || m === 'j') {
      focus.first();
    }
  };

  const nav = (a) => {
    if (a === 'ok' || a === 'alt') {
      focus.press(a === 'alt');
    } else {
      focus.move(a);
    }
  };

  return {
    get open() {
      return !!mode;
    },
    close,
    nav,
    /** desplaza lo que haya para leer (stick derecho) */
    scroll(d) {
      (box.querySelector('.lb-p') || focus.scroller())?.scrollBy(0, d);
    },
    bond,
    noise,
    talents: () => open('t'),
    shop: () => open('x'),
    map: () => open('m'),
    cronica: () => open('h'),
    libro,
    victory,
    frasco: (q) => {
      jar = q;
      open('j');
    },
    key(e) {
      const R = getRun();

      if (!R) {
        return false;
      }

      if (!mode && R.prueba?.cine) {
        if (/^(Space|Escape|Enter|KeyX)$/.test(e.code)) {
          R.saltar();
        }

        return true;
      }

      if (mode === 'fin') {
        if (e.code === 'Escape' || e.code === 'Enter' || e.code === 'Space') {
          close();
          onQuit();
        }

        return true;
      }

      if (!mode && R.entrada) {
        if (/^(Space|Escape|Enter|KeyX)$/.test(e.code)) {
          R.saltaEntrada();
        }

        return true;
      }

      if (!mode && e.code === 'KeyL' && R.leccion?.on) {
        R.leccion.acaba(false);
        return true;
      }

      if (mode === 'j') {
        if (/^(Arrow|Enter$|Space$)/.test(e.code)) {
          e.preventDefault();
          nav(
            {
              ArrowLeft: 'left',
              ArrowRight: 'right',
              ArrowUp: 'up',
              ArrowDown: 'down',
            }[e.code] || 'ok',
          );
        } else if (e.code === 'Escape') {
          close();
        }

        return true;
      }

      if (mode && !solo && (e.code === 'KeyQ' || e.code === 'KeyE')) {
        const T = TABS();
        const i = T.findIndex((q) => q[0] === mode);
        open(T[(i + (e.code === 'KeyQ' ? T.length - 1 : 1)) % T.length][0]);
        sfx('ui_click');
        return true;
      }

      if (mode) {
        if (
          mode === 'h' &&
          /^(Arrow(Up|Down)|Space|Page)/.test(e.code) &&
          box.querySelector('.lb-p')
        ) {
          box.querySelector('.lb-p').scrollBy({
            top: /Up/.test(e.code) ? -140 : /Down$/.test(e.code) && e.code[0] === 'A' ? 140 : 480,
            behavior: 'smooth',
          });
          return true;
        }

        if (/^(Arrow|Enter$)/.test(e.code) || (e.code === 'Space' && focus.current())) {
          e.preventDefault();
          nav(
            {
              ArrowLeft: 'left',
              ArrowRight: 'right',
              ArrowUp: 'up',
              ArrowDown: 'down',
            }[e.code] || 'ok',
          );
          return true;
        }

        if (e.code === 'Escape' && cancelQuestion(box)) {
          return true;
        }

        // el selector de elemento se cierra antes que el panel
        const choice = box.querySelector('.tl-e');

        if (e.code === 'Escape' && choice) {
          choice.parentNode.querySelector('.k-el').click();

          if (conControl()) {
            focus.first();
          }

          return true;
        }

        if (
          e.code === 'Escape' ||
          (mode === 't' && e.code === 'KeyT') ||
          (mode === 'x' && e.code === 'KeyX') ||
          (mode === 'm' && e.code === 'KeyM') ||
          (mode === 'h' && e.code === 'KeyH')
        ) {
          close();
        }

        return true;
      }

      if (e.code === 'KeyT') {
        open('t');
        return true;
      }

      if (!R.active) {
        return false;
      }

      if (e.code === 'KeyM') {
        open('m');
        return true;
      }

      if (ECOS && e.code === 'KeyH') {
        open('h');
        return true;
      }

      if ((e.code === 'Space' || e.code === 'Escape') && R.saltar()) {
        return true;
      }

      if (e.code === 'KeyX') {
        if (R.interactuar()) {
          return true;
        }

        if (R.canShop()) {
          open('x');
        }

        return true;
      }

      if (e.code === 'Digit1') {
        R.potion();
        return true;
      }

      return false;
    },
    fade(a) {
      veil.style.opacity = a;
      veil.style.visibility = a > 0.001 ? 'visible' : 'hidden';
    },
    banner(t, s, k = '') {
      ban.className = 'hgp-ban ' + k;
      ban.textContent = '';
      h('b', '', ban).textContent = t;

      if (s) {
        for (const l of s.split('\n')) {
          h('span', '', ban).textContent = l;
        }
      }

      ban.getAnimations?.().forEach((a) => a.cancel());
      const d =
        k === 'jefe'
          ? 4200
          : k === 'adios'
            ? 5200
            : k === 'sala'
              ? 4600
              : s?.includes('\n')
                ? 6000
                : 3200;
      ban.animate(
        [
          { opacity: 0, transform: 'translate(-50%,14px)' },
          { opacity: 1, transform: 'translate(-50%,0)', offset: 0.08 },
          { opacity: 1, transform: 'translate(-50%,0)', offset: 0.85 },
          { opacity: 0, transform: 'translate(-50%,-6px)' },
        ],
        { duration: d, easing: 'ease-out' },
      );
    },
    sinBanner() {
      ban.getAnimations?.().forEach((a) => a.cancel());
    },
    hud(d) {
      hudEl.hidden = goalEl.hidden = !d;
      avisaDones(d?.pts || 0);
      bondEl.hidden = !d;
      document.documentElement.classList.toggle('hg-run', !!d);

      if (!d) {
        last = '';
        document.querySelector('.hg-med')?.style.setProperty('--xp', 0);
        return;
      }

      const s = JSON.stringify(d);

      if (s === last) {
        return;
      }

      last = s;
      document.querySelector('.hg-med')?.style.setProperty('--xp', d.xp.toFixed(3));
      hudEl.innerHTML = `<div class="re"><p class="oro"><svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="8.5"/><path d="M10 4.5l3.4 5.5-3.4 5.5L6.6 10z"/></svg><b>${d.gold}</b></p></div><div class="xp"><i style="transform:scaleX(${d.xp.toFixed(3)})"></i></div><div class="pot" aria-label="Pociones"><kbd>${keyLabel('1')}</kbd>${'<i class="on"></i>'.repeat(d.pot)}${'<i></i>'.repeat(Math.max(0, d.potMax - d.pot))}</div>`;
      goalEl.innerHTML = `<small>${d.room || ''}</small><b></b>`;
      goalEl.lastChild.textContent = d.goal;
    },
  };
}
