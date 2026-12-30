// Menús: título, principal, elección de campeón, pausa, opciones, controles y muerte. Todo se maneja con teclado, mouse o control; cada opción tiene su tecla.
import { CHOICES, ECOS } from '../core/config.js';
import { keyLabel, keycap, padcap } from './glyphs.js';
import { SETUP_STEPS } from '../core/gamepad.js';
import { esfera, caida, PROLOGO } from './broken-clock.js';
import { ROOMS } from '../world/dungeon-rooms.js';
import { VOTO } from '../story/lore.js';
import { stageOf, SPANS } from '../run/progress.js';
import { ANOMALIES, FIGHTS, MAX_LEVEL, roomsOf } from '../run/workshop.js';
import { version } from '../../package.json';

const RETRATOS = `${import.meta.env?.BASE_URL ?? './'}retratos/`;

const mk = (t, c, p, h) => {
  const e = document.createElement(t);

  if (c) {
    e.className = c;
  }

  if (h != null) {
    e.innerHTML = h;
  }

  p?.append(e);
  return e;
};

const LS = 'hallgrim_run';
const pct = (v) => Math.round(v * 100) + ' %';

export const OPTS = {
  Juego: [
    ['shake', 'Sacudida de cámara', 'Cuánto tiembla la imagen con los impactos.', 's'],
    ['camDin', 'Cámara dinámica', 'La cámara se aleja y se acerca según el combate.', 'b'],
    ['destellos', 'Reducir destellos', 'Quita los fogonazos de pantalla completa.', 'b'],
    ['gore', 'Sangre y manchas', 'Sangre al golpear y marcas en el suelo.', 'b'],
    ['ragdoll', 'Caídas físicas', 'Los cuerpos caen con peso en lugar de una animación fija.', 'b'],
    [
      'parrySlow',
      'Cámara lenta en la parada',
      'El tiempo se frena un instante al parar un golpe.',
      'b',
    ],
  ],
  Gráficos: [
    [
      'quality',
      'Calidad gráfica',
      'Automática mide tu equipo y ajusta la resolución sola. Los demás ajustes en Automática siguen a este.',
      'q',
      CHOICES.quality,
    ],
    [
      'escala',
      'Resolución interna',
      'Lo que más pesa en la tarjeta gráfica. Bájala si va lento; por encima de 100 % se ve más fino.',
      'q',
      CHOICES.escala,
    ],
    [
      'texturas',
      'Texturas',
      'Detalle de piedra, madera, metal y suelos. Gasta memoria de la tarjeta, no velocidad.',
      'q',
      CHOICES.texturas,
    ],
    ['sombras', 'Sombras', 'Nitidez de las sombras que se mueven.', 'q', CHOICES.sombras],
    ['bordes', 'Suavizado de bordes', 'Quita los dientes de sierra.', 'q', CHOICES.bordes],
    [
      'oclusion',
      'Sombra de contacto',
      'Oscurece rincones y juntas, y asienta los cuerpos en el suelo.',
      'q',
      CHOICES.oclusion,
    ],
    [
      'particulas',
      'Partículas',
      'Chispas, humo, sangre y esquirlas de los golpes.',
      'q',
      CHOICES.particulas,
    ],
    ['vida', 'Vida de las salas', 'Animales, hojas que caen y restos que ruedan al pisarlos.', 'b'],
    [
      'reflejos',
      'Reflejos en el agua',
      'La sala se refleja en charcos y estanques. En calidad alta y ultra.',
      'b',
    ],
    [
      'niebla',
      'Niebla con volumen',
      'La luz atraviesa la bruma y los pilares dejan su sombra en el aire. En calidad alta y ultra.',
      'b',
    ],
    [
      'fpsMax',
      'Límite de imágenes por segundo',
      'Ponlo si el equipo se calienta o quieres un ritmo parejo.',
      'q',
      CHOICES.fpsMax,
    ],
  ],
  Imagen: [
    ['brillo', 'Brillo', 'Súbelo si las sombras te comen los detalles.', 's'],
    ['resplandor', 'Resplandor', 'Fuerza del halo de fuego, magia y grietas.', 's'],
    ['verFps', 'Mostrar imágenes por segundo', 'Un contador pequeño en la esquina.', 'b'],
    ['hud', 'Tamaño de la interfaz', 'Escala de vida, habilidades y textos de combate.', 's'],
  ],
  Sonido: [
    ['volume', 'Volumen general', 'Todo el sonido del juego.', 's'],
    ['musicVol', 'Música', 'Tambores y coros.', 's'],
    ['vozVol', 'Voz de los ecos', 'Chronos y Kālī, cuando cuentan lo que hicieron.', 's'],
    ['subtitulos', 'Subtítulos', 'Escribe en pantalla lo que dicen los ecos.', 'b'],
  ],
  Control: [
    ['vibra', 'Vibración', 'Fuerza con la que tiembla el control en cada impacto.', 's'],
    ['padAyuda', 'Ayuda para apuntar', 'Dirige tus golpes al enemigo que tengas delante.', 'b'],
    ['padZona', 'Zona muerta', 'Súbela si el campeón camina solo sin tocar el stick.', 's'],
    [
      'padIconos',
      'Botones en pantalla',
      'Automáticos según tu control, o los que prefieras ver.',
      'q',
      CHOICES.padIconos,
    ],
    [
      'configurar',
      'Configurar botones',
      'Si algún botón de tu control USB no hace lo que debe, asígnalos uno por uno.',
      'a',
    ],
    ['fabrica', 'Botones de fábrica', 'Olvida lo que configuraste para este control.', 'a'],
  ],
};

