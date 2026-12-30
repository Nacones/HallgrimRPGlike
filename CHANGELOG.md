# Cambios

## 0.30.0

Carreras y golpes nuevos, sacados de nueve animaciones completas y ajustados al cuerpo y al arma de cada campeón.

- Carrera de sombra para Sigrun: tronco tendido y dagas detrás. Los demás corren agachados, con zancada larga y braceo. De lado y hacia atrás se mueven como siempre.
- Hallgrim: el primer golpe es un tajo diagonal con dos zancadas y el tercero, un salto con giro completo. En Sismo salta y clava el escudo en el suelo.
- Testerarosa: pesado en salto con giro de hacha, y Sismo.
- Osvald: pesado en salto con giro, y Santuario de Piedra clavando la mano en el suelo.
- Sigrun: tercer golpe a ras de suelo dando una vuelta, pesado en estocada baja y esquive en voltereta.
- Ylva: patada giratoria al final de la cadena sin arco y esquive en voltereta.
- Morvane: tercer golpe en salto con giro; Pira de Almas y Mandíbula con todo el cuerpo.
- Eldrid: Meteorito y Monolitos con todo el cuerpo.
- El impacto, el daño y lo que tarda cada golpe en soltarte no cambian.
- Los seis campeones tienen dieciséis huesos auxiliares más: espalda en tres tramos, hombros, codos, ingles, rodillas y punteras.
- Las placas y bolsas que van sobre la falda ya no se hunden en la tela: van cosidas a ella. Pasaba incluso en reposo.
- Fuera un retal de malla suelto en la garganta de Eldrid.

## 0.29.0

- Personaje de prueba, Testerarosa: séptimo en la lista de campeones. Lleva el modelo nuevo (cota de anillas, casco, túnica, brazales, hacha y escudo) y pelea con las habilidades de Hallgrim.
- Movimientos propios para el hacha: tres golpes, pesado, las habilidades, esquive, parada y presentación.
- Esqueleto con quince huesos auxiliares (hombro, codo, ingle, rodilla, puntera, giro de brazo y muslo, costillar). Vaina, bolsa, cuerno, cuchillo y trenza cuelgan con su propio peso.
- Se descarga solo cuando se elige: el arranque del juego no pesa más.

## 0.28.1

- La ropa de los campeones ya no se queda estirada hacia el sitio donde estaban: la estela de la esquiva cambiaba la textura de la tela y la dejaba clavada. Pasaba con los seis, también en el menú.
- Prueba automática nueva: cada campeón, con sus tres trajes, esquiva y la tela tiene que ir con él.

## 0.28.0

Campeones y jefes rehechos, salas que no se parecen entre sí y reglas de combate más claras.

### Campeones

- Los dieciocho trajes tienen armadura nueva: placas, relieves, máscaras y capuchas esculpidas en Blender.
- Faldas, túnicas y capas con tela simulada nueva: cuelgan de la cintura, chocan con las piernas y no se estiran al correr.

### Jefes

- Vörnir, Ysolde y Ósk tienen modelo nuevo de Blender. Ya no queda ningún jefe con el cuerpo antiguo.
- Apofis no se parte al girar, al cambiar de fase ni al morir.
- El retrato de entrada sigue la cara de cada jefe: ninguna queda cortada.
- Each-Uisge: ya no te bajas del lomo. Cada combinación acertada lo golpea desde arriba y pasa a la siguiente.
- Desde la segunda fase, ocho dioses reciben refuerzos entre mecánica y mecánica.

### Salas

- Cada sala tiene su propio borde y su propia luz: bosque, piedras hincadas, empalizada, roca, columnata, templo, hierro, madera y huesos.
- Las tres puertas son las salidas de verdad, en el muro. Nada las tapa.
- La Rueda de las Horas: la campanada suena la mitad de veces. Entre una y otra se enciende una hora; si la pisas, la Rueda siega a tus enemigos.
- Nadie se sale del mapa.

### Combate

- Barra de postura: caes al segundo golpe fuerte. Lo que cae del cielo quita menos.
- Marca blanca, se puede parar; marca roja, solo esquivar. La marca acompaña al cuerpo hasta el golpe y sale donde pega.
- Escudos elementales: cualquier golpe los gasta. Su mismo elemento los quita antes y los hace estallar; otro elemento pega un 20 % menos.
- El Bruto da un solo pisotón con onda y caen la mitad de rocas.
- Con poca vida, un pulso suave en los bordes y una barra pequeña sobre la cabeza.
- La dificultad sube de tierra en tierra: enemigos con más vida y más daño, y dioses de Annwn más duros.

### Arreglos

