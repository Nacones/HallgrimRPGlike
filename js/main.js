// Núcleo v2: bucle, 5 clases intercambiables, elementos y reacciones, proyectiles, zonas, parry y cámara.
// Balance: CFG (aquí), BASIC y SKILLS (skills.js), ventajas y reacciones (elements.js).
import * as THREE from 'three';
import {createFighter} from './fighter.js';import {createEnemy,prewarmEnemies,ENEMY_TYPES} from './enemies.js';import {createRoom,createPost} from './room.js';import {createFX} from './fx.js';import {createUI} from './ui.js';import {createAudio} from './audio.js';
import {EL,ELS,effect,reactionOf,REACTIONS} from './elements.js';import {SKILLS,BASIC,PASSIVE} from './skills.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),clamp=THREE.MathUtils.clamp,TAU=Math.PI*2,rnd=(a,b)=>a+Math.random()*(b-a);
const TEST=location.search.includes('test');
export const CFG={bounds:19.3,blockSpeed:2.3,hp:200,stamina:100,staRegen:34,parryWindow:.2,maxEnemies:40,cam:[14.6,17.2,14.6],radius:.42,markTime:6,swapCd:.6,dash:{cd:.5,sta:16,time:.2,speed:21}};
const IDS=['guerrero','cazador','sacerdote','brujo','picaro'],SKEY={fuego:'Q',hielo:'E',rayo:'R',tierra:'F',sombra:'C',luz:'V'},CODE={KeyQ:'fuego',KeyE:'hielo',KeyR:'rayo',KeyF:'tierra',KeyC:'sombra',KeyV:'luz'};
const LABEL={guerrero:['Guerrero','Hallgrim'],cazador:['Cazador','Ylva'],sacerdote:['Sacerdote','Osvald'],brujo:['Brujo','Morvane'],picaro:['Pícaro','Sigrun']};
const opts={parryReflect:true,parryStun:true,parrySlow:true,parryCounter:true,enemyAI:true,godMode:false,noCooldown:false,hitboxes:false,autoSpawn:false,gore:true,ragdoll:true,classSwapFree:true,shake:.7,volume:.7,musicVol:.5,quality:'auto'};
const canvas=document.getElementById('game'),prog=(f,t)=>{const b=document.getElementById('loadb'),s=document.getElementById('loadt');if(b){b.style.width=f*100+'%';if(t)s.textContent=t}return new Promise(r=>setTimeout(r,16))};
await prog(.1,'Levantando el salón…');
const renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(24,1,1,110);
const room=createRoom(scene,renderer);await prog(.25,'Encendiendo los seis elementos…');
const fx=createFX(scene,camera,room);const fighters={};
for(let i=0;i<IDS.length;i++){const id=IDS[i];await prog(.32+i*.11,'Despertando: '+['Hallgrim','Ylva','Osvald','Morvane','Sigrun'][i]+'…');const def=(await import(`./classes/${id}.js`)).default;const f=fighters[id]=createFighter(scene,def);f.setVisible(false)}
let hero=fighters.guerrero,cls='guerrero',B=BASIC.guerrero;hero.setVisible(true);
await prog(.88,'Afinando los cuernos…');
const post=createPost(renderer,scene,camera),audio=createAudio();
let dpr=Math.min(devicePixelRatio||1,1.5);
function resize(){const w=innerWidth,h=innerHeight;renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);camera.aspect=w/h;camera.fov=w/h<1.2?34:24;camera.updateProjectionMatrix();post.setSize(w,h,dpr)}
addEventListener('resize',resize);
// ================= estado
const P={pos:V(),vel:V(),alive:true,radius:CFG.radius,hp:CFG.hp,sta:CFG.stamina,ry:0,act:null,iframes:0,parryT:0,blocking:false,shield:true,counter:0,combo:0,comboT:0,chain:0,chainT:0,push:V(),stealth:0,crit:0,barrier:0,leapT:0,leapV:V(),fury:0,furyT:0,bash:0,bashT:0,bashCd:0,bashOk:false};
const cds={};for(const id of IDS){cds[id]={};for(const e of ELS)cds[id][e]=0}let dashCd=0,swapCd=0;
const enemies=[],shots=[],zones=[],tasks=[],timers=[],keys={},mouse={x:innerWidth/2,y:innerHeight*.7,l:false,r:false},aim=V(0,0,1),aimPt=V();
let rs=1,real=0,lastStop=-9,started=false,time=0,ts=1,stopT=0,slowT=0,slowMax=1,hurtV=0,flashV=0,trauma=0,shakeT=0,buf=null,held=0,autoT=0,deathT=0,trail=null,trail2=null,heat=0,lastParry=-9,fired=0,dps=0;
const dmgLog=[],camP=V(),camO=V(...CFG.cam),tmp=V(),tmp2=V(),tmp3=V(),dirT=V(),tmpS=V(),ray=new THREE.Raycaster(),ndc=new THREE.Vector2(),plane=new THREE.Plane(V(0,1,0),-1);
const key=new THREE.PointLight(0xdfe9ff,16,5.5,1.6);scene.add(key);
const fwd=(o=V())=>o.set(Math.sin(P.ry),0,Math.cos(P.ry));
const angd=(a,b)=>{let d=(a-b)%TAU;if(d>Math.PI)d-=TAU;if(d<-Math.PI)d+=TAU;return d};
const sfx=(n,p=P.pos,o={})=>{const dx=p.x-P.pos.x,dz=p.z-P.pos.z;audio.play(n,{vol:1,...o,pan:clamp((dx-dz)*.05,-.8,.8),dist:Math.hypot(dx,dz)})};
const shake=a=>{trauma=Math.min(1,trauma+a*opts.shake)},hitStop=s=>{if(real-lastStop<.16)return;lastStop=real;stopT=Math.max(stopT,Math.min(s,.09))};
const elc=e=>EL[e]?.color??0xcfe0ff,mid=(e,o=V())=>o.copy(e.pos).setY((e.height||1.8)*.6);
const toScreen=v=>{tmpS.copy(v).project(camera);return{x:(tmpS.x*.5+.5)*innerWidth,y:(-tmpS.y*.5+.5)*innerHeight,z:tmpS.z}};
const ui=createUI(opts,{onSpawn:(t,n,el)=>spawnN(t,n,el),onClear:clearAll,onRestart:restart,onStart:start,onClass:swap,onResume(){},onOption(k,v){opts[k]=v;applyOpt(k,v)}});
ui.onClick=()=>audio.play('ui_click');
ui.defineClasses(IDS.map(id=>({id,label:LABEL[id][0],title:LABEL[id][1],passive:PASSIVE[id],skills:ELS.map(e=>({id:e,element:e,key:SKEY[e],name:SKILLS[id][e].name,desc:SKILLS[id][e].desc,cd:SKILLS[id][e].cd}))})));ui.setGuide({chart:['Cada elemento hace ×1.6 al siguiente: Fuego → Hielo → Tierra → Rayo → Fuego.','Sombra y Luz se hacen ×1.6 entre sí.','Al revés, o contra su mismo elemento, hacen ×0.6.'],reactions:REACTIONS});ui.setClass(cls);
// ---- calidad: 'auto' mide este equipo y elige; después ajusta resolución y nivel según los FPS reales
const LV=['baja','media','alta','ultra'],gpu=(()=>{const gl=renderer.getContext(),x=gl.getExtension('WEBGL_debug_renderer_info');return String(gl.getParameter(x?x.UNMASKED_RENDERER_WEBGL:gl.RENDERER)).replace(/^ANGLE \((.*)\)$/,'$1').replace(/,? ?Direct3D.*$/,'').replace(/\(0x[0-9A-F]+\)/i,'').trim()})();
const softGPU=/swiftshader|llvmpipe|basic render|software/i.test(gpu),weakGPU=/intel|uhd|iris|radeon\(tm\) graphics|vega \d+ /i.test(gpu);
let ready=false,curQ='alta',cpuMs=0;
function setQ(v){curQ=v;post.quality(v);fx.setQuality(v==='ultra'?'alta':v);dpr=Math.min(v==='ultra'?Math.max(devicePixelRatio||1,1.25):devicePixelRatio||1,{ultra:2,alta:1.25,media:1,baja:.8}[v]);rs=1;post.setScale?.(1);resize()}
function bench(){const gl=renderer.getContext(),px=new Uint8Array(4);const t=()=>{const a=performance.now();post.render(.016);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);return performance.now()-a};let ms=0;for(const q of softGPU?['baja']:['alta','media','baja']){setQ(q);t();t();const T=[t(),t(),t(),t(),t()].sort((a,b)=>a-b);ms=T[2];if(ms<10.5)break}return ms}
function applyOpt(k,v){if(k==='volume')audio.setVolume(v);if(k==='musicVol')audio.setMusicVolume?.(v);if(k==='quality'){if(v==='auto'){if(ready)bench()}else setQ(v)}if(k==='gore'){fx.setGore?.(v);ctx.gore=idleCtx.gore=v}if(k==='ragdoll')ctx.ragdoll=idleCtx.ragdoll=v;if(k==='hitboxes')dbg.visible=v}
function start(id){if(started)return;started=true;audio.unlock();audio.ambient(true);ui.hideStart();canvas.focus();if(id&&id!==cls)setClass(id);P.act=null;act('intro',{lock:true});setTimeout(()=>spawnN('melee',3),1600)}
// ================= cambio de clase
function setClass(id){fx.fury?.(hero.root,0);if(P._bf){fx.barrier?.(hero.root,false);P._bf=false}hero.reset?.();const o=hero;o.setVisible(false);o.stop();o.setAlpha?.(1);hero=fighters[id];cls=id;B=BASIC[id];hero.setVisible(true);hero.root.position.copy(P.pos);hero.root.rotation.y=P.ry;hero.loco.vx=hero.loco.vz=0;hero.stop(0);ui.setClass(id);if(id==='guerrero')hero.setShieldVisible(P.shield)}
function swap(id){if(!fighters[id]||id===cls||!P.alive||swapCd>0)return;if(!started){setClass(id);return}if(P.act&&(P.act.lock||P.act.name==='dash'))return;endTrails();P.act=null;P.blocking=false;P.parryT=0;buf=null;swapCd=opts.classSwapFree?.12:CFG.swapCd*4;P.iframes=Math.max(P.iframes,.25);setClass(id);P.chainT=0;hero.play('swap');fx.swap?.(tmp.copy(P.pos).setY(.05),hero.def.emissive??0xffffff);sfx('swap')}
// ================= hitboxes
const DN=9000,dbgPos=new Float32Array(DN*3),dbgCol=new Float32Array(DN*3),dbgG=new THREE.BufferGeometry();dbgG.setAttribute('position',new THREE.BufferAttribute(dbgPos,3));dbgG.setAttribute('color',new THREE.BufferAttribute(dbgCol,3));
const dbg=new THREE.LineSegments(dbgG,new THREE.LineBasicMaterial({vertexColors:true,depthTest:false,transparent:true}));dbg.frustumCulled=false;dbg.renderOrder=999;dbg.visible=false;scene.add(dbg);let dn=0;const arcs=[];
function dl(x1,y1,z1,x2,y2,z2,c){if(dn+2>DN)return;for(const a of[[x1,y1,z1],[x2,y2,z2]]){dbgPos.set(a,dn*3);dbgCol.set(c,dn*3);dn++}}
function dc(x,y,z,r,c,a0=0,a1=TAU){for(let i=0;i<16;i++){const a=a0+(a1-a0)*i/16,b=a0+(a1-a0)*(i+1)/16;dl(x+Math.sin(a)*r,y,z+Math.cos(a)*r,x+Math.sin(b)*r,y,z+Math.cos(b)*r,c)}}
const cR=[2,.3,.2],cB=[.3,1.2,2],cY=[2,1.5,.3],cG=[.4,2,.5];
function drawDbg(dt){dn=0;dc(P.pos.x,.05,P.pos.z,P.radius,P.parryT>0?cY:P.iframes>0?cG:cB);for(const e of enemies)if(!e.dead)dc(e.pos.x,.05,e.pos.z,e.radius,cR);for(const s of shots)dc(s.pos.x,s.pos.y,s.pos.z,s.r,s.owner==='hero'?cB:cR);for(const z of zones)dc(z.pos.x,.06,z.pos.z,z.r,cY);
 for(let i=arcs.length;i--;){const a=arcs[i];a.t-=dt;if(a.t<=0){arcs.splice(i,1);continue}dc(a.x,.08,a.z,a.r,a.c,a.a-a.w/2,a.a+a.w/2);if(a.w<6)for(const s of[-1,1])dl(a.x,.08,a.z,a.x+Math.sin(a.a+s*a.w/2)*a.r,.08,a.z+Math.cos(a.a+s*a.w/2)*a.r,a.c)}
 dbgG.setDrawRange(0,dn);dbgG.attributes.position.needsUpdate=dbgG.attributes.color.needsUpdate=true}
