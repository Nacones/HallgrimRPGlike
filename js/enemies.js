// v3: motor de enemigos. Los tipos viven en foes/*.js (formato en test/ENEMIES_READY); aquí están la malla compartida, la IA, la postura, las habilidades y el trapo.
// Un SkinnedMesh por enemigo (1 draw call), variantes y LOD por índice sobre los mismos vértices, pedazos de cuerpo de un pool: en combate no se crean geometrías, materiales ni programas.
import * as THREE from 'three';
import {REST as REST0,BONES,PARENT,OFF,CH,NEUTRAL,POSE_N,toVec,buildRig,compileClip,sampleClip,Animator,partGeometry,sculptMaterial} from './rig.js';
import {Ragdoll} from './ragdoll.js';
import {autoClips,GAITS} from './foes/kit.js';
import * as BASE from './foes/base.js';
import {props} from './foes/props.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),{clamp,lerp}=THREE.MathUtils,PI=Math.PI,rnd=(a,b)=>a+Math.random()*(b-a);
const wrap=a=>{a%=2*PI;return a>PI?a-2*PI:a<-PI?a+2*PI:a};
/** color de brasas por elemento (HDR suave) y tinte de contorno */
const ELC={fuego:[0xff4a14,0xc2602a],hielo:[0x3fb4ff,0x5f9fd0],rayo:[0xffd21e,0xb8a040],tierra:[0x86c22a,0x7a8c44],sombra:[0x8a35ff,0x7a50c0],luz:[0xffe6b0,0xc8b48c]},DEF=[0xff3b1a,0];
/** máximo de muñecos simulándose a la vez y de habilidades grandes en pantalla */
export const LIMITS={rags:8,big:2,bigGap:.9};
export const ENEMY_TYPES={},ATTACKS={},ENEMY_CLIPS={};
const KITS={},CC={},IV={},POOL={};
// adelanto (s) con que arranca cada segmento respecto a la mano: la cadera manda, el tronco sigue y la cabeza cierra
const LEAD={fR:.05,fL:.05,aR:.05,aL:.05,kR:.05,kL:.05,hip:.05,hipR:.05,spR:.03,chR:.012,hdR:-.025};
function chain(c,k){const n=Math.ceil(c.dur*60),T=new Float32Array(POSE_N),K=[];for(let i=0;i<=n;i++){const t=i/n*c.dur,v=sampleClip(c,t,new Float32Array(POSE_N));for(const ch in LEAD){const x=clamp(t+LEAD[ch]*k*Math.min(1,t/.12)*Math.min(1,(c.dur-t)/.12),0,c.dur);sampleClip(c,x,T);for(let j=0;j<CH[ch];j++)v[OFF[ch]+j]=T[OFF[ch]+j]}K.push({t,v,e:x=>x})}return{...c,K}}
const smooth=x=>x*x*(3-2*x);
/** marcha con apoyo real: el pie apoyado retrocede exactamente a la velocidad del cuerpo (no patina) */
function makeGait(st,type,G){const I=IV[type],O=OFF,TP=PI*2;let w=0,tt=rnd(0,20),dx=0,dz=1,sp=0;
 return(o,dt)=>{o.set(I);tt+=dt;const s=Math.hypot(st.vx,st.vz),ts=1-Math.exp(-dt*12);w+=(Math.min(1,s/.7)-w)*ts;sp+=(s-sp)*(1-Math.exp(-dt*18));if(s>.05){const k=1-Math.exp(-dt*14);dx+=(st.vx/s-dx)*k;dz+=(st.vz/s-dz)*k;const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l}
  const L=G.a+G.b*sp,run=clamp((sp-1.2)/(G.run-1.2),0,1),d=lerp(G.d0,G.d1,run),tr=d*L;st.ph=(st.ph+dt*st.k*s/L)%1;st.w=w;const p=st.ph,c=x=>Math.cos(TP*x),fw=Math.abs(dz),sg=dz<-.2?-1:1;
  // respiración y cambio de peso en guardia
  const q=1-w,sh=Math.sin(tt*.55)+.35*Math.sin(tt*1.27);o[O.hip]+=sh*.03*q;o[O.hipR+2]-=sh*.025*q;o[O.chR+2]+=sh*.03*q;o[O.hipR+1]+=Math.sin(tt*.41)*.05*q;
  for(let i=0;i<2;i++){const f=i?O.fL:O.fR,a=i?O.aL:O.aR,u=(p+i*.5)%1;let z,y=0,pt;if(u<d){const v=u/d;z=.5-v;pt=v<.16?-.3*(1-v/.16)*fw*sg:v>.62?smooth((v-.62)/.38)*(.45+.25*run)*fw*sg:0}
   else{const v=(u-d)/(1-d);z=-.5+smooth(v)*(1-.0)+0;y=Math.sin(PI*Math.pow(v,.78))*G.lift*(.7+.75*run);pt=((v<.45?lerp(.6+.25*run,.1,v/.45):lerp(.1,-.3,(v-.45)/.55))*fw)*sg}
   const rx=o[f],rz=o[f+2];o[f]=lerp(rx,rx*G.w+dx*z*tr,w);o[f+2]=lerp(rz,dz*z*tr+(G.fz||0),w);o[f+1]=lerp(o[f+1],y,w);o[a]=lerp(o[a],pt,w);o[a+1]*=1-.75*w}
  // pelvis: se desplaza sobre el pie de apoyo, gira con la pierna que avanza y cae al recibir el peso
  const cs=c(p-d*.5),up=c(2*(p-lerp(.09,d*.45,run))),con=(p*2)%1,im=Math.exp(-con*7)*(1-Math.exp(-con*40));
  o[O.hip]-=cs*G.sway*w;o[O.hip+1]-=(G.crouch+G.bob*(1+run)*up+G.hit*im)*w;o[O.hipR+1]+=c(p)*G.yaw*w*dz;o[O.hipR+2]+=cs*G.roll*w;
  o[O.spR+2]-=cs*G.roll*.5*w;o[O.chR+2]-=c(p-d*.5-.05)*G.roll*.75*w;o[O.spR+1]-=c(p-.03)*G.yaw*.7*w*dz;o[O.chR+1]-=c(p-.07)*G.yaw*1.1*w*dz;o[O.hdR+1]+=c(p-.05)*G.yaw*.6*w*dz;
  o[O.chR]+=G.hit*1.3*im*w;o[O.hdR]-=G.hit*.9*Math.exp(-Math.max(0,con-.08)*8)*w;const ln=Math.min(sp,5)*G.lean*w;o[O.hipR]+=dz*ln*.5;o[O.spR]+=dz*ln*.35;o[O.hdR]-=dz*ln*.6;o[O.hipR+2]-=dx*ln*.35;
  // braceo opuesto, retrasado respecto a la cadera; la mano sube al adelantarse
  const ar=c(p-.09),A=G.arm*(.6+.6*run)*w;o[O.hR+2]-=ar*A*dz;o[O.hR+1]+=Math.max(0,-ar)*A*.45-G.hit*.7*im*w;o[O.hL+2]+=ar*A*dz;o[O.hL+1]+=Math.max(0,ar)*A*.45-G.hit*.7*im*w}}
function register(kit){const id=kit.id,I=kit.idle,clips={...autoClips(I,kit.body),...kit.clips},t={poiseMax:0,cool:[.8,1.8],big:[4,7],turn:6,emI:2.2,rim:.5,rimC:0xc25a40,stop:1.1,mass:1,scale:1,radius:.45,height:1.8,ring:3.4,reach:2.4,speed:3,walk:1.4,...kit.type,id,tier:kit.tier};
 const K=KITS[id]={cuts:['head','uaR','uaL','ulR','ulL'],variants:[{}],phases:[],blade:[.3,.9],crk:0,ai:'melee',...kit,clips,type:t,G:typeof kit.gait==='string'?GAITS[kit.gait]:{...GAITS.medio,...kit.gait}};
 if(!K.variants.length)K.variants=[{}];const ch={hurtF:-.35,hurtB:-.35,...kit.chain},C=CC[id]={};for(const n in clips){const c=compileClip(clips[n]);C[n]=ch[n]&&!c.dense?chain(c,ch[n]):c}IV[id]=toVec(I,NEUTRAL);
 K.list=[];ATTACKS[id]={};for(const n in kit.attacks){const a={name:n,clip:n,min:0,weight:1,phase:0,track:.13,...kit.attacks[n]};if(!C[a.clip])throw Error(`${id}.${n}: falta el clip ${a.clip}`);a.max??=t.reach;a.hits||=[];const hs=a.hits.map(h=>h.t);a.first??=hs[0]??.5;a.last=Math.max(a.first,...hs);a.len=a.dur??C[a.clip].dur/(a.speed||1);K.list.push(a);ATTACKS[id][n]=hs.length?hs:[a.first]}
 K.hasBig=K.list.some(a=>a.big);K.A=Object.fromEntries(K.list.map(a=>[a.name,a]));ENEMY_TYPES[id]=t;ENEMY_CLIPS[id]=clips;POOL[id]=[]}
const t1=V();
// ================= GEOMETRIA COMPARTIDA, VARIANTES, LOD Y CORTES =================
const XP={wpR:'haR',wpL:'haL',shd:'laL',str:'haL'},par=b=>b in PARENT?PARENT[b]:XP[b]||null;
const TYPES={};
/** LOD por agrupación de vértices: reutiliza los mismos búferes, solo cambia el índice */
function lodIndex(idx,pos,partOf,dom,g){const cell=new Map(),rep=new Map(),out=[];const key=v=>{let k=cell.get(v);if(k===undefined){k=partOf[v]+'|'+dom[v]+'|'+Math.floor(pos[v*3]/g)+'|'+Math.floor(pos[v*3+1]/g)+'|'+Math.floor(pos[v*3+2]/g);if(!rep.has(k))rep.set(k,v);k=rep.get(k);cell.set(v,k)}return k};const seen=new Set();
 for(let i=0;i<idx.length;i+=3){const a=key(idx[i]),b=key(idx[i+1]),c=key(idx[i+2]);if(a===b||b===c||a===c)continue;const s=[a,b,c].sort((x,y)=>x-y).join();if(seen.has(s))continue;seen.add(s);out.push(a,b,c)}return out}
