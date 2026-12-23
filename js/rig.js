// Esqueleto humanoide + poses guiadas por IK + animador. Compartido por heroe y enemigos.
import * as THREE from 'three';
import{MOCAP}from'../assets/mocap-data.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),Q=()=>new THREE.Quaternion();
// Articulaciones de reposo (modelo, metros). El personaje mira a +Z; su DERECHA es -X. A-pose 45 grados.
export const REST={hips:[0,1.0,0],spine:[0,1.12,0],chest:[0,1.32,0],neck:[0,1.6,0],head:[0,1.68,.01],
 shR:[-.06,1.53,0],uaR:[-.22,1.52,0],laR:[-.42,1.32,0],haR:[-.6,1.14,0],shL:[.06,1.53,0],uaL:[.22,1.52,0],laL:[.42,1.32,0],haL:[.6,1.14,0],
 ulR:[-.11,.95,0],llR:[-.12,.52,.01],ftR:[-.12,.09,-.01],ulL:[.11,.95,0],llL:[.12,.52,.01],ftL:[.12,.09,-.01]};
// Huesos OPCIONALES de mano (solo si rest los trae: los calcula tools/hands.py). NO estan en BONES. fw = gemelo del antebrazo que lleva la pronacion hacia la muneca.
// dedos: i indice, m medio, r anular, p menique, t pulgar; 1..3 falanges desde la palma.
export const HBONES=[];for(const s of'RL'){HBONES.push('fw'+s);for(const f of'imrpt')for(let k=1;k<4;k++)HBONES.push(f+k+s)}
export const PARENT={hips:null,spine:'hips',chest:'spine',neck:'chest',head:'neck',shR:'chest',uaR:'shR',laR:'uaR',haR:'laR',shL:'chest',uaL:'shL',laL:'uaL',haL:'laL',ulR:'hips',llR:'ulR',ftR:'llR',ulL:'hips',llL:'ulL',ftL:'llL'};
export const BONES=Object.keys(REST);
// ---- POSE: todo en espacio del MODELO (metros), salvo rotaciones euler XYZ (rad)
// hip: desplazamiento de cadera; hipR,spR,chR,hdR: euler locales; hR/hL: posicion de la mano; dR/dL: direccion de la hoja/arma de esa mano ([0,0,0] = sigue al antebrazo)
// eR/eL: hacia donde apunta el codo; fR/fL: posicion del pie (y=0 en el suelo); aR/aL: [cabeceo,giro] del pie; kR/kL: hacia donde apunta la rodilla; sN: normal del escudo (mano izq.)
export const CH={hip:3,hipR:3,spR:3,chR:3,hdR:3,hR:3,dR:3,eR:3,hL:3,dL:3,eL:3,sN:3,fR:3,aR:2,kR:3,fL:3,aL:2,kL:3};
export const OFF={};let N=0;for(const k in CH){OFF[k]=N;N+=CH[k]}
export const POSE_N=N;
export const UPPER=['spR','chR','hdR','hR','dR','eR','hL','dL','eL','sN'];
export function toVec(p,base){const o=base?Float32Array.from(base):new Float32Array(N);for(const k in p)if(k in OFF)for(let i=0;i<CH[k];i++)o[OFF[k]+i]=p[k][i];return o}
export const NEUTRAL=toVec({hR:[-.32,.98,.12],dR:[-.1,-.25,1],eR:[-.6,-.5,-1],hL:[.32,.98,.12],eL:[.6,-.5,-1],sN:[.4,0,1],fR:[-.13,0,0],kR:[-.15,0,1],fL:[.13,0,0],kL:[.15,0,1]});
export function buildRig({scale=1,rest={}}={}){
 const J={};for(const b of BONES)J[b]=V(...(rest[b]||REST[b]));
 const root=new THREE.Group(),model=new THREE.Group();model.scale.setScalar(scale);root.add(model);
 const bones=[],B={};for(const b of BONES){const o=new THREE.Bone();o.name=b;B[b]=o;bones.push(o);const p=PARENT[b];if(p){B[p].add(o);o.position.copy(J[b]).sub(J[p])}else{model.add(o);o.position.copy(J[b])}}
 // sockets: weaponR/weaponL en la mano: la hoja sale por +Z local, el filo va por la direccion del antebrazo. shield: normal = +Z local, arriba = +Y local.
 const wR=new THREE.Group(),wL=new THREE.Group(),shield=new THREE.Group();B.haR.add(wR);B.haL.add(wL);B.laL.add(shield);shield.position.copy(J.haL).sub(J.laL).multiplyScalar(.75);
 for(const [w,h,l] of[[wR,'haR','laR'],[wL,'haL','laL']])w.position.copy(J[h]).sub(J[l]).setLength(.07);
 const hand=rest.i1R?{}:null;if(hand){for(const b of HBONES){const o=new THREE.Bone(),s=b.at(-1),k=+b[1],p=b[0]==='f'?'la'+s:k===1?'ha'+s:b[0]+(k-1)+s;J[b]=V(...(rest[b]||J['la'+s]));o.name=b;B[b]=o;bones.push(o);B[p].add(o);o.position.copy(J[b]).sub(J[p])}for(const s of'RL')hand[s]=newHand()}
 const skeleton=new THREE.Skeleton(bones,bones.map(b=>new THREE.Matrix4().makeTranslation(-J[b.name].x,-J[b.name].y,-J[b.name].z)));
 const len=(a,b)=>J[a].distanceTo(J[b]);
 const L={arR:[len('uaR','laR'),len('laR','haR')],arL:[len('uaL','laL'),len('laL','haL')],leR:[len('ulR','llR'),len('llR','ftR')],leL:[len('ulL','llL'),len('llL','ftL')]};
 return{root,model,B,J,L,skeleton,weaponR:wR,weaponL:wL,shield,scale,pose:Float32Array.from(NEUTRAL),anat:{...ANAT},lookAt:null,exert:0,st:newState(),hand,grip:{R:0,L:0,sR:.35,sL:.35},two:null};
}
// ==== CAPA ANATOMICA ==== Se aplica sola a todo clip. Ajuste por personaje: rig.anat.xxx (0 = apagado, 1 = pleno). rig.anat.on=0 -> solo IK.
// torso: reparto y tope de torsion/flexion cadera-columna-pecho · head: topes de cuello · clav: ritmo escapulo-humeral · elbow: plano natural del codo
// forearm: parte del giro de muneca que absorbe el antebrazo · humerus: idem humero · wrist: tope de desviacion de muneca (el arma conserva su direccion exacta girando en el puno)
// knee: rodilla alineada con el pie · foot: suela sobre el suelo, giro sobre la puntera y talon que se despega · pelvis: caida hacia la pierna libre · com: centro de masa sobre los apoyos
// spring: inercia y solape · lock: pies bloqueados en el mundo · look: mirada a rig.lookAt (Vector3 en mundo o null) · breath: respiracion (rig.exert 0..1 = esfuerzo)
export const ANAT={on:1,torso:1,head:1,clav:1,elbow:1,forearm:.55,humerus:.3,wrist:1,knee:1,foot:1,pelvis:1,com:.35,spring:1,lock:1,look:1,breath:1};
// limites (rad) usados por la capa y por test/anatomy
export const LIMITS={twist:.8,flexF:1.25,flexB:.6,side:.5,headY:1.35,headF:.85,headB:1.0,headZ:.6,elbow:2.618,knee:2.618,wristDev:.6,pron:1.5,dorsi:.56,plantar:.95};
const newArm=()=>({x:new Float64Array(5),g:new Float64Array(3),on:0,err:0,a:0,n:V()});
function newState(){const f=()=>({lk:0,cool:0,lx:0,lz:0,lr:0,ox:0,oz:0,or:0,px:0,pz:0,mx:0,mz:0,li:0});return{init:0,s:new Float32Array(24),v:new Float32Array(24),R:f(),L:f(),dt:-1,aR:newArm(),aL:newArm(),rx:0,rz:0,ry:0,vx:0,vz:0,fx:0,fz:0,br:0,brS:0,lw:0,ly:0,lp:0}}
const e=new THREE.Euler(),q1=Q(),q2=Q(),q3=Q(),q4=Q(),q5=Q(),m4=new THREE.Matrix4(),t=[...Array(14)].map(()=>V()),h=[...Array(12)].map(()=>V()),qh=[...Array(6)].map(()=>Q());
const WQ={},WP={};for(const b of BONES){WQ[b]=Q();WP[b]=V()}
const {abs,min,max,sin,cos,exp,sqrt,sign,atan2,acos,hypot,PI}=Math,cl=(x,a,b)=>x<a?a:x>b?b:x,ss=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x)},wrap=a=>a>PI?a-2*PI:a<-PI?a+2*PI:a;
/** tope suave: identidad hasta lim-m, despues se acerca a lim sin alcanzarlo */
const soft=(x,lim,m)=>{const a=abs(x);return a<=lim-m?x:sign(x)*(lim-m*exp(-(a-lim+m)/m))};
// parte de un giro que absorbe el hueso vecino; continua al cruzar +-180
const share=(a,k)=>{const b=abs(a);return k*(b<2.4?a:sign(a)*2.4*max(0,(PI-b)/(PI-2.4)))};
function fk(r,b,lq){const o=r.B[b],p=PARENT[b];if(lq)o.quaternion.copy(lq);if(p){WQ[b].copy(WQ[p]).multiply(o.quaternion);WP[b].copy(o.position).applyQuaternion(WQ[p]).add(WP[p])}else{WQ[b].copy(o.quaternion);WP[b].copy(o.position)}}
function setW(r,b,wq){const p=PARENT[b];r.B[b].quaternion.copy(q3.copy(WQ[p]).invert().multiply(wq));fk(r,b)}
function basis(x,y,out){// quat cuyo eje primario=x(normalizado) y secundario aprox y
 const X=t[10].copy(x).normalize(),Z=t[11].crossVectors(X,y);if(Z.lengthSq()<1e-6)Z.set(.01,0,1).cross(X);Z.normalize();const Y=t[12].crossVectors(Z,X);return out.setFromRotationMatrix(m4.makeBasis(X,Y,Z))}
