import * as T from 'three';
import * as legacy from './pad.js';
import {LEVEL_ONE_RADIUS, stepSurface} from '../tread-profile.js';
import {moonGateBridge} from './maanpoort-brug.js';

const response = await fetch(new URL('./site.json', import.meta.url));
if (!response.ok) throw new Error('Ruimtelijk ontwerp Tuinpoort ontbreekt');
export const site = await response.json();

// The shorter local proof uses the same southern footprint as the complete route.
export const proof=true;
const landings = [
  [0, .30, 12.15], [0, .30, 8.05], [0, 2.48, .43], [4.71, 2.70, -.32], [7.56, 3.06, -4.25],
  [7.87, 3.44, -9.32], [10.33, 3.80, -13.6], [11.02, 4.13, -17.65], [12.93, 4.19, -22.03],
  [11.08, 4.70, -26.28], [7.55, 5.25, -29.58], [3.3, 5.55, -31.37], [-1.22, 5.38, -32.74],
  [-3.11, 4.83, -37.13], [-7.51, 4.12, -38.40], [-11.48, 3.60, -36.55], [-15.49, 2.90, -37.31],
  [-18.16, 2.25, -33.63], [-17.62, 1.65, -29.35],
];
const count = proof ? 5 : landings.length;
const padLocations = landings.slice(0, count).map(p => new T.Vector3(...p));
// Puzzle IDs 20 and 21 and the approach conditions of the original gate are inherited.
export const stops=padLocations;
export const {finishSite, finishDepth, gateDistance} = legacy;

const [stepX, low, rear, half, front, high] = site.trap;
const stepCount = 14;
const stepDepth = (rear - front) / stepCount;
function stairGrade(z) {
  return T.MathUtils.lerp(low, high, T.MathUtils.clamp((rear - z) / (rear - front), 0, 1));
}
export const stairs = {
  count: stepCount,
  at(x, z) { return Math.abs(x - stepX) < half && z > front && z < rear; },
  elevation(z) {
    const step = 1 + Math.floor((rear - z) / stepDepth);
    return T.MathUtils.lerp(low, high, T.MathUtils.clamp(step / stepCount, 0, 1));
  },
};

const bypasses = new Map([
  [1, [[0, .30, 6.04], [0, 2.48, 2.37]]],
  [2, [[2.24, 2.52, .47]]],
  [4, [[7.31, 3.28, -6.68]]],
  [14, [[-9.60, 3.88, -37.75]]],
]);
const twoD = stops.map(p => p.clone().setY(0));
export const arena = !proof && document.body.hasAttribute('data-maanpoort-arena')
  ? await (await fetch(new URL('./maanpoort-plan.json', import.meta.url))).json() : null;
export const finale=Boolean(arena&&document.body.hasAttribute('data-maanpoort-finale'));
export const encounter=finale?await (await fetch(new URL('./maanpoort-encounter.json',import.meta.url))).json():null;
let approach,forward,exitCurve;
export let bridge;
const gradeAt=(t,low,high)=>T.MathUtils.lerp(low,high,T.MathUtils.smoothstep(t,0,1));
if (arena) {
  forward = new T.Vector3(-Math.sin(arena.yaw),0,-Math.cos(arena.yaw));
  const start = stops[18], end = start.clone().addScaledVector(forward,arena.approachLength);
  end.y = arena.platformY;
  stops[19] = end;
  approach = new T.CubicBezierCurve3(start, start.clone().add(new T.Vector3(.26,0,2.4)),
    end.clone().addScaledVector(forward,-2.8),end);
  if(finale){
    const sill=arena.gate.sill+end.y;
    const axis=d=>end.clone().addScaledVector(forward,d);
    bridge=moonGateBridge(end,stops[20],forward,sill);
    const straightEnd=bridge.bendStart;
    const positions=Array.from({length:51},(_,i)=>{
      const distance=straightEnd*i/50;
      return axis(distance).setY(gradeAt((distance-6.64)/2.82,end.y,sill));
    });
    const tail=Array.from({length:150},(_,i)=>bridge.center(straightEnd+bridge.length*(i+1)/150));
    tail.at(-1).copy(stops[20]);
    exitCurve=new T.CatmullRomCurve3([...positions,...tail]);
  }
}
const route = twoD.slice(0, count + Number(!proof)).map((p, index) => {
  if (index >= count || proof && index + 1 === count) return null;
  const previous = twoD[Math.max(0, index - 1)];
  const next = twoD[index + 1];
  const then = twoD[index + 2] ?? next;
  const leg = [p, ...(bypasses.get(index) ?? []).map(([x, , z]) => new T.Vector3(x, 0, z)), next];
  // The extrapolated control points give adjacent surface sections the same plan tangent.
  return new T.CatmullRomCurve3([previous, ...leg, then], false, 'centripetal');
});

