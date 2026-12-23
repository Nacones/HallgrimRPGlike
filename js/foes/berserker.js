// BERSERKER (tier 3): delgado, veloz, dos hachas. Salto aniquilador, torbellino que persigue y furia bajo 40 %.
import {FOES} from '../../assets/foes-data.js';
import {K,V3,rnd} from './kit.js';
const I={hip:[0,-.13,0],hipR:[.1,.18,0],spR:[.15,.02,0],chR:[.12,-.14,0],hdR:[-.36,0,.06],hR:[-.48,.86,.26],dR:[-.3,.35,1],eR:[-1,.0,-.7],hL:[.46,1.0,.38],dL:[.25,.5,1],eL:[1,0,-.6],fR:[-.21,0,-.2],aR:[0,-.45],kR:[-.4,0,1],fL:[.18,0,.2],aL:[0,.2],kL:[.3,0,1]};
// salto: agazapado -> vuelo con las hachas atras de la cabeza -> hachazo doble que se queda clavado. o = desfase, j = carga
const leapKeys=(o,j)=>[
 K(o+j*.55,{hip:[0,-.42,-.1],hipR:[.55,.05,0],spR:[.35,0,0],chR:[.3,0,0],hdR:[-.85,0,0],hR:[-.52,.62,-.32],dR:[-.3,-.1,-1],eR:[-1,.2,-.5],hL:[.52,.62,-.32],dL:[.3,-.1,-1],eL:[1,.2,-.5],fR:[-.2,0,-.24],aR:[.25,-.3],fL:[.2,0,.12],aL:[0,.25]},'out'),
 K(o+j*.93,{hip:[0,-.47,-.08],hipR:[.62,.03,0],hR:[-.5,.6,-.4],hL:[.5,.6,-.4]}),
 K(o+j+.06,{hip:[0,.06,.08],hipR:[.15,0,0],spR:[-.1,0,0],chR:[-.2,0,0],hdR:[-.3,0,0],hR:[-.42,1.5,.25],dR:[-.1,1,.3],hL:[.42,1.5,.25],dL:[.1,1,.3],fR:[-.15,.02,-.36],aR:[1.0,-.1],fL:[.15,.12,-.1],aL:[.6,.1]},'out'),
 K(o+j+.24,{hip:[0,.12,0],hipR:[-.12,0,0],spR:[-.25,0,0],chR:[-.38,0,0],hdR:[.1,0,0],hR:[-.26,1.86,-.12],dR:[.05,.35,-1],eR:[-1,.3,.2],hL:[.26,1.86,-.12],dL:[-.05,.35,-1],eL:[1,.3,.2],fR:[-.2,.42,-.22],aR:[.7,0],kR:[-.4,.4,1],fL:[.2,.5,.16],aL:[.2,0],kL:[.4,.5,1]}),
 K(o+j+.38,{hip:[0,.1,.02],chR:[-.42,0,0],hR:[-.24,1.88,-.18],hL:[.24,1.88,-.18],fR:[-.24,.2,-.2],fL:[.24,.22,.3]}),
 K(o+j+.47,{hip:[0,-.44,.12],hipR:[.45,0,0],spR:[.34,0,0],chR:[.3,0,0],hdR:[-.8,0,0],hR:[-.2,.5,.66],dR:[.08,-.3,1],eR:[-1,.1,-.2],hL:[.2,.5,.66],dL:[-.08,-.3,1],eL:[1,.1,-.2],fR:[-.27,0,-.3],aR:[.5,-.3],kR:[-.5,0,1],fL:[.26,0,.32],aL:[0,.25],kL:[.5,0,1]},'in')];
