# Formato de un enemigo

Cada tipo vive en `src/enemies/foes/ID.js` y se registra en `src/enemies/foes/index.js`. El motor (`src/enemies/enemy.js`) hace el resto: malla, IA, postura y trapo. El ejemplo más completo es `foes/base.js`.

Un archivo de `foes/` no importa `enemy.js`: sería un círculo. Usa `../shared/foe-kit.js` y `../../characters/rig.js`.

## Datos y manos

- Datos: FOES.ID={rest,bones,parts}, igual que src/data/enemies-data.js (tools/models/enemies_build.py). HUESOS EXTRA nuevos, listos para usar en la malla:
- wpR / wpL = arma de cada mano (cuelga de rig.weaponR/L: gira en el puño, la muñeca NO se tuerce). reposo = haX + normalize(haX-laX)*.07; hoja por +Z.
- shd = escudo (cuelga de rig.shield, orientado por sN). reposo = laL+(haL-laL)*.75; normal +Z, arriba +Y.
- Pon el arma en wpR, no en haR. bones = los 19 + los extra; en rest puedes omitir su posición (se calcula). Cualquier otro hueso extra: va en espacio de modelo y lo mueves tú en onUpdate (e.v.x.nombre).
- Manos: importa `hand` de tools/models/enemies_build.py: hand(part,J,'R',col,grip=True,size=1) -> palma, 4 dedos con falanges y pulgar cerrados sobre la empuñadura (grip) o abiertos en garra. Usa una Part aparte 'hands' con res .006.

## Definición

```js
export default {
 id:'berserker', tier:3,
 type:{label,hp,speed,walk,radius,height,scale,mass,poiseMax,ring,reach,cool:[a,b],big:[a,b],turn,emI,rim,rimC,stop},   // ring=distancia a la que ronda; reach=a la que lanza básicos; cool=s entre básicos; big=s entre habilidades grandes; stop=distancia mínima
 data:FOES.berserker,
 variants:[{},{skip:['casco'],tint:{tela:[1.2,.8,.7]}}],   // opcional: partes que se omiten / multiplicador de color por parte (sin draw calls extra)
 body:{h:.98,r:.12,a:.62,w:.2,k:1},   // altura de cadera, grosor, brazo, hombro, lentitud: con esto e idle se generan solos rise hurtF hurtB stun recover deathB deathF getup_front getup_back. Si los pones en clips, mandan los tuyos.
 idle:{hip,hipR,...},                 // pose de guardia (formato POSE de rig.js)
 clips:{leap:{dur,loop?,keys:[K(t,{...},'in')]}},   // K de kit.js
 chain:{leap:1},                      // cadena cinética automática por clip (0 = nada)
 gait:{a,b,d0,d1,run,lift,crouch,sway,yaw,roll,bob,arm,lean,hit,w},  // o preset: 'ligero' | 'medio' | 'pesado'
 cuts:['head','uaR','uaL','ulR','ulL','spine'], rag:{mass,tools:{R,L},toolMass,radii}, anat:{}, crk:0,
 blade:[z0,z1], bladeL:[z0,z1],       // para estelas de main
 ai:'melee'|'ranged',                 // rondar y acercarse, o mantener distancia
 phases:[.65,.3],                     // umbrales de vida; e.phase=0,1,2 ; llama onPhase(e,n,ctx)
 guard:{arc:1.9,hits:5,down:1.6},     // opcional: bloquea de frente golpes ligeros sin elemento
 onSpawn(e,ctx){}, onUpdate(e,dt,ctx){}, onPhase(e,n,ctx){}, onHit(e,h){}, onDeath(e,ctx){},
 brain(e,ctx,{dist,off,big}){},       // opcional: devuelve nombre de ataque, null (nada) o undefined (IA normal). big=true si hay cupo de habilidad grande
 attacks:{
  // BÁSICO declarativo
  tajo:{max:2.4,hits:[{t:.55,range:2.3,arc:2,dmg:26,heavy:false}],lunge:[{t:.46,v:7}]},
  // HABILIDAD GRANDE: big:true (máx. 2 a la vez en toda la pantalla, deja expuesto)
  salto:{big:true,clip:'leap',min:4,max:11,cd:[7,10],weight:1,phase:0,first:.95,track:.35,turn:6,expose:1.4,
   when(e,ctx,d){return true},
   run(e,ctx){const p=e.aim(10);e.tele('circle',p,{r:2.6,dur:.95,unblockable:true});e.jump(p,.45,.95,2.4);
     e.at(.95,()=>{e.area({shape:'circle',pos:p,r:2.6,dmg:60,heavy:true,unblockable:true});e.slam(p,2.6)})},
   tick(e,dt,T,ctx){} }          // opcional, cada fotograma mientras dura
 }}
```

