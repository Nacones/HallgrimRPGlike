// PELEADOR generico: malla esculpida + armas + tela por cadenas + clips + ragdoll. Una clase = un `def` (site/js/classes/<id>.js).
import * as THREE from 'three';
import{mergeGeometries}from'three/addons/utils/BufferGeometryUtils.js';
import{BONES,HBONES,buildRig,setHand,updateHands,HANDS,partGeometry,sculptMaterial,Animator,NEUTRAL,OFF,POSE_N,toVec,CH,compileClip,sampleClip,mocapLoco,mocapClip,mirrorPose}from'./rig.js';
import{Ragdoll}from'./ragdoll.js';
import{WRISTS}from'../assets/wrist-data.js';
export const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),D=Math.PI/180,lerp=(a,b,u)=>a+(b-a)*u,clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export{NEUTRAL,OFF,toVec,CH,mocapClip,mirrorPose};

// ============================================================ AYUDAS PARA CLIPS
// Convenio: azimut 0=frente, + hacia SU derecha (-X), en grados. elev = elevacion de la hoja.
export const mix=(a,b,u)=>{const o={};for(const k in{...a,...b}){const p=a[k]||b[k],q=b[k]||a[k];o[k]=p.map((x,i)=>lerp(x,q[i],u))}return o};
export const dirAz=(az,el)=>[-Math.sin(az*D)*Math.cos(el*D),Math.sin(el*D),Math.cos(az*D)*Math.cos(el*D)];
/** barrido: interpola A->B en claves lineales mientras mano y hoja recorren un arco. a: {h:[az0,az1],b:[az0,az1],y:[..],el:[..],r:[..]}  */
export function sweep(t0,t1,n,A,B,a,first=0){const K=[];for(let i=first;i<=n;i++){const u=i/n,ub=u*u*(3-2*u)*.45+u*.55,us=Math.min(1,u*1.25),us2=us*(2-us),p=mix(A,B,us2),h=lerp(a.h[0],a.h[1],u)*D,r=lerp(a.r[0],a.r[1],u)+Math.sin(u*Math.PI)*(a.rb||0);
  p.hR=[-Math.sin(h)*r+(a.cx||0),lerp(a.y[0],a.y[1],u)+Math.sin(u*Math.PI)*(a.yb||0),Math.cos(h)*r+(a.cz||0)];p.dR=dirAz(lerp(a.b[0],a.b[1],ub),lerp(a.el[0],a.el[1],ub)+Math.sin(u*Math.PI)*(a.elb||0));
  K.push({t:lerp(t0,t1,u),ease:'lin',...p})}return K}
/** barrido vertical: angulos en el plano YZ (0=frente, 90=arriba, 180=atras) */
export function chop(t0,t1,n,A,B,a,first=0){const K=[];for(let i=first;i<=n;i++){const u=i/n,us=Math.min(1,u*1.2),p=mix(A,B,us*(2-us)),ub=u*u*(3-2*u)*.4+u*.6,h=lerp(a.h[0],a.h[1],u)*D,b=lerp(a.b[0],a.b[1],ub)*D,x=lerp(a.x[0],a.x[1],u),r=lerp(a.r[0],a.r[1],u);
  p.hR=[x,lerp(a.cy[0],a.cy[1],u)+Math.sin(h)*r,lerp(a.cz[0],a.cz[1],u)+Math.cos(h)*r];const s=lerp(a.sx?a.sx[0]:0,a.sx?a.sx[1]:0,u);p.dR=[s,Math.sin(b),Math.cos(b)];if(a.two)p.hL=[p.hR[0]+.05,p.hR[1]-p.dR[1]*.13,p.hR[2]-p.dR[2]*.13];
  K.push({t:lerp(t0,t1,u),ease:'lin',...p})}return K}
export const at=(a,u)=>{const h=lerp(a.h[0],a.h[1],u)*D,r=lerp(a.r[0],a.r[1],u);return{hR:[-Math.sin(h)*r+(a.cx||0),lerp(a.y[0],a.y[1],u),Math.cos(h)*r+(a.cz||0)],dR:dirAz(lerp(a.b[0],a.b[1],u),lerp(a.el[0],a.el[1],u))}};

/** captura real de levantarse ('levantar_bocarriba'|'levantar_bocabajo') adaptada: vuelve a la guardia, el arma no se hunde y el escudo se apoya plano mientras la mano esta baja */
export function getupClip(name,idle,{dur=1.2,end=.95,dR=[-.55,.1,.83]}={}){const H=toVec(idle,NEUTRAL),c=mocapClip(name,{dur,end});c.events=c.events.filter(e=>e.name==='end');c.fade=.25;const D=c.dense,N=POSE_N;for(let f=0;f<c.nf;f++){const p=D.subarray(f*N,f*N+N),t=f/(c.nf-1),sm=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)},u=sm(.7,1,t),a=sm(.2,.75,p[OFF.hL+1]);
  p[OFF.sN]=.3+.25*a;p[OFF.sN+1]=1-.85*a;p[OFF.sN+2]=.2+.6*a;for(let i=0;i<3;i++)p[OFF.dR+i]=dR[i];for(let j=0;j<N;j++)p[j]+=(H[j]-p[j])*u;const l=Math.hypot(p[OFF.dR],p[OFF.dR+2])||1,m=clamp((.08-p[OFF.hR+1])/1.1,-1,.3)*1.05;if(p[OFF.dR+1]<m*l)p[OFF.dR+1]=m*l}return c}
/** CADENA CINETICA: desfasa cada canal del clip. Los pies y la cadera se adelantan, la columna y el pecho van detras, la mano manda y el arma y el brazo libre se rezagan.
 *  k escala el desfase (1 = golpe normal, 1.5 = pesado). Los eventos no se mueven. No usar en bucles. lead:{canal:segundos} cambia un canal. */
