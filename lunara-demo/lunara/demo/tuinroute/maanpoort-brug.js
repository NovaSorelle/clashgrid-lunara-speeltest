import * as T from 'three';
import {LEVEL_ONE_RADIUS} from '../tread-profile.js';

const thresholdStart = 9.373;
const thresholdEnd = 11.505;
const bendStart = 12.45;

export function moonGateBridge(start, goal, forward, sill) {
  const side = new T.Vector3(-forward.z, 0, forward.x);
  const axis = (depth, x = 0) => start.clone().addScaledVector(forward, depth).addScaledVector(side, x).setY(sill);
  const end = goal.clone().setY(sill);
  const headingIn = side.clone().multiplyScalar(-.15).addScaledVector(forward, -.989).normalize();
  const corners = [
    new T.CubicBezierCurve3(axis(bendStart), axis(15.27), axis(16.42, 2.75), axis(16.0, 4.65)),
    new T.CubicBezierCurve3(axis(16.0, 4.65), axis(15.58, 6.55), axis(13.45, 8.02), axis(10.80, 8.42)),
    new T.CubicBezierCurve3(axis(10.80, 8.42), axis(8.15, 8.82), end.clone().addScaledVector(headingIn, -5.40), end),
  ];
  const turn = new T.CurvePath();
  for (const curve of corners) turn.add(curve);
  const length = turn.getLength();
  const elevation = goal.y + .004;
  const railStart = 11.62;
  const railEnd = bendStart + length - 2.16;
  const widthAt = distance => distance <= thresholdEnd ? 3.21 :
    T.MathUtils.lerp(3.21, 1.48, T.MathUtils.smoothstep(distance, thresholdEnd, bendStart + 2.2));

  // Integrate a constant grade with continuous easing into and out of the landings.
  function grade(distance) {
    const approach = 1.2;
    const easing = 3.0;
    const descent = length - approach - 1.87;
    const s = T.MathUtils.clamp(distance - bendStart - approach, 0, descent);
    const run = s < easing ? s * s / (2 * easing) : s > descent - easing ?
      descent - easing - (descent - s) ** 2 / (2 * easing) : s - easing / 2;
    return T.MathUtils.lerp(sill, elevation, run / (descent - easing));
  }
  function center(distance) {
    if (distance <= bendStart) return axis(distance);
    if (distance >= bendStart + length - 1e-8) return end.clone().setY(elevation);
    return turn.getPoint((distance - bendStart) / length).setY(grade(distance));
  }
  function section(distance) {
    const p = center(distance);
    const direction = center(Math.min(distance + .035, bendStart + length))
      .sub(center(distance - .035)).setY(0).normalize();
    const lateral = new T.Vector3(-direction.z, 0, direction.x);
    const half = widthAt(distance);
    return {p, lateral, half};
  }
  const endOfBridge = bendStart + length - 2.00;
  const intervals = Math.ceil((endOfBridge - bendStart) / .16);
  const sections = [thresholdStart, thresholdEnd, bendStart, ...Array.from({length: intervals},
    (_, i) => T.MathUtils.lerp(bendStart, endOfBridge, (i + 1) / intervals))]
    .map(distance => ({distance, ...section(distance)}));
  const lanes=8,lanesPerRow=lanes+1;
  const cross=Array.from({length:lanesPerRow},(_,i)=>T.MathUtils.lerp(-1,1,i/lanes));
  const edges=sections.map(({p,lateral,half})=>cross.map(u=>p.clone().addScaledVector(lateral,u*half)));
  // The apron meets the circular stone skirt under the lowest gold hoop.
  const seamRadius=LEVEL_ONE_RADIUS-.008;
  const endSide=new T.Vector3(-headingIn.z,0,headingIn.x);
  const {half}=sections.at(-1);
  edges.push(cross.map(u=>{
    const lateral=u*half;
    return goal.clone().addScaledVector(endSide,lateral)
      .addScaledVector(headingIn,-Math.sqrt(seamRadius**2-lateral**2)).setY(elevation);
  }));
  sections.push({distance:bendStart+length-seamRadius,half});

  // Evaluate the same two floor triangles submitted to the renderer per section.
  function triangleHeight(x, z, a, b, c) {
    const abx = b.x - a.x, abz = b.z - a.z, acx = c.x - a.x, acz = c.z - a.z;
    const determinant = abx * acz - abz * acx;
    const u = ((x - a.x) * acz - (z - a.z) * acx) / determinant;
    const v = (abx * (z - a.z) - abz * (x - a.x)) / determinant;
    if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) return null;
    return a.y + u * (b.y - a.y) + v * (c.y - a.y);
  }
  const index = new Map();
  const cell = value => Math.floor(value / 2);
  for (let i = 1; i < edges.length; i++) for(let lane=0;lane<lanes;lane++){
    const points = [edges[i-1][lane],edges[i-1][lane+1],edges[i][lane],edges[i][lane+1]];
    for (let x = cell(Math.min(...points.map(p => p.x))); x <= cell(Math.max(...points.map(p => p.x))); x++) {
      for (let z = cell(Math.min(...points.map(p => p.z))); z <= cell(Math.max(...points.map(p => p.z))); z++) {
        const key = x + ':' + z;
        if (!index.has(key)) index.set(key, []);
        index.get(key).push(points);
      }
    }
  }
  function height(x, z) {
    for (const [a, b, c, d] of index.get(cell(x) + ':' + cell(z)) ?? []) {
      const y = triangleHeight(x, z, a, b, c) ?? triangleHeight(x, z, c, b, d);
      if (y !== null) return y;
    }
    return null;
  }
  function mesh(top, rim) {
    const positions = [], uv = [], faces = [];
    const rowSize=lanesPerRow*2;
    for (const [i, vertices] of edges.entries()) {
      for (const [j, p] of [...vertices, ...vertices].entries()) {
        positions.push(p.x, p.y - (j >= lanesPerRow ? .27 : 0), p.z);
        uv.push(cross[j%lanesPerRow]*sections[i].half*.68,sections[i].distance*.68);
      }
      if (i === 0) continue;
      for(let lane=0;lane<lanes;lane++){
        const c=i*rowSize+lane,a=c-rowSize;
        faces.push(a,a+1,c,c,a+1,c+1);
      }
    }
    const topCount = faces.length;
    for (let i = 1; i < edges.length; i++) {
      const c=i*rowSize,a=c-rowSize,b=lanesPerRow;
      faces.push(a,c,a+b,c,c+b,a+b,a+lanes,a+lanes+b,c+lanes,c+lanes,a+lanes+b,c+lanes+b);
    }
    const last=(edges.length-1)*rowSize;
    for(let i=0;i<lanes;i++){
      const b=lanesPerRow,e=last+i;
      faces.push(i,i+b,i+1,i+1,i+b,i+1+b,e,e+1,e+b,e+1,e+1+b,e+b);
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geometry.setIndex(faces);
    geometry.addGroup(0, topCount, 0);
    geometry.addGroup(topCount, faces.length - topCount, 1);
    const bridge = new T.Mesh(geometry.toNonIndexed(), [top, rim]);
    bridge.geometry.computeVertexNormals();
    bridge.receiveShadow = true;
    bridge.name = 'Maanpoort · doorlopend brugdek';
    return bridge;
  }
  return {bendStart, length, center, section, railStart, railEnd, height, mesh};
}
