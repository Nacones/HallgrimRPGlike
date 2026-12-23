// Ayudas compartidas por cazador.js y picaro.js: cortes a dos manos, giros completos, caidas y levantadas.
import{mix,at,lerp,OFF}from'../fighter.js';
/** barrido simultaneo o alterno de las dos manos. R/L: {h,b,y,el,r,rb,yb,elb,cx,cz} (azimut: 0 frente, + hacia SU derecha). d: retraso de cada mano 0..1 */
export function cut(t0,t1,n,A,B,{R,L},first=0){const K=[];for(let i=first;i<=n;i++){const u=i/n,us=Math.min(1,u*1.25),k={t:lerp(t0,t1,u),ease:'lin',...mix(A,B,us*(2-us))};
  for(const[a,h,d]of[[R,'hR','dR'],[L,'hL','bL']])if(a){const q=Math.min(1,Math.max(0,(u-(a.d||0))/(1-(a.d||0)))),s=Math.sin(q*Math.PI),b=q*q*(3-2*q)*.45+q*.55,p=at({...a,cx:a.cx||0},q),o=at(a,b);p.hR[1]+=s*(a.yb||0);const az=Math.atan2(-(p.hR[0]-(a.cx||0)),p.hR[2]-(a.cz||0)),r=s*(a.rb||0);p.hR[0]-=Math.sin(az)*r;p.hR[2]+=Math.cos(az)*r;k[h]=p.hR;k[d]=o.dR}
  K.push(k)}return K}
export const pose=(a,u)=>{const p=at(a,u);return{hR:p.hR,dR:p.dR}},poseL=(a,u)=>{const p=at(a,u);return{hL:p.hR,bL:p.dR}};
/** agarre inverso de la izquierda: bL = direccion de la HOJA; el pulgar apunta al lado contrario */
export function reverseGrip(clips){for(const n in clips)for(const k of clips[n].keys)if(k.bL){k.dL=k.bL.map(x=>-x);delete k.bL}return clips}
/** giro completo del cuerpo: clip.spin=[t0,t1,vueltas]; gira el modelo dentro de la raiz, asi no afecta a la mezcla de poses */
export function spinner(f,dt){const m=f.rig.model,c=f.anim.cur,s=c&&c.spin;let a=0;if(s){const t=f.anim.t,u=Math.min(1,Math.max(0,(t-s[0])/(s[1]-s[0])));a=u<=0||u>=1?0:Math.PI*2*s[2]*(u*u*(3-2*u)*.6+u*.4)}
 else if(m.rotation.y){const y=m.rotation.y%(Math.PI*2),g=Math.abs(y)>Math.PI?Math.sign(y)*Math.PI*2:0;a=g+(y-g)*Math.exp(-dt*22);if(Math.abs(a-g)<.01)a=0}
 m.rotation.y=a}