const LEAD={fR:.04,aR:.034,kR:.04,fL:.04,aL:.034,kL:.04,hip:.03,hipR:.032,spR:.019,chR:.009,hdR:.012,hR:0,eR:.004,dR:-.005,hL:-.014,eL:-.012,sN:-.014,dL:-.014};
export function chain(clip,k=1,lead={}){const c=compileClip(clip),n=Math.ceil(clip.dur*120),v=new Float32Array(POSE_N),keys=[],T=clip.dur;for(let i=0;i<=n;i++){const t=T*i/n,o={t,ease:'lin'};for(const ch in CH){const w=Math.min(1,t/.05,(T-t)/.05),l=(lead[ch]??LEAD[ch]*k)*w;sampleClip(c,clamp(t+l,0,T),v);o[ch]=Array.from(v.subarray(OFF[ch],OFF[ch]+CH[ch]))}keys.push(o)}
 // pasos: el pie que cambia de sitio tarda algo mas (media movil de 50 ms), se levanta en arco, despega el talon y apoya primero el talon
 for(const S of'RL'){const F='f'+S,A='a'+S,W=3,src=keys.map(q=>q[F]);keys.forEach((q,i)=>{const m=[0,0,0];for(let d=-W;d<=W;d++){const z=src[clamp(i+d,0,n)];for(let a=0;a<3;a++)m[a]+=z[a]/(2*W+1)}q[F]=m});
  const sp=i=>i<1?0:Math.hypot(keys[i][F][0]-keys[i-1][F][0],keys[i][F][2]-keys[i-1][F][2])*n/T;for(let i=1;i<=n;i++){if(sp(i)<.5)continue;let e=i;while(e<n&&sp(e+1)>=.5)e++;let L=0;for(let j=i;j<=e;j++)L+=sp(j)*T/n;if(L>.06){let u=0;const h=Math.min(.12,.03+.14*L);for(let j=i;j<=e;j++){u+=sp(j)*T/n/L;const k=Math.sin(Math.PI*Math.min(1,u));keys[j][F][1]+=h*Math.pow(k,.7);keys[j][A]=[keys[j][A][0]+.45*Math.sin(2*Math.PI*u)*Math.min(1,L*3),keys[j][A][1]]}}i=e}}
 return{...clip,keys}}

// ============================================================ GEOMETRIA DE ARMAS
export class Geo{constructor(){this.p=[];this.c=[];this.r=[]}
 tri(a,b,c,col,r){this.p.push(...a,...b,...c);for(let i=0;i<3;i++){this.c.push(...(Array.isArray(col[0])?col[i]:col));this.r.push(...(Array.isArray(r[0])?r[i]:r))}}
 quad(a,b,c,d,col,r){this.tri(a,b,c,col,r);this.tri(a,c,d,col,r)}
 // prisma: contornos A y B (mismo n, antihorario visto desde B)
 loft(A,B,col,r,capA,capB){const n=A.length;for(let i=0;i<n;i++){const j=(i+1)%n;this.quad(A[i],A[j],B[j],B[i],col,r)}if(capA)for(let i=1;i<n-1;i++)this.tri(A[0],A[i+1],A[i],col,r);if(capB)for(let i=1;i<n-1;i++)this.tri(B[0],B[i],B[i+1],col,r)}
 box(c,h,col,r,rz=0){const cs=Math.cos(rz),sn=Math.sin(rz),P=z=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>[c[0]+x*h[0]*cs-y*h[1]*sn,c[1]+x*h[0]*sn+y*h[1]*cs,c[2]+z*h[2]]);this.loft(P(-1),P(1),col,r,1,1)}
 build(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));g.setAttribute('rme',new THREE.Float32BufferAttribute(this.r,3));const k=[];for(let i=0;i<this.r.length;i+=3)k.push(this.r[i+1]>.28?3:this.r[i+2]>.5?0:2);g.setAttribute('srf',new THREE.Float32BufferAttribute(k,1));g.computeVertexNormals();return g}}
export const FE=[.40,.42,.46],FED=[.13,.135,.15],EDGE=[.72,.76,.82],RUST=[.17,.075,.035],WOOD=[.17,.095,.045],LEA=[.07,.036,.02],GLY=[.10,.30,.42],mI=[.38,.6,0],mD=[.55,.45,0],mE=[.2,.7,0],mW=[.85,0,0],mR=[.5,0,1];
export const GL=[[[0,-1,0,1],[-.8,.2,0,1],[.8,.2,0,1]],[[-.6,-1,-.6,1],[-.6,1,.7,.3],[.7,.3,-.6,-.2]],[[0,-1,0,1],[-.8,.7,.8,-.1],[-.8,0,.8,-.8]],[[-.7,-1,.7,1],[.7,-1,-.7,1]],[[-.6,-1,-.6,1],[.6,-1,.6,1],[-.6,.4,.6,-.4]],[[0,-1,0,1],[0,1,.8,.4],[0,.3,.8,-.3]]];
/** anillo de n lados en el plano XY a la altura z (para Geo.loft) */
export const ringXY=(z,rx,ry=rx,n=8,cx=0,cy=0,rot=.39)=>[...Array(n)].map((_,i)=>{const a=i/n*Math.PI*2+rot;return[cx+Math.cos(a)*rx,cy+Math.sin(a)*ry,z]});
// Las runas de arma deben mirar hacia fuera: corrige el sentido de cada triangulo emisivo
export function fixRunes(geo,normalOf){const p=geo.attributes.position,r=geo.attributes.rme,a=V(),b=V(),c=V(),n=V();for(let i=0;i<p.count;i+=3){if(r.getZ(i)<.9)continue;a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,i+1);c.fromBufferAttribute(p,i+2);n.copy(b).sub(a).cross(c.clone().sub(a));if(n.dot(normalOf(a))<0){p.setXYZ(i+1,c.x,c.y,c.z);p.setXYZ(i+2,b.x,b.y,b.z)}}geo.computeVertexNormals();return geo}

