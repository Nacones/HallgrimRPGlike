// Enemigos base: draugr (melee), brujo arquero (archer) y coloso (brute).
import {K,V3,rnd,deaths,getups,pose} from './kit.js';
import {ENEMIES} from '../../assets/enemies-data.js';
import {OFF as O} from '../rig.js';
const PI=Math.PI;
// ================= POSES =================
const IDLE={
 melee:{hip:[0,-.13,-.04],hipR:[.12,.12,0],spR:[.3,0,.04],chR:[.3,-.1,0],hdR:[-.5,0,.14],hR:[-.42,.72,.24],dR:[-.2,-.42,1],eR:[-.8,.1,-1],hL:[.36,.84,.4],eL:[.9,.1,-.8],fR:[-.2,0,-.16],aR:[0,-.35],kR:[-.35,0,1],fL:[.17,0,.16],aL:[0,.2],kL:[.3,0,1]},
 archer:{hip:[0,-.03,0],hipR:[.03,-.25,0],spR:[.06,0,0],chR:[.12,0,0],hdR:[.0,.25,0],hR:[-.27,1.02,.3],dR:[0,-.3,1],eR:[-1,-.1,-.6],hL:[.36,1.06,.32],dL:[.15,1,.3],eL:[1,-.1,-.5],fR:[-.14,0,-.1],aR:[0,-.3],kR:[-.2,0,1],fL:[.12,0,.1],kL:[.15,0,1]},
 brute:{hip:[0,-.05,-.04],hipR:[.12,.08,0],spR:[.14,0,0],chR:[.16,-.06,0],hdR:[-.3,0,0],hR:[-.74,.58,.3],dR:[-.05,-.42,1],eR:[-1,.15,-.6],hL:[.8,.55,.3],eL:[1,.15,-.6],fR:[-.31,0,-.1],aR:[0,-.35],kR:[-.4,0,1],fL:[.31,0,.12],aL:[0,.35],kL:[.4,0,1]}};