const dbgArc=(p,a,r,w,c)=>{if(opts.hitboxes)arcs.push({x:p.x,z:p.z,a,r,w,c,t:.35})};
// ================= enemigos
// vida de los enemigos fuertes, ajustada al daño de las clases
for(const[k,v]of Object.entries({huskarl:190,berserker:520,brute:1050,nigromante:820,jarl:4200}))if(ENEMY_TYPES[k])ENEMY_TYPES[k].hp=v;
const elOf=e=>EL[e]?e:ELS[Math.random()*6|0],has=t=>!!ENEMY_TYPES[t],pick=a=>{a=a.filter(has);return a[Math.random()*a.length|0]||'melee'};
const HORDE=['melee','melee','archer','huskarl','melee','archer','berserker','melee','huskarl','brute','melee','nigromante'];
function spawnAt(type,x,z,el){if(!has(type))type='melee';if(enemies.length>=CFG.maxEnemies)return ui.toast('Límite de '+CFG.maxEnemies+' enemigos');const e=createEnemy(scene,type,{x,z,element:elOf(el)});if(!e.element)e.element=elOf(el);enemies.push(e);if(e.tier>=5)sfx('boss_intro',e.pos);return e}
function spawnN(type,n=1,el){if(type==='oleada'){spawnN('melee',5,el);spawnN('archer',2,el);spawnN('huskarl',2,el);after(5,()=>{spawnN('berserker',1,el);spawnN('melee',3,el)});after(14,()=>spawnN('jarl',1,el));ui.toast('Oleada con jefe');return}
 for(let i=0;i<n;i++){const ty=type==='mixed'||type==='horde'?HORDE[i%HORDE.length]:type;let x,z,k=0;const b=CFG.bounds-1;do{const a=rnd(0,TAU),r=rnd(4.5,11+n*.15);x=clamp(P.pos.x+Math.sin(a)*r,-b,b);z=clamp(P.pos.z+Math.cos(a)*r,-b,b)}while(++k<40&&(Math.hypot(x-P.pos.x,z-P.pos.z)<3.5||room.colliders.some(c=>Math.hypot(c.x-x,c.z-z)<c.r+.9)||enemies.some(e=>Math.hypot(e.pos.x-x,e.pos.z-z)<1.1)));spawnAt(ty,x,z,el)}}
function dropMark(e){if(e._fs)for(const k in e._fs)if(e._fs[k]){fx.status(e.root,0,k,false);e._fs[k]=false}if(e._mk){fx.mark?.(e.root,0,null);e._mk=null}}
function clearAll(){for(const e of enemies){dropMark(e);e.dispose()}enemies.length=0;for(const s of shots)s.vis.end();shots.length=0;for(const z of zones)z.h?.end?.();zones.length=0;for(const t of tasks.slice())t.end?.();tasks.length=0;timers.length=0;for(let i=room.colliders.length;i--;)if(room.colliders[i].wall)room.colliders.splice(i,1);walls.length=0;fx.clear();P.shield=true;fighters.guerrero.setShieldVisible(true)}
function restart(){clearAll();P.hp=CFG.hp;P.sta=CFG.stamina;P.alive=true;P.act=null;P.pos.set(0,0,0);P.vel.set(0,0,0);P.push.set(0,0,0);P.counter=P.iframes=P.stealth=P.crit=P.barrier=P.leapT=P.fury=P.bash=P.bashCd=0;for(const id of IDS)for(const e of ELS)cds[id][e]=0;dashCd=0;hero.reset?.();hero.stop(0);hero.setAlpha?.(1);slowT=stopT=hurtV=0;deathT=0;buf=null;ui.hideDeath();canvas.focus();if(started)setTimeout(()=>spawnN('melee',3),500)}
const decoy={pos:V(),vel:V(),alive:true,radius:.42};
const ctx={player:P,enemies,time:0,bounds:CFG.bounds,colliders:room.colliders,fx,gore:true,ragdoll:true,camera,sfx:(n,p)=>sfx(n,p),maxAttackers:4,
 spawnProjectile(o){fire({kind:o.kind,owner:'enemy',src:o.owner,pos:o.from,dir:o.dir,speed:o.speed,dmg:o.dmg,heavy:o.heavy,el:o.element,r:o.kind==='arrow'?.18:o.kind==='moon'?1.7:.32,range:o.range||20})},
 meleeHit(o){if(P.stealth>0&&!o.e?.dead&&Math.hypot(P.pos.x-o.pos.x,P.pos.z-o.pos.z)>1.6)return;const a=Math.atan2(o.dir.x,o.dir.z);dbgArc(o.pos,a,o.range,o.arc,cR);if(!P.alive)return;const dx=P.pos.x-o.pos.x,dz=P.pos.z-o.pos.z,d=Math.hypot(dx,dz);if(d>o.range+P.radius||(d>.5&&Math.abs(angd(Math.atan2(dx,dz),a))>o.arc/2+.15))return;tmp3.set(dx,0,dz).normalize();return incoming(o.dmg,o.heavy,tmp3.clone(),o.e,null,o.unblockable)}};
const inShape=(o)=>{const x=P.pos.x-o.pos.x,z=P.pos.z-o.pos.z,d=Math.hypot(x,z),q=P.radius;if(o.shape==='circle')return d<o.r+q;if(o.shape==='ring')return d<o.r+q&&d>(o.r0||0)-q;if(o.shape==='cone')return d<o.r+q&&(d<.6||Math.abs(angd(Math.atan2(x,z),Math.atan2(o.dir.x,o.dir.z)))<o.arc/2+.08);const al=x*o.dir.x+z*o.dir.z;return al>-q&&al<o.len+q&&Math.abs(x*o.dir.z-z*o.dir.x)<o.w/2+q};
Object.assign(ctx,{areaHit(o){dbgArc(o.pos,o.dir?Math.atan2(o.dir.x,o.dir.z):0,o.r||o.len,o.arc||(o.shape==='line'?.2:TAU),cR);if(!P.alive||!inShape(o))return'miss';const d=V(P.pos.x-o.pos.x,0,P.pos.z-o.pos.z);if(d.lengthSq()<.01||o.shape==='line')d.copy(o.dir||d.set(0,0,1));return incoming(o.dmg,o.heavy!==false,d.normalize(),o.e,null,o.unblockable)},
 spawnEnemy:(t,o)=>spawnAt(t,clamp(o.x,-18,18),clamp(o.z,-18,18),o.element),shake,slowmo:t=>{slowT=slowMax=t},zone:(k,p,o)=>zone(k,p,{...o,el:o.element,foe:true})});
const idleCtx={...ctx,ai:false,player:{pos:V(),vel:V(),alive:false,radius:.4}};
// ================= daño, marcas y reacciones
const status=(e,n,s,p)=>{if(e.dead)return;if(n==='stun')e.stun(s);else e.applyStatus?.(n,s,p)};
function setMark(e,el){e.setMark?.(el);if(!e.setMark)e.mark=el;e._mt=el?time+CFG.markTime:0;if(e._mk!==el){fx.mark?.(e.root,(e.height||1.8)+.35,el);e._mk=el}}
function hurt(e,dmg,o={}){if(!e||e.dead||e.removed||e.state==='spawn'&&e.stateT<.25)return 0;const eff=effect(o.el,e.element),st=e.status||{};dmg*=eff;let crit=!!o.crit;
 if(!o.dot){if(P.crit>0&&!o.noCrit){crit=true;dmg*=2.2}else if(e._expose>time){crit=true;dmg*=1.9;e._expose=0}else if(cls==='picaro'&&o.melee&&Math.random()<.2){crit=true;dmg*=1.8}else if(cls==='guerrero'&&!o.noCrit&&P.fury>0&&Math.random()<P.fury*FURY){crit=true;dmg*=2}if(e.exposed>0)dmg*=1.35;
  if(st.freeze>0&&o.heavy){dmg*=1.7;crit=true;fx.burst('ice',mid(e,tmp),o.dir||null,1.4);sfx('shatter',e.pos);e.applyStatus?.('freeze',0)}if(e.state==='stun')dmg*=1.3}
 dmg=Math.max(1,Math.round(dmg*rnd(.93,1.07)));mid(e,tmp2);const dir=o.dir||tmp3.copy(e.pos).sub(P.pos).setY(0).normalize();
 const r=e.hit({dmg,dir,knock:o.knock??(o.dot?0:2.5),stagger:o.dot?0:o.stagger??.28,heavy:!!o.heavy&&!o.dot,point:tmp2.clone(),kind:o.kind||'sword',element:o.el,launch:o.launch||0});
 if(r&&r.blocked){const q=toScreen(tmp.set(e.pos.x,(e.height||1.8)+.2,e.pos.z));ui.damage(q.x,q.y,'BLOQUEO','bloqueo');fx.burst('shieldHit',tmp2,dir,.8);sfx('block',e.pos);return 0}
 dmgLog.push([time,dmg]);heat=1;if(!o.dot&&!o.shared)passive(e,dmg,o,dir);if(!o.dot){P.combo++;P.comboT=2.4;ui.combo(P.combo)}
 const s=toScreen(tmp.set(e.pos.x+rnd(-.2,.2),(e.height||1.8)+.15,e.pos.z));ui.damage(s.x,s.y,dmg,o.poison?'veneno':crit?'crit':eff>1?'eficaz':eff<1?'resiste':o.heavy?'heavy':'light',o.el?'#'+elc(o.el).toString(16).padStart(6,'0'):undefined);
 if(!o.dot){if(opts.gore)fx.burst('blood',tmp2,dir,o.heavy?1.3:.85);fx.burst('sparks',tmp2,dir,.45);sfx(o.el?'impact_'+o.el:o.heavy?'hit_heavy':'hit_flesh',e.pos,{pitch:rnd(.92,1.1),vol:o.quiet?.4:.9});if(o.el&&!o.quiet)sfx('hit_flesh',e.pos,{vol:.5});if(crit)sfx('crit',e.pos,{vol:.7});else if(eff<1)sfx('resist',e.pos,{vol:.5})}
 if(o.status)status(e,o.status[0],o.status[1]);if(o.expose)e._expose=time+o.expose;if(o.el==='fuego'&&!o.dot)burn(e,2.5,5);
 if(st.curse>0&&!o.shared){let n=0;for(const q of enemies)if(q!==e&&!q.dead&&q.status?.curse>0&&n++<8)hurt(q,dmg*.45,{el:null,dot:true,shared:true,noReact:true})}
 const killed=!!(r&&r.killed)||e.dead;
 if(o.el&&!killed&&!o.noMark){const m=e.mark,re=!o.noReact&&!o.dot&&!(e._rcd>time)&&reactionOf(m,o.el);if(re){setMark(e,null);e._rcd=time+.5;react(re,e,dmg,dir)}else if(!m||m===o.el||!o.dot)setMark(e,o.el)}
 if(killed){if(!o.dot){hitStop(o.heavy?.07:.04);shake(o.heavy?.3:.14)}dropMark(e);const m=e.mark;if(m&&o.el&&m!==o.el&&!o.noReact&&!o.dot){const re=reactionOf(m,o.el);if(re)react(re,e,dmg,dir)}}
 return dmg}