function typeData(type){let T=TYPES[type];if(T)return T;const KT=KITS[type],D=KT.data,rest=D.rest||{};const R=n=>{const a=rest[n]||REST0[n];return V(...a)};
 // reposo de los huesos extra
 const ex={};for(const b of D.bones.slice(BONES.length)){if(rest[b]){ex[b]=V(...rest[b]);continue}const s=b==='wpL'?'L':'R';ex[b]=b==='shd'?R('laL').lerp(R('haL'),.75):b[0]==='w'?R('ha'+s).add(R('ha'+s).sub(R('la'+s)).setLength(.07)):V()}
 const gs=D.parts.map(partGeometry),at={position:3,normal:3,color:3,rme:3,skinIndex:4,skinWeight:4};let nv=0;for(const g of gs)nv+=g.attributes.position.count;const base={};
 for(const k in at){const A0=gs[0].attributes[k],arr=new A0.array.constructor(nv*at[k]);let o=0;for(const g of gs){arr.set(g.attributes[k].array,o);o+=g.attributes[k].array.length}base[k]=new THREE.BufferAttribute(arr,at[k],A0.normalized)}
 const names=D.bones,si=base.skinIndex.array,sw=base.skinWeight.array,pos=base.position.array,partOf=new Uint8Array(nv),dom=new Uint8Array(nv),W=nv>65535?Uint32Array:Uint16Array;const off=[];{let b=0;gs.forEach((g,p)=>{off.push(b);const n=g.attributes.position.count;partOf.fill(p,b,b+n);b+=n})}
 for(let i=0;i<nv;i++){let m=-1;for(let j=0;j<4;j++)if(sw[i*4+j]>m){m=sw[i*4+j];dom[i]=si[i*4+j]}}
 const wCut={};for(const c of KT.cuts){const inS=names.map(b=>{for(let x=b;x;x=par(x))if(x===c)return 1;return 0}),w=wCut[c]=new Float32Array(nv);for(let i=0;i<nv;i++){let s=0;for(let j=0;j<4;j++)if(inS[si[i*4+j]])s+=sw[i*4+j];w[i]=s/255}}
 const geo=(ix,color)=>{const g=new THREE.BufferGeometry();for(const k in at)g.setAttribute(k,k==='color'?color:base[k]);g.setIndex(new THREE.BufferAttribute(new W(ix),1));g.boundingSphere=new THREE.Sphere(V(0,1,0),3);return g};
 const vars=KT.variants.map(v=>{const skip=new Set(v.skip||[]);let color=base.color;if(v.tint){const a=color.array.slice();D.parts.forEach((p,k)=>{const c=v.tint[p.name];if(!c)return;const n=gs[k].attributes.position.count;for(let i=0;i<n;i++)for(let j=0;j<3;j++)a[(off[k]+i)*3+j]*=c[j]});color=new THREE.BufferAttribute(a,3)}
  const main=[],st=[];D.parts.forEach((p,k)=>{if(skip.has(p.name))return;const o=/^stump/.test(p.name)?st:main,a=gs[k].index.array,b=off[k];for(let i=0;i<a.length;i++)o.push(a[i]+b)});
  const all=main.concat(st),cuts={};for(const c of KT.cuts){const w=wCut[c],ix=[];for(let i=0;i<all.length;i+=3){const a=all[i],b=all[i+1],d=all[i+2];if(w[a]+w[b]+w[d]>=1.5)ix.push(a,b,d)}const s=new Set(ix),m=V();for(const v of s)m.add(t1.fromArray(pos,v*3));m.divideScalar(s.size||1);let r=0;for(const v of s)r=Math.max(r,t1.fromArray(pos,v*3).distanceTo(m));cuts[c]={geo:geo(ix,color),c:m,r,bone:names.indexOf(c),tris:ix.length/3}}
  const L0=geo(main,color),L1=geo(lodIndex(main,pos,partOf,dom,KT.lod||.056),color),full=geo(all,color);return{L0,L1,full,cuts,tris:main.length/3,tris1:L1.index.count/3}});
 return TYPES[type]={type,D,ex,vars,tris:vars[0].tris}}
/** la pasada de sombra siempre usa la malla ligera */
const shB=function(r,o,c,sc,g){const l=o.userData.lod;if(l&&g.index!==l){o.userData.ix=g.index;g.index=l}},shA=function(r,o,c,sc,g){if(o.userData.ix){g.index=o.userData.ix;o.userData.ix=null}};
// material: el de rig.js + grietas + estados. uSt=(hielo, fuego, maldición, raíces) 0..1, uSt2=(lento, ciego), uCrk=|x| máx. con grietas
function mkMat(type){const c=KITS[type].type,m=sculptMaterial({emissive:0xff3b1a,rim:c.rim,rimColor:c.rimC,bump:.45,bumpScale:30}),u=m.userData.u,b0=m.onBeforeCompile;Object.assign(u,{uSt:{value:new THREE.Vector4()},uSt2:{value:new THREE.Vector2()},uT:{value:0},uCrk:{value:KITS[type].crk}});
 m.onBeforeCompile=(s,r)=>{b0(s,r);const f=(a,b)=>{if(!s.fragmentShader.includes(a))console.warn('enemigos: ancla de shader ausente',a);s.fragmentShader=s.fragmentShader.replace(a,b)};
  f('uniform float uFlash,','uniform vec4 uSt;uniform vec2 uSt2;uniform float uT,uCrk;uniform float uFlash,');
  f('float roughnessFactor=',`float sF=0.,sB=0.,sR=0.;
if(uSt.x>0.){float g=n3(vP*9.)*.6+n3(vP*31.)*.4;sF=smoothstep(1.-uSt.x*1.25,1.-uSt.x*1.25+.22,g*.75+.25*(1.-vP.y*.45));float ic=pow(abs(n3(vP*22.+3.)-.5)*2.,.6);diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.16,.40,.62),vec3(.78,.92,1.),ic*.8),sF*.88);}
if(uSt.w>0.){float g=n3(vP*7.+5.)*.5+n3(vP*24.)*.5;sR=(1.-smoothstep(uSt.w*1.15-.3,uSt.w*1.15,vP.y+g*.55-.2))*uSt.w;diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.045,.03,.015),vec3(.10,.14,.03),step(.55,g)),sR*.9);}
if(uSt.y>0.){float g=n3(vP*8.+vec3(0.,-uT*.35,0.))*.65+n3(vP*26.+vec3(0.,-uT*.9,0.))*.35;sB=smoothstep(.36,.66,g)*uSt.y;diffuseColor.rgb*=1.-.72*sB;}
diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.34,.22,.5),uSt.z*.75);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.33)))*vec3(.62,.8,1.05),uSt2.x*.55);
float roughnessFactor=mix(1.,.28,sF)*`);
  f('totalEmissiveRadiance+=uEm*vR.z*uEmI;',`{float em=vR.z;if(abs(vP.x)<uCrk&&em<.95&&em>.004){vec3 q=vP*4.6+vec3(n3(vP*11.),n3(vP*11.+7.),n3(vP*11.+19.))*.55;float r1=abs(n3(q)-.5),r2=abs(n3(q*2.3+4.)-.5),w1=max(.020,fwidth(r1)*.75),w2=max(.017,fwidth(r2)*.65);float k=max(1.-smoothstep(w1*.35,w1,r1),(1.-smoothstep(w2*.3,w2,r2))*.55);em=smoothstep(.02,.4,em)*(k*1.15+.035);}
em*=1.-uSt.x*.85;em*=1.-uSt2.y*.8*step(.95,vR.z);totalEmissiveRadiance+=uEm*em*uEmI;
if(uSt.x>0.){totalEmissiveRadiance+=vec3(.05,.17,.30)*sF*(.35+.9*pow(1.-saturate(dot(normalize(vViewPosition),normal)),2.));}
if(uSt.y>0.){float h=n3(vP*30.+vec3(0.,-uT*2.2,0.)),v=abs(n3(vP*13.+vec3(0.,-uT*.6,0.))-.5);totalEmissiveRadiance+=(vec3(1.,.30,.05)*2.6*(1.-smoothstep(.0,.045,v))+vec3(1.,.55,.15)*4.*smoothstep(.84,.94,h))*sB;}
if(uSt.z>0.){float v=abs(n3(vP*8.+vec3(uT*.25,uT*.4,0.))-.5);totalEmissiveRadiance+=vec3(.42,.08,1.)*uSt.z*((1.-smoothstep(.0,.045,v))*1.3+.5*pow(1.-saturate(dot(normalize(vViewPosition),normal)),2.5));}
if(uSt.w>0.){float v=abs(n3(vP*16.)-.5);totalEmissiveRadiance+=vec3(.30,.75,.08)*sR*.55*(1.-smoothstep(.0,.05,v));}}`)};
 m.customProgramCacheKey=()=>'enemigo3';return m}
// ================= VISUAL RECICLABLE =================
function makeVisual(type){const T=typeData(type),D=T.D,KT=KITS[type],c=KT.type,rig=buildRig({scale:c.scale,rest:D.rest||{}}),x={};
 if(D.bones.length>BONES.length){const bones=rig.skeleton.bones.slice(),inv=rig.skeleton.boneInverses.slice(),SOC={wpR:rig.weaponR,wpL:rig.weaponL,shd:rig.shield};for(const b of D.bones.slice(BONES.length)){const o=new THREE.Bone(),r=T.ex[b];o.name=b;if(SOC[b])SOC[b].add(o);else{o.position.copy(r);rig.model.add(o)}bones.push(o);inv.push(new THREE.Matrix4().makeTranslation(-r.x,-r.y,-r.z));x[b]=o}rig.skeleton=new THREE.Skeleton(bones,inv)}
 const sk=rig.skeleton,mat=mkMat(type),mesh=new THREE.SkinnedMesh(T.vars[0].L0,mat);mesh.name='enemy_'+type;mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true;mesh.onBeforeShadow=shB;mesh.onAfterShadow=shA;rig.model.add(mesh);mesh.bind(sk,new THREE.Matrix4());sk.computeBoneTexture();
 const loco={vx:0,vz:0,ph:Math.random(),w:0,k:1},gait=makeGait(loco,type,KT.G);let tt=rnd(0,9);Object.assign(rig.anat,KT.anat);
 const v={type,T,KT,rig,mesh,mat,u:mat.userData.u,loco,x,dirty:true};const up=THREE.Skeleton.prototype.update;sk.update=()=>{if(v.dirty){v.dirty=false;up.call(sk)}}; // quieto = cero CPU y cero subidas
 v.anim=new Animator(rig,{},(o,dt)=>{gait(o,dt);tt+=dt;KT.additive?.(null,o,tt,loco.w)});v.anim.clips=CC[type];v.rd=new Ragdoll(rig,{followRoot:false,...KT.rag});return v}
