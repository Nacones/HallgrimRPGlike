// Material físico de los campeones: mapas PBR, piel con luz que se cuela, tela con pelusa, pelo con brillo alargado.
import * as THREE from 'three';
import { DQ_GLSL, DQ_NOR, DQ_POS } from './rig.js';
import { RIM_LIGHT, SKIN_LIGHT } from './skin-light.js';
import { CLOTH_NORMAL, CLOTH_PARS, CLOTH_POSITION } from './fabric.js';
import { BLANK } from './champion-assets.js';

const NOISE = `
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`;

// Faldas, túnicas y capas nunca dejan pasar una pierna: sus vértices se apartan de cuatro cápsulas
// (muslos y pantorrillas) hacia el lado del que cuelgan, como una lona sobre un poste, y conservan el orden de las capas.
const LEG_PARS = 'uniform vec4 uLeg[8];uniform vec3 uFwd,uBack;uniform vec4 uTor[3];\n';
const LEG_PUSH = `#ifdef USE_SKINNING
{float cw=sup.w/255.;
if(cw>.02){vec3 wq=(modelMatrix*vec4(transformed,1.)).xyz,n=vec3(position.x,0.,position.z-uFwd.z);n=normalize(vec3(n.x*uFwd.y+n.z*uFwd.x,0.,n.z*uFwd.y-n.x*uFwd.x)+1e-5);
for(int i=0;i<4;i++){vec3 a=uLeg[i*2].xyz,b=uLeg[i*2+1].xyz-a;float t=clamp(dot(wq-a,b)/dot(b,b),0.,1.);vec3 e=wq-a-b*t;float d=length(e),R=mix(uLeg[i*2].w,uLeg[i*2+1].w,t)*(i<2?mix(.86,1.05,smoothstep(.0,.3,t)):1.)+sup.z*.00022;
vec3 m=n;float lim=.6,w=cw;if(i<2){vec3 bn=normalize(b);float h=length(bn.xz),f=smoothstep(.7,.92,h)*smoothstep(.1,.5,dot(bn.xz/max(h,.01),n.xz));m=mix(n,vec3(.5,1.,.5)*vec3(n.x,1.,n.z),f);m=normalize(m-bn*dot(bn,m)*f);lim=mix(.6,R*3.2,f);w*=1.-f*smoothstep(.86,1.,t);}
float en=dot(e,m),et=sqrt(max(d*d-en*en,0.)),x=en-(et<R?sqrt(R*R-et*et):(R-et)*3.);
if(x<.03&&et<R*1.7&&x>-lim)wq+=m*(.03*exp((x-.03)/.03)-x)*w;}
if(sup.z>120.)for(int i=0;i<2;i++){vec3 a=uTor[i].xyz,b=uTor[i+1].xyz-a;float t=clamp(dot(wq-a,b)/dot(b,b),0.,1.),R=mix(uTor[i].w,uTor[i+1].w,t)+.012;vec3 e=wq-a-b*t;
float en=dot(e,uBack),et=sqrt(max(dot(e,e)-en*en,0.)),x=en-(et<.2?R:R-(et-.2)*2.);
if(x<.03&&et<.34&&x>-.5)wq+=uBack*(.03*exp((x-.03)/.03)-x)*cw;}
transformed=(bindMatrixInverse*vec4(wq,1.)).xyz;}}
#endif
`;

// La tela de fuera gana unos centímetros de profundidad: la de dentro no asoma entre sus pliegues.
const LAYER =
  'if(sup.z>0.){vec4 lz=projectionMatrix*vec4(mvPosition.xy,mvPosition.z+sup.z*.0003,1.);gl_Position.z=lz.z/lz.w*gl_Position.w;}';