const mI=IDLE.melee,aI=IDLE.archer,bI=IDLE.brute;
const CLIPS={
melee:{
 rise:{dur:.8,keys:[K(0,{...mI,hip:[0,-.4,0],spR:[.1,0,0],chR:[-.1,0,0],hdR:[-.6,0,0],hR:[-.25,1.75,.15],dR:[-.1,1,.3],hL:[.28,1.85,.1]}),K(.3,{hip:[0,-.3,.05],hR:[-.4,1.2,.45],dR:[-.2,.1,1],hL:[.42,1.05,.5]}),K(.55,{hip:[0,-.42,0],hipR:[.3,0,0],spR:[.5,0,0],chR:[.4,0,0],hdR:[-.2,0,0],hR:[-.45,.45,.35],dR:[-.3,-.3,1],hL:[.4,.35,.45]}),K(.8,mI)]},
 // tajo de lenador: arriba y atras -> caida brutal con zancada
 atkA:{dur:1.15,keys:[K(0,mI),
  K(.26,{hip:[0,-.12,-.16],hipR:[.0,-.3,0],spR:[-.05,-.2,0],chR:[-.12,-.45,-.1],hdR:[-.05,.75,0],hR:[-.4,1.62,-.12],dR:[.1,.55,-1],eR:[-1,.2,-.2],hL:[.3,1.22,.5],eL:[1,-.2,0],fL:[.16,0,.2],fR:[-.18,0,-.3]},'out'),
  K(.47,{hip:[0,-.17,-.2],chR:[-.22,-.6,-.12],hR:[-.34,1.72,-.2],dR:[.2,.15,-1],hL:[.28,1.3,.52]}),
  K(.565,{hip:[0,-.26,.2],hipR:[.3,.25,0],spR:[.42,.15,0],chR:[.4,.35,.05],hdR:[-.55,-.4,0],hR:[-.02,.78,.72],dR:[.18,-.35,1],eR:[-1,-.2,-.2],hL:[.52,.9,-.15],fL:[.18,0,.5],fR:[-.2,0,-.36],aR:[.5,-.2]},'in'),
  K(.68,{hip:[0,-.32,.22],spR:[.5,.2,0],chR:[.45,.45,.05],hR:[.2,.42,.6],dR:[.6,-.55,.75]},'out'),K(.86,{hR:[.2,.45,.56]}),K(1.15,mI)]},
 // doble barrido furioso: ida y reves
 atkB:{dur:1.35,keys:[K(0,mI),
  K(.28,{hip:[-.03,-.2,-.12],hipR:[.1,-.45,0],spR:[.15,-.35,0],chR:[.15,-.65,0],hdR:[-.25,1.2,0],hR:[-.55,1.12,-.34],dR:[-.45,.25,-1],eR:[-1,.3,-.3],hL:[.12,1.05,.52],fL:[.14,0,.26],fR:[-.22,0,-.28]},'out'),
  K(.44,{chR:[.15,-.8,0],hR:[-.5,1.16,-.42],dR:[-.2,.25,-1]}),
  K(.535,{hip:[0,-.22,.12],hipR:[.2,.3,0],spR:[.25,.25,0],chR:[.2,.5,0],hdR:[-.3,-.7,0],hR:[.22,.98,.66],dR:[.75,-.05,.8],eR:[-.6,.6,0],hL:[.6,.95,-.1],fL:[.16,0,.38]},'in'),
  K(.66,{chR:[.2,.85,0],hR:[.48,1.08,.26],dR:[.9,.25,-.5]},'out'),
  K(.75,{hR:[.46,1.12,.2]}),
  K(.845,{hip:[0,-.22,.2],hipR:[.2,-.2,0],spR:[.25,-.15,0],chR:[.2,-.35,0],hdR:[-.3,.5,0],hR:[-.36,.92,.66],dR:[-.8,-.1,.75],eR:[-1,.2,-.4],hL:[.45,1.0,.35],fR:[-.18,0,.32],fL:[.2,0,-.2]},'in'),
  K(.98,{chR:[.2,-.65,0],hR:[-.66,.92,.16],dR:[-1,0,-.3]},'out'),K(1.35,mI)]},
 hurtF:{dur:.42,keys:[K(0,mI),K(.06,{hip:[0,-.12,-.18],hipR:[-.1,.1,0],spR:[-.2,.1,0],chR:[-.35,.4,0],hdR:[-.6,-.2,.25],hR:[-.62,1.05,.1],dR:[-.7,.3,.6],hL:[.6,1.15,.15],fR:[-.2,0,-.36]},'snap'),K(.18,{hip:[0,-.2,-.2]}),K(.42,mI)]},
 hurtB:{dur:.42,keys:[K(0,mI),K(.06,{hip:[0,-.2,.16],spR:[.15,-.1,0],chR:[-.3,-.35,0],hdR:[-.7,.1,-.2],hR:[-.6,.9,-.15],dR:[-.8,0,.3],hL:[.62,1.0,-.1],fL:[.17,0,.36]},'snap'),K(.2,{hip:[0,-.26,.16],spR:[.4,0,0],chR:[.2,0,0]}),K(.42,mI)]},
 stun:{dur:1.6,loop:true,keys:[K(0,{...mI,hip:[-.04,-.24,0],hipR:[.1,.1,.08],spR:[.45,.1,.08],chR:[.35,.1,.1],hdR:[.45,.2,.3],hR:[-.36,.5,.22],dR:[-.1,-.9,.5],hL:[.34,.5,.25]}),K(.4,{hip:[.01,-.28,.03],hdR:[.5,0,0],hR:[-.33,.46,.3]}),K(.8,{hip:[.05,-.24,0],hipR:[.1,-.05,-.08],spR:[.45,-.1,-.08],chR:[.35,-.1,-.1],hdR:[.45,-.2,-.3],hR:[-.3,.5,.24]}),K(1.2,{hip:[0,-.28,-.03],hdR:[.5,0,0],hL:[.36,.46,.16]}),K(1.6,{hip:[-.04,-.24,0],hipR:[.1,.1,.08],spR:[.45,.1,.08],chR:[.35,.1,.1],hdR:[.45,.2,.3],hR:[-.36,.5,.22],hL:[.34,.5,.25]})]},
 ...deaths(mI,.98,.12,.62,.2,1),...getups(mI,.98,.12,.62,.2,1)},
archer:{
 rise:{dur:.85,keys:[K(0,{...aI,hip:[0,-.1,0],hdR:[.7,0,0],chR:[.3,0,0],hR:[-.12,1.35,.2],hL:[.14,1.35,.22],dL:[0,1,.1]}),K(.5,{hdR:[.75,0,0],hR:[-.12,1.38,.22],hL:[.14,1.36,.24]}),K(.66,{hdR:[-.3,0,0],chR:[-.15,0,0],hR:[-.5,1.3,.15],hL:[.5,1.25,.2]},'out'),K(.85,aI)]},
 shoot:{dur:1.2,keys:[K(0,aI),
  K(.2,{hip:[0,-.07,.0],hipR:[.03,-.6,0],spR:[.02,-.25,0],chR:[.05,-.3,0],hdR:[-.05,1.1,0],hL:[.08,1.3,.6],dL:[.25,1,.05],eL:[1,-.4,0],hR:[-.0,1.33,.42],dR:[0,0,1],eR:[-1,.1,-.4],fL:[.1,0,.28],aL:[0,.1],fR:[-.16,0,-.26],aR:[0,-1]},'out'),
  K(.52,{hip:[0,-.1,-.05],chR:[-.03,-.42,.05],hL:[.05,1.53,.68],dL:[.12,1,0],hR:[-.1,1.55,-.02],eR:[-1,.35,-.5]}),K(.71,{chR:[-.05,-.46,.06],hR:[-.12,1.56,-.07]}),
  K(.76,{hR:[-.36,1.5,-.3],hL:[.07,1.5,.72],dL:[.1,1,.35]},'snap'),K(.92,{hR:[-.4,1.42,-.28]}),K(1.2,aI)]},
 cast:{dur:1.45,keys:[K(0,aI),
  K(.32,{hip:[0,.0,-.05],hipR:[-.05,-.1,0],spR:[-.08,-.1,0],chR:[-.18,-.25,0],hdR:[-.25,.3,0],hR:[-.34,1.98,.05],dR:[0,1,.2],eR:[-1,-.1,-.2],hL:[.56,1.25,.25],dL:[.5,1,.5],fL:[.14,0,.2],fR:[-.16,0,-.2]},'out'),
  K(.78,{hip:[0,.03,-.1],chR:[-.28,-.4,0],hR:[-.36,2.05,-.08],hL:[.6,1.32,.2]}),
  K(.9,{hip:[0,-.16,.16],hipR:[.15,.2,0],spR:[.2,.15,0],chR:[.25,.4,0],hdR:[-.4,-.5,0],hR:[-.05,1.42,.68],dR:[0,.1,1],hL:[.5,1.0,-.2],dL:[.6,1,-.2],fL:[.15,0,.36]},'in'),
  K(1.05,{hR:[.02,1.25,.66]},'out'),K(1.45,aI)]},
 hop:{dur:.46,keys:[K(0,aI),K(.1,{hip:[0,-.22,.05],spR:[.3,0,0],hR:[-.35,.95,.4],hL:[.45,1.0,.45]},'out'),K(.24,{hip:[0,.1,-.08],hipR:[.25,0,0],spR:[.2,0,0],hR:[-.5,1.3,.5],hL:[.55,1.3,.5],fR:[-.15,.28,.2],fL:[.15,.34,.28],aR:[-.3,0],aL:[-.3,0]}),K(.36,{hip:[0,-.2,0],fR:[-.18,0,-.1],fL:[.16,0,.15]},'in'),K(.46,aI)]},
 hurtF:{dur:.42,keys:[K(0,aI),K(.06,{hip:[0,-.08,-.18],spR:[-.2,.1,0],chR:[-.35,.4,0],hdR:[-.5,-.2,.25],hR:[-.55,1.35,.1],hL:[.55,1.35,.1],dL:[.6,1,.2],fR:[-.18,0,-.34]},'snap'),K(.42,aI)]},
 hurtB:{dur:.42,keys:[K(0,aI),K(.06,{hip:[0,-.15,.16],spR:[.1,-.1,0],chR:[-.3,-.35,0],hdR:[-.6,.1,-.2],hR:[-.5,1.1,-.15],hL:[.55,1.15,-.1],fL:[.14,0,.34]},'snap'),K(.2,{spR:[.4,0,0]}),K(.42,aI)]},
 stun:{dur:1.6,loop:true,keys:[K(0,{...aI,hip:[-.05,-.2,0],hipR:[.12,-.1,.08],spR:[.35,.1,.08],chR:[.35,.1,.1],hdR:[.5,.2,.3],hR:[-.12,1.35,.3],dR:[.3,1,.2],hL:[.42,.7,.2],dL:[.8,.6,.3]}),K(.4,{hip:[0,-.24,.03]}),K(.8,{hip:[.05,-.2,0],hipR:[.12,-.2,-.08],spR:[.35,-.1,-.08],chR:[.35,-.1,-.1],hdR:[.5,-.2,-.3]}),K(1.2,{hip:[0,-.24,-.03]}),K(1.6,{hip:[-.05,-.2,0],hipR:[.12,-.1,.08],spR:[.35,.1,.08],chR:[.35,.1,.1],hdR:[.5,.2,.3]})]},
 ...deaths(aI,1.05,.14,.56,.18,1.05),...getups(aI,1.05,.14,.56,.18,1.05)},
brute:{
 rise:{dur:1.0,keys:[K(0,{...bI,hip:[0,-.2,0],spR:[.3,0,0],chR:[.3,0,0],hdR:[.3,0,0],hR:[-.6,1.3,.5],dR:[0,.5,1],hL:[.7,1.6,.4]}),K(.45,{hR:[-.7,.7,.5],dR:[-.1,-.2,1],hL:[.75,.5,.5]}),K(.72,{hip:[0,.0,-.06],spR:[-.15,0,0],chR:[-.3,0,0],hdR:[-.5,0,0],hR:[-.95,.95,.2],dR:[-.5,.3,1],hL:[1.0,1.0,.2]},'out'),K(1,bI)]},
 // mazazo a dos manos: 0.9 s de aviso
 slam:{dur:1.95,keys:[K(0,bI),
  K(.34,{hip:[0,-.12,-.02],hipR:[.1,-.2,0],spR:[.1,-.1,0],chR:[.05,-.2,0],hdR:[-.3,.4,0],hR:[-.4,1.05,.52],dR:[.1,.9,.5],eR:[-1,-.2,0],hL:[.05,.86,.52],eL:[1,-.2,0],fL:[.33,0,.24],fR:[-.35,0,-.22]}),
  K(.68,{hip:[0,.05,-.14],hipR:[-.12,0,0],spR:[-.2,0,0],chR:[-.3,0,0],hdR:[-.05,0,0],hR:[-.16,1.86,.02],dR:[0,.35,-1],eR:[-1,.2,.3],hL:[.12,1.76,.24],eL:[1,.2,.3]},'out'),
  K(.8,{hip:[0,.07,-.17],chR:[-.36,0,0],hR:[-.15,1.88,-.04],dR:[0,.1,-1]}),
  K(.9,{hip:[0,-.22,.2],hipR:[.3,0,0],spR:[.35,0,0],chR:[.3,0,0],hdR:[-.6,0,0],hR:[-.14,.62,.84],dR:[0,-.36,1],eR:[-1,0,-.2],hL:[.14,.72,.6],eL:[1,0,-.2]},'in'),
  K(.98,{hip:[0,-.19,.18],hR:[-.14,.67,.82]},'out'),K(1.38,{hip:[0,-.22,.18],hR:[-.14,.62,.82]}),K(1.95,bI)]},
 sweep:{dur:1.65,keys:[K(0,bI),
  K(.36,{hip:[-.06,-.14,-.06],hipR:[.1,-.4,0],spR:[.1,-.35,0],chR:[.05,-.55,0],hdR:[-.2,1.1,0],hR:[-.78,.95,-.35],dR:[-.55,.1,-1],eR:[-1,.4,.3],hL:[.25,.85,.72],fL:[.34,0,.26],fR:[-.36,0,-.24]},'out'),
  K(.64,{hip:[-.08,-.17,-.08],chR:[.05,-.75,0],hR:[-.7,1.0,-.48],dR:[-.2,.15,-1]}),
  K(.76,{hip:[.02,-.2,.1],hipR:[.2,.2,0],spR:[.2,.2,0],chR:[.15,.3,0],hdR:[-.35,-.4,0],hR:[-.1,.72,.86],dR:[.25,-.12,1],eR:[-1,.4,0],hL:[.85,.85,-.1]},'in'),
  K(.86,{hipR:[.2,.45,0],chR:[.15,.75,0],hdR:[-.3,-.9,0],hR:[.5,.78,.62],dR:[1,.02,.1],hL:[.75,.8,-.4]},'lin'),K(1.05,{hR:[.56,.82,.5],dR:[1,.1,-.4]},'out'),K(1.65,bI)]},
 hurtF:{dur:.7,keys:[K(0,bI),K(.09,{hip:[0,-.08,-.2],hipR:[-.1,.1,0],spR:[-.15,.1,0],chR:[-.28,.35,0],hdR:[-.4,-.2,.2],hR:[-.95,.85,.0],dR:[-.8,.1,.6],hL:[.95,1.05,.1],fR:[-.34,0,-.36]},'snap'),K(.35,{hip:[0,-.2,-.2],spR:[.1,0,0]}),K(.7,bI)]},
 hurtB:{dur:.7,keys:[K(0,bI),K(.09,{hip:[0,-.14,.18],spR:[.15,-.1,0],chR:[-.2,-.3,0],hdR:[-.5,0,-.2],hR:[-.95,.7,-.1],hL:[.95,.8,-.1],fL:[.33,0,.36]},'snap'),K(.35,{hip:[0,-.24,.16],spR:[.35,0,0]}),K(.7,bI)]},
 // hincado, apoyado en la maza
 stun:{dur:1.8,loop:true,keys:[K(0,{...bI,hip:[0,-.36,0],hipR:[.2,0,.03],spR:[.3,0,.04],chR:[.3,0,.05],hdR:[.35,.15,.2],hR:[-.5,.52,.55],dR:[.1,-.45,1],hL:[.55,.2,.55],fL:[.32,0,.3],fR:[-.3,.02,-.4],aR:[1,0]}),K(.9,{hip:[0,-.4,.03],hipR:[.25,0,-.03],spR:[.36,0,-.04],chR:[.36,0,-.05],hdR:[.45,-.15,-.2]}),K(1.8,{hip:[0,-.36,0],hipR:[.2,0,.03],spR:[.3,0,.04],chR:[.3,0,.05],hdR:[.35,.15,.2]})]},
 ...deaths(bI,.82,.24,.75,.36,1.35),...getups(bI,.82,.24,.75,.36,1.4)}};