- Enemigos invisibles en la sala del vacío: caían con escudo y no morían.
- El definitivo de Sigrun la dejaba translúcida para siempre.
- En las peleas gigantes el campeón lleva un aro y un borde de luz, y los avisos ya no lo tapan.
- Si la tarjeta gráfica suelta la imagen, el juego avisa y ofrece volver a entrar.
- Si una textura no llega, el campeón se ve liso en vez de invisible.

## 0.27.0

Piedra que parece piedra, luz que sale de algún sitio y cosas que se rompen.

### Texturas

- Superficies PBR nuevas, talladas por la tarjeta gráfica al entrar: granito en el norte, arenisca en la tierra del sol, pizarra en Annwn, y madera y hierro para las tres. No se descarga ninguna imagen.
- Grano fino en los suelos, arena con ondas y barro mojado más creíble.
- Ya no quedan huecos en los muros junto a puertas y ventanas.

### Luz

- Cada luz de una sala sale de una llama, de algo que brilla, del agua o de un claro de cielo. Antes había lámparas invisibles en casi todas las salas.
- La luna entra por el mismo lado en toda la sala: ventanas, rayos y sombras coinciden.
- El fuego alumbra según la altura y la distancia de verdad, y cada llama tiembla por su cuenta.
- Los signos de la tierra del sol son oro que refleja, no luces.

### Física

- Barriles, cajas, cestas, vasijas, ánforas y tinajas que se rompen en sus propias piezas, hechas en Blender. También las rompe un enemigo que sale despedido.
- Los restos caen, giran y se asientan como cajas, no como bolas.
- Las explosiones sacuden telas, hierba, cadenas y lámparas.
- Un golpe fuerte lanza más lejos al que cae.

### Gráficos en Opciones

- Pestaña propia: calidad, resolución interna, texturas, sombras, bordes, sombra de contacto, partículas, vida de las salas, reflejos, niebla y límite de imágenes por segundo.
- Contador de imágenes por segundo en Imagen.

### Sonido

- Quince sonidos nuevos: once que el juego pedía y no existían (romper la guardia, sellos, almas, cadenas, púas…) y cuatro para lo que se rompe.
- Tres más tenían mal el nombre y tampoco sonaban.

## 0.26.0

Los escenarios cobran vida: cada tierra tiene ahora su propia cara.

### Decorado

- 46 piezas nuevas esculpidas en Blender: reyes de piedra, armeros, altares, murales pintados, sarcófagos, halcones, cruces celtas, menhires, hiedra, helechos, árboles y más.
- Suelos propios: alfombras en el norte, mosaicos pintados y arena en la tierra del sol, tierra, hierba y hojarasca en Annwn.
- Detrás de los muros hay cielo con bruma y siluetas, en vez de negro.

### Vida

- Cuervos, ratas, escarabajos, ranas, murciélagos y polillas que huyen, saltan o vuelan.
- La hierba y las hojas se mueven con el viento y se apartan al pasar.
- Cráneos, huesos, piedras y cascos de vasija con física: se patean al andar y saltan con los golpes.
- Lámparas y jaulas que se mecen, hojas que caen y arena que se cuela por el techo.

### Imagen

- Los charcos tienen orilla húmeda y reflejan de verdad, sin bordes recortados.
- La bruma del abismo ya no hace rayas: ahora es un mar de niebla.
- Luz de realce en cada pieza importante, horneada: no cuesta nada al jugar.

## 0.25.0

Annwn crece: de dos guardianes a siete, y luego Mórghat.

### Jefes nuevos

- Dullahan pelea con su propia cabeza en la mano: la lanza, la deja de guardia y solo teme al oro.
- Each-Uisge, el caballo del lago: galopa, desaparece en las pozas y te lleva pegado al lomo.
- Crom Cruach no camina: pelean sus manos de piedra, sus tres caras y las doce piedras que lo rodean.
- Cernunnos hace crecer el bosque: raíces que te siguen, cornadas, ciervos blancos y bellotas que lo atan.
- La Morrígan baja del cielo: plumas, picadas, tres hermanas que se cambian de sitio y un viento en contra.
- Balor mueve primero el ojo y luego la cabeza, y su mordisco se lanza de verdad.

### Annwn

- Siete salas nuevas. En La Cacería de Arawn los sabuesos barren el corredor: solo te salvas hundido en el barro.
- Un segundo fuego con tienda antes de la recta final.
- Gorros Rojos, que se curan con cada golpe que te aciertan, y banshees, que gritan si no las callas.

### Arreglos

- El peso del barro ya no se encima con el aviso de aliados.

## 0.24.1

Desarrollo, al día con Annwn.

- Las tres fases se ven en columnas, sin bajar la pantalla. De la tercera se puede jugar cada sala y cada jefe.
- En el taller, dentro de una sala de jefe, se elige por qué mecánica empezar o dejarlo casi vencido. También con los jefes de la fase 2 y con la Anomalía de la fase 1.
- El taller pasa de la fase 2 a la 3, y el campo de pruebas invoca a los moradores de Annwn también con el control.
- Las pruebas en Annwn traen el equipo y las mejoras que tocan: antes llegaban sin mejoras.