// recorta el alcance a los angulos articulares reales: flexion maxima 150 grados y extension casi completa con llegada suave (sin tiron al estirar)
function reach(D,l1,l2,sf){const mn=sqrt(l1*l1+l2*l2-1.732*l1*l2),mx=(l1+l2)*.999,z=(l1+l2)*sf;let d=D;if(z>0&&D>mx-z)d=mx-z*exp(-(D-mx+z)/z);else if(D>mx)d=mx;return d<mn?mn:d}
function mid(S,target,P,l1,l2,sf,out,end){// codo/rodilla (out) y extremo (end); P se devuelve ortonormalizado
 const d=t[0].copy(target).sub(S);let D=d.length();if(D<1e-5){d.set(0,-1,0);D=1}const n=t[1].copy(d).divideScalar(D);D=reach(D,l1,l2,sf);
 P.addScaledVector(n,-P.dot(n));if(P.lengthSq()<1e-6)P.set(0,0,-1).addScaledVector(n,n.z);P.normalize();
 const ca=(l1*l1+D*D-l2*l2)/(2*l1*D);out.copy(S).addScaledVector(n,l1*ca).addScaledVector(P,l1*sqrt(max(0,1-ca*ca)));end.copy(S).addScaledVector(n,D)}
function limb(r,a,b,c,target,P,l,restPole,sf){fk(r,a);const S=WP[a],k=t[3],end=t[4];mid(S,target,P,l[0],l[1],sf,k,end);
 const ru=t[5].copy(r.J[b]).sub(r.J[a]),rl=t[6].copy(r.J[c]).sub(r.J[b]);
 basis(ru,restPole,q1).invert();basis(t[7].copy(k).sub(S),P,q2);qh[0].copy(q2).multiply(q1);
 basis(rl,restPole,q1).invert();// el eje de la bisagra es fijo: con el codo muy cerrado P queda casi paralelo al antebrazo y antes lo volteaba 180 grados
 const fv=t[7].copy(end).sub(k),hz=t[8].copy(end).sub(S).cross(P);if(hz.lengthSq()>1e-8)basis(fv,t[9].crossVectors(hz,fv),q2);else basis(fv,P,q2);qh[1].copy(q2).multiply(q1);
 setW(r,a,qh[0]);setW(r,b,qh[1])}
// ==== MUNECA Y ANTEBRAZO ==== Marco de la mano en reposo: d = dedos (eje del antebrazo), u = dorso, z = pulgar.
// Incognitas x: 0 pronosupinacion (+ supina) · 1 flexoextension (+ extiende) · 2 desviacion (+ cubital) · 3 juego del mango en el puno · 4 giro del codo alrededor de la linea hombro-mano.
// Minimos cuadrados amortiguados (dual 3x3) con arranque en la solucion anterior: si el arma pide algo imposible, cede el arma, nunca la muneca.
export const WRIST={supi:1.45,pron:-1.4,flex:-1.15,ext:1.1,uln:.52,rad:-.35,rate:[23,18,15,7,13]};
const LAM=[.02,.05,.035,.09,.03],wx=new Float64Array(5),wy=new Float64Array(5),wL=new Float64Array(5),w0=new Float64Array(5),wlo=new Float64Array(5),whi=new Float64Array(5),WJ=new Float64Array(15),WT=new Float64Array(3),WN3=new Float64Array(3);
/** t: direccion del arma en (d,u,z) del antebrazo neutro; n: eje hombro-mano en el mismo marco; ch: quiralidad (R -1, L +1); al: angulo del mango en el puno; it: iteraciones. Escribe wx */
function wristIter(ch,al,it){const x=wx;for(let q=0;q<it;q++){
  // objetivo visto desde el antebrazo girado x4
  const c=cos(x[4]),s=-sin(x[4])*ch,n0=WN3[0],n1=WN3[1],n2=WN3[2],k=(n0*WT[0]+n1*WT[1]+n2*WT[2])*(1-c),t0=WT[0]*c+(n1*WT[2]-n2*WT[1])*s+n0*k,t1=WT[1]*c+(n2*WT[0]-n0*WT[2])*s+n1*k,t2=WT[2]*c+(n0*WT[1]-n1*WT[0])*s+n2*k;
  const be=al+x[2]+x[3],sb=sin(be),cb=cos(be),se=sin(x[1]),ce=cos(x[1]),sp=sin(x[0]),cp=cos(x[0]),g0=sb*ce,g1=cb*sp+sb*se*cp,g2=cb*cp-sb*se*sp,J=WJ;
  J[0]=0;J[1]=g2;J[2]=-g1;J[3]=-sb*se;J[4]=sb*ce*cp;J[5]=-sb*ce*sp;J[6]=J[9]=cb*ce;J[7]=J[10]=-sb*sp+cb*se*cp;J[8]=J[11]=-sb*cp-cb*se*sp;J[12]=ch*(n1*t2-n2*t1);J[13]=ch*(n2*t0-n0*t2);J[14]=ch*(n0*t1-n1*t0);
  let c0=g0-t0,c1=g1-t1,c2=g2-t2,a=1,b=0,d=0,e=1,f=0,g=1;
  for(let i=0;i<5;i++){const h=(whi[i]-wlo[i])*.5,m=(whi[i]+wlo[i])*.5,o=h>1e-6?(x[i]-m)/h:0,o2=o*o,o4=o2*o2,o8=o4*o4,L=1/(wL[i]*(1+10*o8*o8)),D=x[i]-w0[i],j=i*3,p=J[j],q1=J[j+1],r=J[j+2];wy[i]=L;c0-=p*D;c1-=q1*D;c2-=r*D;a+=L*p*p;b+=L*p*q1;d+=L*p*r;e+=L*q1*q1;f+=L*q1*r;g+=L*r*r}
  const A=e*g-f*f,B=d*f-b*g,C=b*f-d*e,det=1/(a*A+b*B+d*C),y0=(A*c0+B*c1+C*c2)*det,y1=(B*c0+(a*g-d*d)*c1+(b*d-a*f)*c2)*det,y2=(C*c0+(b*d-a*f)*c1+(a*e-b*b)*c2)*det;
  for(let i=0;i<5;i++){const j=i*3,v=w0[i]-wy[i]*(J[j]*y0+J[j+1]*y1+J[j+2]*y2);x[i]=cl(x[i]+cl(v-x[i],-.7,.7)*.85,wlo[i],whi[i])}}}
/** direccion del arma que resulta de x (sin giro de codo) en (d,u,z) */
function wristDir(x,al,o){const be=al+x[2]+x[3],sb=sin(be),cb=cos(be),se=sin(x[1]),sp=sin(x[0]),cp=cos(x[0]);o[0]=sb*cos(x[1]);o[1]=cb*sp+sb*se*cp;o[2]=cb*cp-sb*se*sp;return o}
function wristLimits(slack,k){wlo[0]=WRIST.pron;whi[0]=WRIST.supi;wlo[1]=WRIST.flex;whi[1]=WRIST.ext;wlo[2]=WRIST.rad;whi[2]=WRIST.uln;wlo[3]=-slack*1.7;whi[3]=slack;for(let i=0;i<5;i++)wL[i]=LAM[i]}
/** Orientacion de la mano respecto del antebrazo neutro: q = giro(d,pron)*giro(z,ext)*giro(u,desv) */
function handQuat(x,ch,fa,ux,out){return out.setFromAxisAngle(fa,-ch*x[0]).multiply(q4.setFromAxisAngle(fwd,ch*x[1])).multiply(q4.setFromAxisAngle(ux,ch*x[2]))}
// ---- DEDOS. Postura: [indice MCP,PIP,DIP, medio x3, anular x3, menique x3, separacion, pulgar: oposicion, aduccion, MCP, IP, extension natural de muneca]. Angulos absolutos (0 = dedo recto).
export const HANDS={
 relajada:[.30,.42,.24,.38,.50,.28,.46,.56,.32,.52,.60,.34,.10,.10,.05,.20,.25,-.08],
 abierta:[.02,.12,.06,.05,.12,.06,.08,.14,.08,.10,.18,.10,.55,-.30,-.25,.05,.05,.30],
 garra:[-.10,.85,.55,-.02,.90,.60,.04,.92,.60,.08,.95,.60,.70,.15,-.20,.45,.55,.38],
 puno:[1.10,1.45,.75,1.18,1.55,.80,1.22,1.55,.80,1.25,1.50,.75,-.15,.75,.35,.55,.75,.18],
 pinza:[.62,.95,.42,.62,1.0,.45,.66,1.0,.45,1.05,1.2,.6,-.05,.15,.10,.25,.25,.05],
 bendicion:[.05,.12,.05,.08,.14,.05,1.05,1.35,.7,1.15,1.4,.7,.10,.70,.35,.55,.7,.18],
 plana:[.04,.08,.03,.04,.08,.03,.06,.09,.04,.08,.12,.05,.0,-.05,.15,.05,.08,.05]};
const HN=18,newHand=()=>({c:Float32Array.from(HANDS.relajada),t:HANDS.relajada,k:1,dirty:1,base:null});
/** Postura de dedos objetivo. rig.hand[s].base = angulos esculpidos (los pone el peleador). rate: 1/s */
export function setHand(r,s,p,rate=16){const h=r.hand?.[s];if(!h)return;h.t=typeof p==='string'?(p==='puno'&&h.puno||HANDS[p]):p;h.rate=rate}
export function updateHands(r,dt){if(!r.hand)return;for(let q=0;q<2;q++){const s=SIDES[q],h=r.hand[s],ch=q?1:-1,c=h.c,T=h.t,k=dt>=1?1:1-exp(-dt*(h.rate||16));let m=0;for(let i=0;i<HN;i++){const e_=T[i]-c[i];if(e_>.0015||e_<-.0015)m=1;c[i]+=e_*k}if(!m&&!h.dirty)continue;h.dirty=0;const b=h.base||ZB,ax=h.ax,B=r.B;
  for(let f=0;f<4;f++){const n='imrp'[f],sp=(1.4-f)*.16*(c[12]-b[12]);for(let j=0;j<3;j++){const o=B[FN[q][f][j]];o.quaternion.setFromAxisAngle(ax.z[f],-ch*(c[f*3+j]-b[f*3+j]));if(!j)o.quaternion.premultiply(q4.setFromAxisAngle(ax.u,-ch*sp))}}
  B[FN[q][4][0]].quaternion.setFromAxisAngle(ax.d,ch*(c[13]-b[13])).multiply(q4.setFromAxisAngle(ax.a,c[14]-b[14]));B[FN[q][4][1]].quaternion.setFromAxisAngle(ax.f,c[15]-b[15]);B[FN[q][4][2]].quaternion.setFromAxisAngle(ax.f,c[16]-b[16])}}
