// Luz y piedra de Annwn: verdes apagados, agua oscura y una luna que apenas pasa entre la niebla.
import { V3 } from './room-geometry.js';

const G = (lift, mid, gain, sat) => ({
  lift: V3(...lift),
  mid: V3(...mid),
  gain: V3(...gain),
  sat,
});

export const ANNWN_THEMES = {
  pantano: {
    m: [0.95, 0.7, 0.0, 0.2],
    hemi: 0x6c8270,
    hemiI: 2.3,
    moon: 0xa8d0b4,
    moonI: 1.5,
    grade: G([-0.003, 0.004, 0.004], [0.98, 1.02, 0.97], [1.02, 1.03, 0.9], 1.0),
    rune: [0.03, 0.09, 0.05],
    mist: [0.034, 0.05, 0.036],
    deep: [0.022, 0.05, 0.036],
    mote: [0.7, 1.1, 0.6],
  },
  caldero: {
    m: [0.8, 0.45, 0.1, 0.35],
    hemi: 0x7a7458,
    hemiI: 1.8,
    moon: 0xd8c890,
    moonI: 1.25,
    grade: G([0.001, 0.002, 0.002], [1.01, 1.01, 0.96], [1.06, 1.01, 0.88], 1.04),
    rune: [0.1, 0.08, 0.02],
    mist: [0.044, 0.044, 0.028],
    deep: [0.04, 0.046, 0.026],
    mote: [1.1, 0.95, 0.45],
  },
  hondo: {
    m: [0.7, 0.85, 0.0, 0.5],
    hemi: 0x6c7062,
    hemiI: 2.25,
    moon: 0xc8c890,
    moonI: 1.35,
    grade: G([0.002, 0.003, 0.0], [1.0, 1.01, 0.95], [1.05, 1.02, 0.86], 1.04),
    rune: [0.12, 0.1, 0.02],
    mist: [0.04, 0.042, 0.024],
    deep: [0.036, 0.04, 0.018],
    mote: [1.0, 0.95, 0.4],
  },
};
