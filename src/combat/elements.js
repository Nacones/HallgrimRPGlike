// Elementos: ventajas tipo piedra-papel-tijera y 15 reacciones. Edita aquí el balance de sinergias.
export const EL = {
  fuego: { label: 'Fuego', color: 0xff6a1f },
  hielo: { label: 'Hielo', color: 0x7cc6ea },
  rayo: { label: 'Rayo', color: 0xf5cf62 },
  tierra: { label: 'Tierra', color: 0x9aa35a },
  sombra: { label: 'Sombra', color: 0x9d68e6 },
  luz: { label: 'Luz', color: 0xffe7b8 },
};
export const ELS = Object.keys(EL);

const BEATS = {
  fuego: 'hielo',
  hielo: 'tierra',
  tierra: 'rayo',
  rayo: 'fuego',
  sombra: 'luz',
  luz: 'sombra',
};

export const chart = BEATS;

/** multiplicador de daño de un ataque `a` contra un enemigo de tipo `d` */
export function effect(a, d) {
  if (!a || !d) {
    return 1;
  }

  if (BEATS[a] === d) {
    return 1.6;
  }

  if (a === d || BEATS[d] === a) {
    return 0.6;
  }

  return 1;
}

const R = (id, a, b, name, desc) => ({ id, a, b, name, desc });

export const REACTIONS = [
  R('vapor', 'fuego', 'hielo', 'Choque de vapor', 'Estalla en una nube que ciega a los cercanos.'),
  R(
    'sobrecarga',
    'fuego',
    'rayo',
    'Sobrecarga',
    'Explosión que lanza por los aires a todo el grupo.',
  ),
  R('magma', 'fuego', 'tierra', 'Magma', 'Abre un charco de lava que quema 5 latidos.'),
  R(
    'fuego_negro',
    'fuego',
    'sombra',
    'Fuego negro',
    'Quemadura brutal que se contagia a los vecinos.',
  ),
  R('nova_solar', 'fuego', 'luz', 'Nova solar', 'Onda ardiente que daña y te cura.'),
  R(
    'superconductor',
    'hielo',
    'rayo',
    'Superconductor',
    'Relámpago que salta a 5 enemigos y los aturde.',
  ),
  R(
    'permafrost',
    'hielo',
    'tierra',
    'Permafrost',
    'Congela 3 s; el próximo golpe pesado lo hace añicos.',
  ),
  R('noche_eterna', 'hielo', 'sombra', 'Noche eterna', 'Congela y ralentiza a todos alrededor.'),
  R('prisma', 'hielo', 'luz', 'Prisma', 'El enemigo refracta 8 rayos en todas direcciones.'),
  R(
    'magnetismo',
    'rayo',
    'tierra',
    'Magnetismo',
    'Atrae a los enemigos hacia el objetivo y los aturde.',
  ),
  R(
    'tormenta_vacio',
    'rayo',
    'sombra',
    'Tormenta del vacío',
    'Tres descargas seguidas sobre enemigos al azar.',
  ),
  R('juicio_celeste', 'rayo', 'luz', 'Juicio celeste', 'Una columna del cielo con daño certero.'),
  R(
    'tumba',
    'tierra',
    'sombra',
    'Tumba',
    'Entierra al objetivo: lo atrapa y remata a los débiles.',
  ),
  R('floracion', 'tierra', 'luz', 'Floración', 'Atrapa con raíces, te cura y te da un escudo.'),
  R('eclipse', 'sombra', 'luz', 'Eclipse', 'El golpe más fuerte: 3 veces el daño en el objetivo.'),
];

const MAP = {};

for (const r of REACTIONS) {
  MAP[r.a + '+' + r.b] = MAP[r.b + '+' + r.a] = r;
}

export const reactionOf = (a, b) => (a && b && a !== b ? MAP[a + '+' + b] : null);
