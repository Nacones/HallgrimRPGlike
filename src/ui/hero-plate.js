// Placa del héroe: retrato, nombre, nivel y el camino de niveles que da la tierra que se cruza.
import { giftsAt } from '../run/progress.js';

const BASE = `${import.meta.env?.BASE_URL ?? './'}retratos/`;

const el = (tag, cls, parent, html) => {
  const e = document.createElement(tag);
  e.className = cls;

  if (html != null) {
    e.innerHTML = html;
  }

  parent?.append(e);
  return e;
};

const point = (r, a) => {
  const k = ((a - 90) * Math.PI) / 180;
  return `${(Math.cos(k) * r).toFixed(1)} ${(Math.sin(k) * r).toFixed(1)}`;
};

/** el aro deja sitio abajo para el sello del nivel */
const SWEEP = 142;
const arc = (r) => `M${point(r, -SWEEP)}A${r} ${r} 0 1 1 ${point(r, SWEEP)}`;

function ring() {
  let marks = '';

  for (let i = 1; i < 10; i++) {
    const a = -SWEEP + (SWEEP * 2 * i) / 10;
    marks += `M${point(47, a)}L${point(i === 5 ? 55 : 53, a)}`;
  }

  const rivets = [-SWEEP - 9, SWEEP + 9]
    .map((a) => `<circle class="rv" r="3.4" transform="translate(${point(50.5, a)})"/>`)
    .join('');

  return `<svg class="hp-ring" viewBox="-62 -62 124 124" aria-hidden="true">
<defs><linearGradient id="hpIron" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9854f"/><stop offset=".45" stop-color="#5d3f29"/><stop offset="1" stop-color="#2a1c15"/></linearGradient><radialGradient id="hpPit" cy=".38"><stop offset="0" stop-color="#3b3344"/><stop offset=".75" stop-color="#17131c"/><stop offset="1" stop-color="#0b090e"/></radialGradient></defs>
<circle class="rim" r="58"/><circle class="pit" r="45"/><path class="bed" d="${arc(50.5)}"/><path class="xp" pathLength="100" d="${arc(50.5)}"/><path class="mk" d="${marks}"/>${rivets}</svg>`;
}

export function createHeroPlate(parent) {
  const root = el('div', 'hg-vitals hp', parent);
  el('div', 'hp-slab', root, '<i></i>');
  const med = el('div', 'hp-med', root, ring());
  const face = el('div', 'hp-face', med);
  const seal = el('b', 'hp-seal', med);
  const body = el('div', 'hp-body', root);
  const title = el('div', 'hp-title', body, '<b></b><span></span>');
  const road = el('div', 'hp-road', body);
  const arc = med.querySelector('.xp');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let heroId = '';
  let shown = '';
  let level = 0;
  let stageKey = '';
  let steps = [];
  let filled = 0;

  /** cambia el retrato cuando ya está descargado, para que nunca se vea el hueco */
  function portrait(name) {
    if (name === shown) {
      return;
    }

    shown = name;
    const img = new Image();
    img.alt = '';
    img.src = `${BASE}${name}.webp`;
    img.decode().then(
      () => {
        if (shown !== name) {
          return;
        }

        const old = [...face.children];
        face.append(img);

        if (old.length && !reduced.matches) {
          img.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260 });
          setTimeout(() => old.forEach((o) => o.remove()), 260);
        } else {
          old.forEach((o) => o.remove());
        }
      },
      () => {},
    );
  }

  /** un peldaño por cada nivel que da esta tierra; los que traen dos dones llevan un rombo */
  function buildRoad(stage) {
    road.textContent = '';
    steps = [];

    for (let l = stage.from + 1; l <= stage.to; l++) {
      const s = el('i', giftsAt(l) > 1 ? 'dos' : '', road, '<u></u>');
      s.title = `Nivel ${l}`;
      steps.push([l, s.firstChild]);
    }

    el('small', '', road, `hasta ${stage.to}`);
  }

  const fillRing = (x) => {
    arc.style.strokeDasharray = `${(x * 100).toFixed(1)} 200`;
    arc.style.opacity = x > 0.005 ? 1 : 0;
  };

  return {
    root,
    body,
    /** quién es: nombre, oficio y su cenefa */
    hero(c) {
      root.classList.remove(`de-${heroId}`);
      heroId = c.id;
      root.classList.add(`de-${heroId}`);
      title.children[0].textContent = c.hero || c.label;
      title.children[1].textContent = c.hero ? c.label : '';
      portrait(`${heroId}_0`);
    },
    /** d: { lvl, xp, stage, face } dentro de una partida; nada fuera de ella */
    update(d) {
      root.classList.toggle('en-camino', !!d);

      if (!d) {
        level = 0;
        portrait(`${heroId}_0`);
        return;
      }

      portrait(`${heroId}_${d.face}`);
      const key = `${d.stage.from}-${d.stage.to}`;

      if (key !== stageKey) {
        stageKey = key;
        buildRoad(d.stage);
        filled = -1;
      }

      const at = Math.round((d.lvl + d.xp) * 200) / 200;

      if (d.lvl !== level) {
        level = d.lvl;
        seal.textContent = level;
      }

      if (at !== filled) {
        filled = at;
        fillRing(d.xp);

        for (const [l, bar] of steps) {
          const k = Math.max(0, Math.min(1, at - l + 1));
          bar.style.transform = `scaleX(${k.toFixed(3)})`;
          bar.parentNode.classList.toggle('on', k >= 1);
          bar.parentNode.classList.toggle('va', k > 0 && k < 1);
        }
      }
    },
    /** subida de nivel: el sello late, la losa se enciende y dice qué trae */
    levelUp(lvl, gifts) {
      const note = el(
        'p',
        'hp-sube',
        root,
        `<b>Nivel ${lvl}</b><span>${gifts > 1 ? `${gifts} dones por repartir` : 'Un don por repartir'}</span>`,
      );
      setTimeout(() => note.remove(), 4200);

      if (reduced.matches) {
        return;
      }

      root.classList.remove('sube');
      void root.offsetWidth;
      root.classList.add('sube');
      setTimeout(() => root.classList.remove('sube'), 1500);
    },
  };
}