## 0.24.0

Annwn, la tierra de abajo: el tercer acto.

### Annwn

- Ocho salas nuevas: el portón que solo cede al peso, los tejos, las luces o el vado, el fuego del caldero, los siete molinos, el ojo de Balor y el lomo de Mórghat.
- El barro pesa: cargado pegas más fuerte y te mueves peor. El agua te limpia.
- Mórghat es tan grande que se pelea subido en su espalda: agárrate a las lanzas cuando se sacuda, arranca los clavos, suelta una pieza en su herida y sube hasta la nuca.
- En Annwn responden otros dioses: el Caldero del Dagda, la Lanza de Lug y la Fragua de Brígida.

### Jefes

- Las mecánicas ya no llenan el cielo de rayos: acuden guardianes fuertes que hay que esquivar o quitar de en medio.
- Serket, rehecha: cuatro sellos que se recuerdan y envenenan si fallas, un nido con cuenta atrás y una embestida que se estrella contra las columnas.
- Apofis tiene cuerpo nuevo y repta de verdad.
- Vharos: juicio rojo más rápido, con enemigos y cuatro gritos. Al caer apoya la cara en el suelo, y con el último aliento te agarra y te arroja por un portal a Annwn.

### Combate

- Ya no se elige dificultad: es una sola, exigente, y sube con el camino.
- Un escudo elemental solo cede ante su elemento. Las demás habilidades no hacen daño hasta que se rompe; los golpes básicos lo desgastan despacio.

### Arreglos

- La tienda conserva el sitio al comprar.
- El botón Equipo del menú de pausa abre la pantalla de equipo.

## 0.23.4

Ver lo que llevas y quién viene contigo.

### Equipo y baúl

- Pantalla de equipo con I (LT y cruceta derecha): el campeón en el centro, un hueco por pieza, sus cifras, los tres trajes y un baúl con todo lo comprado.
- Cada pieza del baúl se pone o se esconde por separado, y la ficha la compara con la que llevas.
- Las piezas de trajes distintos ya se ven mezcladas sobre el cuerpo.

### Compañero en la puerta

- Habla con alguien junto al fuego y esperará tu llamada. Una vez por tierra, con N (LT y cruceta arriba), entra, usa su definitiva y se va.

### Imagen

- Reflejos planos en el agua y los charcos, cáusticas sobre suelo, muros y cuerpos, niebla con volumen que respeta las sombras, luz que atraviesa la piel y borde teñido por la luz de la sala.
- Reflejos y niebla se pueden apagar en Opciones, Imagen.

### Arreglos

- La estrella, el muro y la flecha de las definitivas ya no se quedan en pantalla al cambiar de sala.
- La nota al margen del mapa ya no pisa los nombres de las salas.

## 0.23.0

Cada campeón con lo suyo.

### Una barra y una definitiva

- Cinco barras nuevas que se llenan jugando como mejor sabe cada uno: Furia, Rastro, Deuda, Olvido y Constelación. La de Osvald sigue siendo su Vigilia.
- Cinco definitivas: El Muro de Escudos, La Última Flecha, Cobro, Nadie Estuvo Aquí y La Que Faltaba. Se compran en la tienda y salen con Z o apretando el stick izquierdo.

### El instante detenido

- Un desvío o una esquiva perfecta guarda un instante; caben tres. Con B (LT y stick izquierdo) el mundo se para dos latidos y los golpes caen todos juntos al volver.
- Contra el gigante no sirve. Entre uno y otro hay que esperar doce latidos.

### Dúos

- Dieciocho dúos, tres por campeón: dos habilidades seguidas en el orden justo y la segunda trae algo más. La tienda y los dones dicen con cuál se junta cada una.

## 0.22.0

La tienda pasa de lista de compras a lugar donde se decide, y los trajes cambian cómo se pelea.

### Trajes

- Las piezas se mezclan: el traje principal cubre lo suyo y los otros rellenan los huecos. Cada traje cuenta sus piezas.
- Premio con dos piezas (más daño de su elemento), con cuatro (una habilidad se comporta distinto) y con seis (lo que ya había).
- Dieciocho premios de cuatro piezas, tres por campeón: un lobo de sombra que pelea al lado de Hallgrim, almas que estallan al irse, un Paso Relámpago que se da dos veces, y más.

### Mostrador

- **Ver otras** cambia las reliquias; cada vez cuesta más. **Apartar** guarda una para la próxima tienda. **Vender** devuelve la mitad.
- Las reliquias de una tienda ya no cambian al salir y volver a entrar.

