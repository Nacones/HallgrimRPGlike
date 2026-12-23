// JARL DEL TUMULO (tier 5, jefe): espadon a dos manos, tres fases con patrones encadenados. Capa simulada con 3 cadenas de huesos.
import * as THREE from 'three';
import {FOES} from '../../assets/foes-data.js';
import {K,V3,rnd} from './kit.js';
const TAU=Math.PI*2,D=FOES.jarl;
/** agarre a dos manos: la izquierda va en el pomo, siguiendo la hoja */
const G=(h,d,sep=.2)=>{const l=Math.hypot(...d)||1,n=d.map(x=>x/l);return{hR:h,dR:n,hL:h.map((x,i)=>x-n[i]*sep),dL:n}};
const I={hip:[0,-.07,0],hipR:[.05,-.22,0],spR:[.06,-.06,0],chR:[.08,-.12,0],hdR:[-.08,.38,0],...G([-.2,1.26,.32],[-.3,1,-.12]),eR:[-1,-.3,-.3],eL:[1,-.5,-.1],fR:[-.2,0,-.2],aR:[0,-.65],kR:[-.4,0,1],fL:[.17,0,.2],aL:[0,.12],kL:[.25,0,1]};
const plant={hip:[0,-.2,.03],hipR:[.12,0,0],spR:[.15,0,0],chR:[.15,0,0],hdR:[-.05,0,0],...G([-.03,1.34,.44],[0,-1,.12],-.02),hL:[.09,1.42,.42],dL:[0,-1,.12],eR:[-1,.1,-.2],eL:[1,.1,-.2],fR:[-.24,0,-.08],fL:[.24,0,.08]};
const clips={
 // presentacion: hincado con la espada clavada, se alza y toma la guardia
 rise:{dur:2.8,keys:[K(0,{...I,...plant,hip:[0,-.5,-.06],hipR:[.3,0,0],spR:[.35,0,0],chR:[.3,0,0],hdR:[.65,0,0],...G([-.03,1.1,.42],[0,-1,.08],-.02),hL:[.09,1.18,.4],fR:[-.22,.02,-.42],aR:[1,0],fL:[.24,0,.2],kR:[-.2,-.2,1]}),K(1.1,{hip:[0,-.48,-.06],hdR:[.6,0,0]}),K(1.5,{hip:[0,-.48,-.05],hdR:[-.2,0,0]}),
  K(2.0,{hip:[0,-.02,0],hipR:[0,0,0],spR:[-.05,0,0],chR:[-.15,0,0],hdR:[-.1,0,0],...G([-.03,1.42,.42],[0,-1,.1],-.02),hL:[.09,1.5,.4],fR:[-.22,0,-.1],aR:[0,-.3],kR:[-.4,0,1]}),K(2.22,{...G([-.3,1.5,.42],[-.8,-.3,.5])}),K(2.45,{...G([-.34,1.6,.3],[-.6,.8,.35]),chR:[-.2,-.25,0]},'out'),K(2.8,I)]},
 // tajo, reves y mazazo tardio: el tercer golpe espera
 combo:{dur:2.75,keys:[K(0,I),K(.34,{hip:[-.03,-.12,-.14],hipR:[.02,-.55,0],spR:[.02,-.22,0],chR:[-.05,-.5,-.05],hdR:[-.1,1.05,0],...G([-.42,1.5,-.06],[-.45,.55,-1]),eR:[-1,.1,-.4],eL:[.8,-.4,.6]},'out'),K(.52,{hip:[-.03,-.14,-.17],chR:[-.05,-.6,-.05],...G([-.4,1.52,-.12],[-.2,.45,-1])}),
  K(.64,{hip:[.02,-.22,.2],hipR:[.2,.25,0],spR:[.22,.15,0],chR:[.2,.35,0],hdR:[-.4,-.45,0],...G([.02,1.02,.62],[.3,-.18,1]),eR:[-1,.1,0],eL:[1,.1,0],fL:[.19,0,.52],fR:[-.2,0,-.3],aR:[.4,-.5]},'in'),
  K(.76,{hipR:[.15,.45,0],chR:[.15,.6,0],hdR:[-.3,-.85,0],...G([.36,.98,.36],[1,-.05,.05])},'out'),K(.92,{hip:[.04,-.2,.14],chR:[.12,.7,0],...G([.4,1.12,.24],[.9,.15,-.5])}),
  K(1.04,{hip:[-.02,-.22,.26],hipR:[.18,-.15,0],spR:[.18,-.12,0],chR:[.18,-.25,0],hdR:[-.35,.4,0],...G([-.08,1.08,.62],[-.35,-.04,1]),fR:[-.18,0,.46],aR:[0,-.1],fL:[.2,0,-.24],aL:[.4,.3]},'in'),
  K(1.16,{hipR:[.12,-.45,0],chR:[.12,-.6,0],hdR:[-.3,.9,0],...G([-.46,1.12,.24],[-1,.1,-.1])},'out'),K(1.4,{hip:[0,-.06,.02],hipR:[0,-.2,0],spR:[-.08,-.05,0],chR:[-.15,-.2,0],hdR:[-.1,.4,0],...G([-.3,1.66,.05],[-.55,1,-.45])}),
  K(1.66,{hip:[0,.05,-.1],hipR:[-.1,0,0],spR:[-.2,0,0],chR:[-.32,0,0],hdR:[-.02,0,0],...G([-.08,1.9,-.02],[0,.55,-1]),eR:[-1,.2,.3],eL:[1,.2,.3],fL:[.2,0,.05],aL:[0,.2]},'out'),K(1.88,{hip:[0,.06,-.13],chR:[-.38,0,0],...G([-.08,1.92,-.07],[0,.35,-1])}),
  K(1.98,{hip:[0,-.32,.24],hipR:[.35,0,0],spR:[.35,0,0],chR:[.34,0,0],hdR:[-.65,0,0],...G([-.04,.72,.68],[0,-.22,1]),eR:[-1,.1,0],eL:[1,.1,0],fL:[.2,0,.54],fR:[-.22,0,-.26],aR:[.5,-.4]},'in'),K(2.08,{hip:[0,-.29,.22],...G([-.04,.78,.66],[0,-.14,1])},'out'),K(2.35,{hip:[0,-.3,.2],...G([-.04,.74,.66],[0,-.2,1])}),K(2.75,I)]},
 estocada:{dur:1.6,keys:[K(0,I),K(.36,{hip:[0,-.2,-.2],hipR:[.05,-.6,0],spR:[.05,-.2,0],chR:[0,-.4,0],hdR:[-.1,1.1,0],...G([-.36,1.28,-.12],[.18,.02,1]),eR:[-1,.2,-.6],eL:[.8,-.5,.3],fL:[.16,0,.24],fR:[-.2,0,-.34]},'out'),K(.62,{hip:[0,-.24,-.24],...G([-.36,1.3,-.2],[.17,.01,1])}),
  K(.72,{hip:[0,-.3,.34],hipR:[.3,.15,0],spR:[.25,.1,0],chR:[.18,.2,0],hdR:[-.55,-.3,0],...G([-.02,1.22,.82],[.0,-.02,1]),eR:[-1,-.1,0],eL:[1,-.2,0],fL:[.17,0,.72],fR:[-.2,0,-.42],aR:[.75,-.4]},'in'),K(.95,{hip:[0,-.3,.33],...G([-.02,1.18,.8],[0,-.04,1])}),K(1.6,I)]},
 // giro completo a ras de cintura
 barrido:{dur:1.9,keys:[K(0,I),K(.4,{hip:[.03,-.22,-.04],hipR:[.12,.5,0],spR:[.12,.25,0],chR:[.12,.55,0],hdR:[-.2,-1.1,0],...G([.34,1.1,.2],[.95,.12,-.35]),eR:[-1,.2,0],eL:[1,.3,-.5]},'out'),K(.7,{hip:[.04,-.27,-.05],chR:[.12,.66,0],...G([.34,1.12,.1],[.8,.12,-.7])}),
  K(.82,{hip:[0,-.24,.05],hipR:[.15,.1,0],spR:[.12,.1,0],chR:[.1,.1,0],hdR:[-.25,-.3,0],...G([.0,1.04,.66],[.15,-.05,1])},'in'),K(1.12,{hipR:[.12,-.1,0],chR:[.1,-.2,0],...G([-.16,1.06,.62],[-.3,-.03,1])},'lin'),K(1.26,{hipR:[.1,-.35,0],chR:[.1,-.5,0],hdR:[-.2,.7,0],...G([-.46,1.12,.24],[-1,.1,0])},'out'),K(1.45,{}),K(1.9,I)]},
 // EJECUCION: hoja al cielo, tiembla de esfuerzo, y cae con todo el cuerpo
 ejecucion:{dur:2.75,keys:[K(0,I),K(.4,{hip:[0,-.16,-.12],hipR:[.02,-.15,0],spR:[0,0,0],chR:[-.05,-.1,0],hdR:[-.15,.2,0],...G([-.16,1.5,.36],[-.1,1,.12]),fL:[.2,0,.3],fR:[-.24,0,-.3]},'out'),K(.82,{hip:[0,.07,-.12],hipR:[-.14,0,0],spR:[-.24,0,0],chR:[-.36,0,0],hdR:[.02,0,0],...G([-.07,1.96,.0],[0,.9,-.55]),eR:[-1,.2,.3],eL:[1,.2,.3]},'out'),
  K(.95,{...G([-.05,1.965,-.02],[.03,.8,-.65])},'lin'),K(1.03,{...G([-.09,1.96,-.02],[-.03,.75,-.7])},'lin'),K(1.1,{hip:[0,.08,-.16],chR:[-.42,0,0],...G([-.07,1.96,-.06],[0,.5,-.9])},'lin'),
  K(1.2,{hip:[0,-.42,.26],hipR:[.45,0,0],spR:[.42,0,0],chR:[.4,0,0],hdR:[-.8,0,0],...G([-.03,.6,.72],[0,-.2,1]),eR:[-1,.1,0],eL:[1,.1,0],fL:[.22,0,.6],fR:[-.24,0,-.34],aR:[.7,-.4]},'in'),K(1.3,{hip:[0,-.38,.24],...G([-.03,.66,.7],[0,-.14,1])},'out'),K(2.05,{hip:[0,-.42,.22],spR:[.48,0,0],hdR:[-.4,0,0],...G([-.03,.6,.7],[0,-.2,1])}),K(2.3,{hip:[0,-.3,.05],...G([-.06,.8,.6],[-.05,.2,1])}),K(2.75,I)]},
 // LUNAS: media luna de derecha a izquierda y otra ascendente de vuelta
 lunas:{dur:2.6,keys:[K(0,I),K(.42,{hip:[-.05,-.24,-.12],hipR:[.1,-.65,0],spR:[.1,-.3,0],chR:[.05,-.6,0],hdR:[-.2,1.25,0],...G([-.5,1.02,-.16],[-.75,-.05,-.8]),eR:[-1,.3,-.4],eL:[.6,-.3,.8],fL:[.2,0,.3],fR:[-.26,0,-.3]},'out'),K(.78,{hip:[-.06,-.28,-.14],chR:[.05,-.7,0],...G([-.46,1.0,-.24],[-.5,-.05,-1])}),
  K(.9,{hip:[.02,-.22,.16],hipR:[.18,.25,0],spR:[.15,.15,0],chR:[.12,.3,0],hdR:[-.35,-.4,0],...G([.02,1.12,.66],[.25,.0,1]),eR:[-1,.2,0],eL:[1,.2,0],fL:[.2,0,.48]},'in'),K(1.02,{hipR:[.12,.6,0],chR:[.08,.75,0],hdR:[-.3,-1.1,0],...G([.42,1.12,.3],[1,.1,-.2])},'out'),
  K(1.42,{hip:[.05,-.3,.02],chR:[.15,.85,0],...G([.4,.82,.12],[.8,-.4,-.7])}),K(1.55,{hip:[0,-.14,.22],hipR:[.05,-.1,0],spR:[0,-.1,0],chR:[-.02,-.2,0],hdR:[-.2,.3,0],...G([-.04,1.3,.68],[-.15,.3,1]),fR:[-.2,0,.42],aR:[0,-.2],fL:[.22,0,-.22]},'in'),K(1.68,{hip:[-.02,-.02,.16],hipR:[-.05,-.45,0],chR:[-.15,-.55,0],hdR:[-.1,.85,0],...G([-.4,1.72,.24],[-.8,.8,-.1])},'out'),K(1.95,{}),K(2.6,I)]},
 // CIRCULO DE ESPADAS: clava la suya y llama a las del tumulo
 espadas:{dur:2.4,keys:[K(0,I),K(.55,{hip:[0,.03,-.04],hipR:[-.08,0,0],spR:[-.12,0,0],chR:[-.25,0,0],hdR:[-.2,0,0],...G([-.05,1.86,.3],[0,-1,.12],-.03),hL:[.08,1.93,.28],dL:[0,-1,.12],eR:[-1,.2,0],eL:[1,.2,0],fR:[-.24,0,-.1],fL:[.24,0,.1]},'out'),K(.78,{hip:[0,.04,-.06]}),
  K(.9,{...plant,hip:[0,-.42,.05],hipR:[.3,0,0],spR:[.3,0,0],chR:[.25,0,0],hdR:[-.3,0,0],...G([-.03,1.06,.5],[0,-1,.08],-.02),hL:[.09,1.14,.48]},'in'),K(1.7,{hip:[0,-.4,.05],hdR:[-.45,0,0]}),K(2.4,I)]},
 // TUMBA: tres golpes de pomo, cada uno hunde un anillo
 tumba:{dur:4.1,keys:[K(0,I),K(.5,{...plant,hip:[0,0,0],hipR:[0,0,0],spR:[-.05,0,0],chR:[-.12,0,0],...G([-.03,1.74,.42],[0,-1,.08],-.02),hL:[.09,1.82,.4]},'out'),
  ...[1.0,1.9,2.8].flatMap(t=>[K(t-.1,{hip:[0,.04,-.03],hipR:[-.04,0,0],spR:[-.1,0,0],chR:[-.2,0,0],hdR:[-.15,0,0],...G([-.03,1.8,.4],[0,-1,.08],-.02),hL:[.09,1.88,.38]}),K(t,{hip:[0,-.3,.05],hipR:[.2,0,0],spR:[.24,0,0],chR:[.22,0,0],hdR:[-.2,0,0],...G([-.03,1.2,.48],[0,-1,.08],-.02),hL:[.09,1.28,.46]},'in'),K(t+.22,{hip:[0,-.27,.05]},'out')]),K(3.4,{hip:[0,-.36,.05],hdR:[.3,0,0]}),K(4.1,I)]},
 // cambio de fase: se quiebra hacia atras y estalla
 fase:{dur:2.5,keys:[K(0,I),K(.25,{hip:[0,-.35,-.1],hipR:[.4,0,0],spR:[.45,0,0],chR:[.4,0,0],hdR:[.5,0,0],hR:[-.3,.8,.4],dR:[-.3,-.6,1],hL:[.16,1.2,.34],dL:[0,0,0],eL:[1,-.2,0]},'snap'),K(.95,{hip:[0,-.44,-.06],hR:[-.3,.74,.42],hL:[.1,1.24,.32]}),
  K(1.1,{hip:[0,.06,.08],hipR:[-.18,0,0],spR:[-.32,0,0],chR:[-.5,0,0],hdR:[-.7,0,0],hR:[-.76,1.5,.0],dR:[-.7,1,0],eR:[-1,-.2,-.5],hL:[.76,1.46,.0],dL:[0,0,0],eL:[1,-.2,-.5],fL:[.26,0,.16],fR:[-.27,0,-.2]},'snap'),...[1.2,1.3,1.4,1.5,1.6,1.7].map((t,i)=>K(t,{hdR:[-.7,i%2?.05:-.05,0],hR:[-.76,1.5+(i%2?.02:0),0]},'lin')),K(2.5,I)]}
};
// ---- capa: 3 cadenas de 3 huesos (verlet en mundo, sin asignar memoria)
const q=new THREE.Quaternion(),qy=new THREE.Quaternion(),qr=new THREE.Quaternion(),p=V3(),a=V3(),b=V3(),UP=V3(0,1,0),R0=[],RL=[],RD=[];
for(let c=0;c<3;c++){const P=[0,1,2].map(j=>V3(...D.rest['c'+c+j]));P.push(V3([-.19,0,.19][c]*1.7,.16,-.33-(c===1?.02:0)));R0.push(P);RL.push([0,1,2].map(j=>P[j].distanceTo(P[j+1])));RD.push([0,1,2].map(j=>P[j+1].clone().sub(P[j]).normalize()))}
const RC=V3(...D.rest.chest);
function cape(e,dt){const v=e.v,dead=e.dead,X=v?.x;if(!X?.c00)return;const S=e.c.scale,B=v.rig.B,cy=Math.cos(e.root.rotation.y),sy=Math.sin(e.root.rotation.y),rp=e.root.position,my=v.rig.model.position.y;
 let C=e.capeS;const init=!C||Math.hypot(C.x-rp.x,C.z-rp.z)>1.5;if(!C)C=e.capeS={P:new Float32Array(36),O:new Float32Array(36),x:0,z:0,t:rnd(0,9)};C.x=rp.x;C.z=rp.z;C.t+=dt;
 q.copy(B.hips.quaternion);p.copy(B.hips.position);p.add(a.copy(B.spine.position).applyQuaternion(q));q.multiply(B.spine.quaternion);p.add(a.copy(B.chest.position).applyQuaternion(q));q.multiply(B.chest.quaternion);
 a.set(0,0,1).applyQuaternion(q);let yaw=Math.atan2(a.x,a.z);if(dead)qy.copy(q);else qy.setFromAxisAngle(UP,yaw);const hx=B.hips.position.x,hz=B.hips.position.z,ys=Math.sin(yaw),yc=Math.cos(yaw),h=Math.min(dt,.034),g=h*h,P=C.P,O=C.O,wind=Math.sin(C.t*1.3)*.5+Math.sin(C.t*2.9)*.3*(dead?0:1);
 for(let c=0;c<3;c++){a.copy(R0[c][0]).sub(RC).applyQuaternion(q).add(p);
  for(let j=0;j<4;j++){const i=(c*4+j)*3;// punto en reposo (modelo) -> b
   b.copy(R0[c][j]).sub(R0[c][0]).applyQuaternion(qy).add(a);const wx=rp.x+S*(cy*b.x+sy*b.z),wy=S*b.y+my*S*0+rp.y+my,wz=rp.z+S*(cy*b.z-sy*b.x);
   if(j===0||init){P[i]=O[i]=wx;P[i+1]=O[i+1]=wy;P[i+2]=O[i+2]=wz;continue}
   const vx=(P[i]-O[i])*.965,vy=(P[i+1]-O[i+1])*.965,vz=(P[i+2]-O[i+2])*.965;O[i]=P[i];O[i+1]=P[i+1];O[i+2]=P[i+2];const k=(dead?0:j===1?60:j===2?26:14)*g;
   P[i]+=vx+(wx-P[i])*k+wind*j*.35*g;P[i+1]+=vy-9*g+(wy-P[i+1])*k*.5;P[i+2]+=vz+(wz-P[i+2])*k+wind*(c-1)*.3*g}
  for(let it=0;it<2;it++)for(let j=1;j<4;j++){const i=(c*4+j)*3,l=RL[c][j-1]*S;let x=P[i]-P[i-3],y=P[i+1]-P[i-2],z=P[i+2]-P[i-1];const d=l/(Math.hypot(x,y,z)||1);P[i]=P[i-3]+x*d;P[i+1]=P[i-2]+y*d;P[i+2]=P[i-1]+z*d;
   // detras del cuerpo y sobre el suelo
   let ux=(P[i]-rp.x)/S,uz=(P[i+2]-rp.z)/S,lx=cy*ux-sy*uz-hx,lz=sy*ux+cy*uz-hz,al=lx*ys+lz*yc,mx=-.15-.03*j;if(al>mx&&!dead){const w=mx-al;lx+=ys*w+hx;lz+=yc*w+hz;P[i]=rp.x+S*(cy*lx+sy*lz);P[i+2]=rp.z+S*(cy*lz-sy*lx)}const top=P[c*12+1]-S*(.12+.2*j);if(!dead&&P[i+1]>top){O[i+1]+=(top-P[i+1])*.5;P[i+1]=top}// nunca vuela por encima de los hombros
   if(P[i+1]<.05){P[i+1]=.05;if(dead){O[i]=P[i];O[i+2]=P[i+2]}}}
  for(let j=0;j<3;j++){const i=(c*4+j)*3,o=X['c'+c+j];let x=(P[i]-rp.x)/S,z=(P[i+2]-rp.z)/S;o.position.set(cy*x-sy*z,(P[i+1]-rp.y-my)/S,sy*x+cy*z);x=P[i+3]-P[i];z=P[i+5]-P[i+2];b.set(cy*x-sy*z,P[i+4]-P[i+1],sy*x+cy*z).normalize();o.quaternion.copy(qr.setFromUnitVectors(a.copy(RD[c][j]).applyQuaternion(qy),b).multiply(qy))}
  }}
