// Herramientas compartidas por los plugins de enemigos (foes/<id>.js). No depende de enemies.js. Formato: test/ENEMIES_READY
import * as THREE from 'three';
export const V3=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),rnd=(a,b)=>a+Math.random()*(b-a),PI=Math.PI;
export const wrap=a=>{a%=2*PI;return a>PI?a-2*PI:a<-PI?a+2*PI:a};
/** clave de clip */
export const K=(t,p,ease)=>({t,...p,...(ease?{ease}:{})});
// muertes parametrizadas por proporciones: h=altura de cadera, r=grosor, a=alcance de brazo, w=hombros
export function deaths(I,h,r,a,w,k){const y=-(h-r),t=x=>x*k;return{
 deathB:{dur:t(1.15),keys:[K(0,I),K(t(.09),{hip:[0,-.06,-.12],hipR:[-.2,.15,0],spR:[-.3,0,0],chR:[-.4,.35,0],hdR:[-.7,0,.2],hR:[-w-.35*a,h+.45,.1],dR:[-.6,.5,.4],hL:[w+.4*a,h+.4,.2]},'out'),
  K(t(.42),{hip:[0,y*.6,-.36],hipR:[-.85,.1,.1],chR:[-.1,.1,0],hdR:[.35,0,0],hR:[-w-.5*a,h*.75,-.2],dR:[-1,.1,.2],hL:[w+.55*a,h*.8,-.25],fR:[-w*.6-.04,0,.12],fL:[w*.6+.05,0,.3]},'in'),
  K(t(.64),{hip:[0,y,-.5],hipR:[-1.5,0,.06],spR:[-.05,0,0],chR:[0,0,.08],hdR:[-.25,.4,.2],hR:[-w-.62*a,.09,-.5-h*.45],dR:[-.8,-.02,-.6],hL:[w+.55*a,.07,-.5-h*.62],dL:[0,0,0],fR:[-w*.7-.05,.02,.34],aR:[-.7,-.5],fL:[w*.6+.07,.0,.2],aL:[-.3,.5],kL:[.9,1,.4]},'in'),
  K(t(.76),{hip:[0,y+.05,-.52],hipR:[-1.42,0,.04],hdR:[.15,.5,.1]},'out'),K(t(.95),{hip:[0,y,-.52],hipR:[-1.52,0,.06],hdR:[-.2,.8,.1]},'in'),K(t(1.15),{})]},
 deathF:{dur:t(1.25),keys:[K(0,I),K(t(.1),{hip:[0,-.08,.14],spR:[.1,0,0],chR:[-.35,-.3,0],hdR:[-.5,0,-.2],hR:[-w-.4*a,h+.2,-.1],dR:[-.8,.2,.2],hL:[w+.4*a,h+.3,-.05]},'out'),
  K(t(.4),{hip:[0,-h*.52,.02],hipR:[.1,0,0],spR:[.15,0,0],chR:[.2,.1,0],hdR:[.5,0,.2],hR:[-w-.3*a,.35,.2],dR:[-.5,-.6,.6],hL:[w+.2*a,.3,.25],fR:[-w*.6,.02,-h*.42],aR:[1.1,0],fL:[w*.6,.02,-h*.4],aL:[1.1,0],kR:[-.2,-.6,1],kL:[.2,-.6,1]},'in'),
  K(t(.58),{},'lin'),K(t(.86),{hip:[0,y,.28],hipR:[1.5,0,.08],spR:[0,0,0],chR:[0,.1,0],hdR:[-.2,.7,0],hR:[-w-.35*a,.08,.3+h*.8],dR:[-.5,0,1],hL:[w+.5*a,.07,.3+h*.35],fR:[-w*.7,.04,-h*.62],aR:[1.35,-.2],fL:[w*.8,.04,-h*.5],aL:[1.35,.4]},'in'),
  K(t(.95),{hip:[0,y+.035,.29]},'out'),K(t(1.07),{hip:[0,y,.29]},'in'),K(t(1.25),{})]}}}