// ============================================================ TELA Y PELO (verlet por cadenas, buffers fijos, paso variable)
// tipos: cone/up = desvio maximo (coseno) respecto a la forma de reposo y subida maxima (seno); rigidez hacia la forma de reposo, amortiguacion por 1/60 s, viento, gravedad y capsulas del cuerpo que la frenan [huesoA,huesoB,rA,rB]
const TORSO=[['spine','chest',.17,.20],['chest','neck',.20,.13],['hips','spine',.17,.17]],LEGS=[['ulR','llR',.128,.10],['ulL','llL',.128,.10],['llR','ftR',.10,.08],['llL','ftL',.10,.08]];
export const CLOTH_KINDS={
 skirt:{cone:.25,up:.1,stiff:.075,damp:.90,wind:.5,g:11,caps:LEGS},
 robe:{cone:.2,up:.15,stiff:.07,damp:.88,wind:.6,g:11,caps:LEGS},
 cape:{cone:.45,up:.3,vmax:.085,stiff:.055,damp:.90,wind:1,g:11,caps:TORSO},
 braid:{cone:-.2,up:.5,stiff:.045,damp:.925,wind:.35,g:12,caps:[['chest','neck',.225,.16],['neck','head',.12,.12]]},
 hair:{cone:.2,up:.4,stiff:.10,damp:.90,wind:.8,g:9,caps:[['chest','neck',.21,.14],['neck','head',.11,.115]]},
 sleeve:{cone:.2,up:.5,stiff:.09,damp:.89,wind:.6,g:10,caps:[]},
 scarf:{cone:-.3,up:.35,stiff:.03,damp:.93,wind:1.8,g:6.5,caps:TORSO}};
