"""LIBRO DE HORAS, version hablada. No hay narrador: solo ecos. Chronos (K) es el numero; Kali (L), el silencio entre un numero y el siguiente; el hijo (H) solo sabe preguntar.
'Contar' es llevar la cuenta y es narrar. La historia completa esta en story/libro_*.txt. Cada verso: (voz, texto, modo); los modos estan en build_voices.py."""

K, L, H = 'Chronos', 'Kālī', 'El hijo'
PARTES = {
    'umbral': ['Primera parte', 'Las horas enteras'],
    'mercado': ['Segunda parte', 'Las horas robadas'],
    'fosa': ['Tercera parte', 'Las horas rotas'],
}
CANTO = {
    'umbral': ['I', 'Antes de la cuenta'],
    'cripta': ['II', 'El pastor'],
    'osario': ['III', 'Los huesos, según él'],
    'cisterna': ['III', 'El río, según ella'],
    'reloj': ['IV', 'La rueda y el filo'],
    'mercado': ['V', 'El precio'],
    'fragua': ['VI', 'El herrero, según él'],
    'galeria': ['VI', 'La niña, según ella'],
    'lecho': ['VII', 'Uno'],
    'caida': ['VIII', 'El techo de los mundos'],
    'capilla': ['IX', 'El último canto'],
    'fosa': ['X', 'El pan'],
    'vacio': ['XI', 'Debajo de la mesa'],
    'antesala': ['XII', 'Nueve piedras'],
    'trono': ['XIII', 'El séptimo cuenco'],
    'mesa': ['XIV', 'La cena'],
    'herida': ['XV', 'La canción que no pasa del uno'],
    'final': ['XVI', 'Dos'],
}
G = {
    'umbral': {
        'e': [
            (
                K,
                'Yo soy Chronos. Soy el número. Todo lo que existe se gasta, porque yo lo cuento.',
                'grave',
            ),
            (
                L,
                'Yo soy Kālī. Soy el silencio entre un número y el siguiente. Sin mí, nada termina.',
                'llano',
            ),
            (K, 'La ley era una sola: que el número y el silencio no se tocaran.', 'grave'),
            (L, 'Nos tocamos. Escucha lo que costó.', 'tierno'),
        ]
    },
    'cripta': {
        'e': [
            (
                L,
                'Nos conocimos sobre un moribundo. Se llamaba Ebbe. Tenía nueve ovejas, y las contaba para no irse sin ellas.',
                'llano',
            ),
            (
                K,
                'Ochenta inviernos había dejado yo sobre su espalda. No supe quitarle ninguno.',
                'tierno',
            ),
            (
                L,
                'Levanté el filo. Y tú dijiste una palabra que ningún dios me había dicho. Dijiste: espera.',
                'tierno',
            ),
            (K, 'Esperaste. Un latido. Y la nieve se quedó quieta en el aire.', 'tierno'),
            (
                L,
                'Le regalamos un latido, y con él le robamos la muerte. Nunca volvimos a devolvérsela.',
                'frio',
            ),
        ]
    },
    'osario': {
        'e': [
            (
                K,
                'Cada muerte era la única puerta por la que tú podías venir. Así que abrí puertas.',
                'grave',
            ),
            (
                K,
                'Adelanté el invierno sobre un valle entero, y viniste doscientas veces en una noche.',
                'llanto',
            ),
            (L, 'Y yo venía. Con cada muerto, venía.', 'susurro'),
            (K, 'Cada hueso que pisas es una vez que quise verte.', 'llanto'),
        ]
    },
    'cisterna': {
        'e': [
            (L, 'Aquí bajaba a lavar el filo. No miraba el agua. Miraba si venías.', 'llano'),
            (K, 'Detuve este río para ti. Todo él. Ni una onda. Fue mi primera ofrenda.', 'tierno'),
            (L, 'Vi mi rostro, por primera vez, sin que temblara.', 'susurro'),
            (K, 'Y arriba, un pueblo entero murió de sed.', 'espanto'),
            (L, 'Lo supe después. Y volví igual.', 'frio'),
        ]
    },
    'reloj': {
        'e': [
            (K, 'Esta es la Rueda de las Horas. Si la suelto, no habrá mañana.', 'grave'),
            (L, 'Si yo suelto el filo, nadie podrá morir. Todo gritará para siempre.', 'llano'),
            (K, 'Una noche. Solo una noche.', 'tierno'),
            (L, 'Una noche no existe, si nadie la cuenta.', 'tierno'),
            (K, 'Solté la rueda.', 'susurro'),
            (L, 'Y yo solté el filo.', 'susurro'),
            (L, 'Que nadie diga que fue ignorancia.', 'frio'),
        ]
    },
    'mercado': {
        'e': [
            (
                L,
                'Buscamos un lugar donde no nos alcanzara ninguna hora. No existía. Lo arrancamos.',
                'tierno',
            ),
            (K, 'Un hueco entre un latido y el siguiente, del tamaño de dos cuerpos.', 'tierno'),
            (
                L,
                'Pusimos un lecho. Pusimos una mesa. Yo, que nunca había puesto una mesa.',
                'tierno',
            ),
            (
                K,
                'No preguntamos de qué muro lo arrancábamos. Era el que sostenía los cielos.',
                'espanto',
            ),
        ]
    },
    'fragua': {
        'e': [
            (
                K,
                'La primera noche que falté, un herrero moría con el martillo en alto. La muerte no vino, porque dormía en mis brazos.',
                'grave',
            ),
            (L, 'Quedó de pie. Ardiendo. Con los ojos abiertos.', 'espanto'),
            (
                K,
                'Siete noches. Su hijo nos rezó las siete. No pedía que lo salváramos. Pedía que alguien terminara.',
                'llanto',
            ),
            (L, 'Y no me despertaste.', 'susurro'),
            (K, 'Te vi dormir. Y no dije nada.', 'llanto'),
        ]
    },
    'galeria': {
        'e': [
            (
                L,
                'La primera noche que falté, una niña no terminaba de nacer. Tres lunas duró esa noche.',
                'llano',
            ),
            (K, 'Los heridos se arrastraban diciendo tu nombre.', 'espanto'),
            (L, 'Era una plegaria. La más honda que me han rezado.', 'llanto'),
            (K, '¿Y qué hiciste?', 'susurro'),
            (L, 'Te cubrí los oídos con mis manos. Primero los tuyos. Después los míos.', 'frio'),
        ]
    },
    'lecho': {
        'e': [
            (L, 'No cuentes. Esta noche, no cuentes.', 'susurro'),
            (K, 'No sé ser otra cosa que la cuenta.', 'susurro'),
            (
                L,
                'Entonces escucha. Pon la mano aquí, donde los mortales llevan el corazón.',
                'tierno',
            ),
            (K, 'Somos dioses. No tenemos corazón.', 'tierno'),
            (L, 'Espera.', 'susurro'),
            (K, 'Escucha, Kālī. Hay un corazón.', 'tierno'),
            (
                L,
                'No lo cuentes, amor mío. Si lo cuentas, será tiempo. Y si es tiempo, terminará.',
                'ruego',
            ),
            (K, 'Uno.', 'tierno'),
        ]
    },
    'caida': {
        'e': [
            (K, 'Dije uno, y el techo de los mundos se partió.', 'espanto'),
            (
                L,
                'Primero fue el silencio. Todos los pájaros de la tierra callaron a la vez.',
                'susurro',
            ),
            (
                K,
                'Después cayó la luz, a pedazos. Donde tocaba, los bosques se volvían ceniza sin haber ardido.',
                'espanto',
            ),
            (
                L,
                'Y detrás de la luz, los dioses. Los de un cielo y los de otro, enredados, hundiéndose unos a otros.',
                'espanto',
            ),
            (
                K,
                'Los vi romperse contra los montes. Conté cada golpe. No pude dejar de contar.',
                'llanto',
            ),
            (
                L,
                'Las madres levantaban a sus hijos hacia nosotros. Creían que veníamos a salvarlos.',
                'llanto',
            ),
        ]
    },
    'capilla': {
        'e': [
            (
                L,
                'Aquí cerraron las puertas, la noche en que el cielo se vino abajo. Trescientos doce. Y cantaron.',
                'llano',
            ),
            (K, 'A mí me pedían que detuviera la hora.', 'grave'),
            (L, 'A mí, que la terminara.', 'grave'),
            (K, 'El mar entró por esa puerta, de pie, como un rey.', 'espanto'),
            (
                L,
                'Cantaron hasta que el agua les llegó a la boca. El último canto era para mí. Lo sé de memoria.',
                'llanto',
            ),
            (K, 'Teníamos poder para bajar. Teníamos miedo de soltarnos las manos.', 'llanto'),
        ]
    },
    'fosa': {
        'e': [
            (K, 'Entonces caímos nosotros. Y supimos lo que era pesar.', 'grave'),
            (L, 'Me vi una herida. La miré largo rato. Yo nunca había sido la herida.', 'susurro'),
            (
                K,
                'Un hombre enterraba a los suyos con las manos. Nos vio en el lodo, y partió su último pan.',
                'llanto',
            ),
            (L, 'Había jurado matarnos. No sabía a quién alimentaba.', 'llanto'),
            (K, 'Lo supo después. Y no nos lo echó en cara jamás.', 'llanto'),
        ]
    },
    'vacio': {
        'e': [
            (
                L,
                'En el hueco que dejamos quedó alguien. Lo encontramos debajo de la mesa.',
                'tierno',
            ),
            (K, 'No puede crecer. No puede morir. Solo puede doler.', 'grave'),
            (L, 'Le enseñé una sola cosa. Antes de dormir, se limpia la mesa.', 'tierno'),
            (K, 'Y cuando el mundo empezó a dolerle, quiso dormir.', 'llanto'),
            (
                L,
                'Y empezó a limpiar. Los valles. Los ríos. Las ciudades, con la mano abierta.',
                'llanto',
            ),
            (H, '¿Qué viene después de uno?', 'hijo'),
            (K, 'Nunca supe responderle.', 'susurro'),
        ]
    },
    'antesala': {
        'e': [
            (K, '¿Te arrepientes?', 'susurro'),
            (L, 'He visto morir el mundo entero. Y todavía busco tu mano en lo oscuro.', 'llanto'),
            (K, 'No me has respondido.', 'tierno'),
            (L, 'Te he respondido, amor mío. Esa es la vergüenza.', 'susurro'),
        ]
    },
    'trono': {
        'e': [
            (
                K,
                'Cuatro juraron matarnos. Los recibimos de rodillas, y vieron dormir al niño.',
                'grave',
            ),
            (L, 'En lugar de matarlo, le guardaron la puerta.', 'tierno'),
            (
                K,
                'El último fue vendiendo su nombre, letra a letra, para comprarle noches de sueño.',
                'llanto',
            ),
            (L, 'Acabas de vencerlo. Era el hijo del herrero. Era el hombre del pan.', 'llanto'),
            (K, 'Se llamaba Hallgrim. Dilo. Mientras alguien lo diga, estuvo aquí.', 'ruego'),
        ]
    },
    'mesa': {
        'v1': [
            (
                K,
                'Aquí sentamos a los cuatro dioses que quedaban. Les pedimos que hicieran lo que nosotros no podíamos.',
                'grave',
            )
        ],
        'v2': [
            (
                L,
                'Dijeron: hay que dormirlo para siempre. Y él escuchaba detrás de la puerta.',
                'susurro',
            )
        ],
        'v3': [
            (K, 'Solo entendió que lo dejarían dormir. Entró contento. Y limpió la mesa.', 'llanto')
        ],
        'b': [
            (
                L,
                'Primero los platos. Después los invitados. Lo había hecho todo bien. Esperaba que se lo dijéramos.',
                'llanto',
            ),
            (K, 'Media cara era la tuya. La otra media, la mía.', 'susurro'),
            (L, 'Le abrí los brazos. ¿Qué otra cosa podía abrirle?', 'tierno'),
            (K, 'Y nos recogió también. Desde entonces hablamos desde su pecho.', 'grave'),
            (L, 'No lo llames monstruo cuando grite. Así llora.', 'ruego'),
        ],
    },
    'herida': {
        'f2': [(L, 'No aprieta la mano por odio. Aprieta porque le duele.', 'ruego')],
        'f3': [(K, 'Ya casi, hijo mío. Ya casi termina.', 'llanto')],
    },
    'final': {
        'e': [
            (L, 'Ya está. Ya no tiemblas.', 'susurro'),
            (H, '¿Qué viene después de uno?', 'hijo'),
            (L, 'Díselo. Eres tú quien cuenta.', 'tierno'),
            (K, 'Si lo digo, se acaba. Él. Y nosotros.', 'llanto'),
            (
                L,
                'Lleva la vida entera preguntándolo. Nunca le pusimos nombre. Pónselo tú.',
                'ruego',
            ),
            (K, 'Un latido más, Kālī. Te lo ruego.', 'ruego'),
            (
                L,
                'No. Ya sabemos lo que cuesta un latido. Cuenta, amor mío. Quiero oírte llegar.',
                'llanto',
            ),
            (K, 'Uno fuimos nosotros.', 'tierno'),
            (K, 'Y tú, hijo mío, te llamas.', 'llanto'),
            (K, 'Dos.', 'susurro'),
        ]
    },
}