// ================= CLIPS NUEVOS DEL COLOSO =================
const up2={hip:[0,.05,-.14],hipR:[-.12,0,0],spR:[-.2,0,0],chR:[-.32,0,0],hdR:[-.05,0,0],hR:[-.16,1.86,.02],dR:[0,.35,-1],eR:[-1,.2,.3],hL:[.12,1.76,.24],eL:[1,.2,.3]},
 dn2={hip:[0,-.24,.2],hipR:[.3,0,0],spR:[.35,0,0],chR:[.3,0,0],hdR:[-.6,0,0],hR:[-.14,.62,.84],dR:[0,-.36,1],eR:[-1,0,-.2],hL:[.14,.72,.6],eL:[1,0,-.2]},
 mid2={hip:[0,-.05,-.02],hipR:[.05,0,0],spR:[.02,0,0],chR:[-.05,0,0],hdR:[-.35,0,0],hR:[-.16,1.42,.42],dR:[0,.8,.35],hL:[.12,1.25,.5]};
Object.assign(CLIPS.brute,{
 // sísmico: tres mazazos seguidos en el mismo sitio, cada uno suelta un anillo
 quake:{dur:3.15,keys:[K(0,bI),K(.36,{hip:[0,-.14,-.02],hipR:[.1,-.2,0],spR:[.1,-.1,0],chR:[.05,-.2,0],hR:[-.4,1.05,.52],dR:[.1,.9,.5],hL:[.05,.86,.52],eL:[1,-.2,0],fL:[.38,0,.24],fR:[-.4,0,-.2]}),K(.78,up2,'out'),K(.93,{...up2,hip:[0,.08,-.17],chR:[-.38,0,0]}),K(1.02,dn2,'in'),K(1.12,{hip:[0,-.2,.18]},'out'),
  K(1.42,mid2),K(1.5,{...mid2,hR:[-.16,1.5,.36]}),K(1.6,dn2,'in'),K(1.7,{hip:[0,-.2,.18]},'out'),K(2.0,mid2),K(2.09,{...mid2,hR:[-.16,1.55,.32],chR:[-.12,0,0]}),K(2.18,{...dn2,hip:[0,-.28,.22]},'in'),K(2.3,{hip:[0,-.25,.2]},'out'),K(2.7,{}),K(3.15,bI)]},
 chargeW:{dur:.9,keys:[K(0,bI),K(.3,{hip:[0,-.22,-.16],hipR:[.35,-.35,0],spR:[.25,-.2,0],chR:[.2,-.3,0],hdR:[-.75,.7,0],hR:[-.75,.55,-.25],dR:[-.3,-.2,-1],eR:[-1,.4,.3],hL:[.5,.95,.5],eL:[1,.3,.2],fL:[.32,0,.36],fR:[-.36,0,-.36],aR:[.5,-.2]},'out'),
  K(.52,{fL:[.32,.12,.3],hip:[0,-.18,-.2]}),K(.62,{fL:[.32,0,.36],hip:[0,-.27,-.2]},'in'),K(.9,{hip:[0,-.3,-.24],chR:[.24,-.36,0]})]},
 chargeL:{dur:.6,loop:true,mask:'upper',keys:[K(0,{...bI,spR:[.42,-.12,0],chR:[.34,-.4,0],hdR:[-.75,.5,0],hR:[-.72,.6,-.3],dR:[-.4,-.1,-1],eR:[-1,.4,.3],hL:[.42,1.0,.55],eL:[1,.35,.1]}),K(.3,{hR:[-.76,.68,-.36],hL:[.4,1.05,.5]}),K(.6,{hR:[-.72,.6,-.3],hL:[.42,1.0,.55]})]},
 chargeE:{dur:1.0,keys:[K(0,{...bI,spR:[.42,-.12,0],chR:[.34,-.4,0],hdR:[-.75,.5,0],hR:[-.72,.6,-.3],dR:[-.4,-.1,-1],hL:[.42,1.0,.55]}),K(.12,{hip:[0,-.12,.2],hipR:[.15,.35,0],spR:[.2,.2,0],chR:[.15,.4,0],hdR:[-.4,-.5,0],hR:[-.2,1.0,.8],dR:[.1,.4,1],hL:[.85,.8,-.1],fL:[.32,0,.42],fR:[-.34,0,-.3]},'snap'),K(.45,{hip:[0,-.24,.1]}),K(1,bI)]},
 // lluvia de rocas: golpea el pecho, ruge al techo y pisotea
 roar:{dur:2.5,keys:[K(0,bI),K(.3,{hip:[0,-.2,.04],hipR:[.25,0,0],spR:[.3,0,0],chR:[.3,0,0],hdR:[.1,0,0],hR:[-.6,.7,.55],dR:[.1,-.2,1],hL:[.45,.7,.55]}),K(.62,{hip:[0,.04,-.1],hipR:[-.12,0,0],spR:[-.22,0,0],chR:[-.35,0,0],hdR:[-.75,0,0],hR:[-.9,1.75,.1],dR:[-.4,1,-.1],eR:[-1,-.1,-.1],hL:[.95,1.7,.15],eL:[1,-.1,-.1],fL:[.38,0,.14],fR:[-.4,0,-.1]},'out'),
  K(.95,{hdR:[-.7,.2,.05],hR:[-.94,1.8,.05]}),K(1.25,{hdR:[-.78,-.2,-.05],hL:[1.0,1.76,.08]}),K(1.6,{hdR:[-.7,.1,0],chR:[-.38,0,0]}),K(2.05,{hip:[0,-.12,0],hipR:[.12,0,0],spR:[.14,0,0],chR:[.1,0,0],hdR:[-.2,0,0],hR:[-.78,.8,.3],dR:[-.05,-.2,1],hL:[.82,.75,.3]},'in'),K(2.5,bI)]}});
