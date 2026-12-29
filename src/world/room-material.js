// HALLGRIM — material de la sala: PBR + envejecimiento en espacio de mundo (musgo, chorretones, polvo, charcos), sombras con penumbra variable y runas.
import * as THREE from 'three';
import { NOISE } from './room-textures.js';

// Sombra direccional: penumbra según distancia al objeto que tapa (sondas con sesgo), disco de Vogel rotado. Vale para TODOS los materiales; se aplica antes de compilar.
{
  const K = 'shadowmap_pars_fragment';
  const c = THREE.ShaderChunk[K];
  const a = c.indexOf('vec2 texelSize = vec2( 1.0 ) / shadowMapSize;');
  const b = c.indexOf(') * 0.2;', a);

  if (a > 0 && b > 0) {
    THREE.ShaderChunk[K] =
      c.slice(0, a) +
      `vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
				float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
				vec2 wide = shadowRadius * texelSize * 3.4;
				float far = 0.0, mid = texture( shadowMap, vec3( shadowCoord.xy, shadowCoord.z ) );
				for ( int i = 0; i < 3; i ++ ) far += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 3, phi ) * wide * .7, shadowCoord.z - .022 ) );
				if ( far + mid < .01 || far + mid > 3.99 ) { shadow = mid; } else { // todo luz o todo sombra: no hace falta afinar
				vec2 radius = mix( shadowRadius * texelSize * .62, wide, 1.0 - far / 3.0 );
				shadow = 0.0;
				for ( int i = 0; i < 7; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 7, phi ) * radius, shadowCoord.z ) );
				shadow /= 7.0; }` +
      c.slice(b + 8);
  } else {
    console.warn('sala: no se pudo mejorar la sombra');
  }
}

// Luces puntuales: si no llega a este punto, no se calcula su brillo (la mayoría de píxeles se salta 5 de 7).
{
  const c = THREE.ShaderChunk.lights_fragment_begin;
  const a = c.indexOf('getPointLightInfo(');
  const b = c.indexOf('RE_Direct( directLight', a);
  const e = c.indexOf(';', b) + 1;

  if (a > 0 && b > 0) {
    THREE.ShaderChunk.lights_fragment_begin =
      c.slice(0, b) + 'if ( directLight.visible ) { ' + c.slice(b, e) + ' }' + c.slice(e);
  }
}

const GUST = `uniform vec4 uBl[3];vec2 gust(vec2 p){vec2 g=vec2(0.);for(int i=0;i<3;i++){float a=uT-uBl[i].z;if(a<0.||a>2.6)continue;vec2 d=p-uBl[i].xy;float l=length(d);g+=d/(l+.3)*uBl[i].w*smoothstep(7.,.5,l)*exp(-a*1.9)*cos(max(0.,a-l*.05)*8.5);}return g;}\n`;

// Una cara de espaldas a la luna no recibe su luz: tampoco hace falta buscarle la sombra (diez lecturas menos).
{
  const c = THREE.ShaderChunk.lights_fragment_begin;
  const a = c.indexOf('getDirectionalLightInfo( directionalLight');
  const b = c.indexOf('( directLight.visible && receiveShadow )', a);

  if (a > 0 && b > 0) {
    THREE.ShaderChunk.lights_fragment_begin =
      c.slice(0, b) +
      '( directLight.visible && receiveShadow && dot( geometryNormal, directLight.direction ) > 0. )' +
      c.slice(b + '( directLight.visible && receiveShadow )'.length);
  } else {
    console.warn('sala: no se pudo ahorrar la sombra de espaldas');
  }
}

export const NR = 8;
export const ND = 8;

export function makeShared(tex) {
  return {
    uT: { value: 0 },
    uHero: { value: new THREE.Vector3() },
    tN: { value: tex.noise },
    tMk: { value: tex.mask },
    uDr: { value: Array.from({ length: ND }, () => new THREE.Vector4()) }, // goteras: x,z,periodo,fase
    uRx: {
      value: Array.from({ length: NR }, () => new THREE.Vector4(0, 0, 1, 0)),
    }, // reacción: x,z,radio,fuerza
    uRc: { value: Array.from({ length: NR }, () => new THREE.Vector3()) },
    // ráfagas de los golpes: x, z, cuándo, fuerza
    uBl: { value: Array.from({ length: 3 }, () => new THREE.Vector4(0, 0, -99, 0)) },
    uTr: {
      value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0, 0)),
    }, // rastro del jugador en la niebla
  };
}