const ZB=new Float32Array(HN),FN=['R','L'].map(s=>[...'imrpt'].map(f=>[1,2,3].map(k=>f+k+s)));
/** Reparte la pronacion: el gemelo del antebrazo sigue el giro axial de la mano (tambien en trapo) */
const fa_=V();export function twistForearm(r){if(!r.hand)return;for(let q=0;q<2;q++){const s=SIDES[q],o=r.B['ha'+s].quaternion;fa_.copy(r.J['ha'+s]).sub(r.J['la'+s]).normalize();r.B['fw'+s].quaternion.setFromAxisAngle(fa_,twistAng(o,fa_)*.78)}}
const back=V(0,0,-1),fwd=V(0,0,1),up=V(0,1,0),SIDES=['R','L'],
 SB={R:{sh:'shR',ua:'uaR',la:'laR',ha:'haR',ul:'ulR',ll:'llR',ft:'ftR',g:-1},L:{sh:'shL',ua:'uaL',la:'laL',ha:'haL',ul:'ulL',ll:'llL',ft:'ftL',g:1}};
const P=new Float32Array(N),gv=(o,v)=>v.set(P[o],P[o+1],P[o+2]),ge=(o,q)=>q.setFromEuler(e.set(P[o],P[o+1],P[o+2]));
const twistAng=(q,ax)=>wrap(2*atan2(q.x*ax.x+q.y*ax.y+q.z*ax.z,q.w));
const O_=OFF,FT={toe:.135,heel:.055};
// altura minima del tobillo para que la suela no atraviese el suelo, segun el cabeceo del pie
const soleY=(p,k)=>p>0?FT.toe*sin(min(p,1.57))+k*cos(p):FT.heel*sin(-p)+k*cos(p);
// plano natural del codo segun donde esta la mano (espacio del pecho, x hacia fuera, en largos de brazo). Cuadratica ajustada a 2752 posturas de captura real: error mediano 12 grados
const EK=[.419,-.235,.573,.242,-.239,.201,-.249,.392,.188,-.159,-.428,-.215,-.01,-.411,-.204,.484,-.093,-.338,.228,.309,-.394,-.533,.676,.314,.665,-.002,.141,-.274,-.011,.283];
function elbowPole(x,y,z,o){x=cl(x,-.86,.99);y=cl(y,-1,.95);z=cl(z,-.4,1);const f=i=>EK[i]+EK[i+1]*x+EK[i+2]*y+EK[i+3]*z+EK[i+4]*x*x+EK[i+5]*y*y+EK[i+6]*z*z+EK[i+7]*x*y+EK[i+8]*x*z+EK[i+9]*y*z;return o.set(f(0),f(10),f(20))}
function applyPoseRaw(r,p,A){P.set(p);const on=A.on?1:0,st=r.st;
 let up1=1;{// ---- torso
  const c=cos(P[O_.hipR])*cos(P[O_.hipR+2]);up1=on*ss(.3,.75,c);const H=O_.hipR,S=O_.spR,C=O_.chR;
  if(on&&A.torso){const k=A.torso,L=LIMITS;
   {const a=P[S+1]+P[C+1],b=soft(a,L.twist,.3);P[H+1]+=(a-b)*k*up1;const s1=b*.42,s2=b*.58;P[S+1]+=(s1-P[S+1])*k;P[C+1]+=(s2-P[C+1])*k}
   {const a=P[S]+P[C],b=a>0?soft(a,L.flexF,.35):soft(a,L.flexB,.25);const s1=(P[S]+b*.5)*.5+(b-a)*.5*.5,s2=b-s1;P[H]+=(a-b)*.5*k*up1;P[S]+=(s1-P[S])*k;P[C]+=(s2-P[C])*k}
   {const a=P[S+2]+P[C+2],b=soft(a,L.side,.2);P[S+2]+=(b*.5-P[S+2])*k;P[C+2]+=(b*.5-P[C+2])*k}}
  if(on&&A.head){const d=O_.hdR,L=LIMITS;P[d+1]=soft(P[d+1],L.headY,.35);P[d]=P[d]>0?soft(P[d],L.headF,.3):soft(P[d],L.headB,.3);P[d+2]=soft(P[d+2],L.headZ,.2)}
  if(on&&A.pelvis){// la pelvis cae hacia la pierna libre y la columna lo compensa
   const f=cl((P[O_.fL+1]-P[O_.fR+1])/.14,-1,1)*up1*A.pelvis;P[H+2]-=f*.065;P[S+2]+=f*.05}}
 const H=r.B.hips,W0=WP.hips;H.position.copy(r.J.hips).add(gv(O_.hip,t[13]));fk(r,'hips',ge(O_.hipR,q1));fk(r,'spine',ge(O_.spR,q1));fk(r,'chest',ge(O_.chR,q1));
 // ---- pies: suela, puntera
 for(let i=0;i<2;i++){const s=SIDES[i],a=O_['a'+s],F=h[i];gv(O_['f'+s],F);const k=r.J[SB[s].ft].y,pi=P[a],yw=P[a+1];let y=F.y+k;
  if(on&&A.foot&&up1>0){const c=A.foot*up1,need=soleY(pi,k);if(need>y)y+=(need-y)*c;
   if(pi>0){const g=c*ss(.1,.0,F.y),f=(FT.toe*(1-cos(pi))+k*sin(pi))*g;F.x+=sin(yw)*f;F.z+=cos(yw)*f}}F.y=y}
 if(up1>0){// ---- apoyo: el centro de masa busca el poligono de apoyo y la pelvis baja si una pierna plantada no llega
  const wr=ss(.16,.02,P[O_.fR+1]),wl=ss(.16,.02,P[O_.fL+1]),ws=wr+wl;let dx=0,dz=0,dy=0;
  if(ws>.01&&A.com){const cx=W0.x*.55+WP.chest.x*.45,cz=W0.z*.55+WP.chest.z*.45,k=wl/ws,sx=h[0].x+(h[1].x-h[0].x)*k,sz=h[0].z+.03+(h[1].z-h[0].z)*k,hx=.09+abs(h[1].x-h[0].x)*.5*min(1,2*min(wr,wl)),hz=.15+abs(h[1].z-h[0].z)*.5*min(1,2*min(wr,wl)),ex=cx-sx,ez=cz-sz,g=A.com*up1*min(1,ws);
   dx=-soft(sign(ex)*max(0,abs(ex)-hx),.12,.1)*g;dz=-soft(sign(ez)*max(0,abs(ez)-hz),.14,.1)*g}
  if(A.foot)for(let i=0;i<2;i++){const s=SIDES[i],b=SB[s];fk(r,b.ul);const hj=WP[b.ul],l=r.L['le'+s],R=(l[0]+l[1])*.985,ax=h[i].x-hj.x-dx,az=h[i].z-hj.z-dz,q=R*R-ax*ax-az*az,top=h[i].y+(q>0?sqrt(q):0),dd=(hj.y-top)*(i?wl:wr);if(dd>dy)dy=dd}
  dy=soft(dy,.12,.08)*up1*A.foot;
  if(dx||dy||dz){H.position.x+=dx;H.position.y-=dy;H.position.z+=dz;fk(r,'hips');fk(r,'spine');fk(r,'chest')}}
 // ---- mirada
 if(on&&st.lw>.001){const k=st.lw*A.look,d=O_.hdR;P[d]+=(st.lp-P[d])*k;P[d+1]+=(st.ly-P[d+1])*k;P[d+2]*=1-k*.6}
 ge(O_.hdR,q2);q1.identity().slerp(q2,.4);fk(r,'neck',q1);q1.identity().slerp(q2,.6);fk(r,'head',q1);
 const ci=q5.copy(WQ.chest).invert();
 for(let i=0;i<2;i++){const s=SIDES[i],b=SB[s],g=b.g,hand=gv(O_['h'+s],h[2]),pole=gv(O_['e'+s],h[3]),l=r.L['ar'+s],LL=l[0]+l[1];
  q1.identity();fk(r,b.sh,q1);fk(r,b.ua);
  if(on){const S=WP[b.ua];
   // ritmo escapulo-humeral: a partir de ~35 grados de elevacion la clavicula aporta 1/3; se adelanta al alcanzar y cede atras al armar el golpe
   mid(S,hand,h[4].copy(pole),l[0],l[1],0,h[5],h[6]);const d=h[7].copy(h[5]).sub(S).applyQuaternion(ci).divideScalar(l[0]),el=acos(cl(-d.y,-1,1)),D=h[8].copy(hand).sub(S).length()/LL,ov=ss(.86,1.12,D);
   const n=h[9].copy(hand).sub(S).applyQuaternion(ci).divideScalar(LL*max(D,.01)),ra=(cl((el-.6)*.31,0,.58)+ov*max(0,n.y)*.2-ov*max(0,-n.y)*.08+st.brS*.02)*A.clav,pr=cl(d.z*.24+ov*n.z*.3-max(0,-n.x*g)*-.12,-.32,.46)*A.clav;
   fk(r,b.sh,q1.setFromEuler(e.set(-ra*.25,-g*pr,g*ra)));fk(r,b.ua)}
  else{const dy=hand.y-WP[b.ua].y,dz=hand.z-WP[b.ua].z;fk(r,b.sh,q1.setFromEuler(e.set(0,-g*cl(dz*.45,-.3,.4),g*cl(dy*.6,-.1,.5))));fk(r,b.ua)}
  const S=WP[b.ua];
  // a dos manos: si las dos manos comparten arma, la izquierda cierra el puno sobre el mango de verdad (no solo la muneca cerca)
  let tw2=0;if(i&&on&&r.twoOK){const a=O_.hR,d=O_.dR,l=O_.dL,dx=P[a+3*0]-hand.x,dy=P[a+1]-hand.y,dz=P[a+2]-hand.z,q=hypot(dx,dy,dz),n1=hypot(P[d],P[d+1],P[d+2]),n2=hypot(P[l],P[l+1],P[l+2]);if(q<.3&&n1>.1&&n2>.1){tw2=ss(.3,.2,q)*ss(.9,.97,(P[d]*P[l]+P[d+1]*P[l+1]+P[d+2]*P[l+2])/(n1*n2));
   if(tw2>0&&st.aL.q){const W=t[8].copy(r.weaponR.position).applyQuaternion(WQ.haR).add(WP.haR),z=t[9].set(0,0,1).applyQuaternion(r.weaponR.quaternion).applyQuaternion(WQ.haR);W.addScaledVector(z,-.118).sub(h[7].copy(r.weaponL.position).applyQuaternion(st.aL.q));hand.lerp(W,tw2);P[l]+=(z.x*n2-P[l])*tw2;P[l+1]+=(z.y*n2-P[l+1])*tw2;P[l+2]+=(z.z*n2-P[l+2])*tw2}}r.two=tw2}
  if(on&&r.ext&&r.ext[s]>.001&&!tw2){// golpe: la mano viaja con el tronco que se lanza y el brazo se extiende (los arcos estan escritos para un tronco erguido)
   const D=h[7].copy(WP.chest).sub(r.J.chest);D.y=0;D.z=max(D.z,0)+.12;D.normalize();const q=h[8].copy(hand).sub(S),B=q.dot(D),R2=LL*.84,C=q.lengthSq()-R2*R2;if(C<0){const x=(-B+sqrt(B*B-C))*r.ext[s];hand.addScaledVector(D,min(x,.55))}}
  let a0=0;const ar=i?st.aL:st.aR;if(on&&A.elbow){// el codo parte de su plano natural (sin saltos: gira a velocidad limitada) y el solucionador lo aparta hacia el del clip o hacia lo que pida la muneca
   const u=h[4].copy(hand).sub(S).applyQuaternion(ci).divideScalar(LL),nn=elbowPole(u.x*g,u.y,u.z,h[5]);nn.x*=g;nn.applyQuaternion(WQ.chest);const n=h[6].copy(hand).sub(S);if(n.lengthSq()>1e-5){n.normalize();
    nn.addScaledVector(n,-nn.dot(n));pole.addScaledVector(n,-pole.dot(n));if(pole.lengthSq()>1e-5)pole.normalize();const ln=nn.length();nn.addScaledVector(pole,1-ss(.08,.35,ln));if(nn.lengthSq()<1e-6)nn.copy(pole);nn.normalize();
    if(st.dt>=0&&ar.on){const pv=h[10].copy(ar.n).applyQuaternion(WQ.chest);pv.addScaledVector(n,-pv.dot(n));if(pv.lengthSq()>.01){pv.normalize();const d=atan2(h[7].crossVectors(pv,nn).dot(n),pv.dot(nn)),m=16*st.dt;if(abs(d)>m)nn.copy(pv).applyAxisAngle(n,sign(d)*m)}}ar.n.copy(nn).applyQuaternion(ci);
    if(pole.lengthSq()>1e-5){let a=atan2(h[7].crossVectors(nn,pole).dot(n),nn.dot(pole));if(abs(a)>2.3&&st.dt>=0&&a*ar.a<0)a-=sign(a)*2*PI;a0=soft(a,1.35,.5);ar.a=a0;if(A.elbow<1)a0+=(a-a0)*(1-A.elbow)}
    if(A.wrist)pole.copy(nn);else pole.copy(nn).applyAxisAngle(n,a0)}}
  limb(r,b.ua,b.la,b.ha,hand,pole,l,back,on?.02:0);
  const dv=gv(O_['d'+s],h[8]),sock=s==='R'?r.weaponR:r.weaponL,fa=h[9].copy(r.J[b.ha]).sub(r.J[b.la]).normalize(),ux=h[11].set(-g*fa.y,g*fa.x,0).normalize();let has=dv.lengthSq()>1e-4,shd=0;
  if(!on||!A.wrist){// solo IK: la mano obedece al arma
   fk(r,b.ha,q1.identity());if(has){dv.normalize();const cur=h[10].copy(fa).applyQuaternion(WQ[b.la]);basis(fwd,fa,qh[2]).invert();setW(r,b.ha,basis(dv,cur,qh[3]).multiply(qh[2]))}sock.quaternion.identity()}
  else{const F=qh[4].copy(WQ[b.la]),Fi=qh[5].copy(F).invert(),al=r.grip[s]+(r.grip.R-r.grip[s])*tw2,hp=r.hand?.[s];
   if(!has&&i){gv(O_.sN,t[8]);if(t[8].lengthSq()>1e-4){dv.crossVectors(t[9].copy(fa).applyQuaternion(F),t[8].normalize());if(dv.lengthSq()>.05){has=true;shd=1}}}// asa del escudo: el puno se cierra en su plano
   wristLimits(i?max(r.grip.sL,.3*tw2):r.grip.sR);w0[0]=has?0:-.35;w0[1]=hp?hp.c[17]:.05;w0[2]=has?0:.08;w0[3]=0;w0[4]=a0*.9;wlo[4]=min(-1.5,a0-.01);whi[4]=max(1.5,a0+.01);if(shd){wlo[4]=a0-.3;whi[4]=a0+.3}else if(!A.elbow){wlo[4]=-.01;whi[4]=.01}
   const cold=st.dt<0||!ar.on;ar.on=1;if(cold)wx.set(w0);else wx.set(ar.x);
   if(r.hint){const H=r.hint[s];if(H&&H[2]>.01){const k=H[2];w0[0]+=(H[0]-w0[0])*k;w0[4]+=(H[1]-w0[4])*k;wL[0]+=.10*k;wL[4]+=.10*k;if(k>.35){wx[0]=w0[0];wx[4]=w0[4]}}}// camino planificado (tools/wrist_bake.mjs)
   if(ar.rec){ar.rec.a0=a0;ar.rec.lo=wlo[4];ar.rec.hi=whi[4];ar.rec.al=al;ar.rec.has=has&&!shd}
wx[4]=cl(wx[4],wlo[4],whi[4]);
   if(has){dv.normalize();const T=t[8].copy(dv).applyQuaternion(Fi),n=t[9].copy(hand).sub(S);if(n.lengthSq()<1e-6)n.set(0,-1,0);n.normalize().applyQuaternion(Fi);WT[0]=T.dot(fa);WT[1]=T.dot(ux);WT[2]=T.z;WN3[0]=n.dot(fa);WN3[1]=n.dot(ux);WN3[2]=n.z;if(ar.rec){ar.rec.T=WT.slice();ar.rec.N=WN3.slice()}wristIter(g,al,cold?14:r.hint?6:4)}
   else{wx.set(w0);if(wx[4]<wlo[4])wx[4]=wlo[4];if(wx[4]>whi[4])wx[4]=whi[4]}
   if(!cold)for(let q=0;q<5;q++){const m=WRIST.rate[q]*st.dt,v=ar.v||(ar.v=new Float64Array(5)),d=cl(wx[q]-ar.x[q],-m,m);wx[q]=ar.x[q]+d}
   ar.x.set(wx);
   if(abs(wx[4])>1e-3){const n=t[9].copy(hand).sub(S).normalize();pole.applyAxisAngle(n,wx[4]);limb(r,b.ua,b.la,b.ha,hand,pole,l,back,.02);F.copy(WQ[b.la])}
   const HQ=F.clone?qh[0].copy(F).multiply(handQuat(wx,g,fa,ux,qh[1])):0;
   setW(r,b.la,qh[2].copy(F).multiply(q4.setFromAxisAngle(fa,-g*wx[0]*.4)));fk(r,b.ha,q1.identity());setW(r,b.ha,HQ);if(i)(ar.q||(ar.q=Q())).copy(HQ);
   sock.quaternion.setFromAxisAngle(ux,g*(al+wx[3]));if(has)ar.err=acos(cl(t[8].set(0,0,1).applyQuaternion(sock.quaternion).applyQuaternion(HQ).dot(dv),-1,1));else ar.err=0}
  // ---- pierna
  const F=h[i],a=O_['a'+s],kp=gv(O_['k'+s],h[3]),ll=r.L['le'+s];let pi=P[a];const yw=P[a+1];
  if(on&&A.knee&&up1>0){const m=hypot(kp.x,kp.z);if(m>1e-3){const w=wrap(atan2(kp.x,kp.z)-yw),n=yw+soft(w,.55,.3),gk=A.knee*up1*ss(1.35,.9,abs(pi));kp.x+=(sin(n)*m-kp.x)*gk;kp.z+=(cos(n)*m-kp.z)*gk}}
  if(on&&A.knee){// bisagra: la rodilla se dobla en el plano sagital del muslo tambien con la pierna recogida atras u horizontal
   fk(r,b.ul);const m=hypot(kp.x,kp.z),l1=hypot(m,kp.y)||1,kk=ss(.75,.45,abs(kp.y)/l1)*A.knee,n=h[5].copy(F).sub(WP[b.ul]).normalize(),fx=kp.x/(m||1),fz=kp.z/(m||1);kp.divideScalar(l1);kp.lerp(h[6].set(fz,0,-fx).cross(n).negate(),kk)}
  h[4].copy(kp);limb(r,b.ul,b.ll,b.ft,F,kp,ll,fwd,0);
  if(on&&A.foot){// tobillo: si la tibia se inclina mas de lo que cede, se despega el talon; en el aire no se estira de mas
   const sh=h[5].copy(WP[b.ll]);fk(r,b.ft,q1.identity());sh.sub(WP[b.ft]).normalize();const cp=cos(pi),an=acos(cl(sin(yw)*cp*sh.x-sin(pi)*sh.y+cos(yw)*cp*sh.z,-1,1)),ds=PI/2-an;let x=ds-LIMITS.dorsi*.8;
   if(x>0){x=min(x,.9)*A.foot*up1;const k=r.J[b.ft].y,y0=soleY(pi,k),np=pi+x*.9;if(F.y<soleY(np,k)+.02&&pi>-.1){const g=ss(.12,.02,F.y-y0),f=(FT.toe*(cos(max(0,pi))-cos(np))+k*(sin(np)-sin(max(0,pi))))*g;F.x+=sin(yw)*f;F.z+=cos(yw)*f;F.y+=(max(F.y,soleY(np,k))-F.y)*up1;pi=np;limb(r,b.ul,b.ll,b.ft,F,h[4],ll,fwd,0)}}
   else if(-ds>LIMITS.plantar)pi-=(-ds-LIMITS.plantar)*.8*A.foot}
  e.set(pi,yw,0,'YXZ');setW(r,b.ft,q2.setFromEuler(e));e.order='XYZ'}
 const n=gv(O_.sN,h[2]);if(n.lengthSq()>1e-4){n.normalize();const x=h[3].crossVectors(up,n);if(x.lengthSq()<1e-4)x.set(1,0,0);x.normalize();const y=h[4].crossVectors(n,x);r.shield.quaternion.copy(q3.copy(WQ.laL).invert().multiply(q2.setFromRotationMatrix(m4.makeBasis(x,y,n))))}
}
export function applyPose(r,p){applyPoseRaw(r,p,r.anat);r.st.dt=-1;twistForearm(r)}
// ---- PARTE DINAMICA (la llama Animator): inercia, respiracion, mirada y pies bloqueados. Modifica p.
// canales con muelle: [canal, componentes, cantidad]
const SPR=[['chR',3,.2],['hL',3,.1],['hR',3,.05],['eR',3,.35],['eL',3,.35]],WN=17,ZT=.55;
export function anatDynamics(r,p,dt){const A=r.anat,st=r.st;if(!A.on)return;const root=r.root,S=r.scale,ry=root.rotation.y,cy=cos(ry),sy=sin(ry),rx=root.position.x,rz=root.position.z;
 const jump=hypot(rx-st.rx,rz-st.rz)>1.2||!st.init||dt>.12;let sub=dt>1e-5;
 if(jump){st.init=1;st.vx=st.vz=st.fx=st.fz=0}else if(sub){const k=1-exp(-dt*30),k2=1-exp(-dt*7);st.vx+=((rx-st.rx)/dt-st.vx)*k;st.vz+=((rz-st.rz)/dt-st.vz)*k;st.fx+=(st.vx-st.fx)*k2;st.fz+=(st.vz-st.fz)*k2}
 st.dt=jump?-1:dt;
 // respiracion
 if(A.breath){st.br+=dt*(1.7+2.8*r.exert);const b=sin(st.br)+.25*sin(2*st.br+.6);st.brS=b*(.5+.9*r.exert)*A.breath;p[O_.chR]-=st.brS*.014;p[O_.hdR]+=st.brS*.009;p[O_.hR+1]+=st.brS*.004;p[O_.hL+1]+=st.brS*.004}else st.brS=0;
 // muelles: el valor sigue al objetivo con retraso y rebote; se mezcla una parte
 {const s=st.s,v=st.v,ns=dt>.018?2:1,hh=min(dt,.05)/ns;let j=0;
  // cabeza: conserva su orientacion cuando gira el tronco (inercia y reflejo de la mirada)
  for(let a=0;a<2;a++,j++){const x=p[O_.hipR+a]+p[O_.spR+a]+p[O_.chR+a];if(jump){s[j]=x;v[j]=0}else if(sub)for(let i=0;i<ns;i++){v[j]+=((x-s[j])*WN*WN*1.3-2*.75*WN*1.14*v[j])*hh;s[j]+=v[j]*hh}p[O_.hdR+a]+=cl((s[j]-x)*.45,-.4,.4)*A.spring}
  for(let c=0;c<SPR.length;c++){const o=O_[SPR[c][0]],m=SPR[c][2]*A.spring;for(let a=0;a<3;a++,j++){const x=p[o+a];if(jump){s[j]=x;v[j]=0}else if(sub)for(let i=0;i<ns;i++){v[j]+=((x-s[j])*WN*WN-2*ZT*WN*v[j])*hh;s[j]+=v[j]*hh}p[o+a]=x+(s[j]-x)*m}}
  if(A.spring){// el tronco se rezaga al acelerar o frenar
   const ax=cl(st.vx-st.fx,-6,6),az=cl(st.vz-st.fz,-6,6),lx=(ax*cy-az*sy)*.014*A.spring,lz=(ax*sy+az*cy)*.014*A.spring;p[O_.chR]-=lz;p[O_.spR]-=lz*.5;p[O_.chR+2]+=lx;p[O_.spR+2]+=lx*.5;p[O_.hdR]+=lz;p[O_.hdR+2]-=lx}}
 // mirada
 if(r.lookAt&&A.look){const dx=r.lookAt.x-rx,dz=r.lookAt.z-rz,mx=dx*cy-dz*sy,mz=dx*sy+dz*cy,d=hypot(dx,dz),ty=p[O_.hipR+1]+p[O_.spR+1]+p[O_.chR+1],tp=p[O_.hipR]+p[O_.spR]+p[O_.chR],yw=wrap(atan2(mx,mz)-ty),hy=root.position.y+1.68*S,ok=abs(yw)<2.1&&d>.3&&abs(p[O_.hipR])<.9;
  const k=1-exp(-dt*9);st.lw+=((ok?.85:0)-st.lw)*k;if(ok){const pt=cl(atan2(hy-r.lookAt.y,d)-tp,-.9,.7);if(jump||st.lw<.02){st.ly=yw;st.lp=pt}st.ly+=(cl(yw,-1.25,1.25)-st.ly)*k;st.lp+=(pt-st.lp)*k}}else if(st.lw>0)st.lw*=exp(-dt*9);
 // pies
 if(A.lock){let hx=0,hz=0;for(let i=0;i<2;i++){const s=SIDES[i],f=st[s],o=O_['f'+s],a=O_['a'+s],k=r.J[SB[s].ft].y,x=p[o],y=p[o+1],z=p[o+2],wx=rx+(cy*x+sy*z)*S,wz=rz+(cy*z-sy*x)*S,wr=ry+p[a+1];
   if(jump||hypot(wx-f.px,wz-f.pz)>1.5){f.lk=f.cool=0;f.ox=f.oz=f.or=f.li=0}else if(sub){
    const ws=hypot(wx-f.px,wz-f.pz)/dt,ms=hypot(x-f.mx,z-f.mz)*S/dt,con=y+k-soleY(p[a],k)<.03;
    // paso automatico: un pie que cambia de sitio a ras de suelo se levanta en arco
    const li=con?cl((min(ws,ms)-.45)*.034,0,.075):0;f.li+=(li-f.li)*(1-exp(-dt*(li>f.li?70:16)));
    if(f.lk){f.ox=f.lx-wx;f.oz=f.lz-wz;f.or=wrap(f.lr-wr);const d=hypot(f.ox,f.oz);if(!con||d>.24*S||abs(f.or)>.65||ws>4.5){f.lk=0;f.cool=con&&ws<4.5?1:0}}
    else{const q=exp(-dt*(ws>4.5?30:15));f.ox*=q;f.oz*=q;f.or*=q;if(f.cool&&hypot(f.ox,f.oz)<.025*S&&abs(f.or)<.06)f.cool=0;if(con&&!f.cool&&ws<2&&f.li<.045){f.lk=1;f.lx=wx+f.ox;f.lz=wz+f.oz;f.lr=wr+f.or}}}
   f.px=wx;f.pz=wz;f.mx=x;f.mz=z;const ox=(cy*f.ox-sy*f.oz)/S*A.lock,oz=(sy*f.ox+cy*f.oz)/S*A.lock;p[o]+=ox;p[o+2]+=oz;p[a+1]+=f.or*A.lock;p[o+1]+=(f.li+(f.cool?min(.06,hypot(ox,oz)*.45+abs(f.or)*.09):0))*A.lock;hx+=ox;hz+=oz}
  p[O_.hip]+=hx*.2;p[O_.hip+2]+=hz*.2}
 st.rx=rx;st.rz=rz;st.ry=ry}
