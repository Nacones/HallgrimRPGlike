// Paneles de la mazmorra: talentos (T), tienda (X), mapa (M), estado de la partida, avisos, fundido y victoria. El juego se pausa con un panel abierto.
import { ECOS, slotKey, slotsOf } from '../core/config.js';
import { itemIcon } from './item-icons.js';
import {
  GEAR_ORDER,
  SETS,
  describe,
  CORTE,
  ELEM_PIECE,
  ELEM_TWO,
  FORGE_MAX,
  PERK,
  nextOf,
  pieceEffect,
} from '../run/gear.js';
import { UPG } from '../run/run.js';
import { ULTS, ULT_COST } from '../combat/ultimate-rules.js';
import { duosWith } from '../combat/duo-rules.js';
import { SKILLS } from '../combat/skills.js';
import { FOUR } from '../combat/set-skills.js';
import { DYE_PRICE, RELIC_WORTH, piecePrice, pieceWorth } from '../run/economy.js';
import { DEBT, ERRANDS } from '../run/deals.js';
import { pintarArbol } from './gifts.js';
import { closeDressingRoom, paintEquipment } from './equipment.js';
import { drawRoute } from './route-map.js';
import { counterArt } from './counter-art.js';
import { HISTORIA, CANTO, PARTES } from '../story/verses.js';
import { REL } from '../combat/resources.js';
import { OFICIO, cabenEn, gastado } from '../combat/talent-tree.js';
import { MAX_LEVEL } from '../run/workshop.js';
import { ROOMS } from '../world/dungeon-rooms.js';
import { BOWLS, OATHS, ROWS, bonusOf } from '../run/memories.js';
import { FAVOR } from '../run/paths.js';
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
const RETRATOS = `${import.meta.env?.BASE_URL ?? './'}retratos/`;
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
const cap = (t) => t[0].toUpperCase() + t.slice(1);
const svg = (e, EL) =>
  `<svg viewBox="-1 -1 26 26" fill="${hex(EL[e].color)}" aria-label="${EL[e].label}"><path d="${ICON[e]}"/></svg>`;

/** con qué hace dúo una habilidad, para la tienda y los dones */
export const duoText = (c, s) =>
  duosWith(c, s)
    .map(
      ([a, b, n]) =>
        ` · Dúo ${n}: ${a === s ? `úsala justo antes de ${SKILLS[c][b].name}` : `úsala justo después de ${SKILLS[c][a].name}`}`,
    )
    .join('');