// goteras 0-3: caen en la balsa; 4-7: en el suelo. Cada superficie calcula solo las suyas
const ripple = (
  a,
  b,
) => `vec2 rip(vec2 p){vec2 g=vec2(0.);for(int i=${a};i<${b};i++){vec2 d=p-uDr[i].xy;if(dot(d,d)>2.56)continue;float r=length(d),t=fract(uT/uDr[i].z+uDr[i].w)*uDr[i].z;
 float R=t*.95;float w=sin((r-R)*34.)*exp(-abs(r-R)*9.)*exp(-t*1.5);g+=d/(r+.01)*w;}return g;}`;

export const RIPPLE = ripple(4, ND);
export const RIPPLE_WATER = ripple(0, 4);

/** o: {floor, fade, swing, glow, plain} */
export function weather(m, S, o = {}) {
  const tag =
    'sala_' +
    ['floor', 'fade', 'swing', 'glow', 'plain', 'cloth', 'leaf'].filter((k) => o[k]).join('_') +
    ('METAL' in m.defines ? '_metal' : '');
  m.customProgramCacheKey = () => tag;

  m.onBeforeCompile = (s) => {
    for (const k in S) {
      s.uniforms[k] = S[k];
    }

    let v = s.vertexShader;
    let f = s.fragmentShader;
    v =
      'varying vec3 vW,vWn;uniform float uT;uniform vec3 uHero;\n' +
      (o.swing ? 'attribute vec4 aSw;\n' + GUST : '') +
      v;

    if (o.swing) {
      v = v.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      { float ph=aSw.x*1.7+aSw.z*2.3,L=max(0.,aSw.y-transformed.y),nr=exp(-.35*length(aSw.xz-uHero.xz));
        float a=(sin(uT*(5.2/sqrt(max(aSw.w,.6)))*.5+ph)+.4*sin(uT*1.9+ph*3.))*.022*(1.+2.2*nr),b=cos(uT*(4.6/sqrt(max(aSw.w,.6)))*.5+ph*1.3)*.02*(1.+2.2*nr);
        vec2 gs=gust(aSw.xz)*.22;transformed.x+=(a+gs.x)*L;transformed.z+=(b+gs.y)*L;transformed.y+=(a*a+b*b)*L*.5; }`,
      );
    }

    if (o.leaf) {
      // el viento llega a rachas y las plantas se apartan de quien pasa
      v = v.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      { vec3 q=transformed;float g=.5+.5*sin(uT*.55+q.x*.23+q.z*.17);
        vec2 w=vec2(sin(uT*1.5+q.x*1.1+q.z*.8),cos(uT*1.2+q.z*1.0+q.x*.5))*(.028+.07*g)+vec2(sin(uT*5.3+q.x*7.+q.y*4.),cos(uT*4.7+q.z*8.+q.y*3.))*.011;
        vec2 d=q.xz-uHero.xz;float r=length(d);float k=smoothstep(1.15,.1,r)*step(q.y,2.4);
        transformed.xz+=aVi*(w+d/(r+.05)*k*.42+gust(q.xz)*.38);transformed.y-=aVi*k*.22; }`,
      );
      v = 'attribute float aVi;\n' + v.replace('uniform vec3 uHero;', 'uniform vec3 uHero;' + GUST);
    }

    if (o.cloth) {
      v = v
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
      float ck=1.-aCl.y,cph=position.x*.7+position.z*.9;float cg=1.+1.6*exp(-.5*length(position.xz-uHero.xz));
      #define CD(U,K) ((sin(uT*1.3+(K)*4.2+cph)*.10+sin(uT*2.7+(U)*6.+(K)*7.+cph)*.035)*(K)*cg+sin((U)*18.+sin((K)*3.+cph)*1.2)*.045*(.35+(K)))
      float cd=CD(aCl.x,ck);vec3 cT=normalize(cross(vec3(0.,1.,0.),objectNormal));
      vec3 cN=objectNormal;objectNormal=normalize(objectNormal-cT*(CD(aCl.x+.02,ck)-cd)/.02/aCl.z+vec3(0.,1.,0.)*(CD(aCl.x,ck+.02)-cd)/.02/aCl.w);`,
        )
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n transformed+=cN*(cd+.05+max(-.04,dot(gust(position.xz),cN.xz))*.9*ck);',
        );
    }

    if (o.cloth) {
      v = 'attribute vec4 aCl;\n' + v.replace('uniform vec3 uHero;', 'uniform vec3 uHero;' + GUST);
    }

    v = v.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      { vec4 wp=vec4(transformed,1.);vec3 wn=objectNormal;
      #ifdef USE_INSTANCING
        wp=instanceMatrix*wp;wn=mat3(instanceMatrix)*wn;
      #endif
      vW=(modelMatrix*wp).xyz;vWn=mat3(modelMatrix)*wn; }`,
    );
    f =
      `varying vec3 vW,vWn;uniform float uT;uniform vec3 uHero;uniform sampler2D tN,tMk;uniform vec4 uDr[${ND}];float gWet=0.;${o.floor ? RIPPLE : ''}\n` +
      f;

    if (o.fade) {
      f = f.replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
      { vec3 h=uHero+vec3(0.,1.1,0.),rd=h-cameraPosition;float L=length(rd);rd/=L;vec3 q=vW-cameraPosition;float t=dot(q,rd);vec3 oo=q-rd*t;oo.y*=.7;
        float k=smoothstep(2.9,1.7,length(oo))*smoothstep(L+.6,L-.6,t)*smoothstep(.5,1.1,vW.y);
        if(k*.86>fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))))discard; }`,
      );
    }

    if (o.glow) {
      f = f.replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n totalEmissiveRadiance=vColor.rgb;',
      );
    } else if (o.floor) {
      f = f
        .replace(
          '#include <map_fragment>',
          `
      vec3 vd=normalize(cameraPosition-vW);float hh=texture2D(roughnessMap,vMapUv).b;
      vec2 fuv=vMapUv-vd.xz/vd.y*(1.-hh)*.045/3.4; // paralaje de un paso
      vec4 orm=texture2D(roughnessMap,fuv);vec4 mk=texture2D(tMk,vW.xz/40.+.5);vec4 nz=texture2D(tN,vW.xz*.043),nz2=texture2D(tN,vW.zx*.21+.3);
      vec3 al=texture2D(map,fuv).rgb*(.80+.55*nz2.g);
      al*=mix(vec3(.80,.90,1.08),vec3(1.24,1.07,.86),smoothstep(.36,.64,nz.r)); // vetas frías y cálidas
      al*=mix(.72,1.18,smoothstep(.32,.68,nz.b));
      float cav=1.-orm.r,low=smoothstep(.75,.35,orm.b);
      float dst=mk.b*(.35+.65*smoothstep(.3,.7,nz2.r))*.6;al=mix(al,vec3(.185,.160,.128),dst*(.5+.5*low));
      float ms=smoothstep(.30,.75,mk.r*(.45+.75*low+cav)+(1.-vColor.g)*mk.r*.8)*smoothstep(.25,.55,nz2.b+.15);
      al=mix(al,mix(vec3(.030,.044,.014),vec3(.085,.098,.030),nz2.g*nz2.r*2.6),ms*.92);
      al*=1.-.72*mk.a*(.6+.4*nz2.b);
      gWet=smoothstep(.38,.80,mk.g+(.55-orm.b)*.62-.22*nz2.r);float damp=smoothstep(.04,.55,mk.g+.18*(nz2.g-.5));
      al*=mix(1.,.62,damp)*mix(1.,.55,gWet);
      diffuseColor.rgb*=al;`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          'float roughnessFactor=mix(mix(orm.g,.97,max(ms,dst)),orm.g*.6,damp);roughnessFactor=mix(max(roughnessFactor,.4),.08,smoothstep(.55,1.,gWet));',
        )
        .replace(
          '#include <normal_fragment_maps>',
          `vec3 mapN=texture2D(normalMap,fuv).xyz*2.-1.;mapN.xy*=normalScale*(1.-.5*dst)*(1.-smoothstep(0.,.6,gWet));normal=normalize(tbn*mapN);
      if(gWet>.02){vec2 rg=rip(vW.xz)*1.1+(vec2(vnz(vW.xz*3.+uT*.3),vnz(vW.zx*3.-uT*.27))-.5)*.03;normal=normalize(normal+(viewMatrix*vec4(rg.x,0.,rg.y,0.)).xyz*gWet);}`,
        )
        .replace(
          '#include <aomap_fragment>',
          'float ambientOcclusion=mix(orm.r,1.,gWet);reflectedLight.indirectDiffuse*=ambientOcclusion;reflectedLight.directDiffuse*=mix(1.,ambientOcclusion,.55);reflectedLight.indirectSpecular*=mix(ambientOcclusion,.85,smoothstep(.4,1.,gWet));reflectedLight.directSpecular*=mix(1.,.35,gWet);',
        )
        .replace('#include <common>', `#include <common>\n${NOISE}`);
    } else if (o.leaf) {
      // la luz atraviesa la hoja
      f = f.replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*.05;',
      );
    } else if (!o.plain) {
      f = f
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
      { vec3 wn=normalize(vWn);float nA=texture2D(tN,vec2(vW.x+vW.y*.4,vW.z-vW.y*.3)*.083).r,nB=texture2D(tN,vec2((vW.x-vW.z)*.31,vW.y*.045)).b,nC=texture2D(tN,vW.xz*.31+vW.y*.17).g;
        diffuseColor.rgb*=mix(.62,1.42,smoothstep(.3,.7,nA));diffuseColor.rgb*=mix(vec3(.86,.94,1.06),vec3(1.16,1.05,.88),smoothstep(.35,.65,nC));
        float vert=1.-abs(wn.y);diffuseColor.rgb*=1.-.5*vert*smoothstep(.52,.68,nB);
        float mo=smoothstep(.55,.78,nA*.55+nC*.35+max(wn.y,0.)*.22+.16*exp(-vW.y*1.1)+.14*texture2D(tMk,vW.xz/40.+.5).r);
        #ifndef METAL
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.034,.040,.016),vec3(.100,.098,.042),smoothstep(.3,.7,nC)),mo*.62*smoothstep(.25,.6,nC+.1));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.21,.19,.16),smoothstep(.6,.95,wn.y)*.35*(1.-mo));
        #endif
      }`,
        )
        .replace(
          '#include <lights_physical_fragment>',
          `{vec3 dx=dFdx(normal),dy=dFdy(normal);roughnessFactor=clamp(sqrt(roughnessFactor*roughnessFactor+min(.35,dot(dx,dx)+dot(dy,dy))),.28,1.);}