// ---- CLIPS: {dur,loop,mask:'full'|'upper',keys:[{t,ease?,...canales}],events:[{t,name}]}. t en segundos. Canales omitidos: heredan de la clave anterior (la 1a, de base).
export const EASE={lin:x=>x,in:x=>x*x*x,out:x=>1-(1-x)**3,io:x=>x*x*(3-2*x),snap:x=>1-(1-x)**5,back:x=>1+2.7*(x-1)**3+1.7*(x-1)**2};
export function compileClip(c,base=NEUTRAL){if(c.dense)return c;let prev=base;const K=c.keys.map(k=>{const v=toVec(k,prev);prev=v;return{t:k.t,v,e:EASE[k.ease||'io']}});return{...c,K}}
export function sampleClip(c,t,out){if(c.dense){const D=c.dense,x=cl(t/c.dur,0,1)*(c.nf-1),i=min(c.nf-2,Math.floor(x)),u=x-i,a=i*N;for(let j=0;j<N;j++)out[j]=D[a+j]+(D[a+N+j]-D[a+j])*u;return out}const K=c.K,n=K.length;if(t<=K[0].t){out.set(K[0].v);return out}if(t>=K[n-1].t){out.set(K[n-1].v);return out}
 let i=0;while(t>K[i+1].t)i++;const a=K[i],b=K[i+1],u=b.e((t-a.t)/(b.t-a.t)),p0=K[Math.max(0,i-1)].v,p3=K[Math.min(n-1,i+2)].v,u2=u*u,u3=u2*u;
 // Catmull-Rom suave (tension .5) => arcos en manos y arma
 for(let j=0;j<N;j++){const A=a.v[j],C=b.v[j],m0=(C-p0[j])*.35,m1=(p3[j]-A)*.35;out[j]=(2*u3-3*u2+1)*A+(u3-2*u2+u)*m0+(-2*u3+3*u2)*C+(u3-u2)*m1}return out}
