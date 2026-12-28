// El altar de Osvald: su propia interfaz. Doce velas (seis de noche, seis de alba), la puerta que se abre según arden,
// dos vidrieras libres a la izquierda y dos que queman velas a la derecha.
import { keyLabel } from './glyphs.js';

const N = 12;
const CANDLE = 10;
const HALF = 6;

/** alturas de la cera: ninguna vela se ha gastado igual */
const WAX = [15, 21, 13, 24, 18, 26, 26, 17, 23, 14, 20, 16];

const ARCH = 'M4 78V34C4 16 17 6 32 2C47 6 60 16 60 34V78Z';

/** plomo de la vidriera: cada don tiene su propio despiece */
const LEAD = {
  rayo: 'M4 34H60M32 2V20M4 56L20 44M60 56L44 44M14 78L22 58M50 78L42 58M18 14L24 26M46 14L40 26',
  tierra:
    'M4 58H60M32 2V22M4 34L20 32M60 34L44 32M32 58V78M16 58L10 78M48 58L54 78M15 15L22 25M49 15L42 25',
  hielo: 'M32 2V20M32 60V78M4 26L18 32M60 26L46 32M4 62L18 52M60 62L46 52M4 44H14M60 44H50',
  luz: 'M32 2V18M32 62V78M4 40H15M60 40H49M9 20L20 28M55 20L44 28M8 68L20 54M56 68L44 54',
};

/** cristales de otro tono: [claros, oscuros] */
const GLASS = {
  rayo: [
    'M4 34L20 44L4 56ZM60 34L44 44L60 56ZM32 2L40 26L46 9Z',
    'M4 78V56L22 58L14 78ZM60 78V56L42 58L50 78ZM32 2L24 26L15 12Z',
  ],
  tierra: [
    'M4 34L20 32L16 58H4ZM32 58H48L54 78H32Z',
    'M60 34L44 32L48 58H60ZM32 58H16L10 78H32ZM32 2V22L15 15Z',
  ],
  hielo: [
    'M32 2V20L46 32L60 26V34C60 16 47 6 32 2ZM4 44L18 52L4 62Z',
    'M32 78V60L18 52L4 62V78ZM60 44L46 52L60 62Z',
  ],
  luz: [
    'M32 2V18L20 28L9 20ZM60 40L44 54L56 68L60 66Z',
    'M32 78V62L44 54L56 68V78ZM4 40L20 54L8 68L4 66Z',
  ],
};

const DOOR = `<svg viewBox="0 0 160 176" aria-hidden="true">
<defs>
<linearGradient id="vgP" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a4350"/><stop offset=".5" stop-color="#2a2530"/><stop offset="1" stop-color="#141118"/></linearGradient>
<linearGradient id="vgO" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe3a4"/><stop offset=".45" stop-color="#cf9a48"/><stop offset="1" stop-color="#7d4f1f"/></linearGradient>
<linearGradient id="vgH" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1b1820"/><stop offset=".55" stop-color="#3a3440"/><stop offset="1" stop-color="#24202a"/></linearGradient>
<linearGradient id="vgL" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".45" stop-color="#fff" stop-opacity=".06"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></linearGradient>
<radialGradient id="vgN" cx=".5" cy=".5" r=".75"><stop offset="0" stop-color="#cdb0ff"/><stop offset=".3" stop-color="#7b45e8"/><stop offset="1" stop-color="#160a34"/></radialGradient>
<radialGradient id="vgA" cx=".5" cy=".52" r=".75"><stop offset="0" stop-color="#fffbe8"/><stop offset=".35" stop-color="#ffd27a"/><stop offset="1" stop-color="#c0601a"/></radialGradient>
</defs>
<path fill="url(#vgP)" stroke="#0a080c" d="M16 164L27 40H133L144 164Z"/>
<path fill="none" stroke="url(#vgO)" stroke-width="1.4" d="M24 160L34 47H126L136 160"/>
<path fill="none" stroke="#0a080c" stroke-width="1.2" d="M34 162L42 54H118L126 162"/>
<g class="vg-fondo"><path fill="#050308" d="M47 164L51 60H109L113 164Z"/><path class="n" fill="url(#vgN)" d="M47 164L51 60H109L113 164Z"/><path class="a" fill="url(#vgA)" d="M47 164L51 60H109L113 164Z"/></g>
<g class="vg-hoja i"><path fill="url(#vgH)" stroke="#0a080c" d="M47 164L51 60H79.600V164Z"/><path fill="none" stroke="#8a6a3a" stroke-width=".9" d="M55 72H74M54 88H74M53 136H74M52 152H74"/><path fill="url(#vgO)" d="M79.600 98A14 14 0 0 0 79.600 126ZM62 111h-7v2h7zM65.500 121l-5.500 4 1.200 1.600 5.500-4zM65.500 103l-5.500-4 1.200-1.600 5.500 4z"/></g>
<g class="vg-hoja d"><path fill="url(#vgH)" stroke="#0a080c" d="M113 164L109 60H80.400V164Z"/><path fill="none" stroke="#8a6a3a" stroke-width=".9" d="M105 72H86M106 88H86M107 136H86M108 152H86"/><path fill="url(#vgO)" d="M80.400 98A14 14 0 0 1 80.400 126ZM98 111h7v2h-7zM94.500 121l5.500 4-1.200 1.600-5.500-4zM94.500 103l5.500-4-1.200-1.600-5.500 4z"/></g>
<path fill="url(#vgP)" stroke="#0a080c" d="M24 41C26 28 21 21 10 15H150C139 21 134 28 136 41Z"/>
<path fill="url(#vgO)" d="M8 10H152V15H8ZM22 41H138V44.500H22Z"/>
<path fill="url(#vgO)" d="M71 27C60 19 44 19 30 24C40 25 46 28 50 32C56 30 65 30 71 32ZM89 27C100 19 116 19 130 24C120 25 114 28 110 32C104 30 95 30 89 32Z"/>
<circle cx="80" cy="28" r="8" fill="url(#vgO)" stroke="#2a1a0a"/>
<path fill="url(#vgP)" stroke="#0a080c" d="M8 164H152V170H8ZM2 170H158V176H2Z"/>
</svg>`;

