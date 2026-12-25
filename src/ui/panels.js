// Paneles de la mazmorra: talentos (T), tienda (X), mapa (M), estado de la partida, avisos, fundido y victoria. El juego se pausa con un panel abierto.
import { ECOS } from '../core/config.js';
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
import { QUIEN, JARRA } from '../story/dialogues.js';
import { keyLabel } from './glyphs.js';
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
const KEYS = {
  fuego: 'Q',
  hielo: 'E',
  rayo: 'R',
  tierra: 'F',
  sombra: 'C',
  luz: 'V',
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

  const B = (p, html, fn, c = '', off = false) => {
    const b = h('button', c, p, html);
    b.type = 'button';
    b.disabled = off;

    b.onclick = () => {
      fn();
      sfx('ui_click');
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

    return h('div', 'hgp-body', w);
  }

  function talents() {
    box.textContent = '';
    pintarArbol(box, {
      R: getRun(),
      TAL,
      SKILLS,
      ELS,
      EL,
      KEYS,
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

  function shop() {
    const R = getRun();
    const c = getCls();
    const b = frame(
      R.id === 'antesala' ? 'Ebbe, el pastor' : 'El Usurero de Instantes',
      `${dicho(R.id === 'antesala' ? EBBE : USURERO)} Llevas <b class="oro">${R.gold}</b>. Tus pociones se rellenan aquí.`,
    );
    const g = h('div', 'hgp-shop', b);

    const pieza = nextGear(R.ropa);

    if (pieza) {
      const precio = gearPrice(R.ropa);
      const a = h(
        'article',
        'rel',
        g,
        `${itemIcon(pieza, 'ropa')}<h3>${SETS[c][R.conj].pieces[pieza]}</h3><p>${cap(describe(pieceEffect(c, R.conj, pieza)))}</p><small>${GEAR_SLOT[pieza]} · Cambia tu aspecto</small>`,
      );
      B(
        a,
        `${precio} de oro`,
        () => {
          R.buy('ropa', pieza);
          shop();
        },
        'buy',
        R.gold < precio,
      );
    }

    for (const n of [1, 2]) {
      if (R.conjs.includes(n)) {
        continue;
      }

      const s = SETS[c][n];
      const a = h(
        'article',
        'rel',
        g,
        `${itemIcon('torso', 'conjunto')}<h3>${s.name}</h3><p>Otro atuendo completo con otras ventajas. Con las seis piezas: ${describe(s.full)}.</p><small>Conjunto · Lo sueltan también los jefes</small>`,
      );
      B(
        a,
        `${setPrice(n)} de oro`,
        () => {
          R.buy('conjunto', n);
          shop();
        },
        'buy',
        R.gold < setPrice(n),
      );
    }

    for (const s of ELS) {
      const k = SKILLS[c][s];

      if (k.sig) {
        continue;
      }

      const own = R.owned[s];
      const a = h(
        'article',
        own ? 'own' : '',
        g,
        `${svg(s, EL)}<h3>${k.name}</h3><p>${k.desc}</p><small>Recarga ${k.cd} latidos · <kbd>${keyLabel(KEYS[s])}</kbd></small>`,
      );
      B(
        a,
        own ? 'Aprendida' : `${k.cost} de oro`,
        () => {
          R.buy('skill', s);
          shop();
        },
        'buy',
        own || R.gold < k.cost,
      );
    }

    for (const u in UPG) {
      const U = UPG[u];
      const n = R.upg[u] || 0;
      const a = h(
        'article',
        'up',
        g,
        `${itemIcon(u, 'mejora')}<h3>${U.name}</h3><p>${U.desc}</p><small>Mejora · ${n} de ${U.max}</small>`,
      );
      B(
        a,
        n >= U.max ? 'Al máximo' : `${U.cost(n)} de oro`,
        () => {
          R.buy('up', u);
          shop();
        },
        'buy',
        n >= U.max || R.gold < U.cost(n),
      );
    }

    for (const id of R.oferta || []) {
      const [n, d] = REL[id];
      const own = R.rel[id];
      const p = R.precioRel;
      const a = h(
        'article',
        'up rel',
        g,
        `${itemIcon(id, 'reliquia')}<h3>${n}</h3><p>${d}</p><small>Reliquia</small>`,
      );
      B(
        a,
        own ? 'Es tuya' : `${p} de oro`,
        () => {
          R.buy('rel', id);
          shop();
        },
        'buy',
        own || R.gold < p,
      );
    }

    const np = Object.keys(R.piedras || {}).length;

    if (R.id === 'antesala') {
      const a = h(
        'article',
        'up rel',
        g,
        `${itemIcon('piedras', 'reliquia')}<h3>Las piedras de Ebbe</h3><p>${np ? 'Llevas ' + Object.values(R.piedras).join(', ') + '.' : 'No llevas ninguna. Estaban por el camino, una en cada sala.'} ${np >= 9 ? 'Están todas.' : ''}</p><small>${np} de nueve. Cada una te da 6 de vida; las nueve, algo más</small>`,
      );
      B(
        a,
        R.devueltas ? 'Devueltas' : 'Ponerlas en fila',
        () => {
          R.devuelvePiedras();
          shop();
        },
        'buy',
        !np || R.devueltas,
      );
    }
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
    const [n, d] = REL[jar.rel];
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
    const a = B(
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
    a.focus();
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

      const a = acto === 1 ? r.at : [r.at[0], r.at[1] * 1.9];

      for (const s in r.next) {
        const n = ROOMS[r.next[s]].at;
        const q = acto === 1 ? n : [n[0], n[1] * 1.9];
        const on = R.visited.includes(id) && R.visited.includes(r.next[s]);
        L += `<path d="M${X(a)} ${Y(a)}L${X(q)} ${Y(q)}" stroke="${on ? '#d9cfb8' : '#3a3e46'}" stroke-width="${on ? 3 : 2}" stroke-dasharray="${on ? '' : '4 5'}"/>`;
      }

      const v = R.visited.includes(id);
      const cur = R.id === id;
      const rr = r.boss ? 21 : r.shop ? 13 : 15;
      N += `<g transform="translate(${X(a)} ${Y(a)})" opacity="${v || r.boss ? 1 : 0.62}"><rect x="${-rr}" y="${-rr}" width="${rr * 2}" height="${rr * 2}" transform="rotate(45) scale(.8)" fill="${cur ? '#b79bff' : v ? '#4a3d34' : '#131216'}" stroke="${r.boss ? '#c23a28' : r.shop ? '#e6c49a' : '#857c6c'}" stroke-width="2"/><text x="0" y="${a[0] < 3 || (a[0] === 3 && r.at[1] % 2) ? -30 : 42}" text-anchor="middle" fill="${cur ? '#d3c2ff' : '#cfc6b0'}" font-size="15">${r.name}</text></g>`;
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
          `${itemIcon(['cabeza', 'torso', 'manto'][n], 'conjunto')}<b>${s.name}</b><span>${mio ? cap(describe(s.full)) + ' con las seis piezas' : 'Véncelo a un jefe o cómpralo al usurero'}</span><small>${n === R.conj ? 'Puesto' : mio ? 'Vestir' : 'Sin conseguir'}</small>`,
          () => {
            R.wearSet(n);
            map();
          },
          n === R.conj ? 'on' : '',
        );
        q.disabled = !mio;
      });

      const eq = h('div', 'hgp-equipo', b, '<h3>Piezas</h3>');

      for (const s of GEAR_ORDER) {
        const on = R.ropa.includes(s);
        const q = B(
          eq,
          on
            ? `<small>${GEAR_SLOT[s]}</small><b>${SETS[getCls()][R.conj].pieces[s]}</b><span>${cap(describe(pieceEffect(getCls(), R.conj, s)))}${R.oculta.includes(s) ? ' · oculta' : ''}</span>`
            : `<small>${GEAR_SLOT[s]}</small><b>Sin hallar</b><span>Vence otra sala</span>`,
          () => {
            R.toggleGear(s);
            map();
          },
          on ? (R.oculta.includes(s) ? 'off' : 'on') : '',
        );
        q.disabled = !on;
        q.title = on ? 'Mostrar u ocultar' : '';
      }

      const L = Object.keys(R.rel || {});
      h(
        'div',
        'hgp-lleva',
        b,
        `${L.length ? '<h3>Reliquias</h3>' + L.map((i) => `<p><b>${REL[i][0]}</b> ${REL[i][1]}</p>`).join('') : ''}${R.vinc.length ? `<p><b>Te recuerdan:</b> ${R.vinc.map((i) => QUIEN[i]).join(', ')}</p>` : ''}${R.bebi.length ? `<p><b>Te han olvidado:</b> ${R.bebi.map((i) => QUIEN[i]).join(', ')}</p>` : ''}${Object.keys(R.piedras).length ? `<p><b>Piedras:</b> ${Object.values(R.piedras).join(', ')}</p>` : ''}`,
      );
    }

    if (R.active) {
      B(
        b,
        'Salir al menú principal',
        () => {
          close();
          onQuit();
        },
        'quit',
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

    const q = B(
      w,
      'Volver al menú principal',
      () => {
        close();
        onQuit();
      },
      'quit',
    );
    (w.firstChild || q).focus();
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
  };

  const nav = (a) => {
    const L = [...box.querySelectorAll('button:not(:disabled)')];
    const c = document.activeElement;
    const i = L.indexOf(c);

    if (a === 'ok') {
      c?.click?.();
      return;
    }

    if (a === 'alt') {
      c?.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
      return;
    }

    if (i < 0) {
      L[0]?.focus();
      return;
    }

    const q = c.getBoundingClientRect();
    let best = null;
    let bd = 1e9;

    for (const o of L) {
      if (o === c) {
        continue;
      }

      const p = o.getBoundingClientRect();
      const dx = p.x + p.width / 2 - q.x - q.width / 2;
      const dy = p.y + p.height / 2 - q.y - q.height / 2;
      const m = a === 'left' ? -dx : a === 'right' ? dx : a === 'up' ? -dy : dy;
      const l = a === 'left' || a === 'right' ? Math.abs(dy) : Math.abs(dx);

      if (m > 4 && m + l * 2.2 < bd) {
        bd = m + l * 2.2;
        best = o;
      }
    }

    best?.focus();
    best?.scrollIntoView({ block: 'nearest' });
  };

  return {
    get open() {
      return !!mode;
    },
    close,
    nav,
    /** desplaza lo que haya para leer (stick derecho) */
    scroll(d) {
      (box.querySelector('.lb-p') || box.querySelector('.hgp-body'))?.scrollBy(0, d);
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

        if (mode === 't' && /^(Arrow|Enter$|Space$)/.test(e.code)) {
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