function setVariant(v,i){const a=v.T.vars;v.va=a[i%a.length];v.lod=0;v.mesh.geometry=v.va.L0;v.mesh.userData.lod=v.va.L1.index}
function resetVisual(v){for(const b of v.rig.skeleton.bones)b.scale.setScalar(1);const u=v.u;u.uFlash.value=0;u.uDis.value=0;u.uEmI.value=v.KT.type.emI;v.mesh.castShadow=true;v.mesh.visible=true;u.uSt.value.set(0,0,0,0);u.uSt2.value.set(0,0);v.rd.stop();v.rd.blending=false;v.rd.resetSample();v.rig.lookAt=null;v.rig.exert=0;v.rig.st.init=0;v.rig.root.matrixWorldAutoUpdate=true;v.rig.model.position.set(0,0,0);v.rig.root.rotation.set(0,0,0);v.anim.cur=null;v.anim.name=null;v.anim.fT=1;v.anim.O.set(IV[v.type]);v.loco.vx=v.loco.vz=0;v.loco.k=1;v.anim.onEvent=null;v.anim.additive=null;v.dirty=true;if(v.x.orb){v.x.orb.scale.setScalar(1e-4);v.x.arw.scale.setScalar(1e-4)}}
// ---- pedazos: SkinnedMesh con la geometría del corte (compartida) y un esqueleto congelado en la pose del golpe. Mismo programa que el enemigo vivo.
const GIBS=[],GN=28;let gibMade=0;const ID4=new THREE.Matrix4();
function makeGib(){const sk=new THREE.Skeleton(Array.from({length:32},()=>new THREE.Bone()),Array.from({length:32},()=>new THREE.Matrix4()));sk.computeBoneTexture();sk.update=()=>{};const T=typeData('melee'),m=new THREE.SkinnedMesh(T.vars[0].cuts.head.geo,mkMat('melee'));m.bindMode='detached';m.bind(sk,ID4);m.frustumCulled=false;m.castShadow=m.receiveShadow=true;m.boundingBox=new THREE.Box3();m.boundingSphere=new THREE.Sphere();m.userData.free=true;m.userData.sharedGeometry=true;m.userData.dispose=()=>{if(m.userData.free)return;m.userData.free=true;m.removeFromParent();GIBS.push(m)};gibMade++;return m}
// dibuja una vez, fuera de cuadro, cada malla que pueda aparecer en combate (variantes, LOD, cortes): deja búferes y VAO listos para todos los programas
let warmG=null;function warmGeos(scene){if(!GIBS[0])return;const G=warmG=new THREE.Group(),src=GIBS[0];let left=0;G.name='enemy_warm';for(const t in KITS)for(const a of typeData(t).vars){const add=(g,l)=>{const m=new THREE.SkinnedMesh(g,src.material);m.bindMode='detached';m.bind(src.skeleton,ID4);m.frustumCulled=false;m.castShadow=m.receiveShadow=true;m.position.y=-60;if(l){m.userData.lod=a.L1.index;m.onBeforeShadow=shB;m.onAfterShadow=shA}left++;m.onAfterRender=()=>{if(--left<=0)G.visible=false};G.add(m)};add(a.L0,1);add(a.L1,1);add(a.full,1);for(const c in a.cuts)if(a.cuts[c].tris)add(a.cuts[c].geo)}scene.add(G)}
/** En la carga: crea visuales, pedazos y objetos que caen, y compila sombreadores. n = mínimo por tipo. */
export function prewarmEnemies(scene,renderer,camera,n=2){const vs=[],want={1:Math.max(n,8),2:Math.max(n,4),3:Math.max(n,2),4:Math.max(n,2),5:1};for(const t in KITS)while(POOL[t].length<want[KITS[t].tier]){const v=makeVisual(t);setVariant(v,POOL[t].length);resetVisual(v);POOL[t].push(v)}
 while(gibMade<GN)GIBS.push(makeGib());const pr=props(scene);
 if(renderer&&camera){for(const t in POOL)for(const v of POOL[t]){scene.add(v.rig.root);vs.push(v.rig.root);renderer.initTexture?.(v.rig.skeleton.boneTexture)}for(const g of GIBS){scene.add(g);vs.push(g);renderer.initTexture?.(g.skeleton.boneTexture)}pr.show(true);renderer.compile(scene,camera);for(const o of vs)scene.remove(o);pr.show(false);warmGeos(scene)}}
