// Medidores de los grandes combates: marcas acumuladas, cuentas atrás y posturas que hay que romper a tiempo.
import { cue } from './glyphs.js';

/** tecla y botón del control que marca lo mismo */
const SEQ = { KeyW: ['W', 'Y'], KeyA: ['A', 'X'], KeyS: ['S', 'A'], KeyD: ['D', 'B'] };

const mk = (c, p) => {
  const e = document.createElement('div');
  e.className = c;
  p.appendChild(e);
  return e;
};

export function createEncounter(root) {
  const el = mk('enc', root);
  const fav = mk('fav', root);
  const card = mk('enc-m', el);
  card.hidden = true;
  const tags = {};
  const rows = {};
  let sq = null;
  let mk0 = '';
  let fk = '';

  const api = {
    /** lo que hay que hacer ahora. `o`: {title, todo, step, done, tone} o null para quitarla */
    mission(o) {
      const key = o ? `${o.title}|${o.todo}|${o.tone || ''}` : '';

      if (key !== mk0) {
        const fresh = o && key.split('|')[1] !== mk0.split('|')[1];
        mk0 = key;
        card.hidden = !o;

        if (o) {
          card.className = 'enc-m ' + (o.tone || '');
          card.innerHTML = `<small>${o.title}</small><b>${o.todo}</b><p></p>`;

          if (fresh) {
            void card.offsetWidth;
            card.classList.add('nueva');
          }
        }
      }

      if (o) {
        card.lastChild.textContent = o.step || '';
        card.lastChild.hidden = !o.step;
      }
    },
    /** rótulo pegado a un punto de la sala */
    tag(id, text, x, y, color) {
      let e = tags[id];

      if (!text) {
        e?.remove();
        delete tags[id];
        return;
      }

      if (!e) {
        e = tags[id] = mk('enc-t', root);
      }

      if (e.textContent !== text) {
        e.textContent = text;
        e.style.color = color;
      }

      const w = innerWidth;
      const h = innerHeight;
      e.style.transform = `translate(-50%, -100%) translate(${Math.max(70, Math.min(w - 70, x)).toFixed(0)}px, ${Math.max(150, Math.min(h - 210, y)).toFixed(0)}px)`;
    },
    /** `o`: {label, frac, color, tone} para una barra, o {label, n, max, color} para marcas sueltas */
    set(id, o) {
      let r = rows[id];

      if (!r) {
        const d = mk('enc-r', el);
        d.innerHTML = '<small></small><div class="enc-b"><i></i></div><div class="enc-p"></div>';
        r = rows[id] = { d, key: '' };
      }

      const [label, bar, pips] = r.d.children;
      const pip = o.max > 0;
      const key = o.label + '|' + (pip ? o.n + '/' + o.max : '') + o.color + (o.tone || '');

      if (r.key !== key) {
        r.key = key;
        label.textContent = o.label;
        r.d.className = 'enc-r ' + (o.tone || '');
        r.d.style.setProperty('--c', o.color || '#ffc46a');
        bar.hidden = pip;
        pips.hidden = !pip;

        if (pip) {
          pips.innerHTML = Array.from(
            { length: o.max },
            (_, i) => `<i class="${i < o.n ? 'on' : ''}"></i>`,
          ).join('');
        }
      }

      if (!pip) {
        bar.firstChild.style.transform = `scaleX(${Math.max(0, Math.min(1, o.frac)).toFixed(3)})`;
      }
    },
    clear(id) {
      for (const k of id ? [id] : Object.keys(rows)) {
        rows[k]?.d.remove();
        delete rows[k];
      }

      if (!id) {
        api.mission(null);

        for (const k in tags) {
          api.tag(k, null);
        }

        api.seq(null);
      }
    },
    /** teclas que hay que marcar en orden */
    seq(list, at = 0, frac = 1, bad = false) {
      if (!list) {
        sq?.remove();
        sq = null;
        return;
      }

      if (!sq) {
        sq = mk('enc-s', root);
        sq.innerHTML = `<div>${list.map((k) => `<span>${cue(SEQ[k][0], SEQ[k][1])}</span>`).join('')}</div><u><i></i></u>`;
      }

      sq.classList.toggle('mal', bad);
      [...sq.firstChild.children].forEach((e, i) => {
        e.className = i < at ? 'ok' : i === at ? 'ya' : '';
      });
      sq.lastChild.firstChild.style.transform = `scaleX(${Math.max(0, frac)})`;
    },
    /** los tres favores y su carga */
    favor(f) {
      const key = f ? `${Math.floor(f.charge / 2)}${f.list[0].name}` : '';

      if (key === fk) {
        return;
      }

      fk = key;
      fav.hidden = !f;

      if (f) {
        const full = f.charge >= 100;
        fav.className = 'fav' + (full ? ' lleno' : '');
        fav.innerHTML = `<small>Favor de los dioses</small><u><i style="transform:scaleX(${f.charge / 100})"></i></u><div>${f.list
          .map(
            (q, i) =>
              `<span>${cue(q.k, ['LT LEFT', 'LT UP', 'LT RIGHT'][i])}<b>${q.name}</b></span>`,
          )
          .join('')}</div>`;
      }
    },
  };
  fav.hidden = true;
  return api;
}
