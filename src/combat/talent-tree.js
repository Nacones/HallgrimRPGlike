// Árbol de talentos: seis ramas (una por habilidad) con nodos, rangos, requisitos y conexiones. Las reglas viven aquí; run/run.js guarda los puntos y skill-commands.js aplica los efectos.
import { both, glyph, keyLabel } from '../ui/glyphs.js';
import { twice } from '../ui/twice.js';
import { skillDesc, skillName } from './skill-names.js';

const CLIC = both('Clic', glyph('A'));
const isVariant = (node) => Number(node) === 1 || Number(node) === 2;

export const RANGO = { p: 3, r: 3 };
export const PASO = { p: 0.06, r: 0.05 };
/** nudo final de cada rama: se activa al usar esa habilidad */
export const REMATE = {
  fuego: ['Rescoldo', 'Después de usarla pegas un 15 % más durante 4 latidos.'],
  hielo: ['Escarcha', 'Al usarla te cubre un escudo del 10 % de tu vida.'],
  rayo: ['Compás', 'Al usarla, tus otras recargas bajan 1,5 latidos.'],
  tierra: ['Raíz honda', 'Al usarla recuperas el 6 % de tu vida.'],
  sombra: ['Hueco', 'Al usarla desapareces durante 1 latido.'],
  luz: ['Tregua', 'Al usarla recuperas todo el aliento.'],
};
export const nudos = ['1', '2', 'p', 'el', 'r', 'm'];
export const pide = { 1: 0, 2: 0, p: 1, el: 0, r: 1, m: 4 };
export const gastado = (u, s) => nudos.reduce((a, k) => a + (+u[s + k] || 0), 0);

/** ¿siguen cumpliéndose los requisitos de la rama? (para devolver un punto suelto) */
export const valida = (u, s) => {
  const base = (+u[s + 1] || 0) + (+u[s + 2] || 0) + (+u[s + 'el'] || 0);
  const t = gastado(u, s);
  return !((+u[s + 'p'] || 0 || +u[s + 'r'] || 0) && !base) && !(u[s + 'm'] && t - 1 < pide.m);
};