// retroceso del arquero y patada corta para no quedar indefenso
CLIPS.archer.volley={...CLIPS.archer.shoot};
// ================= PERSONALIDAD =================
const headTic=(e,o,tt,w)=>{o[O.hdR+2]+=Math.sin(tt*1.3)*.12+(Math.sin(tt*.9)>.93?Math.sin(tt*46)*.2:0);o[O.hL+1]+=.18*w;o[O.hL+2]+=.12*w};
const RING=(e,ctx,i)=>{const p=V3(e.pos.x,0,e.pos.z).addScaledVector(e.dir,1.7),a=Math.atan2(e.look.x-p.x,e.look.z-p.z)+rnd(.5,1.25)*(i%2?1:-1);
 e.slam(p,2.6);e.area({shape:'circle',pos:p,r:1.9,dmg:52,heavy:true,unblockable:true});e.wave(p,{r0:1.6,r1:12,speed:7.2,w:.8,gaps:[[a,.42]],dmg:62,heavy:true,unblockable:true})};
export const melee={id:'melee',tier:1,
 type:{label:'Draugr',hp:45,speed:3.5,walk:1.5,radius:.42,height:1.75,scale:1,mass:1,poiseMax:0,ring:3.1,reach:2.15,cool:[.7,1.7],turn:9,emI:2.4,rim:.55,rimC:0xc25a40,stop:.95},
 data:ENEMIES.melee,body:{h:.98,r:.12,a:.62,w:.2,k:1},idle:mI,clips:CLIPS.melee,chain:{atkA:1,atkB:.8},gait:'ligero',crk:.2,
 cuts:['head','uaR','uaL','ulR','ulL','spine'],rag:{mass:62,tools:{R:.56},toolMass:.016,radii:{torso:.1,pelvis:.095}},anat:{com:.45,spring:1.25},blade:[.3,.62],
 // 3 bandas: hacha y casco / espada mellada y capucha ceniza / garrote y cráneo desnudo con cuernos
 variants:[{skip:['sword','club','hood','horns']},{skip:['weapon','club','metal','horns'],tint:{cloth:[.62,.72,.95],body:[.92,.97,1.08],hood:[.7,.8,1]}},{skip:['weapon','sword','metal','hood'],tint:{cloth:[1.35,1.2,.75],body:[1.12,1.02,.82],hands:[1.12,1.02,.82]}}],
 additive:headTic,
 attacks:{atkA:{max:2.15,hits:[{t:.56,range:2,arc:1.7,dmg:11}],lunge:[{t:.47}]},atkB:{max:2.15,hits:[{t:.52,range:1.95,arc:2.5,dmg:8},{t:.83,range:2.05,arc:2.5,dmg:9}],lunge:[{t:.42},{t:.72}],turnBetween:5}}};