// levantarse desde el suelo. front: boca abajo, cabeza a +Z; back: boca arriba, cabeza a -Z (ver ragdoll.js)
export function getups(I,h,r,a,w,k){const y=-(h-r),t=x=>x*k,fx=w*.75+.03;return{
 getup_back:{dur:t(1.3),events:[{t:t(1.1),name:'end'}],keys:[K(0,{...I,hip:[0,y,0],hipR:[-1.48,0,0],spR:[0,0,0],chR:[.05,0,0],hdR:[.1,.2,0],hR:[-w-.4*a,.08,-h*.3],dR:[-.7,.05,.6],eR:[-1,.2,0],hL:[w+.4*a,.08,-h*.25],eL:[1,.2,0],fR:[-fx,0,h*.72],aR:[-.5,-.2],fL:[fx,0,h*.6],aL:[-.2,.2],kR:[-.2,1,.4],kL:[.2,1,.4]}),
  // se incorpora: cabeza y pecho primero, codo y mano izquierda hacen palanca
  K(t(.3),{hip:[.02,y+.01,.0],hipR:[-1.0,.15,.05],spR:[.35,.1,0],chR:[.45,.25,0],hdR:[.35,0,0],hR:[-w-.2*a,h*.42,.18],dR:[-.4,.3,1],hL:[w+.35*a,.07,-h*.36],eL:[.8,.1,-1],fR:[-fx,0,h*.5],aR:[0,-.2],fL:[fx,0,h*.46]}),
  K(t(.56),{hip:[.03,y+.07,.06],hipR:[-.15,.2,.05],spR:[.45,.1,0],chR:[.45,.2,0],hdR:[-.2,-.1,0],hR:[-w-.1*a,h*.35,.42],dR:[-.2,-.1,1],hL:[w+.25*a,.06,-h*.2],fR:[-fx,0,h*.32],fL:[fx+.02,0,h*.2],kR:[-.3,1,.8],kL:[.35,1,.8]},'io'),
  // peso sobre los pies: el torso se adelanta y las piernas empujan
  K(t(.82),{hip:[0,-h*.44,.16],hipR:[.55,.1,0],spR:[.45,0,0],chR:[.35,0,0],hdR:[-.7,0,0],hR:[-w-.12*a,h*.4,.55],dR:[-.2,-.3,1],hL:[w+.05*a,h*.36,.5],eL:[1,.1,-.6],fR:[-fx,0,.12],aR:[0,-.25],fL:[fx,0,.1],aL:[0,.2],kR:[-.35,.2,1],kL:[.35,.2,1]}),
  K(t(1.05),{hip:[0,-h*.17,.05],hipR:[.3,.08,0],spR:[.35,0,0],chR:[.3,0,0]}),K(t(1.3),I)]},
 getup_front:{dur:t(1.25),events:[{t:t(1.05),name:'end'}],keys:[K(0,{...I,hip:[0,y,0],hipR:[1.5,0,0],spR:[0,0,0],chR:[0,0,0],hdR:[-.2,.6,0],hR:[-w-.3*a,.07,h*.42],dR:[-.4,0,1],eR:[-1,.4,-.3],hL:[w+.2*a,.06,h*.4],eL:[1,.4,-.3],fR:[-fx,.03,-h*.86],aR:[1.3,-.1],fL:[fx,.03,-h*.86],aL:[1.3,.1],kR:[-.1,-1,.2],kL:[.1,-1,.2]}),
  K(t(.28),{hip:[0,y+.1,-.03],hipR:[1.2,0,.04],spR:[-.05,0,0],chR:[-.12,.1,0],hdR:[-.6,.1,0],hR:[-w-.12*a,.06,h*.42],hL:[w+.12*a,.06,h*.42],fL:[fx,.02,-h*.62],kL:[.4,-.6,1]},'out'),
  // rodilla al pecho, apoyo de tres puntos
  K(t(.55),{hip:[-.02,-h*.52,-.02],hipR:[.95,-.1,.06],spR:[.2,0,0],chR:[.05,.1,0],hdR:[-.75,0,0],hR:[-w-.1*a,.08,h*.42],hL:[w+.05*a,.07,h*.42],fL:[fx,0,.16],aL:[0,.15],kL:[.35,.6,1],fR:[-fx,.02,-h*.42],aR:[1.0,-.1],kR:[-.25,-.3,1]}),
  K(t(.8),{hip:[.03,-h*.38,.05],hipR:[.6,-.05,.03],spR:[.4,0,0],chR:[.3,0,0],hdR:[-.6,0,0],hR:[-w-.15*a,h*.38,.5],dR:[-.2,-.3,1],hL:[w,h*.5,.38],fR:[-fx,.05,-.22],aR:[.6,-.2],kR:[-.3,.1,1]}),
  K(t(1.02),{hip:[0,-h*.15,.03],hipR:[.3,.03,0],fR:[-fx,0,-.08],aR:[0,-.3]}),K(t(1.25),I)]}}}
