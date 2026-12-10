import * as T from 'three';
import {LEVEL_ONE_ENAMEL} from '../tread-profile.js';

// Baked outlines of the displayed Georgia Bold numerals. Each counter
// (e.g. the centre of 0, 6, 8 or 9) is a real opening in the casting.
export async function numeralCaster(gold) {
  const response=await fetch(new URL('cijfers.json',import.meta.url));
  if(!response.ok)throw Error('Cijferreliëf ontbreekt');
  const glyphs=await response.json();
  function inside(p,ring){
    let odd=false;
    for(let i=0,j=ring.length-1;i<ring.length;j=i++){
      const [x,y]=ring[i],[u,v]=ring[j];
      if((y>p[1])!==(v>p[1])&&p[0]<(u-x)*(p[1]-y)/(v-y)+x)odd=!odd;
    }
    return odd;
  }
  return function mount(platform,number,yaw){
    const shapes=[];
    let pen=0;
    for(const ch of String(number)){
      const contours=glyphs[ch];
      const points=ring=>ring.map(([x,y])=>new T.Vector2(pen+x,y));
      for(const outer of contours.filter(r=>!contours.some(s=>s!==r&&inside(r[0],s)))){
        const shape=new T.Shape(points(outer));
        shape.holes=contours.filter(r=>r!==outer&&inside(r[0],outer)).map(r=>new T.Path(points(r)));
        shapes.push(shape);
      }
      pen+=Math.max(...contours.flat().map(p=>p[0]))+.08;
    }
    const geo=new T.ExtrudeGeometry(shapes,{depth:.014,bevelThickness:.006,bevelSize:.009,bevelSegments:2});
    geo.center();
    const face=gold.clone();face.color.setHex(0xffcc79);
    const numeral=new T.Mesh(geo,[face,gold]);
    numeral.name='Gegoten tuinreliëf '+number;
    numeral.rotation.order='YXZ';numeral.rotation.set(-Math.PI/2,yaw,0);
    const scale=String(number).length>1?.66:.83;
    numeral.scale.setScalar(scale);numeral.position.y=LEVEL_ONE_ENAMEL+.014;
    platform.g.add(numeral);
    return face;
  };
}