/** braceo al correr: la mano acompana al pie contrario. kR/kL = metros por metro de zancada */
export function armSwing(O,f,kR,kL){if(f.anim.playing&&f.anim.cur?.mask!=='upper')return;const v=f.loco.vz,g=Math.min(1,Math.max(0,(v-1.5)/3));if(!g||f.anim.playing)return;const s=(O[OFF.fL+2]-O[OFF.fR+2])*g;O[OFF.hR+2]+=s*kR;O[OFF.hR+1]+=Math.abs(s)*kR*.35+s*kR*.25;O[OFF.hL+2]-=s*kL;O[OFF.hL+1]+=Math.abs(s)*kL*.3-s*kL*.2}
/** caer, morir y levantarse. I: pose en guardia (con dL o bL); w: {R,L} direcciones del arma estando en el suelo */
export function falls(I,w){const C={},LR={dR:w.R},LL=w.b?{bL:w.L}:{dL:w.L};
 C.hurt={dur:.32,keys:[{t:0,...I},{t:.05,...I,hip:[-.03,I.hip[1]-.05,-.13],hipR:[-.18,I.hipR[1]+.15,.08],spR:[-.14,I.spR[1]+.12,.05],chR:[-.20,I.chR[1]+.28,.12],hdR:[-.25,I.hdR[1]-.35,.16],hR:[-.42,1.16,.10],hL:[.36,1.22,.24],fR:[I.fR[0]-.02,0,I.fR[2]-.14],aR:[.25,I.aR[1]],ease:'snap'},{t:.14,...I,hip:[-.02,I.hip[1]-.08,-.10],spR:[.16,I.spR[1],.02],chR:[.14,I.chR[1]+.05,.04],hdR:[.16,I.hdR[1]-.1,.04],fR:[I.fR[0]-.02,0,I.fR[2]-.12]},{t:.32,...I}],events:[{t:.19,name:'end'}]};
 const bk={hipR:[-1.45,0,0],spR:[.10,0,0],chR:[.14,0,0],hdR:[.42,.1,0],eR:[-.7,.5,.2],eL:[.7,.5,.2]};
 const push={hip:[.03,-.60,-.20],hipR:[-.35,-.35,.10],spR:[.30,-.1,.05],chR:[.28,-.15,.05],hdR:[-.10,.4,0],hR:[-.42,.12,-.30],...LR,eR:[-.7,.2,-.9],hL:[.30,.72,.24],...LL,eL:[.8,-.4,-.4],fR:[-.20,.02,-.02],aR:[.35,-.35],kR:[-.5,.2,1],fL:[.18,0,.20],aL:[0,.15],kL:[.3,.2,1]};
 const knee={hip:[.02,-.44,-.04],hipR:[.22,-.35,0],spR:[.22,-.1,0],chR:[.18,-.1,0],hdR:[-.30,.45,0],hR:[-.36,.78,.16],dR:I.dR,eR:I.eR,hL:[.28,.86,.38],...(I.bL?{bL:I.bL}:{dL:I.dL}),eL:I.eL,fR:[-.20,.02,-.34],aR:[1.0,-.3],kR:[-.35,0,1],fL:[.17,0,.22],aL:[0,.12],kL:[.25,0,1]};
 C.getup_back={dur:.95,keys:[{t:0,hip:[0,-.86,-.10],...bk,hR:[-.60,.12,-.42],...LR,hL:[.60,.12,-.38],...LL,fR:[-.17,.02,.62],aR:[-.7,-.3],kR:[-.2,1,.2],fL:[.17,.02,.66],aL:[-.7,.3],kL:[.2,1,.2]},
   {t:.20,hip:[0,-.86,-.08],...bk,hipR:[-1.30,0,.05],hdR:[.75,.15,0],spR:[.30,0,0],hR:[-.52,.08,-.36],hL:[.44,.36,.10],fR:[-.19,.02,.28],aR:[-.1,-.3],kR:[-.25,1,.5],fL:[.18,.02,.42],aL:[-.2,.2],kL:[.2,1,.5],ease:'io'},
   {t:.44,...push,ease:'io'},{t:.66,...knee,ease:'io'},{t:.95,...I}],events:[{t:.80,name:'end'}]};
 C.getup_front={dur:1.0,keys:[{t:0,hip:[0,-.86,0],hipR:[1.48,0,0],spR:[.02,0,0],chR:[-.02,0,0],hdR:[-.35,.7,0],hR:[-.50,.08,.42],...LR,eR:[-1,.4,-.2],hL:[.50,.08,.46],...LL,eL:[1,.4,-.2],fR:[-.16,.02,-.86],aR:[1.5,-.2],kR:[-.2,-1,.2],fL:[.16,.02,-.86],aL:[1.5,.2],kL:[.2,-1,.2]},
   {t:.22,hip:[0,-.74,-.10],hipR:[1.18,0,0],spR:[-.16,0,0],chR:[-.18,0,0],hdR:[-.55,.2,0],hR:[-.34,.08,.36],eR:[-.8,.5,-.8],hL:[.34,.08,.36],eL:[.8,.5,-.8],fR:[-.16,.03,-.80],aR:[1.35,-.2],fL:[.17,.03,-.78],aL:[1.35,.2],kR:[-.2,-.6,1],kL:[.2,-.6,1],ease:'io'},
   {t:.46,hip:[0,-.50,-.16],hipR:[.82,-.10,0],spR:[.14,0,0],chR:[.10,0,0],hdR:[-.70,.1,0],hR:[-.30,.09,.34],hL:[.30,.12,.34],fR:[-.18,.03,-.56],aR:[1.2,-.25],fL:[.18,.02,.06],aL:[.15,.15],kR:[-.3,0,1],kL:[.35,.2,1],ease:'io'},
   {t:.70,...knee,ease:'io'},{t:1.0,...I}],events:[{t:.84,name:'end'}]};
 C.knock={dur:1.05,keys:[{t:0,...I,hip:[0,.02,-.1],hipR:[-.4,0,0],chR:[-.2,0,0]},{t:.09,...I,hip:[0,-.24,-.30],hipR:[-.95,0,.08],spR:[.10,0,0],chR:[.16,0,0],hdR:[.45,0,0],hR:[-.55,1.12,-.02],eR:[-.3,-.8,-.6],hL:[.55,1.16,.02],eL:[.3,-.8,-.6],fR:[-.18,.40,.40],aR:[-.7,-.2],fL:[.18,.30,.48],aL:[-.7,.2],kR:[-.2,.5,1],kL:[.2,.5,1],ease:'out'},
   {t:.22,hip:[0,-.85,-.34],...bk,hR:[-.62,.14,-.50],...LR,hL:[.62,.14,-.46],...LL,fR:[-.19,.16,.40],aR:[-.7,-.3],fL:[.18,.30,.40],aL:[-.6,.2],kR:[-.2,1,.4],kL:[.2,1,.4],ease:'in'},
   {t:.30,hip:[0,-.82,-.34],hipR:[-1.34,0,0],hdR:[.65,.1,0],fL:[.18,.20,.34]},{t:.44,hip:[0,-.85,-.30],hipR:[-1.40,0,0],fR:[-.20,.02,.22],aR:[-.1,-.2],fL:[.18,.02,.34],aL:[-.1,.2]},
   {t:.62,...push,hip:[.03,-.60,-.24]},{t:.80,...knee},{t:1.05,...I}],events:[{t:.90,name:'end'}]};
 C.death={dur:1.7,keys:[{t:0,...I},{t:.08,...I,hip:[-.02,I.hip[1]-.04,-.12],hipR:[-.18,I.hipR[1]*.6,.06],spR:[-.14,.1,0],chR:[-.30,.2,.1],hdR:[-.5,-.2,.2],hR:[-.44,1.20,.05],hL:[.40,1.22,.18],ease:'snap'},
   {t:.36,...I,hip:[.02,-.24,-.03],hipR:[.16,-.2,-.06],spR:[.26,0,.03],chR:[.32,.1,-.05],hdR:[.42,.1,-.1],hR:[-.10,1.02,.24],eR:[-1,-.3,0],hL:[.34,.86,.26]},
   {t:.66,hip:[.02,-.50,.05],hipR:[.02,-.05,.03],spR:[.20,0,.06],chR:[.24,.05,.06],hdR:[.55,.1,.12],hR:[-.12,.86,.24],...LR,hL:[.42,.42,.16],...LL,fR:[-.16,.04,-.42],aR:[1.35,-.1],fL:[.16,.04,-.40],aL:[1.35,.1],kR:[-.22,0,1],kL:[.22,0,1],ease:'in'},{t:.74,hip:[.02,-.515,.05],spR:[.26,0,.06]},
   {t:1.02,hip:[.04,-.51,.07],hipR:[.10,.05,.10],spR:[.16,.05,.10],chR:[.16,.1,.10],hdR:[-.05,.2,.2],hR:[-.30,.56,.26]},
   {t:1.34,hip:[.08,-.86,.14],hipR:[1.42,.20,0],spR:[.05,0,.06],chR:[.02,0,.08],hdR:[-.25,.75,0],hR:[-.46,.08,.72],eR:[-1,.4,0],hL:[.50,.08,.36],eL:[1,.5,0],fR:[-.18,.03,-.76],aR:[1.5,-.2],fL:[.17,.03,-.70],aL:[1.5,.35],kR:[-.2,-1,.2],kL:[.5,-1,.2],ease:'in'},{t:1.42,hip:[.08,-.835,.14]},{t:1.5,hip:[.08,-.865,.14]},{t:1.7}],events:[{t:1.33,name:'end'}]};
 return C}