const add=(a=[0,0,0],b)=>a.map((x,i)=>x+(b[i]||0));
/** suma desplazamientos a una pose */
export function pose(I,d){const o={...I};for(const k in d)o[k]=add(I[k],d[k]);return o}
/** clips de reacción generados a partir de la guardia; cualquiera se puede sustituir en kit.clips */
export function autoClips(I,{h=.98,r=.12,a=.62,w=.2,k=1}={}){const P=d=>pose(I,d),t=x=>x*k,sw=(s,y)=>({hip:[.045*s,y,0],hipR:[.1,.07*s,-.08*s],spR:[.22,.08*s,-.07*s],chR:[.2,.08*s,-.09*s],hdR:[.55,-.2*s,-.26*s],hR:[.05,-.16,.05],hL:[-.05,-.14,.05]});
 const kn=(s,y)=>({hip:[.02*s,-h*.3+y,0],hipR:[.16,0,.04*s],spR:[.24,0,.03*s],chR:[.2,0,.04*s],hdR:[.45,.12*s,.16*s],hR:[.08,-h*.22,.16],hL:[-.06,-h*.3,.12],fR:[0,.02,-h*.36],aR:[.95,0],fL:[0,0,.14]});
 return{rise:{dur:t(.95),keys:[K(0,P({hip:[0,-.25,0],spR:[.25,0,0],chR:[.25,0,0],hdR:[.35,0,0],hL:[0,.2,0]})),K(t(.42),P({hip:[0,-.18,.04],hipR:[.15,0,0],spR:[.2,0,0],chR:[.15,0,0]})),K(t(.68),P({hip:[0,.03,-.05],hipR:[-.1,0,0],spR:[-.2,0,0],chR:[-.3,0,0],hdR:[-.35,0,0],hR:[-.18,.2,-.1],hL:[.18,.2,-.1]}),'out'),K(t(.95),I)]},
  hurtF:{dur:t(.46),keys:[K(0,I),K(t(.065),P({hip:[0,-.05,-.16],hipR:[-.12,.05,0],spR:[-.22,.06,0],chR:[-.34,.3,0],hdR:[-.35,-.15,.2],hR:[-.16,.12,-.14],hL:[.16,.12,-.14],fR:[0,0,-.18]}),'snap'),K(t(.2),P({hip:[0,-.1,-.17],spR:[.08,0,0]})),K(t(.46),I)]},
  hurtB:{dur:t(.46),keys:[K(0,I),K(t(.065),P({hip:[0,-.09,.17],hipR:[.1,0,0],spR:[.15,-.1,0],chR:[-.3,-.25,0],hdR:[-.45,.1,-.2],hR:[-.12,.05,-.22],hL:[.14,.05,-.22],fL:[0,0,.2]}),'snap'),K(t(.21),P({hip:[0,-.14,.17],spR:[.3,0,0],chR:[.1,0,0]})),K(t(.46),I)]},
  stun:{dur:t(1.7),loop:true,keys:[K(0,P(sw(-1,-h*.12))),K(t(.42),P({...sw(-.1,-h*.16)})),K(t(.85),P(sw(1,-h*.12))),K(t(1.27),P(sw(.1,-h*.16))),K(t(1.7),P(sw(-1,-h*.12)))]},
  // expuesto: hincado y sin aire
  recover:{dur:t(1.3),loop:true,keys:[K(0,P(kn(-1,0))),K(t(.65),P(kn(1,-.035))),K(t(1.3),P(kn(-1,0)))]},
  ...deaths(I,h,r,a,w,k),...getups(I,h,r,a,w,k)}}
/** marchas. L=longitud de ciclo a+b*v, d0/d1=fracción de apoyo andando/corriendo, sway=paso lateral, yaw/roll de pelvis, bob, arm=braceo, hit=golpe de peso al pisar, fz=adelanto de pies */
export const GAITS={ligero:{a:.62,b:.44,d0:.62,d1:.42,run:3,lift:.13,crouch:.03,sway:.035,yaw:.16,roll:.07,bob:.022,arm:.17,lean:.075,hit:.03,w:.8},arquero:{a:.6,b:.4,d0:.64,d1:.5,run:3,lift:.09,crouch:.03,sway:.022,yaw:.1,roll:.03,bob:.014,arm:.05,lean:.04,hit:.012,w:.8},pesado:{a:.62,b:.42,d0:.68,d1:.58,run:2,lift:.12,crouch:.05,sway:.085,yaw:.17,roll:.10,bob:.035,arm:.14,lean:.06,hit:.11,w:.95,fz:-.02},
 medio:{a:.64,b:.42,d0:.64,d1:.47,run:3,lift:.11,crouch:.04,sway:.045,yaw:.13,roll:.055,bob:.022,arm:.06,lean:.06,hit:.045,w:.88}};
/** ¿el jugador (p, radio pr) está dentro del área? Mismas formas que fx.telegraph */
export function inShape(o,p,pr=.42){const x=p.x-o.pos.x,z=p.z-o.pos.z,d=Math.hypot(x,z),s=o.shape;if(s==='circle')return d<o.r+pr*.6;if(s==='ring')return d<o.r+pr*.6&&d>(o.r0||0)-pr*.6;
 const l=Math.hypot(o.dir.x,o.dir.z)||1,ux=o.dir.x/l,uz=o.dir.z/l,al=x*ux+z*uz;if(s==='line')return al>-pr*.5&&al<o.len+pr*.5&&Math.abs(x*uz-z*ux)<o.w/2+pr*.6;return d<(o.r||o.len)+pr*.6&&(d<.5||Math.abs(wrap(Math.atan2(x,z)-Math.atan2(ux,uz)))<o.arc/2+.08)}