const upSet=new Uint8Array(N);for(const k of UPPER)for(let i=0;i<CH[k];i++)upSet[OFF[k]+i]=1;
export class Animator{
 // base(out,dt): funcion que escribe la locomocion en out. clips: {nombre:clip}
 constructor(rig,clips,base){this.rig=rig;this.base=base;this.clips={};for(const k in clips)this.clips[k]=compileClip(clips[k]);this.cur=null;this.w=0;this.fadeOut=0;this.A=new Float32Array(N);this.S=new Float32Array(N);this.O=Float32Array.from(NEUTRAL);this.F=Float32Array.from(NEUTRAL);this.fT=1;this.fD=1;this.onEvent=null;this.additive=null;this.W=new Float32Array(N)}
 play(name,{fade=.08,speed=1,out=.18,hold=false}={}){const c=this.clips[name];if(!c)throw Error('clip '+name);this.F.set(this.O);this.fT=0;this.fD=Math.max(fade,1e-3);this.cur=c;this.name=name;this.t=0;this.speed=speed;this.out=out;this.hold=hold;this.done=false;return c.dur/speed}
 stop(fade=.18){if(!this.cur)return;this.F.set(this.O);this.fT=0;this.fD=fade;this.cur=null;this.name=null}
 get playing(){return this.cur?this.name:null}
 update(dt){const{A,S,O}=this;this.base(A,dt);
  if(this.cur){const c=this.cur,pt=this.t;this.t+=dt*this.speed;if(c.events)for(const ev of c.events)if(ev.t>=pt&&ev.t<this.t&&this.onEvent)this.onEvent(ev.name,ev);
   if(this.cur===c){if(c.loop)this.t%=c.dur;sampleClip(c,this.t,S);if(c.mask==='upper'){for(let j=0;j<N;j++)if(upSet[j])A[j]=S[j]}else A.set(S);if(!c.loop&&this.t>=c.dur){this.done=true;if(!this.hold)this.stop(this.out)}}}
  if(this.fT<1){this.fT=Math.min(1,this.fT+dt/this.fD);const u=EASE.io(this.fT);for(let j=0;j<N;j++)O[j]=this.F[j]+(A[j]-this.F[j])*u}else O.set(A);
  const W=this.W;W.set(O);if(this.additive)this.additive(W,dt);anatDynamics(this.rig,W,dt);this.hint();applyPose(this.rig,W)}
 /** clip.wrist={dt,R:[pron,giroCodo,...],L} -> preferencia de muneca y codo en este instante */
 hint(){const c=this.cur,H=this.rig.hint,w=c&&c.wrist;if(!w){if(H)H.R[2]=H.L[2]=0;return}const h=H||(this.rig.hint={R:[0,0,0],L:[0,0,0]}),k=EASE.io(this.fT);for(let q=0;q<2;q++){const a=w[SIDES[q]],o=h[SIDES[q]];if(!a){o[2]=0;continue}const n=a.length/2-1,x=cl(this.t/w.dt,0,n),i=min(n-1,Math.floor(x)),u=x-i;o[0]=a[i*2]+(a[i*2+2]-a[i*2])*u;o[1]=a[i*2+1]+(a[i*2+3]-a[i*2+1])*u;o[2]=k}}
}
// Locomocion por defecto: state={vx,vz} velocidad en espacio LOCAL del personaje (m/s, escala 1). Ajustable por personaje.
export function makeLocomotion(state,{idle=NEUTRAL,stride=.62,lift=.16,crouch=.06,bob=.035,lean=.05,arm=.14,width=1}={}){let ph=0,w=0,tt=0;
 return(o,dt)=>{o.set(idle);tt+=dt;const s=Math.hypot(state.vx,state.vz);w+=(Math.min(1,s/1.2)-w)*(1-Math.exp(-dt*12));const st=stride*Math.min(1,.45+s/7);ph+=dt*s/(st*2)*Math.PI*2*.9;const dx=s>.01?state.vx/s:0,dz=s>.01?state.vz/s:1;
  const br=Math.sin(tt*1.9);o[OFF.hip+1]+=-crouch*w+Math.abs(Math.cos(ph))*bob*w+br*.006*(1-w);o[OFF.chR]+=br*.018*(1-w);o[OFF.hR+1]+=br*.008;o[OFF.hL+1]+=br*.008;
  o[OFF.hipR]+=dz*lean*Math.min(s,6)*w*.5;o[OFF.hipR+2]-=dx*lean*Math.min(s,6)*w*.4;o[OFF.hipR+1]+=Math.sin(ph)*.12*w*dz;o[OFF.chR+1]-=Math.sin(ph)*.2*w*dz;
  for(const[k,a,p]of[['fR','aR',ph],['fL','aL',ph+Math.PI]]){const c=Math.cos(p),sn=Math.sin(p),i=OFF[k],rx=o[i],rz=o[i+2];o[i]=rx*(1-w)+w*(rx*.75*width+dx*c*st*.8);o[i+2]=rz*(1-w)+w*(dz*c*st*.8);o[i+1]+=Math.max(0,-sn)*lift*w*(.6+s*.12);o[OFF[a]]+=(Math.max(0,-sn)*.7-Math.max(0,c)*.25*Math.max(0,sn+.3))*w*Math.sign(dz||1);o[OFF[a]+1]*=1-w}
  o[OFF.hR+2]-=Math.cos(ph)*arm*w*dz;o[OFF.hL+2]+=Math.cos(ph)*arm*w*dz;}}
