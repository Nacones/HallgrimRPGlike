// Botones que borran algo: la primera pulsación pregunta y la segunda confirma.
import { both, glyph } from './glyphs.js';

/** html de la pregunta, con la tecla o el botón que la confirma */
export const question = (t) =>
  `<span>${t}</span> ${both('Clic otra vez', `${glyph('A')} otra vez`)}`;

export function twice(b, ask, fn) {
  let label = '';

  const off = () => {
    if (b.classList.contains('arma')) {
      b.classList.remove('arma');
      b.innerHTML = label;
    }
  };

  b.onclick = () => {
    if (!b.classList.contains('arma')) {
      label = b.innerHTML;
      b.classList.add('arma');
      b.innerHTML = question(ask);
      return;
    }

    off();
    fn();
  };

  b.onblur = off;
  return b;
}

/** cancela la pregunta que esté abierta dentro de `box`. Dice si había una */
export function cancelQuestion(box) {
  const b = box.querySelector('button.arma');
  b?.onblur();
  return !!b;
}
