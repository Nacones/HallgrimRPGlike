// YLVA, la cazadora: arco largo de tejo y hueso con cuerda viva, flecha en la mano y tiro mediterraneo completo.
import{V,D,NEUTRAL,OFF,mix,dirAz,GL,chain}from'../fighter.js';
import{BODY,HAND,CLOTH,REST,CHAINS}from'../../assets/cazador-data.js';
import{falls,armSwing,spinner,cut,poseL}from'./util_a.js';
// La izquierda sostiene el arco: dL = pala superior. La derecha tira: el punto de pinza queda ~8 cm delante de la muneca.
// ============================================================ POSES
const IDLE={hip:[-.02,-.075,-.02],hipR:[.04,-.62,0],spR:[.05,-.10,.02],chR:[.04,-.12,.02],hdR:[-.05,.80,0],
 hL:[.13,1.08,.47],dL:[-.36,.80,.46],eL:[.9,-.8,-.4],hR:[.121,1.198,.247],dR:[-.30,.9,.2],eR:[-1,-.35,-.4],sN:[0,0,0],
 fR:[-.17,0,-.21],aR:[0,-.85],kR:[-.7,0,.8],fL:[.11,0,.19],aL:[0,-.05],kL:[.05,0,1]};
// tiro: hombro del arco bajo y empujando, codo de la cuerda a la altura de la oreja, mano en la mandibula, pecho abierto
const AIM={hip:[-.01,-.095,.0],hipR:[0,-.98,0],spR:[-.02,-.22,0],chR:[-.07,-.30,0],hdR:[.0,1.42,.05],
 hL:[-.034,1.576,.679],dL:[-.139,.990,0],eL:[.8,-.9,-.1],hR:[-.111,1.583,-.027],dR:[-.10,1,.05],eR:[-.35,.42,-1],sN:[0,0,0],
 fR:[-.14,0,-.30],aR:[0,-1.30],kR:[-1,0,.35],fL:[.07,0,.28],aL:[0,-.38],kL:[-.2,0,1]};