const ST=['burn','freeze','root','slow','blind','curse','poison'];function syncStatus(e){const st=e.status;if(!st||!fx.status)return;const o=e._fs||(e._fs={});for(const k of ST){const on=k==='poison'?e._pt>time:st[k]>0;if(on!==!!o[k]){o[k]=on;fx.status(e.root,(e.height||1.8)+.05,k,on)}}}
const FURY=.05,FMAX=12,PMAX=8;
/** pasivas: guerrero = furia (crítico), pícaro = veneno, sacerdote = escudo, brujo = robo de vida */
function passive(e,dmg,o,dir){if(cls==='guerrero'&&!o.noReact){const b=P.fury;P.fury=Math.min(FMAX,P.fury+1);P.furyT=4;if(b<FMAX&&P.fury===FMAX)sfx('fury_max');fx.fury?.(hero.root,P.fury/FMAX)}
 else if(cls==='picaro'&&!o.noReact){e._pn=Math.min(PMAX,(e._pt>time?e._pn||0:0)+1);e._pt=time+5;fx.burst('poison',tmp2,dir,.6);sfx('poison',e.pos,{vol:.35})}
 else if(cls==='sacerdote'&&o.basic){P.barrier=Math.min(BMAX,P.barrier+Math.max(3,dmg*.35));sfx('barrier_gain',P.pos,{vol:.5})}
 else if(cls==='brujo'&&o.basic){const h=Math.min(CFG.hp-P.hp,dmg*.28);if(h>=1){P.hp+=h;fx.drain?.(tmp2.clone(),P.pos.clone().setY(1.2));sfx('drain',P.pos,{vol:.5});const q=toScreen(tmp.copy(P.pos).setY(2.3));ui.damage(q.x,q.y,'+'+Math.round(h),'cura')}}}
const BMAX=90;
const burn=(e,s,d)=>{if(e.dead)return;e._bt=Math.max(e._bt||0,time+s);e._bd=Math.max(e._bt>time?e._bd||0:0,d);status(e,'burn',s)};
const near=(p,r,skip)=>{const a=[];for(const e of enemies)if(!e.dead&&!(skip&&skip.includes(e))){const d=Math.hypot(e.pos.x-p.x,e.pos.z-p.z)-e.radius;if(d<r)a.push([d,e])}return a.sort((x,y)=>x[0]-y[0]).map(x=>x[1])};
const dirTo=(e,p)=>V(e.pos.x-p.x,0,e.pos.z-p.z).normalize();
const Rx={noReact:true,noMark:true,noCrit:true};
function react(r,e,base,dir){room.react?.(e.pos,r.b,1);const p=e.pos.clone().setY(.05),c=mid(e),A=(rad,o)=>area({pos:p,r:rad,...Rx,...o});fx.reaction?.(r.id,c);sfx('reaction_'+r.id,p);shake(.3);const s=toScreen(tmp.copy(c).setY((e.height||1.8)+.7));ui.reaction?.(s.x,s.y,r.name,r.a,r.b);room.pulseLight(c,elc(r.a),16,.3);P.sta=Math.min(CFG.stamina,P.sta+8);
 switch(r.id){
 case'vapor':zone('steam',p,{r:3.2,dur:2.5,dps:0});A(3.2,{dmg:30+base*.4,status:['blind',3]});break;
 case'sobrecarga':A(4.2,{dmg:42+base*.4,heavy:true,launch:7});hitStop(.06);break;
 case'magma':A(2.8,{dmg:26});zone('lava',p,{r:2.8,dur:5,el:'fuego',dps:16});break;
 case'fuego_negro':for(const q of near(p,4.5).slice(0,7)){burn(q,5,16);hurt(q,18,{...Rx,el:'sombra'})}break;
 case'nova_solar':A(4.5,{dmg:38,knock:6});heal(16);break;
 case'superconductor':{let a=c,set=[e];hurt(e,28,{...Rx});e.stun(1.2);for(let i=0;i<5;i++){const n=near(a,6,set)[0];if(!n)break;set.push(n);const b=mid(n);after(.05*(i+1),()=>{bolt(a,b,'rayo');hurt(n,28,{...Rx,el:'rayo'});if(!n.dead)n.stun(1.2)});a=b}}break;
 case'permafrost':hurt(e,24,Rx);status(e,'freeze',3);e._expose=time+4;break;
 case'noche_eterna':A(4.5,{dmg:20,status:['freeze',1.6]});for(const q of near(p,4.5))status(q,'slow',4);break;
 case'prisma':for(let i=0;i<8;i++){const a=i/8*TAU;fire({kind:'shard',el:'luz',pos:c.clone().add(tmp.set(Math.sin(a)*.7,0,Math.cos(a)*.7)),dir:V(Math.sin(a),0,Math.cos(a)),speed:20,dmg:24,r:.3,range:9,pierce:2,...Rx,skip:e})}hurt(e,30,Rx);break;
 case'magnetismo':zone('storm',p,{r:5.5,dur:.7,dps:0,pull:26});after(.7,()=>area({pos:p,r:3,dmg:34,status:['stun',1.3],...Rx}));break;
 case'tormenta_vacio':for(let i=0;i<3;i++)after(.12+i*.22,()=>{const q=near(p,8)[Math.random()*4|0]||near(p,8)[0];if(q){fx.strike(q.pos.clone().setY(0),{element:'sombra',scale:.9});area({pos:q.pos.clone(),r:1.8,dmg:36,...Rx,knock:3});sfx('thunder',q.pos,{vol:.5,pitch:.7});shake(.2)}});break;
 case'juicio_celeste':fx.strike(p,{element:'luz',scale:1.6});hurt(e,75,{...Rx,crit:true,heavy:true});hitStop(.08);break;
 case'tumba':status(e,'root',3);if(!e.dead&&e.hp<e.maxHp*(e.tier>=4?.1:e.tier>=3?.2:.4))hurt(e,e.hp+5,{...Rx,heavy:true,crit:true});else hurt(e,34,Rx);break;
 case'floracion':A(3.4,{dmg:16,status:['root',2.5]});heal(22);P.barrier=Math.max(P.barrier,35);break;
 case'eclipse':hurt(e,base*3+30,{...Rx,crit:true,heavy:true,launch:4});slowT=slowMax=.3;hitStop(.1);break}}
function heal(n){if(!P.alive)return;const h=Math.min(n,CFG.hp-P.hp);P.hp+=h;fx.heal?.(P.pos);sfx('heal',P.pos,{vol:.7});const s=toScreen(tmp.copy(P.pos).setY(2.3));if(h>=1)ui.damage(s.x,s.y,'+'+Math.round(h),'cura')}
// ================= herramientas de habilidades
const after=(t,f)=>timers.push({t,f});
function area(o){dbgArc(o.pos,0,o.r,TAU,cY);const L=near(o.pos,o.r);for(const e of L)hurt(e,o.dmg,{...o,dir:dirTo(e,o.pos)});room.hitProps?.(o.pos,o.r,null);if(o.heavy)for(const s of shots)if(s.owner==='enemy'&&Math.hypot(s.pos.x-o.pos.x,s.pos.z-o.pos.z)<o.r)s.dead=s.faded=true;return L.length}
function zone(kind,pos,o){if(zones.length>26){zones[0].t=0}const z={kind,pos:pos.clone().setY(.03),t:o.dur,tk:.15,...o};z.h=fx.zone?.(kind,z.pos,{r:o.r,dur:o.dur,element:o.el});zones.push(z);if(o.el)sfx('zone_'+o.el,pos,{vol:.5});return z}
function updZones(dt){for(let i=zones.length;i--;){const z=zones[i];z.t-=dt;if(z.follow)z.pos.copy(P.pos).setY(.03);if(z.pull)for(const e of near(z.pos,z.r)){const d=dirTo(e,z.pos),L=Math.hypot(e.pos.x-z.pos.x,e.pos.z-z.pos.z),k=(e.tier>=5?.1:e.tier>=3?.45:1)*z.pull*Math.min(1,L);e.vel.x-=d.x*k*dt*4;e.vel.z-=d.z*k*dt*4}
  if(z.block)for(const s of shots)if(s.owner==='enemy'&&!s.dead&&Math.hypot(s.pos.x-z.pos.x,s.pos.z-z.pos.z)<z.r){s.dead=true;fx.burst('shieldHit',s.pos,s.dir,.6);sfx('block',s.pos,{vol:.5})}
  if(z.foe){if((z.tk-=dt)<=0){z.tk=.5;if(z.dps&&P.alive&&P.iframes<=0&&Math.hypot(P.pos.x-z.pos.x,P.pos.z-z.pos.z)<z.r)hurtHP(opts.godMode?0:z.dps*.5,true)}}else if((z.tk-=dt)<=0){z.tk=.5;for(const e of near(z.pos,z.r)){if(z.dps)hurt(e,z.dps*.5,{el:z.el,dot:true});if(z.slow)status(e,'slow',.8)}if(z.heal&&P.alive&&Math.hypot(P.pos.x-z.pos.x,P.pos.z-z.pos.z)<z.r)heal(z.heal*.5)}
  if(z.t<=0){z.h?.end?.();zones.splice(i,1)}}}