export const archer={id:'archer',tier:1,ai:'ranged',
 type:{label:'Brujo arquero',hp:38,speed:2.7,walk:1.7,radius:.42,height:2.1,scale:1.05,mass:.9,poiseMax:0,ring:7.6,reach:14.5,cool:[1.4,2.7],turn:7,emI:2.6,rim:.6,rimC:0xd0523a,stop:.95},
 data:ENEMIES.archer,body:{h:1.05,r:.14,a:.56,w:.18,k:1.05},idle:aI,clips:CLIPS.archer,chain:{shoot:.7,volley:.7,cast:1},gait:'arquero',
 cuts:['head','uaR','uaL','ulR','ulL','spine'],rag:{mass:66,tools:{L:.55},toolMass:.016,radii:{torso:.115*1.05,pelvis:.115*1.05}},anat:{com:.3},
 variants:[{skip:['ram','crown']},{skip:['antlers','crown'],tint:{robe:[.45,.75,1.25],pelt:[.62,.66,.75]}},{skip:['antlers','ram'],tint:{robe:[.95,1.35,.7],pelt:[1.15,.95,.7]}}],
 additive:(e,o,tt)=>{o[O.hdR+2]+=Math.sin(tt*.8)*.06;o[O.hR]+=Math.sin(tt*2.1)*.015;o[O.hR+1]+=Math.cos(tt*1.7)*.02},
 attacks:{shoot:{max:14.5,first:.72,run(e){e.at(.1,()=>e.sfx('enemy_wind'));e.at(.2,()=>{e.nock=1});e.at(.72,()=>e.fire('shoot'))}},
  cast:{max:14.5,first:.9,run(e){e.at(.1,()=>e.sfx('enemy_wind'));e.at(.16,()=>{e.orb=1e-3});e.at(.9,()=>e.fire('cast'))}},
  volley:{max:12,min:5,first:.72,cd:[6,9],weight:.6,run(e){e.at(.1,()=>e.sfx('enemy_wind'));e.at(.2,()=>{e.nock=1});e.at(.72,()=>{for(const a of[-.2,0,.2])e.fire('shoot',a,7)})}}}};