// encoque: cuerda en reposo, flecha recien puesta
const NOCK={...mix(IDLE,AIM,.45),hL:[.055,1.37,.575],dL:[-.30,.94,.10],hR:[.075,1.431,.324],dR:[-.28,.93,.2],eR:[-1,-.25,-.3],hdR:[-.06,1.12,0]};
// recogida: mano en la boca del carcaj de la cadera derecha
const QUIV={...mix(IDLE,AIM,.35),spR:[.08,-.06,-.05],chR:[.05,-.02,-.07],hdR:[.02,.95,0],hL:[.14,1.33,.55],dL:[-.22,.95,.12],hR:[-.275,1.155,-.02],dR:[-.2,.45,.85],eR:[-.7,.15,-1]};
// suelta: la derecha sale recta hacia atras pasando la oreja, el arco cae hacia delante
const LOOSE={...AIM,hip:[.0,-.09,.02],chR:[-.10,-.44,.02],hL:[-.015,1.560,.690],dL:[-.10,.93,.35],hR:[-.250,1.600,-.200],eR:[-.45,.15,-1],dR:[-.5,.8,.1]};
const FOL={...LOOSE,chR:[-.06,-.38,.02],hL:[.005,1.505,.675],dL:[-.10,.84,.53],hR:[-.33,1.51,-.23]};
const add=(p,o)=>{const r={...p};for(const k in o)r[k]=p[k].map((x,i)=>x+o[k][i]);return r};
const I0=o=>({...IDLE,...o}),bowDir=c=>{for(const k of c.keys)if(k.bL){k.dL=k.bL;delete k.bL}return c};
function makeClips(){const C={};
 // ---- LIGEROS: 1) sale de la guardia ya encocada  2) saca, encoca y suelta del tiron  3) abanico de tres rodilla en tierra, arco tumbado
 C.light1={dur:.66,bow:[[-1,-1,.17]],keys:[{t:0,...mix(IDLE,NOCK,.5)},{t:.055,...NOCK,ease:'in'},{t:.15,...AIM,ease:'out'},{t:.17,...AIM,ease:'lin'},{t:.20,...LOOSE,ease:'snap'},{t:.30,...FOL,ease:'out'},{t:.44,...QUIV},{t:.60,...mix(NOCK,IDLE,.6)},{t:.66,...IDLE}],events:[{t:.17,name:'hit'},{t:.30,name:'end'}]};
 C.light1.bow.push([.45,.58,9]);
 {const st={hip:[.03,-.13,.09],fL:[.09,0,.40],fR:[-.13,0,-.24]};
 C.light2={dur:.74,bow:[[.07,.155,.27],[.54,.67,9]],keys:[{t:0,...mix(FOL,QUIV,.4)},{t:.07,...QUIV,hip:[-.02,-.11,-.02],ease:'out'},{t:.155,...NOCK,...st,hip:[.0,-.14,.03]},{t:.25,...AIM,...st,ease:'out'},{t:.27,...AIM,...st,ease:'lin'},{t:.30,...LOOSE,...st,ease:'snap'},{t:.40,...FOL,...st,ease:'out'},{t:.54,...QUIV},{t:.69,...mix(NOCK,IDLE,.6)},{t:.74,...IDLE}],events:[{t:.27,name:'hit'},{t:.40,name:'end'}]}}
 {const K={hip:[-.02,-.47,-.04],hipR:[.06,-.80,0],spR:[.04,-.18,0],chR:[-.02,-.28,0],hdR:[-.02,1.22,.04],fR:[-.20,.02,-.36],aR:[1.05,-.75],kR:[-.75,-.3,.7],fL:[.12,0,.30],aL:[0,-.05],kL:[.15,.2,1]},H={dL:[-1,.20,.10],dR:[-1,.12,.1]};
  const A={...AIM,...K,...H,hL:[-.122,1.041,.686],dL:[-.981,.196,0],hR:[-.145,.994,-.015],eR:[-.55,.30,-1]};
  C.light3={dur:.98,multi:1,bow:[[.10,.21,.38],[.72,.88,9]],keys:[{t:0,...mix(FOL,QUIV,.5)},{t:.10,...QUIV,hip:[-.03,-.17,-.04],ease:'out'},{t:.21,...NOCK,...K,hip:[-.01,-.36,-.02],hL:[.03,1.08,.60],hR:[-.038,1.072,.320],dL:[-.85,.55,.10],dR:[-.8,.5,.1],ease:'io'},{t:.34,...A,ease:'out'},{t:.38,...A,ease:'lin'},{t:.41,...A,chR:[-.05,-.44,0],hL:[-.08,1.04,.69],dL:[-.92,.10,.38],hR:[-.31,1.03,-.18],ease:'snap'},{t:.54,...A,chR:[-.02,-.38,0],hL:[-.04,1.01,.67],dL:[-.85,.05,.52],hR:[-.37,1.00,-.18],ease:'out'},{t:.73,...QUIV,hip:[-.02,-.22,-.02]},{t:.92,...mix(NOCK,IDLE,.7)},{t:.98,...IDLE}],events:[{t:.38,name:'hit'},{t:.54,name:'end'}]}}
 // ---- PESADO: anclaje largo, escapulas juntas y temblor de esfuerzo; culatazo que la hace retroceder
 const HV={...AIM,hip:[-.03,-.17,-.05],hipR:[-.02,-1.02,.02],spR:[-.05,-.24,.02],chR:[-.13,-.34,.03],hL:[-.038,1.488,.597],hR:[-.108,1.494,-.162],eR:[-.35,.36,-1],fR:[-.17,0,-.44],fL:[.09,0,.36],aL:[0,-.35]};
 {const q=(t,a,b,c)=>({t,...add(HV,{hR:[a*.6,b,c],hL:[b*.5,a,0],chR:[c*.8,0,0]})});C.heavy_charge={dur:.6,loop:true,mask:'full',fade:.24,bow:[[-1,-1,1e9]],keys:[q(0,0,0,0),q(.1,.004,.003,-.004),q(.2,-.003,.004,.003),q(.3,.003,-.004,-.003),q(.4,-.004,.002,.004),q(.5,.002,-.003,-.002),q(.6,0,0,0)]};
  const R={...HV,hip:[-.01,-.15,-.15],hipR:[-.10,-.98,.02],spR:[-.10,-.24,0],chR:[-.20,-.52,.04],hdR:[.05,1.38,0],hL:[.05,1.52,.56],dL:[-.10,.96,-.10],hR:[-.33,1.55,-.34],eR:[-.5,.05,-1],dR:[-.6,.7,-.1],fR:[-.18,0,-.56],aR:[.1,-1.2],fL:[.09,.05,.30],aL:[-.30,-.3]};
  C.heavy={dur:.95,bow:[[-1,-1,.085],[.68,.85,9]],keys:[{t:0,...HV},{t:.07,...add(HV,{hR:[-.005,.0,-.02],chR:[-.03,-.03,0]}),ease:'out'},{t:.085,...HV,ease:'lin'},{t:.125,...R,ease:'snap'},{t:.24,...R,hip:[-.01,-.19,-.16],hL:[.06,1.44,.60],dL:[-.10,.85,.45],hR:[-.38,1.42,-.30],fL:[.09,0,.30],aL:[0,-.3],ease:'out'},{t:.42,...mix(R,QUIV,.45),hL:[.10,1.38,.58],dL:[-.15,.85,.4],fL:[.09,0,.30],aL:[0,-.3]},{t:.68,...QUIV},{t:.88,...mix(NOCK,IDLE,.65)},{t:.95,...IDLE}],events:[{t:.085,name:'hit'},{t:.42,name:'end'}]}}
 // ---- FUEGO: paso atras, prende la punta contra el brazal y tiro tenso
 {const G={...NOCK,hip:[-.03,-.12,-.06],hL:[.05,1.40,.54],dL:[-.62,.76,.10],hR:[-.023,1.444,.273],hdR:[.12,1.0,.05],fR:[-.16,0,-.38]};
  const A={...AIM,hip:[-.02,-.13,-.02],fR:[-.16,0,-.40],fL:[.08,0,.32],hL:[-.044,1.564,.658],dL:[-.139,.990,-.035],hR:[-.118,1.548,-.057]};
  C.sk_fuego={dur:.92,bow:[[-1,-1,.40],[.72,.85,9]],keys:[{t:0,...mix(IDLE,G,.4)},{t:.09,...G},{t:.15,...G,hL:[.01,1.41,.57],hR:[-.05,1.455,.28],ease:'in'},{t:.32,...A,ease:'out'},{t:.40,...add(A,{hR:[0,0,-.012]}),ease:'lin'},{t:.435,...LOOSE,hip:[-.01,-.12,-.05],fR:A.fR,fL:A.fL,hL:[.0,1.60,.61],dL:[-.08,.97,.12],hR:[-.29,1.59,-.25],ease:'snap'},{t:.57,...FOL,hip:[-.01,-.13,-.04],fR:A.fR,fL:A.fL,ease:'out'},{t:.73,...QUIV},{t:.88,...mix(NOCK,IDLE,.7)},{t:.92,...IDLE}],events:[{t:.40,name:'hit'},{t:.57,name:'end'}]}}
 // ---- HIELO: planta la trampa con la derecha y salta atras; aterriza en tres apoyos
 {const J={hip:[0,.16,-.02],hipR:[.20,-.45,0],spR:[.22,-.1,0],chR:[.18,-.1,0],hdR:[-.45,.5,0],hL:[.44,1.42,.20],dL:[-.35,.80,.50],eL:[.8,-.5,-.6],hR:[-.26,.98,.46],dR:[-.4,-.3,.85],eR:[-1,.2,-.4],fR:[-.14,.34,-.22],aR:[.75,-.3],kR:[-.3,.3,1],fL:[.13,.30,.10],aL:[.55,0],kL:[.2,.3,1]};
  const Ld={hip:[0,-.44,-.02],hipR:[.42,-.45,0],spR:[.22,-.05,0],chR:[.14,-.05,0],hdR:[-.60,.5,0],hL:[.48,1.02,.10],dL:[-.10,.55,.83],eL:[.8,.2,-.6],hR:[-.22,.10,.34],dR:[-.7,.1,.7],eR:[-1,.3,-.2],fR:[-.22,.02,-.42],aR:[.85,-.5],kR:[-.5,.1,1],fL:[.17,0,.16],aL:[0,.1],kL:[.4,.1,1]};
  C.sk_hielo={dur:.88,bow:[[.62,.80,9]],keys:[{t:0,...IDLE,hip:[0,-.26,.05],hipR:[.34,-.3,0],spR:[.20,0,0],hdR:[-.35,.35,0],hR:[-.16,.60,.46],dR:[-.6,.2,.75],eR:[-1,-.1,-.3],hL:[.34,1.20,.30],dL:[-.3,.85,.4]},{t:.05,...IDLE,hip:[0,-.30,.06],hipR:[.42,-.3,0],spR:[.28,0,0],hdR:[-.45,.35,0],hR:[-.12,.42,.50],dR:[-.7,.1,.7],hL:[.38,1.20,.26],dL:[-.3,.85,.4],ease:'out'},{t:.17,...J,ease:'out'},{t:.27,...J,hip:[0,.08,-.03],fR:[-.18,.16,-.30],fL:[.15,.20,.16]},{t:.34,...Ld,hip:[0,-.36,-.02],ease:'in'},{t:.41,...Ld,ease:'out'},{t:.50,...Ld},{t:.64,...QUIV,hip:[-.02,-.20,-.02]},{t:.82,...mix(NOCK,IDLE,.7)},{t:.88,...IDLE}],events:[{t:.05,name:'hit'},{t:.52,name:'end'}]}}
 // ---- RAYO: salta y, en lo alto, clava la flecha-totem casi en picado a sus pies; cae agachada
 {const A={hip:[-.01,.13,-.04],hipR:[.16,-.90,0],spR:[.16,-.20,0],chR:[.18,-.28,0],hdR:[.42,1.10,.0],hL:[-.02,1.075,.555],dL:[-.12,.60,.79],eL:[.8,-.7,.2],hR:[-.10,1.600,.080],dR:[-.10,.72,.69],eR:[-.55,.55,-1],sN:[0,0,0],fR:[-.18,.30,-.34],aR:[.75,-.8],kR:[-.6,0,1],fL:[.13,.22,.22],aL:[.35,-.1],kL:[.1,.1,1]};
  const Ld={...A,hip:[-.02,-.36,.02],hipR:[.22,-.75,0],spR:[.20,-.15,0],chR:[.12,-.22,0],hdR:[.05,1.05,0],hL:[.12,1.00,.62],dL:[-.20,.80,.55],hR:[-.38,1.02,-.16],dR:[-.5,.6,.5],eR:[-.6,.1,-1],fR:[-.20,0,-.30],aR:[.3,-.8],fL:[.14,0,.30],aL:[0,-.05]};
  C.sk_rayo={dur:1.05,bow:[[-1,-1,.38],[.80,.95,9]],keys:[{t:0,...mix(IDLE,NOCK,.5)},{t:.12,...NOCK,hip:[-.02,-.30,-.03],spR:[.16,-.1,0],hdR:[.1,1.0,0]},{t:.22,...mix(NOCK,A,.55),hip:[-.02,.02,-.02],fR:[-.18,.10,-.30],aR:[.8,-.8],fL:[.12,.06,.22],aL:[.6,-.1],ease:'out'},{t:.34,...A,ease:'out'},{t:.38,...add(A,{hip:[0,.012,0],hR:[0,.006,-.008]}),ease:'lin'},{t:.41,...A,hip:[-.01,.13,-.07],hR:[-.26,1.62,-.10],eR:[-.7,.3,-1],hL:[.0,1.04,.57],chR:[.12,-.40,0],ease:'snap'},{t:.47,...A,hip:[-.01,.05,-.07],hR:[-.32,1.50,-.16],hL:[.03,1.02,.60],chR:[.12,-.38,0],fR:[-.19,.16,-.34],fL:[.13,.10,.26],ease:'in'},{t:.55,...Ld,ease:'in'},{t:.62,...add(Ld,{hip:[0,-.05,0]}),ease:'out'},{t:.81,...QUIV},{t:.98,...mix(NOCK,IDLE,.7)},{t:1.05,...IDLE}],events:[{t:.38,name:'hit'},{t:.62,name:'end'}]}}
 // ---- TIERRA: rodilla derecha al suelo, tiro picado 20 grados
 {const K={hip:[-.03,-.47,-.06],hipR:[.12,-.85,-.05],spR:[.08,-.18,-.06],chR:[.0,-.26,-.08],hdR:[.18,1.25,0],fR:[-.20,.02,-.40],aR:[1.1,-.8],kR:[-.7,-.3,.7],fL:[.12,0,.30],aL:[0,-.05],kL:[.15,.2,1]};
  const A={...AIM,...K,hL:[-.069,.931,.764],dL:[-.160,.928,.338],hR:[-.156,1.168,.122],dR:[-.1,.92,.36],eR:[-.4,.75,-1]};
  C.sk_tierra={dur:1.0,bow:[[-1,-1,.38],[.78,.92,9]],keys:[{t:0,...mix(IDLE,NOCK,.4)},{t:.12,...NOCK,...K,hip:[-.02,-.30,-.04],hL:[.05,1.06,.62],hR:[.078,1.125,.378],ease:'io'},{t:.29,...A,ease:'out'},{t:.38,...add(A,{hR:[0,.004,-.010]}),ease:'lin'},{t:.415,...A,chR:[-.04,-.42,-.06],hL:[-.04,.93,.77],dL:[-.10,.75,.65],hR:[-.31,1.24,-.06],ease:'snap'},{t:.57,...A,chR:[0,-.36,-.06],hL:[0,.90,.74],dL:[-.1,.66,.75],hR:[-.38,1.15,-.08],ease:'out'},{t:.78,...QUIV,hip:[-.02,-.20,-.02]},{t:.94,...mix(NOCK,IDLE,.7)},{t:1.0,...IDLE}],events:[{t:.38,name:'hit'},{t:.57,name:'end'}]}}
 // ---- SOMBRA: recoge a los cuervos contra el pecho y los suelta con todo el brazo, como un halconero
 {const W={hip:[-.05,-.22,-.05],hipR:[.10,-1.0,0],spR:[.14,-.26,.03],chR:[.16,-.34,.04],hdR:[.05,1.45,0],hL:[.28,1.22,.36],dL:[-.35,.90,.2],eL:[.9,-.6,-.4],hR:[-.42,.92,-.28],dR:[-.7,-.3,-.5],eR:[-.7,.0,-1],sN:[0,0,0],fR:[-.18,0,-.34],aR:[0,-1.0],kR:[-.8,0,.6],fL:[.12,0,.24],aL:[.0,-.1],kL:[.1,0,1]};
  const S={hip:[.05,-.10,.16],hipR:[-.04,.10,0],spR:[-.08,.16,0],chR:[-.16,.24,-.04],hdR:[-.12,-.35,0],hL:[.50,1.12,-.10],dL:[-.15,.72,-.65],eL:[.6,-.3,-1],hR:[-.16,1.78,.46],dR:[-.7,.6,.1],eR:[-1,-.4,.1],sN:[0,0,0],fR:[-.15,0,-.30],aR:[.75,-.3],kR:[-.3,0,1],fL:[.12,0,.34],aL:[0,.05],kL:[.15,0,1]};
  C.sk_sombra={dur:.86,bow:[[.62,.78,9]],keys:[{t:0,...mix(IDLE,W,.45)},{t:.14,...W,ease:'out'},{t:.19,...mix(W,S,.35),hR:[-.38,.96,.20],ease:'in'},{t:.235,...mix(W,S,.75),hR:[-.24,1.40,.50],ease:'lin'},{t:.28,...S,ease:'out'},{t:.44,...S,hip:[.05,-.12,.15],hR:[-.30,1.80,.34],chR:[-.18,.32,-.05],ease:'out'},{t:.63,...QUIV},{t:.81,...mix(NOCK,IDLE,.7)},{t:.86,...IDLE}],events:[{t:.26,name:'hit'},{t:.44,name:'end'}]}}
 // ---- LUZ: Flecha del Alba. Base ancha, tension creciente medio segundo y un retroceso que la arrastra
 {const U={...HV,hip:[-.05,-.27,-.10],hipR:[-.02,-1.04,.03],fR:[-.20,0,-.56],aR:[0,-1.3],fL:[.10,0,.40],hL:[-.046,1.384,.540],hR:[-.111,1.390,-.244],chR:[-.16,-.36,.04]};
  const X={hip:[-.04,-.23,-.26],hipR:[-.20,-.88,.04],spR:[-.14,-.2,0],chR:[-.22,-.54,.05],hdR:[.12,1.30,0],hL:[.10,1.56,.42],dL:[-.05,.90,-.42],eL:[.9,-.8,-.1],hR:[-.42,1.52,-.44],dR:[-.7,.6,-.2],eR:[-.5,0,-1],sN:[0,0,0],fR:[-.20,0,-.70],aR:[.2,-1.1],kR:[-1,0,.5],fL:[.10,.10,.24],aL:[-.40,-.2],kL:[0,.2,1]};
  C.sk_luz={dur:1.5,bow:[[-1,-1,.76],[1.24,1.40,9]],keys:[{t:0,...mix(IDLE,NOCK,.4)},{t:.12,...NOCK,hip:[-.03,-.17,-.05],hL:[.05,1.26,.56],hR:[.082,1.318,.316],fR:U.fR,fL:[.10,.05,.32]},{t:.26,...mix(NOCK,U,.6),fR:U.fR,fL:U.fL,ease:'out'},{t:.50,...U,ease:'io'},{t:.58,...add(U,{hR:[.003,.003,-.006],hL:[0,.003,.002]})},{t:.65,...add(U,{hR:[-.003,-.003,-.010],hL:[0,-.003,.002],hip:[0,-.01,-.01]})},{t:.71,...add(U,{hR:[.003,.003,-.015],hL:[0,.004,.004]})},{t:.76,...add(U,{hR:[0,0,-.018],hip:[0,-.015,-.015]}),ease:'lin'},{t:.80,...X,ease:'snap'},{t:.96,...X,hip:[-.03,-.33,-.24],hipR:[.10,-.85,0],spR:[.12,-.2,0],chR:[.06,-.35,0],hdR:[-.10,1.25,0],hL:[.18,1.22,.52],dL:[-.10,.78,.60],hR:[-.42,1.06,-.36],fL:[.11,0,.26],aL:[0,-.1],ease:'out'},{t:1.10,...X,hip:[-.03,-.30,-.20],hipR:[.10,-.80,0],spR:[.10,-.2,0],chR:[.05,-.3,0],hdR:[-.08,1.2,0],hL:[.18,1.20,.52],dL:[-.12,.82,.54],hR:[-.38,1.06,-.26],fL:[.11,0,.26],aL:[0,-.1]},{t:1.25,...QUIV,hip:[-.02,-.16,-.04]},{t:1.43,...mix(NOCK,IDLE,.7)},{t:1.5,...IDLE}],events:[{t:.76,name:'hit'},{t:1.10,name:'end'}]}}
 // ---- GUARDIA: arco cruzado, la derecha apuntala la pala alta. PARRY: palanca de pala
 const BL={hipR:[.06,-.35,0],spR:[.10,-.12,0],chR:[.12,-.06,0],hdR:[-.14,.45,0],hL:[.20,1.17,.42],dL:[-.80,.60,.06],eL:[.9,-.7,-.1],hR:[-.19,1.40,.36],dR:[-.55,.40,.7],eR:[-.9,-.8,-.1],sN:[0,0,0]};
 C.block={dur:1.4,loop:true,mask:'upper',bow:[],keys:[{t:0,...BL},{t:.7,hL:[.20,1.158,.415],hR:[-.19,1.388,.355],chR:[.135,-.06,0]},{t:1.4,...BL}]};
 C.parry={dur:.34,mask:'upper',bow:[],keys:[{t:0,...BL,chR:[.12,-.40,0],hdR:[-.10,.75,0],hL:[.06,1.18,.38],dL:[-.75,.65,-.1]},{t:.05,...BL,chR:[.02,.30,-.04],spR:[.05,.16,0],hdR:[-.06,-.25,0],hL:[.24,1.42,.56],dL:[.05,.97,.22],hR:[-.34,1.22,.10],eR:[-.8,-.3,-1],ease:'snap'},{t:.17,...BL,chR:[.0,.46,-.06],spR:[.03,.20,0],hdR:[-.05,-.50,0],hL:[.44,1.42,.36],dL:[.45,.88,.12],hR:[-.38,1.18,.0],eR:[-.8,-.3,-1],ease:'out'},{t:.34,...BL}],events:[{t:.03,name:'hit'},{t:.20,name:'end'}]};
 // ---- DASH: zancada rasante de lobo, arco pegado al costado
 {const P={hip:[0,-.30,.06],hipR:[.50,-.15,0],spR:[.16,-.05,0],chR:[.10,-.05,0],hdR:[-.66,.2,0],hR:[-.34,.82,.32],dR:[-.4,.2,.8],eR:[-.8,.2,-1],hL:[.42,.98,-.20],dL:[-.02,.18,.98],eL:[.7,.2,-1],fR:[-.13,.12,-.56],aR:[1.15,-.1],kR:[-.2,0,1],fL:[.13,.03,.48],aL:[-.22,.05],kL:[.2,0,1],sN:[0,0,0]};
  C.dash={dur:.26,bow:[],keys:[{t:0,...mix(IDLE,P,.65)},{t:.05,...P,ease:'out'},{t:.16,...P,fL:[.13,0,.34],fR:[-.13,.14,-.46]},{t:.26,...mix(P,IDLE,.55),fR:[-.16,.03,-.20],fL:[.12,0,.19],aR:[.3,-.5]}],events:[{t:0,name:'hit'},{t:.18,name:'end'}]}}
 Object.assign(C,falls(IDLE,{R:[-.6,.35,.7],L:[-.15,.10,.98]}));for(const n of['knock','death','getup_front','getup_back'])C[n].bow=[];C.hurt.bow=[];
 C.swap={dur:.32,bow:[[-1,-1,9]],keys:[{t:0,...IDLE,hip:[-.02,-.30,-.02],hipR:[.20,-1.0,0],spR:[.2,-.2,0],chR:[.18,-.3,0],hdR:[.1,1.2,0],hL:[.12,1.02,.38],dL:[-.75,.60,.1],hR:[.025,1.008,.115]},{t:.16,...IDLE,hip:[-.02,-.05,-.02],chR:[-.04,-.18,.02],hL:[.11,1.16,.50],dL:[-.32,.86,.36],hR:[.117,1.260,.264],ease:'out'},{t:.32,...IDLE}],events:[{t:.18,name:'end'}]};
 {const Kn={hip:[-.02,-.47,-.04],hipR:[.14,-.55,0],spR:[.16,-.05,0],chR:[.14,-.05,0],hdR:[.40,.50,0],hL:[.24,.98,.40],dL:[-.10,.98,-.05],eL:[.9,-.3,-.4],hR:[-.20,.30,.30],dR:[-.5,.1,.8],eR:[-1,.3,-.2],sN:[0,0,0],fR:[-.18,.02,-.42],aR:[1.1,-.5],kR:[-.5,-.1,1],fL:[.13,0,.26],aL:[0,.0],kL:[.2,.1,1]};
  const Lk={...IDLE,hip:[.02,-.05,.02],hipR:[0,-.45,0],spR:[-.02,-.08,0],chR:[-.04,-.05,0]};
  C.intro={dur:2.1,bow:[[1.02,1.32,9]],keys:[{t:0,...Kn},{t:.35,...Kn,hR:[-.18,.27,.32],hdR:[.45,.5,0]},{t:.60,...Kn,hdR:[-.20,.55,0],hR:[-.22,.62,.30]},{t:.85,...Lk,hdR:[-.05,-.10,0],hL:[.26,1.16,.42],dL:[-.2,.96,.1],hR:[-.33,1.00,.10],dR:[-.4,.2,.8]},{t:1.02,...QUIV,hdR:[-.02,1.1,0]},{t:1.32,...NOCK},{t:1.52,...mix(NOCK,AIM,.8),ease:'io'},{t:1.68,...AIM},{t:1.90,...mix(IDLE,NOCK,.4)},{t:2.1,...IDLE}],events:[{t:1.6,name:'hit'},{t:1.85,name:'end'}]}}
 // ---- GOLPES CON EL ARCO (solo dos). 1: reves con la pala, de su derecha a su izquierda, entra el pie izquierdo. 2: giro completo ascendente a dos manos
 {const W=I0({hip:[-.06,-.15,-.05],hipR:[.06,-.62,-.03],spR:[.06,-.24,.03],chR:[.04,-.36,.05],hdR:[-.02,1.05,0],eL:[.6,-.5,.5],hR:[-.42,1.12,.18],dR:[-.3,.6,.7],eR:[-.7,-.2,-1],fR:[-.20,0,-.24],aR:[0,-.8],fL:[.10,0,.12],aL:[0,-.05]});
  const S=I0({hip:[.07,-.21,.19],hipR:[.14,.46,.03],spR:[.10,.22,-.03],chR:[.08,.34,-.05],hdR:[-.06,-.85,0],eL:[.9,-.6,-.5],hR:[-.40,1.10,-.22],dR:[-.5,.4,.6],eR:[-.7,-.1,-1],fR:[-.20,0,-.28],aR:[.55,-.7],kR:[-.5,0,1],fL:[.15,0,.42],aL:[0,.10]});
  const L={h:[32,-92],b:[104,-122],y:[1.18,1.36],el:[-4,14],r:[.50,.60],rb:.08,cz:.12},q=(u)=>{const p=poseL(L,u);return{hL:p.hL,bL:p.bL}},Ht={R:[[0,'relajada'],[.10,'abierta']]};
  C.bash1=chain(bowDir({dur:.42,bow:[],reach:true,extL:true,hands:Ht,keys:[{t:0,...mix(IDLE,W,.5)},{t:.09,...W,...q(0),ease:'out'},...cut(.09,.185,8,W,S,{L},1),{t:.25,...S,...q(1.08),hip:[.08,-.23,.20],hipR:[.16,.56,.04],chR:[.10,.42,-.07],ease:'out'},{t:.42,...mix(S,IDLE,.4),...q(.90),fL:S.fL,fR:S.fR}],events:[{t:.145,name:'hit'},{t:.27,name:'end'}]}),.9);
  // la derecha agarra la pala baja: palanca a dos manos
  const W2=I0({hip:[.05,-.33,.02],hipR:[.30,.40,.04],spR:[.24,.22,0],chR:[.22,.30,-.04],hdR:[-.34,-.50,0],hL:[.44,.78,.10],dL:[.62,-.30,-.72],eL:[.8,-.1,-1],hR:[.16,.88,.34],dR:[.62,-.30,-.72],eR:[-.6,-.6,.4],fR:[-.16,0,.10],aR:[.2,-.2],fL:[.18,0,-.16],aL:[0,.5]});
  const M2=I0({hip:[.0,-.16,.10],hipR:[.08,.05,0],spR:[.06,.02,0],chR:[.02,.02,0],hdR:[-.12,-.05,0],hL:[.14,1.12,.74],dL:[-.10,.12,.98],eL:[.9,-.6,-.1],hR:[-.02,1.04,.44],dR:[-.10,.12,.98],eR:[-1,-.5,-.1],fR:[-.18,.02,-.16],aR:[.5,-.4],fL:[.15,0,.34],aL:[0,.05]});
  const S2=I0({hip:[-.03,.0,.12],hipR:[-.10,-.34,-.03],spR:[-.10,-.18,.02],chR:[-.22,-.26,.04],hdR:[-.06,.50,0],hL:[-.02,1.78,.52],dL:[-.45,.88,-.10],eL:[1,-.3,.2],hR:[-.10,1.50,.50],dR:[-.45,.88,-.10],eR:[-1,-.4,0],fR:[-.18,0,-.24],aR:[.75,-.6],fL:[.14,0,.36],aL:[0,.05]});
  C.bash2=chain({dur:.55,bow:[],reach:false,spin:[.05,.27,1],hands:{R:[[0,'puno'],[.42,'relajada']]},keys:[{t:0,...mix(S,W2,.5),dL:[.3,.1,-.9],hR:[.05,.98,.20],dR:[.3,.1,-.9]},{t:.08,...W2,ease:'out'},{t:.17,...add(W2,{hip:[-.02,.04,.03]}),fR:[-.16,.06,.02],ease:'io'},{t:.225,...M2,ease:'in'},{t:.275,...S2,ease:'lin'},{t:.34,...S2,hip:[-.03,.03,.13],hL:[-.08,1.88,.42],hR:[-.14,1.60,.42],dL:[-.55,.72,-.42],dR:[-.55,.72,-.42],chR:[-.28,-.30,.05],ease:'out'},{t:.55,...mix(S2,IDLE,.7)}],events:[{t:.23,name:'hit'},{t:.38,name:'end'}]},.6)}
 return C}