const stuck=(t,end)=>[K(t+.1,{hip:[0,-.4,.1],hR:[-.2,.54,.64],hL:[.2,.54,.64]},'out'),K(t+.5,{hip:[0,-.44,.08],spR:[.4,0,0],hdR:[-.35,.1,.1]}),K(t+.72,{hip:[0,-.36,-.06],hipR:[.4,0,0],chR:[.2,-.1,0],hdR:[-.5,0,0],hR:[-.26,.66,.5],dR:[.05,0,1],hL:[.28,.7,.5],dL:[0,.1,1]}),K(end,I)];
const SPIN0=.8,SPIN1=2.95;
const steps=[];for(let t=SPIN0,i=0;t<SPIN1-.05;t+=.17,i++){const a=i%2;steps.push(K(t+.12,{hip:[a?.05:-.05,-.2-(a?.03:0),.03],spR:[.12,.05,a?.07:-.07],hR:[-.7,1.14+(a?.08:-.05),.18],hL:[.7,1.1+(a?-.05:.08),-.18],fR:[-.2,a?.1:0,a?.1:-.12],fL:[.2,a?0:.1,a?-.12:.1]},'lin'))}
const clips={
 // tres hachazos: derecha, izquierda y (tarde) los dos
 tajos:{dur:1.85,keys:[K(0,I),
  K(.24,{hip:[-.02,-.13,-.1],hipR:[.08,-.38,0],spR:[.08,-.2,0],chR:[0,-.45,-.1],hdR:[-.2,.85,0],hR:[-.44,1.6,-.16],dR:[.05,.55,-1],eR:[-1,.2,-.2],hL:[.28,1.1,.52],dL:[.3,.7,1]},'out'),K(.34,{hR:[-.42,1.66,-.22]}),
  K(.42,{hip:[.02,-.26,.18],hipR:[.3,.3,0],spR:[.38,.15,0],chR:[.35,.35,.05],hdR:[-.6,-.5,0],hR:[.04,.82,.68],dR:[.35,-.35,1],hL:[.5,1.4,-.12],dL:[0,.6,-1],eL:[1,.2,-.2],fL:[.18,0,.46],fR:[-.2,0,-.3],aR:[.4,-.3]},'in'),
  K(.53,{hR:[.22,.58,.42],dR:[.8,-.4,.6],hL:[.44,1.6,-.2],chR:[.3,.5,.08]},'out'),
  K(.68,{hip:[-.02,-.28,.2],hipR:[.3,-.28,0],spR:[.4,-.15,0],chR:[.35,-.35,-.05],hdR:[-.6,.5,0],hL:[-.04,.8,.7],dL:[-.35,-.35,1],hR:[-.44,1.1,-.02],dR:[-.4,.6,-.6],fR:[-.18,0,.44],aR:[0,-.1],fL:[.2,0,-.26],aL:[.45,.2]},'in'),
  K(.78,{hL:[-.24,.6,.4],dL:[-.8,-.4,.6],hR:[-.5,1.3,-.1]},'out'),
  K(1.02,{hip:[0,.02,-.06],hipR:[-.08,0,0],spR:[-.18,0,0],chR:[-.32,0,0],hdR:[-.05,0,0],hR:[-.26,1.84,-.08],dR:[0,.5,-1],hL:[.26,1.84,-.08],dL:[0,.5,-1],fL:[.2,0,.02],aL:[0,.2]},'out'),K(1.12,{hip:[0,.03,-.1],chR:[-.38,0,0],hR:[-.25,1.86,-.14],hL:[.25,1.86,-.14]}),
  K(1.2,{hip:[0,-.34,.2],hipR:[.34,0,0],spR:[.33,0,0],chR:[.28,0,0],hdR:[-.75,0,0],hR:[-.17,.62,.7],dR:[.1,-.3,1],hL:[.17,.62,.7],dL:[-.1,-.3,1],fL:[.22,0,.5],fR:[-.24,0,-.26],aR:[.5,-.3]},'in'),K(1.3,{hR:[-.17,.67,.67],hL:[.17,.67,.67]},'out'),K(1.48,{hip:[0,-.32,.18]}),K(1.85,I)]},
 // tijera: brazos abiertos y cruce
 tijera:{dur:1.35,keys:[K(0,I),K(.34,{hip:[0,-.2,-.16],hipR:[0,0,0],spR:[-.05,0,0],chR:[-.32,0,0],hdR:[-.15,0,0],hR:[-.74,1.28,-.16],dR:[-1,.35,-.5],eR:[-1,.2,-.6],hL:[.74,1.28,-.16],dL:[1,.35,-.5],eL:[1,.2,-.6]},'out'),K(.52,{hip:[0,-.24,-.18],chR:[-.38,0,0],hR:[-.72,1.32,-.26],hL:[.72,1.32,-.26]}),
  K(.6,{hip:[0,-.24,.22],hipR:[.25,0,0],spR:[.3,0,0],chR:[.32,0,0],hdR:[-.5,0,0],hR:[-.02,1.12,.66],dR:[.75,-.05,.8],eR:[-1,-.1,-.2],hL:[.04,.98,.68],dL:[-.75,-.05,.8],eL:[1,-.1,-.2],fL:[.18,0,.5],fR:[-.2,0,-.34],aR:[.45,-.3]},'in'),
  K(.7,{hR:[.2,1.02,.5],dR:[1,-.1,.15],hL:[-.18,.88,.52],dL:[-1,-.1,.15]},'out'),K(.92,{hip:[0,-.22,.18]}),K(1.35,I)]},
 salto:{dur:2.0,keys:[K(0,I),...leapKeys(0,.53),...stuck(1.0,2.0)]},
 saltoDoble:{dur:2.95,keys:[K(0,I),...leapKeys(0,.53),K(1.12,{hip:[0,-.38,.06]},'out'),...leapKeys(1.0,.48),...stuck(1.95,2.95)]},
 torbellino:{dur:4.1,keys:[K(0,I),K(.4,{hip:[-.04,-.32,-.04],hipR:[.2,-.5,0],spR:[.2,-.3,0],chR:[.15,-.55,0],hdR:[-.3,1.1,0],hR:[-.62,.95,-.34],dR:[-.8,.05,-.8],hL:[-.02,1.02,.5],dL:[-.9,.1,.4],eL:[1,.1,.2],fL:[.24,0,.26],fR:[-.26,0,-.24]},'out'),K(.7,{hip:[-.05,-.36,-.06],chR:[.15,-.7,0],hR:[-.55,.95,-.44]}),
  K(SPIN0,{hip:[0,-.2,.03],hipR:[.05,0,0],spR:[.12,0,0],chR:[.05,.1,0],hdR:[-.25,.3,0],hR:[-.7,1.12,.18],dR:[-1,.02,.25],eR:[-1,.2,-.4],hL:[.7,1.12,-.18],dL:[1,.02,-.25],eL:[1,.2,-.4]},'in'),...steps,
  // mareado: tropieza y se apoya
  K(3.15,{hip:[.14,-.26,.12],hipR:[.3,.2,-.1],spR:[.3,.1,-.12],chR:[.25,.1,-.14],hdR:[.3,-.2,-.25],hR:[-.4,.7,.35],dR:[-.2,-.5,1],hL:[.6,.85,.1],dL:[.7,-.4,.5],fL:[.38,0,.3],fR:[-.12,0,-.1]},'out'),K(3.45,{hip:[-.08,-.3,.1],hipR:[.3,-.1,.1],spR:[.35,0,.1],chR:[.3,-.05,.12],hdR:[.4,.2,.28],hR:[-.42,.56,.38],hL:[.45,.62,.36],dL:[.2,-.6,1]}),K(3.75,{hip:[.03,-.26,.05],hdR:[.2,-.1,-.15]}),K(4.1,I)]},
 rugido:{dur:1.7,keys:[K(0,I),K(.4,{hip:[0,-.4,-.05],hipR:[.4,0,0],spR:[.35,0,0],chR:[.3,0,0],hdR:[-.2,0,0],hR:[-.22,.7,.42],dR:[.6,.3,.7],hL:[.22,.76,.44],dL:[-.6,.3,.7]},'out'),K(.55,{hip:[0,-.43,-.05]}),
  K(.7,{hip:[0,-.08,.1],hipR:[-.16,0,0],spR:[-.32,0,0],chR:[-.5,0,0],hdR:[-.75,0,0],hR:[-.72,1.22,-.12],dR:[-.6,1,-.1],eR:[-1,-.2,-.6],hL:[.72,1.22,-.12],dL:[.6,1,-.1],eL:[1,-.2,-.6],fL:[.27,0,.2],fR:[-.28,0,-.2]},'snap'),
  ...[.8,.88,.96,1.04,1.12,1.2,1.28].map((t,i)=>K(t,{hdR:[-.75,i%2?.07:-.07,i%2?.05:-.05],hR:[-.72,1.22+(i%2?.025:0),-.12],hL:[.72,1.22+(i%2?0:.025),-.12]},'lin')),K(1.7,I)]}
};
const land=(e,p,r,dmg)=>{e.area({shape:'circle',pos:p,r,dmg,heavy:true,unblockable:true});e.slam(p,r);e.sfx('slam_huge',p)};
const endWhirl=e=>{e.whirlFx?.end?.();e.whirlFx=null};
export default {id:'berserker',tier:3,
 type:{label:'Berserker',hp:300,speed:4.7,walk:2.1,radius:.5,height:2.15,scale:1.1,mass:1.5,poiseMax:90,ring:4.2,reach:2.7,cool:[.35,.9],big:[2.2,4],turn:8,emI:2.4,rim:.55,rimC:0xc26a40,stop:1.1},
 data:FOES.berserker,variants:[{},{tint:{pelt:[2.1,2.1,2.2],body:[.95,.9,.9]}},{tint:{pelt:[1.5,.9,.6],gear:[1.3,.8,.7]}}],
 body:{h:1.02,r:.13,a:.63,w:.21,k:.95},idle:I,clips,chain:{tajos:.8,tijera:1,salto:.6,saltoDoble:.6,torbellino:0,rugido:.6},
 gait:{a:.66,b:.46,d0:.6,d1:.4,run:3,lift:.15,crouch:.05,sway:.035,yaw:.18,roll:.06,bob:.026,arm:.16,lean:.085,hit:.035,w:.85},
 cuts:['head','uaR','uaL','ulR','ulL','spine'],rag:{mass:82,tools:{R:.5,L:.5},toolMass:.016,radii:{torso:.13,pelvis:.12}},anat:{com:.4,spring:1.2},crk:0,blade:[.24,.55],bladeL:[.24,.55],ai:'melee',phases:[.4],
 onSpawn(e){e.fury=false;e.roar=false},
 onPhase(e){e.fury=true;e.roar=true;e.cool=0;e.c={...e.c,speed:e.c.speed*1.22,cool:[.2,.7],big:[1.8,3.2]};if(['move','attack','recover','hurt'].includes(e.state))e.startAttack('rugido')},
 onUpdate(e){if(e.whirlFx&&e.casting!=='torbellino')endWhirl(e)},onDeath:endWhirl,
 brain(e,ctx){if(e.roar)return'rugido'},
 attacks:{
  tajos:{max:2.7,weight:1,hits:[{t:.42,range:2.4,arc:2,dmg:24},{t:.68,range:2.4,arc:2,dmg:24},{t:1.2,range:2.6,arc:1.6,dmg:34,heavy:true}],lunge:[{t:.33,v:5},{t:.59,v:5},{t:1.12,v:6}],track:.12},
  tijera:{max:3.4,weight:.8,hits:[{t:.6,range:2.6,arc:2.6,dmg:32,heavy:true}],lunge:[{t:.5,v:9}]},
  salto:{big:true,min:1.8,max:11,cd:[5,8],weight:1.2,first:1.0,turn:7,track:.4,expose:1.3,
   when:e=>!e.fury,run(e){e.sfx('leap');const p=e.aim(10.5,.15);e.at(.12,()=>{p.copy(e.aim(10.5,.15));e.tele('circle',p,{r:2.7,dur:.88,unblockable:true});e.jump(p,.55,1.0,2.6)});e.at(1.0,()=>land(e,p,2.7,68))}},
  saltoDoble:{big:true,min:1.5,max:12,cd:[4,6],weight:1.4,phase:1,first:1.0,turn:8,track:.3,expose:1.5,
   run(e){e.sfx('leap');const p=V3(),q=V3();e.at(.12,()=>{p.copy(e.aim(10.5,.15));e.tele('circle',p,{r:2.5,dur:.88,unblockable:true});e.jump(p,.55,1.0,2.6)});e.at(1.0,()=>land(e,p,2.5,58));
    e.at(1.15,()=>{q.copy(e.aim(10.5,.1));e.face(Math.atan2(q.x-e.pos.x,q.z-e.pos.z));e.sfx('leap');e.tele('circle',q,{r:3,dur:.8,unblockable:true});e.jump(q,1.5,1.95,2.9)});e.at(1.95,()=>land(e,q,3,68))}},
  torbellino:{big:true,min:0,max:7,cd:[8,12],weight:1,first:SPIN0,track:0,turn:0,expose:1.7,
   run(e,ctx){e.sfx('whirl');const T=e.tele('circle',e.pos,{r:2.3,dur:SPIN0,unblockable:true});e.whirlT=T;e.vx=e.vz=0;e.at(SPIN0,()=>{e.whirlFx=ctx.fx?.whirl?.(e.root,{element:e.element,r:2.2})||null});
    e.every(SPIN0,SPIN1,.42,()=>{e.area({shape:'circle',pos:e.pos,r:2.2,dmg:54,heavy:true,unblockable:true});e.sfx('enemy_swing')});e.at(SPIN1,()=>endWhirl(e))},
   // gira y persigue: acelera despacio, se le puede correr en curva (mas lento que el heroe)
   tick(e,dt,T,ctx){if(T<SPIN0){e.whirlT?.pos?.copy(e.pos);return}if(T>SPIN1)return;const w=17*Math.min(1,(T-SPIN0)*4+.4)*(T>SPIN1-.3?.6:1);e.ry-=w*dt;const p=ctx.player.pos,x=p.x-e.pos.x,z=p.z-e.pos.z,l=Math.hypot(x,z)||1,v=e.fury?5.4:4.7,k=1-Math.exp(-dt*2.6);e.vx+=(x/l*v-e.vx)*k;e.vz+=(z/l*v-e.vz)*k;e.go(l<.7?0:e.vx,l<.7?0:e.vz)}},
  rugido:{big:true,max:99,weight:0,when:e=>false,first:.7,expose:0,run(e){const p=e.pos.clone();e.sfx('berserker_roar');e.tele('circle',p,{r:3.4,dur:.7,unblockable:true});e.at(.7,()=>{e.roar=false;e.area({shape:'circle',pos:p,r:3.4,dmg:45,heavy:true,unblockable:true});e.ctx.fx?.nova?.(p,{element:e.element||'fuego',r:3.4,dur:.45});e.shake(.5)})}}
 }};
