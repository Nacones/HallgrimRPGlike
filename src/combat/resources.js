// Economía del combate. Aliento: esquivar, golpe fuerte y guardia. Pulso: las habilidades. El pulso no vuelve solo en la pelea: se gana pegando, parando y, sobre todo, combinando elementos.
import * as THREE from 'three';

/** cuerpo de cada clase: vida, aliento y lo que cuesta esquivar */
export const CUERPO = {
  guerrero: { hp: 1.08, sta: 100, dash: 43 },
  cazador: { hp: 0.95, sta: 105, dash: 40 },
  sacerdote: { hp: 1.02, sta: 92, dash: 43 },
  brujo: { hp: 0.97, sta: 96, dash: 41 },
  picaro: { hp: 0.88, sta: 118, dash: 36 },
  mago: { hp: 0.9, sta: 92, dash: 42 },
};
/** segundo don con el que empieza cada clase: junto al suyo ya hace una reacción */
export const PAREJA = {
  guerrero: 'fuego',
  cazador: 'hielo',
  sacerdote: 'rayo',
  brujo: 'fuego',
  picaro: 'hielo',
  mago: 'rayo',
};
/** el instante detenido: cuántos caben, cuánto dura y cuánto hay que esperar para el siguiente */
export const INSTANT = { max: 3, last: 2, rest: 12 };
export const PULSO = {
  max: 100,
  reposo: 14,
  pelea: 1.5,
  golpe: 3.4,
  fuerte: 9,
  parada: 22,
  perfecta: 14,
  reaccion: 22,
  baja: 4,
  repetir: 1.5,
  recarga: 1.12,
};
/** la Vigilia de Osvald, en lugar de pulso: doce velas que encienden los golpes y la esquiva perfecta */
export const VIGIL = {
  candle: 10,
  max: 120,
  /** media Vigilia: la definitiva ya se puede abrir, un 70 % más débil */
  half: 60,
  weak: 0.3,
  light: 5,
  finisher: 8,
  heavy: [9, 6],
  dodge: 20,
};

/** los textos comunes que hablan de pulso, con sus velas */
export const vigilWords = (text) =>
  text
    .replace(/\+(\d+) de pulso máximo/g, 'tus golpes encienden un $1 % más de Vigilia')
    .replace('te llenan el pulso', 'te encienden cinco velas')
    .replace(/(\d+) de pulso/g, '$1 de Vigilia')
    .replace(/no cuesta pulso/g, 'no gasta velas')
    .replace(/\bpulso\b/g, 'Vigilia');
export const CARCAJ = 5;
export const coste = (s) => (s.sig ? 24 : Math.round(Math.min(50, Math.max(28, 19 + s.cd * 1.35))));
/** Reliquias: cada una cambia cómo se juega */
export const REL = {
  colmillo: ['Colmillo Mellado', 'Cada reacción de elementos te cura un 5 % de la vida.'],
  hambre: ['Hambre Ajena', 'Cada enemigo que cae te da 10 de pulso.'],
  quieta: ['Hora Quieta', 'Una esquiva perfecta congela a los que tengas cerca.'],
  espejo: [
    'Espejo Sin Dueño',
    'Parar un golpe rompe el escudo de quien te lo dio y te da 15 de pulso más.',
  ],
  filo: ['Doble Filo', 'Haces un 30 % más de daño y recibes un 20 % más.'],
  ligera: ['Suela de Ceniza', 'Esquivar cuesta un 30 % menos de aliento.'],
  gota: ['Última Gota', 'Con menos de un tercio de vida, tus habilidades cuestan la mitad.'],
  avaro: ['Diente de Oro', 'Encuentras un 50 % más de oro.'],
  trenza: [
    'Trenza de Tres',
    'Si usas tres elementos distintos seguidos, el tercero no cuesta pulso.',
  ],
  cuerda: ['Cuerda Tensa', 'Tus recargas son un 20 % más cortas.'],
  raiz: ['Raíz Amarga', 'El golpe fuerte deja en el enemigo la marca de tu último elemento.'],
  brasa: ['Brasa Bebida', 'Tus pociones también te llenan el pulso.'],
  // las seis que esperan en La mesa larga
  vela: ['Cabo de Vela', 'Entras en cada sala con el pulso a la mitad, como poco.'],
  costura: ['Costura de Barro', 'Dejar una sala en paz te cura un 25 % más de vida.'],
  clavo: ['Clavo de Ataúd', 'Haces un 25 % más de daño a quien le queda menos de un tercio.'],
  sorbo: ['Primer Sorbo', 'La primera poción de cada sala no se gasta.'],
  diezmo: ['Diezmo', 'Cada enemigo marcado que cae te cura un 15 % de la vida.'],
  obolo: [
    'Óbolo del Barquero',
    'Cada 100 de oro que llevas encima dan un 4 % de daño, hasta un 20 %.',
  ],
};

/** esquirlas que giran alrededor de quien lleva costra: una sola malla para todos */
export function createCostras(scene, EL, n = 14, k = 6) {
  const m = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(0.15, 0).scale(0.55, 1.5, 0.28),
    new THREE.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      color: 0xffffff,
    }),
    n * k,
  );
  const M = new THREE.Matrix4();
  const Q = new THREE.Quaternion();
  const E = new THREE.Euler();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  const c = new THREE.Color();
  m.name = 'costras';
  m.frustumCulled = false;
  m.count = 0;
  m.renderOrder = 6;
  m.setColorAt(0, c);
  scene.add(m);
  return {
    m,
    update(L, t) {
      let i = 0;

      for (const e of L) {
        if (!(e.costra > 0) || e.dead || i >= n * k) {
          continue;
        }

        const f = e.costra / e.costraMax;
        const v = Math.max(1, Math.ceil(f * k));
        c.set(EL[e.shieldEl || e.element].color).multiplyScalar(0.95);

        for (let j = 0; j < v; j++) {
          const a = t * 1.1 + (j / k) * Math.PI * 2;
          const r = e.radius + 0.5;
          p.set(
            e.pos.x + Math.cos(a) * r,
            (e.height || 1.8) * (0.42 + 0.12 * Math.sin(t * 2 + j * 2)),
            e.pos.z + Math.sin(a) * r,
          );
          Q.setFromEuler(E.set(0.3, -a, 0.25));
          s.setScalar(0.9 + 0.5 * Math.min(1.4, e.radius));
          m.setMatrixAt(i, M.compose(p, Q, s));
          m.setColorAt(i++, c);
        }
      }

      if (!i) {
        m.setMatrixAt(0, M.makeTranslation(0, -60, 0));
        m.count = 1;

        if (!m.userData.z) {
          m.instanceMatrix.needsUpdate = true;
          m.userData.z = 1;
        }

        return;
      }

      m.userData.z = 0;
      m.count = i;

      {
        m.instanceMatrix.needsUpdate = true;
        m.instanceColor.needsUpdate = true;
      }
    },
  };
}
