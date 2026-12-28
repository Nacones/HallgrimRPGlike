// Luz que atraviesa la piel. Dentro del sombreador ya están `gLa` y `gLd`: color y dirección (en vista) de los fuegos de la sala.
/**
 * Dispersión bajo la superficie: el borde entre luz y sombra se tiñe de rojo, más donde la piel es curva y fina,
 * y a contraluz las orejas, los dedos y la nariz dejan pasar el brillo. `skin` es la condición de cada material.
 */
export const SKIN_LIGHT = (skin) => `if(${skin}){vec3 sV=normalize(vViewPosition);
 float cur=clamp(length(fwidth(normal))/max(length(fwidth(vViewPosition)),1e-4)*.03,0.,1.);vec3 wr=vec3(.46,.17,.09)*(.45+.55*cur);
 #if NUM_DIR_LIGHTS>0
 {vec3 sL=directionalLights[0].direction;float nl=dot(normal,sL);vec3 sc=clamp((nl+wr)/(1.+wr),0.,1.);sc=sc*sc-clamp(nl,0.,1.);
 reflectedLight.directDiffuse+=directionalLights[0].color*max(sc,vec3(0.))*material.diffuseContribution*RECIPROCAL_PI*.55;
 reflectedLight.directDiffuse+=directionalLights[0].color*pow(clamp(dot(sV,-normalize(sL+normal*.35)),0.,1.),4.)*(.15+.85*cur)*vec3(.55,.13,.07)*.12;}
 #endif
 {float nl=dot(normal,gLd);vec3 sc=clamp((nl+wr)/(1.+wr),0.,1.);sc=max(sc*sc-clamp(nl,0.,1.),vec3(0.));
 reflectedLight.directDiffuse+=gLa*sc*material.diffuseContribution*.8;
 reflectedLight.directDiffuse+=gLa*pow(clamp(dot(sV,-normalize(gLd+normal*.35)),0.,1.),3.)*(.15+.85*cur)*vec3(.62,.15,.07)*.4;}}
`;

/** borde fresnel encendido por la luz de la sala: junto al fuego arde, en lo oscuro casi no se ve */
export const RIM_LIGHT = `{float rf=pow(1.-saturate(dot(normalize(vViewPosition),normal)),4.)*smoothstep(-.3,.05,dot(normalize(vViewPosition),normal));
 reflectedLight.directSpecular+=gLa*rf*(.25+.75*clamp(dot(normal,gLd)+.4,0.,1.))*.30;}
`;