### Yunque

- Cada pieza sube hasta tres veces. En la tierra del sol también se le puede cambiar el elemento.

### Encargos

- El Usurero ofrece dos promesas y se acepta una. Se cobra en la siguiente tienda; si se rompe, cobra él.

### La balanza de Egipto

- Cada frasco que se bebe en la tierra del sol pesa en el corazón, y la balanza presta oro a cambio de más peso. Los enemigos marcados sueltan plumas que lo alivian.
- Vharos llega más fuerte cuanto más pese, y algo más débil si no pesa nada.

### Tu propia caída

- Con el juramento de Tres velas, al perder la partida la mitad de los recuerdos se queda en la sala donde se cayó. En la siguiente, El Sin Nombre espera allí con el campeón, el traje y las habilidades de entonces. Al vencerlo se recuperan.

## 0.21.2

- Tierra del sol: durante las mecánicas de los guardianes y de Vharos cae mucho menos del cielo, entre la mitad y una cuarta parte que antes, y nunca más de dos avisos a la vez.
- Lo que cae casi nunca pisa el sitio donde hay que estar: sombras de los obeliscos, islas, estatuas, cúpulas, amuletos, cubos, luz azul, suelo dorado y lanzas. A quien ya está a salvo no se le busca.
- Justo antes del estallido o de la ola el cielo se calla, para poder llegar al refugio.
- Último juicio de Vharos: más tiempo entre golpe y golpe mientras se aguanta en la piedra.

## 0.21.1

- El golpe débil vuelve a encadenarse solo mientras el botón siga apretado, con todos los campeones y también con el control. Se quita el respiro obligado entre golpes.

## 0.21.0

Volver a jugar: cada partida es distinta y deja algo para la siguiente.

### Tres puertas

- Al dejar una sala en paz se alzan tres puertas y cada una enseña su premio: oro, descanso, un favor del usurero, un don, una reliquia o un cofre. Se elige unas siete veces en la mazmorra y seis en la tierra del sol.
- Dos son tranquilas. La tercera paga mejor y cobra un riesgo: enemigos marcados, o un frasco menos.
- Las salas de jefe, tienda e historia siguen fijas. El reparto sale de la semilla de la partida: recargar no lo cambia.
- Las bolsas de oro bajan una décima parte, que es lo que ahora pagan las puertas. Ninguna regala trajes.

### Recuerdos y La mesa larga

- Cada sala, jefe y Anomalía deja recuerdos que no se pierden al terminar la partida.
- En La Víspera, La mesa larga tiene nueve cuencos en tres hileras: Cuerpo, Suerte y Memoria.
- Seis reliquias nuevas que solo aparecen al llenar su cuenco.

### Juramentos

- Seis retos que se eligen antes de salir y aumentan los recuerdos ganados. Con Tres velas, la tercera caída termina la partida.

### Señales fijas

- Arco pálido y limpio: se puede bloquear y desviar. Grieta roja: no se puede, hay que moverse. Vale para todos los enemigos y jefes.

## 0.20.4

### La portada

- El menú principal queda como el de un juego terminado: Continuar, Nueva partida, Galería, Guía, Controles y Opciones, con la partida guardada a la vista (retrato, nivel, sala, avance y tiempo).
- Lo que sirve para probar sale de la lista y pasa a **Desarrollo**, una pestaña al borde derecho de la pantalla.

### Desarrollo

- Se elige campeón y nivel, y se entra directo a la fase 1, a la fase 2 o a cualquier sala.
- Cada jefe y cada Anomalía con combate se pelean sueltos, con el nivel, los dones y el equipo que tocan. Al caer se puede repetir.
- Desde la pausa de la fase 1 se pasa directo a la fase 2.
- El campo de pruebas invoca también a los enemigos de la segunda tierra y tiene al usurero siempre abierto.
- El taller (Y) cambia el nivel, enciende o quita los dones, completa trajes, mejoras y reliquias, y da ayudas como invencible o sin recargas.
- Nada de esto toca la partida guardada, y las ayudas se apagan al salir.
- En los paneles, la letra de otra pestaña lleva directo a ella.

## 0.20.3

### Trajes que importan

- Cada campeón tiene tres trajes y cada uno sirve a un elemento. Cada pieza da un 4 % más de daño de ese elemento, además de lo suyo; con tres, un 10 % más.
- Las seis piezas despiertan una mejora del traje: Pira (fuego), Segunda piel (hielo), Cadena (rayo), Arraigo (tierra), Cosecha (sombra) o Amanecer (luz).
- Cada traje guarda sus propias piezas y se cambia desde el mapa o la tienda.
- La tienda enseña los tres juntos: qué elemento refuerza, cuáles de tus habilidades lo usan, qué falta y qué da la pieza que sigue.

