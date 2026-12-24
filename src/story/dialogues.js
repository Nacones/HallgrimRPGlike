// Lo que dicen los otros cinco junto al fuego. Sin voz: son los vivos, y los vivos hablan bajo. o = si bebiste su recuerdo, v = si se lo guardaste.
export const QUIEN = {
  guerrero: "Hallgrim",
  cazador: "Ylva",
  sacerdote: "Osvald",
  brujo: "Morvane",
  picaro: "Sigrun",
  mago: "Eldrid",
};
export const JUNTO = {
  guerrero: {
    u: [
      "La sopa está caliente. No preguntes de qué es.",
      "Cuando levanten el arma muy atrás, no corras. Espera, y para el golpe justo cuando baje. Se quedan con cara de haber olvidado algo.",
    ],
    a: [
      "He soñado que alguien me arropaba con una capa. Aún la llevo puesta.",
      "Si se cierra esa puerta y no salgo, no me esperen con la cena servida.",
    ],
    o: "Perdona. ¿Nos presentaron? Siéntate igual, que hay sitio.",
    v: "Me han dicho que ibas a beberte algo mío y no lo hiciste. No sé dar las gracias. Te he guardado el pan.",
  },
  cazador: {
    u: [
      "Cuenta las flechas antes que los enemigos. Las flechas se acaban.",
      "Hay piedras que no son de aquí. Una por sala. Brillan poco, en los rincones. Yo las recogería.",
    ],
    a: [
      "Pongo la oreja en esa puerta y alguien canta. Muy bajo. Siempre el mismo trozo.",
      "Escribo lo que pasa para que alguien se acuerde. Dime cómo quieres salir.",
    ],
    o: "Tu cara no está en mis páginas. Y yo las apunto todas.",
    v: "Te he puesto en el margen, donde pongo a los que quiero que duren.",
  },
  sacerdote: {
    u: [
      "He vuelto a servir siete cuencos. Ya no me corrijo.",
      "Un solo elemento contra una costra es rezarle a una pared. Pon dos distintos, uno encima del otro, y verás cómo se abre.",
    ],
    a: [
      "Si me ves de rodillas no estoy rezando. Estoy buscando el valor, que se me ha caído.",
      "Come algo antes de entrar. Nadie ha perdonado nunca con el estómago vacío.",
    ],
    o: "Bendito seas, forastero. Perdona que no recuerde tu nombre. Últimamente se me caen.",
    v: "Sé lo que pudiste hacer y no hiciste. Yo sí lo habría hecho. Gracias.",
  },
  brujo: {
    u: [
      "Todo don pide algo. Yo pago por adelantado y con lo mío.",
      "No gastes el pulso en el primero que se te ponga delante. El que importa viene siempre detrás.",
    ],
    a: [
      "He segado a mucha gente esta noche. Les he dicho el nombre a todos los que lo tenían.",
      "Cuando llegues a él, no lo odies. El odio tiembla en la mano.",
    ],
    o: "¿Me conoces? Yo a ti no. Qué raro. Tenía la mano levantada para saludarte.",
    v: "Conservo de ti una tarde entera. Con su luz y todo. No sabes lo que vale eso.",
  },
  picaro: {
    u: [
      "No me mires las manos. No te falta nada. Todavía.",
      "Esquivar cansa. Si esquivas por miedo te quedas sin aire. Esquiva cuando ya casi te toque: así te lo devuelven.",
    ],
    a: [
      "Le devolví la caja al viejo. Estaba vacía. Nueve huecos, del tamaño de una piedra. ¿Tú has visto alguna?",
      "Quien está sentado tras esa puerta se mueve como yo. O como Hallgrim. Depende de la noche.",
    ],
    o: "Bonita cara. ¿La has estrenado hoy? Porque yo no olvido a quien le he robado, y a ti no te he robado nunca.",
    v: "Dicen que devolviste lo mío sin abrirlo. Yo lo habría abierto. Yo me lo habría bebido.",
  },
  mago: {
    u: [
      "Fuego vence al hielo, el hielo a la tierra, la tierra al rayo y el rayo al fuego. Sombra y luz se odian entre sí. Está comprobado.",
      "Repetir el mismo elemento sale más caro cada vez. Los dones también se aburren.",
    ],
    a: [
      "Mi padre está detrás de esa puerta. He calculado cuatro maneras de saludarlo. Ninguna me cuadra.",
      "Si algo te cuesta la mitad, desconfía. Si te cuesta el doble, cuéntalo otra vez.",
    ],
    o: "Tengo tu nombre apuntado siete veces y no sé de quién es. Es muy molesto.",
    v: "Me sobra un recuerdo que daba por perdido. Lo he sumado dos veces. Es tuyo.",
  },
};
export const PIEDRAS = [
  "Mota",
  "Ceniza",
  "La Coja",
  "Pan de Ayer",
  "Nieve Sucia",
  "La Abuela",
  "Tropiezos",
  "La Nueva",
  "Buenas Noches",
];
export const JARRA =
  "Un frasco del Usurero, caído del estante. Dentro está todo lo que {q} recuerda de ti: la primera vez que se vieron, una broma mala, tu manera de sentarte junto al fuego.";
export const SN = {
  guerrero: "Esta noche recuerda la espada y el escudo",
  picaro: "Esta noche recuerda las dagas",
};