const bolt=(a,b,el)=>fx.lightning?.(a,b,{element:el,width:1,dur:.22});
const lineDist=(e,p,d,L)=>{const x=e.pos.x-p.x,z=e.pos.z-p.z,al=x*d.x+z*d.z;return al<-.4||al>L+e.radius?99:Math.abs(x*d.z-z*d.x)-e.radius};
const G={fx,P,after,area,zone,near,bolt,hurt,heal,shake,sfx,mid,stop:hitStop,fwd:()=>fwd(V()),pos:()=>P.pos.clone(),ry:()=>P.ry,dust:a=>room.shakeDust(a),light:(p,c,i,d)=>room.pulseLight(p,c,i,d),iframes:t=>{P.iframes=Math.max(P.iframes,t)},push:(d,k)=>P.push.addScaledVector(d,k),
 at:(d,y=.03)=>P.pos.clone().addScaledVector(fwd(dirT),d).setY(y),hand:()=>P.pos.clone().addScaledVector(fwd(dirT),.6).setY(1.35),
 aimDist:()=>Math.hypot(aimPt.x-P.pos.x,aimPt.z-P.pos.z),aimPoint(max){const d=V(aimPt.x-P.pos.x,0,aimPt.z-P.pos.z),L=d.length();if(L>max)d.multiplyScalar(max/L);const p=P.pos.clone().add(d);p.x=clamp(p.x,-CFG.bounds,CFG.bounds);p.z=clamp(p.z,-CFG.bounds,CFG.bounds);return p.setY(0)},
 nearAim:max=>nearestAim(max,.5),
 melee:o=>melee({...o}),shot:o=>fire(o),throwShield(o){P.shield=false;hero.setShieldVisible(false);sfx('shield_throw');const s=fire({kind:'shield',pos:G.at(.9,1.15),dir:fwd(V()),speed:20,dmg:o.dmg,el:o.el,r:.45,range:13,pierce:99,knock:4,stagger:.6,shield:true,b:o.bounces,onHit:o.onHit});if(!s){P.shield=true;hero.setShieldVisible(true);return}const m=hero.shieldMesh.clone(true);m.visible=true;m.position.set(0,0,0);m.rotation.set(0,0,0);s.vis.obj.add(m)},
 boom(p,r,o){fx.burst('stone',p,null,o.small?.7:1.4);fx.nova(p,{element:o.el,r,dur:.35});area({pos:p,r,heavy:!o.small,...o});sfx(o.small?'bomb':'explosion',p);shake(o.small?.25:.5);room.pulseLight(p.clone().setY(1),elc(o.el),o.small?14:26,.3);fx.decal('scorch',p,r*.8)},
 ring(p,n,f){for(let i=0;i<n;i++){const a=P.ry+i/n*TAU;f(V(Math.sin(a),0,Math.cos(a)),i)}},
 line(o){const hit=new Set();let L=0,n=0;tasks.push({up(dt){const a=L;L+=o.speed*dt;while(o.tick&&n*1.6<L&&n*1.6<o.len){o.tick(o.from.clone().addScaledVector(o.dir,n*1.6),n);n++}for(const e of enemies){if(e.dead||hit.has(e))continue;const x=(e.pos.x-o.from.x)*o.dir.x+(e.pos.z-o.from.z)*o.dir.z;if(x<L+.5&&x>-.5&&lineDist(e,o.from,o.dir,o.len)<o.w){hit.add(e);hurt(e,o.dmg,{...o,dir:o.dir.clone()})}}return L<o.len}})},
 lineHit(p,d,L,w,o){for(const e of enemies)if(!e.dead&&lineDist(e,p,d,L)<w)hurt(e,o.dmg,{...o,dir:d.clone()})},
 wave(o){const hit=new Set();let t=0;tasks.push({up(dt){t+=dt;const r=o.r*Math.min(1,t/o.dur);for(const e of near(o.pos,r))if(!hit.has(e)){hit.add(e);hurt(e,o.dmg,{...o,dir:dirTo(e,o.pos)})}return t<o.dur}})},
 trap(o){const p=P.pos.clone().setY(.03),h=fx.zone?.('trap',p,{r:o.r,dur:o.life,element:o.el});let t=0;tasks.push({up(dt){t+=dt;if(t>o.arm&&near(p,o.r).length){h?.end?.();o.onFire(p);return false}if(t>=o.life)h?.end?.();return t<o.life},end(){h?.end?.()}})},
 leap(v,t){P.leapV.copy(fwd(dirT)).multiplyScalar(v/t);P.leapT=t;fx.burst('dust',tmp.copy(P.pos).setY(.1),null,1)},
 dome(o){const z=zone('dome',P.pos,{...o,block:true});return z},
 orbit(o){const h=fx.orbit?.(hero.root,{element:o.el,r:o.r,dur:o.dur});let t=0,k=0;const anchor=hero.root;buffs.set('orbit',{id:'orbit',label:'Incensario',end:time+o.dur});tasks.push({up(dt){t+=dt;k-=dt;if(k<=0){k=o.every;for(const e of near(P.pos,o.r+.5))hurt(e,o.dmg,{el:o.el,knock:2,quiet:true,stagger:.15,dir:dirTo(e,P.pos)})}if(anchor!==hero.root&&!anchor.visible)anchor.position.copy(P.pos);if(t>=o.dur)h?.end?.();return t<o.dur},end(){h?.end?.()}})},
 channelBeam(o){const b=fx.beam?.({element:o.el,width:o.w});let t=0,k=0;const me=P.act;if(me)me.et=o.dur+.35;sfx('zone_luz');tasks.push({up(dt){t+=dt;k-=dt;if(!P.alive||P.act!==me||t>o.dur){b?.end?.();return false}P.ry+=clamp(angd(Math.atan2(aim.x,aim.z),P.ry),-2.6*dt,2.6*dt);const d=fwd(V()),a=G.hand();let L=o.len;for(const c of room.colliders){const x=(c.x-a.x)*d.x+(c.z-a.z)*d.z;if(x>0&&x<L&&Math.abs((c.x-a.x)*d.z-(c.z-a.z)*d.x)<c.r)L=Math.max(1,x-c.r)}b?.set?.(a,a.clone().addScaledVector(d,L));if(k<=0){k=o.every;for(const e of enemies)if(!e.dead&&lineDist(e,a,d,L)<o.w)hurt(e,o.dmg,{el:o.el,dir:d,knock:.8,stagger:.15,quiet:true,noCrit:true});shake(.07)}return true},end(){b?.end?.()}})},
 bomb(p,o){const a=G.at(.5,1.4),v=fx.projectile('bomb',{element:o.el});if(!v)return after(o.t,()=>o.onLand(p));let t=0;tasks.push({up(dt){t+=dt;const u=Math.min(1,t/o.t);v.obj.position.lerpVectors(a,p,u);v.obj.position.y=1.4*(1-u)+Math.sin(u*Math.PI)*2.2;v.update(dt);if(u>=1){v.end(p);o.onLand(p.clone().setY(.05));return false}return true},end(){v.end()}})},
 wall(o){const f=fwd(V()),h=fx.wall?.(P.pos.clone().addScaledVector(f,2.6).setY(0),f,{element:o.el,len:5.6,dur:o.dur}),cs=[];for(let i=-3;i<=3;i++){const a=P.ry+i*.3,c={x:P.pos.x+Math.sin(a)*2.9,z:P.pos.z+Math.cos(a)*2.9,r:.55,wall:true};cs.push(c);room.colliders.push(c)}
  let t=0,done=false;const W={pos:P.pos.clone().addScaledVector(f,2.9),shatter(d){if(done)return;fin();h?.shatter?.(d);sfx('shatter',W.pos);shake(.5);o.onShatter(W.pos,d.clone())}},fin=()=>{done=true;for(const c of cs){const i=room.colliders.indexOf(c);if(i>=0)room.colliders.splice(i,1)}const i=walls.indexOf(W);if(i>=0)walls.splice(i,1)};walls.push(W);tasks.push({up(dt){t+=dt;if(done)return false;if(t>o.dur){fin();h?.end?.();return false}return true},end(){fin();h?.end?.()}})},
 stick(e,o){if(e._sk){e._sk.n++;e._sk.t=Math.min(e._sk.t,.35);return}const S=e._sk={t:o.dur,n:1},h=fx.sticky?.(e.root,{element:o.el,dur:o.dur});let k=0;tasks.push({up(dt){S.t-=dt;k-=dt;if(k<=0){k=Math.max(.07,S.t*.22);sfx('sticky_tick',e.pos,{pitch:1.6-S.t*.4,vol:.6})}if(S.t<=0||e.dead){h?.end?.();e._sk=null;o.onBoom(e.pos.clone().setY(.05),S.n);return false}return true},end(){h?.end?.();e._sk=null}})},
 rods:[],rod(p,o){const z=zone('rod',p,{r:o.r,dur:o.dur,el:o.el,dps:0}),R={pos:p.clone().setY(1.5),z};G.rods.push(R);let k=.3;tasks.push({up(dt){if((k-=dt)<=0){k=o.every;for(const e of near(p,o.r).slice(0,2)){bolt(R.pos,mid(e).clone(),o.el);hurt(e,o.dmg,{el:o.el,knock:.5,stagger:.25,dir:dirTo(e,p),quiet:true})}sfx('rod',p,{vol:.5})}if(z.t<=0){G.rods.splice(G.rods.indexOf(R),1);return false}return true},end(){G.rods.length=0}})},
 tie(p,o){const L=near(p,o.r).slice(0,o.max),c=p.clone().setY(.4),hs=L.map(e=>fx.tether?.(()=>c,()=>mid(e,V()),{element:o.el}));for(const e of L){hurt(e,o.dmg,{el:o.el,knock:0,dir:dirTo(e,p)});status(e,'root',o.dur)}let t=0;tasks.push({up(dt){t+=dt;for(const e of L)if(!e.dead){const d=dirTo(e,p),D=Math.hypot(e.pos.x-p.x,e.pos.z-p.z);if(D>.9){const k=(e.tier>=3?.35:1)*o.pull*dt;e.pos.x-=d.x*k;e.pos.z-=d.z*k}}if(t>o.dur){for(const h of hs)h?.end?.();o.onEnd(p);return false}return true},end(){for(const h of hs)h?.end?.()}})},
 iceblock(t,cb){const h=fx.iceblock?.(hero.root,{dur:t});P.iframes=Math.max(P.iframes,t+.15);const a=P.act;if(a){a.et=t+.1;a.dur=Math.max(a.dur,t+.15)}after(t,()=>{h?.shatter?.();sfx('shatter');cb()})},
 returnShots(list,o){for(const p of list)fire({kind:'frostDagger',el:o.el,pos:p,dir:P.pos.clone().sub(p),speed:8,dmg:o.dmg,r:.3,range:40,pierce:99,toP:true,knock:-2,stagger:.3,noShake:true})},
 blink(d){addGhost();const dir=fwd(V()),a=P.pos.clone();for(let i=0;i<20;i++){P.pos.addScaledVector(dir,d/20);const x=P.pos.x,z=P.pos.z;collide(P.pos,P.radius);if(Math.hypot(P.pos.x-x,P.pos.z-z)>.3)break}fx.burst('sparks',a.setY(1),null,.8);return P.pos.clone()},
 stealth(t){P.stealth=t;P.crit=t+.5;hero.setAlpha?.(.28);decoy.pos.copy(P.pos);buffs.set('stealth',{id:'stealth',label:'Invisible',end:time+t})},
 clones(n,dur){let t=0,k=.25;tasks.push({up(dt){t+=dt;k-=dt;if(k<=0){k=.42;const L=near(P.pos,9);for(let i=0;i<n;i++){const e=L[(Math.random()*Math.min(4,L.length))|0];if(!e)break;const a=rnd(0,TAU),p=e.pos.clone().add(V(Math.sin(a)*.95,0,Math.cos(a)*.95));addGhost(p,a+Math.PI,.5);fx.burst('ash',p.clone().setY(1),null,.5);hurt(e,14,{el:'sombra',dir:V(-Math.sin(a),0,-Math.cos(a)),knock:1.5,noCrit:true})}}return t<dur}})}};