// ==== CAPTURA REAL ==== (CMU, ver tools/mocap.py). MOCAP.clips: tajos, reveses, estocadas, mazazo, lanzar, conjurar, arco, golpes, tropiezo, caida, levantarse, guardias. MOCAP.cycles: ciclos de 32 fases.
export{MOCAP};export const MOCAP_CLIPS=Object.keys(MOCAP.clips);
const unpacked=new Map();function unpack(c){let o=unpacked.get(c);if(o)return o;const b=atob(c.q),n=c.n;o=new Float32Array(n*N);for(let j=0;j<N;j++){const k=(c.hi[j]-c.lo[j])/65535;for(let i=0;i<n;i++){const a=(j*n+i)*2;o[i*N+j]=c.lo[j]+(b.charCodeAt(a)|b.charCodeAt(a+1)<<8)*k}}unpacked.set(c,o);return o}
function catm(D,n,x,j,loop){const i=Math.floor(x),u=x-i,g=q=>D[(loop?((q%n)+n)%n:cl(q,0,n-1))*N+j],a=g(i-1),b=g(i),c=g(i+1),d=g(i+2);return b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(3*(b-c)+d-a)))}
/** Espejo izquierda-derecha de una pose (in situ) */
export function mirrorPose(p){for(const[a,b,n]of[['hR','hL',3],['dR','dL',3],['eR','eL',3],['fR','fL',3],['kR','kL',3],['aR','aL',2]])for(let i=0;i<n;i++){const x=O_[a]+i,y=O_[b]+i,s=(n===3?i===0:i===1)?-1:1,t=p[x];p[x]=p[y]*s;p[y]=t*s}p[O_.hip]*=-1;for(const k of['hipR','spR','chR','hdR']){p[O_[k]+1]*=-1;p[O_[k]+2]*=-1}p[O_.sN]*=-1;return p}
/** Clip de captura real listo para Animator/compileClip. opts:
 *  dur, hit, end: segundos del clip final (el tiempo real se deforma: preparacion legible y golpe rapido). speed: alternativa simple (x veces la captura).
 *  from,to: recorte en segundos de la captura. snap: rapidez extra en el impacto (2). mask:'upper' = solo tronco y brazos. mirror: zurdo.
 *  set:{canal:[..]} fija canales (sN, hL, eL, dL...). dL:true conserva la direccion de la mano izquierda (por defecto libre). twoHand:true pone la izquierda en la empunadura.
 *  gain: exagera el gesto (1). crouch: baja la cadera (m). blade: largo del arma, para que la punta no entre al suelo (.95). home: pose vector a la que vuelve al final (home, homeT s). events: extra. */
export function mocapClip(name,{dur,hit,end,speed=1,from=0,to,snap=2,mask,mirror,set,dL,twoHand,gain=1,crouch=0,blade=.95,home,homeT=.15,events,loop}={}){
 const c=MOCAP.clips[name];if(!c)throw Error('captura desconocida: '+name+' ('+MOCAP_CLIPS.join(', ')+')');const D=unpack(c),n=c.n,fps=(n-1)/c.dur;to=min(to??c.dur,c.dur);loop??=c.loop;const sh=c.hit!=null&&c.hit>from&&c.hit<to?c.hit:null;
 dur??=(to-from)/speed;const h1=sh==null?null:hit??((sh-from)/(to-from)*dur);
 const m=sh==null?0:snap*(to-from)/dur,her=(t,T,a,b,m0,m1)=>{const u=t/T,u2=u*u,u3=u2*u;return(2*u3-3*u2+1)*a+(u3-2*u2+u)*T*m0+(-2*u3+3*u2)*b+(u3-u2)*T*m1};
 const mA=sh==null?0:min(m,2.9*(sh-from)/h1,2.9*(to-sh)/(dur-h1)),src=t=>sh==null?from+(to-from)*t/dur:t<h1?her(t,h1,from,sh,.35*(sh-from)/h1,mA):her(t-h1,dur-h1,sh,to,mA,.25*(to-sh)/(dur-h1));
 const F=max(2,Math.ceil(dur*60)+1),out=new Float32Array(F*N),mean=new Float32Array(N);for(let j=0;j<N;j++){for(let i=0;i<n;i++)mean[j]+=D[i*N+j]/n}
 for(let f=0;f<F;f++){const p=out.subarray(f*N,f*N+N),x=src(dur*f/(F-1))*fps;for(let j=0;j<N;j++)p[j]=catm(D,n,x,j,false);
  if(gain!==1)for(const k of['hipR','spR','chR','hR','hL'])for(let i=0;i<3;i++){const j=O_[k]+i;p[j]=mean[j]+(p[j]-mean[j])*gain}
  p[O_.hip+1]-=crouch;if(mirror)mirrorPose(p);for(const k of['dR','dL']){const d=O_[k],y=p[O_[k==='dR'?'hR':'hL']+1]+p[d+1]*blade;if(y<.05)p[d+1]+=(.05-y)/blade}
  if(twoHand){const a=O_.hR,d=O_.dR,l=O_.hL,q=hypot(p[d],p[d+1],p[d+2])||1;for(let i=0;i<3;i++){p[l+i]=p[a+i]-p[d+i]/q*.14;p[O_.dL+i]=0}}else if(!dL)p[O_.dL]=p[O_.dL+1]=p[O_.dL+2]=0;
  if(set)for(const k in set)for(let i=0;i<CH[k];i++)p[O_[k]+i]=set[k][i];
  if(home){const u=ss(dur-homeT,dur,dur*f/(F-1));for(let j=0;j<N;j++)p[j]+=(home[j]-p[j])*u}}
 const ev=[];if(h1!=null)ev.push({t:h1,name:'hit'});if(!loop)ev.push({t:end??(h1!=null?h1+(dur-h1)*.45:dur*.85),name:'end'});if(events)ev.push(...events);ev.sort((a,b)=>a.t-b.t);
 return{dur,loop:!!loop,mask:mask||'full',events:ev,dense:out,nf:F}}
/** Locomocion con captura real: misma firma que makeLocomotion. state={vx,vz} local (m/s, escala 1).
 *  idle: pose de guardia (objeto vector) · arms:{run:{hR,dR,hL,dL..}} colocacion de brazos corriendo (sin ella se conserva la guardia) · armSwing: balanceo · free:true = brazos 100% capturados al moverse
 *  idleClip/idleGain: vida en reposo capturada (cambio de peso) · lean, crouch, width, bounce · yaw: giro maximo de cadera hacia la marcha · onStep(vel) en cada apoyo (tambien asignable: fn.onStep=)
 *  La zancada se escala con la velocidad: el pie apoyado retrocede exactamente a la velocidad de marcha (no patina). */