### El oro justo

- Las salas ya no regalan piezas de equipo ni los jefes conjuntos enteros: el equipo se compra.
- Cada tramo entre dos tiendas trae una bolsa de oro fija. Repetir una sala no da más. En toda la partida alcanza para algo más de la mitad de lo que hay a la venta.
- Los enemigos de la segunda tierra y los jefes empiezan con menos vida y suben más con cada sala, a la par de lo que se puede comprar.

### Botín y poder

- Cada guardián deja un cofre con tres cosas a la vista y se elige una. Si se deja atrás, espera en la siguiente tienda.
- Una cifra de poder resume vida, daño, traje, dones y mejoras. La tienda dice cuánto sube con cada compra, y el mapa, cuánto pide la sala.

## 0.20.2

### Los dones, al paso del viaje

- Rama nueva para cada campeón: **el oficio**. Da vida, golpes básicos y esquiva, mejora su pasiva y tiene un remate propio. Sirve aunque todavía no se hayan comprado las demás habilidades.
- Los dones llegan repartidos: unos 11 en la primera tierra y unos 15 en la segunda. El Salón de los Juramentos Rotos ya no entrega cuatro de golpe, sino dos, y el Rey sin Nombre da uno.
- Filo sube de 6 a 8 % por rango y Cuerda, de 5 a 6 %. El tercer rango pide nivel 8.
- Conocer las dos variantes de una habilidad da un 10 % más de daño: antes la segunda no servía de nada mientras se usaba la primera.
- El remate de cada rama pide cinco dones en vez de cuatro. Compás quita 1 latido de recarga en vez de 1,5, y Tregua cura además un 5 %.
- El remate se llama como lo que hace: al cambiar el elemento de una habilidad mostraba el nombre de otro.

### Dones, mapa y tienda

- Los dones son vidrieras de plomo: cada don entregado enciende un vidrio. Las habilidades sin comprar están tapiadas y dicen su precio.
- El mapa es una página del Libro de Horas, con el camino a tinta, un dibujo por sala y lo que el campeón apuntó al margen. La tierra del sol va en papiro. Al lado, su retrato, su equipo y sus reliquias.
- La tienda es la repisa del usurero, con sus frascos y velas. Ebbe tiene la suya, con las nueve piedras.

## 0.20.1

### La placa del héroe

- El cuadro del nombre y el nivel se rehace: retrato del campeón en su medallón, losa oscura con la cenefa de su mitología, nombre, clase y vida con su máximo.
- El retrato lleva puesto el casco o el tocado que uses. Si la pieza se rompe, se ve la cara.
- El anillo del medallón se llena con lo que falta para el siguiente nivel. Debajo del nombre, el camino de la tierra: un tramo por nivel y un rombo donde esperan dos dones.
- Subir de nivel enciende el sello y dice cuántos dones hay por repartir.
- La interfaz se encoge en ventanas pequeñas, y la placa de Osvald ya no toca su altar.

### El nivel sube con el viaje

- Cada sala da una parte fija del camino: La mazmorra lleva del nivel 1 al 8, y La tierra del sol, del 8 al 15.
- Repetir una sala después de caer ya no da más nivel. Antes cada intento volvía a sumar experiencia y se podía llegar al máximo en la primera tierra.
- Un nivel da un don. Los niveles 4, 8 y 12 dan dos.
- La vida y el daño por nivel conservan la curva de antes.
- Las partidas guardadas se ajustan al nivel de la sala en la que estaban.

## 0.20.0

Revisión de las animaciones de los seis campeones.

### El cuerpo pesa

- Tronco, cabeza, brazos y arma se comportan como masas: se retrasan al arrancar y se pasan un poco al frenar. Cada campeón tiene su peso: Hallgrim arrastra, Sigrun rebota.
- Al cambiar de rumbo mandan los ojos, luego el pecho y al final la cadera. Al correr en curva el cuerpo se tumba hacia dentro.
- Al acertar, el arma se frena en la carne y el tirón sube por el brazo.
- Ninguna pose sostenida se congela: respira con el micromovimiento de una persona real, y las cargas se enroscan y tiemblan cuanto más se aguantan.
- En los cuadros más rápidos del tajo la hoja se estira.

### Golpes y conjuros

- Osvald, Morvane y Eldrid golpean con poses más amplias y apoyos más anchos; el segundo golpe de los tres se rehace.
- Morvane: Espectros, latigazo de rayo y rayo prisma, nuevos, con pasos de verdad. El haz lo empuja hacia atrás mientras aguanta.
- Eldrid: conjuro de hielo nuevo, con un paso y todo el tronco detrás de la mano.
- Encajar un golpe se nota: hay un gesto para cada lado del que llega, el cuerpo se dobla sobre la herida y un pie sale a buscar el equilibrio.