/** acción, teclado y mouse, control */
const CTL = [
  ['Moverse', 'W A S D', 'LS'],
  ['Apuntar', 'Mouse', 'RS'],
  ['Golpe ligero (apretado se repite)', 'Clic izq.', 'RB'],
  ['Golpe pesado (mantén para cargar)', 'Clic der.', 'RT'],
  ['Bloquear y parar', 'Shift', 'LB'],
  ['Esquivar', 'Espacio', 'A'],
  ['Fuego · Hielo · Rayo', 'Q · E · R', 'X · Y · B'],
  ['Tierra · Sombra · Luz', 'F · C · V', 'LT + X · Y · B'],
  ['Acción: asalto, rematar, ecos, velas, usurero', 'X', 'UP'],
  ['Llamar al compañero que espera', 'N', 'LT + UP'],
  ['Poción', '1', 'DOWN'],
  ['Dones', 'T', 'LEFT'],
  ['Mapa', 'M', 'RIGHT'],
  ['Equipo y baúl', 'I', 'LT + RIGHT'],
  ...(ECOS ? [['Libro de Horas: los cantos ya oídos', 'H', 'R3']] : []),
  ['Guía de combate', 'G', 'SEL'],
  ['Pausa', 'Esc', 'START'],
  ['Campo de pruebas: invocar · taller', 'Tab · Y', '—'],
];