const clips=makeClips();
// ============================================================ ARCO: geometria base (relajado) que se flexiona por vertice, cuerda y hasta 3 flechas en UNA sola malla
const TIP=.735,BR=.165,Z0=.10,YEW=[.24,.115,.045],YEWD=[.10,.045,.022],BONE=[.60,.54,.42],WRAP=[.07,.04,.028],STR=[.72,.68,.58],HEAD=[.45,.48,.52],SHAFT=[.34,.23,.12],FE1=[.60,.57,.50],FE2=[.09,.38,.36],GLO=[.12,.42,.38];
const cx=z=>{const s=Math.max(0,Math.abs(z)-Z0)/(TIP-Z0);return -BR*1.06*Math.pow(s,1.45)+.030*Math.max(0,s-.80)/.20};
function weapon(kit){const{THREE}=kit,g=new kit.Geo(),mW=[.55,0,0],mB=[.42,0,0],mR=[.5,0,1],mI=[.35,.65,0];
 const N=11,zs=[...Array(N+1)].map((_,i)=>Z0+(TIP-Z0)*i/N);
 for(const s of[1,-1]){const ring=z=>{const u=(z-Z0)/(TIP-Z0),w=.0165*(1-u*.55),h=.0205*(1-u*.62),x=cx(z);return[[x+h,0],[x+h*.55,w],[x-h*.55,w],[x-h*.8,0],[x-h*.55,-w],[x+h*.55,-w]].map(([a,b])=>[a,b*s,z*s])};
  for(let i=0;i<N;i++){const bone=i>=N-2,c=bone?BONE:i%4===3?WRAP:i%2?YEW:YEW.map(x=>x*.82);g.loft(ring(zs[i]),ring(zs[i+1]),c,bone?mB:mW,0,i===N-1)}
  for(const k of[2,5]){const z=zs[k]+.012,r0=ring(z).map(([a,b,c])=>[cx(z)+(a-cx(z))*1.22,b*1.22,c]),r1=ring(z+.024).map(([a,b,c])=>[cx(z+.024)+(a-cx(z+.024))*1.22,b*1.22,c]);g.loft(r0,r1,k===2?BONE:WRAP,mB,1,1)}
  // pua de hueso hacia delante y runas en la cara frontal
  {const z=.205*s,x=cx(.205)+.016;g.loft([[x,-.008,z-.012],[x,.008,z-.012],[x,.008,z+.012],[x,-.008,z+.012]],[[x+.075,-.001,z+.030*s-.001],[x+.075,.001,z+.030*s-.001],[x+.075,.001,z+.030*s+.001],[x+.075,-.001,z+.030*s+.001]],BONE,mB,1,1)}
  for(let i=0;i<3;i++)for(const[x0,y0,x1,y1]of kit.GL[(i+(s>0?0:3))%6])for(const f of[1,-1]){const zc=.300+i*.085,P=(x,y,q)=>{const z=zc+y*.030,h=.0205*(1-(z-Z0)/(TIP-Z0)*.62);return[cx(z)+x*h*.55+q[0],f*(.0165*(1-(z-Z0)/(TIP-Z0)*.55)+.0018),(z+q[1])*s]},l=Math.hypot((x1-x0)*.4,y1-y0),n=[-(y1-y0)/l*.0022,(x1-x0)*.4/l*.0022],m=n.map(v=>-v);g.quad(P(x0,y0,n),P(x0,y0,m),P(x1,y1,m),P(x1,y1,n),GLO,mR)}}
 // empunadura de cuero y hueso
 for(let i=0;i<6;i++){const z=-Z0+i*Z0/3;g.loft(kit.ringXY(z,.0215,.0180,8),kit.ringXY(z+Z0/3,.0205,.0175,8),i%2?WRAP:[.13,.072,.042],[.9,0,0],0,0)}
 g.box([.004,.020,.060],[.012,.008,.010],BONE,mB);
 const nBow=g.p.length/3;const cube=(a,b,r,c,m)=>g.loft([[-r,-r,a],[r,-r,a],[r,r,a],[-r,r,a]],[[-r,-r,b],[r,-r,b],[r,r,b],[-r,r,b]],c,m,1,1);
 // cuerda: dos tramos (z local 0..1: pala -> pinza)
 const s0=g.p.length/3;cube(0,1,.0042,STR,[.7,0,0]);const s1=g.p.length/3;cube(0,1,.0042,STR,[.7,0,0]);const s2=g.p.length/3;
 // flecha: +Z, culatin en z=0
 const AL=.80;cube(0,AL-.05,.0066,SHAFT,[.8,0,0]);g.loft([[-.017,0,AL-.055],[0,-.006,AL-.055],[.017,0,AL-.055],[0,.006,AL-.055]],[[-.001,0,AL+.035],[0,-.001,AL+.035],[.001,0,AL+.035],[0,.001,AL+.035]],HEAD,mI,1,1);cube(AL-.085,AL-.055,.0075,GLO,mR);
 for(let k=0;k<3;k++){const a=k*2.094,c=Math.cos(a),s=Math.sin(a),q=(r,z)=>[c*r,s*r,z],col=k?FE1:FE2;for(const f of[0,1]){const A=q(.004,.035),B=q(.034,.028),C=q(.030,.110),E=q(.004,.145);f?g.quad(E,C,B,A,col,[.8,0,0]):g.quad(A,B,C,E,col,[.8,0,0])}}
 const s3=g.p.length/3,arr={p:g.p.slice(s2*3),c:g.c.slice(s2*3),r:g.r.slice(s2*3)};for(let k=0;k<2;k++){g.p.push(...arr.p);g.c.push(...arr.c);g.r.push(...arr.r)}
 const geo=g.build(),nA=s3-s2,mat=kit.mat({bump:.10,bumpScale:40,rim:.9,rimColor:0x9fd8e0,side:THREE.DoubleSide}),bow=kit.mesh(geo,mat);bow.rotation.z=-45*D;bow.frustumCulled=false;bow.name='arco';
 const P=geo.attributes.position,Nn=geo.attributes.normal;P.setUsage(THREE.DynamicDrawUsage);Nn.setUsage(THREE.DynamicDrawUsage);const B0=P.array.slice(),N0=Nn.array.slice();
 // ---- flexion: arco de circulo de curvatura k desde el borde de la empunadura
 const tip=k=>{const s=TIP-Z0,x=cx(TIP),c=Math.cos(k*s),n=Math.sin(k*s);return[k>1e-4?-(1-c)/k+x*c:x,Z0+(k>1e-4?n/k:s)+x*n]};
 const T0=tip(0),L0=T0[1],inv=new THREE.Matrix4(),pin=V(),mid=V(),rest=V(T0[0],0,0),dirW=V(),dA=V(),q=new THREE.Quaternion(),qx=new THREE.Quaternion(),FZ=V(0,0,1),v=V(),w=V(),UP=V(0,0,1),qd=V(-.02,.68,.50).normalize(),tmp=V();
 let kap=-1,vis=0,vib=0,vibT=9,was=false,hid=false;const st={x:T0[0],y:0,z:0};
 function flex(k){if(Math.abs(k-kap)<1e-4)return;kap=k;const A=P.array,M=Nn.array;for(let i=0;i<nBow;i++){const j=i*3,x=B0[j],z=B0[j+2],az=Math.abs(z),sg=z<0?-1:1,s=Math.max(0,az-Z0);if(s<=0||k<1e-4){A[j]=x;A[j+2]=z;M[j]=N0[j];M[j+2]=N0[j+2];continue}const c=Math.cos(k*s),n=Math.sin(k*s);A[j]=-(1-c)/k+x*c;A[j+2]=sg*(Z0+n/k+x*n);const nx=N0[j],nz=N0[j+2]*sg;M[j]=nx*c-nz*n;M[j+2]=sg*(nx*n+nz*c)}}
 function seg(i0,i1,a,b){dA.copy(b).sub(a);const L=dA.length();q.setFromUnitVectors(FZ,dA.divideScalar(L||1));for(let i=i0;i<i1;i++){const j=i*3;v.set(B0[j],B0[j+1],B0[j+2]*L).applyQuaternion(q).add(a);P.array[j]=v.x;P.array[j+1]=v.y;P.array[j+2]=v.z;v.set(N0[j],N0[j+1],N0[j+2]).applyQuaternion(q);Nn.array[j]=v.x;Nn.array[j+1]=v.y;Nn.array[j+2]=v.z}}
 function arrow(n,a,d,s){const i0=s2+n*nA;q.setFromUnitVectors(FZ,d);for(let i=0;i<nA;i++){const j=(i0+i)*3;v.set(B0[j]*s,B0[j+1]*s,B0[j+2]*s).applyQuaternion(q).add(a);P.array[j]=v.x;P.array[j+1]=v.y;P.array[j+2]=v.z;v.set(N0[j],N0[j+1],N0[j+2]).applyQuaternion(q);Nn.array[j]=v.x;Nn.array[j+1]=v.y;Nn.array[j+2]=v.z}}
 const a0=V(),a1=V(),ad=V(),rst=V(.0,.026,.034);
 const W={R:null,L:bow,shield:null,blade:[.04,.10],bladeL:[-TIP,TIP],glow:[mat],draw:0,
  /** punta de la flecha (o del arco si no hay) en el mundo */tip(o){return o.copy(W.arrowOn?st.tip:rst).applyMatrix4(bow.matrixWorld)},
  tick(f,dt){const c=f.anim.cur,t=f.anim.t;let held=0,nock=0,u=0,multi=!!c?.multi;
   if(f.ragdolling){held=nock=0}else{const B=c?c.bow:null;if(!c||!B){nock=1}else for(const[g0,n0,r0]of B){if(t>=g0&&t<n0){held=1;u=(t-g0)/(n0-g0)}else if(t>=n0&&t<r0)nock=1}}
   bow.updateWorldMatrix(true,false);inv.copy(bow.matrixWorld).invert();
   // pinza de los dedos en el espacio del arco
   pin.set(-.062,-.060,-.004).applyMatrix4(f.rig.B.haR.matrixWorld).applyMatrix4(inv);
   let on=nock?1:0;if(nock){const back=T0[0]-pin.x,off=Math.hypot(pin.y,pin.z);on=back>-.06&&off<.30?1:0}
   if(was&&!on&&W.draw>.12){vib=.030;vibT=0}was=!!on;vibT+=dt;
   W.draw=on?Math.max(0,T0[0]-pin.x):0;
   if(on){mid.copy(pin);if(mid.x>T0[0])mid.x=T0[0];const e=Math.min(1,W.draw/.10);mid.y*=e;mid.z*=e}else{mid.copy(rest);mid.x+=vib*Math.sin(vibT*95)*Math.exp(-vibT*11)}
   // curvatura tal que la cuerda conserva su largo
   let lo=0,hi=1.9;if(W.draw<.004)hi=0;else for(let i=0;i<11;i++){const k=(lo+hi)/2,[x,z]=tip(k),L=(Math.hypot(x-mid.x,z-mid.z)+Math.hypot(x-mid.x,z+mid.z))/2;if(L>L0)lo=k;else hi=k}
   const k=hi;flex(k);const[tx,tz]=k?tip(k):T0;a1.copy(mid);seg(s0,s1,a0.set(tx,0,tz),a1);seg(s1,s2,a0.set(tx,0,-tz),a1);
   // flechas
   const want=(on||held)?1:0;vis+=(want-vis)*(1-Math.exp(-dt*(want?26:90)));if(!on&&!held&&c?.bow)vis=0;W.arrowOn=vis>.05;
   if(vis>.02){hid=false;ad.copy(rst).sub(on?mid:pin).normalize();if(held){qd.set(-.02,.68,.50).normalize();dirW.copy(qd).negate().transformDirection(f.rig.B.hips.matrixWorld).transformDirection(inv);const e=u*u*(3-2*u);dirW.lerp(ad,e);if(dirW.lengthSq()<.02)dirW.set(.1,1,0);ad.copy(dirW.normalize())}
    a0.copy(on?mid:pin);for(let n=0;n<3;n++){if(n&&!multi){arrow(n,a0,ad,0);continue}tmp.copy(ad);if(n){tmp.z+=(n===1?.13:-.13);tmp.normalize()}arrow(n,a0,tmp,vis)}st.tip=(st.tip||V()).copy(a0).addScaledVector(ad,.80)}
   else if(!hid){hid=true;for(let n=0;n<3;n++)arrow(n,a0,ad.set(1,0,0),0)}
   P.needsUpdate=true;Nn.needsUpdate=true}};
 return W}