### Personalidad

- Sin enemigos cerca, los campeones bajan la guardia. Si la espera se alarga, cada uno hace algo suyo: Hallgrim golpea el escudo o se echa la espada al hombro, Ylva busca un rastro en el suelo, Osvald reza, Morvane olfatea el aire, Sigrun hace bailar la daga y Eldrid dibuja un círculo.
- Sigrun corre baja, con el tronco tendido y las hojas detrás. Eldrid casi se desliza.

### Ropa

- Al agacharse, la falda se tiende sobre el muslo y cae desde la rodilla. Antes la pierna la atravesaba.

### Arreglos

- La frenada se corta en cuanto se vuelve a caminar.

## 0.19.1

- El sacerdote recupera sus animaciones de la 0.18.0. Las que se hicieron en Blender deformaban el cuerpo al moverse de lado y se retiran.
- El gesto de La Puerta Abierta se rehace con el mismo sistema que el resto de sus movimientos.
- Sus dones se vuelven a comprar: empieza con Himno y Martillo del Cielo, y el usurero vende Santuario, Sagrario y La Puerta Abierta. La interfaz enseña con un candado lo que falta.

## 0.19.0

### Osvald, rehecho

- **Vigilia en lugar de pulso.** Doce velas que solo encienden sus golpes y la esquiva perfecta. No se llenan solas ni por parar.
- **Cuatro dones y una definitiva**, todos desde el principio. Martillo del Cielo (Q) y Santuario de Piedra (E) son libres: solo esperan su recarga. Sagrario de Hielo (R) quema cuatro velas e Himno (F), tres.
- Todos giran alrededor del escudo de fe: el Martillo lo da por cada enemigo alcanzado, el Santuario lo duplica y no deja que se deshaga, el Sagrario sale con 60 y el Himno lo convierte en daño.
- **La Puerta Abierta (V)**, de sombra y luz. La noche arrastra a todos hacia la puerta y el alba sale de golpe. Con doce velas, entera; con seis, un 70 % más débil. La puerta está modelada en Blender y el gesto, animado en Blender.
- **Interfaz propia**: un altar con las doce velas, la puerta que se abre según arden, cuatro vidrieras y el escudo de fe sobre la vida. Los demás campeones conservan la suya.
- Rama de talentos nueva para la definitiva. En partidas guardadas, los puntos del Incensario vuelven a la bolsa.

### Animaciones

- **Osvald, el sacerdote, animado por completo en Blender.** 34 movimientos hechos clave por clave sobre un esqueleto de control, exportados en glTF (`.glb`) y reproducidos tal cual por el juego.
- Andar y correr: los pies pisan con IK y no patinan, la cadera dibuja un 8 y los brazos van 4 cuadros por detrás de las piernas.
- Golpes con poses claras: la carga llega rápido y se sostiene, el golpe cruza en dos o tres cuadros con la maza estirada, y la pose final se aguanta antes de volver a la guardia.
- Cada don cuenta lo que hace: el incensario gira sobre su cabeza, el sagrario lo encuentra rezando, el santuario nace donde hinca la maza, la penitencia arrastra las almas con el puño y el himno abre el pecho a la luz.
- El desvío «Mano Abierta» por fin se hace con la mano abierta.
- Las dos manos agarran de verdad el asta en los mazazos.

## 0.18.0

- **Animaciones nuevas en todo el juego.** Los seis héroes, los enemigos comunes y los jefes se mueven con inercia: la cadera empieza el golpe, le siguen el pecho, el brazo y el arma, y al terminar el cuerpo se asienta en vez de quedarse quieto de golpe.
- Los pies pisan un punto fijo del suelo. Al cambiar de dirección o detenerse, el héroe frena, apoya el peso y se da la vuelta.
- Los enemigos caminan con marchas naturales y sus golpes llevan carga, impacto y seguimiento.
- Jefes sin saltos entre posturas: patas de Serket, salida de tierra de Jepri, cuerpo de Apofis, cadena y codos de Vharos y manos del Coloso.
- Vharos tira con todo el cuerpo cuando su bola queda hundida.
- **Combate final más ligero.** Las luces de los efectos ya no obligan a rehacer los materiales a mitad de pelea, el cielo se dibuja aparte y menos veces, y la resolución baja antes cuando el equipo no da abasto.
- Corregido: tras un ataque con giro completo, el cuerpo ya no se desenrosca hacia atrás.

## 0.17.0

