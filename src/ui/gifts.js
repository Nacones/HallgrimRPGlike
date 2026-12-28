// Panel de los dones: cada habilidad es una vidriera rota y cada don entregado enciende uno de sus vidrios. La primera ventana es el oficio del campeón.
import { duosWith } from '../combat/duo-rules.js';
import { both, glyph, keyLabel } from './glyphs.js';
import { twice } from './twice.js';
import { skillDesc, skillName } from '../combat/skill-names.js';
import {
  MAESTRIA,
  NIVEL_TERCERO,
  OFICIO,
  PASO,
  REMATE,
  cabenEn,
  gastado,
  nudosDe,
  oficioDe,
  pideDe,
  topeDe,
  traba,
} from '../combat/talent-tree.js';

const CLIC = both('Clic', glyph('A'));
const isVariant = (node) => Number(node) === 1 || Number(node) === 2;
const pct = (x) => Math.round(x * 100);
const RETRATOS = `${import.meta.env?.BASE_URL ?? './'}retratos/`;
/** luz de la ventana del oficio */
const ORO = '#d9a860';

const POS = {
  s: [50, 13],
  1: [22, 42],
  2: [78, 42],
  el: [50, 53],
  p: [22, 68],
  r: [78, 68],
  m: [50, 87],
};
const POS_OFICIO = {
  s: [50, 14],
  v: [24, 42],
  b: [76, 42],
  a: [24, 65],
  c: [76, 65],
  m: [50, 87],
};
const LIN_OFICIO = [
  ['s', 'v'],
  ['s', 'b'],
  ['v', 'a'],
  ['b', 'c'],
  ['a', 'm'],
  ['c', 'm'],
];
const LIN = [
  ['s', 1],
  ['s', 2],
  ['s', 'el'],
  [1, 'p'],
  [2, 'r'],
  ['el', 'm'],
  ['p', 'm'],
  ['r', 'm'],
];
const IC = {
  p: 'M4 20L15 5l4-2-1 5L8 20l-2 1zM3 15l6 6-2 2-6-6z',
  r: 'M12 2a10 10 0 1 0 10 10h-3a7 7 0 1 1-7-7zM11 6h2v5l5 3-1 2-6-4zM14 2l8 1-3 7z',
  v: 'M12 22C3 15 1 10 3 6c2-4 7-4 9 0 2-4 7-4 9 0 2 4 0 9-9 16z',
  b: 'M3 21l3-7L17 3l4-1-1 4L9 17l-6 4zM14 14l7 7-2 1-7-6z',
  a: 'M2 8h11a3 3 0 1 0-3-3H8a5 5 0 1 1 5 5H2zM2 12h16a4 4 0 1 1-4 4h2a2 2 0 1 0 2-2H2zM2 17h9v2H2z',
  c: 'M12 1l3 7 7 1-5 5 2 8-7-4-7 4 2-8-5-5 7-1zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  m: 'M12 0l3 8 9 1-7 5 3 10-8-6-8 6 3-10-7-5 9-1z',
};