class Cloth{constructor(rig,chains,geo,mat,kinds){this.rig=rig;const sc=this.sc=rig.scale||1;let tot=0,nb=0;this.K={};const caps=this.capL=[];
  this.ch=chains.map(c=>{let k=c.kind;if(!CLOTH_KINDS[k]&&!kinds?.[k])k='skirt';if(!this.K[k]){const d={...(CLOTH_KINDS[k]||CLOTH_KINDS.skirt),...(kinds?.[k]||{})};d.k0=caps.length;for(const q of d.caps)caps.push({a:rig.B[q[0]],b:rig.B[q[1]],r0:q[2]*sc,r1:q[3]*sc});d.k1=caps.length;this.K[k]=d}
   const K=this.K[k],o={par:rig.B[c.p],K,kind:k,stiff:c.stiff??K.stiff,damp:c.damp??K.damp,s:tot,b:nb,m:c.pts.length,len:[],dir:[],ph:tot*1.7,rest:c.pts.map(p=>V(...p).sub(rig.J[c.p]))};for(let i=0;i<o.m-1;i++){const d=o.rest[i+1].clone().sub(o.rest[i]);o.len.push(d.length()*sc);o.dir.push(d.normalize())}tot+=o.m;nb+=o.m-1;return o});
  // uniones laterales punto i con punto i: c.link='nombre de cadena' (vale para corros cerrados); las 'cape' se unen solas por orden
  const lk=[];chains.forEach((c,i)=>{let j=c.link!=null?chains.findIndex(x=>x.n===c.link):-1;if(j<0&&c.link==null&&c.kind==='cape')j=chains.findIndex((x,k)=>k>i&&x.kind==='cape');if(j>=0&&j!==i)for(let k=1;k<Math.min(this.ch[i].m,this.ch[j].m);k++)lk.push((this.ch[i].s+k)*3,(this.ch[j].s+k)*3,V(...c.pts[k]).distanceTo(V(...chains[j].pts[k]))*sc)});this.lk=Float32Array.from(lk);
  this.P=new Float32Array(tot*3);this.O=new Float32Array(tot*3);this.T=new Float32Array(tot*3);const bones=[],inv=[];chains.forEach(c=>{for(let i=0;i<c.pts.length-1;i++){const b=new THREE.Bone();b.matrixAutoUpdate=false;b.matrixWorldAutoUpdate=false;bones.push(b);inv.push(new THREE.Matrix4().makeTranslation(-c.pts[i][0],-c.pts[i][1],-c.pts[i][2]))}});
  this.bones=bones;this.mesh=new THREE.SkinnedMesh(geo,mat);this.mesh.name='cloth';this.mesh.frustumCulled=false;this.mesh.castShadow=this.mesh.receiveShadow=true;rig.model.add(this.mesh);this.mesh.bind(new THREE.Skeleton(bones,inv),new THREE.Matrix4());
  this.first=true;this.h=1/60;this.tt=0;this.v=V();this.w=V();this.q=new THREE.Quaternion();this.q2=new THREE.Quaternion();this.one=V(sc,sc,sc);this.ps=V();this.cp=new Float32Array(caps.length*8);this.wind=V(.5,0,.35)}
 reset(){this.first=true}
 update(dt){const{P,O,T,v,w,cp,capL,ch}=this;for(let ci=0;ci<ch.length;ci++){const c=ch[ci],M=c.par.matrixWorld;for(let i=0;i<c.m;i++){v.copy(c.rest[i]).applyMatrix4(M);const j=(c.s+i)*3;T[j]=v.x;T[j+1]=v.y;T[j+2]=v.z}}
  if(!this.first&&Math.hypot(P[0]-T[0],P[1]-T[1],P[2]-T[2])>1.6)this.first=true;if(this.first){P.set(T);O.set(T);this.first=false}
  for(let k=0;k<capL.length;k++){const K=capL[k],e=K.a.matrixWorld.elements,f=K.b.matrixWorld.elements,j=k*8;cp[j]=e[12];cp[j+1]=e[13];cp[j+2]=e[14];cp[j+3]=f[12]-e[12];cp[j+4]=f[13]-e[13];cp[j+5]=f[14]-e[14];cp[j+6]=K.r0;cp[j+7]=K.r1}
  if(dt>1e-6){const d=Math.min(dt,.05),n=Math.ceil(d*75-1e-6),h=d/n;for(let i=0;i<n;i++)this.step(h,1/(n-i))}
  for(let ci=0;ci<ch.length;ci++){const c=ch[ci],s=c.s*3;P[s]=T[s];P[s+1]=T[s+1];P[s+2]=T[s+2];this.q.setFromRotationMatrix(c.par.matrixWorld);for(let i=0;i<c.m-1;i++){const j=s+i*3;v.copy(c.dir[i]).applyQuaternion(this.q);w.set(P[j+3]-P[j],P[j+4]-P[j+1],P[j+5]-P[j+2]).normalize();this.q2.setFromUnitVectors(v,w).multiply(this.q);this.bones[c.b+i].matrixWorld.compose(this.ps.set(P[j],P[j+1],P[j+2]),this.q2,this.one)}}}
 // h variable: velocidad reescalada por h/hAnterior => misma tela a 30, 60 o 144 Hz y en camara lenta
 step(h,f){const{P,O,T,cp}=this,r=Math.min(2.5,h/this.h),n60=h*60,k2=n60*n60;this.h=h;this.tt+=h;const t=this.tt,gu=.55+.45*Math.sin(t*.63)*Math.sin(t*1.37+1);
  for(let ci=0;ci<this.ch.length;ci++){const c=this.ch[ci],K=c.K,dm=Math.pow(c.damp,n60)*r,g=-K.g*h*h,wa=K.wind*h*h*3.2,s=c.s*3,wx=wa*(this.wind.x*gu+.5*Math.sin(t*2.3+c.ph)),wz=wa*(this.wind.z*gu+.5*Math.sin(t*1.9+c.ph*1.3)),mx=(K.vmax||.14)*n60,cone=K.cone??-1,upm=K.up??1;
   P[s]+=(T[s]-P[s])*f;P[s+1]+=(T[s+1]-P[s+1])*f;P[s+2]+=(T[s+2]-P[s+2])*f;
   for(let i=1;i<c.m;i++){const j=s+i*3,u=i/(c.m-1),kf=Math.min(.6,c.stiff*(1.25-u*.8)*k2);for(let a=0;a<3;a++){const x=P[j+a];P[j+a]=x+clamp((x-O[j+a])*dm,-mx,mx)+(a===1?g:(a?wz:wx)*u)+(T[j+a]-x)*kf;O[j+a]=x}}
   for(let it=0;it<2;it++)for(let i=1;i<c.m;i++){const j=s+i*3,l0=c.len[i-1];let dx=P[j]-P[j-3],dy=P[j+1]-P[j-2],dz=P[j+2]-P[j-1],q=1/Math.max(1e-5,Math.sqrt(dx*dx+dy*dy+dz*dz));dx*=q;dy*=q;dz*=q;
     {const rx=(T[j]-T[j-3])/l0,ry=(T[j+1]-T[j-2])/l0,rz=(T[j+2]-T[j-1])/l0,co=dx*rx+dy*ry+dz*rz;if(co<cone){const k=(cone-co)*1.1;dx+=rx*k;dy+=ry*k;dz+=rz*k}const m=Math.max(upm,ry+.12);if(dy>m)dy=m}
     const L=l0/Math.max(1e-5,Math.sqrt(dx*dx+dy*dy+dz*dz));P[j]=P[j-3]+dx*L;P[j+1]=P[j-2]+dy*L;P[j+2]=P[j-1]+dz*L;
     for(let k=K.k0;k<K.k1;k++){const q=k*8,bx=cp[q+3],by=cp[q+4],bz=cp[q+5],ax=P[j]-cp[q],ay=P[j+1]-cp[q+1],az=P[j+2]-cp[q+2];let u=(ax*bx+ay*by+az*bz)/(bx*bx+by*by+bz*bz+1e-9);u=u<0?0:u>1?1:u;const ex=ax-bx*u,ey=ay-by*u,ez=az-bz*u,R=cp[q+6]+(cp[q+7]-cp[q+6])*u+.012,d2=ex*ex+ey*ey+ez*ez;
      if(d2<R*R&&d2>1e-8){const m=R/Math.sqrt(d2)-1;P[j]+=ex*m;P[j+1]+=ey*m;P[j+2]+=ez*m;/* roce: pierde parte de la velocidad al tocar el cuerpo */O[j]+=(P[j]-O[j])*.12;O[j+1]+=(P[j+1]-O[j+1])*.12;O[j+2]+=(P[j+2]-O[j+2])*.12}}
     if(P[j+1]<.035){P[j+1]=.035;O[j]+=(P[j]-O[j])*.4;O[j+2]+=(P[j+2]-O[j+2])*.4}}}
  const lk=this.lk;for(let q=0;q<lk.length;q+=3){const j=lk[q],k=lk[q+1],L=lk[q+2],dx=P[k]-P[j],dy=P[k+1]-P[j+1],dz=P[k+2]-P[j+2],d=Math.sqrt(dx*dx+dy*dy+dz*dz)||1e-5,m=(d-L)/d*(d>L?.5:.15);P[j]+=dx*m;P[j+1]+=dy*m;P[j+2]+=dz*m;P[k]-=dx*m;P[k+1]-=dy*m;P[k+2]-=dz*m}}}

