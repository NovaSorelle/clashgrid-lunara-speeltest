import * as T from 'three';

// Coordinates are in the approach frame of each platform. Negative z is ahead.
export const courts={
  12:[['cascade',1.8,-8.25,1.62],['exedra',3.65,-2.62,.82,-1.02],['purple',-5.3,-2.3,1.14],['urn',2.55,1.63,.88]],
  13:[['lilySteps',3.65,-2.1,1.3,-.88],['roseBerceau',-3.9,-1.65,.91,.72],['cherry',4.7,-4.4,1.06],['lantern',-2.7,.93,1.02]],
  14:[['harp',-.52,-5.32,1.48],['silkGallery',-3.9,-2.17,.77,.71],['roses',2.83,-.18,1.26],['purple',4.68,-3.65,1.02]],
  15:[['rotunda',3.72,-1.95,1.03,-.52],['roses',-2.87,.91,1.25],['cherry',-4.1,-2.65,1.28],['urn',2.45,1.72,.87]],
  16:[['spring',-2.98,-3.27,1.36],['gemLoggia',4.18,-1.94,.97,-.86],['amethyst',-2.83,.67,1.02],['purple',-5.41,-3.6,1.11]],
  17:[['clock',.25,-5.90,1.43],['exedra',-3.74,-1.88,.97,1.1],['dial',2.81,.58,.84],['cherry',5.03,-2.87,1.12]],
  18:[['quay',3.59,-2,1.14,-1.12],['sconce',-2.8,-1.86,1.3],['sconce',-3.86,-3.74,1.05],['purple',5.12,-4.75,1.14],['roses',-2.87,.88,1.18]],
  19:[['gemLoggia',-3.88,-1.23,1.17,1.11],['silkGallery',3.84,-2.14,1.03,-1.0],['harp',-3.91,-4.77,.68],['cherry',4.91,-4.67,1.17]],
  20:[['crownGate',0,-6.8,1.30],['cascade',0,-13.6,1.34],['promenade',0,-7.7,1],['cherry',-3.85,-6.50,.95],['purple',4.13,-6.94,1.03],['cherry',-4.9,-11.19,1.33],['purple',4.80,-12.49,1.21],['sconce',-2.55,-4.65,.91],['sconce',2.55,-4.65,.91],['exedra',.03,-17.8,1.76],['royalPavilion',-5.63,-3.67,.88,.57],['royalPavilion',5.78,-3.34,.88,-.57],['sconce',-2.88,-1.36,1.09],['sconce',2.88,-1.36,1.09],['purple',-5.47,1.16,1.21],['cherry',5.53,.81,1.18]],
};
// Sites chosen against the forward arrival shot and the complete route envelope.
export const vistas={
  12:{cascade:[13.52,-43.14]},13:{lilySteps:[11.42,-41.14]},15:{rotunda:[3.12,-39.71]},
  18:{quay:[-18.98,-31.80]},19:{gemLoggia:[-15.78,-21.48],silkGallery:[-20.62,-27.54]}
};
export const renewed={
  5:[['harp',1.45,-5.64,1.13,-.31],['exedra',1.50,-7.86,1.31,-.23],['purple',-2.85,-9.41,1.03],['roses',-3.3,-2.32,1.15]],
  7:[['roseBerceau',.45,-5.39,1.16,.33],['sconce',3.24,-3.18,.92]],
  9:[['rotunda',-.82,-5.63,.94,.18],['urn',3.39,-2.8,1.05],['roseBerceau',2.42,-7.99,1.27,-.81],['cherry',.3,-10.11,1.24]],
  10:[['gemLoggia',.67,-5.64,1.14,-.38],['sconce',2.97,-3.31,1.19]],
  11:[['clock',1.36,-5.79,1.23,.16],['roseBerceau',-4.14,-3.18,.89,.73]],
};
// Match tessellation to the size of the moulding. Even at close range a
// 48-sided ring of radius 1 deviates by only .0022 scene units.
export function refineOrnaments(group){
  const reduced=new Map();
  group.traverse(mesh=>{
    const geo=mesh.geometry,p=geo?.parameters;
    if(!p||geo.type!=='TorusGeometry'&&geo.type!=='LatheGeometry')return;
    if(!reduced.has(geo)){
      let detail;
      if(geo.type==='TorusGeometry'){
        const segments=p.radius<.4?28:48;
        if(p.tubularSegments>segments)detail=new T.TorusGeometry(p.radius,p.tube,Math.min(p.radialSegments,6),segments,p.arc);
      }else if(p.segments>36){
        const radius=Math.max(...p.points.map(v=>v.x));
        detail=new T.LatheGeometry(p.points,radius<.32?24:36,p.phiStart,p.phiLength);
      }
      reduced.set(geo,detail??geo);
    }
    mesh.geometry=reduced.get(geo);
  });
}
export function addLandmarks(recipe,k,flowerBed,slender){
  const {group,mesh,profile,hoop,tube,gemGeo,moonGeo,archBand,crest,m}=k;
  function basin(g,r,y){
    const p=group(g,0,y,0,r);
    profile(p,[[0,.03],[.82,.03],[.92,.1],[1,.26],[1,.31],[.92,.32],[.87,.22],[0,.19]],m.marble);
    hoop(p,.98,.30,m.gold,.017);
    profile(p,[[.94,.245],[0,.245]],m.water??m.amethyst);
    for(const rad of [.39,.67])hoop(p,rad,.251,m.lightGold,.005);
  }
  recipe.cascade=g=>{
    profile(g,[[1.54,-.48],[1.61,-.04],[1.59,.05],[1.46,.11],[1.40,.15]],m.marble);
    for(const [r,y] of [[1.50,0],[.94,.49],[.55,1.02]])basin(g,r,y);
    profile(g,[[.45,.16],[.48,.24],[.31,.32],[.27,.41],[.38,.50],[.35,.61],[.22,.68],[.17,.83],[.24,.96],[.29,1.06],[.20,1.22],[.10,1.32],[.06,1.65]],m.marble);
    for(const [r,y] of [[.45,.24],[.28,.41],[.22,.68],[.25,.99],[.12,1.28]])hoop(g,r,y,m.crownGold,.024);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,jet=[[.38,1.29],[.65,1.52],[.90,.84],[1.20,.34]].map(([r,y])=>[r*Math.sin(a),y,r*Math.cos(a)]);
      tube(g,jet,.019,m.water??m.amethyst);
    }
    mesh(g,moonGeo,m.crownGold,0,1.68,0,.4);
  };
  recipe.spring=g=>{basin(g,1.25,0);for(let i=0;i<5;i++){
    const a=2.4*i; k.crystal(g,.48*Math.cos(a),.28,.48*Math.sin(a),.75+i*.17,m);
  }};
  recipe.harp=g=>{
    profile(g,[[.85,0],[.87,.12],[.72,.21],[.59,.28]],m.marble);
    tube(g,[[-.6,.24,0],[-.81,1.17,0],[-.64,2.52,0],[-.38,2.98,0],[-.09,2.83,0],[.55,2.38,0],[.79,2.52,0]],.085,m.gold);
    tube(g,[[-.58,.26,0],[.12,.64,0],[.53,1.6,0],[.79,2.52,0]],.11,m.crownGold);
    for(let i=0;i<8;i++){const x=-.53+i*.147;tube(g,[[x,.29+.17*i,0],[x,2.75-.052*i,0]],.012,m.lightGold);}
    k.crystal(g,-.73,.27,.12,.58,m);
  };
  recipe.rotunda=g=>{
    for(let i=0;i<7;i++){const a=i*.68-2.04,x=1.48*Math.sin(a),z=-1.48*Math.cos(a);
      slender(g,x,z,2.12);flowerBed(group(g,x,2.13,z,.54),.83,.05,.3,35,17);}
    for(const y of [2.13,2.24])hoop(g,1.48,y,m.gold,.041);
    recipe.roses(group(g,0,0,-.55,.84));
  };
  recipe.lilySteps=g=>{
    const stalk=group(g,0,0,-1.54);
    profile(stalk,[[.49,-.13],[.52,.11],[.38,.21],[.16,.52],[.081,1.97],[.12,2.24]],m.gold);
    for(let i=0;i<6;i++){
      const leaf=group(stalk,0,2.16,0);leaf.rotation.y=i*Math.PI/3;
      tube(leaf,[[0,0,0],[.15,.06,.02],[.30,.26,.07],[.28,.49,.11],[.25,.67,.10]],.04,m.crownGold);
      const petal=mesh(leaf,gemGeo,m.blush,.22,.33,.06,.13,.37,.09);petal.rotation.z=-.42;
    }
    k.crystal(stalk,0,2.24,0,.60,m);
    for(let i=0;i<3;i++){const bed=group(g,0,i*.22,-i*.63,1-i*.11);
      recipe.hedgeBorder(bed);for(const side of [-1,1])k.lantern(bed,side*1.12,.71,0,.64,m);}
  };
  recipe.clock=g=>{
    recipe.orrery(g);const axis=group(g,0,2.14,0);axis.rotation.x=Math.PI/2;
    hoop(axis,1.07,0,m.crownGold,.057);
    for(let i=0;i<12;i++){const a=i*Math.PI/6;mesh(axis,gemGeo,i%3?m.lightGold:m.amethyst,Math.sin(a),.02,Math.cos(a),.043,.056,i%3?.07:.14);}
    crest(g,0,3.36,.06,.47,m,true);
  };
  recipe.quay=g=>{
    recipe.balcony(g);basin(group(g,0,.04,-.35),1.24,0);
    for(const side of [-1,1]){
      slender(g,side*1.35,-.73,2.26);
      k.banner(g,side*1.15,2.48,-.80,k.silk,m);
    }
    tube(g,[[-1.35,2.24,-.73],[-.96,2.39,-.73],[0,2.95,-.73],[.96,2.39,-.73],[1.35,2.24,-.73]],.084,m.gold);
    k.lantern(g,0,1.82,-.73,1.04,m);
    for(const side of [-1,1])recipe.sconce(group(g,side*1.51,.02,-.31,.91));
  };
  recipe.promenade=g=>{
    const slab=k.mesh(g,new T.BoxGeometry(1,1,1),m.paving,0,.012,0,4.35,.17,11.6);
    for(const s of [-1,1]){
      k.mesh(g,slab.geometry,m.lightGold,s*1.78,.10,0,.038,.016,11.55);
      for(let j=0;j<5;j++){
        const bed=group(g,s*2.56,.04,-4.58+j*2.13,.91);
        bed.rotation.y=Math.PI/2;recipe.hedgeBorder(bed);
        if(j%2===0)recipe.sconce(group(g,s*2.24,0,-4.58+j*2.13,.68));
      }
    }
  };
  recipe.crownGate=g=>{
    const crown=k.gate(g,0,.04,0,m,k.silk);
    k.carvedArch(crown,m);
    for(const s of [-1,1]){
      const wing=group(g,s*2.63,0,-.72,.70);
      recipe.gemLoggia(wing);k.crystal(g,s*2.02,.1,.77,.94,m);
    }
  };
}