// ================= TEMPORALES =================
const tC=new THREE.Color(),t2=V(),t3=V(),t4=V(),mA=new THREE.Matrix4(),mB=new THREE.Matrix4(),mC=new THREE.Matrix4(),UP=V(0,1,0),FW=V(0,0,1),ONE=V(1,1,1),RED=new THREE.Color(1,.16,.04),WHITE=new THREE.Color(1,.86,.74);
const PATH={};for(const b of BONES){const a=[];for(let x=b;x;x=PARENT[x])a.unshift(x);PATH[b]=a}
function boneInModel(rig,b,out){out.identity();const p=PATH[b];for(let i=0;i<p.length;i++){const o=rig.B[p[i]];o.updateMatrix();out.multiply(o.matrix)}return out}
/** matriz del arma (empuñadura, hoja por +Z) en espacio del modelo */
function sockInModel(rig,s,out){boneInModel(rig,'ha'+s,out);const w=s==='R'?rig.weaponR:rig.weaponL;w.updateMatrix();return out.multiply(w.matrix)}
let UID=0,lastBig=-9,bigTime=0,bloodT=-9,bloodN=0;const RAGS=new Set();
/** hueco para otro muñeco: si está lleno, asienta el que más tiempo lleva en el suelo */
function ragSlot(){for(const e of RAGS)if(!e.v.rd.active||e.v.rd.settled||e.disposed)RAGS.delete(e);if(RAGS.size<LIMITS.rags)return true;let b=null;for(const e of RAGS)if(e.dead&&e.v.rd.ground>.4&&(!b||e.v.rd.ground>b.v.rd.ground))b=e;if(!b)return false;if(b.v.rd.freeze)b.v.rd.freeze();else b.v.rd.settled=true;RAGS.delete(b);return true}
let visN=0,visC=0,visT=-1; // visibles en el fotograma anterior: decide LOD y sombras
// visibilidad: proyección barata con la cámara que pasa main en ctx.camera (un cálculo de matriz por fotograma)
const VPm=new THREE.Matrix4();let vpT=-1;
function onScreen(ctx,p,h){const c=ctx.camera;if(!c)return true;if(vpT!==ctx.time){vpT=ctx.time;VPm.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse)}const e=VPm.elements,y=h*.5,w=e[3]*p.x+e[7]*y+e[11]*p.z+e[15];if(w<=0)return false;const X=(e[0]*p.x+e[4]*y+e[8]*p.z+e[12])/w,Y=(e[1]*p.x+e[5]*y+e[9]*p.z+e[13])/w;return X>-1.22&&X<1.22&&Y>-1.3&&Y<1.3}
class Enemy{
 constructor(scene,type,{x=0,z=0,element=null,variant}={}){const KT=KITS[type];if(!KT)throw Error('enemigo desconocido: '+type);const c=KT.type;this.scene=scene;this.props=props(scene);
  const v=this.v=POOL[type].pop()||makeVisual(type);this.id=++UID;setVariant(v,variant??this.id);resetVisual(v);this.type=type;this.kit=KT;this.c=c;this.tier=KT.tier;this.label=c.label;this.root=v.rig.root;this.pos=this.root.position.set(x,0,z);this.vel=V();this.walkV=V();this.lunge=V();this.dir=V(0,0,1);
  this.hp=this.maxHp=c.hp;this.radius=c.radius;this.height=c.height;this.dead=this.removed=this.attacking=this.engaged=this.disposed=false;this.windup=0;this.swinging=false;
  this.time=0;this.stateT=0;this.stateD=0;this.cool=rnd(.3,1.3);this.side=Math.random()<.5?-1:1;this.sideT=rnd(1,3);this.ringK=rnd(.88,1.2);this.hopCd=1;this.poise=0;this.poiseMax=c.poiseMax;this.poiseT=0;this.flash=0;this.emK=0;this.engT=0;this.stepS=1;
  this.exposed=0;this.expD=0;this.phase=0;this.phases=KT.phases;this.casting=null;this.bigT=0;this.bigCd=rnd(1.2,3);this.cds={};this.lastAtk=null;this.atk=null;this.tl=[];this.teles=[];this.tasks=[];this.jmp=null;this.goV=V();this.going=false;this.guardN=0;this.guardT=0;this.ccT=0;
  this.sx=this.sz=this.svx=this.svz=0;this.ry=this.root.rotation.y=Math.atan2(-x,-z)||0;this.dieRy=0;this.nock=this.orb=0;this.ctx=null;this.cutN=0;this.look=V();this.first=true;this.pd=9;
  this.element=ELC[element]?element:null;this.mark=null;this.status={burn:0,freeze:0,root:0,slow:0,blind:0,curse:0};this.slowK=.5;this.fz=this.bn=this.cu=this.ro=this.sl=this.bl=0;this.aware=KT.tier>=3;this.wT=rnd(0,2);this.wA=rnd(0,6);this.animDt=this.id*.0037%.03;this.vis=true;this.stunT=this.ragT=this.downT=0;this.slept=false;this.thud=false;this.bx=this.bz=0;this.blT=0;
  {const E=ELC[this.element]||DEF;v.u.uEm.value.setHex(E[0]);v.u.uRimC.value.setHex(c.rimC);if(E[1])v.u.uRimC.value.lerp(tC.setHex(E[1]),.6)}
  v.anim.onEvent=null;v.anim.additive=O=>this.additive(O);
  scene.add(this.root);this.set('spawn',CC[type].rise.dur);v.anim.play('rise',{fade:.001});v.rig.model.position.y=-c.height*1.05;v.anim.update(0)}
 set(s,d=0){this.state=s;this.stateT=0;this.stateD=d}
 // reaccion direccional: muelle amortiguado sumado a cualquier animacion
 additive(O){const x=this.sx,z=this.sz;O[OFF.hip]+=x*.1;O[OFF.hip+2]+=z*.1;O[OFF.hipR]+=z*.12;O[OFF.spR]+=z*.3;O[OFF.chR]+=z*.42;O[OFF.hdR]+=z*.5;O[OFF.hipR+2]-=x*.1;O[OFF.spR+2]-=x*.28;O[OFF.chR+2]-=x*.36;O[OFF.chR+1]+=x*.3;O[OFF.hdR+2]-=x*.4;
  if(!this.dead){O[OFF.hR]+=x*.16;O[OFF.hR+2]+=z*.16;O[OFF.hL]+=x*.16;O[OFF.hL+2]+=z*.16}}
 impulse(dir,k){const s=Math.sin(this.ry),c=Math.cos(this.ry);this.svx+=(dir.x*c-dir.z*s)*k;this.svz+=(dir.x*s+dir.z*c)*k}
 // ================= API de habilidades (ver test/ENEMIES_READY) =================
 sfx(n,p){this.ctx?.sfx?.(n,p||this.pos)}
 shake(a){this.ctx?.shake?.(a)}
 at(t,fn){this.tl.push({t,fn})}
 every(a,b,step,fn){let i=0;for(let t=a;t<=b+1e-6;t+=step){const k=i++;this.at(t,()=>fn(k))}}
 aim(max=20,lead=0){const p=this.look,v=this.ctx?.player?.vel;const o=V(p.x+(v?.x||0)*lead,0,p.z+(v?.z||0)*lead),x=o.x-this.pos.x,z=o.z-this.pos.z,d=Math.hypot(x,z);if(d>max){o.x=this.pos.x+x/d*max;o.z=this.pos.z+z/d*max}const b=(this.ctx?.bounds??19.3)-.3;o.x=clamp(o.x,-b,b);o.z=clamp(o.z,-b,b);return o}
 face(ry){this.ry=ry??Math.atan2(this.look.x-this.pos.x,this.look.z-this.pos.z);this.root.rotation.y=this.ry;this.dir.set(Math.sin(this.ry),0,Math.cos(this.ry))}
 tele(shape,pos,o={}){const sk=this.status.slow>0?this.slowK:1,d=(o.dur??.8)/sk,h=this.ctx?.fx?.telegraph?.(shape,pos,{dir:this.dir,element:this.element,...o,dur:d})||{pos:V(pos.x,.03,pos.z),dir:V().copy(o.dir||this.dir),end(){}};h.until=this.time+d;this.teles.push(h);if(this.sfxT!==this.time){this.sfxT=this.time;this.sfx(o.unblockable?'telegraph':'telegraph_parry')}return h}
 area(o){return this.ctx?.areaHit?.({e:this,element:this.element,dir:this.dir,...o,pos:o.pos||this.pos})??'miss'}
 melee(o){const p=V().copy(this.pos);if(o.fwd)p.addScaledVector(this.dir,o.fwd);this.emK=1;this.sfx('enemy_swing');return this.ctx?.meleeHit?.({range:this.c.reach,arc:2,heavy:false,...o,e:this,pos:p,dir:this.dir.clone()})}
 jump(p,t0,t1,h=2){this.jmp={x:p.x,z:p.z,t0,t1,h,sx:0,sz:0,on:false}}
 go(x,z){this.goV.set(x,0,z);this.going=true}
 anim(n,{fade=.1,speed=1,hold=false}={}){this.v.anim.play(n,{fade,speed,hold,out:.2})}
 shoot(kind,{from,dir,speed=9,dmg=10,heavy=false}={}){const f=from||V(this.pos.x,1.2,this.pos.z).addScaledVector(this.dir,this.radius+.3);this.ctx?.spawnProjectile?.({kind,from:f,dir:V().copy(dir||this.dir),speed,dmg,owner:this,heavy,element:this.element})}
 summon(type,x,z){return this.ctx?.spawnEnemy?.(type,{x,z,element:this.element})}
 blink(p){const f=this.ctx?.fx;f?.burst?.('ash',t2.copy(this.pos).setY(1),UP,1.4);const b=(this.ctx?.bounds??19.3)-this.radius;this.pos.x=clamp(p.x,-b,b);this.pos.z=clamp(p.z,-b,b);this.walkV.set(0,0,0);this.lunge.set(0,0,0);this.v.rig.st.init=0;this.v.rd.resetSample();this.face();f?.burst?.('spawn',t2.copy(this.pos).setY(.05),UP,1.2)}
 slam(p,r=2){const f=this.ctx?.fx,q=V(p.x,.04,p.z);f?.ring?.(q,{color:ELC[this.element]?.[0]??0xff3b1a,r0:.3,r1:r*1.15,dur:.4,y:.05});f?.burst?.('stone',q,UP,.6+r*.3);f?.burst?.('dust',q,UP,.6+r*.4);f?.decal?.('crack',q,r*1.1,this.dir);this.sfx(r>2.3?'slam_huge':'brute_slam',p);this.shake(.2+r*.1)}
 expose(s){this.expD=Math.max(this.expD,s)}
 finish(){this.fin=true}
 task(fn,end){this.tasks.push({fn,end,t:0})}
 after(s,fn){this.task((dt,t)=>{if(t<s)return true;fn();return false})}
 /** anillo sólido en movimiento: pega una vez a quien toca la banda fuera de los huecos */
 wave(p,{r0=.5,r1=10,speed=7,w=.8,gap=null,gaps=gap?[gap]:[],dmg=40,heavy=true,unblockable=true}={}){const pos=V(p.x,0,p.z),dur=Math.abs(r1-r0)/speed,fx=this.ctx?.fx,h=fx?.shockring?.(pos,{r0,r1,dur,w,element:this.element,gap:gaps[0]?gaps[0][1]*2:0,gapDir:gaps[0]?gaps[0][0]:0,gaps:gaps.map(g=>[g[0],g[1]*2])});if(!h)fx?.ring?.(pos,{color:0xff3b1a,r0,r1,dur,y:.06});let hit=false;
  this.task((dt,t)=>{const r=r0+(r1-r0)*Math.min(1,t/dur),q=this.ctx?.player;if(q&&!hit){const x=q.pos.x-pos.x,z=q.pos.z-pos.z,d=Math.hypot(x,z);if(Math.abs(d-r)<w/2+.2){const a=Math.atan2(x,z);if(!gaps.some(g=>Math.abs(wrap(a-g[0]))<g[1])&&this.area({shape:'ring',pos,r:r+w/2,r0:Math.max(0,r-w/2),dir:V(x,0,z).normalize(),dmg,heavy,unblockable})!=='miss')hit=true}}return t<dur},()=>h?.end?.())}
 fall(p,{delay=1,r=1.5,dmg=50,kind='rock',scale=1,heavy=true,unblockable=true}={}){const pos=V(p.x,0,p.z);this.ctx?.fx?.telegraph?.('circle',pos,{r,dur:delay,unblockable,element:this.element});this.props.drop(kind,pos.x,pos.z,delay,scale);this.after(delay,()=>{this.area({shape:'circle',pos,r,dmg,heavy,unblockable});const f=this.ctx?.fx,q=V(pos.x,.04,pos.z);f?.burst?.(kind==='rock'?'stone':'sparks',q,UP,1.1*scale);f?.burst?.('dust',q,UP,.9);f?.decal?.('crack',q,r*.9,this.dir);this.sfx(kind==='rock'?'brute_slam':'swords_fall',pos);this.shake(.14)})}
 runTasks(dt){const L=this.tasks;for(let i=L.length;i--;){const k=L[i];if(!k)continue;k.t+=dt;if(!k.fn(dt,k.t)){k.end?.();const j=L.indexOf(k);if(j>=0)L.splice(j,1)}}}
 // ================= estados =================
 /** burn, freeze, root, slow, blind, curse. seg<=0 lo quita. Los fuertes resisten el control: dura menos, no se repite enseguida y no corta una habilidad en curso */
 applyStatus(n,sec=1,pow){if(this.dead||this.disposed||!(n in this.status))return;const S=this.status;if(!(sec>0)){S[n]=0;return}
  if(this.tier>=3&&(n==='freeze'||n==='root'||n==='blind')){if(this.casting||this.ccT>0){if(n!=='blind')this.applyStatus('slow',sec*.6,.35);return}sec=Math.min(sec*.5,this.tier>=5?.7:1.3);this.ccT=sec+5}
  S[n]=Math.max(S[n],sec);if(n==='slow')this.slowK=clamp(1-(pow>0&&pow<1?pow:.5)*(this.tier>=3?.5:1),.15,.9);
  if(n==='freeze'&&this.state!=='rag'&&this.state!=='getup'&&this.state!=='spawn'){const a=this.v.anim;this.lunge.set(0,0,0);this.walkV.set(0,0,0);if(this.state==='attack'||this.state==='hop'){this.endAttack();a.fT=1;a.F.set(a.O);this.set('move');a.cur=null;a.fT=0;a.fD=.3}else this.endAttack()}
  if(n==='root')this.lunge.set(0,0,0);if(n==='blind')this.blT=0}
 /** true mientras el ragdoll vivo manda sobre la posición */
 get ragdolling(){return this.state==='rag'}
 setMark(el){this.mark=el||null}
 // el ciego cree ver al héroe en otro sitio y ataca al aire
 percep(ctx,out){const p=ctx.player.pos;out.set(p.x,0,p.z);if(this.status.blind>0){if((this.blT-=this.dtK)<0){this.blT=rnd(.7,1.3);const a=rnd(0,6.28),r=rnd(3,5);this.bx=Math.cos(a)*r;this.bz=Math.sin(a)*r}out.x+=this.bx;out.z+=this.bz}return out}
 // percepción: ve de cerca y de frente, oye golpes y se contagia la alerta dentro del grupo
 sense(dt,ctx,dist,off){if(this.aware){if(dist>30&&this.status.blind<=0&&this.tier<3)this.aware=false;return}if((this.wT-=dt)>0&&dist>7)return;this.wT=rnd(.25,.5);if(dist<9||(dist<17&&Math.abs(off)<1.25))this.alert(ctx,0)}
 alert(ctx,n){if(this.aware)return;this.aware=true;this.cool=Math.max(this.cool,rnd(.2,.8));if(n<2&&ctx)for(const o of ctx.enemies)if(o!==this&&!o.dead&&!o.aware&&o.alert&&o.pos.distanceToSquared(this.pos)<64)o.alert(ctx,n+1)}
 update(dt,ctx){if(this.removed||this.disposed)return;this.ctx=ctx;const c=this.c,KT=this.kit,v=this.v,p=ctx.player,first=this.first,S=this.status;this.first=false;this.dtK=dt;this.props.update(ctx.time,dt);if(warmG&&!warmG.visible){warmG.removeFromParent();warmG=null}if(visT!==ctx.time){visT=ctx.time;visC=visN;visN=0;if(ctx.time<lastBig)lastBig=-9;bigTime=ctx.time}
  for(const k in S)if(S[k]>0)S[k]=Math.max(0,S[k]-dt);this.time+=dt;if(this.exposed>0)this.exposed=Math.max(0,this.exposed-dt);if(this.ccT>0)this.ccT-=dt;if(this.tasks.length){this.runTasks(dt);if(this.disposed)return}
  if(this.state==='rag'||(this.dead&&v.rd.active)){this.updateRag(dt,ctx);return}
  const frozen=S.freeze>0&&!this.dead&&this.state!=='spawn',sk=S.slow>0?this.slowK:1,real=dt;dt*=sk;v.loco.k=1/sk;if(!frozen)this.stateT+=dt;
  if(first){ctx.fx?.burst?.('spawn',t2.set(this.pos.x,.05,this.pos.z),UP,c.scale);this.sfx(this.tier>=5?'boss_intro':this.tier>=4?'brute_roar':'enemy_spawn');KT.onSpawn?.(this,ctx)}
  const see=this.percep(ctx,this.look),dx=see.x-this.pos.x,dz=see.z-this.pos.z,dist=Math.hypot(dx,dz)||1e-4,nx=dx/dist,nz=dz/dist,want=Math.atan2(dx,dz),live=ctx.ai!==false&&p.alive!==false;let off=wrap(want-this.ry);
  if(live)this.sense(dt,ctx,dist,off);const ai=live&&this.aware;let mx=0,mz=0,turn=0;this.going=false;
  if(!frozen){this.cool-=dt;this.hopCd-=dt;this.bigCd-=dt;if(this.bigT>0&&this.state!=='attack')this.bigT-=dt;if(this.guardT>0)this.guardT-=dt;for(const k in this.cds)if(this.cds[k]>0)this.cds[k]-=dt;if((this.poiseT-=dt)<0&&this.state!=='stun')this.poise=Math.max(0,this.poise-dt*(this.tier>=3?this.poiseMax*.13:16))}
  if(!frozen)switch(this.state){
   case'spawn':{const u=clamp(this.stateT/(this.stateD*.78),0,1);v.rig.model.position.y=-c.height*1.05*(1-(1-(1-u)**3));turn=3;if(this.stateT>=this.stateD)this.set('move');break}
   case'move':{turn=c.turn;if(!ai){this.engaged=false;if(!live){turn=0;break}
     // ronda: pasea cerca de donde apareció, con pausas
     if((this.sideT-=dt)<0){this.sideT=rnd(1.5,4);this.wA=Math.random()<.4?9:rnd(0,6.28);if(Math.abs(this.pos.x)>ctx.bounds-3||Math.abs(this.pos.z)>ctx.bounds-3)this.wA=Math.atan2(-this.pos.x,-this.pos.z)}
     if(this.wA<8){mx=Math.sin(this.wA)*c.walk*.55;mz=Math.cos(this.wA)*c.walk*.55;off=wrap(this.wA-this.ry);turn=c.turn*.25}else turn=0;break}
    if((this.sideT-=dt)<0){this.sideT=rnd(1.2,3);this.side=this.freeSide(ctx,nx,nz)}
    const near=Math.abs(this.pos.x)>ctx.bounds-.9||Math.abs(this.pos.z)>ctx.bounds-.9;
    // 1) cerebro propio  2) habilidad grande  3) básicos por turnos
    if(this.tier>=3||KT.brain){const big=this.bigReady(ctx);let a=KT.brain?.(this,ctx,{dist,off,big});if(a===undefined&&big&&Math.abs(off)<.9)a=this.pick(ctx,dist,true);if(a){this.startAttack(a);break}}
    if(KT.ai==='ranged'){
     if(CC[this.type].hop&&dist<2.9&&this.hopCd<=0&&S.root<=0){this.hopCd=rnd(2.6,4);this.set('hop',CC[this.type].hop.dur);v.anim.play('hop',{fade:.05});let ax=-nx,az=-nz;if(near){const q=1.15*this.side;ax=-nx*Math.cos(q)-nz*Math.sin(q);az=nx*Math.sin(q)-nz*Math.cos(q)}this.lunge.set(ax*7.5,0,az*7.5);break}
     const R=c.ring*this.ringK,k=clamp((dist-R)/1.6,-1,1);mx=nx*k-nz*this.side*.55;mz=nz*k+nx*this.side*.55;if(near&&k<0){mx+=-this.pos.x*.05;mz+=-this.pos.z*.05}const l=Math.hypot(mx,mz)||1,sp=(k<-.4||k>.6?c.speed*(dist>13?1.2:1):c.walk)/l;mx*=sp;mz*=sp;
     if(this.cool<=0&&dist>1.6&&dist<c.reach&&this.vis&&Math.abs(off)<.5&&this.token(ctx)){const a=this.clear(ctx,dist,nx,nz)&&this.pick(ctx,dist,false);if(a)this.startAttack(a);else this.cool=.35}
    }else if(this.engaged){this.engT+=dt;const r=c.reach;
     if(Math.abs(off)<.45){const a=this.pick(ctx,dist,false);if(a){this.startAttack(a);break}}
     if(dist>=r*.92){mx=nx*c.speed;mz=nz*c.speed}if(this.engT>4||S.root>0&&dist>r){this.engaged=false;this.cool=rnd(.4,1)}
    }else{const R=c.ring*this.ringK;if(dist>R+1.3){ // de lejos corre y abre el frente: cada uno flanquea por su lado; el adelantado espera al grupo
       const far=clamp((dist-R)/9,0,1),sp=c.speed*(dist>R+3?1+.22*far:.75)*(far>.35&&this.tier<3&&this.leader(ctx,dist)?.72:1),q=this.side*(.22+.3*far*(this.ringK-.7));mx=(nx-nz*q)*sp;mz=(nz+nx*q)*sp}
     else{const k=clamp((dist-R)*1.4,-1,1),w=c.walk;mx=(nx*k-nz*this.side*.85)*w;mz=(nz*k+nx*this.side*.85)*w;if(near)this.sideT-=dt*2}
     if(this.cool<=0&&dist<R+3&&this.token(ctx)){this.engaged=true;this.engT=0}}
    if(mx||mz){this.steer(ctx,mx,mz);mx=t3.x;mz=t3.z}
    break}
   case'hop':if(this.stateT>=this.stateD){this.set('move');this.cool=Math.min(this.cool,.25)}turn=c.turn;break;
   case'attack':{const a=this.A,f=a.first,T=this.stateT;turn=T<f-a.track?(a.turn??c.turn*.75):a.turnBetween&&T>f+.05&&T<a.last-.1?a.turnBetween:0;
    this.windup=T<f?clamp(T/f,0,1):0;if(!a.big&&KT.ai!=='ranged'&&T<f-.1&&dist>c.stop+.5){mx=nx*c.walk*.8;mz=nz*c.walk*.8}
    const L=this.tl;for(let i=0;i<L.length;i++){const k=L[i];if(k.fn&&T>=k.t){const fn=k.fn;k.fn=null;fn();if(this.state!=='attack'||this.A!==a)break}}
    if(this.state!=='attack')break;const j=this.jmp;if(j&&T>=j.t0){if(!j.on){j.on=true;j.sx=this.pos.x;j.sz=this.pos.z}const u=clamp((T-j.t0)/(j.t1-j.t0),0,1),e=u*(1.25-.25*u);this.pos.x=lerp(j.sx,j.x,e);this.pos.z=lerp(j.sz,j.z,e);v.rig.model.position.y=4*j.h*u*(1-u);if(u>=1){this.jmp=null;v.rig.model.position.y=0}}
    a.tick?.(this,dt,T,ctx);if(this.state!=='attack')break;if(this.going){mx=this.goV.x;mz=this.goV.z}
    if(this.attacking&&T>a.last+.05&&!a.big)this.attacking=false;this.swinging=T>f-.1&&T<a.last+.16;
    if(this.fin||(a.dur?T>=a.dur:!v.anim.playing||T>12)){const x=this.expD||a.expose||0;this.endAttack();this.expD=0;this.cool=rnd(c.cool[0],c.cool[1]);if(x>0){this.exposed=x;this.set('recover',x);v.anim.play('recover',{fade:.18})}else{if(v.anim.playing)v.anim.stop(.2);this.set('move')}}break}
   case'getup':if(this.stateT>=this.stateD){this.set('move');this.cool=Math.max(this.cool,rnd(.2,.6))}break;
   case'hurt':case'stun':case'recover':if(this.stateT>=this.stateD){v.anim.stop(.22);this.set('move');this.cool=Math.max(this.cool,rnd(.15,.5))}break;
   case'dead':this.updateDead(dt);break}
  if(this.disposed||this.state==='rag'||v.rd.active)return;
  {const m=v.rig.model.position;if(this.state!=='spawn'&&!this.dead&&m.y<0)m.y=Math.min(0,m.y+dt*9);if(m.y>0&&!this.jmp)m.y=Math.max(0,m.y-dt*11)}
  if(S.root>0&&!this.jmp?.on){mx=mz=0;this.lunge.set(0,0,0)}
  KT.onUpdate?.(this,dt,ctx);if(this.state==='rag'||this.disposed)return;
  this.move(real,ctx,mx*sk,mz*sk,dist,nx,nz);
  if(turn&&!this.dead&&!frozen){this.ry+=clamp(off*Math.min(1,dt*turn*1.6),-turn*dt,turn*dt);this.ry=wrap(this.ry)}this.root.rotation.y=this.ry;this.dir.set(Math.sin(this.ry),0,Math.cos(this.ry));
  this.look.y=1.35;v.rig.lookAt=ai&&(this.state==='move'||this.state==='spawn'||this.state==='attack')?this.look:null;v.rig.exert=this.state==='recover'?1.6:this.attacking||this.engaged?1:.25;
  // muelle de impacto
  if(this.sx||this.sz||this.svx||this.svz){const k=170,d=15,n=dt>.02?2:1,h=Math.min(dt,.05)/n;for(let i=0;i<n;i++){this.svx+=(-k*this.sx-d*this.svx)*h;this.svz+=(-k*this.sz-d*this.svz)*h;this.sx=clamp(this.sx+this.svx*h,-1.3,1.3);this.sz=clamp(this.sz+this.svz*h,-1.3,1.3)}if(Math.abs(this.sx)+Math.abs(this.sz)+(Math.abs(this.svx)+Math.abs(this.svz))*.02<1e-3)this.sx=this.sz=this.svx=this.svz=0}
  // LOD de animación: fuera de cámara 11-20 Hz y sin dibujar; el cadáver sin trapo deja de calcularse al acabar su clip
  const vis=this.see(ctx,p),still=this.dead&&(!v.anim.cur||v.anim.done)&&v.anim.fT>=1,per=!vis?(this.pd>16?.09:.05):0;this.animDt+=dt;let did=false;
  if(!frozen&&!still&&(this.animDt>=per||first)){const ad=Math.min(this.animDt,.1);this.animDt=0;did=true;v.anim.update(ad);if(this.disposed)return;if(v.rd.blending)v.rd.blend(ad);if(vis&&!v.rd.active)v.rd.sample(ad);else v.rd.resetSample();if(v.x.str)this.bow(ad)}
  if(this.state==='rag'||v.rd.active)return;
  if(frozen){this.animDt=0;v.rig.model.position.x=S.freeze<.5?Math.sin(this.time*70)*.012:0}else if(v.rig.model.position.x)v.rig.model.position.x=0;
  const mv=vis&&!still||did;if(mv)v.dirty=true;v.rig.root.matrixWorldAutoUpdate=mv;this.glow(real)}
 /** visibilidad, malla LOD y sombra solo de cerca */
 see(ctx,p){const v=this.v,vis=this.vis=onScreen(ctx,this.pos,this.height),pd=this.pd=Math.hypot(p.pos.x-this.pos.x,p.pos.z-this.pos.z);v.mesh.visible=vis;if(vis){visN++;const cr=visC>24,far=this.tier>=3?14:cr?6.5:10,l=this.cutN?2:pd>far+(v.lod===1?-.6:.6)||this.dead&&v.rd.settled&&pd>4?1:0;if(l!==v.lod){v.lod=l;v.mesh.geometry=l===2?v.va.full:l?v.va.L1:v.va.L0}
   v.mesh.castShadow=(this.tier>=3||pd<(cr?9:13)+(v.mesh.castShadow?.8:0))&&v.u.uDis.value<.4}return vis}
 freeSide(ctx,nx,nz){let a=0;for(const o of ctx.enemies){if(o===this||o.dead||o.kit?.ai==='ranged')continue;const x=o.pos.x-this.pos.x,z=o.pos.z-this.pos.z,d=x*x+z*z;if(d<20)a+=(x*-nz+z*nx)/(d+1)}return Math.abs(a)>.12?(a>0?-1:1):Math.random()<.5?-this.side:this.side}
 leader(ctx,dist){let ahead=0,behind=0;for(const o of ctx.enemies){if(o===this||o.dead||!o.aware||o.kit?.ai==='ranged')continue;const d=Math.hypot(o.pos.x-this.look.x,o.pos.z-this.look.z);if(d<dist-1)ahead++;else if(d<dist+9&&d>dist+2.5)behind++}return !ahead&&behind>0}
 // rodea columnas: desvía la marcha por la tangente -> t3
 steer(ctx,mx,mz){t3.set(mx,0,mz);const C=ctx.colliders,l=Math.hypot(mx,mz);if(!C||l<.05)return;const ux=mx/l,uz=mz/l;for(let i=0;i<C.length;i++){const o=C[i],x=o.x-this.pos.x,z=o.z-this.pos.z,al=x*ux+z*uz;if(al<-.2||al>2.6+o.r)continue;const la=x*uz-z*ux,R=o.r+this.radius+.25;if(Math.abs(la)>=R)continue;const sg=la>0?-1:1,k=(1-Math.abs(la)/R*.5)*clamp(1.6-(al-o.r)/2.2,.3,1.4);const vx=ux+uz*sg*k,vz=uz-ux*sg*k,m=l/(Math.hypot(vx,vz)||1);t3.set(vx*m,0,vz*m);return}}
 // ================= elección de ataque =================
 /** cupo de habilidades grandes: nunca más de 2 a la vez, separadas, y solo si el jugador puede verlas venir */
 bigReady(ctx){if(this.bigCd>0||!this.vis||this.pd>22||ctx.time-lastBig<LIMITS.bigGap||!this.kit.hasBig)return false;let n=0;for(const o of ctx.enemies)if(o!==this&&!o.dead&&(o.casting||o.bigT>0)&&++n>=LIMITS.big)return false;return true}
 pick(ctx,dist,big){let sum=0,r=null;for(const a of this.kit.list){if(!!a.big!==big||a.manual||dist<a.min||dist>a.max||a.phase>this.phase||this.cds[a.name]>0||a.when&&!a.when(this,ctx,dist))continue;const w=a.weight*(a.name===this.lastAtk?.35:1);sum+=w;if(Math.random()*sum<w)r=a.name}return r}
 // turnos: los pequeños comparten maxAttackers y ceden uno mientras hay una habilidad grande; los fuertes llevan su propia cuenta
 token(ctx){let n=0,g=0,big=0;const E=ctx.enemies,m=ctx.maxAttackers??4;for(let i=0;i<E.length;i++){const o=E[i];if(o===this||o.dead)continue;if(o.casting){big++;continue}if(o.engaged||o.attacking){if(o.tier>=3)g++;else n++}}if(this.tier>=3)return m>0&&g<2;return n+g<(big?Math.min(m,Math.max(2,m-1)):m)}
 clear(ctx,dist,nx,nz){const C=ctx.colliders;if(C)for(let i=0;i<C.length;i++){const o=C[i],x=o.x-this.pos.x,z=o.z-this.pos.z,l=x*nx+z*nz;if(l>0&&l<dist&&Math.abs(x*nz-z*nx)<o.r+.12)return false}return true}
 startAttack(n){const a=this.kit.A[n],ct=CC[this.type];if(!a)throw Error(this.type+': ataque desconocido '+n);this.endAttack();this.atk=n;this.A=a;this.lastAtk=n;this.attacking=true;this.engaged=true;this.fin=false;this.expD=0;this.set('attack');this.v.anim.play(a.clip,{fade:.1,out:.2,speed:a.speed||1,hold:!!a.dur&&!ct[a.clip].loop});
  if(a.cd)this.cds[n]=rnd(a.cd[0],a.cd[1]);if(a.big){this.casting=n;this.bigT=a.hold??.4;const b=this.c.big;this.bigCd=a.len+rnd(b[0],b[1])*(this.phase?.8:1);lastBig=bigTime}
  if(!a.run)this.at(.1,()=>this.sfx('enemy_wind'));
  for(const l of a.lunge||[])this.at(l.t,()=>{if(this.status.root>0)return;const d=Math.hypot(this.look.x-this.pos.x,this.look.z-this.pos.z);this.lunge.copy(this.dir).multiplyScalar(l.v??clamp((d-1)*7,0,9))});
  for(const h of a.hits){const fp=()=>{const p=V(this.pos.x,0,this.pos.z);return h.fwd?p.addScaledVector(this.dir,h.fwd):p};
   if(h.tele){const t0=Math.max(0,h.t-h.tele);let H=null;this.at(t0,()=>{H=this.tele(h.shape&&h.shape!=='melee'?h.shape:'cone',fp(),{dir:this.dir,r:h.r??h.range,r0:h.r0,len:h.len,w:h.w,arc:h.arc,dur:h.t-t0,unblockable:h.unblockable})});this.every(t0+.03,h.t-a.track,.03,()=>{if(H?.pos){const q=fp();H.pos.x=q.x;H.pos.z=q.z;H.dir?.copy?.(this.dir)}})}
   this.at(h.t,()=>{this.windup=0;this.emK=1;if(!h.shape||h.shape==='melee')this.melee(h);else{this.sfx('enemy_swing');this.area({...h,pos:fp()})}})}
  a.run?.(this,this.ctx||{})}
 endAttack(){for(const h of this.teles)if(h.until>this.time+.02)h.end?.();this.teles.length=0;this.tl.length=0;this.jmp=null;this.attacking=this.engaged=this.swinging=false;this.casting=null;this.fin=false;this.windup=0;this.nock=this.orb=0}
 // ================= ragdoll vivo y cadáver =================
 startRag(imp,point,spin){const v=this.v,rd=v.rd,ctx=this.ctx;RAGS.add(this);rd.bounds=ctx?.bounds??19.3;rd.colliders=ctx?.colliders||null;this.endAttack();this.lunge.set(0,0,0);v.rig.model.position.x=0;if(v.rig.model.position.y<0&&v.rig.model.position.y>-.3)v.rig.model.position.y=0;t2.copy(this.vel).multiplyScalar(.45).add(this.walkV);rd.start({vel:t2,impulse:imp,point,spin,stiff:this.dead?26:48});if(this.cutN)for(const b of this.kit.cuts)if(v.rig.B[b].scale.x<.5)rd.sever(b);
  this.slept=false;this.vel.set(0,0,0);this.walkV.set(0,0,0);v.loco.vx=v.loco.vz=0;v.rig.lookAt=null;this.thud=false;this.sx=this.sz=this.svx=this.svz=0;if(v.x.arw)v.x.arw.scale.setScalar(1e-4)}
 /** lanza al enemigo en ragdoll vivo; se levanta solo */
 launch(dir,power=5,knock=0,point){if(this.dead||this.disposed||this.removed)return;const m=this.c.mass>2,I=V().copy(dir).setY(0).normalize().multiplyScalar(power*.75+knock*.35);I.y=power*.5+1;this.status.freeze=0;
  if(this.state==='rag'){this.v.rd.push(I.multiplyScalar(.8),point);this.downT=Math.max(this.downT,.3);this.thud=false;return}
  if(!ragSlot()){this.vel.addScaledVector(I,.6);this.stagger(I.setY(0).normalize(),.6);return}
  if(this.state==='spawn')this.v.rig.model.position.y=0;this.set('rag');this.ragT=0;this.downT=m?.5:rnd(.25,.6);this.startRag(I,point||V(this.pos.x,this.height*.62,this.pos.z),V(rnd(-1,1),rnd(-2.5,2.5),rnd(-1,1)))}
 updateRag(dt,ctx){const v=this.v,rd=v.rd,c=this.c;this.ragT+=dt;this.stateT+=dt;
  if(this.dead&&rd.settled&&this.slept&&!this.vel.x&&!this.vel.z){RAGS.delete(this);this.see(ctx,ctx.player);this.root.matrixWorldAutoUpdate=false;this.updateDead(dt);if(this.vis)this.glow(dt);return} // asentado: ni física, ni matrices, ni subida de huesos
  rd.hipsPos(t2);const b=(ctx.bounds??19.3)-this.radius,hx=t2.x,hz=t2.z;this.pos.x=clamp(hx,-b,b);this.pos.z=clamp(hz,-b,b);const C=ctx.colliders;if(C)for(const o of C){const x=this.pos.x-o.x,z=this.pos.z-o.z,l=Math.hypot(x,z),R=o.r+this.radius;if(l<R&&l>1e-4){this.pos.x=o.x+x/l*R;this.pos.z=o.z+z/l*R}}
  if(this.dead&&(this.vel.x||this.vel.z)){t2.copy(this.vel).multiplyScalar(.6);if(t2.lengthSq()>1&&(!rd.settled||ragSlot())){RAGS.add(this);rd.push(t2);this.slept=false}this.vel.set(0,0,0)}else if(!this.dead&&this.vel.lengthSq()>.02){const k=dt*7;for(let i=0;i<21;i++){rd.v[i*3]+=this.vel.x*k*.5;rd.v[i*3+2]+=this.vel.z*k*.5}this.vel.multiplyScalar(Math.exp(-dt*7))} // agujero negro y arrastres
  this.see(ctx,ctx.player);this.root.rotation.y=this.ry;rd.update(dt);if(v.x.str)this.bow(dt);v.dirty=true;this.slept=rd.settled;this.root.matrixWorldAutoUpdate=true;
  if(!this.thud&&rd.grounded){this.thud=true;this.sfx('body_fall');ctx.fx?.burst?.('dust',t2.set(this.pos.x,.05,this.pos.z),UP,c.scale*.8);if(this.dead&&ctx.gore!==false)ctx.fx?.decal?.('blood',t2.set(hx,.02,hz),1.1*c.scale)}
  if(this.dead)this.updateDead(dt);else if(this.ragT>.45&&(rd.settled||rd.grounded&&rd.speed<.7)){if((this.downT-=dt)<0&&this.status.freeze<=0&&!(this.stunT>0))this.getUp()}
  if(this.stunT>0)this.stunT-=dt;this.glow(dt)}
 getUp(){const v=this.v,rd=v.rd,up=rd.facingUp;RAGS.delete(this);this.ry=this.root.rotation.y=rd.heading;rd.release(.42);rd.capturePose(v.anim.O);v.anim.fT=1;const n=up?'getup_back':'getup_front';v.rig.st.init=0;const d=v.anim.play(n,{fade:.36,out:.2});this.set('getup',d*.92);this.animDt=0;this.dir.set(Math.sin(this.ry),0,Math.cos(this.ry));this.cool=Math.max(this.cool,.5)}
 move(dt,ctx,mx,mz,dist,nx,nz){const air=this.jmp?.on,w=this.walkV,a=this.going?1:1-Math.exp(-dt*(this.c.mass>2?4.5:9)),P=this.pos,c=this.c;w.x+=(mx-w.x)*a;w.z+=(mz-w.z)*a;
  if(!this.going&&this.kit.ai!=='ranged'&&this.state==='attack'&&dist<c.stop+.15){const k=this.lunge.x*nx+this.lunge.z*nz;if(k>0){this.lunge.x-=nx*k;this.lunge.z-=nz*k}}
  if(air)w.set(0,0,0);else{P.x+=(w.x+this.lunge.x+this.vel.x)*dt;P.z+=(w.z+this.lunge.z+this.vel.z)*dt}const f=Math.exp(-dt*7),g=Math.exp(-dt*5.5);this.lunge.multiplyScalar(f);this.vel.x*=g;this.vel.z*=g;this.vel.y=0;if(this.vel.x*this.vel.x+this.vel.z*this.vel.z<1e-6)this.vel.set(0,0,0);
  if(!this.dead&&!air){const E=ctx.enemies,r=this.radius;for(let i=0;i<E.length;i++){const o=E[i];if(o===this||o.dead||o.removed||o.state==='rag')continue;const x=P.x-o.pos.x,z=P.z-o.pos.z,R=r+o.radius+.12,q=x*x+z*z;if(q<R*R){const l=Math.sqrt(q);let ux,uz;if(l>1e-3){ux=x/l;uz=z/l}else{ux=Math.sin(this.id*2.4);uz=Math.cos(this.id*2.4)}const m=o.c?o.c.mass/(o.c.mass+c.mass):.5,k=(R-l)*Math.min(1,dt*14)*m*1.6;P.x+=ux*k;P.z+=uz*k}}
   const R=(ctx.player.radius??.4)+r*.9;if(ctx.player.alive!==false&&!this.going){const x=P.x-ctx.player.pos.x,z=P.z-ctx.player.pos.z,l=Math.hypot(x,z);if(l<R&&l>1e-3){const k=(R-l)*Math.min(1,dt*18)/l;P.x+=x*k;P.z+=z*k}}}
  if(!air){const C=ctx.colliders;if(C)for(let i=0;i<C.length;i++){const o=C[i],x=P.x-o.x,z=P.z-o.z,R=o.r+this.radius,q=x*x+z*z;if(q<R*R){const l=Math.sqrt(q)||1e-3;P.x=o.x+x/l*R;P.z=o.z+z/l*R}}}
  const b=(ctx.bounds??19.3)+.4-this.radius;P.x=clamp(P.x,-b,b);P.z=clamp(P.z,-b,b);P.y=0;
  const s=Math.sin(this.ry),k=Math.cos(this.ry),L=this.v.loco,q=(this.state==='move'||this.state==='attack')&&!air?1/c.scale:0;L.vx=(w.x*k-w.z*s)*q;L.vz=(w.x*s+w.z*k)*q;
  if(this.kit.stomp&&q&&L.w>.4){const st=L.ph<.5?1:-1;if(st!==this.stepS&&(this.stepS=st,this.vis)){this.sfx('step');ctx.fx?.burst?.('dust',t2.set(P.x,.03,P.z),UP,.5)}}}
 fire(a,da=0,dmg){const ctx=this.ctx,p={pos:this.look,vel:ctx.player.vel},arrow=a==='shoot',sp=arrow?14:7.5,from=V();this.nock=this.orb=0;this.emK=1;boneInModel(this.v.rig,arrow?'haL':'haR',mA);from.setFromMatrixPosition(mA).multiplyScalar(this.c.scale).applyAxisAngle(UP,this.ry).add(this.pos);from.y=clamp(from.y,1.0,1.35);
  const d=Math.hypot(p.pos.x-from.x,p.pos.z-from.z),lead=d/sp*(arrow?.55:.3),dir=V(p.pos.x+(p.vel?.x||0)*lead-from.x,0,p.pos.z+(p.vel?.z||0)*lead-from.z);if(d<.8||dir.lengthSq()<1e-4)dir.copy(this.dir);dir.normalize();const o=wrap(Math.atan2(dir.x,dir.z)-this.ry);if(Math.abs(o)>.5)dir.set(Math.sin(this.ry+Math.sign(o)*.5),0,Math.cos(this.ry+Math.sign(o)*.5));if(da)dir.applyAxisAngle(UP,da);
  this.sfx(arrow?'bow':'bolt');this.impulse(dir,arrow?-1.5:1);ctx.spawnProjectile?.({kind:arrow?'arrow':'bolt',from,dir,speed:sp,dmg:dmg??(arrow?10:14),owner:this,heavy:false,element:this.element})}
 // cuerda, flecha y orbe (huesos extra en espacio del modelo)
 bow(dt){const{rig,x,T}=this.v,R=T.ex,w=!!x.wpL;if(w)sockInModel(rig,'L',mA);else boneInModel(rig,'haL',mA);const s=x.str,o=w?R.wpL:rig.J.haL,armGone=rig.B.uaL.scale.x<.5||rig.B.spine.scale.x<.5;
  if(armGone){s.scale.setScalar(1e-4);x.arw.scale.setScalar(1e-4);x.orb.scale.setScalar(1e-4);s.position.setFromMatrixPosition(mA);return}
  s.scale.setScalar(1);s.quaternion.setFromRotationMatrix(mA);t2.copy(R.str).sub(o).applyMatrix4(mA);
  boneInModel(rig,'haR',mB);t3.set(-.052,-.052,.03).applyMatrix4(mB);
  if(this.nock){s.position.copy(t3);t4.setFromMatrixPosition(mA).sub(t3);x.arw.position.copy(t3);x.arw.quaternion.setFromUnitVectors(FW,t4.normalize());x.arw.scale.setScalar(1)}else{s.position.lerp(t2,Math.min(1,dt*40+(this.state==='attack'?0:1)));x.arw.scale.setScalar(1e-4)}
  if(this.orb){this.orb=Math.min(1,this.orb+dt/.65);t3.set(-.1,-.1,.07).applyMatrix4(mB);x.orb.position.copy(t3);x.orb.scale.setScalar(Math.max(1e-3,this.orb*(1.35+.14*Math.sin(this.time*38))))}else x.orb.scale.setScalar(1e-4)}
 /** acerca this[k] a 1 o 0 y recorta el resto */
 ez(k,on,a){const x=this[k]+=((on?1:0)-this[k])*a;return x<.004?0:x}
 glow(dt){const u=this.v.u,c=this.c,S=this.status,a=Math.min(1,dt*7);u.uSt.value.set(this.ez('fz',S.freeze>0,a),this.ez('bn',S.burn>0,a),this.ez('cu',S.curse>0,a),this.ez('ro',S.root>0,a));u.uSt2.value.set(this.ez('sl',S.slow>0,a),this.ez('bl',S.blind>0,a));u.uT.value=this.time;
  this.emK=Math.max(0,this.emK-dt*3.5);this.flash=Math.max(0,this.flash-dt*7);let em=c.emI,fl=0;
  if(this.state==='attack'){const w=this.windup;em+=w*w*(this.A.big?8:11)+this.emK*7;const left=this.A.first-this.stateT;if(left>0&&left<.2)fl=(this.kit.ai==='ranged'?.09:.18)*Math.sin((1-left/.2)*PI)}
  else if(this.state==='stun'||this.state==='recover')em*=.35+.35*Math.sin(this.time*17)*Math.sin(this.time*7);else if(this.dead)em*=Math.max(0,1-this.stateT*.8);else if(this.state==='spawn')em*=1+3*(1-this.stateT/this.stateD);
  if(this.phase&&!this.dead)em*=1+.35*this.phase;u.uEmI.value=em;if(this.flash>fl){u.uFlashC.value.copy(WHITE);u.uFlash.value=this.flash*.28}else{u.uFlashC.value.copy(RED);u.uFlash.value=fl}}
 // ================= recibir golpes =================
 stagger(D,sec){this.endAttack();const front=D.dot(this.dir)<=0,n=front?'hurtF':'hurtB',base=CC[this.type][n].dur,d=Math.max(sec,base*.65);this.v.anim.play(n,{fade:.03,out:.16,speed:base/d});this.set('hurt',d);this.lunge.set(0,0,0)}
 breakPoise(D){this.poise=this.poiseMax;this.endAttack();this.lunge.set(0,0,0);this.exposed=2.5;this.set('stun',2.5);this.v.anim.play('stun',{fade:.1});this.impulse(D,14);this.sfx('poise_break');this.shake(.3);this.after(2.5,()=>{this.poise=0});this.bigCd=Math.max(this.bigCd,3)}
 hit(h={}){const{dmg=0,dir=null,knock=0,stagger,heavy=false,point=null,launch=0,element=null}=h;if(this.dead||this.removed||this.disposed)return{killed:false};
  const D=t4.copy(dir||this.dir);if(!dir)D.negate();D.y=0;if(D.lengthSq()<1e-6)D.copy(this.dir).negate();D.normalize();const c=this.c,m=c.mass>2?.3:1/c.mass,dot=stagger===0&&!knock;
  if(this.ctx)this.alert(this.ctx,0);
  // guardia: para de frente los golpes ligeros sin elemento; al quinto se le abre, y un pesado la tumba
  const G=this.kit.guard;if(G&&!dot&&!heavy&&!element&&!launch&&this.guardT<=0&&(this.state==='move'||this.state==='attack'&&this.A.guard)&&!(this.status.freeze>0)&&D.dot(this.dir)<-Math.cos(G.arc/2)){this.guardN++;this.impulse(D,6);this.vel.addScaledVector(D,knock*m*.4);if(this.guardN>=(G.hits||5)){this.guardN=0;this.guardT=G.down||1.6;this.stagger(D,.9);this.exposed=1.2;return{killed:false,blocked:true,broke:true}}this.cool=Math.min(this.cool,.15);return{killed:false,blocked:true}}
  if(G&&heavy){this.guardT=G.down||1.6;this.guardN=0}
  this.kit.onHit?.(this,h);this.hp=Math.max(0,this.hp-dmg);this.flash=dot?.18:heavy?.62:.42;
  if(this.hp<=0){this.kill(D,heavy,{knock,launch,point});return{killed:true}}
  while(this.phase<this.phases.length&&this.hp/this.maxHp<=this.phases[this.phase]){this.phase++;this.bigCd=Math.min(this.bigCd,.6);this.sfx('boss_phase');this.kit.onPhase?.(this,this.phase,this.ctx||{})}
  if(this.state==='rag'){if(!dot){t2.copy(D).multiplyScalar(knock*.35);t2.y=Math.max(launch*.5,knock*.12);this.v.rd.push(t2,point)}return{killed:false}}
  let broke=false;if(this.poiseMax&&this.state!=='stun'&&this.state!=='spawn'){this.poise+=dmg*(dot?.25:heavy?1.5:1);if(!dot)this.poiseT=2.2;broke=this.poise>=this.poiseMax}
  if(this.tier>=3){this.vel.addScaledVector(D,Math.min(knock*m*.45,1.6)*(this.status.root>0?.15:1));if(!dot)this.impulse(D,(heavy?9:4)*(c.mass>2?.6:1));const fly=launch>=5&&c.mass<=2;if(broke){if(fly){this.poise=0;this.launch(D,launch*.8,knock,point)}else this.breakPoise(D)}else if(fly&&this.state==='stun')this.launch(D,launch*.7,knock,point);return{killed:false,broke}}
  if(launch>0&&this.state!=='spawn'){this.poise=0;this.launch(D,launch,knock,point);return{killed:false,broke}}
  this.vel.addScaledVector(D,knock*m*(this.status.root>0?.15:1));if(!dot)this.impulse(D,heavy?17:10);
  const st=stagger===true?.4:stagger===undefined?(heavy?.5:.3):+stagger||0;if(this.state==='stun'||this.state==='recover'||this.state==='getup'||this.status.freeze>0||this.state==='spawn')return{killed:false,broke};
  if(st>0&&(!this.poiseMax||broke||heavy)){this.poise=0;this.stagger(D,Math.max(st,.28))}
  return{killed:false,broke}}
 stun(sec=1.5,force=false){if(this.dead||this.removed||this.disposed||!(sec>0))return;if(this.tier>=3&&!force){if(this.state!=='stun'&&this.state!=='spawn'){this.poise+=this.poiseMax*.12*Math.min(sec,2);this.poiseT=2.2;if(this.poise>=this.poiseMax&&this.state!=='rag')this.breakPoise(V().copy(this.dir).negate())}return}
  this.endAttack();this.lunge.set(0,0,0);if(this.state==='rag'||this.state==='getup'){this.stunT=Math.max(this.stunT||0,sec*.6);return}if(this.state==='stun'){this.stateD=Math.max(this.stateD,this.stateT+sec);return}this.set('stun',sec);this.v.anim.play('stun',{fade:.12});this.impulse(t2.copy(this.dir).negate(),9)}
 /** el jugador ha parado su golpe */
 parried(sec=2.2){if(this.dead||this.disposed||this.state==='rag')return;if(this.tier<=2){this.guardT=2.5;this.stun(sec);return}const D=V().copy(this.dir).negate();this.poise+=this.poiseMax*.4;this.poiseT=3;if(this.poise>=this.poiseMax){if(this.state!=='stun')this.breakPoise(D);return}if(this.state==='attack'){this.impulse(D,12);if(!this.casting){this.stagger(D,1.2);this.exposed=1.2}}}
 kill(dir,heavy=false,{knock=0,launch=0,point=null}={}){if(this.dead||this.removed||this.disposed)return;const D=V().copy(dir||this.dir);if(!dir)D.negate();D.y=0;if(D.lengthSq()<1e-6)D.copy(this.dir).negate();D.normalize();const ctx=this.ctx,v=this.v,big=this.c.mass>2;
  this.hp=0;this.dead=true;this.exposed=0;this.bigT=0;for(const k in this.status)if(k!=='burn')this.status[k]=0;this.endAttack();this.lunge.set(0,0,0);const was=this.state;this.set('dead');this.flash=.5;const P=V(this.pos.x,this.height*.6,this.pos.z),K=clamp((heavy?4.6:2.3)+knock*.28+launch*.45,1.5,9);
  if(was!=='rag'&&(ctx?.ragdoll===false||!ragSlot())){const back=D.dot(this.dir)<=0;this.dieRy=Math.atan2(back?-D.x:D.x,back?-D.z:D.z);v.anim.play(back?'deathB':'deathF',{fade:.05,hold:true,speed:rnd(.92,1.1)*(heavy?1.12:1)});this.vel.addScaledVector(D,(heavy?4.5:2)*(big?.35:1))}
  else{const I=V(D.x*K,(heavy?1.6:.5)+launch*.6,D.z*K);if(was==='rag'){if(v.rd.settled)ragSlot();RAGS.add(this);this.slept=false;v.rd.push(I,point)}else{if(big)I.multiplyScalar(1.5);this.startRag(I,point||V(this.pos.x,this.height*.66,this.pos.z),V(D.z,0,-D.x).multiplyScalar(heavy?1.6:.7).setY(rnd(-1.5,1.5)))}}
  // en una matanza la sangre se reparte: las primeras explotan, el resto salpica
  const now=ctx?.time??0;if(now-bloodT>.12||now<bloodT){bloodT=now;bloodN=0}bloodN++;const q=bloodN<=3;ctx?.fx?.burst?.(q?'bloodBig':'blood',P,D,(heavy?1.3:.8)*this.c.scale*(q?1:.8));if(bloodN<=5)this.sfx('enemy_die');this.kit.onDeath?.(this,ctx||{});
  if(heavy&&ctx&&ctx.gore!==false&&ctx.fx?.gib){this.dismember(D);if(bloodN<=3)this.sfx('gore')}}
 dismember(d){const r=Math.random(),C=this.kit.cuts;if(C.includes('spine')&&r<.28){this.sever('spine',d);return}
  const L=r<.62?['head']:[];if(r>.5||Math.random()<.45)L.push(Math.random()<.5?'uaR':'uaL');if(!L.length||Math.random()<.35)L.push(Math.random()<.5?'ulR':'ulL');if(bloodN>4)L.length=1;for(const b of L)this.sever(b,d)}
 /** corta un hueso: un pedazo del pool copia las matrices actuales de los huesos (ni hornea vértices ni crea geometría) */
 sever(b,d=this.dir){const v=this.v,B=v.rig.B[b],c=v.va.cuts[b],fx=this.ctx?.fx;if(!c||!c.tris||!B||B.scale.x<.5)return null;const m=fx?.gib?GIBS.pop()||(gibMade<GN?makeGib():null):null;this.root.updateMatrixWorld(true);
  const sk=v.rig.skeleton;mA.multiplyMatrices(sk.bones[c.bone].matrixWorld,sk.boneInverses[c.bone]);const C=V().copy(c.c).applyMatrix4(mA),R=c.r*this.c.scale;
  if(m){m.userData.free=false;mC.makeTranslation(-C.x,-C.y,-C.z);const A=m.skeleton.boneMatrices;for(let i=0;i<sk.bones.length;i++){mA.multiplyMatrices(sk.bones[i].matrixWorld,sk.boneInverses[i]).premultiply(mC);mA.toArray(A,i*16)}m.skeleton.boneTexture.needsUpdate=true;
   m.geometry=c.geo;const u=m.material.userData.u;u.uEmI.value=.5;u.uDis.value=0;u.uFlash.value=0;u.uEm.value.copy(v.u.uEm.value);u.uRimC.value.copy(v.u.uRimC.value);u.uRim.value=v.u.uRim.value;u.uCrk.value=v.u.uCrk.value;u.uSt.value.copy(v.u.uSt.value);u.uT.value=this.time;m.position.copy(C);m.quaternion.identity();m.scale.setScalar(1);m.visible=true;m.name='gib_'+b;const k=R*.62;m.boundingBox.min.setScalar(-k);m.boundingBox.max.setScalar(k);m.boundingSphere.center.set(0,0,0);m.boundingSphere.radius=R;m.userData.radius=Math.min(.25,R*.4)}
  B.scale.setScalar(1e-4);this.cutN++;v.dirty=true;v.lod=2;v.mesh.geometry=v.va.full;if(v.rd.active)v.rd.sever(b);
  if(m){const h=this.c.mass>2?.7:1,big=b==='spine'?.7:1,vel=V(d.x*rnd(2,4.2)+rnd(-1.4,1.4),rnd(2.8,5)*big,d.z*rnd(2,4.2)+rnd(-1.4,1.4)).multiplyScalar(h);fx.gib(m,vel,V(rnd(-9,9),rnd(-6,6),rnd(-9,9)).multiplyScalar(big))}if(bloodN<=5)fx?.burst?.('blood',C,d,1.1);return m}
 updateDead(dt){const T=this.stateT;if(!this.v.rd.active)this.ry+=wrap(this.dieRy-this.ry)*Math.min(1,dt*14);const u=this.v.u,s=this.c.mass>2?3:2.7;if(T>s)u.uDis.value=Math.min(1,(T-s)/(4-s));if(T>=4&&!this.tasks.length){this.removed=true;this.root.visible=false}else if(T>=4)this.v.mesh.visible=false}
 /** puntos del arma en mundo, para estelas (usar mientras e.swinging). s='L' = arma izquierda (null si no hay) */
 bladePoints(a,b,s='R'){const B=s==='L'?this.kit.bladeL:this.kit.blade;if(!B)return null;sockInModel(this.v.rig,s,mA);a.set(0,0,B[0]);b.set(0,0,B[1]);for(let i=0;i<2;i++){const o=i?b:a;o.applyMatrix4(mA).multiplyScalar(this.c.scale).applyAxisAngle(UP,this.ry).add(this.pos);o.y+=this.v.rig.model.position.y}return a}
 dispose(){if(this.disposed)return;this.endAttack();for(const k of this.tasks)k.end?.();this.tasks.length=0;RAGS.delete(this);this.disposed=this.removed=true;const v=this.v;this.root.removeFromParent();this.root.visible=true;resetVisual(v);if(POOL[this.type].length<30)POOL[this.type].push(v);else{v.mat.dispose();v.rig.skeleton.dispose()}}
}
export function createEnemy(scene,type,opts){return new Enemy(scene,type,opts)}
/** [triángulos cerca, lejos] por variante */
export const enemyTris=t=>typeData(t).vars.map(a=>[a.tris,a.tris1]);
// ================= REGISTRO =================
for(const k of[BASE.melee,BASE.archer,BASE.brute])register(k);
for(const id of['huskarl','berserker','nigromante','jarl']){let m;try{m=await import(`./foes/${id}.js`)}catch(e){console.info(`enemigos: sin ${id} (${String(e.message||e).slice(0,140)})`);continue}try{register(m.default)}catch(e){console.error('enemigos: '+id,e)}}
{const o=Object.entries(ENEMY_TYPES).sort((a,b)=>a[1].tier-b[1].tier);for(const[k]of o)delete ENEMY_TYPES[k];for(const[k,v]of o)ENEMY_TYPES[k]=v}
