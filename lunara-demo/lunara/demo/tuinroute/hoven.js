import * as T from 'three';
import {mergeGeometries} from '/clashgrid-lunara-speeltest/lunara-demo/lib/three-addons/utils/BufferGeometryUtils.js';
import {growCherry,seeded,sprayGeometry} from '../maanpoort/bloesem.js';
import {goldCourses} from '../maanpoort/platformlicht.js';
import {numeralCaster} from './inleg.js';
import {distantPalace} from '../maanpoort/paleis.js';
import {floor} from '../../v1/garden.js';
import {haltes} from './catalogus.js';
import * as legacyLayout from './pad.js';

// Local x is across the walk, negative z follows the walk. Each terrace has
// an individually composed landmark, foreground and second plane.
const gardens={
  'tuinpoort-poort':[],
  'tuinpoort-rozen':[['urn',-2.25,.25,1.08],['urn',2.3,.4,.91],['pergola',-3.85,-1.7,.78,.85],['roses',3.3,-1.7,1.08]],
  'tuinpoort-sikkel':[['dial',3.12,-.7,1.22,-.28],['purple',-4.1,-.8,1.05],['bench',-2.95,1.6,.89,1.0],['roses',2.95,1.70,.95]],
  'tuinpoort-lantaarns':[['lantern',-2.27,1.15,1.06],['lantern',2.35,.65,.95],['lantern',-2.57,-1.52,1.15],['lantern',2.54,-2.14,1.09],['cherry',-4.95,-.8,1.02],['roses',3.43,-.75,1.22]],
  'tuinpoort-prieel':[['pavilion',-4.06,-.65,.88,.36],['cherry',3.9,-1.28,1.19],['urn',2.42,1.4,.95],['hedge',-3.32,1.73,1.12]],
  'tuinpoort-loggia':[['gemLoggia',3.87,-.25,.94,1.52],['amethyst',-2.66,-.83,1.38],['amethyst',-3.65,.94,.72],['purple',4.98,1.73,1.10],['urn',2.51,1.56,1]],
  'tuinpoort-berceau':[['roseBerceau',-3.26,.17,1.04,1.51],['pergola',3.45,-1.08,.94,1.45],['purple',-4.72,-1.86,1.18],['roses',2.7,1.65,1.2],['lantern',-2.27,1.83,.75]],
  'tuinpoort-sterren':[['orrery',-3.35,-.65,1.32,.37],['bench',2.75,.7,1,-1.28],['urn',2.42,-1.85,.94],['purple',4.7,-1.57,1.03],['amethyst',-2.48,1.67,.66]],
  'tuinpoort-kabinet':[['roses',-2.77,.58,1.46],['roses',2.98,-.56,1.41],['cherry',-4.07,-1.53,1.18],['exedra',4.28,-.85,.94,-1.3],['lantern',2.36,1.81,.94]],
  'tuinpoort-galerij':[['silkGallery',-3.69,-.74,1.13,1.45],['arcade',3.68,-1.31,.91,1.50],['lantern',-2.44,1.33,.90],['urn',2.52,1.37,1.14],['cherry',-5.91,-2.2,1.04]],
  'tuinpoort-belvedere':[['royalPavilion',-4.38,-1.7,1.29,.34],['orrery',3.53,-1.81,.91,.72],['exedra',4.66,1.21,.93,-1.45],['amethyst',-2.34,1.20,.83],['purple',5.9,-2.73,1.24],['roses',-3.36,.74,1.23]],
};
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);