export function createMenu(root, U) {
  // U: {cb, state, setOpt, classes, getClass, setClass, elSvg, EMBLEM, guide(), click()}
  const el = mk('div', 'mn', root);
  const S = {};
  const stack = [];
  let cur = null;
  let sel = 0;
  let pad = false;
  let armed = null;

  for (const ev of ['mousedown', 'mouseup', 'click', 'wheel', 'contextmenu', 'pointerdown']) {
    el.addEventListener(ev, (e) => {
      if (ev === 'contextmenu') {
        e.preventDefault();
      }

      e.stopPropagation();
    });
  }

  mk('div', 'mn-shade', el);
  const foot = mk('div', 'mn-foot', el);
  const tip = mk('p', 'mn-tip', el);
  const reloj = mk('div', 'mn-reloj', el, esfera(-168));
  el.hidden = true;
  const roto = (t) => `<span class="roto" data-t="${t}">${t}</span>`;

  const scr = (id, c = '') => {
    const e = mk('section', 'mn-s mn-' + id + ' ' + c, el);
    e.hidden = true;
    e.dataset.id = id;
    return (S[id] = { id, e, items: [] });
  };

  const item = (s, label, fn, o = {}) => {
    const b = mk(
      'button',
      'mn-i ' + (o.c || ''),
      o.p || s.list || s.e,
      `${o.key ? `<kbd class="tc">${o.key}</kbd>` : ''}<span>${label}</span>${o.r || ''}`,
    );
    b.type = 'button';
    b.tabIndex = -1;
    const it = {
      b,
      fn,
      tip: o.tip || '',
      key: o.key,
      code: o.code || (o.key && 'Key' + o.key),
      ...o,
    };

    b.onmouseenter = () => {
      if (cur === s && !pad && !o.noHover) {
        pick(s.items.indexOf(it), true);
      }
    };

    b.onclick = () => {
      pick(s.items.indexOf(it), true);

      if (o.noHover) {
        U.click();
      } else {
        ok();
      }
    };

    s.items.push(it);
    return it;
  };

  function pick(i, quiet) {
    const L = cur?.items.filter((q) => !q.b.hidden && !q.b.disabled);

    if (!L?.length) {
      return;
    }

    let it = cur.items[i];

    if (!it || it.b.hidden || it.b.disabled) {
      it = L[0];
    }

    const n = cur.items.indexOf(it);
    const ch = n !== sel || !it.b.classList.contains('on');
    sel = n;

    for (const q of cur.items) {
      q.b.classList.toggle('on', q === it);
    }

    if (armed && armed !== it) {
      disarm();
    }

    tip.textContent = it.tip || '';
    girar();

    if (ch) {
      it.enter?.();

      if (!quiet) {
        U.move();
      }
    }

    if (cur.id === 'opciones' || cur.id === 'desarrollo') {
      it.b.scrollIntoView?.({ block: 'nearest' });
    }
  }

  /** las opciones siguen el borde de la esfera y la manecilla salta a la elegida */
  const arco = () => {
    const on = cur?.id === 'principal' || cur?.id === 'pausa';
    reloj.hidden = !on;

    if (!on) {
      return;
    }

    const L = cur.items.filter((q) => !q.b.hidden && !q.fuera);
    const rs = innerHeight * 0.46;

    for (const q of L) {
      q.b.style.marginLeft = '0';
    }

    const a = L[0].b.getBoundingClientRect();
    const z = L[L.length - 1].b.getBoundingClientRect();
    const cy = (a.top + z.bottom) / 2;
    const x0 = cur.list.getBoundingClientRect().left;

    for (const q of L) {
      const r = q.b.getBoundingClientRect();
      const dy = r.top + r.height / 2 - cy;
      q.b.style.marginLeft =
        Math.sqrt(Math.max(0, rs * rs - dy * dy)) - rs + innerHeight * 0.062 + 'px';
      q.ang = Math.atan2(dy, Math.sqrt(Math.max(1, rs * rs - dy * dy))) * 57.2958;
    }

    const S_ = rs * 2 * 1.1;
    reloj.style.cssText = `width:${S_}px;height:${S_}px;left:${x0 + innerHeight * 0.045 - rs - S_ / 2}px;top:${cy - S_ / 2}px`;
    girar();
  };

  const girar = () => {
    const it = cur?.items[sel];

    if (it?.ang != null) {
      reloj.style.setProperty('--ang', it.ang.toFixed(2) + 'deg');
    }
  };

  addEventListener('resize', () => cur && arco());

  /** en una pantalla con columnas se va a lo más cercano en esa dirección */
  const mueve = (dir) => {
    const L = cur.items.filter((q) => !q.b.hidden && !q.b.disabled);
    const c = cur.items[sel];

    if (!c) {
      return pick(cur.items.indexOf(L[0]));
    }

    const a = c.b.getBoundingClientRect();
    const flat = dir === 'left' || dir === 'right';
    let best = null;
    let bd = Infinity;

    for (const q of L) {
      const b = q.b.getBoundingClientRect();
      // distancia entre bordes: una caja ancha no queda lejos por tener el centro lejos
      const m = {
        left: a.left - b.right,
        right: b.left - a.right,
        up: a.top - b.bottom,
        down: b.top - a.bottom,
      }[dir];
      const l = flat
        ? Math.max(0, b.top - a.bottom, a.top - b.bottom) +
          Math.abs(a.top + a.bottom - b.top - b.bottom) * 0.1
        : Math.max(0, b.left - a.right, a.left - b.right) + Math.abs(a.left - b.left) * 0.1;

      if (q !== c && m > -4 && m + l * 2.4 < bd) {
        bd = m + l * 2.4;
        best = q;
      }
    }

    if (best) {
      pick(cur.items.indexOf(best));
    }
  };

  const step = (d) => {
    const L = cur.items.filter((q) => !q.b.hidden && !q.b.disabled);
    const i = L.indexOf(cur.items[sel]);
    pick(cur.items.indexOf(L[(i + d + L.length) % L.length]));
  };

  const disarm = () => {
    if (!armed) {
      return;
    }

    armed.b.classList.remove('arm');
    armed.b.querySelector('span').textContent = armed.label0;
    armed = null;
    paintFoot();
  };

  /** acciones que borran algo piden una segunda pulsación */
  const confirm = (it, txt, fn) => {
    if (armed === it) {
      disarm();
      fn();
      return;
    }

    armed = it;
    it.label0 = it.b.querySelector('span').textContent;
    it.b.classList.add('arm');
    it.b.querySelector('span').textContent = txt;
    paintFoot();
  };

  function ok() {
    const it = cur?.items[sel];

    if (!it || it.b.hidden) {
      return;
    }

    U.click();
    it.fn?.(it);
  }

  const FOOT = {
    titulo: [],
    muerte: [['Enter', 'A', 'Elegir']],
    prologo: [
      ['Enter', 'A', 'Seguir'],
      ['Esc', 'B', 'Saltar'],
    ],
    clase: [
      ['↑ ↓', 'CROSS', 'Campeón'],
      ['Enter', 'A', 'Empezar'],
      ['Esc', 'B', 'Volver'],
    ],
    opciones: [
      ['↑ ↓', 'CROSS', 'Moverse'],
      ['← →', 'CROSS', 'Cambiar'],
      ['Q E', 'LB RB', 'Pestaña'],
      ['Esc', 'B', 'Volver'],
    ],
    controles: [['Esc', 'B', 'Volver']],
    desarrollo: [
      ['↑ ↓ ← →', 'CROSS', 'Moverse'],
      ['Enter', 'A', 'Elegir'],
      ['Esc', 'B', 'Volver'],
    ],
    mapear: [],
  };

  const paintFoot = () => {
    const L = (armed && [
      ['Enter', 'A', 'Confirmar'],
      ['Esc', 'B', 'Cancelar'],
    ]) ||
      FOOT[cur?.id] || [
        ['↑ ↓', 'CROSS', 'Moverse'],
        ['Enter', 'A', 'Elegir'],
        ...(cur?.id === 'pausa' ? [['Esc', 'B', 'Seguir jugando']] : []),
      ];
    foot.innerHTML = L.map(
      ([k, p, t]) =>
        `<span>${(pad ? p.split(' ').map(padcap) : k.split(' ').map(keycap)).join('')}${t}</span>`,
    ).join('');
  };

  function show(id, push = true) {
    disarm();

    if (cur) {
      cur.e.hidden = true;

      if (push && cur.id !== id) {
        stack.push(cur.id);
      }
    }

    cur = S[id];
    el.hidden = false;
    el.dataset.s = id;
    cur.e.hidden = false;
    root.classList.add('hay-menu');
    root.classList.toggle('hg-at-start', id !== 'pausa' && !api.playing);
    tip.textContent = '';
    sel = -1;
    cur.onShow?.();
    arco();
    pick(cur.first?.() ?? 0, true);
    paintFoot();
    U.cb('onMenu', id);
    document.activeElement?.blur?.();
  }

  function hide() {
    disarm();

    if (cur) {
      cur.e.hidden = true;
    }

    cur = null;
    stack.length = 0;
    el.hidden = true;
    root.classList.remove('hay-menu', 'hg-at-start');
  }

  function back() {
    if (!cur) {
      return;
    }

    // volver con una pregunta abierta es decir que no
    if (armed) {
      U.click();
      return disarm();
    }

    if (cur.back) {
      return cur.back();
    }

    U.click();
    const p = stack.pop();

    if (p) {
      show(p, false);
    }
  }

  // ───── título
  {
    const s = scr('titulo');
    s.e.innerHTML = `<h1>${roto('Hallgrim')}</h1><p class="mn-any">Pulsa cualquier tecla o botón</p>`;
    s.e.onclick = () => enter();
  }

  const enter = () => {
    U.cb('onUnlock');
    U.click();
    stack.length = 0;
    S.titulo.e.hidden = true;
    cur = null;
    show('principal');
  };

  const galeria = () => window.open('./gallery/', '_blank', 'noopener');
  let lastDev = null;

  // ───── principal
  {
    const s = scr('principal');
    mk('h1', '', s.e, roto('Hallgrim'));
    s.list = mk('nav', 'mn-l', s.e);

    const read = () => {
      try {
        return JSON.parse(localStorage.getItem(LS));
      } catch {
        return null;
      }
    };

    const cont = item(
      s,
      'Continuar',
      () => {
        const v = read();

        if (v) {
          U.setClass(v.doble || v.cls);
          go('continuar');
        }
      },
      { key: 'C' },
    );
    item(
      s,
      'Nueva partida',
      (it) => {
        const v = read();

        const f = () => {
          show('clase');
        };

        if (v?.id && v.id !== 'umbral') {
          confirm(it, '¿Volver a contar desde cero? Se pierde lo andado', f);
        } else {
          f();
        }
      },
      {
        key: 'N',
        tip: 'Dos mazmorras: la que baja hasta la Herida y la que hay al otro lado.',
      },
    );
    if (ECOS) {
      item(
        s,
        'Libro de Horas',
        () => {
          hide();
          U.cb('onLibro');
        },
        {
          key: 'L',
          tip: 'La historia entera, página a página. Se escribe a medida que la oyes.',
        },
      );
    }
    item(s, 'Galería de Anomalías', galeria, {
      key: 'V',
      tip: 'Las cinco Anomalías de cerca. Se abre en otra pestaña.',
    });
    item(s, 'Guía de combate', () => U.guide(), {
      key: 'G',
      tip: 'Elementos, reacciones, enemigos y pasivas de cada clase.',
    });
    item(s, 'Controles', () => show('controles'), {
      key: 'K',
      tip: 'Teclado, mouse y control.',
    });
    item(s, 'Opciones', () => show('opciones'), {
      key: 'O',
      tip: 'Cámara, imagen, sonido y tamaño de la interfaz.',
    });

    // la partida guardada, a la vista: quién baja, por dónde va y cuánto lleva
    const save = mk('div', 'mn-save', s.e);
    save.onclick = () => cont.fn();

    // al borde de la pantalla, fuera de la lista: herramientas para probar el juego
    item(s, 'Desarrollo', () => show('desarrollo'), {
      code: 'KeyP',
      c: 'borde',
      p: s.e,
      fuera: true,
      r: `<small>${version}</small>`,
      tip: 'Campo de pruebas, fases y jefes sueltos. No toca tu partida.',
    });

    s.onShow = () => {
      const v = read();
      const y = !!(v?.cls && ROOMS[v.id] && (v.id !== 'umbral' || v.lvl > 1));
      cont.b.hidden = save.hidden = !y;

      if (!y) {
        return;
      }

      const c = U.classes.find((q) => q.id === (v.doble || v.cls));
      const cara = v.armario?.[v.conj]?.includes('cabeza') ? v.conj : 'b';
      const st = stageOf(v.id);
      const at = v.progress ?? SPANS[v.id]?.[0] ?? st.from;
      const k = Math.max(0.02, Math.min(1, (at - st.from) / (st.to - st.from)));
      const min = Math.round((v.time || 0) / 60);
      save.innerHTML = `<i><img src="${RETRATOS}${v.doble || v.cls}_${cara}.webp" alt=""></i><div><b>${c?.title || ''}</b><p>${c?.label || ''} · nivel ${v.lvl}</p><p class="sa">${ROOMS[v.id].name}</p><s><u style="width:${(k * 100).toFixed(1)}%"></u></s><small>${st.name}<em>${min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`}</em></small></div>`;
    };

    s.back = () => {};
  }

  const go = (m) => {
    lastDev = m?.kind ? m : null;
    hide();
    api.playing = true;
    U.cb('onStart', U.getClass(), m);
  };

  // ───── elección de campeón
  {
    const s = scr('clase');
    mk(
      'header',
      '',
      s.e,
      '<h2>Seis bajan. Hay siete cuencos</h2><p>Para bajar a las horas rotas</p>',
    );
    s.list = mk('nav', 'mn-l mn-cl', s.e);
    const d = mk('div', 'mn-det', s.e);

    const paint = (c) => {
      U.setClass(c.id);
      d.innerHTML = `<h3>${c.title || c.hero || ''}</h3><p class="cl">${c.label}</p><p class="vo">${VOTO[c.id]}</p>${c.arma ? `<p class="ar">${c.arma}</p>` : ''}${c.stat ? `<dl>${['Cadencia', 'Daño', 'Alcance'].map((n, i) => `<div><dt>${n}</dt><dd>${c.stat[i]}</dd></div>`).join('')}</dl>` : ''}${c.passive ? `<p class="pa"><b>${c.passive.name}.</b> ${c.passive.desc}</p>` : ''}<ul>${c.skills.map((k) => `<li>${U.elSvg(k.element || k.id)}<div><b>${k.name}${k.tag ? ` <em>${k.tag}</em>` : ''}</b><span>${k.desc || ''}</span></div><kbd>${keyLabel(k.key)}</kbd></li>`).join('')}</ul><button type="button" tabindex="-1" class="mn-go">Empezar <kbd>${keyLabel('Enter', 'A')}</kbd></button>`;
      d.lastChild.onclick = () => ok();
      d.getAnimations?.().forEach((a) => a.cancel());
      d.animate?.(
        [
          { opacity: 0, transform: 'translateX(22px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 260, easing: 'ease-out' },
      );
    };

    s.build = () => {
      s.list.textContent = '';
      s.items.length = 0;
      U.classes.forEach((c, i) => {
        item(
          s,
          `<b>${c.title || c.hero || c.label}</b><small>${c.label}</small>`,
          () => show('prologo'),
          {
            key: String(i + 1),
            code: 'Digit' + (i + 1),
            c: 'cl',
            noHover: true,
            r: U.EMBLEM[c.rules ?? c.id] || '',
            enter: () => {
              paint(c);
              U.cb('onMenu', 'clase');
            },
          },
        );
      });
    };

    s.first = () =>
      Math.max(
        0,
        U.classes.findIndex((c) => c.id === U.getClass()),
      );

    s.onShow = () => {
      s.build();
    };
  }

  // ───── desarrollo: campo de pruebas, fases y jefes sueltos
  {
    const s = scr('desarrollo');
    s.grid = true;
    const w = mk('div', 'dv', s.e);
    let nivel = 0;
    const chip = (p, label, fn, c, tip) =>
      item(s, label, fn, { p, c: 'dv-b ' + (c || ''), tip: tip || '' });

    const pinta = () => {
      const foco = s.items[sel]?.ref;
      w.textContent = '';
      s.items.length = 0;
      mk('header', '', w, '<h2>Desarrollo</h2><p>Nada de lo que hagas aquí toca tu partida.</p>');

      const izq = mk('div', 'dv-q', w);
      const quien = mk('section', '', izq, '<h3>Campeón</h3>');
      const caras = mk('div', 'dv-c', quien);

      for (const c of U.classes) {
        const it = chip(
          caras,
          c.label,
          () => {
            U.setClass(c.id);
            pinta();
          },
          'cara' + (c.id === U.getClass() ? ' es' : ''),
          `${c.title || ''}, ${c.label.toLowerCase()}`,
        );
        it.ref = 'c' + c.id;
        it.b.ariaPressed = String(c.id === U.getClass());
        it.b.insertAdjacentHTML('afterbegin', `<img src="${RETRATOS}${c.id}_b.webp" alt="">`);
      }

      const nv = mk(
        'section',
        'dv-n',
        izq,
        '<h3>Nivel</h3><p>El que toca trae los dones y el equipo de esa sala.</p>',
      );
      const fila = mk('div', '', nv);
      const pon = (n) => {
        nivel = n;
        pinta();
      };

      for (const [n, t] of [[0, 'El que toca'], ...[4, 8, 12, 16, MAX_LEVEL].map((q) => [q, q])]) {
        const it = chip(fila, String(t), () => pon(n), n === nivel ? 'es' : '');
        it.ref = 'n' + n;
        it.b.ariaPressed = String(n === nivel);
      }

      const campo = mk('section', 'dv-campo', izq);
      chip(
        campo,
        '<b>Campo de pruebas</b><small>Dones, niveles, equipo y enemigos a tu gusto</small>',
        () => go({ kind: 'campo', level: nivel }),
        'gran',
        'Invoca con Tab, abre el taller con Y y la tienda con X.',
      ).ref = 'campo';

      for (const act of [1, 2, 3]) {
        const st = stageOf(roomsOf(act)[0]);
        const col = mk('div', 'dv-f f' + act, w);
        const f = mk('section', '', col);
        chip(
          f,
          `<b>Fase ${act}</b><small>${st.name}</small>`,
          () => go({ kind: 'fase', room: roomsOf(act)[0], level: nivel }),
          'gran',
          act === 1
            ? 'Desde La Víspera, como una partida nueva.'
            : act === 2
              ? 'Directo a la otra orilla, sin pasar por la Herida.'
              : 'Directo a la orilla de Annwn, sin pasar por Vharos.',
        ).ref = 'fase' + act;
        const jf = mk('section', '', col, '<h3>Jefes</h3>');
        const lj = mk('div', 'dv-l', jf);

        for (const q of [...FIGHTS, ...ANOMALIES].filter((z) => z.act === act)) {
          const an = ANOMALIES.includes(q);
          chip(
            lj,
            q.name + (an && q.name !== 'Anomalía' ? '<small>Anomalía</small>' : ''),
            () =>
              go({
                kind: 'jefe',
                room: q.room,
                solo: q.solo,
                like: q.like,
                name: q.name,
                level: nivel,
              }),
            an ? 'vio' : '',
            q.room === 'campo'
              ? 'Combate suelto en el campo.'
              : ROOMS[q.room].name +
                  (ROOMS[q.room].dios || ROOMS[q.room].titan
                    ? '. Dentro, Y abre el taller y eliges por dónde empezar.'
                    : ''),
          ).ref = 'j' + q.name;
        }

        const sl = mk('section', '', col, '<h3>Ir a una sala</h3>');
        const ls = mk('div', 'dv-l sa', sl);

        for (const id of roomsOf(act)) {
          const d = ROOMS[id];
          chip(
            ls,
            d.name,
            () => go({ kind: 'fase', room: id, level: nivel }),
            '',
            d.shop ? 'Con usurero.' : d.boss ? 'Sala de jefe.' : '',
          ).ref = 's' + id;
        }
      }

      const pie = mk(
        'section',
        'dv-a',
        w.querySelector('.f3'),
        '<h3>Anomalías sin combate</h3><p>Tienen cuerpo, todavía no pelea.</p>',
      );
      const la = mk('div', 'dv-l', pie);

      for (const q of ANOMALIES.filter((z) => !z.act)) {
        chip(la, q.name, galeria, 'vio', 'Verla en la galería. Se abre en otra pestaña.').ref =
          'a' + q.name;
      }

      if (foco && cur === s) {
        pick(
          s.items.findIndex((q) => q.ref === foco),
          true,
        );
      }
    };

    s.onShow = pinta;

    // al volver de una prueba, el foco queda en lo que se estaba probando
    s.first = () => {
      const d = lastDev;
      const ref = d && { campo: 'campo', jefe: 'j' + d.name, fase: 's' + d.room }[d.kind];
      return Math.max(
        0,
        s.items.findIndex((q) => q.ref === (ref || 'campo')),
      );
    };

    s.back = () => {
      U.click();
      stack.length = 0;
      show('principal', false);
    };
  }

  // ───── prólogo: cuatro láminas, se puede saltar
  {
    const s = scr('prologo');
    const d = mk('div', 'mn-pr-r', s.e, esfera(90, 2));
    const tx = mk('div', 'mn-pr-t', s.e);
    let n = 0;

    const pinta = () => {
      s.e.dataset.n = n + 1;
      tx.innerHTML = `<h2>${PROLOGO[n][0]}</h2><p>${PROLOGO[n][1]}</p><ol aria-label="Lámina ${n + 1} de 4">${PROLOGO.map((_, i) => `<li class="${i <= n ? 'on' : ''}"></li>`).join('')}</ol>`;
      tx.animate?.(
        [
          { opacity: 0, transform: 'translateY(16px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 620, easing: 'ease-out' },
      );
    };

    const sigue = () => {
      if (++n >= PROLOGO.length) {
        go('mazmorra');
      } else {
        pinta();
      }
    };

    item(s, 'Seguir', sigue, { c: 'pr' });

    s.e.onclick = (e) => {
      if (!e.target.closest('button')) {
        U.click();
        sigue();
      }
    };

    s.onShow = () => {
      n = 0;
      pinta();
      void d;
    };

    s.back = () => {
      U.click();
      go('mazmorra');
    };
  }

  // ───── pausa
  {
    const s = scr('pausa');
    mk('h2', '', s.e, 'Pausa');
    s.list = mk('nav', 'mn-l', s.e);
    const info = mk('dl', 'mn-info', s.e);
    item(s, 'Seguir jugando', () => resume(), { key: 'C' });
    const tl = item(
      s,
      'Taller',
      () => {
        resume();
        U.cb('onPanel', 'y');
      },
      { key: 'Y', tip: 'Nivel, dones y equipo sin pasar por el juego.' },
    );
    const f2 = item(
      s,
      'Pasar a la fase 2',
      () => {
        resume();
        U.cb('onNextPhase');
      },
      { key: 'F', tip: 'Cruza a la otra orilla con el nivel y el equipo que tocan.' },
    );
    item(
      s,
      'Dones',
      () => {
        resume();
        U.cb('onPanel', 't');
      },
      { key: 'T', tip: 'Cambia variantes y elementos de tus habilidades.' },
    );
    item(
      s,
      'Equipo',
      () => {
        resume();
        U.cb('onPanel', 'i');
      },
      { key: 'I', tip: 'Lo que llevas puesto y todo lo que has comprado.' },
    );
    const map = item(
      s,
      'Mapa',
      () => {
        resume();
        U.cb('onPanel', 'm');
      },
      { key: 'M' },
    );
    item(s, 'Guía de combate', () => U.guide(), { key: 'G' });
    item(s, 'Controles', () => show('controles'), { key: 'K' });
    item(s, 'Opciones', () => show('opciones'), { key: 'O' });
    const re = item(
      s,
      'Reintentar',
      (it) =>
        confirm(it, '¿Volver a la puerta de la sala?', () => {
          resume();
          U.cb('onRestart');
        }),
      { key: 'R' },
    );
    let dev = false;
    const sale = item(
      s,
      'Salir al menú principal',
      (it) =>
        confirm(
          it,
          dev ? '¿Volver? Esto no se guarda' : '¿Salir? El avance queda en la última sala',
          () => {
            hide();
            api.playing = false;
            U.cb('onQuit');
          },
        ),
      { key: 'S', c: 'sale' },
    );

    s.onShow = () => {
      const d = U.info?.() || {};
      dev = !!d.dev;
      tl.b.hidden = !dev;
      f2.b.hidden = !(d.dev?.kind === 'fase' && d.act === 1);
      sale.b.querySelector('span').textContent = dev
        ? 'Volver a Desarrollo'
        : 'Salir al menú principal';
      map.b.hidden = !d.run;
      re.b.querySelector('span').textContent = d.run
        ? 'Volver a la puerta de la sala'
        : 'Empezar el combate otra vez';
      info.innerHTML = (d.rows || [])
        .map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`)
        .join('');
    };

    s.back = () => resume();
  }

  const resume = () => {
    hide();
    U.cb('onResume');
  };

  // ───── opciones
  {
    const s = scr('opciones', 'mn-p');
    const w = mk('div', 'mn-win', s.e);
    const hd = mk('header', '', w, '<h2>Opciones</h2>');
    const tabs = mk('div', 'mn-tabs', hd);
    s.list = mk('div', 'mn-ol', w);
    let tab = 'Juego';
    const T = Object.keys(OPTS);
    const tb = T.map((t) => {
      const b = mk('button', '', tabs, t);
      b.type = 'button';
      b.tabIndex = -1;

      b.onclick = () => {
        tab = t;
        build();
        pick(0, true);
        U.click();
      };

      return b;
    });

    const build = () => {
      s.list.textContent = '';
      s.items.length = 0;
      tb.forEach((b, i) => b.classList.toggle('on', T[i] === tab));

      for (const [k, n, d, ty, vals] of OPTS[tab]) {
        const it = item(s, n, null, { tip: d, c: 'op' });

        if (ty === 'a') {
          it.fn = () => U.cb('onControl', k);
          continue;
        }

        const v = mk('div', 'mn-v', it.b);

        const set = (x) => {
          U.setOpt(k, x);
          paint();
        };

        let paint;

        if (ty === 's') {
          v.innerHTML = '<i><u></u></i><output></output>';
          const tr = v.firstChild;

          paint = () => {
            const x = U.state[k];
            tr.firstChild.style.width = x * 100 + '%';
            v.lastChild.textContent = pct(x);
          };

          it.side = (q) =>
            set(Math.round(Math.min(1, Math.max(0, U.state[k] + q * 0.05)) * 100) / 100);

          const at = (e) => {
            const r = tr.getBoundingClientRect();
            set(Math.round(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * 20) / 20);
          };

          tr.onpointerdown = (e) => {
            at(e);
            tr.setPointerCapture(e.pointerId);
            tr.onpointermove = at;
          };

          tr.onpointerup = () => {
            tr.onpointermove = null;
          };
        } else if (ty === 'b') {
          v.classList.add('sw');

          paint = () => {
            v.textContent = U.state[k] ? 'Sí' : 'No';
            v.classList.toggle('si', !!U.state[k]);
          };

          it.side = () => set(!U.state[k]);
          it.fn = () => set(!U.state[k]);
        } else {
          v.classList.add('ch');
          const nm = {
            auto: k === 'padIconos' ? 'Automáticos' : 'Automática',
            playstation: 'PlayStation',
            libre: 'Sin límite',
          };

          paint = () => {
            v.innerHTML = `<em>‹</em><b>${nm[U.state[k]] || U.state[k][0].toUpperCase() + U.state[k].slice(1)}</b><em>›</em>`;
          };

          it.side = (q) => set(vals[(vals.indexOf(U.state[k]) + q + vals.length) % vals.length]);
          it.fn = () => it.side(1);
        }

        paint();
      }
    };

    s.tab = (d) => {
      tab = T[(T.indexOf(tab) + d + T.length) % T.length];
      build();
      pick(0, true);
      U.move();
    };

    s.onShow = build;
  }

  // ───── controles
  {
    const s = scr('controles', 'mn-p');
    const w = mk(
      'div',
      'mn-win',
      s.e,
      `<header><h2>Controles</h2></header><table><thead><tr><th></th><th>Teclado y mouse</th><th>Control</th></tr></thead><tbody>${CTL.map(
        ([a, k, p]) =>
          `<tr><td>${a}</td><td>${k
            .split(' · ')
            .map((q) => (q === 'W A S D' ? 'W A S D'.split(' ').map(keycap).join('') : keycap(q)))
            .join('')}</td><td>${
            p === '—'
              ? '—'
              : p
                  .split(' · ')
                  .map((q) => q.split(' + ').map(padcap).join('<s>+</s>'))
                  .join('')
          }</td></tr>`,
      ).join('')}</tbody></table>`,
    );
    void w;
    s.list = mk('div', 'mn-ol', s.e.firstChild);
    item(s, 'Volver', () => back(), { c: 'vol' });
  }

  // ───── configurar los botones de un control
  let setupEl = null;
  {
    const s = scr('mapear', 'mn-p');
    const w = mk('div', 'mn-win mn-map', s.e, '<header><h2>Configurar botones</h2></header>');
    setupEl = {
      name: mk('p', 'mn-map-n', w),
      ask: mk('p', 'mn-map-q', w),
      bar: mk('i', 'mn-map-b', w, '<u></u>'),
      hint: mk('p', 'mn-map-h', w, 'Si tu control no lo tiene, espera o sáltalo.'),
      last: '',
    };
    s.list = mk('nav', 'mn-l', w);
    item(s, 'Saltar este botón', () => U.cb('onControl', 'saltar'));
    item(s, 'Cancelar', () => back());

    s.back = () => {
      U.cb('onControl', 'cancelar');
      stack.pop();
      show('opciones', false);
    };
  }

  function paintSetup(setup, name) {
    const q = SETUP_STEPS[setup.index];

    if (!q) {
      return;
    }

    if (setupEl.last !== q[0]) {
      setupEl.last = q[0];
      setupEl.name.textContent = `${name} · ${setup.index + 1} de ${SETUP_STEPS.length}`;
      setupEl.ask.innerHTML = `${q[1]}${q[2] === 'b' ? padcap(q[0]) : ''}`;
      U.move();
    }

    setupEl.bar.firstChild.style.width = setup.left * 100 + '%';
  }

  // ───── muerte
  {
    const s = scr('muerte');
    mk('h1', '', s.e, roto('Tu hora'));
    const lm = mk('p', 'mn-lema', s.e);
    const p = mk('p', 'mn-de', s.e);
    s.list = mk('nav', 'mn-l', s.e);
    item(
      s,
      'Levantarse',
      () => {
        hide();
        U.cb('onRestart');
      },
      { key: 'R' },
    );
    const fuera = item(
      s,
      'Salir al menú principal',
      () => {
        hide();
        api.playing = false;
        U.cb('onQuit');
      },
      { key: 'S', c: 'sale' },
    );

    s.onShow = () => {
      lm.textContent = caida();
      const d = U.info?.() || {};
      p.textContent = d.death || '';
      fuera.b.querySelector('span').textContent = d.dev
        ? 'Volver a Desarrollo'
        : 'Salir al menú principal';
    };

    s.back = () => {};
  }

  // ───── entrada
  const setPad = (v) => {
    if (pad !== v) {
      pad = v;
      document.documentElement.classList.toggle('con-control', v);

      if (cur) {
        paintFoot();
        arco();
      }
    }
  };

  function nav(a) {
    if (!cur) {
      return false;
    }

    if (cur.id === 'titulo') {
      enter();
      return true;
    }

    if (cur.grid && /^(up|down|left|right)$/.test(a)) {
      mueve(a);
    } else if (cur.id === 'principal' && (a === 'left' || a === 'right')) {
      // a la derecha está el borde; a la izquierda, la lista
      const n = cur.items.findIndex((q) => q.fuera);

      if (a === 'right') {
        pick(n);
      } else if (sel === n) {
        pick(0);
      }
    } else if (a === 'up') {
      step(-1);
    } else if (a === 'down') {
      step(1);
    } else if (a === 'left' || a === 'right') {
      const it = cur.items[sel];

      if (it?.side) {
        it.side(a === 'left' ? -1 : 1);
        U.move();
      }
    } else if (a === 'ok') {
      ok();
    } else if (a === 'back') {
      back();
    } else if (a === 'prev' || a === 'next') {
      cur.tab?.(a === 'prev' ? -1 : 1);
    }

    return true;
  }

  function key(e) {
    if (!cur) {
      return false;
    }

    if (e.isTrusted) {
      setPad(false);
    }

    if (e.repeat && !/^Arrow|^Key[WS]$/.test(e.code)) {
      return true;
    }

    if (cur.id === 'titulo') {
      enter();
      return true;
    }

    const c = e.code;

    if (c === 'Tab') {
      return true;
    }

    const hot = cur.items.findIndex((i) => i.code === c && !i.b.hidden);

    if (hot >= 0 && !(cur.id === 'opciones')) {
      pick(hot, true);

      if (cur.id !== 'clase') {
        ok();
      }

      return true;
    }

    const M = {
      ArrowUp: 'up',
      KeyW: 'up',
      ArrowDown: 'down',
      KeyS: 'down',
      ArrowLeft: 'left',
      KeyA: 'left',
      ArrowRight: 'right',
      KeyD: 'right',
      Enter: 'ok',
      NumpadEnter: 'ok',
      Space: 'ok',
      Escape: 'back',
      Backspace: 'back',
      KeyQ: 'prev',
      KeyE: 'next',
    }[c];

    if (M) {
      nav(M);
    }

    return true;
  }

  const api = {
    show,
    hide,
    key,
    nav,
    back,
    setPad,
    paintSetup,
    resume,
    get id() {
      return cur?.id || null;
    },
    get open() {
      return !!cur;
    },
    get pad() {
      return pad;
    },
    playing: false,
    el,
    rebuild: () => {
      if (cur?.id === 'clase') {
        cur.onShow();
      }
    },
  };
  return api;
}
