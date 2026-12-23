// Huskarl (tier 2): guardia del túmulo. Muro de escudo, estocadas largas y embestida de escudo.
import {K,V3} from './kit.js';
import {ENEMIES} from '../../assets/enemies-data.js';
const I={hip:[0,-.09,-.02],hipR:[.06,-.32,0],spR:[.1,-.08,0],chR:[.1,-.1,0],hdR:[-.12,.42,0],hR:[-.38,1.12,.0],dR:[.1,.06,1],eR:[-1,.15,-.7],hL:[.17,1.17,.4],eL:[1,-.55,-.1],sN:[-.02,.04,1],fL:[.14,0,.24],aL:[0,.12],kL:[.25,0,1],fR:[-.17,0,-.24],aR:[0,-.75],kR:[-.55,0,1]};
export default{id:'huskarl',tier:2,
 type:{label:'Huskarl',hp:130,speed:2.9,walk:1.35,radius:.5,height:2.15,scale:1.12,mass:1.6,poiseMax:60,ring:3.5,reach:3.2,cool:[.9,1.9],turn:6,emI:2.3,rim:.55,rimC:0x9fb0c8,stop:1.45},
 data:ENEMIES.huskarl,body:{h:1.0,r:.15,a:.6,w:.22,k:1.1},idle:I,gait:'medio',chain:{thrust:1,thrust2:.8,bash:1,riposte:1},crk:0,
 variants:[{skip:['boar']},{skip:['hair'],tint:{fur:[.5,.5,.55],body:[.8,.85,1],metal:[.75,.78,.9],shield:[.55,.75,1.35]}},{skip:['boar'],tint:{hair:[1.9,2.6,3.2],fur:[1.35,1.3,1.2],shield:[.7,1.25,.6]}}],
 cuts:['head','uaR','uaL','ulR','ulL','spine'],rag:{mass:88,tools:{R:1.2},toolMass:.018,radii:{torso:.135*1.12,pelvis:.13*1.12}},anat:{com:.4},lod:.062,blade:[1.05,1.46],
 guard:{arc:2.2,hits:5,down:1.7},
 clips:{
  thrust:{dur:1.15,keys:[K(0,I),K(.3,{hip:[0,-.13,-.16],hipR:[.04,-.55,0],spR:[.04,-.2,0],chR:[.02,-.35,0],hdR:[-.1,.95,0],hR:[-.42,1.24,-.32],dR:[.12,.0,1],hL:[.2,1.2,.42],fL:[.14,0,.3]},'out'),K(.46,{hip:[0,-.14,-.19],hR:[-.42,1.26,-.38]}),
   K(.56,{hip:[0,-.2,.2],hipR:[.18,.2,0],spR:[.18,.18,0],chR:[.14,.35,0],hdR:[-.3,-.45,0],hR:[-.12,1.22,.66],dR:[.04,-.03,1],eR:[-1,-.2,-.4],hL:[.42,1.05,.12],sN:[.75,0,.65],fL:[.15,0,.56],fR:[-.17,0,-.36],aR:[.55,-.5]},'in'),K(.68,{hR:[-.1,1.21,.69]},'out'),K(.82,{hR:[-.16,1.18,.5]}),K(1.15,I)]},
  thrust2:{dur:1.6,keys:[K(0,I),K(.26,{hip:[0,-.13,-.14],hipR:[.04,-.5,0],chR:[.02,-.3,0],hdR:[-.1,.85,0],hR:[-.42,1.24,-.3]},'out'),K(.42,{hR:[-.42,1.26,-.35]}),K(.52,{hip:[0,-.18,.14],hipR:[.15,.12,0],spR:[.15,.12,0],chR:[.12,.3,0],hdR:[-.25,-.35,0],hR:[-.13,1.2,.62],eR:[-1,-.2,-.4],fL:[.15,0,.46]},'in'),
   K(.62,{},'lin'),K(.86,{hip:[0,-.16,-.02],hipR:[.06,-.35,0],chR:[.02,-.32,0],hdR:[-.1,.65,0],hR:[-.42,1.4,-.28],dR:[.08,-.12,1]},'io'),K(.98,{hip:[0,-.24,.24],hipR:[.22,.25,0],spR:[.25,.2,0],chR:[.2,.38,0],hdR:[-.42,-.5,0],hR:[-.08,1.06,.68],dR:[.02,-.18,1],fL:[.15,0,.62],fR:[-.17,0,-.3],aR:[.6,-.5]},'in'),K(1.1,{},'lin'),K(1.6,I)]},
  // se encoge tras el escudo y embiste
  bash:{dur:1.35,keys:[K(0,I),K(.3,{hip:[0,-.24,-.16],hipR:[.25,-.35,0],spR:[.25,-.05,0],chR:[.2,-.1,0],hdR:[-.4,.4,0],hL:[.1,1.1,.3],sN:[0,.12,1],hR:[-.44,1.0,-.2],fL:[.15,0,.3],fR:[-.18,0,-.3]},'out'),K(.58,{hip:[0,-.27,-.2]}),K(.66,{hip:[0,-.16,.16],hipR:[.3,.1,0],spR:[.2,.1,0],chR:[.12,.25,0],hdR:[-.4,-.25,0],hL:[.06,1.2,.6],sN:[0,.08,1],fL:[.15,0,.5],fR:[-.18,0,-.34],aR:[.7,-.3]},'in'),K(.95,{hip:[0,-.15,.15]}),K(1.35,I)]},
  // contragolpe tras cubrirse: barrido con el asta
  riposte:{dur:1.2,keys:[K(0,I),K(.28,{hip:[0,-.14,-.08],hipR:[.05,-.6,0],spR:[.05,-.3,0],chR:[.05,-.5,0],hdR:[-.1,1.2,0],hR:[-.62,1.25,-.22],dR:[-.8,.15,-.45],eR:[-1,.2,-.3]},'out'),K(.42,{hR:[-.6,1.28,-.28]}),K(.54,{hip:[0,-.18,.1],hipR:[.12,.3,0],spR:[.12,.25,0],chR:[.1,.5,0],hdR:[-.2,-.8,0],hR:[-.05,1.12,.6],dR:[.45,-.12,1],eR:[-1,-.1,-.1],hL:[.45,1.05,.0],sN:[.9,0,.4]},'in'),K(.66,{chR:[.1,.75,0],hR:[.2,1.12,.5],dR:[1,-.05,.25]},'out'),K(1.2,I)]}},
 attacks:{
  thrust:{max:3.4,first:.56,track:.16,hits:[{t:.56,shape:'line',len:3.3,w:.9,dmg:20}],lunge:[{t:.5,v:3.5}],guard:true},
  thrust2:{max:3.3,weight:.8,first:.52,hits:[{t:.52,shape:'line',len:3.1,w:.9,dmg:14},{t:.98,shape:'line',len:3.4,w:.9,dmg:18}],lunge:[{t:.46,v:2.5},{t:.92,v:4}],turnBetween:4},
  riposte:{max:2.7,weight:.8,hits:[{t:.54,range:2.9,arc:2.7,dmg:18}]},
  // EMBESTIDA DE ESCUDO: línea dorada, se puede parar
  bash:{min:3,max:7.5,cd:[6,10],weight:1.6,first:.64,track:.2,dur:1.5,guard:true,run(e){e.bh=0;e.at(.02,()=>{e.bt=e.tele('line',V3(e.pos.x,0,e.pos.z),{len:6.5,w:1.5,dur:.62})});e.at(.64,()=>{e.bd=e.dir.clone();e.sfx('shieldrush')})},
   tick(e,dt,T){if(T<.42&&e.bt){e.bt.pos.x=e.pos.x;e.bt.pos.z=e.pos.z;e.bt.dir.copy(e.dir)}if(T<.64||T>1.06||!e.bd)return;e.go(e.bd.x*13,e.bd.z*13);if(!e.bh){const r=e.area({shape:'circle',pos:V3(e.pos.x,0,e.pos.z).addScaledVector(e.bd,.6),dir:e.bd,r:.95,dmg:26,heavy:true});if(r!=='miss'){e.bh=1;e.bd=null}}}}}};