const buffs=new Map(),walls=[];
// ================= golpes cuerpo a cuerpo
function melee(o){dbgArc(P.pos,P.ry,o.range,o.arc,cB);fwd(dirT);let n=0;const f=dirT.clone();for(const e of enemies){if(e.dead)continue;const dx=e.pos.x-P.pos.x,dz=e.pos.z-P.pos.z,d=Math.hypot(dx,dz);if(d-e.radius>o.range||(d>.7&&Math.abs(angd(Math.atan2(dx,dz),P.ry))>o.arc/2+.2))continue;hurt(e,o.dmg,{...o,melee:true,basic:o.basic!==false&&!o.el,dir:V(dx,0,dz).normalize().lerp(f,.45).normalize()});n++}
 for(const s of shots)if(s.owner==='enemy'&&!s.dead){const dx=s.pos.x-P.pos.x,dz=s.pos.z-P.pos.z;if(Math.hypot(dx,dz)<o.range&&Math.abs(angd(Math.atan2(dx,dz),P.ry))<o.arc/2){s.dead=true;fx.burst('sparks',s.pos,s.dir,.7);sfx('block',s.pos,{pitch:1.4,vol:.5})}}
 if(o.heavy)for(const w of walls.slice())if(Math.hypot(w.pos.x-P.pos.x,w.pos.z-P.pos.z)<o.range+2.4)w.shatter(f);room.hitProps?.(G.at(1),o.range*.8,f);
 if(n){hitStop(o.heavy?.1:o.big?.075:.045);shake(o.heavy?.45:o.big?.32:.18);if(P.crit>0){P.crit=0;P.stealth=Math.min(P.stealth,.01)}}return n}
// ================= proyectiles
const vis0=()=>({obj:new THREE.Group(),update(){},end(){this.obj.removeFromParent()}});
function fire(o){if(shots.length>160)return null;const vis=fx.projectile(o.kind,{element:o.el})||vis0();const s={left:8,owner:'hero',r:.4,pierce:0,knock:2,stagger:.2,b:0,...o,vis,pos:o.pos.clone(),dir:o.dir.clone().setY(0).normalize(),left:o.range||8,hits:new Map(),ret:false,dead:false,ek:o.every||0};if(!s.vis.obj.parent)scene.add(s.vis.obj);s.vis.setOwner?.(s.owner);place(s);shots.push(s);return s}
function place(s){s.vis.obj.position.copy(s.pos);s.vis.obj.rotation.set(0,Math.atan2(s.dir.x,s.dir.z),0)}
function nearestE(p,max,skip){let b=null,bd=max;for(const e of enemies){if(e.dead||(skip&&skip.has(e)))continue;const d=Math.hypot(e.pos.x-p.x,e.pos.z-p.z);if(d<bd){bd=d;b=e}}return b}
function nearestAim(max,cone,dir=aim){let b=null,bs=1e9;for(const e of enemies){if(e.dead)continue;const dx=e.pos.x-P.pos.x,dz=e.pos.z-P.pos.z,d=Math.hypot(dx,dz),a=Math.abs(angd(Math.atan2(dx,dz),Math.atan2(dir.x,dir.z)));if(d<max&&a<cone&&d+a*6<bs){bs=d+a*6;b=e}}return b}
const toE=(s,e)=>s.dir.set(e.pos.x-s.pos.x,0,e.pos.z-s.pos.z).normalize();
function updShots(dt){for(let i=shots.length;i--;){const s=shots[i];if(!s.dead){
  if(s.shield&&s.ret){tmp.set(P.pos.x-s.pos.x,0,P.pos.z-s.pos.z);if(tmp.length()<.9){s.dead=true;catchShield()}else s.dir.copy(tmp.normalize());s.speed=Math.min(30,s.speed+40*dt)}
  if(s.toP){tmp.set(P.pos.x-s.pos.x,0,P.pos.z-s.pos.z);if(tmp.length()<.7)s.dead=s.faded=true;else s.dir.copy(tmp.normalize());s.speed=Math.min(34,s.speed+60*dt)}
  if(s.home){const e=nearestE(s.pos,12);if(e){tmp.set(e.pos.x-s.pos.x,0,e.pos.z-s.pos.z);if(tmp.length()>.6||!s.hits.has(e))s.dir.lerp(tmp.normalize(),1-Math.exp(-s.home*dt)).normalize()}}
  if(s.every&&(s.ek-=dt)<=0){s.ek=s.every;s.onEvery?.(s)}
  if(s.decel)s.speed=Math.max(2,s.speed-s.decel*dt);const st=s.speed*dt;s.pos.addScaledVector(s.dir,st);s.left-=st;
  const W=CFG.bounds+.5;let wall=Math.abs(s.pos.x)>W||Math.abs(s.pos.z)>W,col=null;if(!wall&&!(s.shield&&s.ret)&&s.kind!=='raven'&&!s.toP)for(const c of room.colliders)if(!(c.wall&&s.owner==='hero')&&Math.hypot(c.x-s.pos.x,c.z-s.pos.z)<c.r+.1){wall=true;col=c;break}
  if(wall&&!(s.shield&&s.ret)){if(s.shield){if(s.b>0){s.b--;if(col){tmp.set(s.pos.x-col.x,0,s.pos.z-col.z).normalize();s.dir.reflect(tmp);s.pos.addScaledVector(tmp,.25)}else{if(Math.abs(s.pos.x)>W){s.dir.x*=-1;s.pos.x=clamp(s.pos.x,-W,W)}if(Math.abs(s.pos.z)>W){s.dir.z*=-1;s.pos.z=clamp(s.pos.z,-W,W)}}const n=nearestE(s.pos,9,s.hits);if(n)toE(s,n)}else s.ret=true;fx.burst('sparks',s.pos,s.dir,1);sfx('shield_bounce',s.pos)}
   else if(s.kind==='raven')s.dir.set(-s.pos.x,0,-s.pos.z).normalize();else{s.dead=true;if(!s.ghost){fx.burst('sparks',s.pos,tmp.copy(s.dir).negate(),.7);if(/arrow/i.test(s.kind))sfx('arrow_hit',s.pos,{vol:.5})}}}
  if(s.left<=0&&!s.dead){if(s.shield)s.ret=true;else s.dead=s.faded=true}
  if(!s.dead&&!s.ghost)if(s.owner==='hero'){for(const e of enemies){if(e.dead||e===s.skip)continue;const lh=s.hits.get(e);if(lh!==undefined&&!(s.rehit&&time-lh>s.rehit))continue;const dx=e.pos.x-s.pos.x,dz=e.pos.z-s.pos.z,al=dx*s.dir.x+dz*s.dir.z,la=Math.abs(dx*s.dir.z-dz*s.dir.x);if(Math.abs(al)<s.r+e.radius+st*.5&&la<(s.w||s.r)+e.radius){s.hits.set(e,time);hurt(e,s.dmg,{el:s.el,dir:s.dir.clone(),heavy:s.heavy,launch:s.launch,knock:s.knock,stagger:s.stagger,status:s.status,crit:s.crit,noReact:s.noReact,noMark:s.noMark,noCrit:s.noCrit||s.noShake,kind:s.shield?'shield':'proj',quiet:s.noShake});s.onHit?.(s,e);if(!s.noShake){if(s.heavy)hitStop(.03);shake(.07)}
     if(s.shield){if(!s.ret){hitStop(.04);sfx('shield_bounce',s.pos);const n=s.b-->0&&nearestE(s.pos,8,s.hits);if(n){s.left=10;toE(s,n)}else{s.ret=true;s.hits.clear();s.hits.set(e,time)}}break}
     if(s.pierce--<=0){s.dead=true;break}}}
    if((s.heavy||s.shield)&&!s.dead)for(const q of shots)if(q.owner==='enemy'&&!q.dead&&q.pos.distanceToSquared(s.pos)<((s.w||s.r)+.3)**2){q.dead=true;fx.burst('sparks',q.pos,q.dir,.7)}
  }else if(P.alive&&Math.hypot(P.pos.x-s.pos.x,P.pos.z-s.pos.z)<s.r+P.radius+.05){if(incoming(s.dmg,s.heavy,s.dir,s.src,s)!=='dodge')s.dead=true}}
  if(s.dead){s.faded||s.shield?s.vis.end():s.vis.end(s.pos);shots.splice(shots.indexOf(s),1);s.onEnd?.(s)}else{place(s);s.vis.update(dt)}}}
function catchShield(){P.shield=true;fighters.guerrero.setShieldVisible(true);sfx('shield_catch');shake(.1);cds.guerrero.rayo=opts.noCooldown?0:SKILLS.guerrero.rayo.cd;if(!P.act&&cls==='guerrero')hero.play('catch')}
// ================= daño recibido, bloqueo y parry
function incoming(dmg,heavy,dir,src,shot,unb){if(!P.alive)return'dodge';if(P.iframes>0||P.act?.name==='dash')return'dodge';const front=Math.abs(angd(Math.atan2(-dir.x,-dir.z),P.ry));heat=1;
 if(!unb&&P.parryT>0&&front<2.1){parry(dir,src,shot,heavy);return'parry'}
 if(!unb&&P.act?.rush&&front<1.4){sfx('block');return'block'}
 if(!unb&&P.blocking&&front<1.4){if(!opts.godMode)P.sta-=dmg*(heavy?1.5:.8);fx.burst('shieldHit',tmp.copy(P.pos).addScaledVector(fwd(dirT),.6).setY(1.2),dir,heavy?1.2:.7);sfx('block');shake(heavy?.35:.15);P.push.addScaledVector(dir,heavy?7:3);hitStop(.03);if(P.sta<=0){P.sta=0;P.blocking=false;act('knock',{lock:true});ui.toast('Guardia rota')}else hurtHP(dmg*(heavy?.25:.1),false,dir);return'block'}
 if(opts.godMode){fx.burst('sparks',tmp.copy(P.pos).setY(1.2),dir,.6);return'hit'}
 hurtHP(dmg,true,dir);fx.burst(opts.gore?'blood':'sparks',tmp.copy(P.pos).setY(1.25),dir,heavy?1.5:1);sfx('hurt');hurtV=1;shake(heavy?.6:.3);hitStop(heavy?.08:.04);P.push.addScaledVector(dir,heavy?10:3.5);P.combo=0;ui.combo(0);
 if(P.alive){const hyper=P.act&&(P.act.skill||P.act.name==='heavy'||P.act.name==='knock');if(heavy&&P.act?.name!=='knock'){knockDown(dir)}else if(!hyper){act('hurt',{lock:true});P.iframes=.4}}return'hit'}
