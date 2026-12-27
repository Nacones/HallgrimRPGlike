// La primera lección, en La Víspera: el cuerpo recuerda cómo se pelea. Un inacabado se levanta y espera. Se puede dejar cruzando la reja o con L.
import { VIGIL, keepsVigil } from '../combat/vigil.js';
import { slotKey } from '../core/config.js';
import { both } from '../ui/glyphs.js';

const LS = 'hallgrim_aprendido';

export const aprendido = () => {
  try {
    return !!localStorage.getItem(LS);
  } catch {
    return false;
  }
};

export function createLeccion(X, R) {
  const { P, ui, sfx, spawnAt, getCls, V, EL } = X;
  let k = -1;
  let S = [];
  const b = {};
  let foe = null;
  let w = 0;
  let listo = false;
  let fin = null;
  const p0 = V();
  const m = (c) =>
    ({
      cazador: 'Dispara',
      mago: 'Lanza',
      guerrero: 'Golpea',
      sacerdote: 'Golpea',
      brujo: 'Siega',
      picaro: 'Apuñala',
    })[c];

  const pasos = () => {
    const c = getCls();
    const s = R.sig(c);
    const o = Object.keys(R.owned).find((e) => e !== s) || s;
    const key = (e) => slotKey(c, e);
    const vigil = keepsVigil(c);
    return [
      {
        t: 'Camina',
        d: `Muévete por la sala. ${both('El cursor marca', 'El stick derecho marca')} hacia dónde miras.`,
        k: 'W A S D',
        ok: () => Math.hypot(P.pos.x - p0.x, P.pos.z - p0.z) > 2.6,
      },
      {
        t: `${m(c)} tres veces`,
        d:
          c === 'cazador'
            ? 'Llevas cinco flechas. De cerca, el mismo gesto gira las cuchillas y te las devuelve.'
            : vigil
              ? 'Cada golpe que acierta te da escudo y enciende tu Vigilia: las doce velas de abajo.'
              : 'Cada golpe que acierta te devuelve pulso, la barra violeta.',
        k: 'Clic',
        foe: 1,
        ini: () => {
          b.g = P.golpes;
        },
        ok: () => P.golpes - b.g >= 3,
      },
      {
        t: 'Golpe fuerte',
        d:
          c === 'cazador'
            ? 'La flecha de sombra se carga medio latido y lo atraviesa todo. Gasta aliento, la barra gris.'
            : 'Mantén y suelta. Gasta aliento, la barra gris, y rompe la guardia.',
        k: 'Clic der',
        foe: 1,
        ini: () => {
          b.f = P.fuertes || 0;
        },
        ok: () => (P.fuertes || 0) > b.f,
      },
      {
        t: 'Esquiva',
        d: vigil
          ? 'Cuesta un tercio del aliento. En el último instante es una esquiva perfecta: te lo devuelve y enciende dos velas.'
          : 'Cuesta un tercio del aliento. Si lo agotas, jadeas. En el último instante es una esquiva perfecta y te lo devuelve.',
        k: 'Espacio',
        foe: 1,
        ataca: true,
        ini: () => {
          b.e = P.esquivas || 0;
        },
        ok: () => (P.esquivas || 0) > b.e,
      },
      {
        t: 'Para un golpe',
        d: vigil
          ? 'Pulsa justo cuando baje el arma. Te cura, ciega a los de alrededor y te da 40 de escudo.'
          : 'Pulsa justo cuando baje el arma. Es la defensa más barata y la que más pulso da.',
        k: 'Mayús',
        foe: 1,
        ataca: true,
        ini: () => {
          b.p = P.paradas || 0;
        },
        ok: () => (P.paradas || 0) > b.p,
      },
      {
        t: 'Usa tu don',
        d: vigil
          ? 'El Himno quema tres velas y todo tu escudo. El Martillo no gasta ninguna: solo espera su recarga. Los demás los vende el usurero.'
          : 'El número de la esquina es el pulso que cuesta. Deja al enemigo marcado con su elemento.',
        k: key(s),
        foe: 1,
        ini: () => {
          P.pulso = P.pulsoMax;
          X.limpiaDones();
          b.u = P.dones || 0;
        },
        ok: () => (P.dones || 0) > b.u,
      },
      {
        t: 'Combina',
        d: `Primero ${EL[s].label}, luego ${EL[o].label}. Dos elementos distintos sobre el mismo enemigo estallan${vigil ? '' : ', te devuelven pulso'} y parten las costras.`,
        k: `${key(s)} y ${key(o)}`,
        foe: 1,
        ini: () => {
          P.pulso = P.pulsoMax;
          X.limpiaDones();
          b.r = P.reac;
        },
        ok: () => {
          if (P.pulso < 60) {
            P.pulso = 60;
          }

          return P.reac > b.r;
        },
      },
      ...(vigil && R.owned.sombra
        ? [
            {
              t: 'Abre la puerta',
              d: 'Tu definitiva. Con seis velas se entreabre; con las doce se abre entera. La noche los arrastra y el alba los barre.',
              k: key('sombra'),
              foe: 1,
              ini: () => {
                P.pulso = VIGIL.max;
                X.limpiaDones();
                b.u = P.puertas || 0;
              },
              ok: () => (P.puertas || 0) > b.u,
            },
          ]
        : []),
    ];
  };

  const pinta = () => {
    const s = S[k];
    ui.cine.leccion(s ? { n: k + 1, de: S.length, t: s.t, d: s.d, k: s.k } : null);
  };

  const sig = () => {
    k++;
    w = 0;
    listo = false;

    if (k >= S.length) {
      return api.acaba(true);
    }

    S[k].ini?.();
    pinta();
  };

  const api = {
    get on() {
      return k >= 0;
    },
    get acosa() {
      return k >= 0 && !!S[k]?.ataca;
    },
    empieza(f) {
      S = pasos();
      k = -1;
      fin = f;
      p0.copy(P.pos);
      sig();
    },
    acaba(ok) {
      if (k < 0) {
        return;
      }

      k = -1;
      ui.cine.leccion(null);

      if (foe && !foe.dead) {
        foe.hp = 1;
        X.hurt(foe, 9, { el: null, noReact: true });
      }

      foe = null;

      try {
        localStorage.setItem(LS, '1');
      } catch {}

      P.pulso = keepsVigil(getCls()) ? 0 : P.pulsoMax;

      if (ok) {
        ui.cine.note('El cuerpo recuerda', 'Nadie te ha enseñado esto. ¿O sí?');
        sfx('fury_max');
      }

      const f = fin;
      fin = null;

      if (R.active) {
        f?.();
      }
    },
    update(dt) {
      if (k < 0) {
        return;
      }

      const s = S[k];

      if (s.foe && (!foe || foe.dead || foe.removed)) {
        if ((b.w = (b.w ?? 0.4) - dt) <= 0) {
          b.w = 1.2;
          foe = spawnAt('melee', -1.5, 0);

          if (foe) {
            foe.aware = true;
            foe.leccion = true;
            foe.maxHp = foe.hp = 900;
            foe._dk = 0.25;
            foe.element = 'tierra';
          }
        }
      } else if (foe && foe.hp < 300) {
        foe.hp = 900;
      }

      if (foe && !s.ataca) {
        foe.cool = Math.max(foe.cool || 0, 0.5);
      }

      if (!listo && s.ok()) {
        listo = true;
        w = 0.8;
        sfx('rune', P.pos, { pitch: 1.2 });
        ui.cine.leccion({
          n: k + 1,
          de: S.length,
          t: s.t,
          d: s.d,
          k: s.k,
          ok: true,
        });
      }

      if (listo && (w -= dt) <= 0) {
        sig();
      }
    },
  };
  return api;
}
