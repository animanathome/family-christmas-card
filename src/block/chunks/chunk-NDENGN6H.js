// ../tmp/vc-bundle-structured-FdDpPB/EmptyBlock/hit-test.ts
function insideShape(shape, x, y) {
  if (shape.type === "ellipse") {
    const dx = (x - shape.cx) / shape.rx;
    const dy = (y - shape.cy) / shape.ry;
    return dx * dx + dy * dy <= 1;
  }
  const pts = shape.points;
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i];
    const b = pts[j];
    if (a.y > y !== b.y > y && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}
function shapeBounds(shape) {
  if (shape.type === "ellipse") {
    return { left: shape.cx - shape.rx, top: shape.cy - shape.ry, width: shape.rx * 2, height: shape.ry * 2 };
  }
  const xs = shape.points.map((p) => p.x);
  const ys = shape.points.map((p) => p.y);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  return { left, top, width: Math.max(...xs) - left, height: Math.max(...ys) - top };
}
function localPoint(point, t) {
  const f = t.frame;
  if (!f || f.dx === 0 && f.dy === 0 && f.scale === 1 && !f.flipX) return point;
  const x = f.ax + (point.x - f.ax - f.dx) / f.scale;
  return { x: f.flipX ? 2 * (f.cx ?? f.ax) - x : x, y: f.ay + (point.y - f.ay - f.dy) / f.scale };
}
var ALPHA_THRESHOLD = 40;
var GENEROUS_PAD = 8;
function pickTarget(point, targets, minSize) {
  for (const t of targets) {
    const p = localPoint(point, t);
    const lx = p.x - t.offsetX - t.def.left;
    const ly = p.y - t.offsetY - t.def.top;
    if (lx < 0 || ly < 0 || lx >= t.def.width || ly >= t.def.height) continue;
    if (t.shape) {
      if (insideShape(t.shape, p.x - t.offsetX, p.y - t.offsetY)) return t.def;
      continue;
    }
    if (!t.mask || isSolid(t.mask, lx / t.def.width, ly / t.def.height)) {
      if (t.blocker) break;
      return t.def;
    }
  }
  let best = null;
  let bestDist = Infinity;
  for (const t of targets) {
    if (!t.generous) continue;
    const s = t.frame?.scale ?? 1;
    const p = localPoint(point, t);
    const cx = t.def.left + t.offsetX + t.def.width / 2;
    const cy = t.def.top + t.offsetY + t.def.height / 2;
    const halfW = Math.max(t.def.width, minSize / s) / 2 + GENEROUS_PAD / s;
    const halfH = Math.max(t.def.height, minSize / s) / 2 + GENEROUS_PAD / s;
    const dx = p.x - cx;
    const dy = p.y - cy;
    if (Math.abs(dx) > halfW || Math.abs(dy) > halfH) continue;
    const dist = Math.hypot(dx / halfW, dy / halfH);
    if (dist < bestDist) {
      bestDist = dist;
      best = t.def;
    }
  }
  return best;
}
function isSolid(mask, u, v) {
  const cx = Math.floor(u * mask.width);
  const cy = Math.floor(v * mask.height);
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const x = cx + dx;
      const y = cy + dy;
      if (x < 0 || y < 0 || x >= mask.width || y >= mask.height) continue;
      if (mask.solid[y * mask.width + x]) return true;
    }
  }
  return false;
}
function maskFromRgba(rgba, width, height) {
  const solid = new Uint8Array(width * height);
  for (let i = 0; i < solid.length; i++) solid[i] = rgba[i * 4 + 3] > ALPHA_THRESHOLD ? 1 : 0;
  return { width, height, solid };
}
function loadAlphaMask(url, width, height) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) throw new Error("no 2d context");
        ctx.drawImage(img, 0, 0, width, height);
        resolve(maskFromRgba(ctx.getImageData(0, 0, width, height).data, width, height));
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => reject(new Error("alpha mask image failed to load"));
    img.src = url;
  });
}

export {
  insideShape,
  shapeBounds,
  pickTarget,
  isSolid,
  maskFromRgba,
  loadAlphaMask
};
