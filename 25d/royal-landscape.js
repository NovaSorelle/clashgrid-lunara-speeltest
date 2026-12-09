import * as T from 'three';
import {botanical,botanicalMaterial} from './foreground.js';
import {mesh,group,batchDetails,archBand} from './regalia.js';

const vector=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const TAU=Math.PI*2;
const tones={
  brug:{leaf:0x72974a,stone:0x8e7780,flowers:[0xf5a3d8,0xffdbc6,0xbd87de],roof:0x356788},
  waterhof:{leaf:0x578b62,stone:0x7d9396,flowers:[0xe8aabc,0xe9e9c2,0xaab8f0],roof:0x268e96},
  kristal:{leaf:0x597362,stone:0x73719c,flowers:[0xae9fe9,0xeca6d5,0xf2e5b7],roof:0x596fc0},
  paleis:{leaf:0x697f42,stone:0x9a8b7b,flowers:[0xffabc4,0xffecc8,0xcdb6f9],roof:0x3f639f},
};
const landmarks={
  brug:{islands:[[1,-22,5,4,1.3],[15,-14,5,4,1.6],[10,-28,6,6,2.4]],
    trees:[[1,-22,1],[9,-27,1.2],[15,-14,.95]],
    towers:[[10,-29,1.1],[16,-14,.82]], falls:[[3,-23,1.45,1.5]]},
  waterhof:{islands:[[17,-34,5,5,2.4],[25,-35,7,5,2.9],[44,-27,5,5,2.2],[30,-15,6,5,1.8],[29,-43,5,4,2]],
    trees:[[19,-33,1.18],[31,-16,1.34],[29,-42,1.05],[44,-25,1.05],[25,-33,.97]],
    towers:[[23,-36,1.2],[45,-29,1.24],[30,-14,.85]], falls:[[21,-33,2.6,2.7],[29,-39,1.8,2]]},
  kristal:{islands:[[29,-51,6,7,4.7],[47,-40,6,7,4.1],[55,-48,5,5,3.8],[41,-62,5,6,3.15],[54,-70,5,5,4.5]],
    trees:[[30,-51,.86],[47,-39,.85],[54,-48,.98],[41,-63,.85],[55,-70,.94]],
    towers:[[48,-39,1.08]],falls:[[32,-49,5.3,3.2],[50,-45,4.1,2.5],[46,-61,2.6,1.4]]},
  paleis:{islands:[[67,-53,7,7,2.4],[74,-79,7,5,2.8],[84,-58,7,6,2.7],[95,-84,8,7,2.6],[63,-74,5,5,2.3]],
    trees:[[66,-53,1.2],[62,-74,.98],[73,-79,1.07],[84,-58,1.2],[98,-84,.83]],
    towers:[[75,-80,1.35],[84,-56,1.3],[100,-66,1.28]],falls:[[73,-75,2.6,2.8]]},
};

function seeded(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
function indexed(vertices, indices, uv, colors){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  if(colors)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(indices);g.computeVertexNormals();return g;
}

export function routeSurface(routes, positions){
  const strips=routes.map((curve,i)=>{
    const points=Array.from({length:35},(_,n)=>curve.getPointAt(n/34));
    return {curve,i,points};
  });
  const width=(curve,u)=>(curve===routes.at(-1)&&routes.length===19?1.52:1.39)
    +.72*Math.max(1-T.MathUtils.smoothstep(u,0,.33),T.MathUtils.smoothstep(u,.67,1));
  function lookup(x,z){
    let best=null, d=Infinity;
    for(const strip of strips){
      const a=strip.points[0], b=strip.points.at(-1);
      if(x<Math.min(a.x,b.x)-5||x>Math.max(a.x,b.x)+5||z<Math.min(a.z,b.z)-5||z>Math.max(a.z,b.z)+5)continue;
      for(let j=1;j<strip.points.length;j++){
        const a=strip.points[j-1],b=strip.points[j],dx=b.x-a.x,dz=b.z-a.z;
        const t=T.MathUtils.clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz),0,1);
        const delta=(x-a.x-t*dx)**2+(z-a.z-t*dz)**2;
        if(delta<d){d=delta;best={distance:Math.sqrt(d),height:a.y+(b.y-a.y)*t+.015,halfWidth:width(strip.curve,(j-1+t)/34),route:strip.i};}
      }
    }
    return best;
  }
  return {strips,width,lookup};
}