#include <lights_physical_fragment>`,
        )
        .replace(
          '#include <aomap_fragment>',
          '#include <aomap_fragment>\n#ifdef USE_AOMAP\n reflectedLight.directDiffuse*=mix(1.,ambientOcclusion,.5);\n#endif',
        );
    }

    s.vertexShader = v;
    s.fragmentShader = f;
  };

  return m;
}

// ── suelo horneado: el envejecimiento (musgo, polvo, vetas, charcos, relieve) se calcula UNA vez a textura y al jugar solo se lee ──
let BK = null; // material de horneado: se conserva para no recompilar al cambiar de cámara
const DM = new Map(); // un material por calco distinto: se reutilizan entre salas

export function bakeFloor(
  renderer,
  meshes,
  S,
  size = 4096,
  decals = [],
  into = null,
  ext = 40,
  fine,
) {
  size = Math.min(size, renderer.capabilities.maxTextureSize);
  const mk = (srgb) =>
    new THREE.WebGLRenderTarget(size, size, {
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      anisotropy: 4,
      depthBuffer: true,
    });
  const A = into ? into.A : mk();
  const B = into ? into.B : mk();

  if (into && A.width !== size) {
    A.setSize(size, size);
    B.setSize(size, size);
  }

  const cam = new THREE.OrthographicCamera(-ext / 2, ext / 2, ext / 2, -ext / 2, 1, 60);
  cam.up.set(0, 0, -1);
  cam.position.set(0, 30, 0);
  cam.lookAt(0, 0, 0);
  cam.updateMatrixWorld();
  const sc = new THREE.Scene();
  const src = meshes[0].material;
  const old = renderer.getRenderTarget();
  const tm = renderer.toneMapping;
  renderer.toneMapping = THREE.NoToneMapping;
  const mode = BK?.mode || { value: 0 };
  const m = BK?.m || src.clone();

  if (!BK) {
    BK = { m, mode };
  }

  m.envMap = null;
  m.envMapIntensity = 0;
  const obc = src.onBeforeCompile;
  m.customProgramCacheKey = () => 'sala_bake';

  m.onBeforeCompile = (s) => {
    obc.call(src, s);
    s.uniforms.uMode = mode;
    s.fragmentShader =
      'uniform float uMode;\n' +
      s.fragmentShader
        .replace('normalize(cameraPosition-vW)', 'vec3(.543,.640,.543)')
        .replace('if(gWet>.02){', 'if(false){')
        .replace(
          '#include <opaque_fragment>',
          'vec3 wN=normalize((vec4(normal,0.)*viewMatrix).xyz);gl_FragColor=uMode<.5?vec4(sqrt(clamp(diffuseColor.rgb,0.,1.)),ambientOcclusion):vec4(wN.xz*.5+.5,roughnessFactor,gWet);',
        )
        .replace('#include <colorspace_fragment>', '')
        .replace('#include <tonemapping_fragment>', '');
  };

  for (const o of meshes) {
    const c = new THREE.Mesh(o.geometry, m);
    c.matrixAutoUpdate = false;
    c.matrix.copy(o.matrixWorld);
    c.frustumCulled = false;
    sc.add(c);
  }

  const cc = renderer.getClearColor(new THREE.Color()).clone();
  const ca = renderer.getClearAlpha();
  const au = renderer.shadowMap.autoUpdate;
  const ac = renderer.autoClear;
  renderer.shadowMap.autoUpdate = false;
  renderer.autoClear = true;

  for (const rt of [A, B]) {
    mode.value = rt === A ? 0 : 1;
    renderer.setClearColor(rt === A ? 0x101010 : 0x8080ff, rt === A ? 1 : 0);
    renderer.setRenderTarget(rt);
    renderer.render(sc, cam);

    if (rt === A && decals.length) {
      const ds = new THREE.Scene();
      renderer.autoClear = false;

      for (const d of decals) {
        const key = d.material.map.uuid + d.material.opacity + d.material.color.getHex();
        const had = DM.get(key);
        const dm =
          had ||
          new THREE.MeshBasicMaterial({
            map: d.material.map,
            color: d.material.color,
            transparent: true,
            depthTest: false,
            depthWrite: false,
            opacity: d.material.opacity,
          });

        if (!had) {
          DM.set(key, dm);

          dm.onBeforeCompile = (s) => {
            s.fragmentShader = s.fragmentShader
              .replace(
                '#include <opaque_fragment>',
                '#include <opaque_fragment>\n gl_FragColor.rgb=sqrt(max(gl_FragColor.rgb,0.));',
              )
              .replace('#include <colorspace_fragment>', '')
              .replace('#include <tonemapping_fragment>', '');
          };

          dm.blending = THREE.CustomBlending;
          dm.blendSrc = THREE.SrcAlphaFactor;
          dm.blendDst = THREE.OneMinusSrcAlphaFactor;
          dm.blendSrcAlpha = THREE.ZeroFactor;
          dm.blendDstAlpha = THREE.OneFactor;
        }

        const c = new THREE.Mesh(d.geometry, dm);
        c.frustumCulled = false;
        ds.add(c);
      }

      renderer.render(ds, cam);
      renderer.autoClear = true;
    }
  }

  renderer.setClearColor(cc, ca);
  renderer.setRenderTarget(old);
  renderer.shadowMap.autoUpdate = au;
  renderer.autoClear = ac;
  renderer.toneMapping = tm;

  if (into) {
    into.uEx.value = ext;

    for (const o of meshes) {
      o.material = into.material;
    }

    return into;
  }

  const uEx = { value: ext };
  const uDet = { value: size > 1024 ? 1 : 0 };
  const f = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    envMapIntensity: src.envMapIntensity,
  });
  f.name = 'suelo';
  f.customProgramCacheKey = () => 'sala_suelo';

  f.onBeforeCompile = (s) => {
    s.uniforms.tFA = { value: A.texture };
    s.uniforms.tFB = { value: B.texture };
    s.uniforms.uT = S.uT;
    s.uniforms.uDr = S.uDr;
    s.uniforms.uEx = uEx;
    s.uniforms.uDet = uDet;
    s.uniforms.tDN = { value: fine.normalMap };
    s.vertexShader =
      'varying vec3 vW,vWn;\n' +
      s.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\n vW=(modelMatrix*vec4(transformed,1.)).xyz;vWn=mat3(modelMatrix)*objectNormal;',
      );
    s.fragmentShader =
      `varying vec3 vW,vWn;uniform float uT,uEx,uDet;uniform sampler2D tFA,tFB,tDN;uniform vec4 uDr[${ND}];\n${RIPPLE}\n` +
      s.fragmentShader
        .replace(
          '#include <map_fragment>',
          'vec2 fu=vec2(vW.x,-vW.z)/uEx+.5;vec4 fa=texture2D(tFA,fu),fb=texture2D(tFB,fu);float top=smoothstep(.45,.8,vWn.y);diffuseColor.rgb*=fa.rgb*fa.rgb*mix(.42,1.,top);float gWet=fb.a*top;\n // grano fino: lo que el mapa horneado no alcanza a guardar\n vec3 dN=vec3(0.);if(uDet>0.){vec2 du=mat2(.82,.57,-.57,.82)*vW.xz*.83;dN=(texture2D(tDN,du).xyz*2.-1.)*top*(1.-gWet);diffuseColor.rgb*=clamp(1.+(dN.x-dN.y)*.42-dot(dN.xy,dN.xy)*.55,.5,1.4);}',
        )
        .replace(
          '#include <roughnessmap_fragment>',
          'float roughnessFactor=mix(.95,max(.08,fb.b),smoothstep(.95,.997,normalize(vWn).y));',
        )
        .replace(
          '#include <normal_fragment_maps>',
          `if(top>.01){vec3 bn=vec3(fb.xy*2.-1.,0.).xzy;bn.xz+=dN.xy*mat2(.82,-.57,.57,.82)*.55;bn.y=sqrt(max(.05,1.-dot(bn.xz,bn.xz)));if(gWet>.05)bn.xz+=rip(vW.xz)*1.1*gWet;normal=normalize(mix(normal,(viewMatrix*vec4(bn,0.)).xyz,top));}`,
        )
        .replace(
          '#include <aomap_fragment>',
          'float ambientOcclusion=mix(fa.a,1.,gWet);reflectedLight.indirectDiffuse*=ambientOcclusion;reflectedLight.directDiffuse*=mix(1.,ambientOcclusion,.55);reflectedLight.indirectSpecular*=mix(ambientOcclusion,.85,smoothstep(.4,1.,gWet));reflectedLight.directSpecular*=mix(1.,.35,gWet);',
        );
  };

  for (const o of meshes) {
    o.material = f;
  }

  return { A, B, material: f, uEx, uDet };
}

