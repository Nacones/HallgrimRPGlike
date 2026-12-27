// EN CALMA: cómo espera cada campeón cuando no hay peligro cerca, y lo que hace para matar el rato.
// `pose` cambia solo lo que se afloja respecto de la guardia. En `pausas`, from(canal, t, …) suma a esa pose:
//  hip en metros · pel, tor y gaze en radianes · manos: azimut en grados (+ a su derecha), altura y distancia al pecho en metros.
import { pauseClips } from './pause-clips.js';

const turn = (t0, t1, n) => [t0, t1, n];

const CALM = {
  guerrero: {
    pose: {
      hip: [-0.025, -0.028, -0.01],
      hipR: [0, -0.16, 0.035],
      spR: [0, -0.04, -0.035],
      chR: [-0.03, -0.06, -0.02],
      hdR: [0, 0.24, 0.02],
      hR: [-0.4, 0.95, 0.09],
      dR: [-0.12, -0.6, 0.79],
      hL: [0.38, 1.04, 0.16],
      sN: [0.72, 0.05, 0.69],
      fR: [-0.18, 0, -0.13],
      aR: [0, -0.45],
      fL: [0.15, 0, 0.1],
      aL: [0, 0.2],
    },
    pausas: ({ from }) => [
      // golpea el escudo con la hoja y suelta el cuello
      {
        dur: 3.3,
        hip: [from('hip', 0.5, 0.02, -0.03, 0), from('hip', 1.5, 0.02, -0.04, 0.01)],
        pel: [from('pel', 0.5, 0, 0.12, -0.03), from('pel', 1.6, 0.02, 0.1, -0.03)],
        tor: [
          from('tor', 0.55, -0.06, -0.12, 0),
          from('tor', 0.8, 0.08, 0.14, 0),
          from('tor', 1.05, -0.03, -0.06, 0),
          from('tor', 1.3, 0.1, 0.16, 0),
          from('tor', 1.9, -0.05, 0, 0),
        ],
        gaze: [
          from('gaze', 0.6, 0.14, 0.12, 0),
          from('gaze', 1.4, 0.1, 0.1, 0),
          from('gaze', 2.0, 0.06, 0.1, 0.24),
          from('gaze', 2.35, 0.2, 0, 0),
          from('gaze', 2.7, 0.04, -0.1, -0.24),
        ],
        hL: [from('hL', 0.5, 26, 0.12, 0.04), from('hL', 1.4, 28, 0.12, 0.03)],
        sN: [from('sN', 0.5, 22, 0), from('sN', 1.4, 24, 0)],
        hR: [
          from('hR', 0.52, 16, 0.3, 0),
          from('hR', 0.76, -28, 0.22, -0.02),
          from('hR', 1.02, 14, 0.32, 0),
          from('hR', 1.26, -28, 0.22, -0.02),
          from('hR', 1.7, 4, 0.05, 0),
        ],
        dR: [
          from('dR', 0.52, -10, 98),
          from('dR', 0.76, -50, 50),
          from('dR', 1.02, -14, 100),
          from('dR', 1.26, -52, 50),
          from('dR', 1.75, -4, 6),
        ],
      },
      // se echa la espada al hombro y otea
      {
        dur: 4.2,
        hip: [from('hip', 0.8, -0.03, -0.02, -0.02), from('hip', 3, -0.035, -0.024, -0.02)],
        pel: [from('pel', 0.8, -0.04, -0.06, 0.04), from('pel', 3, -0.04, -0.04, 0.04)],
        tor: [from('tor', 0.8, -0.08, 0.05, -0.03), from('tor', 3, -0.08, -0.05, -0.03)],
        gaze: [
          from('gaze', 0.9, -0.05, 0.5, 0),
          from('gaze', 1.6, -0.03, 0.56, 0),
          from('gaze', 2.3, -0.05, -0.62, 0.03),
          from('gaze', 3, -0.03, -0.56, 0),
        ],
        hR: [from('hR', 0.75, 4, 0.36, -0.08), from('hR', 3.1, 4, 0.355, -0.08)],
        dR: [
          from('dR', 0.4, 6, 74),
          from('dR', 0.85, 10, 152),
          from('dR', 3.1, 10, 150),
          from('dR', 3.6, 6, 70),
        ],
      },
    ],
  },
  cazador: {
    pose: {
      hip: [-0.02, -0.045, -0.02],
      hipR: [0.02, -0.24, 0.03],
      spR: [0.02, -0.04, -0.02],
      chR: [0, -0.04, -0.01],
      hdR: [-0.03, 0.3, 0],
      hL: [0.45, 0.97, 0.16],
      dL: [0.14, 0.82, 0.55],
      hR: [-0.34, 0.97, 0.08],
      fR: [-0.16, 0, -0.17],
      fL: [0.14, 0, 0.14],
    },
    pausas: ({ from }) => [
      // hinca una rodilla, toca el rastro y levanta la vista
      {
        dur: 4.4,
        hip: [
          from('hip', 0.35, 0, -0.1, 0.01),
          from('hip', 0.95, 0.01, -0.46, 0.02),
          from('hip', 3.0, 0.01, -0.45, 0.03),
          from('hip', 3.6, 0, -0.08, 0),
        ],
        pel: [from('pel', 0.9, 0.3, 0.1, 0), from('pel', 3.0, 0.26, 0.06, 0)],
        tor: [
          from('tor', 0.95, 0.42, 0.12, 0.04),
          from('tor', 1.8, 0.4, 0.05, 0),
          from('tor', 2.4, 0.16, -0.1, 0),
          from('tor', 3.0, 0.18, 0.06, 0),
        ],
        gaze: [
          from('gaze', 0.9, 0.62, -0.12, 0),
          from('gaze', 1.7, 0.6, -0.1, 0),
          from('gaze', 2.2, -0.06, 0.5, 0),
          from('gaze', 2.7, -0.08, -0.45, 0),
          from('gaze', 3.2, 0, 0, 0),
        ],
        hR: [
          from('hR', 0.95, -22, -0.12, 0.2),
          from('hR', 1.3, -8, -0.14, 0.21),
          from('hR', 1.7, -26, -0.13, 0.2),
          from('hR', 2.3, -26, 0.06, 0.08),
          from('hR', 3.0, -20, 0.04, 0.06),
        ],
        hL: [from('hL', 1, -6, 0.05, 0.02), from('hL', 3, -6, 0.05, 0.02)],
        tR: [
          [0, 0, -0.75],
          [0.9, 0.75, -0.45],
          [3.0, 0.75, -0.45],
          [3.7, 0, -0.75],
        ],
      },
      // repasa el filo del arco con dos dedos
      {
        dur: 3.8,
        tor: [from('tor', 0.7, 0.08, 0.14, 0.02), from('tor', 2.8, 0.06, 0.1, 0.02)],
        gaze: [
          from('gaze', 0.7, 0.3, 0.22, 0.12),
          from('gaze', 1.7, 0.34, 0.1, 0.1),
          from('gaze', 2.6, 0.24, 0.3, 0.08),
        ],
        hL: [from('hL', 0.7, 26, 0.2, 0.03), from('hL', 2.8, 26, 0.2, 0.03)],
        dL: [from('dL', 0.7, 14, -28), from('dL', 2.8, 14, -28)],
        hR: [
          from('hR', 0.8, -58, 0.2, 0.06),
          from('hR', 1.6, -44, 0.3, 0.1),
          from('hR', 2.2, -60, 0.18, 0.05),
          from('hR', 2.8, -46, 0.3, 0.1),
        ],
      },
    ],
  },
  sacerdote: {
    pose: {
      hip: [0.02, -0.025, 0],
      hipR: [0, -0.14, 0.03],
      spR: [0, -0.05, -0.03],
      chR: [-0.02, -0.05, -0.02],
      hdR: [0, 0.22, 0],
      hR: [-0.42, 0.98, 0.12],
      dR: [-0.14, -0.28, 0.95],
      hL: [0.13, 1.06, 0.26],
      dL: [-0.4, 0.8, 0.3],
      fR: [-0.18, 0, -0.1],
      fL: [0.16, 0, 0.1],
    },
    pausas: ({ from }) => [
      // reza: inclina la cabeza y lleva la mano al pecho
      {
        dur: 4.6,
        hip: [from('hip', 0.9, 0, -0.03, 0), from('hip', 3.4, 0, -0.035, 0.005)],
        pel: [from('pel', 0.9, 0.05, 0.04, 0), from('pel', 3.4, 0.05, 0.03, 0)],
        tor: [from('tor', 1.0, 0.16, 0.05, 0), from('tor', 3.3, 0.2, 0.05, 0)],
        gaze: [
          from('gaze', 1.0, 0.52, -0.06, 0),
          from('gaze', 2.4, 0.6, -0.05, 0.03),
          from('gaze', 3.3, 0.5, -0.05, 0),
        ],
        hL: [from('hL', 1.0, 12, 0.24, -0.08), from('hL', 3.3, 12, 0.25, -0.08)],
        dL: [from('dL', 1.0, 20, 18), from('dL', 3.3, 20, 18)],
      },
      // alza el cetro al cielo, abre la otra mano y espera respuesta
      {
        dur: 4.4,
        hip: [from('hip', 0.9, 0, 0.012, -0.015), from('hip', 2.9, 0, 0.012, -0.018)],
        pel: [from('pel', 0.9, -0.04, -0.06, 0), from('pel', 2.9, -0.04, -0.05, 0)],
        tor: [
          from('tor', 0.45, 0.06, 0.08, 0),
          from('tor', 1.0, -0.16, -0.12, 0),
          from('tor', 2.9, -0.18, -0.1, 0),
          from('tor', 3.6, 0.04, 0, 0),
        ],
        gaze: [
          from('gaze', 0.5, 0.12, 0, 0),
          from('gaze', 1.1, -0.48, -0.12, 0),
          from('gaze', 2.8, -0.5, -0.08, 0.03),
          from('gaze', 3.6, 0.1, 0, 0),
        ],
        hR: [
          from('hR', 0.4, 6, -0.02, 0),
          from('hR', 1.05, 0, 0.62, 0.05),
          from('hR', 2.8, 0, 0.64, 0.05),
          from('hR', 3.5, 4, 0.05, 0.02),
        ],
        dR: [
          from('dR', 0.55, 0, 30),
          from('dR', 1.05, 0, 95),
          from('dR', 2.8, 0, 96),
          from('dR', 3.4, 0, 28),
        ],
        hL: [
          from('hL', 1.1, -34, 0.16, 0.14),
          from('hL', 2.8, -36, 0.2, 0.15),
          from('hL', 3.6, -6, 0, 0),
        ],
        hands: {
          L: [
            [0.7, 'bendicion'],
            [3.2, 'relajada'],
          ],
        },
      },
    ],
  },
  brujo: {
    pose: {
      hip: [-0.02, -0.075, -0.02],
      hipR: [0.06, -0.28, 0.03],
      spR: [0.12, -0.06, -0.03],
      chR: [0.18, -0.08, -0.02],
      hdR: [-0.26, 0.38, 0.06],
      hR: [-0.33, 1.38, 0.18],
      dR: [-0.2, 0.52, -0.83],
      hL: [0.4, 0.98, 0.18],
      dL: [0.15, -0.72, 0.6],
      fR: [-0.18, 0, -0.18],
      fL: [0.15, 0, 0.15],
    },
    pausas: ({ from }) => [
      // olfatea como el jaguar: baja, tantea el aire a un lado y a otro
      {
        dur: 4,
        hip: [
          from('hip', 0.6, 0.02, -0.16, 0.06),
          from('hip', 1.6, -0.05, -0.18, 0.08),
          from('hip', 2.6, 0.06, -0.17, 0.08),
          from('hip', 3.2, 0, -0.06, 0.02),
        ],
        pel: [from('pel', 0.7, 0.14, 0.1, 0), from('pel', 2.7, 0.14, -0.05, 0)],
        tor: [
          from('tor', 0.7, 0.24, 0.05, 0),
          from('tor', 1.5, 0.24, -0.26, 0.06),
          from('tor', 2.5, 0.24, 0.3, -0.06),
        ],
        gaze: [
          from('gaze', 0.6, 0.1, 0, 0),
          from('gaze', 1.0, -0.06, -0.3, 0.12),
          from('gaze', 1.25, 0.06, -0.42, 0.16),
          from('gaze', 1.5, -0.08, -0.5, 0.12),
          from('gaze', 2.1, -0.04, 0.3, -0.12),
          from('gaze', 2.35, 0.08, 0.46, -0.16),
          from('gaze', 2.6, -0.08, 0.5, -0.1),
          from('gaze', 3.2, -0.1, 0, 0),
        ],
        hL: [from('hL', 0.8, 10, 0.08, 0.1), from('hL', 2.6, 24, 0.06, 0.12)],
      },
      // se mira la garra y la cierra; el hombro se sacude
      {
        dur: 3.6,
        tor: [
          from('tor', 0.7, 0.04, 0.12, 0),
          from('tor', 1.9, 0.02, 0.1, 0),
          from('tor', 2.2, -0.06, -0.1, 0.1),
          from('tor', 2.45, 0.02, 0.1, -0.08),
          from('tor', 2.7, -0.04, -0.05, 0.04),
        ],
        gaze: [
          from('gaze', 0.7, 0.34, 0.06, -0.14),
          from('gaze', 1.8, 0.3, 0.04, -0.1),
          from('gaze', 2.3, -0.08, -0.1, 0.12),
        ],
        hL: [
          from('hL', 0.7, 34, 0.38, 0.02),
          from('hL', 1.3, 30, 0.4, 0.05),
          from('hL', 1.85, 32, 0.34, 0),
          from('hL', 2.4, 0, 0.06, 0),
        ],
        dL: [from('dL', 0.7, 30, 118), from('dL', 1.85, 40, 112), from('dL', 2.4, 0, 0)],
        hands: {
          L: [
            [0.4, 'garra'],
            [1.7, 'puno'],
            [2.3, 'garra'],
          ],
        },
      },
    ],
  },
  picaro: {
    pose: {
      hip: [-0.03, -0.075, -0.02],
      hipR: [0.04, -0.26, 0.05],
      spR: [0.06, -0.06, -0.04],
      chR: [0.04, -0.06, -0.03],
      hdR: [-0.12, 0.34, 0.03],
      hR: [-0.35, 0.98, 0.16],
      dR: [-0.1, -0.3, 0.95],
      hL: [0.33, 0.98, 0.14],
      bL: [0.12, -0.4, 0.9],
      fR: [-0.17, 0, -0.18],
      fL: [0.14, 0, 0.13],
    },
    pausas: ({ from }) => [
      // hace bailar la daga entre los dedos
      {
        dur: 3.4,
        hip: [from('hip', 0.6, -0.02, -0.02, 0), from('hip', 2.4, -0.025, -0.02, 0)],
        tor: [from('tor', 0.6, 0, 0.12, 0.03), from('tor', 2.4, 0.02, 0.1, 0.03)],
        gaze: [
          from('gaze', 0.6, 0.24, -0.16, 0.1),
          from('gaze', 1.6, 0.2, -0.14, 0.06),
          from('gaze', 2.3, -0.04, 0.3, 0),
        ],
        hR: [
          from('hR', 0.55, -22, 0.24, 0.08),
          from('hR', 0.8, -20, 0.27, 0.08),
          from('hR', 1.2, -24, 0.22, 0.08),
          from('hR', 1.6, -20, 0.27, 0.08),
          from('hR', 2.3, -22, 0.23, 0.07),
        ],
        dR: [from('dR', 0.55, -14, 60), from('dR', 2.3, -14, 60)],
        twirl: [turn(0.62, 1.12, 2), turn(1.35, 2.1, -3)],
      },
      // afila una hoja con la otra
      {
        dur: 3.8,
        hip: [from('hip', 0.6, 0, -0.04, 0), from('hip', 2.8, 0, -0.045, 0)],
        tor: [from('tor', 0.6, 0.14, 0.06, 0), from('tor', 2.8, 0.14, 0, 0)],
        gaze: [
          from('gaze', 0.6, 0.42, -0.1, 0),
          from('gaze', 2.0, 0.4, -0.1, 0.05),
          from('gaze', 2.7, -0.02, 0.2, 0),
        ],
        hL: [from('hL', 0.6, 36, 0.2, 0.02), from('hL', 2.5, 36, 0.2, 0.02)],
        hR: [
          from('hR', 0.6, -36, 0.26, 0.02),
          from('hR', 0.85, -14, 0.24, 0.1),
          from('hR', 1.2, -40, 0.27, 0.0),
          from('hR', 1.45, -14, 0.24, 0.1),
          from('hR', 1.8, -40, 0.27, 0.0),
          from('hR', 2.05, -10, 0.23, 0.12),
          from('hR', 2.6, -4, 0.05, 0.02),
        ],
        dR: [from('dR', 0.6, -58, 30), from('dR', 2.05, -54, 30), from('dR', 2.7, 0, 0)],
      },
    ],
  },
  mago: {
    pose: {
      hip: [0.03, -0.02, 0],
      hipR: [0, -0.15, 0.045],
      spR: [0, -0.05, -0.04],
      chR: [-0.02, -0.05, -0.03],
      hdR: [-0.02, 0.24, 0.04],
      hR: [-0.38, 1.12, 0.26],
      dR: [-0.03, 1, 0.05],
      hL: [0.27, 0.99, 0.12],
      fR: [-0.13, 0, -0.1],
      fL: [0.12, 0, 0.09],
    },
    pausas: ({ from }) => [
      // traza un círculo en el aire y lo sigue con la mirada
      {
        dur: 4.4,
        tor: [
          from('tor', 0.7, -0.03, 0.14, 0),
          from('tor', 1.6, 0.02, 0.02, 0.02),
          from('tor', 2.6, -0.04, 0.14, 0),
          from('tor', 3.4, 0, 0, 0),
        ],
        gaze: [
          from('gaze', 0.7, -0.1, 0.12, 0),
          from('gaze', 1.3, 0.08, 0.3, 0.05),
          from('gaze', 1.9, 0.14, -0.02, 0.05),
          from('gaze', 2.5, -0.12, -0.05, 0),
          from('gaze', 3.2, -0.1, 0.1, 0),
        ],
        hL: [
          from('hL', 0.7, 28, 0.42, 0.18),
          from('hL', 1.05, 8, 0.34, 0.2),
          from('hL', 1.4, 4, 0.16, 0.2),
          from('hL', 1.75, 26, 0.06, 0.2),
          from('hL', 2.1, 48, 0.16, 0.2),
          from('hL', 2.45, 46, 0.34, 0.2),
          from('hL', 2.8, 28, 0.42, 0.18),
          from('hL', 3.3, 20, 0.3, 0.1),
        ],
      },
      // hace girar el bastón y lo planta
      {
        dur: 3.4,
        hip: [
          from('hip', 0.5, 0, -0.02, -0.01),
          from('hip', 1.75, 0, -0.07, 0.03),
          from('hip', 2.2, 0, -0.01, 0),
        ],
        tor: [
          from('tor', 0.5, -0.04, -0.18, 0),
          from('tor', 1.3, 0, 0.05, 0),
          from('tor', 1.8, 0.1, 0.1, 0),
          from('tor', 2.4, -0.03, 0, 0),
        ],
        gaze: [from('gaze', 0.6, 0, -0.2, 0), from('gaze', 1.8, 0.06, 0, 0)],
        hR: [
          from('hR', 0.5, 2, 0.16, 0.08),
          from('hR', 1.4, -4, 0.2, 0.1),
          from('hR', 1.72, -4, -0.05, 0.04),
          from('hR', 2.2, 0, 0, 0),
        ],
        twirl: [turn(0.5, 1.5, 2)],
      },
    ],
  },
};

/** @returns {{ relax: object, clips: object }} pose de espera completa y sus pausas */
export function calm(id, IDLE) {
  const { pose, pausas } = CALM[id];
  const { bL, ...rest } = pose;
  const relax = { ...IDLE, ...rest };

  // la hoja izquierda del pícaro va montada al revés
  if (bL) {
    relax.dL = bL.map((x) => -x);
  }

  return { relax, clips: pauseClips(relax, pausas) };
}