const ic = (d) => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`;

/** la definitiva de Osvald: media luna y medio sol */
const PUERTA = ic(
  'M11 2A10 10 0 0 0 11 22V18.500A6.500 6.500 0 0 1 11 5.500zM13 6.500A5.500 5.500 0 0 1 13 17.500zM14 1l2 .5-1 3.500-1-.2zM20.500 5l1.300 1.700-3 2-.8-1zM23.500 11v2h-3.500v-2zM21.800 17.300 20.500 19l-2.500-2.700.8-1zM16 22.500l-2 .5v-3.800l1-.2z',
);

/** sigilo propio de cada variante, sacado de su nombre */
export function sigilo(n) {
  let h = 7;

  for (const c of n) {
    h = (h * 31 + c.charCodeAt(0)) % 2147483647;
  }

  const r = () => (h = (h * 16807) % 2147483647) / 2147483647;
  const g = () => 2 + Math.round(r() * 4) * 2;
  let d = `M12 ${g() - 1}V${23 - g() / 2}`;

  for (let i = 0; i < 3; i++) {
    const x = 3 + r() * 5;
    const y1 = 2 + r() * 18;
    const y2 = 2 + r() * 18;
    const m = (y) => y.toFixed(1);
    d += `M12 ${m(y1)}L${m(x)} ${m(y2)}M12 ${m(y1)}L${m(24 - x)} ${m(y2)}`;

    if (r() < 0.5) {
      const y3 = Math.min(22, Math.max(2, y2 + (r() < 0.5 ? -5 : 5)));
      d += `M${m(x)} ${m(y2)}V${m(y3)}M${m(24 - x)} ${m(y2)}V${m(y3)}`;
    }
  }

  return `<svg viewBox="0 0 24 24" class="sg"><path d="${d}"/></svg>`;
}

/** los vidrios de una ventana: tantos como dones caben en ella, siempre con el mismo corte */
function vidrios(semilla, total) {
  let h = 11;

  for (const c of semilla) {
    h = (h * 33 + c.charCodeAt(0)) % 2147483647;
  }

  const rnd = () => (h = (h * 16807) % 2147483647) / 2147483647 - 0.5;
  const filas = Math.ceil(total / 2);
  const borde = [];

  for (let i = 0; i <= filas; i++) {
    const y = (i / filas) * 100;
    const fijo = i === 0 || i === filas;
    borde.push([
      [0, fijo ? y : y + rnd() * 9],
      [50 + (fijo ? rnd() * 6 : rnd() * 30), fijo ? y : y + rnd() * 9],
      [100, fijo ? y : y + rnd() * 9],
    ]);
  }

  const L = [];

  for (let i = 0; i < filas; i++) {
    const [a, b] = [borde[i], borde[i + 1]];

    if (L.length === total - 1) {
      L.push([a[0], a[1], a[2], b[2], b[1], b[0]]);
      break;
    }

    L.push([a[0], a[1], b[1], b[0]], [a[1], a[2], b[2], b[1]]);
  }

  return L.map((p) => p.map((q) => q.map((n) => n.toFixed(1)).join(' ')).join(','));
}

/** pinta el árbol dentro de box. o: { R, TAL, SKILLS, ELS, SLOTS, EL, key, cls, nombre, emblema, svg, hex, sfx, refresh, volver, tabs } */
export function pintarArbol(box, o) {
  const { R, TAL, SKILLS, ELS, SLOTS, EL, key, cls: c, svg, hex } = o;

  const h = (t, k, p, x) => {
    const e = document.createElement(t);

    if (k) {
      e.className = k;
    }

    if (x != null) {
      e.innerHTML = x;
    }

    p?.append(e);
    return e;
  };

  const act = R.active;
  /** nombre del don con el elemento que lleva ahora */
  const nom = (s, v = 0) => (s === OFICIO ? 'El oficio' : skillName(SKILLS, c, s, v, TAL[c][s].el));
  const des = (s, v = 0) => skillDesc(SKILLS, c, s, v, TAL[c][s].el, EL[TAL[c][s].el].label);
  const U = () => R.puntos(c);
  let abierto = null;
  let foco = null;
  const w = h('div', 'hgp-win tl', box);
  const hd = h('header', '', w);
  o.tabs(hd);
  const tt = h('div', 'hgp-tt', hd, `<h2>Dones de ${o.nombre}</h2><p></p>`);
  const body = h('div', 'tl-b', w);
  const foot = h('footer', '', w);
  const fi = h('div', 'tl-f', box);
  fi.hidden = true;
  const VENTANAS = [OFICIO, ...SLOTS];
  const rank = (s, k) => +U()[s + k] || 0;
  const tope = topeDe;
  const cerrada = (s) => s !== OFICIO && R.locked(c, s);
  const nivel = () => (act ? R.lvl : undefined);
  const color = (s) => (s === OFICIO ? ORO : hex(EL[TAL[c][s].el].color));

  const estado = (s, k) => {
    if (cerrada(s)) {
      return 'no';
    }

    if (k === 's') {
      return 'si';
    }

    const n = rank(s, k);
    const t = traba(U(), s, k, nivel());

    if (t === 'tope') {
      return 'max';
    }

    return n ? 'si' : t ? 'no' : !act || R.pts > 0 ? 'pu' : 'sp';
  };

  const infoOficio = (k) => {
    const n = rank(OFICIO, k);

    if (k === 's') {
      return `<b>El oficio de ${o.nombre}</b><p>Lo que sabe hacer sin ningún don: aguantar, pegar y no caer. Sirve con cualquier habilidad.</p>`;
    }

    const [name, text] = oficioDe(c, k);
    return `<b>${name}</b>${k === 'm' ? '<small>Remate del oficio</small>' : ''}<i>Rango ${n} de ${tope(k)}</i><p>${text(n || 1)}</p>${n && n < tope(k) ? `<p class="nx">Siguiente rango: ${text(n + 1)}</p>` : ''}${pie(OFICIO, k)}`;
  };

  /** por qué no se puede, o qué hace cada botón */
  const pie = (s, k, uso = '') => {
    const n = rank(s, k);
    const t = k === 's' ? '' : traba(U(), s, k, nivel());
    const pelea = R.inCombat();
    let falta = '';

    if (cerrada(s)) {
      falta = `La vende el usurero por ${SKILLS[c][s].cost} de oro.`;
    } else if (t === 'nivel') {
      falta = `El tercer rango pide nivel ${NIVEL_TERCERO}.`;
    } else if (t === 'rama') {
      falta =
        pideDe(s, k) > 1
          ? `Pide ${pideDe(s, k)} dones en esta ventana (llevas ${gastado(U(), s)}).`
          : s === OFICIO
            ? 'Pide otro don del oficio antes.'
            : 'Pide una variante o la infusión de esta ventana.';
    } else if (k !== 's' && t !== 'tope' && act && !R.pts) {
      falta = 'No te quedan dones por repartir.';
    }

    return `${falta ? `<p class="no">${falta}</p>` : ''}${!falta && !pelea && k !== 's' && n < tope(k) ? `<p class="ok">${CLIC}: entregar un don</p>` : ''}${uso && !pelea ? `<p class="us">${uso}</p>` : ''}${n && k !== 's' && !pelea ? `<p class="us">${both('Clic derecho', glyph('X'))}: recuperar el don</p>` : ''}`;
  };

  const info = (s, k) => {
    if (s === OFICIO) {
      return infoOficio(k);
    }

    const S = SKILLS[c][s];
    const t = TAL[c][s];
    const n = rank(s, k);
    const cd = (x) => (S.cd * (1 - PASO.r * x)).toFixed(1).replace('.0', '').replace('.', ',');
    let T;
    let d;
    let sub = '';
    let next = '';
    let uso = '';

    if (k === 's') {
      T = nom(s);
      d = `${des(s)}${duosWith(c, s)
        .map(
          ([a, b, n, q]) =>
            `<br><b>Dúo ${n}.</b> ${a === s ? `Úsala justo antes de ${nom(b)}` : `Úsala justo después de ${nom(a)}`}: ${q[0].toLowerCase()}${q.slice(1)}.`,
        )
        .join('')}`;
      sub = `${keyLabel(key(s))} · ${S.ult ? 'definitiva' : `${S.vigil ? `${S.vigil / 10} velas · ` : ''}recarga ${cd(rank(s, 'r'))} latidos`}`;
      uso = t.v ? `${CLIC}: volver a la forma original` : 'Forma original activa';
    } else if (isVariant(k)) {
      T = nom(s, Number(k));
      d = des(s, Number(k));
      sub = `Variante de ${nom(s)}`;
      next = `Con las dos aprendidas, un ${pct(MAESTRIA)} % más de daño.`;
      uso = n
        ? t.v === Number(k)
          ? `Activa. ${CLIC}: volver a la original`
          : `${CLIC}: usar esta variante`
        : '';
    } else if (S.nodes?.[k]) {
      const [t0, d0] = S.nodes[k];
      const say = (x) => (typeof d0 === 'function' ? d0(x) : d0);
      T = t0;
      d = say(n || 1);
      sub = k === 'm' ? 'Remate de la rama' : '';

      if (n && n < tope(k)) {
        next = `Siguiente rango: ${say(n + 1)}`;
      }
    } else if (k === 'el') {
      T = 'Infusión';
      d = `Cambia el elemento de ${nom(s)} por cualquiera de los seis.`;
      sub = `Ahora: ${EL[t.el].label}`;
      uso = n ? `${CLIC}: elegir elemento` : '';
    } else if (k === 'p') {
      T = 'Filo';
      d = `${nom(s)} hace un ${pct(PASO.p * (n || 1))} % más de daño.`;

      if (n && n < 3) {
        next = `Siguiente rango: ${pct(PASO.p * (n + 1))} % más de daño.`;
      }
    } else if (k === 'r') {
      T = 'Cuerda';
      d = `${nom(s)} se recarga un ${pct(PASO.r * (n || 1))} % antes (${cd(n || 1)} latidos).`;

      if (n && n < 3) {
        next = `Siguiente rango: ${pct(PASO.r * (n + 1))} % antes (${cd(n + 1)} latidos).`;
      }
    } else {
      [T, d] = REMATE[s];
      sub = 'Remate de la rama';
    }

    return `<b>${T}</b>${sub ? `<small>${sub}</small>` : ''}${k !== 's' ? `<i>Rango ${n} de ${tope(k)}</i>` : ''}<p>${d}</p>${next ? `<p class="nx">${next}</p>` : ''}${pie(s, k, uso)}`;
  };

  const ficha = (b, s, k) => {
    if (abierto) {
      return;
    }

    fi.hidden = false;
    fi.style.setProperty('--el', color(s));
    fi.innerHTML = info(s, k);
    // junto a la columna, para no tapar los otros nudos de la rama
    const r = b.getBoundingClientRect();
    const rama = b.closest('.tl-r').getBoundingClientRect();
    const f = fi.getBoundingClientRect();
    const der = rama.right + 8 + f.width < innerWidth - 8;
    fi.style.left = (der ? rama.right + 8 : rama.left - 8 - f.width) + 'px';
    fi.style.top =
      Math.max(8, Math.min(innerHeight - f.height - 8, r.top + r.height / 2 - f.height / 2)) + 'px';
  };

  function usar(s, k) {
    const t = TAL[c][s];
    const e = estado(s, k);

    if (R.inCombat()) {
      return o.sfx('ui_click');
    }

    let ok = false;

    if (s === OFICIO) {
      ok = k !== 's' && R.aprender(c, s, k);
    } else if (k === 's') {
      if (t.v) {
        t.v = 0;
        ok = true;
      }
    } else if (e === 'no' || e === 'sp') {
      ok = false;
    } else if (isVariant(k)) {
      if (rank(s, k)) {
        t.v = t.v === Number(k) ? 0 : +k;
        ok = true;
      } else if (R.aprender(c, s, k)) {
        t.v = +k;
        ok = true;
      }
    } else if (k === 'el' && !SKILLS[c][s].nodes) {
      if (rank(s, k)) {
        abierto = abierto === s ? null : s;
        ok = true;
      } else if (R.aprender(c, s, k)) {
        abierto = s;
        ok = true;
      }
    } else {
      ok = R.aprender(c, s, k);
    }

    o.sfx(ok ? 'rune' : 'ui_click');

    if (ok) {
      R.guardar?.();
      o.refresh();
      pinta();
    }
  }

  function devolver(s, k) {
    if (k === 's' || R.inCombat() || !rank(s, k)) {
      return;
    }

    const t = TAL[c][s];

    if (!R.devolver(c, s, k)) {
      return o.sfx('ui_click');
    }

    if (t && t.v === Number(k)) {
      t.v = 0;
    }

    if (k === 'el') {
      t.el = s;
      abierto = null;
    }

    o.sfx('ui_click');
    R.guardar?.();
    o.refresh();
    pinta();
  }

  function pinta() {
    const fight = R.inCombat();
    const sp = VENTANAS.reduce((a, s) => a + gastado(U(), s), 0);
    tt.lastChild.innerHTML = act
      ? fight
        ? '<em>En combate no se puede cambiar nada.</em>'
        : 'Cada don lo pagó alguien que te quiso. Fuera de combate puedes repartirlos de otra forma.'
      : 'Sala de pruebas: los dones no se acaban.';
    body.textContent = '';
    body.classList.toggle('pelea', fight);

    for (const s of VENTANAS) {
      const of = s === OFICIO;
      const S = of ? {} : SKILLS[c][s];
      const t = of ? {} : TAL[c][s];
      const lock = cerrada(s);
      const luz = gastado(U(), s);
      const caben = cabenEn(s);
      const pos = of ? POS_OFICIO : POS;
      const col = h('section', 'tl-r' + (lock ? ' lock' : '') + (of ? ' ofi' : ''), body);
      col.style.setProperty('--el', color(s));
      const cv = h('div', 'tl-c', col);
      const cristal = `<svg class="tl-v" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${vidrios(
        c + s,
        caben,
      )
        .map((p, i) => `<polygon class="${i < luz ? 'on' : ''} v${i % 3}" points="${p}"/>`)
        .join('')}</svg>`;
      const on = (k) => (k === 's' ? !lock : rank(s, k) > 0);
      cv.innerHTML = `${cristal}<svg class="tl-l" viewBox="0 0 100 100" preserveAspectRatio="none">${(of
        ? LIN_OFICIO
        : LIN
      )
        .map(([a, b]) => {
          const [x1, y1] = pos[a];
          const [x2, y2] = pos[b];
          const mx = (x1 + x2) / 2 + (x1 === x2 ? 2.2 : 0);
          const my = (y1 + y2) / 2 + 1.6;
          return `<path class="${on(a) && on(b) ? 'on' : on(a) && estado(s, b) === 'pu' ? 'pu' : ''}" d="M${x1} ${y1}L${mx - 2} ${my - 3}L${mx + 1.6} ${my}L${x2} ${y2}"/>`;
        })
        .join('')}</svg>`;
      h('h3', '', cv, nom(s, t.v || 0));

      for (const k of ['s', ...nudosDe(s)]) {
        const e = estado(s, k);
        const n = rank(s, k);
        const sel = of ? false : k === 's' ? !t.v && !lock : isVariant(k) && t.v === Number(k);
        const b = h(
          'button',
          `tl-n k-${k === '1' || k === '2' ? 'v' : k} e-${e}${sel ? ' sel' : ''}`,
          cv,
          `<span><u>${of ? (k === 's' ? `<img src="${RETRATOS}${c}_${o.cara()}.webp" alt="">` : ic(IC[k])) : k === 's' || (k === 'el' && !S.nodes) ? (S.ult ? PUERTA : svg(k === 's' ? s : t.el, EL)) : k === 'el' ? svg('luz', EL) : k === '1' || k === '2' ? sigilo(S.v[k - 1][0]) : ic(IC[k])}</u></span>${k === 's' ? (lock ? `<em>${S.cost} de oro</em>` : '') : `<i>${n}/${tope(k)}</i>`}`,
        );
        b.type = 'button';
        b.dataset.k = s + k;
        b.style.left = pos[k][0] + '%';
        b.style.top = pos[k][1] + '%';
        const nm =
          of && k !== 's'
            ? oficioDe(c, k)[0]
            : k === 's'
              ? nom(s)
              : k === '1' || k === '2'
                ? nom(s, Number(k))
                : S.nodes?.[k]
                  ? S.nodes[k][0]
                  : k === 'el'
                    ? 'Infusión'
                    : k === 'p'
                      ? 'Filo'
                      : k === 'r'
                        ? 'Cuerda'
                        : REMATE[s][0];
        b.setAttribute('aria-label', `${nm}${k === 's' ? '' : `, rango ${n} de ${tope(k)}`}`);

        if (k !== 's') {
          h('small', '', b, nm);
        }

        b.onclick = () => {
          foco = s + k;
          usar(s, k);
        };

        b.oncontextmenu = (ev) => {
          ev.preventDefault();
          foco = s + k;
          devolver(s, k);
        };

        b.onmouseenter = b.onfocus = () => ficha(b, s, k);

        b.onmouseleave = b.onblur = () => {
          fi.hidden = true;
        };
      }

      if (abierto === s && !fight) {
        const m = h('div', 'tl-e', cv);

        for (const x of ELS) {
          const b = h('button', t.el === x ? 'on' : '', m, svg(x, EL));
          b.type = 'button';
          b.title = EL[x].label;
          b.setAttribute('aria-label', EL[x].label);

          b.onclick = () => {
            t.el = x;
            abierto = null;
            foco = s + 'el';
            o.sfx('rune');
            R.guardar?.();
            o.refresh();
            pinta();
          };
        }
      }

      h('p', 'tl-g', col, lock ? 'La vende el usurero' : `<b>${luz}</b> de ${caben}`);
    }

    foot.innerHTML = `<div class="tl-p${act && R.pts ? ' hay' : ''}"><b>${act ? R.pts : '∞'}</b><span>${act ? (R.pts === 1 ? 'don por repartir' : 'dones por repartir') : 'dones sin cuenta'}<small>${sp} ${sp === 1 ? 'entregado' : 'entregados'}</small></span></div><p class="tl-k"><span><i class="pu"></i>Disponible</span><span><i class="si"></i>Aprendido</span><span><i class="no"></i>Cerrado</span></p>`;
    const r = h('button', 'tl-x', foot, 'Olvidar los dones');
    r.type = 'button';
    r.disabled = !sp || fight;

    twice(r, '¿Olvidar todos los dones?', () => {
      R.reiniciar(c);

      for (const s of ELS) {
        TAL[c][s] = { v: 0, el: s };
      }

      abierto = null;
      foco = null;
      o.sfx('rune');
      R.guardar?.();
      o.refresh();
      pinta();
    });

    if (foco) {
      const b = body.querySelector(`[data-k="${foco}"]`);
      b?.focus({ preventScroll: true });
    }

    if (abierto) {
      body.querySelector('.tl-e .on')?.focus({ preventScroll: true });
      fi.hidden = true;
    }
  }

  pinta();
}
