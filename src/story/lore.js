// Las personas de la historia, en lo que toca a la partida: votos, notas al margen, últimas palabras, usurero y epílogos. El libro entero está en book.js (sale de la carpeta story/).
export const VOTO = {
  testerarosa: 'Lleva hierro nuevo y ninguna historia. Ha venido a probar el filo.',
  guerrero: "Lleva un nombre prestado, y no recuerda de quién.",
  cazador: "Tardó tres lunas en nacer. Oye lo que ya se dijo.",
  sacerdote: "Cura sin medida. No queda nadie vivo que pueda olvidarlo.",
  brujo: "Paga con su sangre para no pagar con la memoria de otros.",
  picaro:
    "Durante tres latidos todos la olvidan. A eso lo llaman ser invisible.",
  mago: "Lleva la cuenta de lo que gasta. Cree que la tiene dominada.",
};
/** lo que cada quien piensa al entrar: sale bajo el nombre de la sala y queda al margen del Libro */
export const MARGEN = {
  guerrero: {
    umbral:
      "Siete cuencos. Le puse una piedra al que sobraba, para que no se enfriara. ¿Por qué hice eso?",
    cripta: "Un hombre que cuenta sus ovejas antes de irse. Eso es un hombre.",
    reloj: "Yo también estoy cansado. Y no he soltado nada.",
    fragua: "Conozco este olor. No he estado nunca aquí.",
    galeria: "Aquí esperó alguien que no se fue.",
    lecho: "Huele a casa. No tengo derecho a estar aquí.",
    fosa: "De aquí me sacó alguien. Aún tengo su capa.",
    vacio: "Tarareo algo. No sé quién me lo enseñó.",
    antesala: "Hay un frasco que no puedo mirar.",
    trono: "Las guardas de esa puerta pelean como me enseñaron a mí.",
    mesa: "Recoger la mesa. También yo lo hacía, de niño.",
    herida: "Tiene los ojos apretados, como quien hace trampas al dormirse.",
  },
  cazador: {
    umbral: "La reja deja pasar a uno. Pasaremos los seis.",
    cripta: "Pongo la oreja en la piedra y abajo corre un río de voces.",
    osario: "Le pregunté a Morvane el nombre de su madre. Tuvo que pensarlo.",
    reloj: "Los oí reírse. Fue lo peor.",
    galeria: "Tres lunas estuve en esta puerta. Hola, madre.",
    lecho: "Dicté esta página tres veces y rompí dos.",
    caida: "Los pájaros se callaron a mitad de la nota.",
    vacio: "Es un llanto. Todos creían que era el viento.",
    antesala: "Pesa como un hombre, y dentro no hay nada.",
    trono: "Yo sé tensar el arco porque alguien me puso la mano en el codo.",
    mesa: "Ella me habla a mí. Hago como que no la oigo.",
    herida: "No lo llames monstruo cuando grite.",
  },
  sacerdote: {
    umbral: "He servido siete. Me he equivocado. No lo recojo.",
    osario: "Tantos, y ninguno con el nombre puesto.",
    reloj: "Casi nadie ha tenido nunca una rueda que soltar.",
    mercado:
      "A mí los dones me salen gratis. Es lo peor que puedo decir de mi vida.",
    caida: "Prediqué sobre este cielo veinte domingos seguidos.",
    capilla: "Esta puerta la barnicé yo. Y la cerré yo.",
    fosa: "Partió el pan sin hacer cuentas. No sé de un milagro mejor.",
    vacio: "Perdóname, pequeño. Yo también te llamé castigo.",
    trono: "Aquí hay cuatro que cerraron su puerta. Conozco el gesto.",
    mesa: "Cuatro velas. Las soplo con respeto.",
    herida: "Voy a pedirle perdón mientras le pego. No sé hacer otra cosa.",
  },
  brujo: {
    umbral: "Diosa, vengo a reclamar. Trae tu filo, que yo traigo el mío.",
    cripta: "A los inacabados les hablo antes de segarlos. Se lo debo.",
    osario: "Runa, del valle de Hesk. Hacía queso y cantaba mal.",
    cisterna: "Agua que no corre. Muerte que no llega. Es la misma avaricia.",
    reloj: "Nos enseñaron que fue un arrebato. Lo hablaron con toda calma.",
    mercado: "Pago con mi sangre. Que nadie me olvide por una llama.",
    galeria: "Le dejaban leche en la ventana. A ella. Lo había olvidado.",
    capilla:
      "Uno se quitó el gorro para oír los nombres. A ese lo segué despacio.",
    lecho: "La odié treinta años. Tenía la voz cansada.",
    trono: "Que no los vean llegar. Eso sé hacerlo.",
    herida: "La buena muerte se da sin odio. Respira, Morvane.",
  },
  picaro: {
    umbral:
      "El cura no sabe contar. Yo tampoco he tocado el séptimo cuenco, y toco todo.",
    cripta: "Un muerto que cuenta ovejas. Y luego dicen que la rara soy yo.",
    cisterna: "Es mi río. Se lo dio de regalo.",
    reloj: "Salto, brazo, salto. Mi hermano Kol habría reído.",
    mercado: "Le he quitado una cajita. No suena a nada. No me miren así.",
    lecho: "No voy a robar nada aquí. Que conste.",
    fosa: "Medio pan para dos desconocidos. Yo le habría quitado el otro medio.",
    vacio: "Si te quedas quieta, aparta la mano para no pisarte.",
    antesala:
      "Nueve huecos. Y yo con los bolsillos llenos de piedras con nombre de oveja.",
    trono: "Ese revés es mío. Me lo enseñó alguien. Alguien.",
    mesa: "No tenía ni a quién robarle.",
    herida: "Lloro de rabia. De rabia, he dicho.",
  },
  mago: {
    umbral: "Seis nombres, siete cuencos. Alguien ha sumado mal, y yo no soy.",
    osario:
      "Doscientas veces en una noche. Lo compruebo dos veces y ojalá me equivocara.",
    reloj: "Una rueda sin nadie que empuje. No debería moverse. Se mueve.",
    mercado: "Tengo mis gastos bajo control. Está todo apuntado.",
    lecho: "Uno. Lo dijo. Aquí se rompe la cuenta.",
    caida: "Nunca llegó al siguiente. Dame la tablilla.",
    vacio: "Ya sé qué número falta. No se lo digo a los demás.",
    antesala: "Mi padre siempre decía que aún estaba comprobando.",
    trono:
      "Mi padre bajó por aquí hace once inviernos. Me conocerá por la voz.",
    mesa: "El escriba buscó la palabra más dulce. Fue la que lo rompió todo.",
    herida: "Late una vez. Siempre la misma vez.",
  },
};
export const PASO_JEFE = {
  coloso: "Construyó una muralla, y mandó cerrarla con su mujer fuera.",
  reina: "Sostiene una ola en alto sobre tres mil bocas abiertas.",
  heraldo: "Sabe lo que falta en la cuenta del mundo. Lo calló.",
  legendario: "No consigues recordar dónde lo has visto.",
  vharos: "Le sacaron los ojos para que no contara. Aprendió a oír quién miente.",
  jepri: "Empujó el sol hasta que nadie le dio las gracias. Ahora lo suelta cuesta abajo.",
  sobek: "El río le pidió que contara a los ahogados. Se cansó de contar y empezó a elegir.",
  serket: "Curó mil picaduras. A la que llevaba en el pecho nadie le puso la mano.",
  dullahan: "Perdió la cabeza por su rey. El rey preguntó de quién era.",
  uisge: "Deja que lo monten los niños. Siempre cabe uno más en el lomo.",
  crom: "Le llevaban lo primero de cada casa. Nunca pidió nada. Nadie se lo preguntó.",
  cernunnos: "Guardaba la puerta entre cazar y ser cazado. Se cansó de avisar.",
  morrigan: "Lava la ropa de los que van a morir. Hoy lleva la tuya al hombro.",
  balor: "Miró tanto que olvidó cómo se cierra un ojo.",
  morghat: "Un ejército soltó sus escudos para poder seguir. Él los recogió todos.",
  apofis: "No odia la luz. Tiene hambre, y es lo único que brilla.",
};
/** últimas palabras: título, texto y, si hace falta, según quién lo venza */
export const ADIOS = {
  jepri: ["Jepri", "«¿Quién lo sube mañana?»"],
  sobek: ["Sobek", "«Baja el agua. Mira cuántos nombres hay en el fondo.»"],
  serket: ["Serket", "«Ponme la mano aquí. Así. Ya no arde.»"],
  apofis: ["Apofis", "«Tenía frío. Nada más que eso.»"],
  dullahan: ["Dullahan", "«Ya no me acuerdo del tuyo. Qué alivio.»"],
  uisge: ["Each-Uisge", "«Nadie había bajado nunca. Todos se quedaban en el fondo.»"],
  crom: ["Crom Cruach", "«Levántate. Nadie tenía que arrodillarse.»"],
  cernunnos: ["Cernunnos", "«Escucha. Han vuelto a cantar.»"],
  morrigan: ["La Morrígan", "«Lavé tu camisa tres veces. No sale. Póntela.»"],
  balor: ["Balor", "«Por fin. Qué oscuro. Qué descanso.»"],
  morghat: ["Mórghat", "«Tómalo. Pesaba más de lo que valía.»"],
  vharos: ["Vharos", "«Qué callado estás. Así sonaba la casa antes.»"],
  coloso: ["Vörnir", "«Cierra al salir. Pero mira primero si viene alguien.»"],
  reina: [
    "Ysolde",
    "«¿Arriba es de noche? Entonces ahora. Que no lo vean llegar.»",
  ],
  heraldo: [
    "Ósk",
    "«Falta el que sigue. Yo lo sabía, y me callé.»",
    {
      mago: "«Tuve a alguien que se sabía las estrellas mejor que yo. Era así de alta.»",
    },
  ],
  legendario: [
    "Hallgrim",
    "Rompes la cera del frasco. Así se llamaba. Lo has sabido siempre.",
    {
      guerrero:
        "«Mira qué bien te queda», dice. Era su nombre. Te lo había prestado.",
    },
  ],
};
export const USURERO = [
  "«Vendo instantes. Los compro también, si tienen sueño dentro.»",
  "«Esa repisa no. El frasco de cera negra es una prenda.»",
  "«Cada don lo paga alguien que te quiso. Yo solo guardo los frascos.»",
  "«El oro no recuerda nada. Por eso lo acepto.»",
  "«¿Dormir? Cuéntame cómo es.»",
];
export const EBBE = [
  "«Mota. Ceniza. La Coja. Pan de Ayer. Me faltan cinco, y siempre me faltan.»",
  "«Se le acabó el nombre antes que las ganas. Dáselo cuando ya no le haga falta.»",
  "«Ochenta inviernos tenía. Luego me regalaron un latido.»",
];
export const EPILOGO = {
  guerrero:
    "Hallgrim subió sin escudo. Quiso devolver el nombre, y el otro le dijo que se lo quedara. Que se lo contara a alguien.",
  cazador:
    "Ylva aprendió a escribir para que esto quedara escrito. Donde los ríos vuelven a correr hay una mujer que cada mañana le pregunta cómo se conocieron. Y ella se lo cuenta.",
  sacerdote:
    "Osvald ya no cura. Dice que ahora le saldría caro. Lo dice muy serio, y se le escapa la sonrisa.",
  brujo:
    "Morvane volvió al valle de Hesk con la hoz y un saco de semillas. La hoz es para el trigo.",
  picaro:
    "Sigrun se quedó junto a Ebbe hasta la novena piedra. Vio entrar a una mujer azul, muy cansada, y por una vez no dijo nada. Lleva las nueve piedras siempre encima.",
  mago: "Eldrid mira de noche al sitio donde faltaba una estrella. Ya no falta. En la tablilla le ha puesto un nombre que es un número.",
};