// ============================================================ ESTELA (ghost)
const GHV='#include <common>\n#include <skinning_pars_vertex>\nvarying vec3 vN,vW;void main(){\n#include <beginnormal_vertex>\n#include <skinbase_vertex>\n#include <skinnormal_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>\nvec4 wp=modelMatrix*vec4(transformed,1.);vW=wp.xyz;vN=normalize(mat3(modelMatrix)*objectNormal);gl_Position=projectionMatrix*viewMatrix*wp;}';
const GHF='uniform vec3 uC;uniform float opacity;varying vec3 vN,vW;void main(){vec3 e=normalize(cameraPosition-vW);float f=1.-abs(dot(normalize(vN),e));gl_FragColor=vec4(uC*(.03+.5*f*f)*opacity,1.);\n#include <colorspace_fragment>\n}';
// ============================================================ MATERIALES
const PELO='float sr=n3(vec3(vP.x*150.,vP.y*17.,vP.z*150.)),sr2=n3(vec3(vP.x*62.+7.,vP.y*8.,vP.z*62.));nn=sr*.55+sr2*.45;diffuseColor.rgb*=.34+1.3*nn;';
/** sculptMaterial + transparencia por tramado (sin recompilar ni ordenar). o: opciones de sculptMaterial + {fur:bool} */
export function fighterMat(o={}){const m=sculptMaterial(o),base=m.onBeforeCompile,k0=m.customProgramCacheKey();m.userData.u.uAl={value:1};
 m.onBeforeCompile=s=>{base(s);s.uniforms.uAl=m.userData.u.uAl;s.fragmentShader=s.fragmentShader.replace('void main() {','uniform float uAl;\nvoid main() {\nif(uAl<.999&&fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))>uAl)discard;').replace('#include <opaque_fragment>','outgoingLight*=.3+.7*uAl;\n#include <opaque_fragment>');
  if(o.fur)s.fragmentShader=s.fragmentShader.replace('diffuseColor.rgb*=.72+.56*nn;',PELO)};m.customProgramCacheKey=()=>k0+'|f'+(o.fur?1:0);return m}
const MATS={hard:{bump:.16,bumpScale:46,rim:1.25,rimColor:0x86b6e0},fur:{bump:.18,bumpScale:60,rim:1.3,rimColor:0x9cc4ea,fur:true},weapon:{bump:.08,bumpScale:34,rim:.5,rimColor:0xa8d4ff},shield:{bump:.18,bumpScale:30,rim:.45,rimColor:0x86b6e0}};

const wpL=d=>d.dual;
const FADE={heavy_charge:.17,heavy:.1,intro:.02,dash:.05,parry:.035,hurt:.04,knock:.05,sk_sombra:.1,block:.1,swap:.001};
/** pasa el peso del antebrazo a su gemelo segun la cercania a la muneca: la pronacion se reparte y la malla no se estrangula */
function foreTwist(g,rig,HD){if(!HD||g.userData.tw)return g;g.userData.tw=1;const P=g.attributes.position,I=g.attributes.skinIndex.array,W=g.attributes.skinWeight.array,n=P.count;for(const s of'RL'){const la=BONES.indexOf('la'+s),fw=BONES.length+HBONES.indexOf('fw'+s),A=rig.J['la'+s],B=rig.J['ha'+s],dx=B.x-A.x,dy=B.y-A.y,dz=B.z-A.z,q=dx*dx+dy*dy+dz*dz;
  for(let i=0;i<n;i++)for(let k=0;k<4;k++){const j=i*4+k;if(I[j]!==la||!W[j])continue;let t=((P.getX(i)-A.x)*dx+(P.getY(i)-A.y)*dy+(P.getZ(i)-A.z)*dz)/q;t=clamp((t-.12)/.8,0,1);const w=Math.round(W[j]*t);if(w<2)continue;let m=-1;for(let z=0;z<4;z++)if(z!==k&&(m<0||W[i*4+z]<W[i*4+m]))m=z;if(W[i*4+m]>24)continue;W[j]+=W[i*4+m]-w;I[i*4+m]=fw;W[i*4+m]=w;break}}
 return g}