export function mocapLoco(state,{idle=NEUTRAL,arms,armSwing=.55,free=false,idleClip='idle_guardia',idleGain=.55,lean=1,crouch=.02,width=1,bounce=1,yaw=.8,onStep=null,gait=1}={}){
 const C=MOCAP.cycles,PHN=C.walk.n,cy={};for(const k in C){const D=unpack(C[k]),m=new Float32Array(N);for(let i=0;i<PHN;i++)for(let j=0;j<N;j++)m[j]+=D[i*N+j]/PHN;// vuelo de cada pie (0 apoyo .. 1 avanzando): da holgura sobre el suelo cuando se acelera el ciclo
  const ax=k==='side'?0:2,sg=k==='back'?-1:1,sl=[new Float32Array(PHN),new Float32Array(PHN)];for(let f=0;f<2;f++){const j=(f?O_.fL:O_.fR)+ax;for(let i=0;i<PHN;i++){let v=0;for(let q=-1;q<=1;q++)v+=(D[(i+q+1+PHN)%PHN*N+j]-D[(i+q-1+PHN)%PHN*N+j])*sg*PHN/2/3;sl[f][i]=ss(-.35,.9,v/C[k].L)}}
  cy[k]={D,m,sl,L:C[k].L,v:C[k].L/C[k].T}}
 let lfR=0,lfL=0;
 const ic=MOCAP.clips[idleClip],ID=unpack(ic),im=new Float32Array(N);for(let i=0;i<ic.n;i++)for(let j=0;j<N;j++)im[j]+=ID[i*N+j]/ic.n;
 const G=new Float32Array(N),M=new Float32Array(N),X=new Float32Array(N),IJ=[];for(const k of['hip','hipR','spR','chR','hdR','hR','hL'])for(let i=0;i<3;i++)IJ.push(O_[k]+i);
 const run=arms?.run||null,RK=run?Object.keys(run).filter(k=>k in O_):[];let ph=-1,w0f=0,tt=Math.random()*20,sx=0,sz=0,bw=0,bk=0,w=0,rn=0,seed=0;
 const add=(c,k,p,mir)=>{const D=c.D;let x=(p%1+(mir?.5:0))%1*PHN;const i=Math.floor(x)%PHN,u=x-Math.floor(x),a=i*N,b=(i+1)%PHN*N,s0=c.sl[mir?1:0],s1=c.sl[mir?0:1],i2=(i+1)%PHN;lfR+=k*(s0[i]+(s0[i2]-s0[i])*u);lfL+=k*(s1[i]+(s1[i2]-s1[i])*u);if(!mir){for(let j=0;j<N;j++){G[j]+=k*(D[a+j]+(D[b+j]-D[a+j])*u);M[j]+=k*c.m[j]}}else{for(let j=0;j<N;j++)X[j]=D[a+j]+(D[b+j]-D[a+j])*u;mirrorPose(X);for(let j=0;j<N;j++)G[j]+=k*X[j];X.set(c.m);mirrorPose(X);for(let j=0;j<N;j++)M[j]+=k*X[j]}};
 const fn=(o,dt)=>{tt+=dt;const k=1-exp(-dt*11);sx+=(state.vx-sx)*k;sz+=(state.vz-sz)*k;const s=hypot(sx,sz);const w0=w;w=ss(.05,.9,s);o.set(idle);const iw=(1-w)*idleGain;
  if(iw>.001){const x=(tt*(ic.n-1)/ic.dur)%(ic.n-1);for(let q=0;q<IJ.length;q++){const j=IJ[q];o[j]+=(catm(ID,ic.n-1,x,j,true)-im[j])*iw}}
  if(w<.002){ph=-1;w0f=0;return}
  if(ph<0){// arranque: entra en la fase cuyos pies se parecen a la guardia y con el pie de atras a punto de despegar (no hay tiron ni patinazo)
   const dx=sx/(s||1),dz=sz/(s||1),a=(idle[O_.fR]*dx+idle[O_.fR+2]*dz),b=(idle[O_.fL]*dx+idle[O_.fL+2]*dz),D=cy.walk.D;let m=1e9;for(let i=0;i<PHN;i++){const zr=D[i*N+O_.fR+2]*.8,zl=D[i*N+O_.fL+2]*.8,yr=D[i*N+O_.fR+1],yl=D[i*N+O_.fL+1],i2=(i+2)%PHN,back=a<b,up=(back?D[i2*N+O_.fR+1]-yr:D[i2*N+O_.fL+1]-yl),c=abs(zr-a)+abs(zl-b)+(back?yl:yr)*4+(back?yr:yl)*1.5-max(0,min(up,.03))*3;if(c<m){m=c;ph=i/PHN}}}
  w0f+=(w-w0f)*(w>w0f?1-exp(-dt*(26)):1);
  let al=atan2(sx,sz);const aa=abs(al);if(bk?aa<1.75:aa>2.05)bk=bk?0:1;if(w0<.05)bw=bk;else bw+=(bk-bw)*(1-exp(-dt*10));const ab=wrap(al+PI),dx=sx/s,dz=sz/s,side=abs(dx),vv=s/gait;
  const j1=ss(1.5,2.9,vv),r1=ss(2.9,3.9,vv),sw=ss(.55,1,side)*(1-ss(1.1,2.2,s)),f0=(1-bw)*(1-sw),b0=bw*(1-sw);
  const wW=f0*(1-j1),wJ=f0*j1*(1-r1),wR=f0*r1,L0=wW*cy.walk.L+wJ*cy.jog.L+wR*cy.run.L+b0*cy.back.L+sw*cy.side.L,v0=wW*cy.walk.v+wJ*cy.jog.v+wR*cy.run.v+b0*cy.back.v+sw*cy.side.v;
  let ks=cl(Math.pow(vv/v0,.6),.4,1.45)*(1-.22*side*(1-sw));let L=L0*ks*gait,fr=s/L;const fm=2.35;if(fr>fm){ks*=fr/fm;fr=fm}
  const p0=ph;ph=(ph+dt*fr)%1;if(fn.onStep&&((p0<.05&&ph>=.05)||(p0<.55&&ph>=.55)||(ph<p0&&p0<.05)))fn.onStep(s);
  G.fill(0);M.fill(0);lfR=lfL=0;if(wW>.001)add(cy.walk,wW,ph);if(wJ>.001)add(cy.jog,wJ,ph);if(wR>.001)add(cy.run,wR,ph);if(b0>.001)add(cy.back,b0,ph);
  // pies en ejes de marcha: a lo largo (escalado) y a lo ancho (sigue a la cadera)
  const hy=cl((bw>.5?ab:al),-1.35,1.35)*.62*(1-sw),hyc=cl(hy,-yaw,yaw),ch=cos(hyc),shh=sin(hyc),sg=1-2*bw;
  const g0=G[O_.fR],g1=G[O_.fR+2],g2=G[O_.fL],g3=G[O_.fL+2],yr=G[O_.fR+1],yl=G[O_.fL+1];let rx,rz,lx,lz;
  {const a=g1*ks*sg*gait,b=g3*ks*sg*gait,wd=width*(1+.25*side),ar=g0*wd,al2=g2*wd;rx=dx*a+ch*ar;rz=dz*a-shh*ar;lx=dx*b+ch*al2;lz=dz*b-shh*al2}
  if(sw>.001){const m=dx<0,f=1-sw>.001?1/(1-sw):0;rx*=f*(1-sw);const kk=ks*gait;add(cy.side,sw,ph,m);const D=m?-1:1;// el ciclo lateral ya contiene cruce de pies
   const srx=(G[O_.fR]-g0)*kk,srz=G[O_.fR+2]-g1,slx=(G[O_.fL]-g2)*kk,slz=G[O_.fL+2]-g3;rx+=srx*side;rz+=srz+srx*D*dz;lx+=slx*side;lz+=slz+slx*D*dz}
  const mx=(j,x)=>{o[j]+=(x-o[j])*w},guard=1-rn,yS=min(1.35,.75+.25*ks);rn+=((bw<.5&&side<.95?ss(2,3.6,s)*(1-.5*side):0)-rn)*k;
  mx(O_.hip,G[O_.hip]*.8);mx(O_.hip+1,M[O_.hip+1]+(G[O_.hip+1]-M[O_.hip+1])*bounce+idle[O_.hip+1]*.35-crouch-max(0,ks-1)*.07);mx(O_.hip+2,G[O_.hip+2]*sg+dz*.01*s);
  const ln=cl((s-1)*.03,0,.16)*lean,iy=idle[O_.hipR+1]*guard*.6;
  mx(O_.hipR,G[O_.hipR]+dz*ln*.6);mx(O_.hipR+1,G[O_.hipR+1]*1.1+hyc+iy);mx(O_.hipR+2,G[O_.hipR+2]-dx*ln*.7);
  for(let q=0;q<2;q++){const S=O_[q?'chR':'spR'];mx(S,G[S]*.8+idle[S]*.3+dz*ln*.35);mx(S+1,G[S+1]*1.15-hyc*.5+idle[S+1]*guard*.6);mx(S+2,G[S+2]+dx*ln*.15)}
  {const H=O_.hdR,yw=o[O_.hipR+1]+o[O_.spR+1]+o[O_.chR+1],pt=o[O_.hipR]+o[O_.spR]+o[O_.chR];mx(H,-pt*.75+.02);mx(H+1,-yw*.9);mx(H+2,-(o[O_.hipR+2]+o[O_.spR+2]+o[O_.chR+2])*.5)}
  // brazos: guardia -> colocacion de carrera, mas el balanceo capturado
  const bobY=(G[O_.hip+1]-M[O_.hip+1])*bounce,fz=dz*ln*.75;
  if(free){for(const c of FREEK)for(let i=0;i<3;i++)mx(O_[c]+i,G[O_[c]+i])}
  else{for(let q=0;q<RK.length;q++){const c=RK[q],a=run[c],i0=O_[c];for(let i=0;i<3;i++)o[i0+i]+=(a[i]-o[i0+i])*rn}
   const as=armSwing*(.55+.45*abs(dz))*(.7+.3*ks);for(let q=0;q<2;q++){const H=q?O_.hL:O_.hR;o[H]+=(G[H]-M[H])*as*w;o[H+1]+=((G[H+1]-M[H+1])*as+bobY*(1-as))*w;o[H+2]+=((G[H+2]-M[H+2])*as+fz)*w}
   o[O_.dR+1]+=(G[O_.hR+2]-M[O_.hR+2])*.35*w}
  o[O_.fR]+=(rx-o[O_.fR])*w0f;o[O_.fR+2]+=(rz-o[O_.fR+2])*w0f;o[O_.fL]+=(lx-o[O_.fL])*w0f;o[O_.fL+2]+=(lz-o[O_.fL+2])*w0f;const lf=.01+.045*bw*ss(1,3,s);o[O_.fR+1]=(G[O_.fR+1]*yS+lfR*lf)*w;o[O_.fL+1]=(G[O_.fL+1]*yS+lfL*lf)*w;
  const pk=.45+.55*max(abs(dz),sw);for(let q=0;q<2;q++){const a=q?O_.aL:O_.aR,kn=q?O_.kL:O_.kR,g=q?1:-1;mx(a,G[a]*pk);mx(a+1,G[a+1]*.7+hyc*.95+g*.06);const kx=G[kn],kz=max(.3,G[kn+2]);mx(kn,kx*ch+kz*shh+g*.08);mx(kn+1,0);mx(kn+2,kz*ch-kx*shh)}};
 fn.onStep=onStep;return fn}