/** candado de lo que aún guarda el usurero */
const LOCK =
  '<span class="vg-candado"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M6 10V8a6 6 0 0 1 12 0v2h2v12H4V10zM9 10h6V8a3 3 0 0 0-6 0zM11 14v4h2v-4z"/></svg></span>';

const el = (tag, cls, parent, html) => {
  const e = document.createElement(tag);

  if (cls) {
    e.className = cls;
  }

  if (html != null) {
    e.innerHTML = html;
  }

  parent?.append(e);
  return e;
};

export function createVigil(hud, { icon, color, dashIcon }) {
  const box = el('div', 'vg', hud);
  box.hidden = true;
  const air = el('div', 'vg-aire', hud);
  air.hidden = true;

  // ---------- velas
  const rows = [el('div', 'vg-velas noche', box), el('div', 'vg-velas alba', box)];
  const candles = WAX.map((wax, i) => {
    const c = el('span', 'vg-vela', rows[i < HALF ? 0 : 1], '<i></i><u></u>');
    c.style.setProperty('--cera', `${wax}px`);
    c.style.setProperty('--d', `${((i * 37) % 11) / 10}s`);
    return { c, p: -1 };
  });

  // ---------- puerta
  const door = el('div', 'vg-puerta', box);
  el('div', 'vg-halo', door);
  el('div', 'vg-rayos', door);
  el('div', 'vg-hojas', door, DOOR);
  const doorKey = el('kbd', '', door, keyLabel('V'));
  const word = el('b', 'vg-lema', door);
  door.insertAdjacentHTML('beforeend', LOCK);

  // ---------- vidrieras
  const slots = {};
  const wing = [el('div', 'vg-dones libres', box), el('div', 'vg-dones velados', box)];

  const makeSlot = (id, k, side) => {
    const s = el('div', 'vg-don', wing[side]);
    s.innerHTML = `<svg viewBox="0 0 64 80" class="vidrio"><path class="c" d="${ARCH}"/><path class="cl" d="${GLASS[id][0]}"/><path class="os" d="${GLASS[id][1]}"/><path class="h" d="${ARCH}"/><path class="p" d="${LEAD[id]}"/></svg><span class="vg-ico"></span><span class="vg-velo"></span><svg viewBox="0 0 64 80" class="marco"><path d="${ARCH}"/></svg><b class="vg-seg"></b><i class="vg-luz"></i>${LOCK}<kbd>${keyLabel(k)}</kbd>`;
    const cost = el('em', 'vg-coste', s);
    slots[id] = {
      s,
      cost,
      art: s.querySelector('.vg-ico'),
      num: s.querySelector('.vg-seg'),
      flash: s.querySelector('.vg-luz'),
      f: -1,
      t: '',
      n: -1,
    };
    slots[id].art.innerHTML = icon(id);
    s.style.setProperty('--el', color(id));
  };

  makeSlot('rayo', 'Q', 0);
  makeSlot('tierra', 'E', 0);
  makeSlot('hielo', 'R', 1);
  makeSlot('luz', 'F', 1);

  // ---------- vida, escudo y aliento
  const life = el('div', 'vg-vida', box);
  const track = el('div', 'vg-carril', life, '<s></s><i></i><u></u>');
  const [ghost, fill, plate] = track.children;
  const hpNum = el('b', 'vg-num', life);
  const shNum = el('b', 'vg-fe', life);
  const breath = el('div', 'vg-aliento', box, '<i></i>');
  const dash = el(
    'div',
    'vg-esquiva',
    box,
    `<span>${dashIcon}</span><kbd>${keyLabel('Espacio')}</kbd>`,
  );

  // ---------- llamas que vuelan del golpe a la vela
  const motes = Array.from({ length: 8 }, () => el('i', '', air));
  let mote = 0;
  const last = {
    kindled: 0,
    lit: -1,
    stage: -1,
    hp: -1,
    hpN: -1,
    sh: -1,
    shN: -1,
    st: -1,
    dash: -1,
  };

  function fly(from, to, n, dodge) {
    const a = from();
    const b = candles[Math.min(N - 1, to)].c.getBoundingClientRect();
    const amount = Math.max(1, Math.min(4, Math.round(n / 5)));

    for (let i = 0; i < amount; i++) {
      const m = motes[(mote = (mote + 1) % motes.length)];
      const bend = (i - (amount - 1) / 2) * 90;
      const mx = (a.x + b.x) / 2 + bend;
      const my = Math.max(a.y, b.y - 120) - 30 + Math.abs(bend) * 0.4;
      m.className = dodge ? 'e' : to < HALF ? 'n' : 'a';
      m.animate(
        [
          { transform: `translate(${a.x}px,${a.y}px) scale(.4)`, opacity: 0 },
          { transform: `translate(${mx}px,${my}px) scale(1.2)`, opacity: 1, offset: 0.45 },
          { transform: `translate(${b.x + 5}px,${b.y}px) scale(.5)`, opacity: 0.9 },
        ],
        { duration: 420 + i * 60, easing: 'cubic-bezier(.4,0,.7,1)' },
      );
    }
  }

  function paintCandles(v) {
    const lit = Math.min(N, Math.floor(v / CANDLE + 0.001));

    for (let i = 0; i < N; i++) {
      const c = candles[i];
      const part = Math.min(1, Math.max(0, v / CANDLE - i));
      const p = part >= 0.999 ? 1 : Math.round(part * 4) / 8;

      if (p === c.p) {
        continue;
      }

      const was = c.p;
      c.p = p;
      c.c.style.setProperty('--p', p);
      c.c.classList.toggle('on', p === 1);

      if (p === 1 && was >= 0) {
        c.c.lastChild.animate(
          [
            { opacity: 1, transform: 'scale(2.6)' },
            { opacity: 0, transform: 'scale(.6)' },
          ],
          {
            duration: 420,
            easing: 'ease-out',
          },
        );
      } else if (was === 1) {
        // se apaga: queda un hilo de humo
        c.c.lastChild.animate(
          [
            { opacity: 0.55, transform: 'translateY(0) scale(.5)' },
            { opacity: 0, transform: 'translateY(-26px) scale(1.7)' },
          ],
          { duration: 700, easing: 'ease-out' },
        );
      }
    }

    if (lit === last.lit) {
      return;
    }

    last.lit = lit;
    const stage = lit >= N ? 2 : lit >= HALF ? 1 : 0;
    // con seis se entreabre; con doce, de par en par
    door.style.setProperty(
      '--abre',
      stage === 2 ? 1 : stage ? 0.3 + (lit - HALF) * 0.035 : lit * 0.012,
    );
    door.style.setProperty('--noche', stage === 2 ? 0 : Math.min(1, 0.25 + lit * 0.125));
    door.style.setProperty('--alba', stage === 2 ? 1 : 0);

    if (stage !== last.stage) {
      const up = last.stage >= 0 && stage > last.stage;
      last.stage = stage;
      box.dataset.puerta = stage;
      word.textContent = ['', 'Medianoche', 'Alba'][stage];

      if (up) {
        door.animate([{ transform: 'scale(1.14)' }, { transform: 'scale(1)' }], {
          duration: 420,
          easing: 'cubic-bezier(.2,1.6,.4,1)',
        });
      }
    }
  }

  return {
    slots,
    show(on) {
      box.hidden = air.hidden = !on;
    },
    /** d: { v, max, hp, hpMax, sta, staMax, shield, shieldMax, holy, kindled, from } */
    update(d) {
      if (box.hidden) {
        return;
      }

      if (d.kindled && d.kindled.id !== last.kindled) {
        last.kindled = d.kindled.id;
        fly(d.from, Math.floor(d.v / CANDLE), d.kindled.n, d.kindled.from === 'esquiva');
      }

      paintCandles((d.v / d.max) * N * CANDLE);
      const hp = Math.round(Math.max(0, Math.min(1, d.hp / d.hpMax)) * 500) / 500;

      if (hp !== last.hp) {
        last.hp = hp;
        fill.style.transform = ghost.style.transform = `scaleX(${hp})`;
        life.classList.toggle('grave', hp < 0.3);
      }

      const n = Math.ceil(Math.max(0, d.hp));

      if (n !== last.hpN) {
        last.hpN = n;
        hpNum.textContent = n;
      }

      const sh = Math.round(Math.max(0, Math.min(1, d.shield / d.shieldMax)) * 200) / 200;

      if (sh !== last.sh) {
        life.classList.toggle('fe', sh > 0);
        life.classList.toggle('plena', sh >= 1);
        plate.style.transform = `scaleX(${sh})`;
        last.sh = sh;
      }

      const m = Math.ceil(Math.max(0, d.shield));

      if (m !== last.shN) {
        if (m > last.shN + 2) {
          plate.animate([{ filter: 'brightness(2.2)' }, { filter: 'brightness(1)' }], 260);
        }

        last.shN = m;
        shNum.textContent = m || '';
      }

      if (d.holy !== last.holy) {
        last.holy = d.holy;
        life.classList.toggle('santa', d.holy);
      }

      const st = Math.round(Math.max(0, Math.min(1, d.sta / d.staMax)) * 200) / 200;

      if (st !== last.st) {
        last.st = st;
        breath.firstChild.style.transform = `scaleX(${st})`;
        breath.classList.toggle('corto', st < 0.45);
      }
    },
    calls(set) {
      for (const id in slots) {
        slots[id].s.classList.toggle('llama', set.has(id));
      }
    },
    setCooldown(id, frac, secs) {
      if (id === 'dash') {
        const f = Math.round(Math.max(0, Math.min(1, frac || 0)) * 20) / 20;

        if (f !== last.dash) {
          last.dash = f;
          dash.style.setProperty('--f', f);
        }

        return;
      }

      const s = slots[id];

      if (!s) {
        return;
      }

      const f = secs > 0 ? Math.round(Math.max(0, Math.min(1, frac)) * 100) / 100 : 0;
      const t = f > 0 ? (secs < 1 ? secs.toFixed(1) : String(Math.ceil(secs))) : '';

      if (f !== s.f) {
        if (!f && s.f > 0) {
          this.flash(id);
        }

        s.f = f;
        s.s.style.setProperty('--f', f);
        s.s.classList.toggle('espera', f > 0);
      }

      if (t !== s.t) {
        s.num.textContent = s.t = t;
      }
    },
    /** n: Vigilia que pide; ok: si alcanza */
    cost(id, n, ok) {
      const s = slots[id];

      if (!s || (s.n === n && s.ok === ok)) {
        return;
      }

      if (s.n !== n) {
        s.n = n;
        const k = Math.ceil(n / CANDLE);
        s.cost.innerHTML = k ? '<i></i>'.repeat(k) : '';
        s.cost.setAttribute('aria-label', k ? `${k} velas` : '');
      }

      if (ok && s.ok === false) {
        this.flash(id);
      }

      s.ok = ok;
      s.s.classList.toggle('falta', !ok);
    },
    state(id, d) {
      if (id === 'sombra') {
        box.classList.toggle('sellada', !!d.locked);
        return;
      }

      const s = slots[id];
      s?.s.classList.toggle('cerrado', !!d.locked);

      if (s && s.el !== d.el) {
        s.el = d.el;
        s.art.innerHTML = icon(d.el);
        s.s.style.setProperty('--el', color(d.el));
      }
    },
    flash(id) {
      const s = slots[id];

      if (id === 'sombra') {
        door.animate([{ transform: 'translateY(-5px)' }, { transform: 'none' }], 220);
        return;
      }

      s?.flash.animate([{ opacity: 0.9 }, { opacity: 0 }], { duration: 380, easing: 'ease-out' });
      s?.s.animate([{ transform: 'translateY(-6px)' }, { transform: 'none' }], {
        duration: 240,
        easing: 'ease-out',
      });
    },
    /** faltan velas: tiemblan las que harían falta */
    deny(id) {
      const need = id === 'sombra' ? HALF : Math.ceil((slots[id]?.n || 0) / CANDLE);

      for (let i = Math.max(0, last.lit); i < need; i++) {
        candles[i].c.animate(
          [
            { transform: 'none' },
            { transform: 'translateX(-3px)' },
            { transform: 'translateX(3px)' },
            { transform: 'none' },
          ],
          { duration: 90, iterations: 3 },
        );
        candles[i].c.classList.add('pide');
        setTimeout(() => candles[i].c.classList.remove('pide'), 900);
      }
    },
    /** la definitiva: la puerta de la interfaz también se abre de golpe */
    cast(power) {
      const night = power < 1;
      door.classList.add('suelta');
      door.dataset.luz = night ? 'n' : 'a';
      setTimeout(() => door.classList.remove('suelta'), 2300);
    },
    key(code) {
      doorKey.innerHTML = keyLabel(code);
    },
  };
}