export function createPanels({
  getRun,
  TAL,
  SKILLS,
  PARRY,
  BASIC,
  ELS,
  EL,
  labelOf,
  faceId,
  getCls,
  getPlayer,
  sfx,
  canvas,
  refresh,
  onQuit,
  getNarr,
  cheats,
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
    noiseEl.hidden = !e || e.deaf;

    if (!e || e.deaf) {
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
    closeDressingRoom();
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
      ...(R.active
        ? [
            ['i', 'Equipo', 'I'],
            ['m', 'Mapa', 'M'],
            ...(ECOS ? [['h', 'Libro de Horas', 'H']] : []),
          ]
        : []),
      ...(R.canShop() ? [['x', R.id === 'antesala' ? 'Ebbe' : 'Usurero', 'X']] : []),
      ...(R.dev ? [['y', 'Taller', 'Y']] : []),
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
      nombre: labelOf(getCls())[1],
      cara: () => (getRun().active ? getRun().cara : 0),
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
      'Tus pociones se rellenan aquí.',
    );
    b.classList.add('tienda');
    const puesto = h(
      'aside',
      'hgp-puesto',
      b,
      `${counterArt(ebbe, Object.keys(R.piedras || {}).length)}<blockquote>${dicho(ebbe ? EBBE : USURERO)}</blockquote>`,
    );
    const repisas = h('div', 'hgp-repisas', b);
    h(
      'div',
      'hgp-bolsa',
      puesto,
      `${MONEDA}<span>Tu oro</span><b>${R.gold}</b>${gasto ? `<em>−${gasto}</em>` : ''}<small></small>`,
    );
    const poder = R.poder();
    h(
      'p',
      'hgp-poder',
      puesto,
      `<span>Tu poder</span><b>${poder}</b><small>El cartel verde dice cuánto sube con cada compra</small>`,
    );
    /** cuánto poder suma una compra */
    const sube = (extra) => {
      const n = R.poder(extra) - poder;
      return n > 0 ? `<em class="mas">+${n} poder</em>` : '';
    };
    gasto = 0;

    if (R.favor) {
      h(
        'p',
        'hgp-favor',
        puesto,
        `Te debe un favor: tu próxima compra cuesta un ${FAVOR * 100} % menos`,
      );
    }

    const pend = [];
    let cur = null;

    const seccion = (t, sub) => {
      const e = h('section', 'hgp-sec', repisas, `<h3>${t}</h3><p>${sub}</p>`);
      cur = h('div', 'hgp-shop', e);
    };

    /** o: icono, nombre, clase de objeto, efecto, cambio [antes, después], precio, estado cerrado, compra */
    const ficha = (o) => {
      const falta = o.precio - R.gold;
      const a = h(
        'article',
        `${o.k || ''}${o.hecho ? ' own' : falta > 0 ? ' caro' : ' puede'}`,
        cur,
        `<div class="cab">${o.ico}<div><small>${o.tipo}</small><h4>${o.nombre}</h4></div></div><p>${o.efecto}</p>${o.cambio ? `<p class="cam"><span>${o.cambio[0]}</span><i>→</i><b>${o.cambio[1]}</b></p>` : ''}${o.pie ? `<small>${o.pie}</small>` : ''}${!o.hecho && o.extra ? sube(o.extra) : ''}`,
      );

      if (!o.hecho && !o.aparte) {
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

      return a;
    };

    /** vender pide dos toques: el primero pregunta */
    const vender = (a, vale, k, id, t = 'Vender') => {
      const q = B(
        a,
        `${t} <b>${MONEDA}${vale}</b>`,
        () => {
          if (!q.dataset.ok) {
            q.dataset.ok = 1;
            q.innerHTML = `¿Seguro? Te da <b>${MONEDA}${vale}</b>`;
            return;
          }

          R.vende(k, id);
          redibuja(shop);
        },
        'vender',
      );
    };

    // ---- trajes
    const mias = slotsOf(c).filter((e) => R.owned[e]);
    seccion(
      'Trajes',
      'Puedes mezclar piezas de varios: cada traje cuenta las suyas. Con cuatro, cambia cómo funciona una habilidad.',
    );
    cur.classList.add('trajes');
    SETS[c].forEach((s, n) => {
      const tiene = R.armario[n];
      const pieza = nextOf(n, R.armario);
      const lleva = GEAR_ORDER.filter((k) => R.puesto[k] === n).length;
      const precio = R.precio(piecePrice(tiene.length));
      const falta = precio - R.gold;
      const puesto = n === R.conj;
      const usa = mias.filter((e) => !SKILLS[c][e].ult && TAL[c][e].el === s.el);
      const marca = (k) => (lleva >= k ? 'si' : '');
      const a = h(
        'article',
        `traje${puesto ? ' puesto' : ''}${pieza ? (falta > 0 ? ' caro' : ' puede') : ' own'}`,
        cur,
        `<div class="cab">${svg(s.el, EL)}<div><small>${CORTE[s.style]}${puesto ? ' · lo llevas puesto' : ''}</small><h4>${s.name}</h4></div></div>
<p class="casa ${usa.length ? 'bien' : ''}">${usa.length ? `Refuerza ${usa.map((e) => SKILLS[c][e].name).join(' y ')}` : `No tienes habilidades de ${EL[s.el].label.toLowerCase()}`}</p>
<div class="huecos" aria-label="${tiene.length} de 6 piezas">${GEAR_ORDER.map((k) => `<i class="${tiene.includes(k) ? 'si' : k === pieza ? 'va' : ''}" title="${s.pieces[k]}${tiene.includes(k) && R.puesto[k] !== n ? ' (la tapa otro traje)' : ''}">${itemIcon(k, 'ropa')}</i>`).join('')}</div>
<ul><li class="${marca(1)}"><b>Cada pieza</b> +${ELEM_PIECE * 100} % de daño de ${EL[s.el].label.toLowerCase()}</li><li class="${marca(2)}"><b>2 piezas</b> +${ELEM_TWO * 100} % más</li><li class="${marca(4)}${R.owned[s.el] ? '' : ' sin'}"><b>4 piezas</b> ${FOUR[c][n].text}${R.owned[s.el] ? '' : ' <em>Aún no la conoces.</em>'}</li><li class="${marca(6)}"><b>6 piezas</b> <u>${PERK[s.el][0]}.</u> ${inHisWords(PERK[s.el][1])} Además, ${inHisWords(describe(s.full))}.</li></ul>
${pieza ? `<p class="sig"><small>Sigue</small> <b>${s.pieces[pieza]}</b>: ${inHisWords(describe(pieceEffect(c, n, pieza)))}</p>${sube({ conj: n, piezas: [...tiene, pieza] })}` : ''}`,
      );

      if (pieza) {
        pend.push(precio);
      }

      B(
        a,
        pieza
          ? `<span>${falta > 0 ? `Te faltan ${falta}` : 'Comprar pieza'}</span><b>${MONEDA}${precio}</b>`
          : '<span>Completo</span>',
        () => {
          gasto = precio;
          R.buy('ropa', n);
          redibuja(shop);
        },
        'buy',
        !pieza || falta > 0,
      );

      if (!puesto && tiene.length) {
        B(
          a,
          'Ponérmelo',
          () => {
            R.wearSet(n);
            redibuja(shop);
          },
          'poner',
        );
      }

      if (tiene.length) {
        vender(a, pieceWorth(tiene.length), 'ropa', n, 'Vender una pieza');
      }
    });

    // ---- yunque
    const puestas = GEAR_ORDER.filter((k) => R.puesto[k] !== undefined);

    if (puestas.length) {
      seccion(
        'Yunque',
        `Sube una pieza hasta tres veces${R.tinta ? ', o cámbiale el elemento por ' + R.precio(DYE_PRICE) + ' de oro' : ''}. Así una pieza vieja te sirve hasta el final.`,
      );
      cur.classList.add('yunque');

      for (const k of puestas) {
        const n = R.puesto[k];
        const q = R.templeDe(n, k);
        const s = SETS[c][n];
        const el = q.el || s.el;
        const a = ficha({
          k: 'forja',
          ico: itemIcon(k, 'ropa'),
          tipo: `${EL[el].label} · yunque ${'◆'.repeat(q.t)}${'◇'.repeat(FORGE_MAX - q.t)}`,
          nombre: s.pieces[k],
          efecto: q.t < FORGE_MAX ? '' : cap(inHisWords(describe(pieceEffect(c, n, k, q.t)))),
          cambio:
            q.t < FORGE_MAX
              ? [
                  inHisWords(describe(pieceEffect(c, n, k, q.t))),
                  inHisWords(describe(pieceEffect(c, n, k, q.t + 1))),
                ]
              : null,
          hecho: q.t >= FORGE_MAX ? 'Al máximo' : '',
          precio: R.precio(R.precioForja(n, k)),
          verbo: 'Subir',
          extra: { forja: { [n + k]: { ...q, t: q.t + 1 } } },
          compra: () => R.forja(n, k),
          aparte: true,
        });

        if (R.tinta) {
          const w = h('div', 'tintas', a);
          const cost = R.precio(DYE_PRICE);

          for (const e of ELS) {
            const b = B(
              w,
              svg(e, EL),
              () => {
                gasto = cost;
                R.forja(n, k, e);
                redibuja(shop);
              },
              e === el ? 'on' : '',
              e === el || R.gold < cost,
            );
            b.title = e === el ? `Refuerza ${EL[e].label}` : `Que refuerce ${EL[e].label}`;
            b.ariaLabel = b.title;
          }
        }
      }
    }

    // ---- encargos y balanza
    const E = R.encargo && ERRANDS[R.encargo.id];
    const tratos = R.ofrece;

    if (E || tratos.length || R.presta) {
      seccion(
        R.presta && !E && !tratos.length ? 'La balanza' : 'Encargos',
        'Promesas con premio. Se cobran en la próxima tienda; si fallas, te cobran a ti.',
      );
    }

    if (E) {
      h(
        'article',
        'trato on',
        cur,
        `<div class="cab"><div><small>Aceptado · ${R.estadoEncargo()}</small><h4>${E.name}</h4></div></div><p>${E.tip}</p><small>Premio ${E.pay} de oro · multa ${E.fine}</small>`,
      );
    }

    for (const id of tratos) {
      const q = ERRANDS[id];
      const a = h(
        'article',
        'trato',
        cur,
        `<div class="cab"><div><small>Encargo</small><h4>${q.name}</h4></div></div><p>${q.tip}.</p><small>Solo puedes aceptar uno. Si fallas, pagas ${q.fine}</small>`,
      );
      B(
        a,
        `<span>Aceptar</span><b>${MONEDA}+${q.pay}</b>`,
        () => {
          R.acepta(id);
          redibuja(shop);
        },
        'buy',
      );
    }

    if (R.presta) {
      const a = h(
        'article',
        'trato',
        cur,
        `<div class="cab"><div><small>Tu corazón pesa ${R.carga}</small><h4>La balanza presta</h4></div></div><p>Te da oro ahora. A cambio, tu corazón pesa ${DEBT.load} más: Vharos llegará más fuerte.</p><small>Cada frasco que bebes en Egipto también pesa. Los enemigos marcados sueltan plumas que lo alivian</small>`,
      );
      B(
        a,
        `<span>Pedir prestado</span><b>${MONEDA}+${DEBT.gold}</b>`,
        () => {
          R.pideOro();
          redibuja(shop);
        },
        'buy',
      );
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
        precio: R.precio(U.cost(n)),
        verbo: 'Mejorar',
        extra: u === 'frasco' ? null : { [u]: 1 },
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
          : `${k.vigil ? `Quema ${k.vigil / 10} velas · recarga` : 'Recarga'} ${k.cd} latidos${duoText(c, s)}`,
        precio: R.precio(k.cost),
        verbo: 'Aprender',
        extra: { sk: 1 },
        compra: () => R.buy('skill', s),
      });
    }

    const U = ULTS[c];

    if (U && !R.definitiva) {
      if (!faltan.length) {
        seccion('Habilidades', 'Cada una queda en su tecla en cuanto la aprendes.');
      }

      ficha({
        k: 'def',
        ico: svg(U.el, EL),
        tipo: `Definitiva · tecla <kbd>${keyLabel('Z')}</kbd>`,
        nombre: U.name,
        efecto: U.desc,
        pie: `Llena tu barra de ${U.bar}. ${U.how}`,
        precio: R.precio(ULT_COST),
        verbo: 'Aprender',
        extra: { sk: 1 },
        compra: () => R.buy('ult'),
      });
    }

    // ---- reliquias
    const rel = R.oferta || [];

    if (rel.length || ebbe) {
      seccion(
        'Reliquias',
        'Cambian tu forma de pelear. Puedes pedir otras o apartar una para la próxima tienda.',
      );
      const cost = R.precioRenovar;
      const barra = h('div', 'hgp-renueva', cur.parentNode);
      cur.before(barra);
      B(
        barra,
        `<span>${R.gold < cost ? `Te faltan ${cost - R.gold} para ver otras` : 'Ver otras'}</span><b>${MONEDA}${cost}</b>`,
        () => {
          gasto = cost;
          R.renueva();
          redibuja(shop);
        },
        'buy',
        R.gold < cost,
      );
    }

    for (const id of rel) {
      const n = REL[id][0];
      const d = inHisWords(REL[id][1]);
      const guardada = R.apartada === id;
      const a = ficha({
        k: guardada ? 'rel guardada' : 'rel',
        ico: itemIcon(id, 'reliquia'),
        tipo: 'Reliquia',
        nombre: n,
        efecto: d,
        hecho: R.rel[id] ? 'Es tuya' : '',
        precio: R.precio(R.precioRel),
        extra: { rel: 1 },
        compra: () => R.buy('rel', id),
      });

      if (!R.rel[id]) {
        B(
          a,
          guardada ? 'Apartada: te espera en la próxima tienda' : 'Apartar',
          () => {
            R.aparta(id);
            redibuja(shop);
          },
          'poner',
        );
      }
    }

    const suyas = Object.keys(R.rel).filter((id) => !rel.includes(id));

    if (suyas.length) {
      seccion('Lo que llevas', 'Si algo no te sirve, aquí te dan la mitad de lo que vale.');

      for (const id of suyas) {
        const a = h(
          'article',
          'rel',
          cur,
          `<div class="cab">${itemIcon(id, 'reliquia')}<div><small>Reliquia</small><h4>${REL[id][0]}</h4></div></div><p>${inHisWords(REL[id][1])}</p>`,
        );
        vender(a, RELIC_WORTH, 'rel', id);
      }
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

    // cuántas cosas caben de verdad en la bolsa, empezando por las baratas
    let resto = R.gold;
    const caben = [...pend]
      .sort((x, y) => x - y)
      // el favor solo rebaja la primera
      .map((p, i) => (R.favor && i ? p / (1 - FAVOR) : p))
      .filter((p) => resto >= p && ((resto -= p), true)).length;
    b.querySelector('.hgp-bolsa small').textContent = !pend.length
      ? 'Ya lo tienes todo'
      : !caben
        ? `Lo más barato cuesta ${Math.min(...pend)}`
        : caben === 1
          ? 'Te alcanza para una cosa: elige bien'
          : `Te alcanza para ${caben} cosas como mucho: elige bien`;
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

  /** el cofre de un guardián: tres cosas a la vista, una se queda contigo */
  function botin(q) {
    cofre = q || cofre;
    const R = getRun();
    const b = frame('El cofre del guardián', 'Elige una. Las otras dos vuelven al barro.', false);
    const g = h('div', 'hgp-jar botin', b);
    const antes = R.poder();
    cofre.forEach((o, i) => {
      const [ico, tipo, nombre, texto, extra] =
        o.k === 'rel'
          ? [
              itemIcon(o.id, 'reliquia'),
              'Reliquia',
              REL[o.id][0],
              inHisWords(REL[o.id][1]),
              { rel: 1 },
            ]
          : o.k === 'up'
            ? [
                itemIcon(o.id, 'mejora'),
                'Mejora',
                UPG[o.id].name,
                `${UPG[o.id].desc} Pasas a ${UPG[o.id].now((R.upg[o.id] || 0) + 1)}.`,
                { [o.id]: 1 },
              ]
            : [MONEDA, 'Oro', `${o.n} de oro`, 'Para gastarlo en la próxima tienda.', null];
      const mas = extra ? R.poder(extra) - antes : 0;
      const a = h(
        'article',
        `k-${o.k}`,
        g,
        `<div class="nic">${ico}</div><small>${tipo}</small><h3>${nombre}</h3><p>${texto}</p>${mas > 0 ? `<em class="mas">+${mas} poder</em>` : ''}`,
      );
      B(
        a,
        'Quedármelo',
        () => {
          close();
          R.abreCofre(i);
        },
        'buy',
      );
    });
  }

  /** La mesa larga: lo que queda entre partidas, y los juramentos */
  function mesa() {
    const R = getRun();
    const M = R.memo;
    const jurar = M.has('juramentos');
    const b = frame(
      'La mesa larga',
      'Lo que vences deja un recuerdo. Aquí se sirve, y ya no se pierde.',
      false,
    );
    b.classList.add('mesa');
    B(box.querySelector('header'), `<kbd>${keyLabel('Esc', 'B')}</kbd> Volver`, close, 'hgp-x');
    h('p', 'hgp-rec', b, `<b>${M.n}</b><span>${M.n === 1 ? 'recuerdo' : 'recuerdos'}</span>`);
    const filas = h('div', 'hgp-filas', b);

    for (const row of ROWS) {
      const col = h('section', '', filas, `<h3>${row}</h3>`);

      for (const q of BOWLS.filter((o) => o.row === row)) {
        const full = M.has(q.id);
        const turno = M.next(row) === q;
        const falta = q.cost - M.n;
        const c = B(
          col,
          `<i></i><span><b>${q.name}</b><small>${q.tip}</small></span><em>${full ? 'Lleno' : !turno ? 'Antes, el de arriba' : falta > 0 ? `Te faltan ${falta}` : `Llenar: ${q.cost}`}</em>`,
          () => {
            R.llena(q.id);
            redibuja(mesa);
          },
          `cuenco${full ? ' lleno' : turno ? ' turno' : ''}`,
          full || !turno || falta > 0,
        );
        c.ariaLabel = `${q.name}. ${q.tip}. ${full ? 'Lleno' : `Cuesta ${q.cost}`}`;
      }
    }

    if (jurar) {
      const mas = Math.round((bonusOf(R.jura) - 1) * 100);
      const s = h(
        'section',
        'hgp-jura',
        b,
        `<h3>Juramentos</h3><p>${mas ? `Con lo jurado ganas un ${mas} % más de recuerdos.` : 'Cada uno hace esta partida más dura y te da más recuerdos.'} Se fijan al cruzar la reja.</p>`,
      );
      const g = h('div', '', s);

      for (const [id, o] of Object.entries(OATHS)) {
        const on = R.jura.includes(id);
        B(
          g,
          `<b>${o.name}</b><small>${o.tip}</small><em>+${o.more * 100} %</em>`,
          () => {
            R.jurar(id);
            redibuja(mesa);
          },
          on ? 'on' : '',
        ).ariaPressed = String(on);
      }
    }
  }

  let cofre = null;

  function map() {
    const R = getRun();
    const c = getCls();
    const b = frame(
      'Las horas rotas',
      `${R.kills} ${R.kills === 1 ? 'baja' : 'bajas'} · ${R.deaths} ${R.deaths === 1 ? 'muerte' : 'muertes'}`,
    );
    b.classList.add('mapa');
    const nota = MARGEN[c]?.[R.id];
    h('div', 'hgp-map', b, drawRoute(R, nota && [nota, `${labelOf(c)[1]}, al margen`]));
    const lado = h('div', 'hgp-lado', b);
    h(
      'div',
      'hgp-yo',
      lado,
      `<i><img src="${RETRATOS}${faceId(c)}_${R.cara}.webp" alt=""></i><div><h3>${labelOf(c)[1]}</h3><p>${labelOf(c)[0]} · nivel ${R.lvl}</p><p class="pod">Poder <b>${R.poder()}</b>${R.pide ? ` · la sala pide ${R.pide}` : ''}</p></div>`,
    );

    const van = GEAR_ORDER.filter((s) => R.puesto[s] !== undefined).length;
    B(
      lado,
      `${itemIcon('torso', 'ropa')}<b>Equipo y baúl</b><small>${van} de 6 piezas puestas</small><kbd class="tc">I</kbd>`,
      () => open('i'),
      'hgp-aequipo',
    );

    const L = Object.keys(R.rel || {});
    const gente = (t, G) =>
      G.length ? `<p><b>${t}</b> ${G.map((i) => QUIEN[i]).join(', ')}</p>` : '';
    const piedras = Object.values(R.piedras);

    const trato = R.encargo && ERRANDS[R.encargo.id];
    const pesa = ROOMS[R.id].act === 2;

    if (L.length || R.vinc.length || R.bebi.length || piedras.length || trato || pesa) {
      h(
        'div',
        'hgp-lleva',
        lado,
        `<h3>Llevas</h3>${pesa ? `<p><b>Tu corazón pesa ${R.carga}.</b> ${R.carga ? 'Cuanto más pese, más fuerte llega Vharos. Los marcados sueltan plumas que lo alivian' : 'La balanza está de tu lado'}</p>` : ''}${trato ? `<p><b>Encargo: ${trato.name}</b> (${R.estadoEncargo()}). ${trato.tip}</p>` : ''}${L.map((i) => `<p class="re">${itemIcon(i, 'reliquia')}<span><b>${REL[i][0]}</b> ${inHisWords(REL[i][1])}</span></p>`).join('')}${gente('Te recuerdan:', R.vinc)}${gente('Te han olvidado:', R.bebi)}${piedras.length ? `<p><b>Piedras de Ebbe:</b> ${piedras.join(', ')}</p>` : ''}`,
      );
    }

    if (R.active) {
      twice(
        B(lado, R.dev ? 'Volver a Desarrollo' : 'Salir al menú principal', () => {}, 'quit'),
        R.dev ? '¿Volver? Esta prueba no se guarda.' : '¿Salir? El avance queda en la última sala.',
        () => {
          close();
          onQuit();
        },
      );
    }
  }

  /** lo que se lleva puesto y todo lo comprado */
  function equipo() {
    const R = getRun();
    const c = getCls();
    const b = frame('Equipo', '');
    paintEquipment(b, {
      h,
      B,
      R,
      P: getPlayer(),
      c,
      EL,
      REL,
      UPG,
      svg,
      hex,
      cap,
      inHisWords,
      again: () => redibuja(equipo),
    });
  }

  /** el taller del modo desarrollo: nivel, dones, equipo y ayudas sin pasar por el juego */
  function taller() {
    const R = getRun();
    const T = R.taller;
    const c = getCls();
    const campo = R.dev.kind === 'campo';
    const b = frame('Taller', 'Solo existe en Desarrollo. Tu partida guardada no cambia.');
    b.classList.add('taller');

    const grupo = (t, nota) => {
      const s = h('section', '', b, `<h3>${t}</h3>${nota ? `<p>${nota}</p>` : ''}`);
      return h('div', '', s);
    };

    const P = (p, txt, fn, cl = '', off = false) =>
      B(
        p,
        txt,
        () => {
          fn();
          redibuja(taller);
        },
        cl,
        off,
      );

    const nv = grupo('Nivel');
    nv.className = 'nivel';
    P(nv, '−', () => T.level(R.lvl - 1), 'paso', R.lvl <= 1).ariaLabel = 'Bajar un nivel';
    h('strong', '', nv, String(R.lvl));
    P(nv, '+', () => T.level(R.lvl + 1), 'paso', R.lvl >= MAX_LEVEL).ariaLabel = 'Subir un nivel';

    for (const n of [1, 4, 8, 12, 16, MAX_LEVEL]) {
      P(nv, String(n), () => T.level(n), R.lvl === n ? 'on' : '').ariaLabel = `Nivel ${n}`;
    }

    const ramas = [OFICIO, ...slotsOf(c)];
    const puestos = ramas.reduce((n, s) => n + gastado(R.vup, s), 0);
    const caben = ramas.reduce((n, s) => n + cabenEn(s), 0);
    const d = grupo(
      'Dones',
      `${puestos} de ${caben} puestos${campo ? '. Aquí nunca se acaban' : ` · ${R.pts} por repartir`}`,
    );
    P(d, 'Encender todos', T.allGifts, '', puestos >= caben);
    P(d, 'Quitar todos', T.noGifts, '', !puestos);
    P(
      d,
      'Aprender todas las habilidades',
      T.skills,
      '',
      slotsOf(c).every((s) => R.owned[s]),
    );
    B(d, 'Repartirlos a mano', () => open('t'), 'va');

    const e = grupo('Trajes', 'Al elegir uno te lo pones completo.');
    SETS[c].forEach((s, n) => {
      const lleno = R.armario[n].length === GEAR_ORDER.length;
      P(
        e,
        `${svg(s.el, EL)}<b>${s.name}</b><small>${R.armario[n].length}/6</small>`,
        () => T.outfit(n),
        lleno && R.conj === n ? 'on' : '',
      );
    });

    const lleno = R.upg.filo >= 5 && R.upg.malla >= 5;
    const rels = Object.keys(R.rel || {}).length;
    const m = grupo('Mejoras y reliquias', `Poder ${R.poder()} · ${R.gold} de oro`);
    P(m, 'Mejoras al máximo', () => T.upgrades(true), '', lleno);
    P(m, 'Sin mejoras', () => T.upgrades(false), '', !R.upg.filo && !R.upg.malla);
    P(m, 'Todas las reliquias', () => T.relics(true), '', rels >= Object.keys(REL).length);
    P(m, 'Sin reliquias', () => T.relics(false), '', !rels);

    if (campo) {
      B(m, 'Comprar al usurero', () => open('x'), 'va');
    } else {
      P(m, '+500 de oro', () => T.gold(500));
    }

    const { steps } = T;

    if (steps.length) {
      const j = grupo('Jefe', 'El combate vuelve a empezar en el punto que elijas.');

      for (const { n, name } of steps) {
        B(j, name, () => {
          close();
          T.fight(n);
        });
      }
    }

    const a = grupo('Ayudas', 'Se apagan solas al salir.');

    for (const [k, t] of [
      ['godMode', 'Invencible'],
      ['noCooldown', 'Sin recargas'],
      ['enemyAI', 'Enemigos despiertos'],
    ]) {
      P(a, t, () => cheats.flip(k), cheats.has(k) ? 'on' : '').ariaPressed = String(cheats.has(k));
    }

    if (campo) {
      // el banco (Tab) los tiene todos; estos se alcanzan también con el control
      const q = grupo('Enemigos', 'Con Tab eliges cualquiera, también los jefes.');

      for (const [t, type, n] of [
        ['Tres draugr', 'melee', 3],
        ['Berserker', 'berserker', 1],
        ['Coloso', 'brute', 1],
        ['Jarl del Túmulo', 'jarl', 1],
        ['Horda y su jefe', 'oleada', 1],
        ['Seguidores de Ra', 'ra', 3],
        ['Ahogados', 'ahogado', 3],
        ['Druida de tejo', 'druida', 1],
        ['Fuegos fatuos', 'fatuo', 3],
        ['Sabuesos de Arawn', 'sabueso', 2],
        ['Gorros Rojos', 'gorro', 2],
        ['Banshee', 'banshee', 1],
      ]) {
        B(q, t, () => {
          cheats.spawn(type, n);
          close();
        });
      }

      B(q, 'Quitar todos', () => {
        cheats.clear();
        close();
      });
    } else if (R.dev.kind === 'fase' && (ROOMS[R.id]?.act ?? 1) < 3) {
      B(
        a,
        `Pasar a la fase ${(ROOMS[R.id]?.act ?? 1) + 1}`,
        () => {
          close();
          T.nextPhase();
        },
        'va',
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
        h('aside', '', a, `${m}<b>${labelOf(getCls())[1]}, al margen</b>`);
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

  function victory(R, perdida) {
    mode = 'fin';
    box.hidden = false;
    box.className = 'hgp-box fin';
    const c = getCls();
    const solo = R.dev?.kind === 'jefe' && R.dev;
    const b = frame(
      perdida
        ? 'La última vela'
        : solo
          ? `${solo.name} ha caído`
          : R.trialOn
            ? 'Anomalía duerme'
            : 'Dos',
      perdida
        ? `Se apaga en ${ROOMS[R.id].name}. ${
            R.quedan
              ? `${Math.round(R.quedan)} recuerdos se quedan allí: El Sin Nombre los guarda con tu cara. Vuelve por ellos.`
              : 'Lo que venciste se queda contigo.'
          }`
        : solo
          ? `${labelOf(c)[1]}, nivel ${R.lvl}`
          : R.trialOn
            ? 'Tiene los ojos apretados, como quien hace trampas al dormirse.'
            : EPILOGO[c],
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
        ...(R.recuerdos ? [['Recuerdos ganados', Math.round(R.recuerdos)]] : []),
      ]
        .map(([a, v]) => `<div><dt>${a}</dt><dd>${v}</dd></div>`)
        .join(''),
    );

    if (!R.trialOn && !perdida) {
      h(
        'p',
        'hgp-mem',
        b,
        `${R.bebi.length ? lista(R.bebi) + (R.bebi.length > 1 ? ' pasaron a tu lado y te saludaron con la cabeza, como a cualquiera.' : ' pasó a tu lado y te saludó con la cabeza, como a cualquiera.') : ''} ${R.vinc.length ? lista(R.vinc) + (R.vinc.length > 1 ? ' te esperaban junto al fuego. Te habían guardado sitio.' : ' te esperaba junto al fuego. Te había guardado sitio.') : ''} ${R.nueve ? 'Ebbe contó hasta nueve. Le salió la cuenta.' : ''}`,
      );
    }

    const w = h('div', 'hgp-fb', b);

    if (R.id === 'juicio' && !solo && !R.trialOn && !perdida) {
      B(
        w,
        'Seguir hacia Annwn',
        () => {
          close();
          R.aAnnwn();
        },
        'va',
      );
    }

    if (solo) {
      B(w, 'Pelear otra vez', () => {
        close();
        R.develop(c, solo);
      });
    }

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
      R.dev ? 'Volver a Desarrollo' : 'Volver al menú principal',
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
    if (m !== 'i') {
      closeDressingRoom();
    }

    mode = m;
    box.className = m === 'i' ? 'hgp-box vestidor' : 'hgp-box';
    box.hidden = false;
    ({
      i: equipo,
      t: talents,
      x: shop,
      m: map,
      h: cronica,
      j: frasco,
      c: botin,
      y: taller,
      l: mesa,
    })[m]();

    if (conControl() || m === 'j' || m === 'c') {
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
    equipment: () => open('i'),
    shop: () => open('x'),
    map: () => open('m'),
    workshop: () => open('y'),
    mesa: () => open('l'),
    cronica: () => open('h'),
    libro,
    victory,
    frasco: (q) => {
      jar = q;
      open('j');
    },
    botin(q) {
      cofre = q;
      open('c');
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

      if (mode === 'j' || mode === 'c') {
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

        // la letra de otra pestaña lleva directo a ella
        const otra =
          !/^(c|j|l|fin)$/.test(mode) &&
          TABS().find(([id, , k]) => id !== mode && e.code === 'Key' + k);

        if (otra) {
          open(otra[0]);
          sfx('ui_click');
          return true;
        }

        if (
          e.code === 'Escape' ||
          (mode === 't' && e.code === 'KeyT') ||
          (mode === 'x' && e.code === 'KeyX') ||
          (mode === 'm' && e.code === 'KeyM') ||
          (mode === 'i' && e.code === 'KeyI') ||
          (mode === 'h' && e.code === 'KeyH') ||
          (mode === 'y' && e.code === 'KeyY')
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

      if (e.code === 'KeyI') {
        open('i');
        return true;
      }

      if (R.dev && e.code === 'KeyY') {
        open('y');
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
      document.documentElement.classList.toggle('hg-campo', d?.dev === 'campo');

      if (!d) {
        last = '';
        return;
      }

      const s = JSON.stringify(d);

      if (s === last) {
        return;
      }

      last = s;
      hudEl.innerHTML = `<div class="re"><p class="oro"><svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="8.5"/><path d="M10 4.5l3.4 5.5-3.4 5.5L6.6 10z"/></svg><b>${d.gold}</b></p></div><div class="pot" aria-label="Pociones"><kbd>${keyLabel('1')}</kbd>${'<i class="on"></i>'.repeat(d.pot)}${'<i></i>'.repeat(Math.max(0, d.potMax - d.pot))}${`<span class="inst${d.inst ? ' on' : ''}" title="Instantes guardados"><kbd>${keyLabel('B')}</kbd>${'<u class="on"></u>'.repeat(d.inst || 0)}${'<u></u>'.repeat(3 - (d.inst || 0))}</span>`}${d.amigo ? `<span class="amigo" title="Espera tu llamada"><kbd>${keyLabel('N')}</kbd>${d.amigo}</span>` : ''}${d.barro === null || d.barro === undefined ? '' : `<span class="lodo n${d.barro}" title="Cuánto barro cargas"><i></i><i></i>${['Ligero', 'Cargado', 'Hundido'][d.barro]}</span>`}${d.carga === null || d.carga === undefined ? '' : `<span class="peso${d.carga ? ' on' : ''}" title="Peso de tu corazón"><svg viewBox="0 0 24 24"><path d="M12 3v17M7 21h10M4 7h16M4 7l-3 7h6zM20 7l-3 7h6z"/></svg>${d.carga}</span>`}</div>`;
      goalEl.innerHTML = `<small>${d.room || ''}</small><b></b>`;
      goalEl.lastChild.textContent = d.goal;

      if (d.encargo) {
        h('em', 'enc', goalEl, `${d.encargo[0]}: ${d.encargo[1]}`);
      }
    },
  };
}