const FREEK=['hR','eR','hL','eL'];
// ---- MALLAS esculpidas (tools/sculpt.py)
const dec=(s,T)=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return new T(u.buffer)};
const geoCache=new Map();
export function partGeometry(p){if(geoCache.has(p))return geoCache.get(p);const g=new THREE.BufferGeometry(),q=dec(p.pos,Uint16Array),P=new Float32Array(q.length);for(let i=0;i<q.length;i++){const a=i%3;P[i]=p.lo[a]+q[i]/65535*(p.hi[a]-p.lo[a])}
 g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(dec(p.nor,Int8Array),3,true));g.setAttribute('skinIndex',new THREE.BufferAttribute(dec(p.si,Uint8Array),4));g.setAttribute('skinWeight',new THREE.BufferAttribute(dec(p.sw,Uint8Array),4,true));
 const c=dec(p.col,Uint8Array),C=new Float32Array(c.length);for(let i=0;i<c.length;i++)C[i]=(c[i]/255)**2;g.setAttribute('color',new THREE.BufferAttribute(C,3));g.setAttribute('rme',new THREE.BufferAttribute(dec(p.rme,Uint8Array),3,true));if(p.srf)g.setAttribute('srf',new THREE.BufferAttribute(Float32Array.from(dec(p.srf,Uint8Array)),1));g.setIndex(new THREE.BufferAttribute(dec(p.idx,p.wide?Uint32Array:Uint16Array),1));g.computeBoundingSphere();geoCache.set(p,g);return g}
// Material: color de vertice + rugosidad/metal/emision por vertice + detalle procedural en espacio de reposo por TIPO de superficie (atributo opcional srf: 0 generico, 1 piel, 2 cuero, 3 metal, 4 tela, 5 hueso).
// Cada frecuencia se apaga al acercarse al tamano del pixel (no centellea). bump/bumpScale son uniforms: todos los materiales comparten programa. opts: {bump, bumpScale, emissive, rim}
export function sculptMaterial({bump=.35,bumpScale=38,emissive=0x59c8ff,rim=.25,rimColor=0x8fb4d8}={}){const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:1});
 const u=m.userData.u={uFlash:{value:0},uFlashC:{value:new THREE.Color(1,1,1)},uEm:{value:new THREE.Color(emissive)},uEmI:{value:3},uDis:{value:0},uRim:{value:rim},uRimC:{value:new THREE.Color(rimColor)},uBmp:{value:new THREE.Vector2(bump*.02,bumpScale)}};
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 rme;attribute float srf;varying vec3 vR,vP;flat varying float vK;').replace('#include <begin_vertex>','#include <begin_vertex>\nvR=rme;vP=position;vK=srf;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vR,vP;flat varying float vK;uniform vec2 uBmp;uniform float uFlash,uEmI,uDis,uRim;uniform vec3 uFlashC,uEm,uRimC;
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
  .replace('#include <color_fragment>',`#include <color_fragment>
float pxm=length(fwidth(vP)),nn=n3(vP*uBmp.y)*.6+mix(.5,n3(vP*uBmp.y*2.7),1.-smoothstep(.35,.9,pxm*uBmp.y*2.7))*.4,rgM=0.,hgt;int kd=int(vK+.5);
#define LOD(f) (1.-smoothstep(.22,.62,pxm*(f)))
if(kd==0){diffuseColor.rgb*=.72+.56*nn;hgt=nn;}
else if(kd==1){float l=LOD(420.),po=l>0.?n3(vP*420.):.5,ar=LOD(210.),wr=ar>0.?n3(vP*vec3(210.,95.,210.)):.5;
 diffuseColor.rgb*=mix(vec3(1.),vec3(1.10,.93,.88),smoothstep(.45,.8,nn))*(.86+.28*nn);diffuseColor.rgb*=1.-.16*l*smoothstep(.42,.12,po);hgt=nn*.30+(po-.5)*.055*l+(wr-.5)*.10*ar;rgM=(nn-.5)*.25-.10*l*(po-.5)-.07;}
else if(kd==2){float l=LOD(170.),g=l>0.?abs(n3(vP*170.)*2.-1.):.5,c=LOD(60.)*(1.-smoothstep(.0,.10,abs(n3(vP*60.+9.)-.5)));
 float cr=(1.-smoothstep(.0,.35,g))*l;diffuseColor.rgb*=(.74+.52*nn)*(1.-.34*cr)*(1.-.30*c);diffuseColor.rgb+=diffuseColor.rgb*.55*smoothstep(.62,.9,nn);hgt=nn*.45-.10*cr-.14*c;rgM=(nn-.5)*.4+.20*cr-.06;}
else if(kd==3){float l=LOD(330.),a=l>0.?n3(vec3(dot(vP,vec3(.62,.71,.33))*330.,dot(vP,vec3(-.7,.6,.2))*16.,vP.z*22.)):.5,b=l>0.?n3(vec3(dot(vP,vec3(-.35,.52,.78))*290.,dot(vP,vec3(.8,.5,.1))*13.,vP.y*17.)):.5,s1=smoothstep(.70,.90,a)*l,s2=smoothstep(.74,.92,b)*l,dn=n3(vP*52.);
 diffuseColor.rgb*=(.74+.50*nn)*(1.+.55*(s1+s2*.7));hgt=nn*.22+dn*.30-(s1+s2)*.05;rgM=(nn-.5)*.38+(a-.5)*.16*l-.10*(s1+s2);}
else if(kd==4){float l=LOD(260.),y=vP.y*260.*6.2832,x=(vP.x*.82+vP.z*.57)*260.*6.2832,wv=l>0.?sin(x)*sin(y):0.,z=LOD(120.),fz=z>0.?n3(vP*vec3(120.,70.,120.)):.5;
 diffuseColor.rgb*=(.70+.60*nn)*(1.+.20*wv*l)*(1.+(fz-.5)*.45*z);hgt=nn*.55+wv*.045*l+(fz-.5)*.14*z;rgM=.08;}
else{float l=LOD(150.),g=l>0.?n3(vec3(vP.x*150.,vP.y*22.,vP.z*150.)):.5,c=LOD(34.)*(1.-smoothstep(.0,.045,abs(n3(vP*34.+3.)-.5)));
 diffuseColor.rgb*=(.80+.40*nn)*(1.-.22*(1.-g)*l)*(1.-.55*c);hgt=nn*.35+(g-.5)*.10*l-.16*c;rgM=(nn-.5)*.3+.15*c;}
if(uDis>0.){float d=n3(vP*14.)*.7+n3(vP*40.)*.3;if(d<uDis)discard;}`)
  .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(vR.x+(kd==0?(nn-.5)*.35:rgM),.08,1.);').replace('#include <metalnessmap_fragment>','float metalnessFactor=vR.y;')
  .replace('#include <normal_fragment_maps>',`{vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);float hx=dFdx(hgt),hy=dFdy(hgt);vec3 r1=cross(dy,normal),r2=cross(normal,dx);float det=dot(dx,r1);normal=normalize(abs(det)*normal-sign(det)*(hx*r1+hy*r2)*uBmp.x);}`)
  .replace('#include <emissivemap_fragment>',`totalEmissiveRadiance+=uEm*vR.z*uEmI;{float fr=pow(1.-saturate(dot(normalize(vViewPosition),normal)),3.);totalEmissiveRadiance+=uRimC*fr*uRim*(.4+diffuseColor.rgb);if(kd==1)totalEmissiveRadiance+=diffuseColor.rgb*vec3(.16,.05,.03)*(1.-fr);}
if(uDis>0.){float d=n3(vP*14.)*.7+n3(vP*40.)*.3;totalEmissiveRadiance+=vec3(1.,.35,.08)*4.*smoothstep(.06,0.,d-uDis);}`)
  .replace('#include <opaque_fragment>','outgoingLight=mix(outgoingLight,uFlashC,uFlash);\n#include <opaque_fragment>')};
 m.customProgramCacheKey=()=>'sculpt3';return m}
// Un SkinnedMesh por parte, enlazado al rig. mats: material unico o {nombreParte:material}
export function buildSkinned(rig,data,mats){const out={};for(const p of data.parts){const m=new THREE.SkinnedMesh(partGeometry(p),mats.isMaterial?mats:(mats[p.name]||mats.default));m.name=p.name;m.castShadow=m.receiveShadow=true;m.frustumCulled=false;rig.model.add(m);m.bind(rig.skeleton,new THREE.Matrix4());out[p.name]=m}return out}

/** solo para tools/wrist_bake.mjs: mejor muneca con pronacion y giro de codo fijos. Devuelve el error (rad) */
export function _wristProbe(side,rec,phi,w){wristLimits(.35,1);w0.fill(0);w0[1]=.1;w0[0]=phi;w0[4]=w;wx.set(w0);wlo[0]=whi[0]=phi;wlo[4]=whi[4]=w;WT.set(rec.T);WN3.set(rec.N);const ch=side==='R'?-1:1;wristIter(ch,rec.al,5);
 const c=cos(w),s=-sin(w)*ch,N=WN3,T=WT,k=(N[0]*T[0]+N[1]*T[1]+N[2]*T[2])*(1-c),G=wristDir(wx,rec.al,[0,0,0]);return acos(cl(G[0]*(T[0]*c+(N[1]*T[2]-N[2]*T[1])*s+N[0]*k)+G[1]*(T[1]*c+(N[2]*T[0]-N[0]*T[2])*s+N[1]*k)+G[2]*(T[2]*c+(N[0]*T[1]-N[1]*T[0])*s+N[2]*k),-1,1))}