// Superficies (atributo `sup.x`): 1 piel · 2 cuero y madera · 3 metal · 4 tela · 5 hueso · 6 pelo y pluma · 7 esmalte y piedra · 8 ojo
/** Mismos uniformes que sculptMaterial (uFlash, uEm, uDis, uRim, uAl…), así el resto del juego lo maneja igual. */
export function championMaterial({
  emissive = 0x59c8ff,
  rim = 0.5,
  rimColor = 0x8fb4d8,
  normalScale = 1,
  lid = 0x9a6a50,
  legs = null,
  torso = null,
  cloth = null,
} = {}) {
  const m = new THREE.MeshPhysicalMaterial({
    map: BLANK.color,
    normalMap: BLANK.normal,
    roughnessMap: BLANK.orm,
    metalnessMap: BLANK.orm,
    aoMap: BLANK.orm,
    roughness: 1,
    metalness: 1,
    sheen: 1,
    sheenRoughness: 0.55,
    sheenColor: 0xffffff,
    side: THREE.FrontSide,
  });
  m.normalScale.set(normalScale, -normalScale);
  const u = (m.userData.u = {
    uFlash: { value: 0 },
    uFlashC: { value: new THREE.Color(1, 1, 1) },
    uEm: { value: new THREE.Color(emissive) },
    uEmI: { value: 1 },
    uDis: { value: 0 },
    uRim: { value: rim },
    uRimC: { value: new THREE.Color(rimColor) },
    uBmp: { value: new THREE.Vector2() },
    uDQ: { value: 0 },
    uAl: { value: 1 },
    uLid: { value: 0 },
    /** 0 hasta que llegan las texturas: la ropa interior se pinta lisa */
    uReady: { value: 0 },
    uLidC: { value: new THREE.Color(lid) },
  });

  m.userData.cloth = cloth;

  if (legs) {
    u.uLeg = { value: legs };
    /** x, z: hacia dónde mira la cadera · z: su centro en reposo */
    u.uTor = { value: torso };
    u.uBack = { value: new THREE.Vector3(0, 0, -1) };
    u.uFwd = { value: new THREE.Vector3(0, 1, 0) };
  }

  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, cloth);
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec4 sup;varying vec3 vP;flat varying vec3 vS;' +
          DQ_GLSL +
          (legs ? LEG_PARS : '') +
          (cloth ? CLOTH_PARS : ''),
      )
      .replace(
        '#include <skinnormal_vertex>',
        '#include <skinnormal_vertex>\n' + DQ_NOR + (cloth ? CLOTH_NORMAL : ''),
      )
      .replace(
        '#include <skinning_vertex>',
        '#include <skinning_vertex>\n' +
          DQ_POS +
          (cloth ? CLOTH_POSITION : '') +
          (legs ? LEG_PUSH : ''),
      )
      .replace('#include <project_vertex>', '#include <project_vertex>\n' + (legs ? LAYER : ''))
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvP=position;vS=vec3(sup.x,sup.y/255.,sup.z);',
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vP;flat varying vec3 vS;uniform float uReady,uFlash,uEmI,uDis,uRim,uAl;uniform vec3 uFlashC,uEm,uRimC,uLidC;uniform float uLid;bool lidOn=false;${NOISE}`,
      )
      .replace(
        'void main() {',
        `void main() {
int kd=int(vS.x+.5);
if(uAl<.999&&fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))>uAl)discard;`,
      )
      .replace(
        '#include <alphatest_fragment>',
        `#include <alphatest_fragment>
// párpado: baja sobre el ojo desde arriba (recuadro del ojo en la textura, ver OJO en tools/blender/piel.py)
if(kd==8){float ly=(vMapUv.y-.52)/.10;lidOn=ly<.18+.66*uLid;if(lidOn)diffuseColor.rgb=uLidC*(.75+.5*smoothstep(.0,.6,ly));}
if(uReady<.5&&kd==1&&vS.z>.5)diffuseColor.rgb=vec3(.045,.035,.03);
float dN=0.;if(uDis>0.){dN=n3(vP*14.)*.7+n3(vP*40.)*.3;if(dN<uDis)discard;}`,
      )
      .replace(
        '#include <lights_physical_fragment>',
        `#include <lights_physical_fragment>
{float th=kd==4?.55:kd==6?.35:kd==1?.10:0.;vec3 b=material.diffuseColor;float l=max(.02,dot(b,vec3(.3,.6,.1)));
material.sheenColor=th*mix(vec3(l),b,.6)*(kd==1?vec3(1.3,.8,.65):vec3(1.));material.sheenRoughness=kd==6?.35:.6;
if(kd==1)material.specularColor=vec3(.028);if(kd==8){material.roughness=lidOn?.55:.05;material.specularColor=vec3(.05);}}`,
      )
      .replace(
        '#include <lights_fragment_maps>',
        `#include <lights_fragment_maps>
// el metal y la laca necesitan algo que reflejar: la claridad que baja del techo de la sala, suave y sin foco propio
if(kd==3||kd==7){vec3 rv=inverseTransformDirection(reflect(-geometryViewDir,geometryNormal),viewMatrix);float up=smoothstep(-.25,.95,rv.y);
float hor=exp(-pow((rv.y-.08)/.16,2.));radiance=radiance*(kd==3?2.1:1.4)+(vec3(.95,.97,1.05)*up*.42+vec3(1.,.86,.70)*hor*.16)*(kd==3?1.:.55)*mix(1.,.55,roughnessFactor);}`,
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
if(kd==1){vec3 dd=reflectedLight.directDiffuse/max(material.diffuseColor,vec3(.02));float l=dot(dd,vec3(.33));
reflectedLight.directDiffuse*=mix(vec3(1.35,.86,.72),vec3(1.),smoothstep(.0,.75,l));reflectedLight.indirectDiffuse*=vec3(1.08,.98,.94);}
${SKIN_LIGHT('kd==1')}${RIM_LIGHT}`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `totalEmissiveRadiance+=mix(uEm,diffuseColor.rgb*2.,.35)*vS.y*uEmI;
{float nv=dot(normalize(vViewPosition),normal),fr=pow(1.-saturate(nv),3.)*smoothstep(-.3,.05,nv);totalEmissiveRadiance+=uRimC*fr*uRim*(.12+diffuseColor.rgb)*.35;}
if(uDis>0.)totalEmissiveRadiance+=vec3(1.,.35,.08)*4.*smoothstep(.06,0.,dN-uDis);`,
      )
      .replace(
        '#include <opaque_fragment>',
        'outgoingLight=mix(outgoingLight,uFlashC,uFlash)*(.3+.7*uAl);\n#include <opaque_fragment>',
      );
  };

  m.customProgramCacheKey = () => 'champion14' + (legs ? 'l' : '') + (cloth ? 'c' : '');

  /** cambia los mapas sin recompilar */
  m.userData.setMaps = (t) => {
    u.uReady.value = t === BLANK ? 0 : 1;
    m.map = t.color;
    m.normalMap = t.normal;
    m.roughnessMap = m.metalnessMap = m.aoMap = t.orm;
  };
  return m;
}