export const brute={id:'brute',tier:4,stomp:true,lod:.085,
 type:{label:'Coloso',hp:620,speed:2.3,walk:1.1,radius:.85,height:2.55,scale:1.45,mass:4,poiseMax:170,ring:3.9,reach:3.3,cool:[1.0,2.0],big:[3.2,5.2],turn:3.6,emI:2.0,rim:.5,rimC:0xb8553c,stop:1.5},
 data:ENEMIES.brute,body:{h:.82,r:.24,a:.75,w:.36,k:1.35},idle:bI,clips:CLIPS.brute,chain:{slam:1.5,sweep:1.6,quake:1,roar:.8},gait:'pesado',crk:9,
 cuts:['head','uaR','uaL','ulR','ulL'],rag:{mass:190,tools:{R:.92},toolMass:.06,radii:{torso:.2*1.45,pelvis:.17*1.45,head:.12*1.45,tool:.13*1.45,limb:.085}},anat:{com:.5,spring:1.35,elbow:.6},blade:[.55,.98],
 variants:[{skip:['ice','moss']},{skip:['metal','moss'],tint:{body:[.78,.92,1.15],rock:[.8,.95,1.2],hands:[.78,.92,1.15]}},{skip:['ice'],tint:{body:[1.12,1.0,.82],rock:[1.05,.95,.75],hands:[1.12,1.0,.82]}}],
 attacks:{
  sweep:{max:3.4,weight:1.2,hits:[{t:.76,range:3.4,arc:3.5,dmg:36}],lunge:[{t:.7,v:3.5}],turn:2.9},
  slam:{max:4,hits:[{t:.9,shape:'circle',r:1.95,fwd:2.25,dmg:44,heavy:true,tele:.8}],lunge:[{t:.86,v:1.5}],turn:2.9,track:.28,run(e){e.at(.9,()=>e.slam(V3(e.pos.x,0,e.pos.z).addScaledVector(e.dir,2.25),2.4))}},
  // SÍSMICO: tres anillos con hueco; cada hueco cambia de lado
  sismico:{big:true,clip:'quake',min:0,max:9,cd:[9,13],weight:1.1,first:1.02,track:.45,expose:1.5,hold:.8,run(e,ctx){const p=V3(e.pos.x,0,e.pos.z);e.tele('circle',p.addScaledVector(e.dir,1.7),{r:1.9,dur:1.02,unblockable:true});[1.02,1.6,2.18].forEach((t,i)=>e.at(t,()=>RING(e,ctx,i)))}},
  // CARGA: línea larga; si choca con una columna o el muro queda muy expuesto
  carga:{big:true,clip:'chargeW',dur:3.4,min:4.5,max:15,cd:[8,12],weight:1.2,first:.9,track:.3,turn:4,expose:1.3,run(e,ctx){const w=2.3,len=13;e.cg=null;const h=e.tele('line',V3(e.pos.x,0,e.pos.z),{dir:e.dir.clone(),len,w,dur:.9,unblockable:true});
     e.cg={h,on:false,hit:false,run:0,len};e.at(.9,()=>{e.cg.on=true;e.cg.dir=e.dir.clone();e.anim('chargeL',{fade:.08});e.sfx('charge_boss')})},
   tick(e,dt,T,ctx){const g=e.cg;if(!g)return;if(!g.on){if(T<.6&&g.h){g.h.pos.set(e.pos.x,g.h.pos.y,e.pos.z);g.h.dir.copy(e.dir)}return}if(g.end)return;const v=13*Math.min(1,.45+(T-.9)*3);e.go(g.dir.x*v,g.dir.z*v);g.run+=v*dt;
     if(!g.hit){const r=e.area({shape:'circle',pos:V3(e.pos.x,0,e.pos.z).addScaledVector(g.dir,.7),dir:g.dir,r:1.25,dmg:80,heavy:true,unblockable:true});if(r&&r!=='miss')g.hit=true}
     const B=(ctx.bounds??19.3)-1.1;let wall=Math.abs(e.pos.x+g.dir.x)>B&&e.pos.x*g.dir.x>0||Math.abs(e.pos.z+g.dir.z)>B&&e.pos.z*g.dir.z>0;for(const c of ctx.colliders||[]){const x=c.x-e.pos.x,z=c.z-e.pos.z;if(x*g.dir.x+z*g.dir.z>0&&Math.hypot(x,z)<c.r+e.radius+.25)wall=true}
     if(wall){g.end=true;e.slam(V3(e.pos.x,0,e.pos.z).addScaledVector(g.dir,1),2.2);e.vel.addScaledVector(g.dir,-3);e.expose(2.4);e.finish();return}
     if(g.run>g.len){g.end=true;e.anim('chargeE',{fade:.06});e.lunge.copy(g.dir).multiplyScalar(5);e.at(T+.85,()=>e.finish())}}},
  // LLUVIA DE ROCAS: la primera cae donde estás; el resto cierra el paso
  rocas:{big:true,clip:'roar',min:3,max:18,cd:[10,14],weight:1,first:.62,track:.2,expose:1.0,hold:1,run(e,ctx){e.at(.55,()=>{e.sfx('rocks');e.sfx('brute_roar');e.shake(.35)});const n=9;
     for(let i=0;i<n;i++)e.at(.62+i*.16,()=>{const p=e.aim(30,i%3===0?.35:0);if(i%3){const a=rnd(0,6.28),r=rnd(1.9,4.4);p.x+=Math.sin(a)*r;p.z+=Math.cos(a)*r}e.fall(p,{delay:1.05,r:1.55,dmg:60,kind:'rock',scale:rnd(.85,1.2),heavy:true})})}}}};