export function createFighter(scene,def,opt={}){
 const HD=def.hand,rig=buildRig({scale:def.scale||1,rest:{...def.rest,...HD?.rest}}),root=rig.root;root.name=def.id;scene.add(root);const mats=[],emC=def.emissive??0x59c8ff,sc=def.scale||1;
 const mk=(o={})=>{const m=fighterMat({emissive:emC,...(typeof o==='string'?MATS[o]:o)});if(o.side)m.side=o.side;mats.push(m);return m};
 // ---- cuerpo: una malla por material
 const spec=def.mats||{},mOf={},gr=new Map(),body=[],matOf=(n,df='hard')=>{const o=spec[n]??(/fur|hair|pelo|piel/.test(n)?'fur':df),k=JSON.stringify(o);return mOf[k]||(mOf[k]=mk(o))};
 for(const p of HD?[...def.data.parts,...HD.mesh.parts]:def.data.parts){const m=/^mano/.test(p.name)?spec.manos?matOf('manos'):matOf('body'):matOf(p.name);if(!gr.has(m))gr.set(m,[]);gr.get(m).push(foreTwist(partGeometry(p),rig,HD))}
 if(HD)for(const s of'RL'){const h=rig.hand[s],v=x=>V(...x),a=HD.ax[s];h.base=Float32Array.from([...HD.base[s],0]);h.ax={d:v(a.d),u:v(a.u),a:v(a.a),f:v(a.f),z:[0,1,2,3].map(k=>v(a['z'+k]))};h.puno=HD.puno[s];const p=HD.piv[s];(s==='R'?rig.weaponR:rig.weaponL).position.set(0,0,p[2]).addScaledVector(h.ax.d,p[0]).addScaledVector(h.ax.u,p[1]);rig.grip[s]=HD.alpha[s];rig.grip['s'+s]=HD.alpha[s]?.34:.12}
 for(const[m,gs]of gr){const s=new THREE.SkinnedMesh(gs.length>1?mergeGeometries(gs):gs[0],m);s.castShadow=s.receiveShadow=true;s.frustumCulled=false;rig.model.add(s);s.bind(rig.skeleton,new THREE.Matrix4());body.push(s)}
 const cloth=def.cloth&&def.chains?.length?new Cloth(rig,def.chains,def.cloth.parts.length>1?mergeGeometries(def.cloth.parts.map(partGeometry)):partGeometry(def.cloth.parts[0]),matOf('cloth','fur'),def.clothKinds):null;if(cloth)body.push(cloth.mesh);
 // ---- armas
 const kit={THREE,V,D,Geo,GL,ringXY,fixRunes,mergeGeometries,sculptMaterial:mk,mat:mk,rig,def,
  /** malla con sombras a partir de geometria + material (o nombre: 'weapon'|'hard'|'fur'|'shield') */mesh(g,m='weapon'){const o=new THREE.Mesh(g,m.isMaterial?m:mk(m));o.castShadow=o.receiveShadow=true;return o}};
 const wp=def.weapon?.(kit)||{},wm=[],shm=[],holder=new THREE.Group(),armS=new THREE.Object3D(),backS=new THREE.Object3D(),sh=wp.shield||null;if(wp.R)rig.weaponR.add(wp.R);if(wp.L)rig.weaponL.add(wp.L);
 root.add(holder);if(sh){holder.add(sh);armS.position.z=.065;rig.shield.add(armS);rig.B.chest.add(backS);backS.position.set(.02,.06,-.31);backS.rotation.set(.12,Math.PI,.5);sh.traverse(m=>{if(m.isMesh)shm.push(m)})}
 for(const s of[rig.weaponR,rig.weaponL])s.traverse(m=>{if(m.isMesh)wm.push(m)});if(wp.body)wp.body.traverse(m=>{if(m.isMesh)wm.push(m)});
 const glR=wp.glow||[],glL=wp.glowL||glR,hardM=body[0].material;for(const m of[...glR,...glL])if(!mats.includes(m))mats.push(m);
 // ---- animacion
 const GR=/getup|knock|death/,loco={vx:0,vz:0},H={run:false,onStep:null},IDL=toVec(def.idle,NEUTRAL),clips=def.clips,WB=WRISTS[def.id]||{},mst={vx:0,vz:0},gait=mocapLoco(mst,{idle:IDL,arms:def.arms,onStep:v=>H.onStep?.(v),...(def.loco||{})}),anim=new Animator(rig,clips,gait);rig.ext={R:0,L:0};rig.twoOK=!wp.L&&!sh;for(const n in anim.clips){const c=anim.clips[n],e=c.reach??(def.reach!==false&&/^(light|bash|heavy$|sk_)/.test(n)&&!c.bow&&c.mask!=='upper');if(e){c.ev=(c.events||[]).filter(q=>q.name==='hit').map(q=>q.t);c.extL??=!!wpL(def)}}for(const n in WB)if(anim.clips[n]&&!anim.clips[n].wrist)anim.clips[n].wrist={dt:1/60,...WB[n]};
 // durante las mezclas la hoja gira en arco (slerp) por fuera del cuerpo, en vez de cruzarlo en linea recta
 const u0=V(),u1=V(),um=V(),u2=V(),arc=(a,b,t,o)=>{const d=clamp(a.dot(b),-1,1),th=Math.acos(d),s=Math.sin(th);if(s<1e-3)return o.copy(b);return o.copy(a).multiplyScalar(Math.sin((1-t)*th)/s).addScaledVector(b,Math.sin(t*th)/s)};
 const arcDir=(O,k,g,t)=>{u0.fromArray(anim.F,k);u1.fromArray(anim.A,k);if(u0.lengthSq()<.01||u1.lengthSq()<.01)return;u0.normalize();u1.normalize();
  if(u0.dot(u1)<-.1){um.copy(u0).add(u1).multiplyScalar(.4);if(u1.x*g>.15){um.x+=.25*g;um.y+=.3;um.z+=.9}else{um.x-=.8*g;um.y+=.35}um.normalize();if(t<.5)arc(u0,um,t*2,u2);else arc(um,u1,t*2-1,u2)}else arc(u0,u1,t,u2);O[k]=u2.x;O[k+1]=u2.y;O[k+2]=u2.z};
 anim.additive=(O,dt)=>{if(anim.fT<1){const t=anim.fT*anim.fT*(3-2*anim.fT);arcDir(O,OFF.dR,1,t);arcDir(O,OFF.dL,-1,t)}def.additive?.(O,dt,f);
  {const c=anim.cur;let w=0;if(c&&c.ev)for(let i=0;i<c.ev.length;i++){const d=anim.t-c.ev[i];w=Math.max(w,clamp(1+(d<0?(d+.03):(.11-d))/.09,0,1))}w=w*w*(3-2*w);rig.ext.R+=(w-rig.ext.R)*(anim.fT<1&&w<rig.ext.R?.35:1);rig.ext.L=c&&c.extL?rig.ext.R:0}
  // arremetida: si la raiz avanza deprisa durante un golpe, los pies vuelan bajo (el delantero mas) en vez de patinar
  if(dt>1e-5){const v=Math.min(9,Math.hypot(root.position.x-lx,root.position.z-lz)/dt),c=anim.cur,t=c&&c.mask!=='upper'&&!GR.test(anim.name)?clamp((v-1.6)/2,0,1):0;hop+=(t-hop)*(1-Math.exp(-dt*(t>hop?70:22)))}
  if(hop>.01){const a=OFF.fR,b=OFF.fL,r=O[a+2]>O[b+2];O[a+1]+=hop*(r?.085:.05);O[b+1]+=hop*(r?.05:.085);O[r?OFF.aL:OFF.aR]+=hop*.25}
  // las manos nunca entran en el tronco: capsula pelvis-hombros que sigue la inclinacion
  const o=OFF.hip,a=O[OFF.hipR]+(O[OFF.spR]+O[OFF.chR])*.5,b=O[OFF.hipR+2]+(O[OFF.spR+2]+O[OFF.chR+2])*.5,J=rig.J.hips,px=O[o],py=J.y+O[o+1]-.04,pz=J.z+O[o+2],h=rig.J.neck.y-J.y-.02,ux=-Math.sin(b),uy=Math.cos(a)*Math.cos(b),uz=Math.sin(a)*Math.cos(b),Rt=def.torsoR??.215;
  for(let i=0;i<2;i++){const k=i?OFF.hL:OFF.hR,g=i?1:-1,x=O[k]-px,y=O[k+1]-py,z=O[k+2]-pz,t=clamp(x*ux+y*uy+z*uz,0,h),ex=x-ux*t,ey=y-uy*t,ez=z-uz*t,d=Math.hypot(ex,ey,ez);if(d<Rt){const m=Rt-d;if(d>.03){O[k]+=ex/d*m;O[k+1]+=ey/d*m;O[k+2]+=ez/d*m}else O[k]+=g*m}}};
 let hop=0,gS=0,gH=0,gSt=0,gHt=0,fl=0,bw=0,tt=0,lx=1e9,lz=0,alpha=1;const flC=new THREE.Color(1,1,1),tA=V(),tB=V(),qA=new THREE.Quaternion(),qB=new THREE.Quaternion(),mI4=new THREE.Matrix4(),qM=new THREE.Matrix4(),scv=V(),hN=V(),hT=V();
 function placeShield(){armS.matrixWorld.decompose(tA,qA,scv);
  hN.set(0,0,1).applyQuaternion(qA);hT.set(.09,-.09,0).applyMatrix4(rig.B.haL.matrixWorld).sub(tA);tA.addScaledVector(hN,clamp(hT.dot(hN)+.05,0,.24));// el puno queda detras de la madera
  if(bw>.001){backS.matrixWorld.decompose(tB,qB,scv);const u=bw*bw*(3-2*bw);tA.lerp(tB,u);tA.x+=Math.sin(u*Math.PI)*.25*Math.cos(root.rotation.y);tA.z-=Math.sin(u*Math.PI)*.25*Math.sin(root.rotation.y);qA.slerp(qB,u)}mI4.copy(root.matrixWorld).invert();holder.matrix.compose(tA,qA,scv).premultiply(mI4);holder.matrix.decompose(holder.position,holder.quaternion,holder.scale);holder.updateMatrixWorld(true)}
 // ---- dedos: def.hands={R,L} postura habitual; clip.hands={R|L:[[t,'postura'],...]} la cambia a lo largo del clip
 const HR=def.hands?.R||'puno',HL=def.hands?.L||(wp.L||sh?'puno':'relajada'),SD=['R','L'],fingers=dt=>{if(!HD)return;const c=anim.cur;for(let i=0;i<2;i++){const s=SD[i];let p=i?HL:HR;if(down)p=(i?wp.L:wp.R)?p:'relajada';else if(i&&sh&&!holder.visible)p='relajada';else if(i&&rig.two>.5)p='puno';const K=!down&&c&&c.hands&&c.hands[s];if(K)for(let j=0;j<K.length;j++)if(anim.t>=K[j][0])p=K[j][1];setHand(rig,s,p,K?24:down?5:14)}updateHands(rig,dt)};
 // ---- ragdoll
 let down=false,auto=false,dT=0;const env={bounds:19.3,colliders:opt.colliders||[]},B1=wp.blade||[.17,1.055];
 const rd=new Ragdoll(rig,{scale:sc,mass:def.mass||80,bounds:env.bounds,colliders:env.colliders,followRoot:true,tools:{R:wp.R?B1[1]*sc*.85:0,L:wp.bladeL?wp.bladeL[1]*sc*.85:0}});
 // recoloca la raiz bajo la cadera mirando segun el cuerpo (los huesos no se mueven en el mundo) y deja preparado el fundido
 const lift=()=>{const up=rd.facingUp;root.rotation.y=rd.heading;root.position.y=0;rd.release(.4);rd.capturePose(anim.O);anim.F.set(anim.O);down=false;return up};
 // tumbado o arrodillandose: ninguna articulacion queda bajo el suelo (se levanta el cuerpo entero lo justo)
 const GB=[['llR',.075],['llL',.075],['hips',.14],['chest',.15],['haR',.05],['haL',.05]].map(a=>[rig.B[a[0]],a[1]*sc]),guard=()=>{rig.model.updateMatrixWorld(true);let d=0;for(let i=0;i<GB.length;i++)d=Math.max(d,GB[i][1]-(GB[i][0].matrixWorld.elements[13]-root.position.y));if(d>0)rig.B.hips.position.y+=Math.min(d,.3)/sc};
 const f={def,rig,root,anim,loco,cloth,CLIPS:clips,weapon:wp,env,shieldMesh:sh,mats,body,
  /** fn(velocidad): se llama en cada apoyo de pie */set onStep(x){H.onStep=x},get onStep(){return H.onStep},
  play(name,o={}){if(down)lift();const c=clips[name];return anim.play(name,{fade:c?.fade??FADE[name]??.08,hold:name==='death',...o})},stop(x){anim.stop(x)},get playing(){return anim.playing},
  /** punto del mundo (Vector3 vivo) al que mira la cabeza, o null */set lookAt(v){rig.lookAt=v},get lookAt(){return rig.lookAt},
  update(dt,rdt=dt){tt+=rdt;
   fingers(dt);if(down){dT+=dt;rd.colliders=env.colliders;rd.update(dt);root.updateMatrixWorld(true);if(auto&&((rd.settled&&dT>.45)||dT>2.4))f.getUp()}
   else{H.run=!!clips[anim.playing]?.run;mst.vx=H.run?0:loco.vx/sc;mst.vz=H.run?Math.max(6.5,loco.vz/sc):loco.vz/sc;{const x=anim.cur&&anim.playing!=='block'?1:Math.min(.6,Math.hypot(loco.vx,loco.vz)*.09);rig.exert+=(x-rig.exert)*(1-Math.exp(-dt*(x>rig.exert?1.2:.22)))}anim.update(dt);if(GR.test(anim.playing||''))guard();if(rd.blending)rd.blend(dt);const c=anim.cur,on=c&&c.back&&anim.t>=c.back[0]&&anim.t<c.back[1];bw=clamp(bw+(on?dt/.13:-dt/.12),0,1);root.updateMatrixWorld(true);if(Math.hypot(root.position.x-lx,root.position.z-lz)>2)rd.resetSample();rd.sample(dt)}
   wp.tick?.(f,dt,rdt);def.tick?.(f,dt,rdt);
   if(cloth){if(Math.hypot(root.position.x-lx,root.position.z-lz)>2)cloth.reset();cloth.update(dt)}lx=root.position.x;lz=root.position.z;if(sh)placeShield();
   const k=1-Math.exp(-rdt*22);gS+=(gSt-gS)*k;gH+=(gHt-gH)*k;const pu=1+.18*Math.sin(tt*2.6);for(let i=0;i<glR.length;i++)glR[i].userData.u.uEmI.value=.5*pu+gS*3.6;if(glL!==glR)for(let i=0;i<glL.length;i++)glL[i].userData.u.uEmI.value=.45*pu+gH*3.2;hardM.userData.u.uEmI.value=.75*pu+Math.max(gS,gH)*1.5;
   if(fl>0)fl=Math.max(0,fl-rdt*6);for(let i=0;i<mats.length;i++){const u=mats[i].userData.u;u.uFlash.value=fl*.85;u.uFlashC.value.copy(flC)}},
  // ---- puntos utiles (mundo)
  bladePoints(b,t){const B=wp.blade||[.17,1.055];rig.weaponR.updateWorldMatrix(true,false);const m=rig.weaponR.matrixWorld;b.set(0,0,B[0]).applyMatrix4(m);t.set(0,0,B[1]).applyMatrix4(m);return b},
  offBladePoints(b,t){const B=wp.bladeL;if(!B)return null;rig.weaponL.updateWorldMatrix(true,false);const m=rig.weaponL.matrixWorld;b.set(0,0,B[0]).applyMatrix4(m);t.set(0,0,B[1]).applyMatrix4(m);return b},
  /** puno en el mundo: 'R' o 'L' */handPos(s,o){return o.setFromMatrixPosition(rig['weapon'+s].matrixWorld)},
  shieldPos(o){return o.setFromMatrixPosition(sh?holder.matrixWorld:rig.weaponL.matrixWorld)},setShieldVisible(b){holder.visible=!!b},get shieldVisible(){return !!sh&&holder.visible},hipsPos(o){return o.setFromMatrixPosition(rig.B.hips.matrixWorld)},
  // ---- aspecto
  setSwordGlow(x){gSt=clamp(x,0,1)},setShieldGlow(x){gHt=clamp(x,0,1)},flash(col,a=1){flC.set(col??0xffffff);fl=clamp(a,0,1)},setDissolve(x){for(const m of mats)m.userData.u.uDis.value=x},
  setVisible(b){if(b&&!root.visible){cloth?.reset();rd.resetSample()}root.visible=!!b},
  /** 1 = opaco; <1 = tramado translucido y oscuro (no recompila) */setAlpha(x){alpha=clamp(x,0,1);const cs=alpha>.45;for(const m of mats)m.userData.u.uAl.value=alpha;for(const a of[body,wm,shm])for(const m of a)m.castShadow=cs},get alpha(){return alpha},
  /** copia sitio, giro y marcha de otro peleador (cambio de clase) */syncFrom(o){root.position.copy(o.root.position);root.rotation.y=o.root.rotation.y;loco.vx=o.loco.vx;loco.vz=o.loco.vz;rd.resetSample();cloth?.reset();return f},
  // ---- trapo
  /** cae como trapo. impulse m/s. o:{auto:true => se levanta solo al asentarse, point, spin} */
  ragdoll(impulse,o={}){if(down){rd.push(impulse,o.point);auto=!!o.auto;return true}anim.stop(0);bw=0;root.updateMatrixWorld(true);rd.start({impulse,point:o.point,spin:o.spin});down=true;auto=!!o.auto;dT=0;return true},
  get ragdolling(){return down},get settled(){return !!(down&&rd.settled)},
  getUp(){if(!down)return null;const n=lift()?'getup_back':'getup_front';anim.play(n,{fade:.32});f.onGetUp?.(n);return n},
  /** vuelve de la muerte a la guardia: sin trapo, opaco, con escudo */reset(){f.resetPose();f.setDissolve(0);f.setAlpha(1);f.setSwordGlow(0);f.setShieldGlow(0);f.setShieldVisible(true);rig.exert=0;f.update(1e-3)},
  /** corta el trapo sin animacion */resetPose(){rd.stop();rd.blending=false;down=false;anim.stop(0);for(const b in rig.B)rig.B[b].scale.setScalar(1);cloth?.reset()},
  /** estatua translucida de la pose actual. userData.setOpacity(x) la desvanece; userData.dispose() */
  ghost(color=emC){root.updateMatrixWorld(true);const mat=new THREE.ShaderMaterial({uniforms:{uC:{value:new THREE.Color(color)},opacity:{value:.5}},vertexShader:GHV,fragmentShader:GHF,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false});Object.defineProperty(mat,'opacity',{get:()=>mat.uniforms.opacity.value,set:x=>{mat.uniforms.opacity.value=x}});const g=new THREE.Group(),sk=[],own=new Map();
   for(const m of body){let s=own.get(m.skeleton);if(!s){m.skeleton.update();s=new THREE.Skeleton(m.skeleton.bones,m.skeleton.boneInverses);s.boneMatrices.set(m.skeleton.boneMatrices.subarray(0,s.boneMatrices.length));s.update=()=>{};own.set(m.skeleton,s);sk.push(s)}const c=new THREE.SkinnedMesh(m.geometry,mat);c.frustumCulled=false;c.bindMode=THREE.DetachedBindMode;c.bind(s,new THREE.Matrix4());g.add(c)}
   const st=m=>{const c=new THREE.Mesh(m.geometry,mat);c.matrixAutoUpdate=false;c.matrix.copy(m.matrixWorld);c.frustumCulled=false;g.add(c)},vis=m=>{for(let o=m;o&&o!==root;o=o.parent)if(!o.visible)return false;return true};for(const m of[...wm,...shm])if(vis(m))st(m);
   g.userData={mat,setOpacity(x){mat.uniforms.opacity.value=x},dispose(){g.removeFromParent();mat.dispose();for(const s of sk)s.dispose()}};return g},
  tris(){let n=0;for(const m of[...body,...wm,...shm])n+=(m.geometry.index?m.geometry.index.count:m.geometry.attributes.position.count)/3;return n}};
 f.update(1e-4,1e-4);return f}
