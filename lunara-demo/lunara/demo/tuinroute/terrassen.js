import * as T from 'three';

const v = (x, y, z) => new T.Vector3(x, y, z);
const tau = Math.PI * 2;
const seed = n => {
  const value = Math.sin(n * 127.41 + 27.1) * 43758.5453;
  return value - Math.floor(value);
};
const material = (color, options = {}) => new T.MeshStandardMaterial({color, roughness: .75, ...options});
const vertex = new T.Object3D();

function mineral(surface, amplitude, repeat) {
  surface.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 mineralPoint;')
      .replace('#include <project_vertex>',`vec4 forming=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          forming=instanceMatrix*forming;
        #endif
        mineralPoint=(modelMatrix*forming).xyz;
        #include <project_vertex>`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 mineralPoint;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec3 stone=mineralPoint*${repeat.toFixed(2)};
        float ripple=sin(stone.x*1.41+sin(stone.y*.63+stone.z*.88)*2.1)*.52+
          sin(stone.y*4.3+stone.x*.89-stone.z*1.56)*.21+sin(dot(stone,vec3(8.7,6.6,7.3)))*.09;
        diffuseColor.rgb*=1.+ripple*${amplitude.toFixed(2)};`);
  };
  surface.customProgramCacheKey=()=>`mineral-${amplitude}-${repeat}`;
  return surface;
}

export function localFlowers() {
  const geometry = new T.IcosahedronGeometry(1, 0);
  const flowers = [0xe563a8, 0xf2a4d5, 0xa960b3].map(color => material(color, {roughness: .68}));
  function cluster(hanging) {
    const root = new T.Group();
    for (let i = 0; i < 38; i++) {
      const bud = new T.Mesh(geometry, flowers[i % 3]);
      const a = i * 2.4, r = (hanging ? .12 : .21) * (1 - seed(i) * .8);
      bud.position.set(Math.sin(a) * r, hanging ? -.64 * (i / 38) : .15 + .22 * seed(i + 1), Math.cos(a) * r);
      bud.scale.setScalar((hanging ? .064 : .105) * (.7 + seed(i + 7) * .38));
      root.add(bud);
    }
    return root;
  }
  return {pink: cluster(false), hanging: cluster(true)};
}

export async function buildTerraces(kit, layout, limit) {
  const {world, m, mesh, group, profile, hoop, tube, archBand, lantern, moonGeo, batchDetails} = kit;
  const {site, clearance, point, tangent, height, stairs, ribbon, stops} = layout;
  const root = group(world);
  root.name = 'Tuinpoort · doorlopende maantuin';
  const cobalt = material(0x244ab3, {roughness: .29, metalness: .29, emissive: 0x18257c, emissiveIntensity: .22});
  const midnight = material(0x203268, {roughness: .55});
  const ground = mineral(material(0x465831),.27,3.8);
  const basalts = [0x726070, 0x8e7882, 0x646072, 0xa18987].map(color => mineral(material(color, {flatShading: true}),.28,3.5));
  const leaf = [0x42552a, 0x6a783b, 0x293d32].map(color => material(color, {flatShading: true}));
  const bark = material(0x65443e);
  const purple = material(0x623079, {side: T.DoubleSide, roughness: .62, emissive: 0x3e1750, emissiveIntensity: .12});
  const stems = [];
  const foliage = leaf.map(() => []);
  const boulders = basalts.map(() => []);
  const obstacles = [];
  const blooms = [0x9b376c, 0xd2528d, 0xf982b5, 0xffafcc, 0xffdfde].map(color => ({items: [], material: material(color, {emissive: color, emissiveIntensity: .09})}));
  const ico = new T.IcosahedronGeometry(1, 1);
  const bud = new T.IcosahedronGeometry(1, 0);
  const box = new T.BoxGeometry(1, 1, 1);
  const marble = m.marble;
  const gilt = m.crownGold ?? m.gold;
  const paving = m.paving.clone();
  paving.side = T.DoubleSide;
  const rim = new T.MeshStandardMaterial({color: 0x87606f, roughness: .73, side: T.DoubleSide});
  const jade = mineral(material(0x566744, {side: T.FrontSide, emissive: 0x4c5534, emissiveIntensity: .18}),.25,4.2);
  const courtyardStone = marble.clone();
  courtyardStone.side = T.FrontSide;
  function reserved(x,y,z,halfWidth,halfHeight) {
    for (const p of stops) {
      if (y + halfHeight < p.y + .008 || y - halfHeight > p.y + 2.02) continue;
      if (Math.hypot(x-p.x,z-p.z) < 1.84 + halfWidth) return true;
    }
    return clearance(x,z)<.62+halfWidth && y+halfHeight>height(x,z)+.046 &&
      y-halfHeight<height(x,z)+1.08;
  }

  function instance(parent, geometry, surface, items, label) {
    if (!items.length) return;
    const node = new T.InstancedMesh(geometry, surface, items.length);
    node.name=label;
    items.forEach(({position, scale, rotation, axis}, i) => {
      vertex.position.copy(position);
      vertex.scale.copy(scale);
      if (axis) vertex.quaternion.setFromUnitVectors(v(0, 1, 0), axis);
      else vertex.rotation.set(...rotation);
      vertex.updateMatrix();
      node.setMatrixAt(i, vertex.matrix);
    });
    node.computeBoundingSphere();
    node.receiveShadow = true;
    parent.add(node);
  }
  function scatter(items, x, y, z, sx, sy, sz, n) {
    const horizontal=Math.max(sx,sz)+sy*.26;
    if(reserved(x,y,z,horizontal,sy*1.14))return;
    items.push({position: v(x, y, z), scale: v(sx, sy, sz), rotation: [seed(n) * .8, seed(n + 11) * tau, seed(n + 3) * .6]});
  }
  function branch(a, b, radius) {
    const axis = b.clone().sub(a);
    stems.push({position: a.clone().lerp(b, .5), scale: v(radius, axis.length(), radius), axis: axis.normalize()});
  }
  function disk(parent, x, y, z, rx, depth, rz, surface, sides = 48) {
    return mesh(parent, new T.CylinderGeometry(1, 1, 1, sides), surface, x, y - depth * .5, z, rx, depth, rz);
  }
  function planting(x, y, z, radius, n, density = 15) {
    for (let i = 0; i < density; i++) {
      const key = n + i * 19;
      const a = seed(key) * tau, r = radius * Math.sqrt(seed(key + 3));
      const px = x + r * Math.cos(a), pz = z + r * Math.sin(a);
      if (clearance(px, pz) < 1.65) continue;
      const w = .13 + seed(key + 1) * .17;
      scatter(foliage[i % 3], px, y + w * .56, pz, w * 1.65, w, w * 1.32, key);
      if (i % 5 !== 3) for (let k = 0; k < 3; k++) {
        scatter(blooms[(i + k) % blooms.length].items, px + .12 * Math.cos(k * 2.094), y + w * 1.65 + k * .068,
          pz + .12 * Math.sin(k * 2.094), w * .55, w * .40, w * .53, key + k);
      }
    }
  }
  function cherry(x, y, z, size, palette, key) {
    const a = v(x, y - .37, z);
    const torso = v(x + size * .078, y + size * .45, z - size * .064);
    const fork = v(x - size * .045, y + size * .65, z - size * .09);
    branch(a, torso, size * .065); branch(torso, fork, size * .052);
    const r = size * .079;
    obstacles.push({name:'Bloesemstam', min:v(x-r, y-.3, z-r), max:v(x+r*1.7,y+size*.57,z+r)});
    for (let i = 0; i < 13; i++) {
      const n = key + i * 37, angle = i * 2.4 + seed(n) * .44;
      const radius = size * (.15 + seed(n + 2) * .36);
      const start = i % 2 ? torso : fork;
      const control = v(x + Math.cos(angle) * radius * .62, y + size * (.64 + seed(n + 3) * .14), z + Math.sin(angle) * radius * .62);
      const tip = v(x + Math.cos(angle) * radius, y + size * (.71 + seed(n + 7) * .25), z + Math.sin(angle) * radius);
      branch(start, control, size * (.013 + seed(n) * .016));
      branch(control, tip, size * .013);
      for (let j = 0; j < (size > 5 ? 43 : 24); j++) {
        const index = n + j * 7.7;
        const a = seed(index) * tau, r = Math.sqrt(seed(index + 1)) * size * .22;
        const px = tip.x + r * Math.cos(a), py = tip.y + (seed(index + 7) - .55) * size * .22, pz = tip.z + r * Math.sin(a);
        const w = size * (.015 + seed(index + 15) * .016);
        const hue = (Math.floor(seed(index + 13) * 5) + palette) % 5;
        scatter(blooms[hue].items, px, py, pz, w * 1.5, w * .72, w * 1.24, index);
      }
    }
    for (let i = 0; i < 5; i++) {
      const a = i * tau / 5 + .2;
      branch(v(x + Math.cos(a) * size * .19, y - .11, z + Math.sin(a) * size * .17),
        v(x, y + size * .13, z), size * .035);
    }
    planting(x, y, z, .92 + size * .06, key + 2, 23);
  }

  function canopy(parent, radius, cupola, top) {
    const contour = Array.from({length: 25}, (_, j) => {
      const u = j / 24 * Math.PI * .5;
      return new T.Vector2(radius * Math.cos(u) * (1 + Math.sin(u) * .092), cupola * Math.sin(u));
    });
    mesh(parent, new T.LatheGeometry(contour, 56), cobalt, 0, top, 0);
    for (let i = 0; i < 14; i++) {
      const a = i * tau / 14;
      const line = contour.filter((_, n) => n % 2 === 0)
        .map(p => [p.x * Math.cos(a) * 1.009, p.y + top + .027, p.x * Math.sin(a) * 1.009]);
      tube(parent, line, radius * .013, gilt);
      const gem = mesh(parent, kit.gemGeo, m.amethyst, radius * Math.cos(a), top + .18, radius * Math.sin(a), .096, .20, .09);
      gem.rotation.y = -a;
    }
    const neck = top + cupola;
    profile(parent, [[0, neck - .07], [.30, neck - .07], [.26, neck + .1],
      [.115, neck + .22], [.165, neck + .34], [.055, neck + .56], [0, neck + .69]], gilt);
    mesh(parent, moonGeo, m.lightGold, 0, neck + .70, 0, .38, .38, .15);
  }

  function silk(parent, x, z, width, tall, lean) {
    const positions = [], uvs = [], indices = [];
    for (let iy = 0; iy <= 12; iy++) for (let ix = 0; ix <= 14; ix++) {
      const u = ix / 14, t = iy / 12;
      const curve = Math.sin(t * Math.PI * .82) * lean;
      const crease = Math.sin(u * Math.PI * 8 + t * .6) * (.048 + .043 * t);
      positions.push(x + (u - .5) * width * (1 - .42 * Math.sin(t * Math.PI)) + curve,
        tall * (1 - t) + .3 + (1 - Math.abs(u - .5) * 2) * (.07 - t * .21), z + crease);
      uvs.push(u, t);
      if (iy && ix) {
        const p = iy * 15 + ix;
        indices.push(p - 16, p - 15, p, p - 16, p, p - 1);
      }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices); geometry.computeVertexNormals();
    mesh(parent, geometry, purple);
    const k = x - width * .33;
    tube(parent, [[x - width / 2, tall + .3, z], [k + lean * .55, tall * .58 + .28, z + .04],
      [k + lean * .87, tall * .3 + .24, z + .02], [x - width * .38 + lean * .51, .28, z]], .020, gilt);
  }

  function palace(name, x, y, z, radius, tall, cupola, yaw) {
    const hall = group(root, x, y, z);
    hall.name = name;
    hall.rotation.y = yaw;
    disk(hall, 0, .026, 0, radius * 1.17, .24, radius * 1.17, marble, 24);
    hoop(hall, radius * 1.13, .042, gilt, .027);
    if (!cupola) {
      // Separate colonnades and garden rooms keep the silhouette different from the domes.
      for (let i = -2; i < 2; i++) {
        const arch = group(hall, i * .85 + .43, .14, -.44);
        const h = tall * (i === -1 || i === 0 ? 1 : .86);
        for (const side of [-1, 1]) {
          profile(arch, [[.15, 0], [.145, .10], [.095, .23], [.083, h - .57], [.134, h - .52]], marble, side * .425);
          hoop(arch, .131, h - .53, gilt, .023, side * .425);
        }
        archBand(arch, .36, .51, .26, h - .54, marble, .012);
        archBand(arch, .39, .419, .282, h - .54, gilt, .003);
      }
      mesh(hall, box, midnight, 0, tall + .03, -.40, radius * 1.83, .20, .77);
      mesh(hall, box, gilt, 0, tall + .15, -.40, radius * 1.88, .056, .85);
      silk(hall, -radius * .67, -.23, .42, tall * .72, -.11);
      silk(hall, radius * .67, -.23, .42, tall * .72, .11);
      return;
    }
    const sides = 8, span = radius * Math.sin(Math.PI / sides), setback = radius * Math.cos(Math.PI / sides);
    for (let i = 0; i < sides; i++) {
      const a = (i + .5) * tau / sides;
      const px = radius * Math.sin(a), pz = radius * Math.cos(a);
      const r = .14 + radius * .022;
      const worldX = x + px * Math.cos(yaw) + pz * Math.sin(yaw);
      const worldZ = z + pz * Math.cos(yaw) - px * Math.sin(yaw);
      obstacles.push({name:name+' · zuil', min:v(worldX-r*1.50,y,worldZ-r*1.50),
        max:v(worldX+r*1.50,y+tall-.65,worldZ+r*1.50)});
      profile(hall, [[0, 0], [r * 1.55, 0], [r * 1.55, .082], [r * 1.26, .15], [r, .21],
        [r * .80, tall - .81], [r * 1.14, tall - .72], [r * 1.56, tall - .67], [0, tall - .67]], marble, px, 0, pz);
      for (const [rise, scale] of [[.155, 1.36], [tall - .79, 1.16], [tall - .65, 1.51]]) hoop(hall, r * scale, rise, gilt, .027, px, pz);
      const bay = group(hall);
      bay.rotation.y = i * tau / sides;
      const arch = group(bay, 0, 0, setback);
      archBand(arch, span * .80, span * 1.015, .27, tall - .69, marble, .014);
      archBand(arch, span * .867, span * .91, .31, tall - .69, gilt, .003);
      if (i % 3 === 0) {
        silk(bay, -span * .66, setback - .10, span * .57, tall - .77, -.16);
        silk(bay, span * .66, setback - .10, span * .57, tall - .77, .16);
        lantern(bay, 0, .82, setback * .79, .84, m);
      }
    }
    disk(hall, 0, tall + .065, 0, radius * 1.048, .25, radius * 1.048, marble);
    hoop(hall, radius * 1.04, tall + .05, gilt, .04);
    hoop(hall, radius * 1.06, tall - .141, gilt, .025);
    canopy(hall, radius * .985, cupola, tall + .06);
    disk(hall, 0, .063, 0, .67, .17, .67, midnight);
    lantern(hall, 0, tall - .45, 0, 1.4, m);
  }

  const active = z => limit >= 19 || z > -11;
  const farGround = disk(root, -4, -.66, -17, 61, 1.05, 57, ground, 72);
  farGround.receiveShadow = true;
  for (const [index, [name, x, y, z, rx, rz]] of [['Bloesemvoorhof', ...site.plein], ...site.terrassen].entries()) {
    if (!active(z)) continue;
    const sector = group(root, x, y, z);
    sector.name = name;
    const depth = Math.max(.96, y + .5);
    const segments = 94;
    const rimline = [];
    for (let i = 0; i <= segments; i++) {
      const a = i / segments * tau;
      const waviness = 1 + (!index ? 0 : .057 * Math.sin(a * 7 + index));
      const px = rx * Math.cos(a) * waviness, pz = rz * Math.sin(a) * waviness;
      const clear = clearance(x + px, z + pz);
      const lip = Math.min(-.039, height(x + px, z + pz) - y - .032);
      rimline.push([px, lip - .19, pz]);
      if (clear > 2.55 && i % 2 === 0) {
        scatter(boulders[(i + index) % 4], x + px, y + lip - depth * .51, z + pz,
          .74 + seed(i + index) * .40, .65 + Math.min(depth * .45, 1.66), .8 + seed(i + 8) * .4, i + index * 8);
        if (clear > 2.05) planting(x + .96 * px, y + lip, z + .96 * pz, .54, index * 141 + i, 12);
      }
    }
    const geom = new T.BufferGeometry();
    // Tessellate inner rings so the natural terraces can never cut through the walk.
    const topVertices = [], topIndex = [], topUV = [], topNormals = [];
    const rings = 30;
    for (let i = 0; i <= rings; i++) for (let j = 0; j <= segments; j++) {
      const [px, , pz] = rimline[j];
      const lx = px * i / rings, lz = pz * i / rings;
      const gap = clearance(x + lx, z + lz);
      const clearanceDepth=T.MathUtils.lerp(.46,.13,T.MathUtils.smoothstep(gap,.65,2.60));
      const inset = Math.min(-.065, height(x + lx, z + lz) - y - clearanceDepth);
      const ly = T.MathUtils.lerp(inset,-.062,T.MathUtils.smoothstep(gap,2.54,3.55));
      topVertices.push(lx, ly, lz);
      topUV.push(lx * .52, lz * .52);
      topNormals.push(0, 1, 0);
      if (i && j) {
        const n = i * (segments + 1) + j, b = n - segments - 1;
        topIndex.push(b - 1, b, n, b - 1, n, n - 1);
      }
    }
    geom.setAttribute('position', new T.Float32BufferAttribute(topVertices, 3));
    geom.setAttribute('uv', new T.Float32BufferAttribute(topUV, 2));
    geom.setAttribute('normal', new T.Float32BufferAttribute(topNormals, 3));
    geom.setIndex(topIndex);
    mesh(sector, geom, index ? jade : courtyardStone).name = name + ' · bovenzijde';
    const wall = [], wallIndex = [];
    rimline.forEach(([px, ly, pz], j) => {
      wall.push(px, ly + .15, pz, px * .86, -depth, pz * .86);
      if (j) {
        const a = j * 2;
        wallIndex.push(a - 2, a - 1, a, a, a - 1, a + 1);
      }
    });
    const stone = new T.BufferGeometry();
    stone.setAttribute('position', new T.Float32BufferAttribute(wall, 3));
    stone.setIndex(wallIndex); stone.computeVertexNormals();
    mesh(sector, stone, rim);
    if (!index) {
      // Gold compass and radial seams sit underneath the unchanged playable ring.
      for (const r of [2.83, 3.64, 4.12]) hoop(sector, r, -.039, gilt, .018);
      for (let j = 0; j < 20; j++) {
        const a = j * tau / 20;
        tube(sector, [[2.88 * Math.cos(a), -.035, 2.88 * Math.sin(a)], [3.62 * Math.cos(a + .03), -.035, 3.62 * Math.sin(a + .03)]], .013, gilt);
      }
    }
  }

  for (const record of site.gebouwen) if (active(record[3])) palace(...record);
  site.bomen.forEach(([x, y, z, size, palette], index) => {
    if (active(z)) cherry(x, y, z, size, palette, index * 641 + 5);
  });

  const [sx, low, rear, half, front, high] = site.trap;
  const treads=marble.clone();
  treads.name='Tuintrap · marmeren treden';
  const nosing=gilt.clone();
  nosing.name='Tuintrap · vergulde wel';
  for (let i = 0; i < stairs.count; i++) {
    const depth = (rear - front) / stairs.count;
    const top = stairs.elevation(rear - depth * (i + .5));
    const z = rear - depth * (i + .5);
    mesh(root, box, treads, sx, (low + top) / 2 - .09, z, half * 2, top - low + .18, depth + .002).receiveShadow = true;
    mesh(root, box, nosing, sx, top - .015, z + depth * .499, half * 2, .025, .014);
    for (const side of [-1, 1]) {
      mesh(root, box, marble, sx + side * (half + .145), top + .115, z, .27, .32, depth + .009);
      if (i % 5 === 0) lantern(root, sx + side * (half + .145), top + .27, z, .88, m);
    }
  }
  for(const [z,y] of [[rear+.23,low],[front-.23,high]]){
    const bridge=mesh(root,box,treads,sx,y-.091,z,2.57,.23,.47);
    bridge.name='Tuintrap · aansluiting op route';
    bridge.receiveShadow=true;
  }

  const walkway = group(root);
  walkway.name = 'Klimroute · dragende fundering en ingelegd marmer';
  const end = limit === 19 ? 19 : limit - 1;
  for (const [left, right, rise, surface] of [[-1.28, 1.28, .027, paving], [-1.25, -1.11, .034, purple],
    [1.11, 1.25, .034, purple], [-1.26, -1.235, .043, gilt], [1.235, 1.26, .043, gilt]]) {
    walkway.add(ribbon(surface, 0, end, left, right, rise, true));
  }
  const footings = ribbon(rim, 1.96, end, -1.37, 1.37, -.18, true);
  footings.position.y = -.015; walkway.add(footings);
  for (const side of [-1, 1]) {
    const bank = [], index = [], uv = [];
    for (let i = 0; i <= (end-2)*40; i++) {
      const f = 2 + i/40, p = point(f), d = tangent(f).setY(0).normalize();
      const x = p.x - d.z * 1.28 * side, z = p.z + d.x * 1.28 * side;
      const y = height(x, z);
      const wallDepth = 1.25 + .22 * Math.sin(i*.041);
      bank.push(x,y+.008,z, x,y-.21,z, x-d.z*.23*side,Math.max(-.55,y-wallDepth),z+d.x*.23*side);
      uv.push(f*4,1,f*4,.84,f*4,0);
      if(i)for(let band=0;band<2;band++){
        const n=i*3+band;
        index.push(n-3,n-2,n,n,n-2,n+1);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(bank,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setIndex(index);geo.computeVertexNormals();
    mesh(walkway,geo,rim).name='Keermuur langs de klimroute';
    const ledge=ribbon(marble,2,end,side>0?1.26:-1.32,side>0?1.32:-1.26,-.048);
    walkway.add(ledge);
  }
  for (let i = 0; i < end; i++) {
    const side = i < 2 ? 0 : i % 5 < 3 ? 1 : -1;
    if (!side) continue;
    const rail = [];
    for (let j = 0; j <= 12; j++) {
      const u = i + .18 + .65 * j / 12, p = point(u), d = tangent(u);
      const x = p.x - d.z * 1.52 * side, z = p.z + d.x * 1.52 * side;
      if (stops.some(stop => Math.hypot(stop.x - x, stop.z - z) < 1.84)) continue;
      const y = height(x, z);
      rail.push([x, y + .45, z]);
      if (j % 2 === 0) profile(walkway, [[.10, 0], [.11, .046], [.058, .15], [.046, .25], [.08, .35], [.10, .41]], marble, x, y, z);
      if (j === 6 && i % 2) lantern(walkway, x, y + .43, z, .72, m);
    }
    if (rail.length >= 2) {
      tube(walkway, rail, .078, marble);
      tube(walkway, rail.map(([x, y, z]) => [x, y + .043, z]), .025, gilt);
    }
  }
  stops.slice(0, limit).forEach(({x, y, z}, index) => {
    const apron=disk(root, x, y -.028, z, 1.77, .31, 1.77, paving, 48);
    apron.receiveShadow=true;apron.name='Marmeren fundering '+(index+1);
    const d = tangent(index);
    if (index > 2) for (const side of [-1, 1]) {
      const f = index === 18 ? 1.22 : .64 + seed(index) * .30;
      const offset=2.19+f*.42;
      const px = x - d.z * offset * side, pz = z + d.x * offset * side;
      if (clearance(px, pz) < 2.12 || reserved(px,y+.22,pz,f*.48,.6)) continue;
      if ((index + side) % 4 === 0 || index === 18) kit.crystal(root, px, y + .06, pz, f, m);
      else planting(px, y -.04, pz, .64, index * 17 + side, 26);
    }
  });

  const time = {value: 0};
  function breeze(surface, amount) {
    surface.onBeforeCompile=shader=>{
      shader.uniforms.gardenTime=time;
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nuniform float gardenTime;')
        .replace('#include <project_vertex>',`
          #ifdef USE_INSTANCING
            vec3 tip=instanceMatrix[3].xyz;
            transformed.x+=sin(gardenTime*.86+dot(tip.xz,vec2(.57,.39)))*
              ${amount.toFixed(3)}*(.6+.4*sin(tip.y*.73))*max(0.,position.y+.84);
          #endif
          #include <project_vertex>`);
    };
    surface.customProgramCacheKey=()=>`breeze-${amount}`;
  }
  function waterMaterial(falling) {
    return new T.ShaderMaterial({
      uniforms: {time, falling: {value: falling}, brine: {value: new T.Color(falling ? 0x43b5bc : 0x226c77)}},
      side: T.DoubleSide,
      vertexShader: `varying vec2 tex; varying float depth;
        void main(){tex=uv;vec4 view=modelViewMatrix*vec4(position,1.);depth=-view.z;gl_Position=projectionMatrix*view;}`,
      fragmentShader: `varying vec2 tex; varying float depth; uniform float time;uniform bool falling;uniform vec3 brine;
        void main(){
          float p=falling?tex.x:tex.y;float q=falling?tex.y:tex.x;
          float rip=pow(.5+.5*sin(p*81.+sin(q*18.+time*1.1)*.92+time*(falling?4.:1.65)),7.);
          float wave=.5+.5*sin(p*24.1+q*7.9+time*1.96);
          float foam=falling?pow(1.-tex.y,8.)*.69:pow(max(0.,1.-abs(tex.x-.50)*2.),6.)*.11;
          vec3 tone=brine*(.62+wave*.38)+vec3(.39,.65,.68)*(rip*.35+foam);
          gl_FragColor=vec4(mix(tone,vec3(.23,.24,.34),smoothstep(20.,95.,depth)),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
  }
  const still = waterMaterial(false), stream = waterMaterial(true);
  for (const [x, y, z, rx, rz] of site.water) {
    if (!active(z)) continue;
    const geo = new T.CircleGeometry(1, 64).rotateX(-Math.PI / 2);
    mesh(root, geo, still, x, y, z, rx, 1, rz);
    for (let i = 0; i < 38; i++) {
      const a = i * tau / 38, n = i + x * 39;
      const px = x + Math.cos(a) * rx, pz = z + Math.sin(a) * rz;
      if (clearance(px, pz) < 1.75) continue;
      scatter(boulders[i % 4], px, y - .06, pz, .3 + seed(n) * .68, .25 + seed(n + 2) * .56, .57 + seed(n + 6) * .29, n);
      if (i % 3 === 0) planting(px, y, pz, .47, n);
    }
  }
  const spring = group(root,10.1,3.16,.55);
  spring.name='Maanschaal boven de entreeval';
  disk(spring,0,-.045,0,2.52,.40,1.94,marble);
  for(const [radius,y] of [[2.48,.016],[2.43,.11],[2.31,.064]]){
    const ring=hoop(spring,radius,y,m.lightGold,.025);
    ring.scale.y=.76;
  }
  profile(spring,[[.68,0],[.70,.10],[.58,.23],[.28,.31],[.24,.69],[.43,.81],[.80,.93],[.90,1.07],[.83,1.12]],marble);
  for(const [radius,y] of [[.72,.12],[.45,.82],[.88,1.08]])hoop(spring,radius,y,gilt,.031);
  mesh(spring,new T.CircleGeometry(.84,42).rotateX(-Math.PI/2),still,0,1.092,0);
  const brass=mesh(spring,moonGeo,gilt,0,1.50,0,.60,.63,.24);
  brass.rotation.y=-.23;
  for(const [px,pz] of [[-1.6,.84],[1.4,-1.05],[-1.42,-.96]]){
    lantern(spring,px,.10,pz,.74,m);
  }
  for(let i=0;i<4;i++){
    const a=1.5+i*1.08;
    planting(10.1+Math.cos(a)*2.65,3.13,.55+Math.sin(a)*1.99,.64,987+i*37,24);
  }
  for (const [x, top, z, width, bottom, yaw] of site.vallen) {
    if (!active(z)) continue;
    const falling = mesh(root, new T.PlaneGeometry(width, top - bottom, 1, 1), stream,
      x, (top + bottom) * .5, z);
    falling.rotation.y = yaw;
    const rockZ = z - .36;
    for (let j = 0; j < 8; j++) for (const side of [-1, 1]) {
      const key = x * 9 + j * 8 + side;
      scatter(boulders[j % 4], x + side * (width * .53 + seed(key) * .5), bottom + .39 + (top - bottom) * j / 9,
        rockZ + seed(key) * .35, .58, .62, .68, key);
    }
  }
  const gateBridge = document.body.hasAttribute('data-maanpoort-afwerking') ? layout.bridge : null;
  const gateRail = gateBridge ? Array.from({length: Math.ceil((gateBridge.railEnd - gateBridge.railStart) / .20) + 1},
    (_, i) => gateBridge.section(Math.min(gateBridge.railEnd, gateBridge.railStart + i * .20))) : [];
  for (let i = 0; i < 155; i++) {
    const a = i * tau / 155, r = 28 + (seed(i * 3) * 17);
    const x = -2 + r * Math.cos(a), z = -17 + r * Math.sin(a);
    if (clearance(x, z) < 3.5) continue;
    const y = .4 + seed(i * 5) * 3.5;
    const width = 2.9 + seed(i) * 2.2, depth = 3.2;
    const edgeDistance = gateRail.reduce((distance, {p, half}) =>
      Math.min(distance, Math.hypot(x - p.x, z - p.z) - half - .32), Infinity);
    // Keep the large garden rocks behind the physical railing, including the rotated tips.
    const rockScale = T.MathUtils.clamp(edgeDistance / Math.hypot(width, depth), 0, 1);
    if (rockScale >= .28) scatter(boulders[i % 4], x, y * .3, z, width * rockScale,
      (y + 1.4) * Math.max(.60, rockScale), depth * rockScale, i);
    foliage[i%3].push({position:v(x,y+1.2,z),scale:v(.7+seed(i)*.8,2.3+seed(i)*2.4,.82),
      rotation:[(seed(i+2)-.5)*.24,seed(i+4)*tau,(seed(i+6)-.5)*.23]});
  }

  batchDetails(root, true, true);
  instance(root, new T.CylinderGeometry(.56, 1, 1, 8), bark, stems,'Bloesemhout');
  foliage.forEach((items, i) => {
    breeze(leaf[i],.039);
    instance(root, ico, leaf[i], items,'Bladstructuur');
  });
  boulders.forEach((items, i) => instance(root, ico, basalts[i], items,'Rotsformatie'));
  blooms.forEach(({items, material}) => {
    breeze(material,.17);
    instance(root, bud, material, items,'Bloesem');
  });

  const {landscapeLayers} = await import('./horizon-terrassen.js');
  await landscapeLayers(world);
  return {obstacles, update(seconds) { time.value = seconds; }};
}
