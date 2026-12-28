// Capa de cine y acción: franjas, rótulos, consejos, indicaciones de tecla, anillos cronometrados y salto de escena.
import { both, cue } from './glyphs.js';

const mk = (c, p, h = '') => {
  const e = document.createElement('div');
  e.className = c;
  e.innerHTML = h;
  p.appendChild(e);
  return e;
};

export function createCine(root) {
  const el = mk('hc', root);
  const bars = mk('hc-bars', el, '<b></b><b></b>');
  const title = mk('hc-title', el, '<span></span><h2></h2><p></p><span></span>');
  const hint = mk('hc-hint', el);
  const note = mk('hc-note', el, '<b></b><small></small>');
  const pr = mk('hc-prompt', el, '<span></span><em></em>');
  const q = mk(
    'hc-qte',
    el,
    '<svg viewBox="-60 -60 120 120"><circle class="z" r="26"/><circle class="b" r="26"/><circle class="a" r="26"/></svg><span></span><em></em><u><s></s></u>',
  );
  const sk = mk('hc-skip', el, `${cue('Espacio')}<em>Saltar</em>`);

  const layer = mk('hc-puertas', el);
  const tms = {};

  const pop = (id, e, ms) => {
    e.classList.remove('on');
    void e.offsetWidth;
    e.classList.add('on');
    clearTimeout(tms[id]);
    tms[id] = setTimeout(() => e.classList.remove('on'), ms);
  };

  let pk = '';
  let qk = '';
  let resT = 0;
  let titleAt = -9e9;
  let later = 0;
  const hb = mk('hc-habla', el, '<b></b><p></p>');
  const lc = mk('hc-lec', el, '<small></small><b></b><span></span><p></p><i></i>');
  const api = {
    skipping: false,
    layer,
    habla(q, t) {
      hb.children[0].textContent = q;
      hb.children[1].textContent = t;
      hb.classList.remove('on');
      void hb.offsetWidth;
      hb.style.animationDuration = Math.max(4.5, t.length * 0.062) + 's';
      hb.classList.add('on');
    },
    leccion(o) {
      lc.classList.toggle('on', !!o);

      if (!o) {
        return;
      }

      const [n, b, k, p, i] = lc.children;
      n.textContent = `Lo que el cuerpo recuerda · ${o.n} de ${o.de}`;
      b.textContent = o.t;
      k.innerHTML = o.k
        .split(' y ')
        .map((q) => cue(q))
        .join('<em>y luego</em>');
      p.innerHTML = o.d;
      i.innerHTML = both('L: dejar la lección', 'Select: dejar la lección');
      lc.classList.toggle('ok', !!o.ok);
    },
    bars(v) {
      bars.classList.toggle('on', v);
      document.documentElement.classList.toggle('en-cine', v);
    },
    title(t, s = '') {
      title.children[1].textContent = t;
      title.children[2].textContent = s;
      title.classList.toggle('lg', t.length > 12);
      pop('t', title, 4200);
      titleAt = performance.now();
      hint.classList.remove('on');
    },
    /** consejo; si hay un rótulo en pantalla, espera a que se apague */
    hint(t) {
      const wait = titleAt + 3400 - performance.now();
      clearTimeout(later);

      if (wait > 0) {
        later = setTimeout(() => api.hint(t), wait + 30);
        return;
      }

      hint.textContent = t;
      pop('h', hint, 4600);
    },
    note(t, s = '') {
      note.children[0].textContent = t;
      note.children[1].textContent = s;
      pop('n', note, 2600);
    },
    prompt(o) {
      if (!o) {
        if (pk) {
          pr.classList.remove('on');
          pk = '';
        }

        return;
      }

      const k = o.key + o.label;

      if (k !== pk) {
        pk = k;
        pr.children[0].innerHTML = cue(o.key);
        pr.children[1].textContent = o.label;
        pr.classList.add('on');
      }

      pr.classList.toggle('far', !o.on);
      pr.style.transform = `translate(${o.x | 0}px,${o.y | 0}px) translate(-50%,-50%)`;
    },
    qte(o) {
      if (!o) {
        if (performance.now() > resT) {
          q.className = 'hc-qte';
          qk = '';
        } else {
          setTimeout(() => api.qte(null), 260);
        }

        return;
      }

      if (o.kind === 'bien' || o.kind === 'mal') {
        q.className = 'hc-qte on ' + o.kind;
        resT = performance.now() + 240;
        qk = '';
        return;
      }

      const k = o.kind + o.key;

      if (qk !== k) {
        qk = k;
        q.children[1].innerHTML = cue(o.key, o.kind === 'mash' ? 'A' : undefined);
        q.children[2].textContent = o.label || '';
        q.className = 'hc-qte on ' + o.kind;
      }

      if (o.kind === 'anillo') {
        const r = 56 - 38 * o.frac;
        const r0 = 56 - 38 * o.w0;
        const r1 = 56 - 38 * o.w1;
        const ok = o.frac >= o.w0 && o.frac <= o.w1;
        const [z, b, a] = q.querySelectorAll('circle');
        z.setAttribute('r', (r0 + r1) / 2);
        z.style.strokeWidth = Math.abs(r0 - r1);
        a.setAttribute('r', r);
        b.setAttribute('r', r1);
        q.classList.toggle('ya', ok);
        q.style.transform = `translate(${o.at.x | 0}px,${o.at.y | 0}px) translate(-50%,-50%)`;
      } else {
        q.style.transform = `translate(${(innerWidth / 2) | 0}px,${(innerHeight * 0.72) | 0}px) translate(-50%,-50%)`;
        q.lastElementChild.firstElementChild.style.width = o.frac * 100 + '%';
        q.style.setProperty('--t', o.time);
      }
    },
    skip(v) {
      api.skipping = v;
      sk.classList.toggle('on', v);
    },
    clear() {
      api.bars(false);
      api.prompt(null);
      resT = 0;
      api.qte(null);
      api.skip(false);

      for (const e of [title, hint, note, hb]) {
        e.classList.remove('on');
      }
    },
  };
  return api;
}
