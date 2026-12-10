import * as T from 'three';

export function smoothLeg(curve){
  const start=curve.getPoint(0),finish=curve.getPoint(1),line=new T.Vector3();
  const points=Array.from({length:41},(_,i)=>{
    const u=i/40,point=curve.getPointAt(u);
    line.copy(start).lerp(finish,u).sub(point);line.y=0;
    const weight=T.MathUtils.smootherstep(u,.13,.43)*(1-T.MathUtils.smootherstep(u,.57,.87));
    // Stay on the existing marble while easing the widest part of the bend.
    return point.add(line.clampLength(0,.35).multiplyScalar(weight));
  });
  return new T.CatmullRomCurve3(points,false,'centripetal');
}