export function makeRoyalLandscape(world,positions,routes,design,materials,treeSource) {
  const support=routeSurface(routes,positions);
  const finaleCurve=routes.at(-1),finaleCenter=positions.at(-1);
  const finaleDirection=finaleCurve.getTangentAt(1).setY(0).normalize();
  const finaleCross=vector(finaleDirection.z,0,-finaleDirection.x);
  const ready=[],samples=[];
  const terrainColor=new Uint8Array(128*128*4);
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
    const u=x*Math.PI/64,v=y*Math.PI/64;
    const seam=Math.pow(.5+.5*Math.sin(7*v+.31*Math.sin(2*u)+.18*Math.cos(5*u)),9);
    const variation=12*Math.sin(3*u+2*v)+6*Math.cos(11*u-4*v)+4*Math.cos(21*u+15*v);
    const n=(y*128+x)*4;
    terrainColor.set([217+variation-26*seam,216+variation-27*seam,210+variation-25*seam,255],n);
  }
  const strata=new T.DataTexture(terrainColor,128,128);
  strata.wrapS=strata.wrapT=T.RepeatWrapping;
  strata.magFilter=T.LinearFilter;strata.minFilter=T.LinearMipmapLinearFilter;strata.generateMipmaps=true;
  strata.needsUpdate=true;
  const tileMaterials={
    deck:materials.marble, edge:materials.lightGold,
    rock:new T.MeshStandardMaterial({vertexColors:true,map:strata,roughness:.94,side:T.DoubleSide}),
    bank:new T.MeshLambertMaterial({color:0xffffff}),
    canopy:new T.MeshLambertMaterial({color:0xffffff,flatShading:true}),
    bark:new T.MeshLambertMaterial({color:0x66544c}),
    
  };
  let treeAsset=null;
  if(treeSource){
    const original=treeSource.scene;
    original.updateMatrixWorld(true);
    const bounds=new T.Box3().setFromObject(original);
    treeAsset={original,center:bounds.getCenter(vector()),height:bounds.max.y-bounds.min.y,bottom:bounds.min.y};
  }
  function openRoute(x,y,z,extension){
    const deck=support.lookup(x,z);
    if(positions.some(p=>Math.abs(p.y-y)<2.1&&Math.hypot(p.x-x,p.z-z)<1.76+extension))return false;
    return !deck||y>deck.height+2||y<deck.height-1.6||deck.distance>.66+extension;
  }
  function model(asset,x,y,z,height,turn){
    const anchor=new T.Group();
    anchor.position.set(x,y,z);anchor.scale.setScalar(height/asset.height);
    anchor.rotation.y=turn;
    const instance=asset.original.clone();
    instance.position.sub(vector(asset.center.x,asset.bottom,asset.center.z));
    anchor.add(instance);return anchor;
  }
  function floor(parent,curve,first) {
    // All strips meet on the same station plane. Width and tangent agree at each join.
    const positions=[],indices=[],uv=[];
    for(let i=0;i<=34;i++){
      const u=i/34,p=curve.getPointAt(u),t=curve.getTangentAt(u);
      const normal=vector(t.z,0,-t.x).normalize();
      const width=support.width(curve,u);
      for(const side of [-1,1]){
        const v=p.clone().addScaledVector(normal,width*side);
        positions.push(v.x,v.y+.015,v.z);uv.push(v.x*.44,v.z*.44);
      }
      const n=i*2;if(i)indices.push(n-2,n,n-1,n-1,n,n+1);
    }
    const deck=mesh(parent,indexed(positions,indices,uv),tileMaterials.deck);
    deck.name='Aaneengesloten marmeren wandeldek';
    deck.material.side=T.DoubleSide;
    for(const side of [-1,1]){
      const vertices=[],sides=[],tex=[];
      for(let i=0;i<=34;i++){
        const u=i/34,p=curve.getPointAt(u),t=curve.getTangentAt(u);
        const v=p.clone().addScaledVector(vector(t.z,0,-t.x).normalize(),support.width(curve,u)*side);
        vertices.push(v.x,p.y-.65,v.z,v.x,p.y+.014,v.z);
        tex.push(u,0,u,1);
        const n=i*2;
        if(i)sides.push(...(side>0?[n-2,n-1,n,n-1,n+1,n]:[n-2,n,n-1,n-1,n,n+1]));
      }
      const fascia=mesh(parent,indexed(vertices,sides,tex),tileMaterials.deck);
      fascia.name='Doorlopende stenen fundering';
    }
    if(first)deck.name='Gebogen aansluiting op de Zonnewaterval';
  }
  function island(parent,data,palette,random) {
    const [x,z,rx,rz,rise]=data, steps=62, rings=9;
    const p=[],uv=[],colors=[],indices=[];
    const shades=[0x537a76,0x50736a,palette.stone,0xb7ae9b,palette.stone,0xa6a7a0,palette.leaf,0x99a76d,0x9eb36e];
    for(let row=0;row<rings;row++){
      const expand=[1.09,1.03,1,.95,.93,.87,.82,.59,0][row],h=[-.63,-.30,-.04,rise*.27,rise*.46,rise*.72,rise*.96,rise*1.04,rise*1.09][row];
      for(let i=0;i<=steps;i++){
        const a=(i%steps)*TAU/steps;
        const jagged=1+.13*Math.sin(5*a+.6)+.074*Math.sin(9*a+x)+.052*Math.sin(17*a+row*.34);
        let px=x+rx*expand*jagged*Math.cos(a),pz=z+rz*expand*jagged*Math.sin(a);
        const height=h+(row>0?Math.cos(3*a+z)*.20+Math.sin(7*a+x)*.17+.08*Math.sin(13*a+row*.25):0);
        if(x===95&&z===-84){
          // Cut the high island shoulder back in plan. The old island cape
          // rose above the white deck on the right of the return approach.
          const lateral=(px-finaleCenter.x)*finaleCross.x+(pz-finaleCenter.z)*finaleCross.z;
          const progress=(px-finaleCenter.x)*finaleDirection.x+(pz-finaleCenter.z)*finaleDirection.z;
          const radius=7.15;
          const curveEdge=progress>-3.65&&Math.abs(progress)<radius?Math.sqrt(radius**2-progress**2):0;
          const bankEdge=progress<0&&progress>-(finaleCurve.getLength()+1)?2.54:0;
          const setback=Math.max(curveEdge,bankEdge)-lateral;
          if(setback>0){px+=finaleCross.x*setback;pz+=finaleCross.z*setback;}
        }
        p.push(px,height,pz);
        uv.push(i/steps*5,height*.76);
        const c=new T.Color(shades[row]);
        c.lerp(new T.Color(row<3?0x5c806b:0x6d855d),.24*Math.max(0,Math.sin(9*a+x)*Math.cos(3*a+z)));
        c.multiplyScalar(.84+.16*Math.cos(6*a+.44*row)+.14*random());
        colors.push(c.r,c.g,c.b);
        const k=row*(steps+1)+i;
        if(row&&i)indices.push(k-steps-2,k-steps-1,k,k-steps-2,k,k-1);
      }
    }
    const rock=mesh(parent,indexed(p,indices,uv,colors),tileMaterials.rock);
    rock.name='Gelaagde eilandwand · '+x+'/'+z;
  }
  const cylinder=new T.CylinderGeometry(.76,1,1,12), leaf=new T.IcosahedronGeometry(1,1);
  const compact=new T.IcosahedronGeometry(1,1),spike=new T.OctahedronGeometry(1);
  const botanicalGeometries=[botanical(0),botanical(1)];
  const obj=new T.Object3D();
  function instances(parent,name,geometry,mat,items){
    if(!items.length)return;
    const set=new T.InstancedMesh(geometry,mat,items.length);
    items.forEach((v,i)=>{
      obj.position.set(v.x,v.y,v.z);obj.scale.set(v.rx,v.ry,v.rz);
      obj.rotation.set(v.tilt??0,v.angle??0,0);obj.updateMatrix();
      set.setMatrixAt(i,obj.matrix);if(v.color!==undefined)set.setColorAt(i,new T.Color(v.color));
    });
    set.computeBoundingSphere();set.name=name;parent.add(set);return set;
  }
  const roofs=new Map(Object.entries(tones).map(([id,tone])=>[id,new T.MeshStandardMaterial({
    color:tone.roof,metalness:.34,roughness:.32,envMap:materials.gold.envMap
  })]));
  function pavilion(parent,x,z,y,size,palette,style){
    const g=group(parent,x,y,z,size);
    const {edge,deck}=tileMaterials;
    const roof=roofs.get(style);
    const lathe=(points,mat)=>mesh(g,new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),24),mat);
    lathe([[2.83,-y/size-.9],[2.83,.04],[2.72,.16],[2.52,.36],[0,.36]],deck);
    for(let i=0;i<8;i++){
      const a=i*TAU/8,px=2.2*Math.cos(a),pz=2.2*Math.sin(a);
      mesh(g,cylinder,deck,px,1.54,pz,.19,2.49,.19);
      mesh(g,cylinder,edge,px,.47,pz,.26,.12,.26);
      mesh(g,cylinder,edge,px,2.69,pz,.28,.15,.28);
      const corridor=group(g,px*.923,0,pz*.923);
      corridor.rotation.y=-a+Math.PI*.875;
      archBand(corridor,.7,.84,.13,2.03,deck,.005);
    }
    lathe([[2.32,2.76],[2.77,2.93],[2.78,3.16],[2.43,3.20]],deck);
    lathe(style==='paleis'?[[2.57,3.19],[2.21,3.48],[1.68,4.27],[.58,4.82],[0,5.63]]:
      [[2.56,3.14],[2.13,3.66],[1.67,4.07],[1.16,4.47],[.53,4.63],[0,4.94]],roof);
    lathe([[.3,4.7],[.3,5.02],[.13,5.29],[0,5.82]],edge);
    mesh(g,spike,materials.lampGlass,0,1.62,0,.34,.58,.34);
    if(style==='waterhof'){
      lathe([[2.07,.38],[2.12,.42],[1.99,.50],[0,.50]],materials.blush);
      lathe([[.77,.5],[.86,.63],[.76,.70],[.69,.75],[0,.75]],edge);
    }
    if(style==='kristal')for(const side of [-1,1]){
      mesh(g,spike,materials.crystalFacet,side*1.1,.63,.94,.18,.57,.18);
    }
    if(style==='paleis')for(const side of [-1,1]){
      const pennant=mesh(g,new T.BoxGeometry(.37,.95,.024),materials.enamel,side*.88,2.25,2.1);
      pennant.rotation.y=side*.16;
      mesh(g,spike,materials.lightGold,side*.88,2.19,2.15,.095,.15,.035);
    }
    batchDetails(g,false,true);
  }
  function waterfall(parent,x,z,top,width,clock){
    const material=new T.ShaderMaterial({uniforms:{clock},side:T.DoubleSide,
      vertexShader:`varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`uniform float clock;varying vec2 p;
      void main(){float v=sin(p.x*117.+sin(p.y*11.)*2.7)*.18+
      sin(p.x*362.+p.y*37.+clock*8.)*.14+sin(p.y*60.+clock*11.)*.11;
      vec3 c=mix(vec3(.084,.54,.67),vec3(.73,.91,1.),clamp(.65+v+(1.-p.y)*.31,0.,1.));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      }`});
    const fall=mesh(parent,new T.PlaneGeometry(width,top+.38,14,9),material,x,(top-.38)/2,z);
    fall.rotation.y=.27;
    const foam=mesh(parent,new T.RingGeometry(.5,.53,48),new T.MeshBasicMaterial({color:0xcaf2ff,side:T.DoubleSide}),x,-.372,z+.45);
    foam.rotation.x=-Math.PI*.5;foam.scale.set(width*1.6,1.25,1);
    return {fall,foam,material,width};
  }
  function upperCourt(parent,palette) {
    const direction=finaleDirection;
    const p=finaleCurve.getPointAt(.31);
    const gate=group(parent,p.x,p.y,p.z);
    gate.name='Gouden Poort · ingang naar het Watervalpaleis';
    const landing=mesh(gate,new T.BoxGeometry(8.7,p.y+.85,2.1),materials.marble,0,-(p.y+.85)/2-.035,0);
    landing.name='Landhoofd van de Gouden Poort';
    gate.rotation.y=Math.atan2(-direction.x,-direction.z);
    const roof=new T.MeshStandardMaterial({color:palette.roof,roughness:.48,metalness:.27});
    for(const side of [-1,1]){
      const x=side*3.1;
      mesh(gate,new T.BoxGeometry(1.7,4.9,1.55),materials.marble,x,2.42,0);
      mesh(gate,new T.BoxGeometry(2.16,.22,1.93),materials.marble,x,.11,0);
      mesh(gate,new T.BoxGeometry(2.18,.13,1.98),materials.lightGold,x,4.64,0);
      mesh(gate,new T.BoxGeometry(1.96,.21,1.81),materials.marble,x,4.78,0);
      mesh(gate,new T.BoxGeometry(.52,1.15,.053),materials.enamel,x,3.54,.8);
      mesh(gate,spike,materials.lampGlass,x,3.53,.96,.20,.38,.16);
      for(let i=0;i<3;i++)mesh(gate,cylinder,materials.marble,x+(i-1)*.52,2.55,.865,.175,4.6,.19);
      mesh(gate,cylinder,materials.lightGold,x,4.77,0,1,.16,1);
      mesh(gate,new T.LatheGeometry([[1.28,4.9],[1.23,5.12],[.99,5.43],[.69,5.93],[.33,6.49],[0,7.52]].map(([r,h])=>new T.Vector2(r,h)),20),roof,x);
      for(const h of [5.06,5.31])mesh(gate,cylinder,materials.lightGold,x,h,0,h<5.2?1.26:1.07,.041,h<5.2?1.26:1.07);
      mesh(gate,spike,materials.lampGlass,x,7.86,0,.2,.4,.2);
    }
    archBand(gate,2.4,2.88,.75,2.6,materials.marble,.025);
    archBand(gate,2.42,2.5,.11,2.6,materials.lightGold,.008,.43);
    mesh(gate,spike,materials.lampGlass,0,5.46,.38,.32,.5,.21);
    // Scale only the arch and towers. The bridge support retains its
    // world height beneath the gently sloped marble deck.
    for(const ornament of gate.children){
      if(ornament===landing)continue;
      ornament.position.y*=.77;
      ornament.scale.y*=.77;
    }
  }
  function create(index) {
    const data=design.sectors[index];
    if(!index)return null;
    const started=performance.now(), palette=tones[data.id], features=landmarks[data.id];
    const root=new T.Group();root.name=data.title;
    const ground=new T.Group(),architecture=new T.Group(),green=new T.Group(),bedsGroup=new T.Group(),clock={value:0};
    ground.name='Vaste eilandcontouren';architecture.name='Landmerken';green.name='Oevers';bedsGroup.name='Bloemstroken';
    root.add(ground,architecture,green,bedsGroup);
    const random=seeded(43651+index*761),falls=[],trees=[];
    const rockRandom=seeded(1914+index*211);
    for(const item of features.islands)island(ground,item,palette,rockRandom);
    for(const [x,z,rise] of features.trees){
      const closest=features.islands.toSorted((a,b)=>Math.hypot(a[0]-x,a[1]-z)-Math.hypot(b[0]-x,b[1]-z))[0];
      const rotation=random()*TAU,y=closest[4]*.92,height=5.75*rise;
      if(!openRoute(x,y+height*.3,z,height*.33))continue;
      const proxy=group(green,x,y,z);
      proxy.name='Vaste boomvorm';
      const trunk=mesh(proxy,cylinder,tileMaterials.bark,0,height*.22,0,height*.035,height*.50,height*.035);
      trunk.rotation.z=.10;
      const crowns=Array.from({length:25},(_,j)=>{
        const angle=j*2.39996,spread=.13+.12*Math.sin(j*3.4)**2;
        return [spread*Math.cos(angle),.64+.29*Math.sin(j*4.4)**2,spread*Math.sin(angle),.074+.069*Math.sin(j*1.1)**2,.056+.067*Math.cos(j*.81)**2];
      });
      instances(proxy,'Bloesemkroon',leaf,tileMaterials.canopy,crowns.map(([cx,cy,cz,rx,ry],j)=>({
        x:cx*height,y:cy*height,z:cz*height,rx:rx*height,ry:ry*height,rz:rx*.86*height,
        color:[0xc891aa,0xe2aac2,0xb38b9e,0xd398b8,0xf5c9d6,0xe5a7bc][j%6],angle:rotation+j*2
      })));
      proxy.rotation.y=rotation;
      trees.push({proxy,x,y,z,height,rotation,detail:null,center:vector(x,y+height*.5,z)});
    }
    for(const [x,z,size] of features.towers){
      const closest=features.islands.toSorted((a,b)=>Math.hypot(a[0]-x,a[1]-z)-Math.hypot(b[0]-x,b[1]-z))[0];
      if(openRoute(x,closest[4]*.91,z,2.9*size))pavilion(architecture,x,z,closest[4]*.91,size,palette,data.id);
    }
    for(const [x,z,h,width] of features.falls)falls.push(waterfall(root,x,z,h,width,clock));
    const plants=[],flowers=[],rocks=[],jewels=[],beds=[];
    for(const [x,z,rx,rz,rise] of features.islands){
      for(let j=0;j<21;j++){
        const a=j*TAU/21, scale=.57+random()*.32;
        rocks.push({x:x+Math.cos(a)*rx*.97,y:rise*.15-.36,z:z+Math.sin(a)*rz*.97,
          rx:rx*.19*scale,ry:.57+rise*.18*scale,rz:rz*.20*scale,
          angle:a,tilt:.16*Math.sin(a),color:[palette.stone,0x6a7270,0x929285,0x8c847c][j%4]});
      }
    }
    for(const [x,z,rx,rz,rise] of features.islands){
      for(let j=0;j<21;j++){
        const angle=random()*TAU,r=.36+random()*.48;
        plants.push({x:x+Math.cos(angle)*rx*r,y:rise*.85,z:z+Math.sin(angle)*rz*r,rx:.55+random()*.45,ry:.2+random()*.42,rz:.58+random()*.4,color:[0x638d41,0x9aa85c,0x527753][j%3]});
      }
      for(let j=0;j<8;j++){
        const a=random()*TAU, r=.57+random()*.23;
        flowers.push({x:x+Math.cos(a)*rx*r,y:rise*1.02+.1,z:z+Math.sin(a)*rz*r,rx:.48,ry:.34+.35*random(),rz:.51,color:palette.flowers[j%3]});
      }
    }
    for(let i=data.first-22;i<Math.min(39,data.last)-21;i++){
      const curve=routes[i],items=[[],[]];
      for(let j=1;j<35;j++){
        const u=j/35,p=curve.getPointAt(u),s=curve.getTangentAt(u);
        const norm=vector(s.z,0,-s.x).normalize(),w=support.width(curve,u);
        for(const side of [-1,1]){
          const anchor=p.clone().addScaledVector(norm,side*(w+.57+random()*.53));
          if(positions.some(c=>Math.hypot(c.x-anchor.x,c.z-anchor.z)<2.04))continue;
          const bump=.28+random()*.22;
          if(j%5===0)rocks.push({x:anchor.x,y:p.y-.47,z:anchor.z,rx:.38,ry:.64,rz:.51,angle:random()*TAU,color:palette.stone});
          if(j%9<5)plants.push({x:anchor.x,y:p.y-.16,z:anchor.z,
            rx:.31+random()*.22,ry:bump+.12,rz:.44+random()*.20,
            angle:random()*TAU,color:[palette.leaf,0x849f59,0x576749][j%3]});
          if(j%3===0){
            const r=.64+random()*.53;
            items[(i+j)%2].push({x:anchor.x,y:p.y+bump*.47,z:anchor.z,
              rx:r,ry:r,rz:r,angle:random()*TAU,color:palette.flowers[(i+j)%3]});
          }
          if(j%8===0&&data.id==='kristal')for(let k=0;k<4;k++){
            const t=anchor.clone().addScaledVector(norm,side*(.35+k*.14));
            jewels.push({x:t.x,y:p.y+.25,z:t.z+k*.21,rx:.19,ry:.38+random()*.55,rz:.19,angle:random()*TAU,tilt:.4*k-.5});
          }
        }
      }
      beds.push({center:curve.getPointAt(.5),items});
    }
    if(data.id==='paleis')upperCourt(architecture,palette);
    const clear=(arr,extent=0)=>arr.filter(o=>openRoute(o.x,o.y,o.z,Math.hypot(o.rx,o.rz)+extent));
    instances(green,'Bladrijke bodembedekking',leaf,tileMaterials.canopy,clear(plants,.08));
    instances(green,'Bloesemclusters',leaf,tileMaterials.canopy,clear(flowers,.08));
    instances(green,'Gelaagde oeverstenen',compact,tileMaterials.bank,clear(rocks,.075));
    const flowerMaterial=botanicalMaterial(clock);
    for(const bed of beds){
      bed.items=bed.items.map((items,i)=>items.filter(o=>openRoute(o.x,o.y,o.z,.51*o.rx+.04)));
      const proxy=group(bedsGroup);
      instances(proxy,'Verre bloesemrand',leaf,tileMaterials.canopy,bed.items.flat().map(o=>({
        ...o,y:o.y+.26*o.ry,rx:o.rx*.30,ry:o.ry*.25,rz:o.rz*.28
      })));
      bed.proxy=proxy;bed.detail=null;
    }
    if(jewels.length){
      const crystal=new T.MeshStandardMaterial({color:0xdab3ff,roughness:.27,metalness:.18,emissive:0x6445a2,emissiveIntensity:.45});
      instances(green,'Kristallen langs de cascade',spike,crystal,clear(jewels,.25));
    }
    if(data.id==='waterhof'){
      const fountain=group(architecture,28,-.38,-31);
      const pool=mesh(fountain,new T.CylinderGeometry(3.55,3.8,.24,48),materials.marble,0,.24);
      pool.name='Bekken van de Lotusfontein';
      const waterDisc=mesh(fountain,new T.CylinderGeometry(3.19,3.19,.028,48),new T.MeshStandardMaterial({color:0x50cbbb,metalness:.25,roughness:.27}),0,.37);
      const ring=mesh(fountain,new T.TorusGeometry(3.33,.10,6,56),materials.lightGold,0,.39);ring.rotation.x=Math.PI/2;
      for(let j=0;j<12;j++){
        const a=j*TAU/12;
        const petal=mesh(fountain,new T.SphereGeometry(1,9,7),materials.blush,.88*Math.sin(a),1,.88*Math.cos(a),.38,.18,1.08);
        petal.rotation.y=a;petal.rotation.x=.39;
      }
      mesh(fountain,spike,materials.lampGlass,0,1.68,0,.31,.71,.31);
    }
    samples.push({sector:data.id,ms:performance.now()-started});
    world.add(root);
    const mutable=falls.map(({foam,width},i)=>time=>{
      foam.scale.x=width*(1.55+.16*Math.sin(time*1.6+i));foam.scale.y=1.2+.22*Math.sin(time*1.7+i);
    });
    function updateDetails(center,view,keep,allowAdd){
      for(const tree of trees){
        const distance=center.distanceTo(tree.center);
        const offscreen=!view.intersectsSphere(sphere.set(tree.center,tree.height*.74));
        if(!tree.detail&&treeAsset&&(allowAdd&&keep&&distance<23&&offscreen||distance<13.8)){
          tree.detail=model(treeAsset,tree.x,tree.y,tree.z,tree.height,tree.rotation);
          green.add(tree.detail);tree.proxy.visible=false;
        }else if(tree.detail&&distance>23&&(!keep||distance>27)&&offscreen){
          tree.detail.removeFromParent();tree.detail=null;tree.proxy.visible=true;
        }
      }
      for(const bed of beds){
        const distance=center.distanceTo(bed.center);
        const offscreen=!view.intersectsSphere(sphere.set(bed.center,6.6));
        if(!bed.detail&&keep&&allowAdd&&distance<19&&offscreen){
          bed.detail=group(bedsGroup);
          bed.items.forEach((items,i)=>instances(bed.detail,'Ruimtelijke bloemrand',botanicalGeometries[i],flowerMaterial,items));
          bed.proxy.visible=false;
        }else if(bed.detail&&(!keep||distance>25)&&offscreen){
          for(const batch of bed.detail.children)batch.dispose();
          bed.detail.removeFromParent();bed.detail=null;bed.proxy.visible=true;
        }
      }
    }
    return {root,updateDetails,beds,trees,
      tick(time){clock.value=time;for(const tick of mutable)tick(time);}};
  }
  const walkway=new T.Group();
  walkway.name='Marmeren terrassen en brugverbindingen 23–40';
  for(let i=2;i<routes.length;i++)floor(walkway,routes[i],i===2);
  world.add(walkway);
  const frustum=new T.Frustum(),matrix=new T.Matrix4(),sphere=new T.Sphere(new T.Vector3(),1);
  const ahead=vector(),look=vector();
  let active=0,planned=0,wanted=new Set(),lastUpdate=-Infinity;
  for(let i=1;i<design.sectors.length;i++)ready[i]=create(i);
  function show(index,next=index){
    active=index;planned=next;lastUpdate=-Infinity;
  }
  function update(time,camera,actor,target){
    if(time-lastUpdate<.17)return;
    lastUpdate=time;
    matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(matrix);
    camera.getWorldDirection(look);
    ahead.copy(actor).addScaledVector(look,9);
    if(target)ahead.lerp(target,.68);
    else ahead.lerp(actor,.26);
    wanted=new Set([active,planned].filter(i=>i>0));
    const neighbours=[...new Set([active-1,active+1,planned-1,planned+1])]
      .filter(i=>ready[i]&&!wanted.has(i)).map(i=>[i,Math.min(...ready[i].beds.map(b=>b.center.distanceTo(ahead)))])
      .sort((a,b)=>a[1]-b[1]);
    for(const [index,distance] of neighbours){
      if(wanted.size>=3||distance>23)break;
      wanted.add(index);
    }
    let available=3;
    for(const entry of ready)if(entry&&[...entry.trees,...entry.beds].some(o=>o.detail))available--;
    for(const [i,entry] of ready.entries())if(entry){
      const already=[...entry.trees,...entry.beds].some(o=>o.detail);
      entry.updateDetails(ahead,frustum,wanted.has(i),already||available>0);
      if(!already&&[...entry.trees,...entry.beds].some(o=>o.detail))available--;
    }
  }
  return {support,show,update,tick(time){for(const entry of ready)entry?.tick(time);},
    measure(){return {visible:ready.filter(Boolean).map(e=>e.root.name),resident:ready.filter(Boolean).length,
      planned:[...wanted].map(i=>design.sectors[i].id),detailResident:ready.filter(e=>e&&[...e.beds,...e.trees].some(x=>x.detail)).length,
      treeDetails:ready.reduce((n,e)=>n+(e?.trees.filter(t=>t.detail).length??0),0),
      bloomDetails:ready.reduce((n,e)=>n+(e?.beds.filter(b=>b.detail).length??0),0),
      loaded:[...samples].slice(-30),cachedModels:Number(Boolean(treeAsset))};}};
}