const POS = {
  s: [50, 11],
  1: [21, 38],
  2: [79, 38],
  el: [50, 50],
  p: [21, 66],
  r: [79, 66],
  m: [50, 88],
};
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
  const nom = (s, v = 0) => skillName(SKILLS, c, s, v, TAL[c][s].el);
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
  const rank = (s, k) => +U()[s + k] || 0;
  const tope = (k) => RANGO[k] || 1;

  const estado = (s, k) => {
    if (R.locked(c, s)) {
      return 'no';
    }

    if (k === 's') {
      return 'si';
    }

    const n = rank(s, k);

    if (n >= tope(k)) {
      return 'max';
    }

    const ok =
      k === 'p' || k === 'r'
        ? rank(s, 1) + rank(s, 2) + rank(s, 'el') > 0
        : gastado(U(), s) >= pide[k];
    return n ? 'si' : !ok ? 'no' : !act || R.pts > 0 ? 'pu' : 'sp';
  };

  const info = (s, k) => {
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
      d = des(s);
      sub = `${keyLabel(key(s))} · ${S.ult ? 'definitiva' : `${S.vigil ? `${S.vigil / 10} velas · ` : ''}recarga ${cd(rank(s, 'r'))} latidos`}`;
      uso = t.v ? `${CLIC}: volver a la forma original` : 'Forma original activa';
    } else if (isVariant(k)) {
      T = nom(s, Number(k));
      d = des(s, Number(k));
      sub = `Variante de ${nom(s)}`;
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
      d = `${nom(s)} hace un ${n ? n * 6 : 6} % más de daño.`;

      if (n && n < 3) {
        next = `Siguiente rango: ${n * 6 + 6} % más de daño.`;
      }
    } else if (k === 'r') {
      T = 'Cuerda';
      d = `${nom(s)} se recarga un ${n ? n * 5 : 5} % antes (${cd(n || 1)} latidos).`;

      if (n && n < 3) {
        next = `Siguiente rango: ${n * 5 + 5} % antes (${cd(n + 1)} latidos).`;
      }
    } else {
      [T, d] = [REMATE[t.el][0], REMATE[s][1]];
      sub = `Remate de la rama`;
    }

    const e = estado(s, k);
    const falta = R.locked(c, s)
      ? 'El usurero guarda esta habilidad.'
      : e === 'no'
        ? k === 'm'
          ? `Requiere 4 dones en esta rama (llevas ${gastado(U(), s)}).`
          : 'Requiere una variante o la infusión de esta rama.'
        : e === 'sp' || (e === 'si' && k !== 's' && n < tope(k) && act && !R.pts)
          ? 'No te quedan dones por repartir.'
          : '';
    return `<b>${T}</b>${sub ? `<small>${sub}</small>` : ''}${k !== 's' ? `<i>Rango ${n} de ${tope(k)}</i>` : ''}<p>${d}</p>${next ? `<p class="nx">${next}</p>` : ''}${falta ? `<p class="no">${falta}</p>` : ''}${!falta && !R.inCombat() && k !== 's' && n < tope(k) ? `<p class="ok">${CLIC}: entregar un don</p>` : ''}${uso && !R.inCombat() ? `<p class="us">${uso}</p>` : ''}${n && k !== 's' && !R.inCombat() ? `<p class="us">${both('Clic derecho', glyph('X'))}: recuperar el don</p>` : ''}`;
  };

  const ficha = (b, s, k) => {
    if (abierto) {
      return;
    }

    fi.hidden = false;
    fi.style.setProperty('--el', hex(EL[TAL[c][s].el].color));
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

    if (k === 's') {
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

    if (t.v === Number(k)) {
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
    const sp = SLOTS.reduce((a, s) => a + gastado(U(), s), 0);
    tt.lastChild.innerHTML = act
      ? fight
        ? '<em>En combate no se puede cambiar nada.</em>'
        : 'Fuera de combate puedes repartir y recuperar tus dones cuando quieras.'
      : 'Sala de pruebas: los dones no se acaban.';
    body.textContent = '';
    body.classList.toggle('pelea', fight);

    for (const s of SLOTS) {
      const S = SKILLS[c][s];
      const t = TAL[c][s];
      const lock = R.locked(c, s);
      const col = h('section', 'tl-r' + (lock ? ' lock' : '') + (S.ult ? ' ult' : ''), body);
      col.style.setProperty('--el', hex(EL[t.el].color));
      h('div', 'tl-bg', col, S.ult ? PUERTA : svg(t.el, EL));
      h('h3', '', col, nom(s, t.v || 0));
      const cv = h('div', 'tl-c', col);
      const on = (k) => (k === 's' ? !lock : rank(s, k) > 0);
      cv.innerHTML = `<svg class="tl-l" viewBox="0 0 100 100" preserveAspectRatio="none">${LIN.map(
        ([a, b]) => {
          const [x1, y1] = POS[a];
          const [x2, y2] = POS[b];
          const mx = (x1 + x2) / 2 + (x1 === x2 ? 2.2 : 0);
          const my = (y1 + y2) / 2 + 1.6;
          return `<path class="${on(a) && on(b) ? 'on' : on(a) && estado(s, b) === 'pu' ? 'pu' : ''}" d="M${x1} ${y1}L${mx - 2} ${my - 3}L${mx + 1.6} ${my}L${x2} ${y2}"/>`;
        },
      ).join('')}</svg>`;

      for (const k of ['s', ...nudos]) {
        const e = estado(s, k);
        const n = rank(s, k);
        const sel = k === 's' ? !t.v && !lock : isVariant(k) && t.v === Number(k);
        const b = h(
          'button',
          `tl-n k-${k === '1' || k === '2' ? 'v' : k} e-${e}${sel ? ' sel' : ''}`,
          cv,
          `<span><u>${k === 's' || (k === 'el' && !S.nodes) ? (S.ult ? PUERTA : svg(k === 's' ? s : t.el, EL)) : k === 'el' ? svg('luz', EL) : k === '1' || k === '2' ? sigilo(S.v[k - 1][0]) : ic(IC[k])}</u></span>${k === 's' ? (S.sig ? '' : lock ? '<em>sin comprar</em>' : '') : `<i>${n}/${tope(k)}</i>`}`,
        );
        b.type = 'button';
        b.dataset.k = s + k;
        b.style.left = POS[k][0] + '%';
        b.style.top = POS[k][1] + '%';
        const nm =
          k === 's'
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
                      : REMATE[t.el][0];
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

      h('p', 'tl-g', col, `<b>${gastado(U(), s)}</b> en la rama`);
    }

    foot.innerHTML = `<div class="tl-p${act && R.pts ? ' hay' : ''}"><b>${act ? R.pts : '∞'}</b><span>${act ? (R.pts === 1 ? 'don por repartir' : 'dones por repartir') : 'dones sin cuenta'}<small>${sp} ${sp === 1 ? 'entregado' : 'entregados'}</small></span></div><p class="tl-k"><span><i class="pu"></i>Disponible</span><span><i class="si"></i>Aprendido</span><span><i class="no"></i>Bloqueado</span></p>`;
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
