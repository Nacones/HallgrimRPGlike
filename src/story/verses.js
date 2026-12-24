// El Libro de Horas: quince cantos en la voz de los ecos. Lo generan tools/story/script.py y build_voices.py junto con los audios.
export const PARTES = {
  umbral: ["Primera parte", "Las horas enteras"],
  mercado: ["Segunda parte", "Las horas robadas"],
  fosa: ["Tercera parte", "Las horas rotas"],
};
export const CANTO = {
  umbral: ["I", "Antes de la cuenta"],
  cripta: ["II", "El pastor"],
  osario: ["III", "Los huesos, según él"],
  cisterna: ["III", "El río, según ella"],
  reloj: ["IV", "La rueda y el filo"],
  mercado: ["V", "El precio"],
  fragua: ["VI", "El herrero, según él"],
  galeria: ["VI", "La niña, según ella"],
  lecho: ["VII", "Uno"],
  caida: ["VIII", "El techo de los mundos"],
  capilla: ["IX", "El último canto"],
  fosa: ["X", "El pan"],
  vacio: ["XI", "Debajo de la mesa"],
  antesala: ["XII", "Nueve piedras"],
  trono: ["XIII", "El séptimo cuenco"],
  mesa: ["XIV", "La cena"],
  herida: ["XV", "La canción que no pasa del uno"],
  final: ["XVI", "Dos"],
};
export const HISTORIA = {
  umbral: {
    e: {
      d: 23.98,
      v: [
        {
          q: "Chronos",
          t: "Yo soy Chronos. Soy el número. Todo lo que existe se gasta, porque yo lo cuento.",
          i: 0.15,
          d: 5.04,
        },
        {
          q: "Kālī",
          t: "Yo soy Kālī. Soy el silencio entre un número y el siguiente. Sin mí, nada termina.",
          i: 5.94,
          d: 6.52,
        },
        {
          q: "Chronos",
          t: "La ley era una sola: que el número y el silencio no se tocaran.",
          i: 13.11,
          d: 4.04,
        },
        {
          q: "Kālī",
          t: "Nos tocamos. Escucha lo que costó.",
          i: 17.9,
          d: 2.68,
        },
      ],
    },
  },
  cripta: {
    e: {
      d: 39.24,
      v: [
        {
          q: "Kālī",
          t: "Nos conocimos sobre un moribundo. Se llamaba Ebbe. Tenía nueve ovejas, y las contaba para no irse sin ellas.",
          i: 0.15,
          d: 8.11,
        },
        {
          q: "Chronos",
          t: "Ochenta inviernos había dejado yo sobre su espalda. No supe quitarle ninguno.",
          i: 8.91,
          d: 5.52,
        },
        {
          q: "Kālī",
          t: "Levanté el filo. Y tú dijiste una palabra que ningún dios me había dicho. Dijiste: espera.",
          i: 15.23,
          d: 7.93,
        },
        {
          q: "Chronos",
          t: "Esperaste. Un latido. Y la nieve se quedó quieta en el aire.",
          i: 23.96,
          d: 3.99,
        },
        {
          q: "Kālī",
          t: "Le regalamos un latido, y con él le robamos la muerte. Nunca volvimos a devolvérsela.",
          i: 28.75,
          d: 6.99,
        },
      ],
    },
  },
  osario: {
    e: {
      d: 24.68,
      v: [
        {
          q: "Chronos",
          t: "Cada muerte era la única puerta por la que tú podías venir. Así que abrí puertas.",
          i: 0.15,
          d: 5.7,
        },
        {
          q: "Chronos",
          t: "Adelanté el invierno sobre un valle entero, y viniste doscientas veces en una noche.",
          i: 6.6,
          d: 6.46,
        },
        {
          q: "Kālī",
          t: "Y yo venía. Con cada muerto, venía.",
          i: 14.06,
          d: 3.2,
        },
        {
          q: "Chronos",
          t: "Cada hueso que pisas es una vez que quise verte.",
          i: 18.21,
          d: 2.87,
        },
      ],
    },
  },
  cisterna: {
    e: {
      d: 25.54,
      v: [
        {
          q: "Kālī",
          t: "Aquí bajaba a lavar el filo. No miraba el agua. Miraba si venías.",
          i: 0.15,
          d: 4.89,
        },
        {
          q: "Chronos",
          t: "Detuve este río para ti. Todo él. Ni una onda. Fue mi primera ofrenda.",
          i: 5.69,
          d: 5.07,
        },
        {
          q: "Kālī",
          t: "Vi mi rostro, por primera vez, sin que temblara.",
          i: 11.56,
          d: 3.82,
        },
        {
          q: "Chronos",
          t: "Y arriba, un pueblo entero murió de sed.",
          i: 16.33,
          d: 2.39,
        },
        {
          q: "Kālī",
          t: "Lo supe después. Y volví igual.",
          i: 19.41,
          d: 2.63,
        },
      ],
    },
  },
  reloj: {
    e: {
      d: 26.82,
      v: [
        {
          q: "Chronos",
          t: "Esta es la Rueda de las Horas. Si la suelto, no habrá mañana.",
          i: 0.15,
          d: 4.05,
        },
        {
          q: "Kālī",
          t: "Si yo suelto el filo, nadie podrá morir. Todo gritará para siempre.",
          i: 4.95,
          d: 4.93,
        },
        {
          q: "Chronos",
          t: "Una noche. Solo una noche.",
          i: 10.53,
          d: 1.84,
        },
        {
          q: "Kālī",
          t: "Una noche no existe, si nadie la cuenta.",
          i: 13.18,
          d: 2.88,
        },
        {
          q: "Chronos",
          t: "Solté la rueda.",
          i: 16.85,
          d: 0.86,
        },
        {
          q: "Kālī",
          t: "Y yo solté el filo.",
          i: 18.67,
          d: 1.45,
        },
        {
          q: "Kālī",
          t: "Que nadie diga que fue ignorancia.",
          i: 21.06,
          d: 2.26,
        },
      ],
    },
  },
  mercado: {
    e: {
      d: 27.87,
      v: [
        {
          q: "Kālī",
          t: "Buscamos un lugar donde no nos alcanzara ninguna hora. No existía. Lo arrancamos.",
          i: 0.15,
          d: 6.89,
        },
        {
          q: "Chronos",
          t: "Un hueco entre un latido y el siguiente, del tamaño de dos cuerpos.",
          i: 7.84,
          d: 4.81,
        },
        {
          q: "Kālī",
          t: "Pusimos un lecho. Pusimos una mesa. Yo, que nunca había puesto una mesa.",
          i: 13.45,
          d: 5.96,
        },
        {
          q: "Chronos",
          t: "No preguntamos de qué muro lo arrancábamos. Era el que sostenía los cielos.",
          i: 20.21,
          d: 4.36,
        },
      ],
    },
  },
  fragua: {
    e: {
      d: 29.46,
      v: [
        {
          q: "Chronos",
          t: "La primera noche que falté, un herrero moría con el martillo en alto. La muerte no vino, porque dormía en mis brazos.",
          i: 0.15,
          d: 7.92,
        },
        {
          q: "Kālī",
          t: "Quedó de pie. Ardiendo. Con los ojos abiertos.",
          i: 8.82,
          d: 3.81,
        },
        {
          q: "Chronos",
          t: "Siete noches. Su hijo nos rezó las siete. No pedía que lo salváramos. Pedía que alguien terminara.",
          i: 13.33,
          d: 7.12,
        },
        {
          q: "Kālī",
          t: "Y no me despertaste.",
          i: 21.45,
          d: 1.52,
        },
        {
          q: "Chronos",
          t: "Te vi dormir. Y no dije nada.",
          i: 23.92,
          d: 1.93,
        },
      ],
    },
  },
  galeria: {
    e: {
      d: 26.08,
      v: [
        {
          q: "Kālī",
          t: "La primera noche que falté, una niña no terminaba de nacer. Tres lunas duró esa noche.",
          i: 0.15,
          d: 6.31,
        },
        {
          q: "Chronos",
          t: "Los heridos se arrastraban diciendo tu nombre.",
          i: 7.11,
          d: 2.68,
        },
        {
          q: "Kālī",
          t: "Era una plegaria. La más honda que me han rezado.",
          i: 10.49,
          d: 3.58,
        },
        {
          q: "Chronos",
          t: "¿Y qué hiciste?",
          i: 15.07,
          d: 0.8,
        },
        {
          q: "Kālī",
          t: "Te cubrí los oídos con mis manos. Primero los tuyos. Después los míos.",
          i: 16.82,
          d: 5.75,
        },
      ],
    },
  },
  lecho: {
    e: {
      d: 32.49,
      v: [
        {
          q: "Kālī",
          t: "No cuentes. Esta noche, no cuentes.",
          i: 0.15,
          d: 2.98,
        },
        {
          q: "Chronos",
          t: "No sé ser otra cosa que la cuenta.",
          i: 4.08,
          d: 2.22,
        },
        {
          q: "Kālī",
          t: "Entonces escucha. Pon la mano aquí, donde los mortales llevan el corazón.",
          i: 7.26,
          d: 5.79,
        },
        {
          q: "Chronos",
          t: "Somos dioses. No tenemos corazón.",
          i: 13.85,
          d: 2.43,
        },
        {
          q: "Kālī",
          t: "Espera.",
          i: 17.08,
          d: 0.73,
        },
        {
          q: "Chronos",
          t: "Escucha, Kālī. Hay un corazón.",
          i: 18.76,
          d: 2.29,
        },
        {
          q: "Kālī",
          t: "No lo cuentes, amor mío. Si lo cuentas, será tiempo. Y si es tiempo, terminará.",
          i: 21.85,
          d: 6.01,
        },
        {
          q: "Chronos",
          t: "Uno.",
          i: 28.65,
          d: 0.44,
        },
      ],
    },
  },
  caida: {
    e: {
      d: 41.83,
      v: [
        {
          q: "Chronos",
          t: "Dije uno, y el techo de los mundos se partió.",
          i: 0.15,
          d: 2.65,
        },
        {
          q: "Kālī",
          t: "Primero fue el silencio. Todos los pájaros de la tierra callaron a la vez.",
          i: 3.5,
          d: 5.95,
        },
        {
          q: "Chronos",
          t: "Después cayó la luz, a pedazos. Donde tocaba, los bosques se volvían ceniza sin haber ardido.",
          i: 10.4,
          d: 5.89,
        },
        {
          q: "Kālī",
          t: "Y detrás de la luz, los dioses. Los de un cielo y los de otro, enredados, hundiéndose unos a otros.",
          i: 16.99,
          d: 7.27,
        },
        {
          q: "Chronos",
          t: "Los vi romperse contra los montes. Conté cada golpe. No pude dejar de contar.",
          i: 24.96,
          d: 5.58,
        },
        {
          q: "Kālī",
          t: "Las madres levantaban a sus hijos hacia nosotros. Creían que veníamos a salvarlos.",
          i: 31.55,
          d: 6.69,
        },
      ],
    },
  },
  capilla: {
    e: {
      d: 33.39,
      v: [
        {
          q: "Kālī",
          t: "Aquí cerraron las puertas, la noche en que el cielo se vino abajo. Trescientos doce. Y cantaron.",
          i: 0.15,
          d: 7.04,
        },
        {
          q: "Chronos",
          t: "A mí me pedían que detuviera la hora.",
          i: 7.84,
          d: 2.18,
        },
        {
          q: "Kālī",
          t: "A mí, que la terminara.",
          i: 10.77,
          d: 1.52,
        },
        {
          q: "Chronos",
          t: "El mar entró por esa puerta, de pie, como un rey.",
          i: 13.04,
          d: 2.82,
        },
        {
          q: "Kālī",
          t: "Cantaron hasta que el agua les llegó a la boca. El último canto era para mí. Lo sé de memoria.",
          i: 16.56,
          d: 7.59,
        },
        {
          q: "Chronos",
          t: "Teníamos poder para bajar. Teníamos miedo de soltarnos las manos.",
          i: 25.15,
          d: 4.65,
        },
      ],
    },
  },
  fosa: {
    e: {
      d: 30.45,
      v: [
        {
          q: "Chronos",
          t: "Entonces caímos nosotros. Y supimos lo que era pesar.",
          i: 0.15,
          d: 3.3,
        },
        {
          q: "Kālī",
          t: "Me vi una herida. La miré largo rato. Yo nunca había sido la herida.",
          i: 4.2,
          d: 5.56,
        },
        {
          q: "Chronos",
          t: "Un hombre enterraba a los suyos con las manos. Nos vio en el lodo, y partió su último pan.",
          i: 10.71,
          d: 6.69,
        },
        {
          q: "Kālī",
          t: "Había jurado matarnos. No sabía a quién alimentaba.",
          i: 18.4,
          d: 4.16,
        },
        {
          q: "Chronos",
          t: "Lo supo después. Y no nos lo echó en cara jamás.",
          i: 23.57,
          d: 3.28,
        },
      ],
    },
  },
  vacio: {
    e: {
      d: 35.33,
      v: [
        {
          q: "Kālī",
          t: "En el hueco que dejamos quedó alguien. Lo encontramos debajo de la mesa.",
          i: 0.15,
          d: 5.07,
        },
        {
          q: "Chronos",
          t: "No puede crecer. No puede morir. Solo puede doler.",
          i: 6.02,
          d: 3.21,
        },
        {
          q: "Kālī",
          t: "Le enseñé una sola cosa. Antes de dormir, se limpia la mesa.",
          i: 9.98,
          d: 4.73,
        },
        {
          q: "Chronos",
          t: "Y cuando el mundo empezó a dolerle, quiso dormir.",
          i: 15.5,
          d: 3.04,
        },
        {
          q: "Kālī",
          t: "Y empezó a limpiar. Los valles. Los ríos. Las ciudades, con la mano abierta.",
          i: 19.55,
          d: 6.96,
        },
        {
          q: "El hijo",
          t: "¿Qué viene después de uno?",
          i: 27.5,
          d: 1.22,
        },
        {
          q: "Chronos",
          t: "Nunca supe responderle.",
          i: 30.23,
          d: 1.55,
        },
      ],
    },
  },
  antesala: {
    e: {
      d: 18.01,
      v: [
        {
          q: "Chronos",
          t: "¿Te arrepientes?",
          i: 0.15,
          d: 0.88,
        },
        {
          q: "Kālī",
          t: "He visto morir el mundo entero. Y todavía busco tu mano en lo oscuro.",
          i: 1.98,
          d: 5.25,
        },
        {
          q: "Chronos",
          t: "No me has respondido.",
          i: 8.23,
          d: 1.21,
        },
        {
          q: "Kālī",
          t: "Te he respondido, amor mío. Esa es la vergüenza.",
          i: 10.23,
          d: 4.22,
        },
      ],
    },
  },
  trono: {
    e: {
      d: 31.72,
      v: [
        {
          q: "Chronos",
          t: "Cuatro juraron matarnos. Los recibimos de rodillas, y vieron dormir al niño.",
          i: 0.15,
          d: 5.41,
        },
        {
          q: "Kālī",
          t: "En lugar de matarlo, le guardaron la puerta.",
          i: 6.31,
          d: 3.14,
        },
        {
          q: "Chronos",
          t: "El último fue vendiendo su nombre, letra a letra, para comprarle noches de sueño.",
          i: 10.25,
          d: 6.31,
        },
        {
          q: "Kālī",
          t: "Acabas de vencerlo. Era el hijo del herrero. Era el hombre del pan.",
          i: 17.55,
          d: 5.24,
        },
        {
          q: "Chronos",
          t: "Se llamaba Hallgrim. Dilo. Mientras alguien lo diga, estuvo aquí.",
          i: 23.79,
          d: 4.53,
        },
      ],
    },
  },
  mesa: {
    v1: {
      d: 9.75,
      v: [
        {
          q: "Chronos",
          t: "Aquí sentamos a los cuatro dioses que quedaban. Les pedimos que hicieran lo que nosotros no podíamos.",
          i: 0.15,
          d: 6.25,
        },
      ],
    },
    v2: {
      d: 9.68,
      v: [
        {
          q: "Kālī",
          t: "Dijeron: hay que dormirlo para siempre. Y él escuchaba detrás de la puerta.",
          i: 0.15,
          d: 5.98,
        },
      ],
    },
    v3: {
      d: 8.86,
      v: [
        {
          q: "Chronos",
          t: "Solo entendió que lo dejarían dormir. Entró contento. Y limpió la mesa.",
          i: 0.15,
          d: 5.11,
        },
      ],
    },
    b: {
      d: 29.76,
      v: [
        {
          q: "Kālī",
          t: "Primero los platos. Después los invitados. Lo había hecho todo bien. Esperaba que se lo dijéramos.",
          i: 0.15,
          d: 8.12,
        },
        {
          q: "Chronos",
          t: "Media cara era la tuya. La otra media, la mía.",
          i: 9.27,
          d: 3.32,
        },
        {
          q: "Kālī",
          t: "Le abrí los brazos. ¿Qué otra cosa podía abrirle?",
          i: 13.54,
          d: 3.8,
        },
        {
          q: "Chronos",
          t: "Y nos recogió también. Desde entonces hablamos desde su pecho.",
          i: 18.15,
          d: 3.95,
        },
        {
          q: "Kālī",
          t: "No lo llames monstruo cuando grite. Así llora.",
          i: 22.85,
          d: 3.51,
        },
      ],
    },
  },
  herida: {
    f2: {
      d: 7.29,
      v: [
        {
          q: "Kālī",
          t: "No aprieta la mano por odio. Aprieta porque le duele.",
          i: 0.15,
          d: 3.74,
        },
      ],
    },
    f3: {
      d: 6.37,
      v: [
        {
          q: "Chronos",
          t: "Ya casi, hijo mío. Ya casi termina.",
          i: 0.15,
          d: 2.62,
        },
      ],
    },
  },
  final: {
    e: {
      d: 39.35,
      v: [
        {
          q: "Kālī",
          t: "Ya está. Ya no tiemblas.",
          i: 0.15,
          d: 2.26,
        },
        {
          q: "El hijo",
          t: "¿Qué viene después de uno?",
          i: 3.36,
          d: 1.11,
        },
        {
          q: "Kālī",
          t: "Díselo. Eres tú quien cuenta.",
          i: 5.97,
          d: 2.4,
        },
        {
          q: "Chronos",
          t: "Si lo digo, se acaba. Él. Y nosotros.",
          i: 9.17,
          d: 3.22,
        },
        {
          q: "Kālī",
          t: "Lleva la vida entera preguntándolo. Nunca le pusimos nombre. Pónselo tú.",
          i: 13.4,
          d: 5.57,
        },
        {
          q: "Chronos",
          t: "Un latido más, Kālī. Te lo ruego.",
          i: 19.76,
          d: 2.15,
        },
        {
          q: "Kālī",
          t: "No. Ya sabemos lo que cuesta un latido. Cuenta, amor mío. Quiero oírte llegar.",
          i: 22.72,
          d: 6.9,
        },
        {
          q: "Chronos",
          t: "Uno fuimos nosotros.",
          i: 30.62,
          d: 1.25,
        },
        {
          q: "Chronos",
          t: "Y tú, hijo mío, te llamas.",
          i: 32.67,
          d: 1.63,
        },
        {
          q: "Chronos",
          t: "Dos.",
          i: 35.3,
          d: 0.5,
        },
      ],
    },
  },
};
