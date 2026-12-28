// Dúos: dos habilidades seguidas en el orden justo y la segunda trae algo más. Tres por campeón. Solo nombres y reglas.

/** latidos que hay entre una y otra, y descanso de cada dúo */
export const DUO = { window: 3.5, rest: 12 };

/** hero → [primera, segunda, nombre, lo que hace] */
export const DUOS = {
  guerrero: [
    ['hielo', 'tierra', 'Alud', 'Hielo y roca avanzan juntos y aplastan todo delante de ti'],
    ['sombra', 'rayo', 'Tormenta Negra', 'Seis rayos caen a tu alrededor, de fuera hacia dentro'],
    ['fuego', 'luz', 'Sol de Forja', 'Un anillo de fuego te rodea y te da 40 de escudo'],
  ],
  cazador: [
    ['tierra', 'fuego', 'Bosque en Llamas', 'Tres hileras de fuego brotan hacia delante'],
    ['hielo', 'luz', 'Aurora Boreal', 'Siete flechas de luz helada en abanico'],
    ['sombra', 'rayo', 'Nube de Cuervos', 'Seis cuervos eléctricos salen a cazar'],
  ],
  sacerdote: [
    ['tierra', 'rayo', 'Campanario', 'Cuatro martillos caen en cruz y se cierran en el centro'],
    ['hielo', 'luz', 'Vidriera', 'El hielo salta en doce esquirlas y te cura 25'],
    ['luz', 'tierra', 'Procesión', 'Tres olas de luz salen del santuario'],
  ],
  brujo: [
    ['fuego', 'hielo', 'Fuego Fatuo', 'Cinco almas ardientes más, que te traen vida'],
    ['tierra', 'sombra', 'Garganta', 'La sima tiene dientes: muerde dos veces'],
    ['rayo', 'luz', 'Mal de Ojo', 'La mirada salta a ocho enemigos y los maldice'],
  ],
  picaro: [
    ['fuego', 'hielo', 'Lluvia de Brasas', 'Las dagas vuelven encendidas, en todas direcciones'],
    ['sombra', 'rayo', 'Siete Pasos', 'Siete cortes sobre los que tengas cerca'],
    ['tierra', 'luz', 'Campo de Espejos', 'Cada abrojo estalla en un destello que ciega'],
  ],
  mago: [
    [
      'hielo',
      'fuego',
      'Niebla de Vapor',
      'Donde cae el meteorito queda un vapor que ciega y quema',
    ],
    ['rayo', 'tierra', 'Cielo Caído', 'Cuatro rocas cargadas caen sobre los monolitos'],
    ['sombra', 'luz', 'Hora Doble', 'Una copia tuya dispara otro haz desde donde estabas'],
  ],
};

/** el dúo que despierta usar `slot` justo después de `last`, o null */
export const duoOf = (hero, last, slot) =>
  DUOS[hero]?.find(([a, b]) => a === last && b === slot) || null;

/** los dúos en los que participa una habilidad */
export const duosWith = (hero, slot) =>
  DUOS[hero]?.filter(([a, b]) => a === slot || b === slot) || [];
