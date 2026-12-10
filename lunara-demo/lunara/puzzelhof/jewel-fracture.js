const size = 96;
const cache = new Map();

function bitmap(width, height) {
  const image = document.createElement('canvas');
  image.width = width;
  image.height = height;
  return image;
}

function clip(points, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const bisector = (bx * bx + by * by - ax * ax - ay * ay) / 2;
  const result = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    const da = a[0] * dx + a[1] * dy - bisector, db = b[0] * dx + b[1] * dy - bisector;
    if (da <= 0) result.push(a);
    if ((da <= 0) !== (db <= 0)) {
      const t = da / (da - db);
      result.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return result;
}

export function randomVfx(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// Each shard is cut from the actual jewel sprite. Before it moves, the pieces reconstruct the jewel.
export function fractureSprite(source, count) {
  if (!source.complete || !source.naturalWidth) return [];
  const key = source.src + '|' + count;
  if (cache.has(key)) return cache.get(key);
  const base = bitmap(size, size), painter = base.getContext('2d', {willReadFrequently: true});
  painter.drawImage(source, 0, 0, size, size);
  const pixels = painter.getImageData(0, 0, size, size).data;
  const random = randomVfx(0x754af3c9 + count);
  const seeds = [];
  for (let attempts = 0; attempts < 1200 && seeds.length < count; attempts++) {
    const x = Math.floor(random() * size), y = Math.floor(random() * size);
    if (pixels[(y * size + x) * 4 + 3] < 180) continue;
    if (seeds.some(([a, b]) => (x - a) ** 2 + (y - b) ** 2 < 38)) continue;
    seeds.push([x, y]);
  }
  const parts = seeds.flatMap(([x, y], index) => {
    let points = [[0, 0], [size, 0], [size, size], [0, size]];
    for (const [j, [a, b]] of seeds.entries()) if (j !== index) points = clip(points, x, y, a, b);
    if (points.length < 3) return [];
    const left = Math.floor(Math.min(...points.map(p => p[0]))), top = Math.floor(Math.min(...points.map(p => p[1])));
    const w = Math.ceil(Math.max(...points.map(p => p[0]))) - left, h = Math.ceil(Math.max(...points.map(p => p[1]))) - top;
    const image = bitmap(w, h), ctx = image.getContext('2d');
    ctx.beginPath();
    points.forEach(([a, b], i) => i ? ctx.lineTo(a - left, b - top) : ctx.moveTo(a - left, b - top));
    ctx.closePath();
    ctx.save(); ctx.clip();
    ctx.drawImage(base, -left, -top);
    ctx.globalCompositeOperation = 'source-atop';
    const bevel = ctx.createLinearGradient(0, 0, w, h);
    bevel.addColorStop(0, '#fff5f4b0');
    bevel.addColorStop(.42, '#facfff40');
    bevel.addColorStop(1, '#21074091');
    ctx.lineWidth = 2.8;
    ctx.strokeStyle = bevel;
    ctx.stroke();
    ctx.restore();
    return [{image, x: x / size - .5, y: y / size - .5, left: (left - x) / size, top: (top - y) / size, width: w / size, height: h / size}];
  });
  cache.set(key, parts);
  return parts;
}