## Referencia

- Campos de ataque: clip (def.=nombre) · dur (def.=duración del clip; obligatorio si el clip es loop) · first (instante del primer golpe; def. hits[0].t) · track: deja de girar hacia el jugador `track` s antes de first (def .13) · turn · min,max distancia · cd:[a,b] propio · weight · phase mínima · expose (s expuesto tras acabar) · speed del clip · hold (s extra que ocupa el cupo de habilidad tras el clip).
- hits[]: {t, shape:'melee'(def)|'circle'|'ring'|'line'|'cone', range,arc,fwd | r,r0,len,w,arc,fwd, dmg,heavy,unblockable, tele:segundos}. tele>0 dibuja el telégrafo solo. w de 'line' = ancho TOTAL; arc = ángulo TOTAL.
- Métodos de e dentro de run/tick (el reloj T va con la lentitud; si lo interrumpen, at/tele/jump se cancelan solos):
- e.at(t,fn) · e.every(t0,t1,paso,fn(i)) · e.aim(maxDist,adelanto=0)->Vector3 donde está el jugador (y=0) · e.dir (Vector3 frente) · e.face(ry?)
- e.tele(shape,pos,{dir,r,r0,len,w,arc,dur,unblockable})->{pos,dir,end()} · e.area({shape,pos,dir,...,dmg,heavy,unblockable})->'miss'|'dodge'|'block'|'parry'|'hit' · e.melee({range,arc,dmg,heavy,fwd})
- e.jump(pos,t0,t1,alto) parábola · e.lunge.copy(dir).multiplyScalar(v) impulso · e.go(vx,vz) velocidad fija este fotograma (en tick) · e.anim(clip,{fade,speed}) cambia de clip a mitad
- e.shoot(kind,{from?,dir,speed,dmg,heavy}) · e.summon(type,x,z) · e.blink(pos) · e.slam(pos,r) polvo+grieta+temblor · e.sfx(n,pos?) · e.shake(a) · e.finish() acaba ya
- PERSISTENTES (siguen aunque lo interrumpan): e.task(fn(dt,t)->true si sigue, alTerminar) · e.after(s,fn)
- e.wave(pos,{r0,r1,speed,w,h,gaps:[[angulo,semiancho],...],dmg,heavy,unblockable}) anillo sólido que se expande (o se cierra si r1<r0), con huecos; pega una vez y se atraviesa con dash
- e.fall(pos,{delay,r,dmg,kind:'rock'|'sword',scale,unblockable:true}) cosa que cae del cielo con su círculo en el suelo (instanciado; la espada queda clavada 1.5 s)
- Estado legible por main/UI: e.tier e.label e.hp e.maxHp e.poise e.poiseMax (poise = ACUMULADA: 0 intacta, poiseMax = se rompe) e.exposed e.phase e.phases e.casting (nombre de habilidad grande o null) e.radius e.height e.element e.state
- hit() -> {killed,blocked?,broke?}. e.parried() = lo que debe llamar main al parar un golpe (tier<=2 aturde 2.2 s; tier>=3 corta el ataque, +40% de postura, expuesto 1.2 s). stun(s) en tier>=3 solo suma postura salvo stun(s,true). Congelar/enraizar ya se recorta dentro según tier.