export default{id:'cazador',label:'Ylva',title:'Ojo de cuervo',scale:.98,mass:64,data:BODY,hand:HAND,hands:{R:'pinza',L:'puno'},rest:REST,chains:CHAINS,cloth:CLOTH,idle:IDLE,clips,
 mats:{plumas:{bump:.10,bumpScale:60,rim:.45,rimColor:0x86a8d0},cloth:{bump:.18,bumpScale:60,rim:1.2,rimColor:0x9cc4ea}},
 arms:{run:{hR:[-.27,1.10,.16],dR:[-.3,.5,.8],hL:[.37,1.02,.02],dL:[-.04,.30,.95]}},weapon,emissive:0x5fffd0,clothKinds:{braid:{stiff:.15,damp:.85,wind:.15,g:15,caps:[['chest','neck',.150,.110],['neck','head',.065,.065]]}},
 additive(O,dt,f){spinner(f,dt);armSwing(O,f,.22,.08);
  // con la flecha encocada las dos manos viajan juntas; al correr suelta la cuerda y bracea
  if(!f.anim.playing){const w=1-Math.min(1,Math.max(0,(Math.hypot(f.loco.vx,f.loco.vz)-3.2)/1.4));if(w>0)for(let i=0;i<3;i++){const h=OFF.hR+i,e=OFF.eR+i;O[h]+=(IDLE.hR[i]+O[OFF.hL+i]-IDLE.hL[i]-O[h])*w;O[e]+=(IDLE.eR[i]-O[e])*w;const d=OFF.dR+i,l=OFF.dL+i;O[d]+=(IDLE.dR[i]-O[d])*w;O[l]+=(IDLE.dL[i]-O[l])*w}}}};