- Guía de mecánicas en todos los jefes de las dos zonas: una tarjeta dice qué hacer en una frase, el suelo marca dónde y una flecha a los pies lleva hasta allí. Verde es ir, azul es tocar, dorado es golpear y rojo es apartarse.
- Antes de cada mecánica hay unos latidos de calma para leerla. La primera vez que ves una, el tiempo es más largo y fallar cuesta menos de la mitad. Al fallar, el juego explica por qué.
- Sobek nuevo, esculpido desde un cuerpo humano real: cabeza de cocodrilo, cola, nemes, corona, faldón plisado y una alabarda. Once ataques y unas treinta posturas propias, con los pies plantados y tela, cola y tocado con inercia.
- Jepri y Serket pisan de verdad: cada pata apoya en un punto del suelo y solo se levanta para dar el paso. Cargan el cuerpo antes de golpear, acusan los golpes, vuelan, saltan y caen con peso.
- Apofis recoge el cuello en S antes de atacar, se ladea en las curvas, forcejea cuando clava los colmillos y se le ve tragar la luz.
- Cambios de fase con escena propia en los cinco jefes: acusan el golpe, se rehacen y rugen mientras la cámara los rodea. Entradas y muertes rehechas.
- Vharos: animación nueva de todo el cuerpo. Los golpes caen en arco, el peso le sube por el brazo, cambia el apoyo de las manos, respira y busca con el oído ladeando la cabeza.
- Vharos: dos ataques nuevos. La palmada, y la mano azul, que se puede romper si la golpeas a tiempo. Un medidor dice si te oye, y una marca, dónde cree que estás.
- La cámara encuadra a los dioses de la segunda zona para que nunca queden fuera de la vista.
- Apofis tiene algo menos de vida.

## 0.16.3

- Control en la tienda, los dones y el mapa: siempre hay algo marcado, se ve con claridad y sigue marcado después de comprar o repartir.
- La tienda se puede recorrer aunque no alcance el oro.
- Con las flechas del teclado también se recorren la tienda y el mapa.
- Olvidar los dones y salir desde el mapa piden confirmación. En toda pregunta, A confirma y B cancela sin cerrar el menú.
- En los dones, B cierra primero el selector de elemento, y la información ya no tapa la rama.

## 0.16.2

- Golpes al suelo: en cada ataque un solo golpe castiga. Las demás ondas conservan el 18 % del daño y ya no derriban.
- La onda fuerte se reconoce: levanta piedras o fuego y brilla. Las débiles son bajas y tenues.
- Cuando un ataque trae varias ondas propias, la fuerte es la última, algo más lenta y con huecos más anchos.
- Tras recibir un golpe fuerte del suelo, lo que llegue encima en el siguiente latido casi no duele.

## 0.16.1

- Las flechas de Ylva ya no vuelven solas, ni con esquivas ni con habilidades: solo al herir de cerca con los básicos. Un golpe bloqueado, esquivado o a un enemigo inmune no devuelve nada.
- Su flecha cargada es de sombra: deja la marca del elemento y combina con las habilidades.

## 0.16.0

- Ylva cambia de arma y de forma de pelear: arco de cuchillas modelado en Blender, con carcaj donde se ven las flechas que quedan.
- Cinco flechas. Clic izquierdo: flecha al vuelo. Clic derecho: flecha que se carga en medio latido y atraviesa. De cerca, giros con las cuchillas que pegan poco y devuelven flechas.
- Guardia nueva: el arco va al costado y nada cruza el pecho. Animaciones nuevas de disparo, carga, giros y habilidades. Su parada no cambia.
- Habilidades rehechas: Flecha de Brea Viva (un tajo la revienta), Molino de Escarcha, Arco del Trueno (lanza el arco y vuelve), Raíces Atadoras, Paso del Cuervo y Flecha del Alba (gasta todo el carcaj).
- Los demás campeones dan un golpe débil por clic, con un pequeño respiro. Dejar el botón apretado ya no pega solo.
- Esquivar cuesta más aliento y el aliento vuelve más despacio. La esquiva perfecta devuelve casi todo.
- Enemigos marcados: uno o dos por oleada con brasa, escarcha, sangre, piedra o trueno. Cada marca obliga a pelear distinto y da más oro.
- Más dureza en los dos niveles, oleadas nuevas en el primero y opción de Dureza: piadosa, justa o cruel.

## 0.15.0