function knockDown(dir){if(!opts.ragdoll||!hero.ragdoll){act('knock',{lock:true});P.iframes=1;return}endTrails();buf=null;P.blocking=false;hero.setSwordGlow(0);hero.onGetUp=()=>{P.ry=hero.root.rotation.y};hero.ragdoll(dir.clone().multiplyScalar(6).setY(3),{auto:true});P.act={name:'knock',lock:true,rag:true,t:0,dur:4,et:4,ht:0,sp:1};P.iframes=2.2;sfx('body_fall',P.pos)}
function hurtHP(d,num,dir){if(opts.godMode)return;if(P.barrier>0){const b=Math.min(P.barrier,d);P.barrier-=b;d-=b}P.hp-=d;if(num&&d>=1){const s=toScreen(tmp.copy(P.pos).setY(2.2));ui.damage(s.x,s.y,Math.round(d),'hurt')}if(P.hp<=0){P.hp=0;P.alive=false;P.blocking=false;P.stealth=0;hero.setAlpha?.(1);act('death',{lock:true,hold:true});if(opts.ragdoll&&hero.ragdoll)hero.ragdoll((dir||fwd(tmp).negate()).clone().multiplyScalar(6).setY(2.2));sfx('death');sfx('body_fall',P.pos,{vol:.8});slowT=slowMax=1.2;deathT=2.4;fx.burst('bloodBig',tmp.copy(P.pos).setY(1.2),dir||null,1.2)}}
function parry(dir,src,shot,heavy){P.ry=Math.atan2(-dir.x,-dir.z);hero.root.rotation.y=P.ry;act('parry',{});P.iframes=.4;P.sta=Math.min(CFG.stamina,P.sta+30);fwd(dirT);const c=P.pos.clone().addScaledVector(dirT,.75).setY(1.3),f=dirT.clone();
 fx.burst('parry',c,f,heavy?1.4:1);fx.ring(c.clone().setY(.06),{color:0xffd27a,r0:.3,r1:3.2,dur:.45,y:.06});room.pulseLight(c,0xffd27a,12,.35);sfx('parry');shake(.4);hitStop(.09);flashV=.08;const s=toScreen(c);ui.damage(s.x,s.y-30,'PARRY','parry');
 if(shot&&opts.parryReflect){const d=src&&!src.dead?dirTo(src,P.pos):f.clone();fire({kind:shot.kind,pos:P.pos.clone().addScaledVector(d,.9).setY(shot.pos.y),dir:d,speed:shot.speed*1.7,dmg:shot.dmg*3.2,r:shot.r+.15,range:22,pierce:1,heavy:true,knock:6,stagger:.8,crit:true})}
 if(opts.parryStun){for(const e of enemies)if(!e.dead){if(e===src&&!shot)e.parried?e.parried():e.stun(2.2);else if(e.pos.distanceTo(P.pos)<2.8)e.stun(e.tier>=3?1:2)}}else if(src&&!src.dead&&!shot)hurt(src,1,{dir:f,knock:3,stagger:.35});
 if(opts.parrySlow)slowT=slowMax=.65;if(opts.parryCounter){P.counter=3;ui.toast('Contraataque listo: clic derecho')}}
// ================= acciones
const evT=(n,k,d)=>hero.anim.clips[n]?.events?.find(e=>e.name===k)?.t??d;
function endTrails(){trail?.end();trail2?.end();trail=trail2=null}
function act(name,o={}){if(!hero.anim.clips[name]){console.warn('sin clip',cls,name);name='light1'}const d=hero.play(name,{...(o.fade!=null&&{fade:o.fade}),speed:o.speed||1,hold:!!o.hold});endTrails();const sp=o.speed||1;fired=0;P.act={name,t:0,dur:o.loop?1e9:d,sp,ht:evT(name,'hit',.15)/sp,et:(o.end??evT(name,'end',(hero.anim.clips[name].dur||.5)*.8))/sp,...o};return P.act}
const onEv=n=>{if(n==='hit'&&P.act){const a=P.act;a.fired=true;a.hit?.(fired++)}};for(const f of Object.values(fighters)){f.anim.onEvent=onEv;f.onStep=()=>sfx('footstep_stone',P.pos,{vol:.35,pitch:rnd(.9,1.1)})}
const face=()=>{P.ry=Math.atan2(aim.x,aim.z)};
function assist(max=3.6,cone=.5){const e=nearestAim(max,cone);if(e)P.ry=Math.atan2(e.pos.x-P.pos.x,e.pos.z-P.pos.z)}
const tcol=()=>cls==='picaro'?0xd9c2ff:cls==='sacerdote'?0xffe2a0:cls==='brujo'?0x9dffc0:0x9fdcff;
const deny=k=>{ui.flashSkill(k);buf=null};
const arrow=(a,o)=>fire({kind:'arrowHero',pos:G.at(.8,1.35),dir:V(Math.sin(a),0,Math.cos(a)),speed:27,range:17,r:.2,knock:1.5,stagger:.25,onHit(s,e){for(const R of G.rods)if(Math.hypot(e.pos.x-R.pos.x,e.pos.z-R.pos.z)<9&&!e.dead){bolt(R.pos,mid(e).clone(),'rayo');hurt(e,16,{el:'rayo',dir:s.dir.clone(),knock:1,quiet:true})}},...o});
const CMD={
 light(){if(B.bow&&P.act?.name!=='bash2'){const nr=nearestAim(2.4,1.3);if((P.bash===1&&P.bashT>0)||(nr&&P.bashCd<=0&&P.bash===0))return CMD.bash(nr)}face();assist(B.bow?15:3.8,B.bow?.16:.6);const i=P.chainT>0?P.chain:0,k=B.l[i];P.chain=(i+1)%3;P.chainT=1.1;act('light'+(i+1),{trail:B.bow?0:tcol(),lunge:k.lunge,hit(j){sfx(B.snd[0],P.pos,{pitch:1-i*.05+j*.04});if(B.bow){for(let q=0;q<(k.n||1);q++)arrow(P.ry+(q-((k.n||1)-1)/2)*.13,{dmg:k.dmg})}else melee({...k,knock:k.big?6:2.5,stagger:k.big?.5:.3})}})},
 bash(e){face();if(e)P.ry=Math.atan2(e.pos.x-P.pos.x,e.pos.z-P.pos.z);const two=P.bash===1,k=B.bash[two?1:0];if(!two)P.bashOk=false;P.bash=two?0:1;P.bashT=1.1;if(two)P.bashCd=4;act(hero.anim.clips['bash'+(two?2:1)]?'bash'+(two?2:1):two?'heavy':'light1',{trail:0xe8ffd0,lunge:k.lunge,hit(){sfx('bow_bash');const n=melee({...k,heavy:two,big:true,knock:two?9:4,stagger:.7});if(!two)P.bashOk=n>0;else if(n&&P.bashOk){heal(38);G.stealth(3);fx.burst('ash',P.pos.clone().setY(1),null,1.4);ui.toast('¡Doble golpe! Vida e invisibilidad')}}})},
 heavyStart(){if(P.counter>0){P.counter=0;return CMD.heavy(1,true)}face();sfx(B.bow?'bow_draw':'charge');held=0;act('heavy_charge',{loop:true,charge:true})},
 heavy(c,counter){face();assist(B.bow?18:4.4,B.bow?.12:.5);const k=B.h,m=(1+c*1.2)*(counter?1.6:1);act('heavy',{trail:B.bow?0:counter?0xffd27a:tcol(),speed:counter?1.35:1,lunge:k.lunge&&k.lunge+c*.9,hit(){sfx(B.snd[1],P.pos,{pitch:.85});if(B.bow)fire({kind:'arrowHeavy',pos:G.at(.9,1.35),dir:fwd(V()),speed:36,dmg:k.dmg*m,r:.35,range:24,pierce:4+c*6|0,heavy:true,knock:7,stagger:.7,crit:counter,launch:c>.8?3:0});else melee({...k,dmg:k.dmg*m,heavy:true,crit:counter,knock:8,stagger:.8,launch:c>.6||counter?k.launch:0});if(k.wave){fire({kind:'waveHeavy',pos:G.at(1.3,1),dir:fwd(V()),speed:17,dmg:k.wave*m,r:.5,w:1.1+c*.5,range:8+c*7,pierce:12,heavy:true,basic:true,knock:7,stagger:.6});sfx('wave',P.pos,{pitch:.75})}shake(.2+c*.15);hero.setSwordGlow(0)}});hero.setSwordGlow(1)},
 dash(){const k=CFG.dash;if(dashCd>0||P.sta<k.sta)return deny('dash');dashCd=opts.noCooldown?0:k.cd;if(!opts.noCooldown)P.sta-=k.sta;const m=moveDir(V());if(m.lengthSq()<.01)fwd(m);P.ry=Math.atan2(m.x,m.z);P.iframes=k.time+.1;sfx('dash');fx.burst('dust',tmp.copy(P.pos).setY(.1),m,1);act('dash',{dashDir:m,ghosts:0,end:k.time,fade:.03})}};
for(const el of ELS)CMD[el]=()=>{const s=SKILLS[cls][el],c=cds[cls];if(c[el]>0||(s.needShield&&!P.shield))return deny(el);face();c[el]=opts.noCooldown?0:s.cd;ui.flashSkill(el);sfx('cast_'+el);room.react?.(P.pos,el,.7);hero.setSwordGlow(1);if(cls==='brujo'||cls==='sacerdote')fx.castHand?.(G.hand(),el);heat=1;
 if(s.rush){hero.setShieldGlow?.(1);sfx('shieldrush');act('sk_'+el,{loop:true,rush:s.rushOpts,skill:el,dir:fwd(V()),hitSet:new Set(),dustT:0,fade:.05});return}
 const id=cls;act('sk_'+el,{skill:el,trail:B.bow||id==='brujo'||(id==='guerrero'&&(el==='rayo'||el==='tierra'))?0:elc(el),hit(i){s.run(G,i)}});s.start?.(G)};
const canAct=()=>P.alive&&started&&(!P.act||P.act.charge||(!P.act.lock&&P.act.t>=P.act.et));
const cancel=()=>P.alive&&started&&P.act&&!P.act.lock&&P.act.name!=='dash'&&!P.act.rush&&(P.act.fired||P.act.t<P.act.ht*.7||P.act.charge);
function want(c){if(started&&P.alive)buf={c,t:.28}}
function runBuf(rdt){if(!buf)return;buf.t-=rdt;const c=buf.c;if(canAct()||(c==='dash'&&cancel())){buf=null;P.blocking=false;P.parryT=0;hero.setShieldGlow?.(0);if(c!=='heavyStart')hero.setSwordGlow(0);CMD[c]()}else if(buf.t<=0)buf=null}
function moveDir(o){let x=0,y=0;if(keys.KeyW||keys.ArrowUp)y++;if(keys.KeyS||keys.ArrowDown)y--;if(keys.KeyD||keys.ArrowRight)x++;if(keys.KeyA||keys.ArrowLeft)x--;o.set(x-y,0,-x-y);return o.lengthSq()?o.normalize():o}
function collide(p,r,me){const b=CFG.bounds;p.x=clamp(p.x,-b,b);p.z=clamp(p.z,-b,b);for(const c of room.colliders){if(me&&c.wall)continue;const dx=p.x-c.x,dz=p.z-c.z,d=Math.hypot(dx,dz),m=c.r+r;if(d<m&&d>1e-4){p.x+=dx/d*(m-d);p.z+=dz/d*(m-d)}}}
const md=V(),cv=V(),ghosts=[],tb=[V(),V(),V(),V()];
function addGhost(pos,ry,op=.32){const g=hero.ghost?.();if(!g)return;if(pos){const w=new THREE.Group();w.position.copy(pos);w.rotation.y=ry-hero.root.rotation.y;g.position.sub(P.pos);w.add(g);w.userData.dispose=()=>g.userData.dispose?.();scene.add(w);ghosts.push({g:w,t:0,op})}else{scene.add(g);ghosts.push({g,t:0,op})}}
function updGhosts(dt){for(let i=ghosts.length;i--;){const h=ghosts[i];h.t+=dt/.34;h.g.traverse(m=>{if(m.material)m.material.opacity=h.op*(1-h.t)});if(h.t>=1){scene.remove(h.g);h.g.userData.dispose?.();ghosts.splice(i,1)}}}
function updRush(a,dt){const k=a.rush;P.ry+=clamp(angd(Math.atan2(aim.x,aim.z),P.ry),-2.4*dt,2.4*dt);fwd(a.dir);P.vel.copy(a.dir).multiplyScalar(k.speed*Math.min(1,.5+a.t*4));if((a.dustT-=dt)<0){a.dustT=.06;fx.burst('ash',tmp.copy(P.pos).setY(.8),tmp2.copy(a.dir).negate(),.7);addGhost()}
 let stop=a.t>k.time;for(const e of enemies){if(e.dead)continue;const dx=e.pos.x-P.pos.x,dz=e.pos.z-P.pos.z;if(Math.hypot(dx,dz)<e.radius+1.1&&dx*a.dir.x+dz*a.dir.z>-.2){if(!a.hitSet.has(e)){a.hitSet.add(e);hurt(e,k.dmg,{el:k.el,dir:a.dir.clone(),knock:4,stagger:.8,kind:'shield'});hitStop(.04);shake(.3)}if(e.tier>=3)stop=true;else if(!e.dead){e.pos.x+=a.dir.x*k.speed*.9*dt;e.pos.z+=a.dir.z*k.speed*.9*dt}}}
 for(const s of shots)if(s.owner==='enemy'&&Math.hypot(s.pos.x-P.pos.x,s.pos.z-P.pos.z)<1.1)s.dead=true;
 const b=CFG.bounds-.02;if(a.t>.05&&((Math.abs(P.pos.x)>=b&&P.pos.x*a.dir.x>0&&Math.abs(a.dir.x)>.5)||(Math.abs(P.pos.z)>=b&&P.pos.z*a.dir.z>0&&Math.abs(a.dir.z)>.5)))stop=true;
 if(stop){hero.setShieldGlow?.(0);act('chargeHit',{});P.act.fired=true;fx.nova(G.at(.8),{element:k.el,r:3,dur:.35});area({pos:G.at(.9),r:2.6,dmg:26,el:k.el,heavy:true,launch:6});sfx('explosion',P.pos,{vol:.6});shake(.45)}}