function horizontal(f) {
  if (f >= count || proof && f > count - 1) return legacy.point(f).setY(0);
  const index = Math.min(Math.floor(f), count - 1);
  const curve = route[index];
  if (!curve) return twoD[index].clone();
  return curve.getPoint((1 + (f - index) * (curve.points.length - 3)) / (curve.points.length - 1));
}
function grade(f, p) {
  if (f >= count || proof && f > count - 1) return legacy.height(p.x, p.z);
  const i = Math.floor(f);
  const from = stops[i], to = stops[i + 1];
  if (i === 1) return stairGrade(p.z);
  const t = f - i, direct = from.distanceTo(to);
  const margin = Math.min(.38, 1.63 / direct);
  return T.MathUtils.lerp(from.y, to.y, T.MathUtils.smoothstep(t, margin, 1 - margin));
}
export function point(f) {
  if(f>=count-1)return stops.at(-1).clone();
  if (arena && f >= 18 && f <= 19) {
    const t=f-18, p=approach.getPoint(t);
    return p.setY(T.MathUtils.lerp(stops[18].y,stops[19].y,T.MathUtils.smoothstep(t,.18,.72)));
  }
  if(finale&&f>19&&f<20)return exitCurve.getPointAt(f-19);
  if (arena && f>19 && f<20) return stops[19].clone().lerp(stops[20],f-19);
  if (f >= count || proof && f > count - 1) return legacy.point(f);
  const p = horizontal(Math.max(0, f));
  return p.setY(grade(f, p));
}
export function tangent(f) {
  if (arena && f>=19 && f<19.13) return forward.clone();
  if (f >= count || proof && f > count - 1) return legacy.tangent(f);
  const end = proof ? count - 1 : count;
  return point(Math.min(end, f + .006)).sub(point(Math.max(0, f - .006))).normalize();
}

