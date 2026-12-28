// Selección con control o flechas dentro de un panel. Siempre hay algo marcado, y sigue marcado aunque el panel se redibuje.
const MARK = 'pf';

/** lo primero que conviene marcar en cada panel */
const START = [
  '.tl-e .on',
  '.tl-n.e-pu',
  '.hgp-shop .puede .buy',
  '.hgp-jar .buy',
  '.lb-i .on',
  '.eq-col .eq-slot:not(.vacio)',
  '.hgp-aequipo',
  '.hgp-body button',
];

export function createPanelFocus(box) {
  /** centro de lo último marcado: si desaparece, se marca lo que quede más cerca */
  let spot = null;
  // en ventanas estrechas se desplaza el panel entero y no la lista: vale el que de verdad se mueve
  const scroller = () => {
    const L = [...box.querySelectorAll('.hgp-repisas, .hgp-body, .hgp-lado, .tl-b, .hgp'), box];
    const real = L.filter(
      (e) =>
        e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(e).overflowY),
    );
    return real.find((e) => e.querySelector('.hgp-shop, .buy')) || real[0] || L[0];
  };
  const center = (e) => {
    const r = e.getBoundingClientRect();
    return [r.x + r.width / 2, r.y + r.height / 2];
  };

  /** las pestañas y «Volver» tienen botón propio (LB, RB y B): no cuentan */
  function items() {
    const choice = box.querySelector('.tl-e');
    return [...(choice || box).querySelectorAll('button:not(:disabled)')].filter(
      (b) => b.offsetParent && !b.closest('header'),
    );
  }

  const current = () => {
    const e = box.querySelector('.' + MARK) || document.activeElement;
    return items().includes(e) ? e : null;
  };

  function clear() {
    box.querySelectorAll('.' + MARK).forEach((e) => e.classList.remove(MARK));
  }

  function select(b) {
    if (!b) {
      return;
    }

    clear();
    b.classList.add(MARK);
    b.focus({ preventScroll: true });
    const card = b.closest('.hgp-shop article') || b;
    const s = scroller();

    if (s && s.scrollHeight > s.clientHeight) {
      // en la primera fila se enseña también el encabezado
      if (card.getBoundingClientRect().top + s.scrollTop < s.getBoundingClientRect().top + 260) {
        s.scrollTop = 0;
      }

      card.scrollIntoView({ block: 'nearest' });
    }

    spot = center(b);
  }

  function first() {
    const L = items();
    const q = START.map((k) => L.find((b) => b.matches(k))).find(Boolean);
    select(q || L[0]);
  }

  /** tras redibujar: lo mismo si sigue ahí; si no, lo más cercano */
  function restore() {
    const a = document.activeElement;
    const L = items();

    if (L.includes(a)) {
      return select(a);
    }

    if (!spot) {
      return first();
    }

    const far = (b) => {
      const [x, y] = center(b);
      return Math.hypot(x - spot[0], (y - spot[1]) * 1.5);
    };

    select(L.reduce((m, b) => (!m || far(b) < far(m) ? b : m), null));
  }

  function move(dir) {
    const c = current();

    if (!c) {
      return first();
    }

    const [x, y] = center(c);
    const flat = dir === 'left' || dir === 'right';
    let best = null;
    let bd = Infinity;

    for (const o of items()) {
      const [ox, oy] = center(o);
      const dx = ox - x;
      const dy = oy - y;
      const m = { left: -dx, right: dx, up: -dy, down: dy }[dir];
      const l = Math.abs(flat ? dy : dx);

      if (o !== c && m > 4 && m + l * 2.2 < bd) {
        bd = m + l * 2.2;
        best = o;
      }
    }

    select(best);
  }

  /** pulsa lo marcado. Si no había nada, solo lo marca: nunca se compra a ciegas */
  function press(secondary) {
    const c = current();

    if (!c) {
      return first();
    }

    select(c);

    if (secondary) {
      c.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
    } else {
      c.click();
    }

    if (!box.hidden) {
      restore();
    }
  }

  // con el mouse manda el puntero
  box.addEventListener('pointermove', (e) => {
    if (Math.abs(e.movementX) + Math.abs(e.movementY) > 5) {
      clear();
    }
  });

  return { first, move, press, clear, current, scroller };
}