function updPlayer(dt,rdt){for(const id of IDS)for(const e of ELS)if(cds[id][e]>0)cds[id][e]=Math.max(0,cds[id][e]-dt);dashCd=Math.max(0,dashCd-dt);swapCd=Math.max(0,swapCd-rdt);P.iframes=Math.max(0,P.iframes-dt);P.parryT=Math.max(0,P.parryT-dt);P.counter=Math.max(0,P.counter-rdt);P.crit=Math.max(0,P.crit-dt);P.chainT-=dt;if(P.bashT>0&&(P.bashT-=dt)<=0&&P.bash===1){P.bash=0;P.bashCd=4}P.bashCd=Math.max(0,P.bashCd-dt);if(P.fury>0&&(P.furyT-=dt)<=0){P.fury--;P.furyT=.35;fx.fury?.(hero.root,cls==='guerrero'?P.fury/FMAX:0)}if((P.barrier>0)!==!!P._bf){P._bf=P.barrier>0;fx.barrier?.(hero.root,P._bf)}if(P.stealth>0&&(P.stealth-=dt)<=0){P.stealth=0;hero.setAlpha?.(1);buffs.delete('stealth')}if(P.comboT>0&&(P.comboT-=dt)<=0){P.combo=0;ui.combo(0)}
 runBuf(rdt);moveDir(md);const a=P.act;P.vel.set(0,0,0);
 if(a){a.t+=dt;if(a.rag&&a.t>.15&&!hero.ragdolling&&!hero.playing?.startsWith?.('getup')){P.act=null;P.iframes=.4}else if(a.rag&&!hero.ragdolling&&a.t>.4){a.gu=(a.gu||0)+dt;if(a.gu>.5&&buf){hero.stop(.12);P.act=null}}
  if(a.name==='dash'){P.vel.copy(a.dashDir).multiplyScalar(a.t<CFG.dash.time?CFG.dash.speed*(cls==='picaro'?1.2:1):4);if(a.t>a.ghosts*.05&&a.ghosts<3){a.ghosts++;addGhost()}}
  else if(a.rush)updRush(a,dt);
  else if(a.charge){face();held+=dt;const c=clamp(held/.9,0,1);hero.setSwordGlow(c);if(c>=1&&!a.full){a.full=true;fx.ring(tmp.copy(P.pos).setY(.05),{color:tcol(),r0:.3,r1:1.8,dur:.3,y:.05});sfx('rune',P.pos,{pitch:.6})}if(md.lengthSq())P.vel.copy(md).multiplyScalar(1.7);if(!mouse.r&&held>.12)CMD.heavy(c)}
  else if(a.lunge&&a.t>a.ht*.45&&a.t<a.ht+.05){const n=nearestAim(1.3,.7,fwd(tmp));if(!n)P.vel.copy(fwd(tmp)).multiplyScalar(a.lunge/(a.ht*.55+.05))}
  if(a.trail&&P.act===a){const on=a.t>a.ht-.11&&a.t<(a.lt??a.ht)+.17;if(on){if(!trail)trail=fx.trail(a.name==='heavy'?'heavy':'arma',{color:a.trail,width:1,element:a.skill});hero.bladePoints(tb[0],tb[1]);trail.push(tb[0],tb[1]);if(hero.offBladePoints&&hero.offBladePoints(tb[2],tb[3])!==null&&cls==='picaro'){if(!trail2)trail2=fx.trail('arma2',{color:a.trail,width:1});trail2.push(tb[2],tb[3])}}else if(trail&&a.t>a.ht)endTrails()}
  if(P.act===a&&!a.loop){if(!a.lock&&a.t>=a.et&&md.lengthSq()){hero.stop(.16);P.act=null}else if(a.t>=a.dur&&!a.hold)P.act=null;if(!P.act){hero.setSwordGlow(0);endTrails()}}}
 if(P.leapT>0){P.leapT-=dt;P.vel.copy(P.leapV)}
 const wantB=(keys.ShiftLeft||keys.ShiftRight)&&P.alive&&started&&!(cls==='guerrero'&&!P.shield);if(wantB&&(!P.act||(P.act.name==='parry'&&P.act.t>=P.act.et))){if(!P.blocking){P.blocking=true;P.act=null;hero.play('block',{fade:.05})}face()}else if(P.blocking){P.blocking=false;if(hero.playing==='block')hero.stop(.12)}
 if(!P.act&&P.alive&&started&&P.leapT<=0){P.vel.copy(md).multiplyScalar(P.blocking?CFG.blockSpeed:B.speed*(P.stealth>0?1.25:1));if(md.lengthSq()&&!P.blocking)P.ry+=angd(Math.atan2(md.x,md.z),P.ry)*(1-Math.exp(-dt*15))}
 cv.lerp(P.vel,P.act||P.leapT>0?1:1-Math.exp(-dt*14));P.pos.addScaledVector(cv,dt).addScaledVector(P.push,dt);P.push.multiplyScalar(Math.exp(-dt*7));
 if(P.act?.name!=='dash'&&!P.act?.rush)for(const e of enemies){if(e.dead||e.launched||e.ragdolling)continue;const dx=P.pos.x-e.pos.x,dz=P.pos.z-e.pos.z,d=Math.hypot(dx,dz),m=P.radius+e.radius;if(d<m&&d>1e-3){const f=(m-d)*(e.tier>=3?.9:.45);P.pos.x+=dx/d*f;P.pos.z+=dz/d*f;e.pos.x-=dx/d*(m-d-f);e.pos.z-=dz/d*(m-d-f)}}
 collide(P.pos,P.radius,true);P.pos.y=0;const R=hero.root;if(hero.ragdolling){P.pos.x=R.position.x;P.pos.z=R.position.z;collide(P.pos,P.radius)}else R.position.copy(P.pos);if(P.alive&&!hero.ragdolling&&!P.act?.rag)R.rotation.y+=angd(P.ry,R.rotation.y)*(1-Math.exp(-dt*(P.act?34:15)));const s=Math.sin(R.rotation.y),c=Math.cos(R.rotation.y),mx=P.act?0:cv.x,mz=P.act?0:cv.z;hero.loco.vx=mx*c-mz*s;hero.loco.vz=mx*s+mz*c;
 if(P.alive)P.sta=Math.min(CFG.stamina,P.sta+(P.blocking?8:P.act?.rush?0:CFG.staRegen)*dt);hero.update(dt,rdt)}
// ================= entrada
function updAim(){ndc.set(mouse.x/innerWidth*2-1,-(mouse.y/innerHeight)*2+1);ray.setFromCamera(ndc,camera);if(ray.ray.intersectPlane(plane,aimPt)){tmpS.set(aimPt.x-P.pos.x,0,aimPt.z-P.pos.z);if(tmpS.lengthSq()>.04)aim.copy(tmpS.normalize())}}
addEventListener('keydown',e=>{if(e.target.matches?.('input,select,textarea')&&e.code!=='Tab')return;if(e.code==='Tab'){e.preventDefault();return}if(/^(Space|Arrow)/.test(e.code))e.preventDefault();if(e.repeat||e.ctrlKey||e.metaKey)return;keys[e.code]=true;if(!started)return;
 if(CODE[e.code]){if(e.code==='KeyR'&&!P.alive){if(deathT<=0)restart();return}return want(CODE[e.code])}
 const d=/^Digit(\d)$/.exec(e.code)?.[1];if(d>=1&&d<=5)return swap(IDS[d-1]);if(d==='6')return spawnN(pick(['melee','melee','archer']),1,ui.spawnElement);if(d==='7')return spawnN(pick(['huskarl','berserker']),1,ui.spawnElement);if(d==='8')return spawnN(pick(['brute','nigromante']),1,ui.spawnElement);if(d==='9')return spawnN('jarl',1,ui.spawnElement);if(d==='0')return clearAll();
 if(e.code==='Space')return want('dash');
 if(e.code.startsWith('Shift')&&!(cls==='guerrero'&&!P.shield)){const a=P.act;if(!a||a.name==='parry'||(!a.lock&&!a.rush&&a.name!=='dash'&&(a.fired||a.t<a.ht*.6||a.charge))){if(a&&a.name!=='parry'){hero.stop(.05);P.act=null;endTrails()}if(time-lastParry>.32){P.parryT=CFG.parryWindow;lastParry=time;const h=hero;h.setShieldGlow?.(1);setTimeout(()=>{if(!P.act?.rush)h.setShieldGlow?.(0)},180)}}}});