const corridor = Array.from({length: (count + Number(finale) - Number(proof)) * 56 + 1}, (_, n) => point(n / 56));
const cells = new Map();
const cellSize = 3;
const grid = x => Math.floor(x / cellSize);
const key = (x, z) => x + ':' + z;
for (const p of corridor) {
  const id = key(grid(p.x), grid(p.z));
  if (!cells.has(id)) cells.set(id, []);
  cells.get(id).push(p);
}
function sample(x, z) {
  let best = Infinity, at;
  const ix = grid(x), iz = grid(z);
  for (let a = ix - 1; a <= ix + 1; a++) for (let b = iz - 1; b <= iz + 1; b++) {
    for (const p of cells.get(key(a, b)) ?? []) {
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < best) { best = d; at = p; }
    }
  }
  return {distance: Math.sqrt(best), at};
}
export function nearest(x, z) {
  let best = Infinity, i = 0;
  stops.forEach((p, index) => {
    const d = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d < best) { best = d; i = index; }
  });
  return i;
}
export const clearance = (x, z) => sample(x, z).distance;
export function freeSide(x, z, width) {
  const {distance, at} = sample(x, z);
  if (at && distance < width) {
    const d = Math.max(.001, distance);
    x = at.x + (x - at.x || .001) * width / d;
    z = at.z + (z - at.z) * width / d;
  }
  return new T.Vector3(x, height(x, z), z);
}
export function height(x, z) {
  const i = nearest(x, z), p = stops[i];
  const d = Math.hypot(p.x - x, p.z - z);
  if (d <= 1.76) return p.y - .012;
  if (stairs.at(x, z)) return stairGrade(z);
  const local = sample(x, z);
  if (local.distance < 3.52) {
    return T.MathUtils.lerp(p.y - .012,local.at.y,T.MathUtils.smoothstep(d,1.76,2.24));
  }
  const region = [['plein', ...site.plein], ...site.terrassen].reduce((top, [, tx, ty, tz, rx, rz]) => {
    const radius = Math.hypot((x - tx) / rx, (z - tz) / rz);
    return radius < 1.1 ? Math.max(top, ty - T.MathUtils.smoothstep(radius, .86, 1.1) * .55) : top;
  }, -.84);
  return i >= 19 && finishDepth(p) >= -.12 ? legacy.height(x, z) : region;
}
export function ground(x, z) {
  const i = nearest(x, z), p = stops[i];
  const radius = Math.hypot(p.x - x, p.z - z);
  if (radius <= LEVEL_ONE_RADIUS) return p.y + stepSurface(radius);
  if(finale){
    const deck=connectorHeight(x,z);
    if(deck!==null)return deck;
    const delta=stops[19].clone().sub(new T.Vector3(x,0,z)).dot(forward)*-1;
    const side=Math.abs((x-stops[19].x)*forward.z-(z-stops[19].z)*forward.x);
    const start=-arena.gate.z-.38-arena.stairs.count*arena.stairs.depth;
    if(side<arena.stairs.width/2&&delta>start&&delta<start+arena.stairs.count*arena.stairs.depth)
      return stops[19].y+arena.gate.sill*(1+Math.floor((delta-start)/arena.stairs.depth))/arena.stairs.count;
    if(side<1.35&&delta>1.71&&delta<=start)return stops[19].y-.055;
  }
  if (stairs.at(x, z)) return stairs.elevation(z);
  return height(x, z) + .027;
}
export const connectorHeight=(x,z)=>bridge?.height(x,z)??null;
export function approachDepth(p){
  return (p.x-stops[19].x)*forward.x+(p.z-stops[19].z)*forward.z;
}
const legs = new Map();
export function leg(from, to) {
  if (!arena && from >= count && to >= count || proof && Math.max(from, to) >= count) return legacy.leg(from, to);
  if(finale&&from===19&&to===20)return exitCurve;
  const id = from + ':' + to;
  if (!legs.has(id)) {
    const n = Math.ceil(Math.abs(to - from) * 70);
    legs.set(id, new T.CatmullRomCurve3(Array.from({length: n + 1}, (_, i) => point(from + (to - from) * i / n))));
  }
  return legs.get(id);
}
export function ribbon(material, start, end, left, right, rise, skipStairs = false) {
  const positions = [], uv = [], indices = [];
  const samples = Math.ceil((end - start) * 72), width = 8;
  let previous, distance = 0;
  for (let i = 0; i <= samples; i++) {
    const u = start + (end - start) * i / samples, p = point(u), d = tangent(u);
    if (previous) distance += previous.distanceTo(p);
    previous = p;
    const omit = skipStairs && p.z > front - .03 && p.z < rear + .03 && u < 2.01 && u > 1;
    const flat = d.setY(0).normalize();
    for (let j = 0; j <= width; j++) {
      const side = T.MathUtils.lerp(left, right, j / width);
      const x = p.x - flat.z * side, z = p.z + flat.x * side;
      positions.push(x, (finale&&start>=19?p.y:height(x,z)) + rise, z);
      uv.push(side * .68, distance * .68);
    }
    if (i && !omit && !ribbonShouldSkipPrevious(i, u)) for (let j = 0; j < width; j++) {
      const a = i * (width + 1) + j, b = a - width - 1;
      indices.push(b, a, b + 1, a, a + 1, b + 1);
    }
  }
  function ribbonShouldSkipPrevious(i, u) {
    if (!skipStairs || u > 2.02 || u < 1) return false;
    const p = point(start + (end - start) * (i - 1) / samples);
    return p.z > front - .03 && p.z < rear + .03;
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  const road = new T.Mesh(geometry, material);
  road.receiveShadow = true;
  return road;
}
