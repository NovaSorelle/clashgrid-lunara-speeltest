import * as T from 'three';

export const jewels = [
  {id:'moon', name:'Maansikkel', color:'#eeb357', shape:'☾'},
  {id:'sapphire', name:'Saffierster', color:'#287bdf', shape:'★'},
  {id:'leaf', name:'Smaragdblad', color:'#269957', shape:'❧'},
  {id:'drop', name:'Toverdruppel', color:'#29c8d3', shape:'♦'},
  {id:'amethyst', name:'Amethist', color:'#8d40d4', shape:'⬟'},
  {id:'blossom', name:'Rozenbloesem', color:'#e4679e', shape:'✿'},
];

const gold = new T.MeshStandardMaterial({color:0xe9aa53,metalness:.78,roughness:.27});
const engraving = new T.MeshStandardMaterial({color:0xffe6a8,metalness:.64,roughness:.28});
const shapeFrom = points => new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
const radial = (count, radius) => Array.from({length:count},(_,i)=>{
  const a=Math.PI/2+i*Math.PI*2/count, r=radius(i,a);
  return [r*Math.cos(a),r*Math.sin(a)];
});

export function crescent() {
  const shape = new T.Shape();
  shape.moveTo(.45,.88);
  shape.bezierCurveTo(-.21,1.08,-.93,.62,-.91,-.08);
  shape.bezierCurveTo(-.87,-.84,-.09,-1.03,.54,-.74);
  shape.bezierCurveTo(-.08,-.71,-.43,-.28,-.35,.13);
  shape.bezierCurveTo(-.30,.48,-.01,.75,.45,.88);
  return shape;
}

function extrude(shape, material, depth=.15, bevel=.06) {
  return new T.Mesh(new T.ExtrudeGeometry(shape,{depth,bevelSize:bevel,bevelThickness:bevel,bevelSegments:3,steps:1,curveSegments:26}),material);
}

function cut(group, points, color, depth=.47, point=[0,0], crystal=false) {
  const material = new T.MeshPhysicalMaterial({
    color,metalness:.29,roughness:.18,clearcoat:1,clearcoatRoughness:.17,
    iridescence:.16,specularIntensity:.9,flatShading:true,envMapIntensity:1.55,
  });
  if(crystal){
    material.metalness=.07;material.transmission=.32;material.thickness=.34;material.ior=1.43;
    material.attenuationColor.set('#43cdda');material.attenuationDistance=.67;
  }
  const p = points.map(([x,y])=>[x,y,.04]);
  const top = points.map(([x,y])=>[point[0]+x*.57,point[1]+y*.57,depth*.76]);
  const middle=[...point,depth], back=[0,0,-.22];
  const vertices=[];
  const triangle=(a,b,c)=>vertices.push(...a,...b,...c);
  for(let i=0;i<p.length;i++){
    const j=(i+1)%p.length;
    triangle(p[i],p[j],top[i]);triangle(p[j],top[j],top[i]);
    triangle(top[i],top[j],middle);triangle(p[j],p[i],back);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.computeVertexNormals();
  const rim=extrude(shapeFrom(points),gold,.052,.045);rim.position.z=-.064;
  group.add(rim,new T.Mesh(geo,material));
}

function line(group, xy, radius=.016) {
  const curve = new T.CatmullRomCurve3(xy.map(([x,y,z=.23])=>new T.Vector3(x,y,z)));
  group.add(new T.Mesh(new T.TubeGeometry(curve,19,radius,6),engraving));
}

export function makeJewel(def) {
  const g=new T.Group();
  g.name=def.id;
  if(def.id==='moon'){
    g.add(extrude(crescent(),gold,.23,.077));
    line(g,[[-.51,.64],[-.71,.31],[-.75,-.08],[-.58,-.49],[-.24,-.67],[.13,-.73]],.028);
    for (const [x,y,s] of [[-.61,.41,.13],[-.63,-.07,.15],[-.43,-.47,.10]]){
      const stud=new T.Mesh(new T.OctahedronGeometry(s),engraving);stud.position.set(x,y,.27);g.add(stud);
    }
  }else if(def.id==='sapphire'){
    cut(g,radial(10,i=>i%2?.40:.92),def.color,.48);
  }else if(def.id==='amethyst'){
    cut(g,[[0,.96],[-.71,.37],[-.62,-.44],[0,-.92],[.62,-.44],[.71,.37]],def.color,.54);
  }else if(def.id==='drop'){
    cut(g,[[0,.98],[-.32,.56],[-.62,.08],[-.66,-.28],[-.48,-.64],[0,-.83],[.48,-.64],[.66,-.28],[.62,.08],[.32,.56]],def.color,.60,[0,-.16],true);
  }else if(def.id==='leaf'){
    cut(g,[[.68,.82],[.02,.68],[-.56,.36],[-.74,-.08],[-.65,-.48],[-.34,-.67],[.12,-.57],[.54,-.23],[.69,.29]],def.color,.36);
    line(g,[[-.83,-.83,.12],[-.43,-.44,.22],[-.06,-.02,.40],[.31,.40,.30],[.53,.61,.20]],.022);
    line(g,[[-.11,-.10,.36],[-.31,.19,.33],[-.38,.35,.20]],.016);
    line(g,[[.12,.18,.38],[.35,.14,.27],[.48,.10,.19]],.015);
  }else{
    const petal=[[0,.94],[-.29,.82],[-.38,.58],[-.23,.25],[0,.03],[.23,.25],[.38,.58],[.29,.82]];
    for(let i=0;i<5;i++){
      const leaf=new T.Group();cut(leaf,petal,def.color,.34,[0,.15]);leaf.rotation.z=i*Math.PI*2/5;g.add(leaf);
    }
    const seed=new T.Mesh(new T.IcosahedronGeometry(.25,1),gold);seed.scale.z=.66;seed.position.z=.30;g.add(seed);
  }
  g.rotation.set(-.12,-.18,.08);
  return g;
}

export function studioEnvironment(renderer) {
  const stage=new T.Scene();
  stage.background=new T.Color('#bdaac5');
  const lamp=(position,width,height,color)=>{
    const face=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({color,side:T.DoubleSide}));
    face.position.set(...position);face.lookAt(0,0,0);stage.add(face);
  };
  lamp([-3,5,4],5,3,new T.Color(0xffe6bb).multiplyScalar(5));
  lamp([3,1,2],2,5,new T.Color(0xffffff).multiplyScalar(4));
  lamp([2,4,-3],3,3,new T.Color(0xf1d3ff).multiplyScalar(4));
  const gen=new T.PMREMGenerator(renderer);
  const target=gen.fromScene(stage,.055);
  gen.dispose();
  stage.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
  return target;
}

export function jewelImages(renderer, environment) {
  const set=new T.Scene();
  set.environment=environment;
  set.add(new T.HemisphereLight(0xffe4f6,0x765799,2));
  const light=new T.DirectionalLight(0xfff0cc,3);
  light.position.set(-2,4,3);set.add(light);
  const cam=new T.OrthographicCamera(-1.20,1.20,1.20,-1.20,.1,15);
  cam.position.set(0,0,5);
  const ratio=renderer.getPixelRatio();
  renderer.setPixelRatio(1);
  renderer.setSize(144,144,false);
  const images=jewels.map(def=>{
    const model=makeJewel(def);
    set.add(model);
    renderer.render(set,cam);
    const image=renderer.domElement.toDataURL('image/png');
    set.remove(model);
    model.traverse(o=>o.geometry?.dispose());
    return image;
  });
  renderer.setPixelRatio(ratio);
  return images;
}
