// NIGROMANTE (tier 4): fragil pero letal. Cortina de orbes en espiral con huecos, prision que se cierra, desvanecerse y alzar muertos.
import {FOES} from '../../assets/foes-data.js';
import {K,V3,rnd} from './kit.js';
const TAU=Math.PI*2;
const I={hip:[0,.05,0],hipR:[.02,.12,0],spR:[.08,0,0],chR:[.12,-.08,0],hdR:[.02,0,.05],hR:[-.42,1.2,.26],dR:[-.04,1,.1],eR:[-1,-.2,-.6],hL:[.34,1.24,.44],eL:[1,-.4,-.4],fR:[-.12,.06,-.06],kR:[-.15,0,1],fL:[.12,.06,.06],kL:[.15,0,1]};
const breathe=(a,b,n,k)=>{const o=[];for(let i=0;i<n;i++){const t=a+(b-a)*(i+1)/n,s=i%2?1:-1;o.push(K(t,k(s,i)))}return o};
const clips={
 rise:{dur:1.3,keys:[K(0,{...I,hip:[0,-.1,0],spR:[.45,0,0],chR:[.45,0,0],hdR:[.75,0,0],hR:[-.16,1.2,.3],dR:[.05,1,0],hL:[.14,1.24,.32]}),K(.7,{hip:[0,.1,0]}),K(.98,{hip:[0,.24,-.05],spR:[-.15,0,0],chR:[-.3,0,0],hdR:[-.45,0,0],hR:[-.62,1.62,.1],dR:[-.3,1,.1],hL:[.7,1.66,.12]},'out'),K(1.3,I)]},
 lanza:{dur:1.7,keys:[K(0,I),K(.4,{hip:[0,.05,-.12],hipR:[-.02,-.35,0],spR:[-.05,-.2,0],chR:[-.08,-.35,0],hdR:[0,.75,0],hR:[-.5,1.5,-.14],dR:[.15,.7,.7],eR:[-1,.2,-.4],hL:[.2,1.45,.6]},'out'),K(.62,{hip:[0,.06,-.16],chR:[-.12,-.42,0],hR:[-.48,1.56,-.22]}),
  K(.72,{hip:[0,0,.2],hipR:[.14,.2,0],spR:[.18,.12,0],chR:[.2,.3,0],hdR:[-.3,-.45,0],hR:[-.1,1.46,.68],dR:[.08,.3,1],hL:[.5,1.2,-.05]},'in'),K(.84,{hip:[0,.02,.1],hR:[-.2,1.46,.42]},'out'),K(.97,{hip:[0,0,.2],hR:[-.06,1.44,.7],dR:[.1,.26,1]},'in'),K(1.12,{hR:[-.2,1.46,.44]},'out'),K(1.22,{hip:[0,-.02,.24],hR:[-.04,1.42,.72]},'in'),K(1.36,{hR:[-.1,1.38,.6]}),K(1.7,I)]},
 empuje:{dur:1.35,keys:[K(0,I),K(.36,{hip:[-.03,0,-.08],hipR:[.02,-.5,0],spR:[.05,-.3,0],chR:[0,-.5,0],hdR:[-.05,1.1,0],hR:[-.6,1.3,-.28],dR:[-.7,.45,-.7],eR:[-1,.2,-.2],hL:[.1,1.3,.55]},'out'),K(.5,{hR:[-.56,1.34,-.34]}),K(.6,{hip:[0,-.05,.12],hipR:[.12,.3,0],spR:[.12,.25,0],chR:[.12,.45,0],hdR:[-.2,-.7,0],hR:[.02,1.2,.66],dR:[.5,.05,1],hL:[.66,1.4,-.1]},'in'),K(.72,{hR:[.36,1.2,.42],dR:[1,.15,.1]},'out'),K(.95,{hR:[.34,1.22,.4]}),K(1.35,I)]},
 // asciende con los brazos abiertos y gira
 cortina:{dur:4.7,keys:[K(0,I),K(.45,{hip:[0,-.08,0],hipR:[.15,0,0],spR:[.25,0,0],chR:[.25,0,0],hdR:[.4,0,0],hR:[-.24,1.12,.42],dR:[.1,1,.1],hL:[.22,1.1,.46]},'out'),K(.92,{hip:[0,.42,0],hipR:[-.06,0,0],spR:[-.15,0,0],chR:[-.28,0,0],hdR:[-.35,0,0],hR:[-.44,2.0,.1],dR:[-.1,1,.05],eR:[-1,-.2,-.3],hL:[.56,1.92,.12],eL:[1,-.2,-.3],fR:[-.1,.3,-.12],fL:[.1,.34,-.04]},'out'),
  ...breathe(.92,4.0,8,s=>({hip:[.03*s,.42+.03*s,0],hR:[-.44,2.0+.03*s,.1],hL:[.58,1.9-.05*s,.14+.04*s]})),K(4.3,{hip:[0,-.04,.05],hipR:[.2,0,0],spR:[.35,0,0],chR:[.3,0,0],hdR:[.35,0,.1],hR:[-.4,1.05,.3],dR:[-.05,1,.12],hL:[.36,.9,.3],fR:[-.12,.06,-.06],fL:[.12,.06,.06]},'in'),K(4.7,I)]},
 // la mano izquierda se cierra y arrastra el anillo hacia el centro
 prision:{dur:3.3,keys:[K(0,I),K(.45,{hip:[0,.08,-.1],hipR:[-.02,.35,0],spR:[-.05,.2,0],chR:[-.12,.35,0],hdR:[0,-.7,0],hL:[.72,1.62,-.02],eL:[1,-.1,-.4],hR:[-.4,1.2,.32]},'out'),K(.75,{hL:[.7,1.68,-.08]}),K(.9,{hip:[0,.02,.14],hipR:[.08,-.15,0],spR:[.12,-.1,0],chR:[.15,-.3,0],hdR:[-.2,.4,0],hL:[.08,1.5,.7],eL:[1,-.2,0]},'in'),
  ...breathe(.9,2.35,5,(s,i)=>({hL:[.08+.03*i+.012*s,1.5-.04*i,.7-.03*i]})),K(2.7,{hip:[0,-.04,-.05],spR:[.25,.1,0],chR:[.25,.2,0],hL:[.34,1.05,.24]},'in'),K(2.9,{}),K(3.3,I)]},
 desvanecer:{dur:1.25,keys:[K(0,I),K(.4,{hip:[0,-.18,0],hipR:[.2,.3,0],spR:[.4,.1,0],chR:[.45,.2,0],hdR:[.6,0,0],hR:[-.12,1.1,.3],dR:[.1,1,.1],hL:[.1,1.14,.34]},'in'),K(.52,{hip:[0,-.1,0]}),K(.72,{hip:[0,.2,-.04],hipR:[-.05,0,0],spR:[-.15,0,0],chR:[-.3,0,0],hdR:[-.35,0,0],hR:[-.62,1.5,.1],dR:[-.3,1,.1],hL:[.7,1.55,.1]},'out'),K(1.25,I)]},
 alzar:{dur:2.4,keys:[K(0,I),K(.55,{hip:[0,.12,-.06],hipR:[-.04,0,0],spR:[-.1,0,0],chR:[-.2,-.1,0],hdR:[-.2,0,0],hR:[-.4,1.72,.24],dR:[0,1,.05],hL:[.36,.78,.46]},'out'),K(.8,{hR:[-.4,1.78,.22]}),K(.9,{hip:[0,-.1,.06],hipR:[.18,0,0],spR:[.22,0,0],chR:[.22,0,0],hdR:[-.1,0,0],hR:[-.4,1.08,.34],hL:[.34,.66,.5]},'in'),
  K(1.45,{hip:[0,.14,-.04],hipR:[-.04,0,0],spR:[-.12,0,0],chR:[-.28,0,0],hdR:[-.4,0,0],hR:[-.42,1.2,.3],hL:[.46,1.92,.3],eL:[1,-.2,-.2]},'io'),K(1.8,{hL:[.48,1.96,.26]}),K(2.4,I)]}
};
const tip=e=>V3(e.pos.x+e.dir.x*.95,1.25,e.pos.z+e.dir.z*.95);
const minions=(e,ctx)=>{let n=0;for(const o of ctx.enemies)if(!o.dead&&o.type==='melee'&&(o.owner===e||o.pos.distanceToSquared(e.pos)<196))n++;return n};
/** sitio libre a 8-10 m del jugador */
const spot=(e,ctx)=>{const p=ctx.player.pos,B=(ctx.bounds||19.3)-1.6,o=V3();let best=null,bs=-1e9;for(let i=0;i<10;i++){const a=i/10*TAU+rnd(0,.5),r=rnd(8,10.5);o.set(p.x+Math.sin(a)*r,0,p.z+Math.cos(a)*r);let s=-Math.max(0,Math.abs(o.x)-B)*3-Math.max(0,Math.abs(o.z)-B)*3+Math.min(5,o.distanceTo(e.pos))*.4;for(const c of ctx.colliders||[])if(Math.hypot(o.x-c.x,o.z-c.z)<c.r+1)s-=9;if(s>bs){bs=s;best=o.clone()}}best.x=Math.max(-B,Math.min(B,best.x));best.z=Math.max(-B,Math.min(B,best.z));return best};
export default {id:'nigromante',tier:4,
 type:{label:'Nigromante',hp:480,speed:2.9,walk:1.7,radius:.5,height:2.6,scale:1.12,mass:1.6,poiseMax:120,ring:8.5,reach:14,cool:[1.1,2],big:[2.6,4.4],turn:5.5,emI:2.8,rim:.65,rimC:0x9a78d8,stop:1.2},
 data:FOES.nigromante,variants:[{},{tint:{robe:[1.5,.8,.8]}},{tint:{robe:[.7,1.1,1.25]}}],
 body:{h:1.12,r:.13,a:.63,w:.18,k:1.15},idle:I,clips,chain:{lanza:.8,empuje:1.1,cortina:.4,prision:.7,desvanecer:.3,alzar:.8},
 gait:{a:1.3,b:.5,d0:.6,d1:.55,run:9,lift:.05,crouch:0,sway:.018,yaw:.03,roll:.02,bob:.012,arm:.02,lean:.1,hit:0,w:.6},
 cuts:['head','uaR','uaL','spine'],rag:{mass:58,tools:{R:.75},toolMass:.014,radii:{torso:.12,pelvis:.13}},anat:{com:.1,foot:0,lock:0,spring:1.3},crk:0,blade:[.5,.95],ai:'ranged',phases:[.5],
 onSpawn(e){e.away=0;e.first3=0},
 onUpdate(e,dt){e.away=Math.max(0,(e.away||0)-dt)},
 onPhase(e){e.c={...e.c,cool:[.6,1.3],big:[1.6,2.8]};e.cool=Math.min(e.cool,.3)},
 // si se le echan encima, primero se escapa; si no puede, barre con el baculo
 brain(e,ctx,{dist}){if(dist<3.6&&e.away<=0){e.away=rnd(5,7);return'desvanecer'}if(dist<3&&e.cool<=0)return'empuje'},
 attacks:{
  lanza:{min:3,max:14,weight:1,first:.72,track:.1,run(e){const f=(da)=>()=>{const d=e.aim(30,.35).sub(e.pos).setY(0).normalize(),a=Math.atan2(d.x,d.z)+da;e.shoot('soul',{from:tip(e),dir:V3(Math.sin(a),0,Math.cos(a)),speed:10.5,dmg:34});e.sfx('necro_orb')};e.sfx('necro_cast');e.at(.72,f(0));e.at(.97,f(.05));e.at(1.22,f(-.05))}},
  empuje:{max:3.2,weight:.4,hits:[{t:.6,shape:'cone',r:3.5,arc:2.6,dmg:40,heavy:true,tele:.6}]},
  // espiral de orbes: cada brazo deja huecos de dos orbes; se cruza por el hueco o con dash
  cortina:{big:true,min:2.5,max:13,cd:[9,13],weight:1.2,first:.95,track:.4,turn:3,expose:1.5,
   run(e,ctx){e.sfx('necro_cast');const c=e.pos.clone(),A=e.phase>0?4:3,s=Math.random()<.5?1:-1,a0=rnd(0,TAU);ctx.fx?.telegraph&&e.tele('circle',c,{r:1.7,dur:.95,unblockable:true});e.at(.95,()=>e.area({shape:'circle',pos:e.pos,r:1.7,dmg:60,heavy:true,unblockable:true}));
    e.every(.95,3.95,.15,i=>{if(!(i%2))e.sfx('necro_orb');for(let k=0;k<A;k++){if((i+k*2)%6>3)continue;const a=a0+k*TAU/A+s*i*.15*1.05,d=V3(Math.sin(a),0,Math.cos(a));e.shoot('soul',{from:V3(e.pos.x+d.x*.8,1.1,e.pos.z+d.z*.8),dir:d,speed:5.4,dmg:46})}})}},
  // anillo que se cierra sobre el jugador con dos puertas, y remate en el centro
  prision:{big:true,min:3,max:14,cd:[8,12],weight:1.2,first:.9,track:.3,expose:1.5,
   run(e,ctx){e.sfx('necro_cast');const c=e.aim(16),g=rnd(0,TAU),R=6.4;e.tele('ring',c,{r0:R-.5,r:R+.3,dur:.9,unblockable:true});
    e.at(.9,()=>{e.wave(c,{r0:R,r1:.9,speed:3.3,w:.75,h:1.7,gaps:e.phase>0?[[g,.42]]:[[g,.42],[g+Math.PI,.42]],dmg:70,heavy:true,unblockable:true})});
    e.at(1.5,()=>e.tele('circle',c,{r:2.6,dur:1.1,unblockable:true}));e.at(2.6,()=>{e.area({shape:'circle',pos:c,r:2.6,dmg:90,heavy:true,unblockable:true});ctx.fx?.nova?.(c,{element:e.element||'sombra',r:2.6,dur:.5});e.sfx('slam_huge',c);e.shake(.5)})}},
  // se pliega, deja una bomba de almas donde estaba y reaparece lejos
  desvanecer:{max:99,weight:0,when:()=>false,first:.42,run(e,ctx){const o=e.pos.clone();e.sfx('teleport_dark');e.at(.42,()=>{const p=spot(e,ctx);e.blink(p);e.face();ctx.fx?.telegraph?.('circle',o,{r:2.5,dur:.75,unblockable:true,element:e.element});e.after(.75,()=>{e.area({shape:'circle',pos:o,r:2.5,dmg:62,heavy:true,unblockable:true});ctx.fx?.nova?.(o,{element:e.element||'sombra',r:2.5,dur:.45});e.sfx('explosion',o)})})}},
  alzar:{big:true,min:4,max:16,cd:[15,20],weight:1.5,first:.9,expose:1.2,when:(e,ctx)=>minions(e,ctx)<2,run(e,ctx){e.sfx('necro_cast');e.at(.9,()=>{e.shake(.25);for(const s of[-1,1]){const x=e.pos.x+e.dir.x*1.6+e.dir.z*2*s,z=e.pos.z+e.dir.z*1.6-e.dir.x*2*s;ctx.fx?.pillar?.(V3(x,.02,z),{color:0x9a4dff,h:2.2,dur:.7});e.at(1.4,()=>{const m=e.summon('melee',x,z);if(m)m.owner=e})}})}}
 }};