addEventListener('keyup',e=>{keys[e.code]=false});addEventListener('blur',()=>{for(const k in keys)keys[k]=false;mouse.l=mouse.r=false});
addEventListener('pointermove',e=>{mouse.x=e.clientX;mouse.y=e.clientY});addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('mousedown',e=>{e.preventDefault();canvas.focus();if(e.button===0){mouse.l=true;want('light')}if(e.button===2){mouse.r=true;want('heavyStart')}});addEventListener('mouseup',e=>{if(e.button===0)mouse.l=false;if(e.button===2)mouse.r=false});
canvas.addEventListener('wheel',e=>{e.preventDefault();if(started&&Math.abs(e.deltaY)>4)swap(IDS[(IDS.indexOf(cls)+(e.deltaY>0?1:4))%5])},{passive:false});
// ================= bucle
const bars=Array.from({length:CFG.maxEnemies},()=>({x:0,y:0,frac:0,visible:false,element:null,mark:null}));let fpsA=60,uiT=0,slowF=0,lowT=0;
function step(rdt){rdt=Math.min(rdt,.05);real+=rdt;if(stopT>0)stopT-=rdt;if(slowT>0)slowT-=rdt;const slow=slowT>0?.22+.78*(1-clamp(slowT/slowMax*2.2,0,1)):1;ts=stopT>0?.04:slow;const dt=rdt*ts;time+=dt;ctx.time=time;
 updAim();if(mouse.l&&!buf&&canAct()&&!P.blocking&&!P.act?.charge)want('light');updPlayer(dt,rdt);
 for(let i=timers.length;i--;){const t=timers[i];if((t.t-=dt)<=0){timers.splice(i,1);t.f()}}
 for(let i=tasks.length;i--;){const t=tasks[i];if(!t.up(dt)){const j=tasks.indexOf(t);if(j>=0)tasks.splice(j,1)}}
 updZones(dt);ctx.player=P.stealth>0?decoy:P;const C=opts.enemyAI?ctx:idleCtx;let alive=0;
 for(let i=enemies.length;i--;){const e=enemies[i];if(!e)continue;e.update(dt,C);if(e.removed){dropMark(e);e.dispose();enemies.splice(i,1);continue}if(e.dead)continue;alive++;collide(e.pos,e.radius);if(e.mark&&e._mt<time)setMark(e,null);syncStatus(e);if(e._pt>time&&(e._pk=(e._pk||0)-dt)<=0){e._pk=.6;const d=e._pn*2.6;hurt(e,d,{el:null,dot:true,noReact:true,poison:true})}if(e._bt>time&&(e._bk=(e._bk||0)-dt)<=0){e._bk=.5;hurt(e,e._bd*.5,{el:null,dot:true,noReact:true})}}
 updShots(dt);updGhosts(dt);fx.update(dt,rdt);room.update(time,dt,P.pos);
 if(opts.autoSpawn&&started&&P.alive&&(autoT-=dt)<0){autoT=1.4;if(alive<9)spawnN(pick(['melee','melee','melee','archer','archer','huskarl','huskarl','berserker','brute','nigromante']),1)}
 if(deathT>0&&(deathT-=rdt)<=0)ui.showDeath();heat=Math.max(0,heat-rdt*.12);audio.setIntensity?.(started&&P.alive?clamp((alive?.35:0)+heat*.4+alive*.025,0,1):0);
 tmp.copy(P.pos).addScaledVector(aim,1.3);camP.lerp(tmp,1-Math.exp(-rdt*6));trauma=Math.max(0,trauma-rdt*1.6);shakeT+=rdt*30;const q=trauma*trauma;camera.position.copy(camP).add(camO);camera.position.y+=1;camera.lookAt(camP.x,1,camP.z);if(q>0){camera.translateX(Math.sin(shakeT*1.7)*q*.45);camera.translateY(Math.sin(shakeT*2.3)*q*.4);camera.rotateZ(Math.sin(shakeT*1.1)*q*.02)}camera.updateMatrixWorld();
 hurtV=Math.max(0,hurtV-rdt*2.2);flashV=Math.max(0,flashV-rdt*3);slowF+=((slowT>0?1:0)-slowF)*(1-Math.exp(-rdt*10));post.set('hurt',Math.max(hurtV,P.hp<CFG.hp*.25?.35:0));post.set('slow',slowF);post.set('flash',flashV);audio.setSlow(slowF);
 for(let i=0;i<bars.length;i++){const b=bars[i],e=enemies[i];b.visible=!!e&&!e.dead&&e.state!=='spawn';if(b.visible){const s=toScreen(tmp.set(e.pos.x,(e.height||1.8)+.3,e.pos.z));b.x=s.x;b.y=s.y;b.frac=e.hp/e.maxHp;b.element=e.element;b.mark=e.mark;b.tier=e.tier||1;b.poise=e.poiseMax?clamp(e.poise/e.poiseMax,0,1):0;b.poison=e._pt>time?e._pn:0;b.exposed=e.exposed>0;b.visible=s.x>-40&&s.y>-40&&s.x<innerWidth+40&&s.y<innerHeight+40}}ui.enemyBars(bars);
 key.position.set(P.pos.x+1.5,3.6,P.pos.z+.6);ui.setHP(P.hp,CFG.hp);ui.setStamina(P.sta,CFG.stamina);ui.setBarrier?.(P.barrier,BMAX);for(const e of ELS){const s=SKILLS[cls][e],out=s.needShield&&!P.shield;ui.setCooldown(e,out?1:cds[cls][e]/s.cd,cds[cls][e])}ui.setCooldown('dash',dashCd/CFG.dash.cd,dashCd);
 if((uiT-=rdt)<0){uiT=.25;while(dmgLog.length&&dmgLog[0][0]<time-3)dmgLog.shift();dps=dmgLog.reduce((a,b)=>a+b[1],0)/3;ui.stats({fps:Math.round(fpsA),enemies:alive,projectiles:shots.length,dps:Math.round(dps)});const L=[];for(const[k,b]of buffs){if(b.end<time)buffs.delete(k);else L.push({id:b.id,label:b.label,secs:b.end-time})}ui.buffs?.(L);ui.passive?.(cls==='guerrero'?{label:'Furia',frac:P.fury/FMAX,text:'Crítico '+Math.round(P.fury*FURY*100)+' %'}:cls==='cazador'?{label:'Golpe de arco',frac:1-P.bashCd/4,text:P.bashCd>0?P.bashCd.toFixed(0)+' s':'Listo'}:cls==='sacerdote'?{label:'Escudo de fe',frac:P.barrier/BMAX,text:Math.round(P.barrier)+''}:cls==='brujo'?{label:'Sed de vida',frac:1,text:'28 %'}:{label:'Veneno',frac:1,text:'×8'});bossUI()}
 if(opts.hitboxes)drawDbg(dt)}
let bossOn=null;function bossUI(){let b=null,bd=1e9;for(const e of enemies)if(!e.dead&&e.tier>=4){const d=e.tier>=5?-1:Math.hypot(e.pos.x-P.pos.x,e.pos.z-P.pos.z);if(d<bd){bd=d;b=e}}const J=!!b&&b.tier>=5;if(J!==bossOn){bossOn=J;audio.setBoss?.(J)}ui.boss?.(b?{name:ENEMY_TYPES[b.type].label,frac:Math.max(0,b.hp/b.maxHp),poise:b.poiseMax?clamp(b.poise/b.poiseMax,0,1):0,phase:b.tier>=5?b.phase||1:0,element:b.element,exposed:b.exposed>0}:null)}
let last=0;function frame(now){requestAnimationFrame(frame);const r=Math.min((now-last)/1000,.5);last=now;fpsA+=(1/Math.max(r,.001)-fpsA)*.05;const c0=performance.now();if(!ui.guideOpen)step(r);post.render(r);cpuMs+=(performance.now()-c0-cpuMs)*.05;
 // ajuste en vivo: primero baja la resolución interna, luego el nivel; sube despacio cuando sobra
 if(started&&document.hasFocus()&&!ui.guideOpen){acc+=r;frames++;if(acc>.6){const f=frames/acc,cpuBound=cpuMs>13;acc=frames=0;
  if(f<52&&!cpuBound){good=0;const lo=curQ==='baja'?.55:.7;if(rs>lo){rs=Math.max(lo,rs-(f<35?.2:.1));post.setScale(rs)}else if(opts.quality==='auto'&&curQ!=='baja'&&++bad>=2){bad=0;setQ(LV[LV.indexOf(curQ)-1]);rs=.85;post.setScale(rs)}}
  else if(f>57){bad=0;if(rs<1&&++good>=8){good=0;rs=Math.min(1,rs+.05);post.setScale(rs)}}else good=0;
  ui.setInfo?.(gpu+' · calidad '+curQ+' · resolución '+Math.round(rs*100)+' % · lógica '+cpuMs.toFixed(1)+' ms')}}}
let acc=0,frames=0,good=0,bad=0;
await prog(.93,'Templando el acero…');if(audio.ready)await Promise.race([audio.ready,new Promise(r=>setTimeout(r,6000))]);
P.ry=hero.root.rotation.y=Math.PI*.25;for(const k in opts)applyOpt(k,opts[k]);resize();
// precalentar: todas las clases, enemigos y efectos se compilan aquí y no en plena pelea
for(const f of Object.values(fighters)){f.setVisible(true);f.update(.016,.016)}prewarmEnemies?.(scene,renderer,camera,2);fx.warmup?.();for(const t in ENEMY_TYPES)spawnAt(t,2,2);step(.016);for(const f of Object.values(fighters))f.setVisible(true);renderer.compile(scene,camera);post.render(.016);for(const e of enemies)e.update(.016,idleCtx);fx.update(.016,.016);post.render(.016);for(const id in fighters)if(id!==cls)fighters[id].setVisible(false);
{// dibuja una vez TODO lo que existe (aunque esté oculto o con 0 instancias) para que nada se compile jugando
 const keep=hero.ghost();if(keep){scene.add(keep);window.__keep=keep}
 const far=V(0,-30,0);const hs=[fx.wall?.(far,V(0,0,1),{element:'hielo',len:3,dur:9}),fx.zone?.('dome',far,{r:2,dur:9,element:'luz'}),fx.zone?.('blackhole',far,{r:2,dur:9,element:'sombra'}),fx.beam?.({element:'luz',width:.5})];for(const k of['waveHeavy','moon','bolt','soul','shield','rock','judgement','quake'])hs.push(fx.projectile(k,{element:'fuego'}));fx.update(.016,.016);
 const st=[];scene.traverse(o=>{const g=o.geometry,r=[o,o.visible,o.count,g?.instanceCount,o.frustumCulled];st.push(r);o.visible=true;o.frustumCulled=false;if(o.isInstancedMesh&&!o.count)o.count=1;if(g?.isInstancedBufferGeometry&&!g.instanceCount)g.instanceCount=1});
 const lights=[];for(const r of st)if(r[0].isLight&&!r[1]){r[0].visible=false}
 renderer.compile(scene,camera);post.render(.016);post.render(.016);
 for(const[o,v,c,n,f]of st){o.visible=v;o.frustumCulled=f;if(o.isInstancedMesh)o.count=c;if(o.geometry?.isInstancedBufferGeometry)o.geometry.instanceCount=n}
 for(const h of hs)h?.end?.();if(keep)scene.remove(keep)}
await prog(.98,'Midiendo tu equipo…');ready=true;if(opts.quality==='auto'&&!TEST)bench();
clearAll();await prog(1);
document.getElementById('load').remove();if(softGPU||weakGPU)setTimeout(()=>ui.toast(softGPU?'El navegador no está usando tu tarjeta gráfica: activa la aceleración por hardware':'El navegador usa la gráfica integrada, no la NVIDIA'),1500);
window.__game={P,G,enemies,shots,zones,tasks,timers,opts,step,post,renderer,scene,camera,fighters,get hero(){return hero},get cls(){return cls},CMD,want,swap,keys,mouse,aimPt,spawnAt,spawnN,start,restart,clearAll,cds,ui,fx,room,ctx,hurt,setMark,react,REACTIONS,incoming,parryNow(){P.parryT=CFG.parryWindow},resetSwap(){swapCd=0},sim(n,dt=1/60){for(let i=0;i<n;i++)step(dt)},draw(){post.render(1/60)}};
if(!TEST)requestAnimationFrame(t=>{last=t;frame(t)});