// ── runas del suelo: surco oscuro + luz que late y se enciende con cada golpe ──
export function runeMaterial(S, atlas, base) {
  return new THREE.ShaderMaterial({
    uniforms: { ...S, tR: { value: atlas }, uB: { value: base } },
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader:
      'attribute vec3 aC;varying vec2 v;varying vec3 w,c;void main(){v=uv;w=position;c=aC;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D tR;uniform float uT,uB;uniform vec4 uRx[${NR}];uniform vec3 uRc[${NR}];varying vec2 v;varying vec3 w,c;
    void main(){float m=texture2D(tR,v).r;float hi=texture2D(tR,v+vec2(.0022,-.0022)).r;float soft=textureLod(tR,v,4.5).r;
     vec3 g=vec3(.10,.42,.62)*uB*(.55+.45*sin(uT*1.1+c.z*6.28+length(w.xz)*.5));
     vec2 q=mix(w.xz,c.xy,step(.01,c.z));
     for(int i=0;i<${NR};i++){float k=uRx[i].w;if(k<.004)continue;float d=distance(q,uRx[i].xy);g+=uRc[i]*k*smoothstep(uRx[i].z,uRx[i].z*.15,d);}
     vec3 o=g*(m*1.7+soft*.55);o+=vec3(.05,.055,.065)*max(0.,hi-m)*.8;gl_FragColor=vec4(o,m*.72);}`,
  });
}