// ---- patrones: cola por fase. Se adelanta al elegir; si la distancia no sirve, busca el siguiente que si
const Q=[['combo','ejecucion','estocada','lunas','combo','espadas','barrido'],['tumba','combo','ejecucion','lunas','estocada','espadas','combo'],['espadas','ejecucion','combo','tumba','lunas','combo','ejecucion','estocada']];
const REACH={combo:[0,3.6],estocada:[0,6.2],barrido:[0,3.2],ejecucion:[1.5,13],lunas:[0,11],espadas:[0,16],tumba:[0,9]},BIG={ejecucion:1,lunas:1,espadas:1,tumba:1};
const boom=(e,ctx,pos,o,d)=>{e.area({pos,...o,dmg:d,heavy:true,unblockable:true})};
const line=(e,ctx,o,ang,len,w,t0,dur,dmg)=>{const d=V3(Math.sin(ang),0,Math.cos(ang)),p0=o.clone();e.at(t0,()=>e.tele('line',p0,{dir:d,len,w,dur,unblockable:true}));e.at(t0+dur,()=>{boom(e,ctx,p0,{shape:'line',dir:d,len,w},dmg);ctx.fx?.groundSlash?.(p0,d,len,0x59c8ff);ctx.fx?.spikes?.(p0,d,{element:e.element||'hielo',len});ctx.fx?.burst?.('stone',a.copy(p0).addScaledVector(d,2.4),UP,1.6);e.shake(.55)})};
export default {id:'jarl',tier:5,
 type:{label:'Jarl del Túmulo',hp:1900,speed:3.5,walk:1.55,radius:.6,height:2.35,scale:1.2,mass:5,poiseMax:260,ring:3.8,reach:3.5,cool:[.5,1],big:[.5,1.2],turn:5.2,emI:3,rim:.7,rimC:0x9fc4ee,stop:1.45},
 data:D,variants:[{}],body:{h:1.0,r:.17,a:.62,w:.25,k:1.35},idle:I,clips,chain:{combo:1.1,estocada:1,barrido:.8,ejecucion:1.2,lunas:1.2,espadas:.8,tumba:.8,fase:.3},
 gait:{a:.66,b:.4,d0:.66,d1:.5,run:3,lift:.11,crouch:.035,sway:.05,yaw:.13,roll:.05,bob:.022,arm:.03,lean:.05,hit:.075,w:.9},
 cuts:['head','uaR','uaL','ulR','ulL','spine'],rag:{mass:165,tools:{R:1.3},toolMass:.05,radii:{torso:.19,pelvis:.17,head:.12}},anat:{com:.45,spring:1.15,elbow:.8},crk:0,blade:[.35,1.75],ai:'melee',phases:[.65,.3],
 onSpawn(e){e.qi=0;e.trans=0;e.capeS=null;e.sfx('boss_intro')},
 onUpdate(e,dt){if(e.vis||e.time<.1)cape(e,dt)},
 // cadaver: la capa sigue cayendo sobre el suelo hasta que el trapo se asienta
 onDeath(e){e.task((dt,t)=>{if(e.v.rd.active&&!e.disposed)cape(e,dt);return !e.disposed&&t<5&&!(t>1.5&&e.v.rd.settled)})},
 onPhase(e,n){e.trans=n;e.qi=0;e.cool=0;e.bigCd=0;const s=1+.1*n;e.c={...e.c,speed:3.5*s,cool:n>1?[.3,.7]:[.5,1],big:n>1?[.3,.8]:[.4,1]};if(['move','attack','recover','hurt'].includes(e.state))e.startAttack('fase')},
 brain(e,ctx,{dist,off,big}){if(e.trans)return'fase';if(e.cool>0||Math.abs(off)>.7)return null;const L=Q[e.phase||0];for(let i=0;i<L.length;i++){const n=L[(e.qi+i)%L.length],r=REACH[n];if(dist<r[0]||dist>r[1]||BIG[n]&&!big)continue;if(i>2&&dist>4)break;e.qi=(e.qi+i+1)%L.length;return n}return null},
 attacks:{
  combo:{max:3.7,first:.64,track:.1,turn:6,hits:[{t:.64,range:3.3,arc:2.3,dmg:42},{t:1.04,range:3.3,arc:2.3,dmg:42},{t:1.98,range:3.6,arc:1.2,dmg:64,heavy:true}],lunge:[{t:.54,v:6},{t:.94,v:6},{t:1.88,v:8}]},
  estocada:{max:6.2,first:.72,track:.16,hits:[{t:.72,shape:'line',len:5.6,w:1.3,dmg:52,heavy:true,tele:.6}],lunge:[{t:.62,v:15}]},
  barrido:{max:3.4,first:.82,track:.82,turn:0,hits:[{t:.95,shape:'circle',r:3.7,dmg:52,heavy:true,tele:.85}],tick(e,dt,T){if(T>.76&&T<1.14)e.ry-=dt*TAU/.38}},
  // tajo en linea de 14 m. Fase 2: tras el, dos grietas a los lados. Fase 3: abanico de tres y una ultima al centro
  ejecucion:{big:true,min:0,max:13,cd:[0,0],first:1.2,track:.42,turn:4.5,expose:1.6,hold:.2,run(e,ctx){e.sfx('charge_boss');e.at(.45,()=>e.sfx('telegraph'));const T=e.tele('line',e.pos,{dir:e.dir,len:14,w:2.4,dur:1.2,unblockable:true});e.exeT=T;const o=V3();
    e.at(.8,()=>{o.copy(e.pos);const g=e.ry,d=V3(Math.sin(g),0,Math.cos(g));T?.pos?.copy(o);T?.dir?.copy(d);e.exeT=null;e.at(1.2,()=>{e.sfx('execution');boom(e,ctx,o,{shape:'line',dir:d,len:14,w:2.4},125);ctx.fx?.groundSlash?.(o,d,14,0x59c8ff);ctx.fx?.spikes?.(o,d,{element:e.element||'hielo',len:14});e.slam(V3(o.x+d.x*2.6,0,o.z+d.z*2.6),2.2);e.shake(.9)});
     if(e.phase>0)for(const s of[-1,1])line(e,ctx,o,g+s*.42,13,1.9,1.2,.75,95);if(e.phase>1)line(e,ctx,o,g,14,2.2,1.95,.7,95)})},
   tick(e){const T=e.exeT;if(T){T.pos?.copy(e.pos);T.dir?.set(Math.sin(e.ry),0,Math.cos(e.ry))}}},
  // dos medias lunas que vuelan: se atraviesan con dash o se devuelven con parry
  lunas:{big:true,max:12,first:.9,track:.14,turn:5,expose:1.4,run(e,ctx){e.sfx('charge_boss');const cut=(t,dur,ph)=>{let T;e.at(t-dur,()=>{T=e.tele('line',e.pos,{dir:e.dir,len:12,w:3.8,dur});e.moonT=T});e.at(t,()=>{e.moonT=null;const g=e.ry,d=V3(Math.sin(g),0,Math.cos(g));e.sfx('moons');e.melee({range:2.9,arc:3,dmg:85,heavy:true});e.shoot('moon',{from:V3(e.pos.x+d.x*2.3,1,e.pos.z+d.z*2.3),dir:d,speed:15+ph*2,dmg:85,heavy:true})})};cut(.9,.75,0);cut(1.55,.62,1)},
   tick(e,dt,T){const M=e.moonT;if(M&&M.dir){M.pos?.copy(e.pos);M.dir.set(Math.sin(e.ry),0,Math.cos(e.ry))}if(T>.95&&T<1.42){const p=e.ctx.player.pos,w=Math.atan2(p.x-e.pos.x,p.z-e.pos.z)-e.ry,o=Math.atan2(Math.sin(w),Math.cos(w));e.ry+=Math.max(-4*dt,Math.min(4*dt,o))}}},
  // 12 espadas: rueda alrededor del jugador en dos tandas alternas; en fase 3, filas cruzadas
  espadas:{big:true,max:18,first:.9,expose:1.5,hold:1.2,run(e,ctx){e.sfx('necro_cast');e.at(.9,()=>{e.slam(V3(e.pos.x+e.dir.x*.6,0,e.pos.z+e.dir.z*.6),1.2);e.sfx('swords_fall');const c=e.aim(18),g=rnd(0,TAU),f=(x,z,delay)=>{const B=(ctx.bounds||19.3)-.5;x+=c.x;z+=c.z;if(Math.abs(x)<B&&Math.abs(z)<B)e.fall(V3(x,0,z),{delay,r:1.25,dmg:88,kind:'sword',scale:1,unblockable:true})};
    // la segunda tanda se anuncia despues: el hueco de una es el blanco de la otra
    if(e.phase<2){f(0,0,1);for(let i=0;i<5;i++){const w=g+i*TAU/5;f(Math.sin(w)*2.9,Math.cos(w)*2.9,1)}e.after(.65,()=>{f(0,0,1.05);for(let i=0;i<5;i++){const u=g+(i+.5)*TAU/5;f(Math.sin(u)*2.9,Math.cos(u)*2.9,1.05)}})}
    else for(let k=0;k<3;k++)e.after(k*.55,()=>{for(let i=0;i<4;i++){const s=(i-1.5)*2.55,t=(k-1)*2.9,cg=Math.cos(g),sg=Math.sin(g);f(cg*s+sg*t,-sg*s+cg*t,.95)}})})}},
  // anillos alternos: fuera, dentro, fuera... la zona ya hundida queda a salvo
  tumba:{big:true,max:10,first:1.0,turn:0,track:1,expose:1.7,run(e,ctx){e.sfx('charge_boss');const c=e.pos.clone(),inv=e.phase>1&&Math.random()<.5,A=[[0,3.6],[3.6,7.2],[7.2,11]],S=inv?[1,0,2]:[0,1,2];S.forEach((n,i)=>{const t=1.0+i*.9,[r0,r]=A[n];e.at(t-.9,()=>r0?e.tele('ring',c,{r0,r,dur:.9,unblockable:true}):e.tele('circle',c,{r,dur:.9,unblockable:true}));e.at(t,()=>{boom(e,ctx,c,r0?{shape:'ring',r0,r}:{shape:'circle',r},110);e.sfx('slam_huge');ctx.fx?.nova?.(c,{element:e.element||'hielo',r,dur:.4});e.shake(.6)})})}},
  // transicion: estallido que aparta y abre la fase
  fase:{big:true,max:99,weight:0,when:()=>false,first:1.1,turn:0,expose:0,run(e,ctx){const c=e.pos.clone();e.sfx('boss_phase');e.tele('circle',c,{r:5.5,dur:1.1,unblockable:true});e.at(1.1,()=>{e.trans=0;ctx.fx?.phase?.(c,{element:e.element||'hielo'});boom(e,ctx,c,{shape:'circle',r:5.5},55);ctx.slowmo?.(.35);e.shake(1);e.slam(c,3)})}}
 }};
