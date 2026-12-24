// Voces de los ecos: cada escena es un audio (assets/voices/<sala>/<verso>.mp3) con varios versos; el subtítulo sigue a quien habla. Sin audio, los versos salen igual.
import { voicesOf } from "./voice-files.js";
import { HISTORIA } from "./verses.js";

export function createNarrador({ audio, opts, root }) {
  const el = document.createElement("div");
  el.className = "nr";
  el.setAttribute("aria-live", "polite");
  el.innerHTML = "<b></b><p></p>";
  root.append(el);
  const cache = {};
  const wait = [];
  let cur = null;
  let tok = 0;
  let tm = 0;
  const api = {
    say,
    load,
    HISTORIA,
    onTurno: null,
    onFin: null,
    get on() {
      return !!cur;
    },
    get cual() {
      return cur && cur.id + cur.k;
    },
    get id() {
      return cur?.id;
    },
    stop() {
      wait.length = 0;
      tok++;

      if (cur) {
        fin(false);
      }
    },
  };

  function load(id) {
    return (cache[id] ||= Promise.resolve(voicesOf(id)));
  }

  /** parte un verso largo en renglones que duran lo que tarda en decirse cada uno */
  const renglones = (v) => {
    const L = v.t.match(/[^.:!?]+[.:!?]+/g).map((s) => s.trim());
    const G = [];

    for (const s of L) {
      const g = G[G.length - 1];

      if (g && g.length + s.length < 84) {
        G[G.length - 1] = g + " " + s;
      } else {
        G.push(s);
      }
    }

    const n = G.reduce((a, s) => a + s.length + 9, 0);
    let t = v.i;
    return G.map((s) => {
      const o = { s, t, q: v.q };
      t += ((s.length + 9) / n) * v.d;
      o.f = t;
      return o;
    });
  };

  const off = () => {
    el.classList.remove("on");
    clearInterval(tm);
  };

  function fin(natural) {
    const c = cur;
    cur = null;
    off();
    audio.callarVoz?.(natural ? 0 : 0.25);
    api.onTurno?.(null, c);
    c?.done?.(natural);
    api.onFin?.(c, natural);

    if (natural && wait.length) {
      const w = wait.shift();
      say(...w);
    }
  }

  /** o: {cola: espera a que acabe lo anterior, done} */
  function say(id, k, o = {}) {
    const h = HISTORIA[id]?.[k];

    if (!h) {
      return 0;
    }

    if (cur && o.cola) {
      wait.push([id, k, o]);
      return h.d;
    }

    if (cur) {
      wait.length = 0;
      fin(false);
    }

    const my = ++tok;
    cur = { id, k, done: o.done };
    load(id).then(async (m) => {
      if (my !== tok || !cur) {
        return;
      }

      const d = m[k] ? await audio.voz?.(m[k], opts.vozVol) : 0;

      if (my !== tok || !cur) {
        return;
      }

      const F = h.v.flatMap(renglones);
      const t0 = performance.now();
      let i = -1;
      let q = null;
      o.inicio?.();
      clearInterval(tm);

      const tick = () => {
        const t = (performance.now() - t0) / 1000;
        let j = i;

        while (j + 1 < F.length && F[j + 1].t <= t) {
          j++;
        }

        if (j !== i) {
          i = j;
          const f = F[i];
          el.firstChild.textContent = f.q;
          el.lastChild.textContent = f.s;
          el.classList.toggle("k", f.q === "Chronos");

          if (q !== f.q) {
            api.onTurno?.((q = f.q), cur);
          }
        }

        el.classList.toggle(
          "on",
          i >= 0 && opts.subtitulos !== false && t < F[i].f + 0.9,
        );

        if (t > (d || h.d) + 0.1) {
          fin(true);
        }
      };

      tick();
      tm = setInterval(tick, 80);
    });
    return h.d;
  }

  return api;
}