export async function buildDistrict(k){
  const full=k.siteLayout;
  const {stops,tangent,point,nearest,ribbon,height,finishSite}=full??legacyLayout;
  const {world,m,group,mesh,profile,hoop,tube,gemGeo,moonGeo,crest,platformLantern,moonPavilion,
    archBand,roundPlatform,batchDetails,stoneColumn}=k;
  const finale=false;
  const chapter=document.body.hasAttribute('data-area-transition');
  const morning=document.body.hasAttribute('data-environment');
  const waterPalace=document.body.hasAttribute('data-waterpaleis');
  // The earlier single-court horizon crossed the extended eastern walk.
  // Widen the existing tree belt around both the entrance and the belvedere.
  for(const name of ['Beboste heuvels buiten de paleistuin','Gelaagde boomkruinen aan de horizon']){
    const belt=world.getObjectByName(name);
    if(belt){
      const full=haltes.length>=20;
      belt.scale.set(finale?3.5:full?2.45:1.95,1,finale?2.9:full?2.13:1.65);
      belt.position.set(full?10:17,0,full?-17:-12);
    }
  }
  const landscaped=document.body.hasAttribute('data-koningsroute');
  const expansion=document.body.hasAttribute('data-twintig')?await import('./kroonhoven.js'):null;
  const clearLens=expansion?(await import('./vrije-zichtlijn.js')).sightCorridor():null;
  const beds=landscaped?await import('../koningsroute/perken.js'):null;
  const envelope=beds?.routeEnvelope(full);
  const batches=landscaped?await import('../koningsroute/tuinbatches.js'):null;
  const caster=await numeralCaster(m.lightGold);
  const oldSprays=world.getObjectByName('Bloesemtwijgen 0');
  const bark=world.getObjectByName('Kersenbomen · stam, wortels en vertakkingen');
  // The royal garden's batching may merge the trunks into its stonework pass.
  const barkMat=bark?.material??new T.MeshStandardMaterial({color:0xaf8b80,roughness:.82,vertexColors:true});
  const spray=sprayGeometry(), dummy=new T.Object3D();
  let petals=oldSprays?.material;
  let leaves=world.getObjectByName('Buxus en bladeren langs de tuinpoort')?.material;
  if(full){
    // The new garden uses solid flowers. The retained gateside trees still use alpha-cut cards.
    const loader=new T.TextureLoader();
    const [cherry,boxwood]=await Promise.all(['kersentwijg','buxus'].map(async name=>{
      const map=await loader.loadAsync(new URL('../maanpoort/'+name+'.webp',import.meta.url));
      map.colorSpace=T.SRGBColorSpace;
      map.anisotropy=4;
      return map;
    }));
    petals=new T.MeshStandardMaterial({map:cherry,alphaTest:.39,side:T.DoubleSide,roughness:.76,
      emissive:0x552042,emissiveIntensity:.13});
    leaves=new T.MeshStandardMaterial({map:boxwood,alphaTest:.49,side:T.DoubleSide,roughness:.67,color:0xbbc5a6});
  }
  const box=new T.BoxGeometry(1,1,1),sphere=new T.SphereGeometry(1,24,16);
  const masters=new Map(),moving=[];
  const feather=document.createElement('canvas');feather.width=feather.height=64;
  const ctx=feather.getContext('2d'),ramp=ctx.createRadialGradient(32,32,1,32,32,32);
  ramp.addColorStop(0,'rgba(255,255,255,.82)');ramp.addColorStop(.38,'rgba(255,255,255,.28)');
  ramp.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=ramp;ctx.fillRect(0,0,64,64);
  const mask=new T.CanvasTexture(feather);
  const shade=new T.MeshBasicMaterial({map:mask,color:0x302039,transparent:true,opacity:.61,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
  const aureole=new T.SpriteMaterial({map:mask,color:0xffbc68,transparent:true,opacity:.54,blending:T.AdditiveBlending,depthWrite:false});
  const sharedFloor=world.children.find(o=>o.isMesh&&o.material.name==='grass');
  if(sharedFloor){
    const grass=sharedFloor.material;
    grass.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
      '#include <map_fragment>\nfloat tuingras=smoothstep(.018,.28,dot(diffuseColor.rgb,vec3(.26,.55,.19)));diffuseColor.rgb=mix(vec3(.055,.108,.073),vec3(.23,.29,.135),tuingras);');};
  }
  const recipe={
    landing:g=>{
      profile(g,[[0,-.17],[2.60,-.17],[2.60,-.06],[2.56,-.012],[0,-.012]],m.paving);
      for(const r of [2.26,2.44,2.53])hoop(g,r,-.006,m.lightGold,r===2.44?.014:.008);
      for(let j=0;j<20;j++){
        const a=j*Math.PI/10,mark=mesh(g,gemGeo,j%5===0?m.amethyst:m.gold,2.35*Math.sin(a),.002,2.35*Math.cos(a),.039,.009,.106);
        mark.rotation.y=a;
      }
    },
    balcony:g=>{
      const points=[[0,-.29],[2.43,-.29],[2.43,-.13],[2.39,-.07],[2.37,-.018],[0,-.018]];
      profile(g,points,m.marble);
      for(const r of [2.18,2.32,2.405])hoop(g,r,-.026,m.lightGold,.013);
      // A low balustrade opens towards the walk; its coping follows the arc.
      const rail=[];
      for(let j=0;j<=16;j++){
        const a=-1.52+j*.19,x=2.25*Math.sin(a),z=-2.25*Math.cos(a);rail.push([x,.45,z]);
        profile(g,[[.09,0],[.10,.06],[.057,.12],[.043,.23],[.065,.32],[.053,.37],[.10,.42]],m.marble,x,-.007,z);
      }
      tube(g,rail,.064,m.marble);tube(g,rail.map(([x,y,z])=>[x,y+.046,z]),.018,m.lightGold);
    },
    hedgeBorder:g=>{
      const soil=m.hedge,shape=[[1.33,-.34],[1.35,-.11],[1.39,.015],[1.36,.15],[1.30,.19],[0,.19]];
      const rim=profile(g,shape,m.blush);rim.scale.z=.53;
      const lip=hoop(g,1.35,.143,m.gold,.017);lip.scale.y=.53;
      mesh(g,sphere,soil,0,.29,0,1.29,.34,.65);
      flowerBed(g,1.13,.25,.48,135,60);
    },
    skyline:g=>{
      distantPalace(g,()=>0,m);
      g.children[0].position.set(0,-.16,0);
    },
    farTree:g=>tree(g,0xe7a6df,58,true),
    lantern:g=>{
      platformLantern(g,0,0,0,m);
      const halo=new T.Sprite(aureole);halo.position.y=.90;halo.scale.setScalar(.68);g.add(halo);
    },
    sconce:g=>{
      slender(g,0,0,1.72);
      const arm=[[0,1.77,0],[.09,2.18,0],[.35,2.32,0],[.59,2.23,0],[.59,2.05,0]];
      tube(g,arm,.026,m.gold);k.lantern(g,.59,1.97,0,1.33,m);
      const halo=new T.Sprite(aureole);halo.position.set(.59,1.74,0);halo.scale.setScalar(1.34);g.add(halo);
    },
    pavilion:g=>moonPavilion(g,0,0,0,m),
    amethyst:g=>k.crystal(g,0,0,0,1.0,m),
    urn:g=>{
      profile(g,[[.38,0],[.44,.07],[.31,.15],[.17,.23],[.15,.37],[.32,.46],[.54,.67],[.56,.80],[.50,.84],[.45,.81]],m.marble);
      for(const [r,y] of [[.42,.07],[.18,.24],[.55,.77],[.51,.83]])hoop(g,r,y,m.gold,.017);
      for(let j=0;j<10;j++){const a=j*Math.PI/5; tube(g,[[.19*Math.sin(a),.31,.19*Math.cos(a)],[.36*Math.sin(a),.53,.36*Math.cos(a)],[.53*Math.sin(a),.73,.53*Math.cos(a)]],.012,m.lightGold);}
      flowerBed(g,.54,.82,.39,90,16);
    },
    hedge:g=>flowerBed(g,1.08,.04,.68,150,30),
    roses:g=>{
      profile(g,[[1.025,-.32],[1.04,0],[1.09,.075],[1.08,.17],[.97,.18]],m.blush).scale.z=.74;
      hoop(g,1.07,.145,m.gold,.018).scale.y=.74;
      flowerBed(g,1,.16,.64,190,84);
    },
    cherry:g=>tree(g,0xffd5e0,29),purple:g=>tree(g,0xc3a5ed,83),
    bench:g=>{
      for(const x of [-.61,.61])profile(g,[[.21,0],[.25,.06],[.16,.14],[.12,.31],[.22,.39]],m.marble,x);
      mesh(g,box,m.marble,0,.435,0,1.92,.13,.61);mesh(g,box,m.gold,0,.411,0,1.94,.027,.625);
    },
    pergola:g=>{
      for(const x of [-1.12,1.12])slender(g,x,0,1.69);
      archBand(g,.98,1.22,.25,1.66,m.marble);archBand(g,.98,1.015,.29,1.66,m.gold);
      crest(g,0,2.77,.16,.73,m,true);
      for(const side of [-1,1])flowerBed(group(g,side*.80,2.48,0,.57),.88,0,.42,56,30);
    },
    arcade:g=>{
      for(const x of [-1.74,0,1.74])slender(g,x,0,2.08);
      for(const x of [-.87,.87]){
        const arch=group(g,x,0,0);
        archBand(arch,.72,.90,.30,2.03,m.marble);archBand(arch,.73,.77,.34,2.03,m.lightGold);
        crest(arch,0,2.86,.18,.50,m);
      }
      mesh(g,box,m.marble,0,2.99,0,3.98,.20,.49);mesh(g,box,m.gold,0,2.90,0,4,.035,.50);
    },
    gemLoggia:g=>{
      recipe.arcade(g);
      for(const x of [-.87,.87]){
        k.crystal(g,x,0,.24,.87,m);
        mesh(g,new T.CylinderGeometry(.010,.010,.52,6),m.gold,x,2.52,0);
        const prism=mesh(g,gemGeo,m.amethyst,x,2.10,0,.128,.26,.128);prism.rotation.y=.34;
      }
    },
    roseBerceau:g=>{
      for(const z of [-.82,.82])recipe.pergola(group(g,0,0,z));
      for(const x of [-.88,0,.88]){
        const y=1.69+Math.sqrt(1.13**2-x*x);
        tube(g,[[x,y,-.92],[x,y+.05,0],[x,y,.92]],.032,m.gold);
      }
      for(const [x,z,r] of [[-.94,.18,.57],[.89,-.53,.61],[-.65,-.69,.44]]){
        const y=1.69+Math.sqrt(1.13**2-x*x);
        flowerBed(group(g,x,y,z,r),.82,-.1,.37,61,44);
        m.placeRepeated(g,'Bloesemtrossen aan de berceau',m.hanging,[[x,y-.62,z,.71,2.2]],'#f2c6fc');
      }
    },
    silkGallery:g=>{
      recipe.arcade(g);
      for(const x of [-.87,.87]){
        k.banner(g,x,2.50,-.04,k.silk,m);
        k.lantern(g,x+.42,1.82,.25,.79,m);
      }
    },
    royalPavilion:g=>{
      recipe.pavilion(g);
      for(const side of [-1,1]){
        const wing=group(g,side*1.50,0,-.62,.76);
        k.banner(wing,0,2.10,.09,k.silk,m);
        slender(wing,-.43,0,2.18);slender(wing,.43,0,2.18);
        k.crystal(g,side*.96,.14,.94,.52,m);
      }
    },
    exedra:g=>{
      for(let i=0;i<5;i++){
        const a=-1.24+i*.62,x=1.38*Math.sin(a),z=-1.38*Math.cos(a);
        slender(g,x,z,1.26);
        if(i<4){const b=a+.62,xx=1.38*Math.sin(b),zz=-1.38*Math.cos(b);
          const beam=mesh(g,box,m.marble,(x+xx)/2,1.29,(z+zz)/2,.95,.16,.29);beam.rotation.y=-Math.atan2(zz-z,xx-x);}
      }
      recipe.bench(g);
    },
    dial:g=>instrument(g,false),orrery:g=>instrument(g,true),
  };
  const waterTime={value:0};
  if(expansion){
    m.water=new T.MeshPhysicalMaterial({color:0x79c6c8,metalness:.18,roughness:.16,clearcoat:1,envMap:m.marble.envMap});
    m.water.onBeforeCompile=shader=>{
      shader.uniforms.flowTime=waterTime;
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform float flowTime;')
        .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize(normal+vec3(.055*sin(vViewPosition.x*17.+flowTime*2.),.035*cos(vViewPosition.z*13.-flowTime),0.));');
    };
    expansion.addLandmarks(recipe,k,flowerBed,slender);
  }
  function slender(g,x,z,h){
    const c=group(g,x,0,z);
    profile(c,[[.26,0],[.27,.09],[.20,.13],[.15,.23],[.117,h-.26],[.16,h-.18],[.22,h-.13],[.23,h]],m.marble);
    for(const [r,y] of [[.24,.105],[.15,.24],[.17,h-.19],[.24,h-.035]])hoop(c,r,y,m.gold,.012);
  }
  function instrument(g,multiple){
    profile(g,[[.76,0],[.82,.08],[.74,.19],[.45,.24],[.28,.41],[.19,.67],[.29,.83],[.39,.89]],m.marble);
    hoop(g,.76,.14,m.gold,.025);hoop(g,.28,.8,m.gold,.032);
    for(let i=0;i<(multiple?3:1);i++){
      const ring=mesh(g,new T.TorusGeometry(.68-i*.075,.027,8,72),i===1?m.lightGold:m.gold,0,1.55,0);
      ring.rotation.set(.28+i*.74,.16+i*.69,.28+i*.41);ring.name='Hemelring';
    }
    mesh(g,moonGeo,m.crownGold,0,1.57,.025,.34);
    mesh(g,gemGeo,m.amethyst,0,1.51,.03,.106,.167,.10);
  }
  function flowerBed(g,r,y,h,count,blooms){
    const seeds=seeded(407+count);
    const layer=(n,material,flowers)=>{
      const bank=new T.InstancedMesh(spray,material,n);
      for(let i=0;i<n;i++){
        const a=i*2.39996,u=seeds(),rad=r*Math.sqrt(1-u*u),size=flowers?.24+seeds()*.10:.33+seeds()*.14;
        dummy.position.set(Math.sin(a)*rad,y+h*u+(flowers?.07:0),Math.cos(a)*rad*.76);
        dummy.rotation.set(-.84+seeds()*.8,a,(seeds()-.5)*1.3);dummy.scale.setScalar(size);dummy.updateMatrix();
        bank.setMatrixAt(i,dummy.matrix);
        if(flowers)bank.setColorAt(i,new T.Color(i%3?0xffb6d2:0xc38ce9));
      }
      bank.computeBoundingSphere();g.add(bank);
    };
    layer(count,leaves,false);layer(blooms,petals,true);
  }
  function tree(g,color,seed,low=false){
    const bark=[],list=[],rng=seeded(seed);
    growCherry({x:0,y:0,z:0,height:3.72,crownWidth:.44,seedAngle:seed,rng,bark,bank:0,
      spray(pos,size,yaw,tilt,roll){if(low){if(rng()>.19)return;size*=1.53;}dummy.position.copy(pos);dummy.rotation.set(tilt,yaw,roll,'YXZ');dummy.scale.setScalar(size);dummy.updateMatrix();list.push(dummy.matrix.clone());}});
    const stem=new T.Mesh(mergeGeometries(bark),barkMat);bark.forEach(b=>b.dispose());g.add(stem);
    let flowers=petals;
    if(morning&&color===0xffeee6){
      flowers=petals.clone();
      flowers.onBeforeCompile=shader=>{
        petals.onBeforeCompile(shader);
        shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
          float tone=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(tone,tone*.94,tone*.92),.78);`);
      };
      flowers.customProgramCacheKey=()=> 'roomwitte-ochtendbloesem';
    }
    const crown=new T.InstancedMesh(spray,flowers,list.length);
    list.forEach((mat,i)=>{crown.setMatrixAt(i,mat);crown.setColorAt(i,new T.Color(color).multiplyScalar(.69+.3*rng()));});
    crown.computeBoundingSphere();g.add(crown);
  }
  const herbouw=document.body.hasAttribute('data-tuinpoort-herbouw')
    ?(await import('./herbouw.js')).maakTuinpoort(k,flowerBed,height,stops,envelope):null;
  if(herbouw){Object.assign(recipe,herbouw.recipes);herbouw.dressEntrance();}
  const farLayers=herbouw?await (await import('./landschapslagen.js')).landscapeLayers(world):null;
  function prefab(type){
    if(!masters.has(type)){
      const g=new T.Group();recipe[type](g);
      if(expansion)expansion.refineOrnaments(g);
      batchDetails(g,true);masters.set(type,g);
    }
    return masters.get(type);
  }
  // One geometric master for all cast platforms. Each landing owns its charge
  // uniforms; its stone, filigree and reflection maps are shared.
  const baseMat={...m,amethyst:m.amethyst.clone(),activeCrystal:m.activeCrystal.clone(),courses:goldCourses(m.gold,V())};
  const template=roundPlatform(new T.Group(),V(),baseMat,true);
  batchDetails(template.g,true);
  // Two jewel settings flank each local inlay and share its foot-contact light.
  for(const side of [-1,1]){
    const cut=mesh(template.g,gemGeo,baseMat.activeCrystal,side*1.52,.109,.57,.07,.155,.066);
    cut.rotation.z=-side*.38;
  }
  const footprint={balcony:2.48,hedgeBorder:1.55,farTree:2.85,lantern:.43,sconce:.71,pavilion:2.25,royalPavilion:2.64,amethyst:.83,urn:.66,hedge:1.27,roses:1.17,cherry:2.4,purple:2.4,bench:1.14,pergola:1.66,arcade:2.1,gemLoggia:2.15,roseBerceau:1.78,silkGallery:2.1,exedra:1.77,dial:.85,orrery:.85};
  if(herbouw)Object.assign(footprint,herbouw.footprint);
  const safety=[];
  for(const item of k.obstacles??[]){
    const bounds=new T.Box3(item.min,item.max);
    const gap=envelope.pathGap(bounds);
    safety.push({type:item.name,gap});
    envelope.solid(bounds,item.name);
  }
  const faces=[],platforms=[k.platform],zones=new Map();
  for(let i=1;i<stops.length;i++){
    const g=template.g.clone(),center=stops[i],courses=goldCourses(m.gold,center);
    const glow=template.glow.clone(),jewel=baseMat.amethyst.clone(),facet=baseMat.activeCrystal.clone();
    const replace=new Map([[template.glow,glow],[baseMat.amethyst,jewel],[baseMat.activeCrystal,facet],
      ...courses.map((c,n)=>[baseMat.courses[n].material,c.material])]);
    g.traverse(o=>{if(replace.has(o.material))o.material=replace.get(o.material);});
    g.position.copy(center);g.name=haltes[i].name;world.add(g);
    const p={...template,g,glow,courses,activeJewel:jewel,activeCrystal:facet};platforms.push(p);
    const forward=tangent(i),accent=haltes[i].cameraAccent??0;
    const direction=V(forward.x-forward.z*accent,0,forward.z+forward.x*accent).normalize();
    const yaw=i===1?Math.atan2(-2.97,2.2):Math.atan2(-direction.x*5.74-direction.z*.24,-direction.z*5.74+direction.x*.24);
    faces[i]=caster(p,i+1,landscaped?Math.atan2(-forward.x,-forward.z):yaw);
  }
  const marble=m.paving.clone();marble.side=T.DoubleSide;
  const verge=m.marble.clone();verge.side=T.DoubleSide;
  let passage=null,openingTime=null,waterUpdate,entryLock,crownEffect,numeralEffect;
  const crystalEffects=[],fountainEffects=[];
  const archLights=[],travelLights=[];
  function load(i){
    const group=new T.Group(),center=stops[i],dir=tangent(i);
    if(document.body.hasAttribute('data-wereldbudget'))group.name='Halte '+(i+1)+' · '+haltes[i].name;
    const yard=new T.Group();yard.position.copy(center);yard.rotation.y=Math.atan2(-dir.x,-dir.z);group.add(yard);
    const details=[],blockers=[],shadowMarks=[];
    const settings=(expansion?.courts[i+1]??gardens[haltes[i].id]??[]).map(entry=>entry.slice());
    if(finale&&i===19){
      for(let j=settings.length-1;j>=0;j--)if(['cascade','exedra','promenade'].includes(settings[j][0]))settings.splice(j,1);
      settings.push(['cascade',-3.57,-5.7,1.26],['cascade',3.57,-5.7,1.26],
        ['amethyst',-2.70,-7.55,1.20],['amethyst',2.70,-7.55,1.20]);
    }
    if(finale&&i===20){
      if(waterPalace)settings.push(['landing',0,0,1.14]);
      else if(morning)settings.push(['landing',0,0,1.17],['hedgeBorder',-3.10,-.78,.57],['hedgeBorder',3.04,-.60,.53],
        ['sconce',-2.56,-2.33,.81]);
      else settings.push(['landing',0,0,1.17],['royalPavilion',-5.8,-5.8,1.14,.6],
        ['cherry',-5.5,-1.7,1.40],['purple',5.65,-4.5,1.36],['roses',-2.9,-1.45,1.13],
        ['roses',2.74,-.54,1.11],['sconce',-2.66,-3.22,.91],['amethyst',2.75,.95,1.21]);
    }
    if(landscaped&&i===10){
      settings[0]=['royalPavilion',-2.85,-7.65,1.32,.40];
      settings.push(['purple',-6.57,-7.02,1.27,.45],['cherry',1.50,-9.6,1.18,.68],['lantern',-1.10,-4.48,1.05]);
    }
    if(herbouw?.foreground[i]){
      const superseded=herbouw.replace[i]??[];
      for(let j=settings.length-1;j>=0;j--)if(superseded.includes(settings[j][0]))settings.splice(j,1);
      settings.unshift(...herbouw.foreground[i]);
    }
    if(i>1&&!(finale&&i===20)){
      settings.push(['landing',0,0,1]);
      // Anchor the main landmark to a balustraded terrace.
      const focal=settings[0];
      if(!['roses','lantern','pergola'].includes(focal[0])&&!herbouw?.footprint[focal[0]])
        settings.push(['balcony',focal[1],focal[2],['pavilion','royalPavilion'].includes(focal[0])?1.06:.83,-Math.sign(focal[1])*1.44]);
      for(const side of [-1,1]){
        settings.push(['hedgeBorder',side*(2.85+.22*Math.sin(i)),2.08,.85,side*.80],
          ['hedgeBorder',side*(3.92+.19*Math.cos(i)),-2.36,1.20,side*1.06]);
      }
    }
    if(i===3)for(const side of [-1,1])settings.push(['sconce',side*2.35,-1.08,1.11,side>0?Math.PI:0],['sconce',side*2.67,2.35,1,side>0?Math.PI:0]);
    if(landscaped){
      // Embellish the approach in the vocabulary of its own landmark.
      const accents=[
        [],[['urn',-3.1,2.4,.72],['roses',3.3,2.1,.90]],
        [['dial',-4.1,2.2,.64],['amethyst',3.5,2.5,.71]],
        [['sconce',-3.22,3.35,.86],['sconce',3.29,3.12,.91,Math.PI]],
        [['roses',-4.13,2.41,.84],['purple',5.94,3.10,.88]],
        [['amethyst',-3.15,2.66,.91],['amethyst',3.26,2.54,.63]],
        [['roseBerceau',4.42,2.9,.70,.85],['roses',-3.7,2.65,.91]],
        [['amethyst',3.1,2.7,.76],['dial',-4.23,3.12,.64,.65]],
        [['urn',3.4,2.9,.79],['roses',-4.03,3.3,1.26]],
        [['sconce',3.08,2.67,.88,Math.PI],['silkGallery',-5.3,3.4,.72,1.04]],
        [['bench',3.4,2.94,.78,.62],['urn',-3.45,3.1,.96]]
      ];
      settings.push(...(accents[i]??[]),...(expansion?.renewed[i+1]??[]));
    }
    function clearOfWalk(x,z,padding){
      for(let f=0;f<=stops.length-1;f+=.125){
        const p=point(f);if(Math.hypot(x-p.x,z-p.z)<padding)return false;
      }
      return true;
    }
    if(i>=2&&!(morning&&i===20))for(const side of [-1,1]){
      const coords=[[5.72+(i%3)*.51,-3.15],[8.65,1.33],[10.61,-4.76]];
      coords.forEach(([a,b],n)=>{
        const local=V(a*side,0,b).applyAxisAngle(V(0,1,0),yard.rotation.y).add(center);
        if(clearOfWalk(local.x,local.z,3.8))settings.push(['farTree',a*side,b,1.07+n*.19,(i*.71+n)*side]);
      });
    }
    if(i>=2&&!(morning&&i===20))for(const side of [-1,1]){
      const x=side*(i%2?7.3:8.7),z=-.75+i%3;
      const spot=V(x,0,z).applyAxisAngle(V(0,1,0),yard.rotation.y).add(center);
      if(clearOfWalk(spot.x,spot.z,4.0))settings.push([i%3===0?'pergola':'arcade',x,z,1.08+(i%3)*.10,side*(1.12+.09*(i%3))]);
    }
    const fixedFollow=document.body.hasAttribute('data-vaste-volgcamera');
    for(const [type,x,z,scale,angle=0] of settings){
      const prop=prefab(type).clone(true);
      const cameraSetback=fixedFollow&&(i===1&&type==='pergola'||i===3&&type==='sconce')?1.05:0;
      prop.position.set(x+Math.sign(x)*cameraSetback,0,z);yard.updateMatrixWorld(true);
      const vista=herbouw?.vistas[i+1]?.[type]??expansion?.vistas[i+1]?.[type];
      if(vista)prop.position.copy(yard.worldToLocal(V(vista[0],center.y,vista[1])));
      let wp=yard.localToWorld(prop.position.clone());
      const gateAxis=finale&&type==='crownGate';
      if(landscaped&&type!=='landing'&&type!=='promenade'&&!gateAxis){
        // Reserve the entire swept walk, not just a circle around the stop.
        const margin=(footprint[type]??1)*scale+1.24;
        for(let shift=0;envelope.nearest(wp)<margin&&shift<55;shift++){
          prop.position.x+=Math.sign(x||1)*.24;
          wp=yard.localToWorld(prop.position.clone());
        }
      }
      prop.position.y=height(wp.x,wp.z)-center.y-.025;
      prop.rotation.y=angle;prop.scale.setScalar(scale);yard.add(prop);
      if(chapter&&i===19&&type==='cascade'){
        const water=m.water.clone();
        water.onBeforeCompile=m.water.onBeforeCompile;
        water.emissive.set(0x74c9ff);
        prop.traverse(o=>{if(o.isMesh&&o.material===m.water)o.material=water;});
        fountainEffects.push(water);
      }
      if(gateAxis){
        const gold=chapter?m.crownGold.clone():m.crownGold;
        const crystal=(parent,x,y,z,scale)=>{
          const facet=chapter?m.crystalFacet.clone():m.crystalFacet;
          if(chapter){facet.onBeforeCompile=m.crystalFacet.onBeforeCompile;crystalEffects.push([facet]);}
          k.crystal(parent,x,y,z,scale,{...m,crystalFacet:facet});
        };
        if(chapter)crownEffect=gold;
        const crestMount=new T.Group();crestMount.position.set(0,4.24,.32);prop.add(crestMount);
        const plaque=mesh(crestMount,sphere,m.enamel??m.roof,0,0,0,.92,.57,.17);
        const rim=hoop(crestMount,.94,0,gold,.044);rim.rotation.x=0;rim.position.z=.16;rim.scale.y=.61;
        const plate=new T.Group();crestMount.add(plate);plate.position.z=.19;plate.rotation.x=Math.PI/2;plate.scale.setScalar(.79);
        numeralEffect=caster({g:plate},20,0);plate.position.y=-.13;
        crystal(crestMount,0,.51,.075,.49);
        for(const side of [-1,1]){
          tube(crestMount,[[side*.21,.44,.03],[side*.48,1.03,.04],[side*.74,.93,.025],[side*.89,.45,.012]],.055,gold);
          tube(crestMount,[[side*.31,.43,.045],[side*.56,.75,.052],[side*.83,.71,.036],[side*.96,.36,.027]],.032,m.lightGold);
          crystal(crestMount,side*.77,.26,.10,.34);
        }
        plaque.name='Koninklijk kroonschild · 20';
      }
      if(type==='promenade'){
        // The entire avenue follows the gate axis. Its first edge meets the platform apron.
        const far=yard.localToWorld(V(x,0,z-5.8)),near=yard.localToWorld(V(x,0,z+5.8));
        prop.rotation.x=Math.atan2(height(far.x,far.z)-height(near.x,near.z),11.6);
        prop.position.y=(height(far.x,far.z)+height(near.x,near.z))/2-center.y-.045;
      }
      if(type==='crownGate'){
        // Keep the passage lights outside the static instance batches.
        passage=new T.Group();passage.name='Kroonpassage · doorgang naar De Maanfontein';passage.position.copy(wp);passage.quaternion.copy(yard.quaternion);
        passage.scale.setScalar(scale);world.add(passage);passage.visible=false;
        for(let j=0;j<17;j++){
          const a=Math.PI*j/16;
          const bead=new T.Sprite(aureole.clone());bead.position.set(1.77*Math.cos(a),2.31+1.77*Math.sin(a),.47);
          bead.scale.setScalar(.38);passage.add(bead);archLights.push(bead);
        }
        for(let j=0;j<12;j++){
          const light=new T.Sprite(aureole.clone());
          light.material.color.set(j%3===0?0xc287ff:0xffdb94);light.visible=false;
          travelLights.push(light);passage.add(light);
        }
      }
      if(type==='landing'){
        prop.position.y=.019;
        if(expansion){prop.scale.x*=.76;prop.scale.z*=.76;}
      }
      if(type!=='landing'&&type!=='promenade'&&!gateAxis){
        const bounds=new T.Box3().setFromObject(prop);
        if(landscaped){
          for(let offset=0;envelope.pathGap(bounds)<1.50&&offset<64;offset++){
            prop.position.x+=Math.sign(x||1)*.25;
            wp=yard.localToWorld(prop.position.clone());prop.position.y=height(wp.x,wp.z)-center.y-.025;
            prop.updateWorldMatrix(true,true);bounds.setFromObject(prop);
          }
          if(clearLens&&(!clearLens(bounds)||envelope.pathGap(bounds)<1.50)){
            const initial=prop.position.clone(),candidate=bounds.clone(),offset=V(),origin=prop.getWorldPosition(V());
            // Find the closest free planting site on the same side of the path.
            let placed=false;
            for(let step=1;step<=52&&!placed;step++)for(let turn=0;turn<16;turn++){
              const azimuth=turn*Math.PI/8,r=step*.42;
              const px=initial.x+Math.cos(azimuth)*r,pz=initial.z+Math.sin(azimuth)*r;
              if(Math.abs(x)>1&&Math.sign(px)!==Math.sign(x))continue;
              wp=yard.localToWorld(V(px,0,pz));wp.y=height(wp.x,wp.z)-.025;
              offset.subVectors(wp,origin);candidate.copy(bounds).translate(offset);
              if(clearLens(candidate)&&envelope.pathGap(candidate)>=1.50){
                prop.position.copy(yard.worldToLocal(wp.clone()));prop.updateWorldMatrix(true,true);
                bounds.copy(candidate);placed=true;break;
              }
            }
          }
          if(type==='crownGate')passage.position.copy(prop.getWorldPosition(V()));
          safety.push({i,type,gap:envelope.pathGap(bounds),...(expansion&&new URLSearchParams(location.search).has('volumetest')?{min:bounds.min.toArray(),max:bounds.max.toArray()}: {})});
        }
        blockers.push({prop,bounds,type,detail:['urn','hedge','roses'].includes(type)});
        const radius=['pavilion','balcony','farTree','cherry','purple','arcade'].includes(type)?3.3:1.75;
        shadowMarks.push([new T.Vector3(prop.position.x,prop.position.y+.020,fixedFollow?prop.position.z:z),radius*scale]);
      }
      if(type==='orrery')prop.traverse(o=>{if(o.name==='Hemelring')moving.push(o);});
      if(type==='urn'||type==='hedge'||type==='roses')details.push(prop);
    }
    if(shadowMarks.length){
      const plane=new T.PlaneGeometry(1,1);
      const shadows=new T.InstancedMesh(plane,shade,shadowMarks.length);
      shadowMarks.forEach(([p,s],j)=>{dummy.position.copy(p);dummy.rotation.set(-Math.PI/2,0,0);dummy.scale.set(s,s*.87,1);dummy.updateMatrix();shadows.setMatrixAt(j,dummy.matrix);});
      shadows.computeBoundingSphere();yard.add(shadows);
      // This quad belongs to the streamed terrace, the mask to the district.
      group.userData.shadowPlane=plane;
    }
    // Scheduled at half a leg on either side, with a matching golden seam.
    const roads=[];
    if(i>0){
      const start=full&&i===19?19:i===1?0:i-.5,end=Math.min(stops.length-1,i+.5);
      for(const [a,b,y,mat] of [[-1.10,1.10,.032,marble],[-1.16,-1.1,.035,verge],[1.1,1.16,.035,verge],
                                [-1.01,-.977,.041,m.gold],[.977,1.01,.041,m.gold]]){
        const road=(full?legacyLayout.ribbon:ribbon)(mat,start,end,a,b,y);group.add(road);roads.push(road.geometry);
        if(herbouw?.foreground[i]&&a===-1.10){
          for(const [left,right] of [[-.965,-.81],[.81,.965]]){
            const band=ribbon(herbouw.road,start,end,left,right,.043);
            group.add(band);roads.push(band.geometry);
          }
        }
      }
    }
    world.add(group);group.updateMatrixWorld(true);
    for(const item of blockers){
      item.bounds.setFromObject(item.prop);
      const label=(i+1)+' '+item.type;
      if(fixedFollow&&i>=7&&['cherry','purple','farTree'].includes(item.type)){
        // The foliage's footprint does not extend to the floor. Keep the
        // canopy separate and bound the trunk in vertical bands.
        item.prop.traverse(part=>{
          if(!part.isMesh)return;
          if(part.isInstancedMesh){envelope.solid(new T.Box3().setFromObject(part),label);return;}
          const positions=part.geometry.attributes.position;
          const bands=Array.from({length:6},()=>new T.Box3());
          const vertex=V();
          for(let index=0;index<positions.count;index++){
            vertex.fromBufferAttribute(positions,index);
            const band=T.MathUtils.clamp(Math.floor(vertex.y/.65),0,bands.length-1);
            bands[band].expandByPoint(vertex);
          }
          bands.forEach(band=>{if(!band.isEmpty())envelope.solid(band.applyMatrix4(part.matrixWorld),label);});
        });
      }else envelope?.solid(item.bounds,label);
    }
    if(landscaped)batches.batchCourt(yard);
    if(group.userData.shadowPlane)roads.push(group.userData.shadowPlane);
    const bounds=waterPalace?new T.Box3().setFromObject(group).expandByScalar(.78):null;
    zones.set(i,{group,yard,details,roads,blockers,bounds});
  }
  let last=-1;
  function focus(x,z){
    const index=nearest(x,z);
    if(landscaped){last=index;return;}
    if(index!==last){
      // Load neighbours before releasing the previous terrace. Asset masters
      // belong to this region and are reused on a return walk.
      for(let i=Math.max(1,index-2);i<Math.min(stops.length,index+3);i++)if(!zones.has(i))load(i);
      for(const [i,zone] of zones)if(Math.abs(i-index)>2){
        zone.group.traverse(o=>{const at=moving.indexOf(o);if(at>=0)moving.splice(at,1);if(o.isInstancedMesh)o.dispose();});
        zone.group.removeFromParent();zone.roads.forEach(g=>g.dispose());zones.delete(i);
      }
      platforms.forEach((p,i)=>{if(i)p.g.visible=Math.abs(index-i)<=2;});
      for(const [i,zone] of zones)for(const d of zone.details)d.visible=Math.abs(i-index)<2;
      last=index;
    }
  }
  // Low-drawcall landmarks on the estate boundary sustain the vista around bends.
  // All three share the same merged architectural meshes and materials.
  for(const [x,z,s,a] of full?[]:[[43,4,1.15,-1.62],[18,-55,1.08,-.24],[expansion?-36:-20,-30,.91,1.07]]){
    const palace=prefab('skyline').clone();palace.position.set(x,height(x,z)-.13,z);
    palace.scale.setScalar(s);palace.rotation.y=a;world.add(palace);
  }
  const ray=new T.Ray(),hit=V(),eye=V(),dir=V();
  function clearSight(camera,actor){
    eye.copy(actor);eye.y+=.58;dir.subVectors(eye,camera);
    const length=dir.length();ray.set(camera,dir.normalize());
    for(const [i,zone] of zones)for(const item of zone.blockers){
      const near=item.bounds.containsPoint(camera)||
        (ray.intersectBox(item.bounds,hit)!==null&&camera.distanceTo(hit)<length-.38);
      item.prop.visible=!near&&(!item.detail||Math.abs(i-last)<2);
    }
  }
  const arena=full?.arena?await (await import('./maanpoort-arena.js')).buildArena(k,full,prefab):null;
  if(full){
    for(let i=arena?20:19;i<stops.length;i++)load(i);
  }else if(landscaped){
    for(let i=1;i<stops.length;i++)load(i);
    if(document.body.hasAttribute('data-core-engineering')&&!new URLSearchParams(location.search).has('bron-pooling')){
      const {poolGardenFurniture}=await import('/clashgrid-lunara-speeltest/lunara-demo/lib/clashgrid-core/garden-pooling.js');
      const localCards=new URLSearchParams(location.search).has('bladzones');
      poolGardenFurniture([...zones.values()].map(zone=>zone.yard),world,18,localCards?6:18);
    }
    for(let i=0;i<stops.length-1;i++)beds.parterre(world,i,m,spray,leaves,petals);
    herbouw?.clearRingEdges();
    // The entrance geometry is baked in the older world. Preserve its open
    // arch by representing the two piers separately from the elevated lintel.
    const s=stops[0];
    const solid=(x,z,halfX,halfZ,low,high,label)=>envelope.solid(new T.Box3(
      V(s.x+x-halfX,s.y+low,s.z+z-halfZ),V(s.x+x+halfX,s.y+high,s.z+z+halfZ)),label);
    for(const side of [-1,1]){
      solid(-.35+side*1.82,-2.53,.61,.52,-.05,3.8,'poortpijler '+side);
      solid(side*2.40,-.03,.69,.69,0,1.08,'poortperk');
      solid(side*1.96,1.02,.52,.52,0,1.15,'poortvaas');
    }
    if(document.body.hasAttribute('data-vaste-volgcamera')){
      // The arch is open well above the lens in the middle. Bound the
      // curved underside in sections rather than closing the passage.
      for(const mid of [-1.4,-1.0,-.6,-.2,.2,.6,1.0,1.4]){
        const inner=Math.max(Math.abs(mid)-.20,0);
        const underside=2.32+Math.sqrt(Math.max(0,1.40**2-(inner+.40)**2));
        solid(-.35+mid,-2.53,.20,.50,underside,4.35,'poortboog');
      }
    }else solid(-.35,-2.53,2.38,.50,2.85,4.35,'poortbovenzijde');
    if(document.body.hasAttribute('data-vaste-volgcamera')){
      const y=floor(s.x-.16,s.z-5.51)-s.y;
      solid(-.16,-5.51,1.33,1.33,y-.02,y+.33,'fonteinrand');
      solid(-.16,-5.51,.32,.32,y+.30,y+.77,'fonteinzuil');
      solid(-.16,-5.51,.56,.56,y+.77,y+.95,'fonteinschaal');
      solid(-.16,-5.51,.24,.24,y+.90,y+1.29,'fonteinornament');
    }else solid(-.16,-5.51,1.12,1.12,0,1.55,'poortfontein');
    for(const [x,z,r,h] of [[-4.06,-1.7,1.85,4.27],[4.68,-2.62,1.85,4.05],[-3.78,-7.8,1.80,3.98],[10.3,-8.7,1.72,3.7],[-4.06,2.13,1.4,3.33],[4.65,1.63,1.45,3.53]]){
      solid(x,z,.34,.34,0,h*.72,'stam '+x+','+z);solid(x,z,r,r,h*.61,h*1.18,'kruin '+x+','+z);
    }
  }
  let environmentArt;
  if(finale&&waterPalace){
    const load=()=>import('../fontein/waterpaleis.js').then(({buildWaterPalace})=>buildWaterPalace(world,k,platforms[20],tree));
    const {renderCompatibility}=await import('/clashgrid-lunara-speeltest/lunara-demo/lib/clashgrid-core/render-compatibility.js');
    if(renderCompatibility(k.renderer)?.deferWater){
      const {deferredArea}=await import('/clashgrid-lunara-speeltest/lunara-demo/lib/clashgrid-core/deferred-area.js');
      environmentArt=deferredArea(load);
    }else environmentArt=await load();
    const marker=group(world);
    marker.name='Elegante doorgangssluiting';
    marker.position.copy(finishSite(9.86,-1.89));
    const stem=profile(marker,[[.28,0],[.30,.068],[.24,.11],[.19,.57],[.24,.61]],m.marble);
    stem.receiveShadow=true;
    entryLock=group(marker,0,.68,.03);
    entryLock.rotation.y=Math.atan2(-tangent(20).x,-tangent(20).z);
    const shackle=new T.Mesh(new T.TorusGeometry(.09,.023,7,24,Math.PI),m.crownGold);
    shackle.position.y=.095;entryLock.add(shackle);
    mesh(entryLock,box,m.crownGold,0,.028,0,.218,.14,.082);
    mesh(entryLock,gemGeo,m.amethyst,0,.031,.048,.036,.048,.023);
  }else if(finale){
    const {waterCourt}=await import('../fontein/waterhof.js');
    const morningKit=morning?await import('../fontein/ochtendtuin.js'):null;
    const waterStone=morningKit?morningKit.ochtendMaterials(m):{...m,amethyst:m.amethyst};
    const frame=new T.Group(),forward=tangent(20);
    frame.position.copy(finishSite(17.25,-4.18));frame.rotation.y=Math.atan2(-forward.x,-forward.z);
    world.add(frame);frame.updateWorldMatrix(true,false);
    const spot=frame.worldToLocal(stops[20].clone());
    const toWorld=V();
    const localFloor=(x,z)=>{frame.localToWorld(toWorld.set(x,0,z));return height(toWorld.x,toWorld.z)-frame.position.y;};
    // The fountain's original batching bakes its local courtyard positions.
    // Build at the origin and only then mount the assembled district.
    const unplaced=new T.Group();
    const waterGarden=waterCourt(unplaced,spot,waterStone,localFloor,k,{panorama:true,morning});
    waterUpdate=waterGarden.update;
    frame.add(unplaced);
    if(morningKit){
      const art=morningKit.ochtendtuin(world,k,waterStone,tree);
      environmentArt={...art,apply(profile){art.apply(profile);if(!profile.preserve)waterGarden.season(profile.season);}};
    }
    // Continue the marble promenade visually past the accessible landing.
    const bank=[[],[]],positions=[],indices=[];
    for(let i=0;i<=36;i++){
      const depth=12.19+i*.096,offset=.13*Math.sin(i/36*Math.PI);
      for(const side of [-1,1]){
        const p=finishSite(depth,offset+side*1.28);
        p.y=height(p.x,p.z)+.037;
        positions.push(...p.toArray());bank[Number(side>0)].push([p.x,p.y+.011,p.z]);
      }
      if(i){const j=i*2;indices.push(j-2,j-1,j,j-1,j+1,j);}
    }
    const apron=new T.BufferGeometry();
    apron.setIndex(indices);apron.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    apron.setAttribute('uv',new T.Float32BufferAttribute(positions.filter((_,i)=>i%3!==1).map(v=>v*.60),2));
    apron.computeVertexNormals();
    mesh(world,apron,marble).receiveShadow=true;
    for(const edge of bank)tube(world,edge,.015,m.crownGold);
    for(const side of [-1,1]){
      for(let i=0;i<3;i++){
        const p=finishSite(13.45+i*1.36,side*(2.25+i*.12));
        const border=prefab(i%2&&!morning?'roses':'hedgeBorder').clone(true);
        border.position.set(p.x,height(p.x,p.z),p.z);
        border.rotation.y=frame.rotation.y+Math.PI/2;border.scale.setScalar(morning?.48+i*.09:.79+i*.065);
        world.add(border);
      }
    }
    const marker=group(world);
    marker.name='Gegoten entreebord De Maanfontein';
    const post=finishSite(10.73,-1.96);
    marker.position.set(post.x,height(post.x,post.z),post.z);marker.rotation.y=frame.rotation.y;
    profile(marker,[[.39,0],[.40,.11],[.31,.16],[.27,.83],[.33,.89]],m.marble);
    hoop(marker,.317,.15,m.crownGold,.027);hoop(marker,.32,.88,m.gold,.023);
    mesh(marker,sphere,m.enamel??m.roof,0,1.19,0,.42,.39,.115);
    const edge=hoop(marker,.429,1.19,m.crownGold,.029);
    edge.rotation.x=0;edge.position.z=.075;edge.scale.y=.93;
    const medallion=group(marker,0,1.11,.12,.43);
    medallion.rotation.x=Math.PI/2;
    const markerGold=caster({g:medallion},21,0);
    markerGold.emissive.set(0xad651e);markerGold.emissiveIntensity=.33;
    entryLock=group(marker,0,.80,.24);
    const shackle=new T.Mesh(new T.TorusGeometry(.09,.023,7,24,Math.PI),m.crownGold);
    shackle.position.y=.095;entryLock.add(shackle);
    mesh(entryLock,box,m.crownGold,0,.028,0,.218,.14,.082);
    mesh(entryLock,gemGeo,m.amethyst,0,.031,.048,.036,.048,.023);
  }
  focus(stops[0].x,stops[0].z);
  function illuminatePassage(age){
    archLights.forEach((light,j)=>{
      const u=T.MathUtils.smoothstep(age-j*.055,0,.40);
      light.material.opacity=.83*u;light.scale.setScalar(.29*u+.23*Math.sin(Math.PI*u));
    });
    travelLights.forEach((light,j)=>{
      const u=T.MathUtils.clamp((age-.37-j*.065)/1.50,0,1);
      light.visible=u>0&&u<1;
      if(!light.visible)return;
      const side=j%2?1:-1,phase=Math.sin(Math.PI*u);
      light.position.set(side*(1.14-.60*phase),.30+.24*phase+.54*u,3.8-7.5*u);
      light.scale.setScalar(.14+.24*phase);light.material.opacity=.93*phase;
    });
  }
  function openPassage(animate){
    arena?.setOpen(true);
    if(!passage)return;
    passage.visible=true;openingTime=animate?performance.now():null;
    if(entryLock)entryLock.visible=false;
    illuminatePassage(animate?0:4);
  }
  const lighting=chapter&&passage?{
    gate:passage,lock:entryLock,crown:crownEffect,number:numeralEffect,crystals:crystalEffects,
    unlock(animate){openPassage(animate);if(entryLock&&animate)entryLock.visible=true;},
    fountain(strength){for(const water of fountainEffects)water.emissiveIntensity=strength*1.35;},
  }:null;
  const vista=waterPalace?new T.Frustum():null,projection=waterPalace?new T.Matrix4():null;
  const keepDiagnosticPads=full&&new URLSearchParams(location.search).has('volumetest');
  const regionIndex=waterPalace&&document.body.hasAttribute('data-core-engineering')?
    (await import('/clashgrid-lunara-speeltest/lunara-demo/lib/clashgrid-core/spatial-residency.js')).spatialResidency():null;
  if(regionIndex)for(const [id,zone] of zones){
    regionIndex.register(id,zone.bounds,()=>{if(!zone.group.parent)world.add(zone.group);return zone;},
      current=>{current.group.removeFromParent();});
    zone.group.removeFromParent();
  }
  if(regionIndex)regionIndex.update(stops[0],110);
  if(regionIndex){
    const {staticWorldTransforms}=await import('/clashgrid-lunara-speeltest/lunara-demo/lib/clashgrid-core/static-world-transforms.js');
    const animateSet=new Set(moving);
    for(const zone of zones.values())staticWorldTransforms(zone.yard,animateSet);
    for(const branch of world.children)if(branch.name.startsWith('Beplante route ')||branch.name==='De Tuinpoort · ruimtelijke tuinmeubels')staticWorldTransforms(branch);
  }
  function cullTerraces(camera){
    if(!vista)return;
    camera.updateMatrixWorld();
    vista.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const selected=regionIndex?regionIndex.update(camera.position,camera.far):zones;
    for(const {group,bounds} of selected.values())group.visible=vista.intersectsBox(bounds);
    if(full&&!keepDiagnosticPads){
      for(const [i,pad] of platforms.entries()){
        if(i>19)continue;
        const distance=camera.position.distanceToSquared(stops[i]);
        pad.g.visible=camera.position.y>16||distance<(pad.g.visible?35:32)**2;
      }
    }
  }
  return {arena,regionIndex,platforms,faces,focus,clearSight,openPassage,lighting,environmentArt,cullTerraces,clipCamera:envelope?.clip,safety,get resident(){return regionIndex?.active??zones.size;},animate(t,camera){
    arena?.update(t,camera);
    waterUpdate?.(t,camera);
    environmentArt?.update(t,camera);
    waterTime.value=t;
    herbouw?.update(t);
    farLayers?.update(camera);
    if(openingTime!==null){
      const age=(performance.now()-openingTime)/1000;illuminatePassage(age);
      if(age>=3)openingTime=null;
    }
    if(beds)beds.breeze.value=t;
    moving.forEach((o,i)=>o.rotation.z=.24+i*.31+.12*Math.sin(t*.21+i));
  }};
}