- La segunda mazmorra pasa de siete a catorce salas, con cuatro guardianes, tres corredores de trampas, dos usureros y el combate final a escala gigante.
- Siete enemigos nuevos con cuerpo y mañas propias: Seguidor de Ra, Guardián de Osiris, Estudiante de Thot, Hija de Bastet, Pesador de Anubis, Arquera de Neit e Hijo de Sobek. Sustituyen a las momias, medjay, úreos y setitas.
- Cuatro guardianes esculpidos en Blender: Jepri, Sobek, Serket y Apofis. Cada uno se detiene en tres umbrales de vida y abre una mecánica distinta.
- Vharos pelea a su verdadero tamaño desde el borde de la sala: oye, golpea con las manos, las fauces y la cadena, y pasa por cinco juicios antes de caer.
- Favores: Isis, el Ojo de Ra y el Martillo de Ptah. Se cargan parando golpes, esquivando justo a tiempo y resolviendo mecánicas (teclas 2, 3 y 4).
- Las habilidades cambian de nombre con el elemento que les pongas.
- Usurero más claro: el oro siempre a la vista, qué hace cada compra, cuánto cambia y cuánto te falta.
- Los compañeros invocados y los dobles de sombra usan ataques de su elemento.
- Eclipse y el Rayo Prisma pegan menos. Enemigos y jefes tienen más vida y hacen más daño.
- La arquera sostiene el arco sin cruzar el pecho, y los antebrazos ya no atraviesan el torso en ningún ataque.

## 0.14.0

- Segunda mazmorra, egipcia: siete salas al otro lado del fragmento, con enemigos propios (momias, medjay, úreos, setitas) más duros y mejor coordinados. Las momias se vuelven a coser una vez si no las quemas.
- Dos corredores solo de trampas. A veces espera en ellos el Rey sin Nombre, un enemigo legendario con mejor recompensa.
- Jefe nuevo: Vharos, el Perro de las Mil Ciegas. No ve, oye: el ruido que haces decide a dónde va. Las campanas lo atraen y se estrella contra ellas.
- Escenas: comienzo de la partida, caída de cada jefe, el fragmento que te traga y la llegada a la arena. Se saltan con Espacio.
- Tres conjuntos de equipo por campeón, cada uno de una figura de su mitología, con aspecto y números distintos. Se ganan de los jefes o se compran, y se cambian desde el mapa.
- Anomalías esculpidas de nuevo en Blender, con el detalle horneado en texturas. La del final de la primera mazmorra también.
- Compañeros invocados: aparecen al encadenar tres reacciones y atacan con el elemento que los llamó. El indicador enseña cuánto falta.
- Dobles de sombra que se colocan alrededor del objetivo y golpean por turnos.
- Nivel máximo 20.

## 0.13.1

- Mano de la arquera corregida: engancha la cuerda con tres dedos, se abre al soltar y cae relajada al correr. La flecha solo aparece cuando la mano está en la cuerda.
- Los campeones ya no aparecen en gris: todos se pintan durante la carga.
- Mucha menos vibración de pantalla y de control.
- Todos los enemigos y jefes tienen un 40 % más de vida y hacen un 30 % más de daño; lo que solo se puede esquivar castiga un 20 % más.
- Aviso fijo cuando quedan dones sin usar.
- Iconos por tipo de objeto en la tienda.
- Ecos, cantos y Libro de Horas guardados por ahora (`ECOS` en `src/core/config.js`).

## 0.13.0

- Campeones nuevos: cuerpos humanos con anatomía real, piel, ojos, pelo y pelo trenzado, hechos en Blender.
- La ropa son ítems aparte. Cada partida empieza con ropa interior y arma, y cada sala despejada da una pieza que cambia el aspecto y los números. También se compran y se pueden ocultar desde el mapa.
- Cada campeón pertenece a una mitología: nórdica, celta, egipcia, mexica, japonesa y griega.
- Telas, túnicas y capas simuladas con física sobre el cuerpo y sobre lo que ya lleva puesto.
- Material físico con luz bajo la piel, brillo de tela y pelo, parpadeo y reflejos del entorno.
- Transiciones con inercia, gestos en reposo, inclinación al correr, variaciones en los ataques y reacción a los golpes.
- Nubes de polvo, fuego y humo simuladas para golpes de suelo, explosiones, géiseres y ondas.
- Grabaciones reales mezcladas con los sonidos de golpes y habilidades.
- Enemigos más duros. Todos pueden esquivar proyectiles, golpes pesados y habilidades; los de rango medio y alto reaccionan antes.

## 0.12.0

- Controles USB: funcionan los que reconoce el navegador y también los genéricos, con un asistente para asignar cada botón.
- Vibración, zona muerta, ayuda para apuntar y botones de Xbox o PlayStation en pantalla (Opciones → Control).
- Las indicaciones cambian solas entre teclado y control, y el juego se pausa si el control se desconecta.
- Corregidas las bandas negras del suelo y la sangre que se volvía blanca en algunas tarjetas gráficas.

## 0.11.0

- Aliento y pulso limitados, costras elementales y una carga propia por campeón.
- El Sin Nombre es una anomalía que recuerda un oficio distinto en cada partida.
- Refuerzos constantes en los jefes y entrada propia para cada uno.
- Lección inicial, compañeros junto al fuego, frascos, reliquias y piedras de Ebbe.
- Proyecto reorganizado en módulos, con Vite, linter, pruebas y documentación.
- El juego se compila y se sube solo a GitHub Pages.
