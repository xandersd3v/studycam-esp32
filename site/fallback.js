/* Canvas 2D software renderer for the StudyCam viewer, no GPU required. */
window.studySoftwareRenderer = function studySoftwareRenderer(canvas) {
  'use strict';
  // Orthographic fallback for the three StudyCam assemblies. Use a depth buffer so
  // even intersecting wires and long, thin PCB faces are sorted at every pixel.
  const T = window.THREE,
    ctx = canvas.getContext('2d', { alpha: true });
  const vp = new T.Matrix4(),
    mvp = new T.Matrix4(),
    normals = new T.Matrix3();
  const eye = new T.Vector3(),
    centre = new T.Vector3(),
    half = new T.Vector3();
  const key = new T.Vector3(-40, -42, 85).normalize(),
    fill = new T.Vector3(30, 60, 24).normalize();
  const rim = new T.Vector3(12, -25, -32).normalize();
  let ratio = 1,
    width = 0,
    height = 0,
    frame,
    depth,
    pixels,
    disposed = false;
  let textures = new WeakMap(),
    palettes = new WeakMap();
  let projected = new Float32Array(0);
  const shadows = [],
    opaque = [],
    decals = [];
  const littleEndian = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;
  function pack(r, g, b, a = 255) {
    return littleEndian ? (a << 24) | (b << 16) | (g << 8) | r : (r << 24) | (g << 16) | (b << 8) | a;
  }
  const clamp = (value) => Math.max(0, Math.min(255, Math.round(value)));
  function setSize(w, h, updateStyle = true) {
    if (disposed) return;
    // Supersample small panels, but keep two full-size buffers below 14 MB in total.
    const scale = Math.min(Math.max(1.5, ratio), 2, Math.sqrt(1700000 / Math.max(1, w * h)));
    const nextW = Math.max(1, Math.round(w * scale)),
      nextH = Math.max(1, Math.round(h * scale));
    if (updateStyle) {
      canvas.style.width = w + 'px';
      canvas.style.height = h + 'px';
    }
    if (width === nextW && height === nextH) return;
    width = canvas.width = nextW;
    height = canvas.height = nextH;
    frame = ctx.createImageData(width, height);
    pixels = new Uint32Array(frame.data.buffer);
    depth = new Float32Array(pixels.length);
  }
  function shades(material) {
    let palette = palettes.get(material);
    if (!palette) {
      const color = material.color.getHex(T.SRGBColorSpace),
        r = color >> 16,
        g = (color >> 8) & 255,
        b = color & 255;
      palette = new Uint32Array(256);
      for (let i = 0; i < 256; i++) {
        const light = i / 160,
          spec = Math.max(0, i - 166) * 0.52;
        palette[i] = pack(clamp(r * light + spec), clamp(g * light + spec), clamp(b * light + spec * 1.06));
      }
      palettes.set(material, palette);
    }
    return palette;
  }
  function sampleMap(map, matrix, geometry) {
    const image = map.image;
    if (!image || !image.width || !image.height) return null;
    // The maps are canvases drawn by scene.js. Build a few cheap mip levels once
    // and reuse them during orbit. No external image loads or WebGL calls.
    let entry = textures.get(map);
    if (!entry || entry.version !== map.version) {
      entry = { version: map.version, levels: new Map() };
      textures.set(map, entry);
    }
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const bounds = geometry.boundingBox;
    const spanX = Math.hypot(matrix[0] * width, matrix[1] * height) * (bounds.max.x - bounds.min.x) * 0.5;
    const spanY = Math.hypot(matrix[4] * width, matrix[5] * height) * (bounds.max.y - bounds.min.y) * 0.5;
    const desired = Math.max(32, spanX, (spanY * image.width) / image.height);
    let level = 0;
    while (level < 4 && image.width / (2 << level) > desired) level++;
    if (entry.levels.has(level)) return entry.levels.get(level);
    const temp = document.createElement('canvas');
    const w = (temp.width = Math.max(1, image.width >> level)),
      h = (temp.height = Math.max(1, image.height >> level));
    const g = temp.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high';
    g.drawImage(image, 0, 0, w, h);
    const surface = { data: g.getImageData(0, 0, w, h).data, w, h };
    entry.levels.set(level, surface);
    return surface;
  }
  function blend(index, data, source, opacity) {
    const alpha = (opacity * data[source + 3]) / 255;
    if (alpha <= 0.02) return;
    if (alpha > 0.996) {
      pixels[index] = pack(data[source], data[source + 1], data[source + 2]);
      return;
    }
    const dst = frame.data,
      i = index * 4,
      old = (dst[i + 3] / 255) * (1 - alpha),
      out = alpha + old;
    for (let ch = 0; ch < 3; ch++) dst[i + ch] = (data[source + ch] * alpha + dst[i + ch] * old) / out;
    dst[i + 3] = out * 255;
  }
  // Scan conversion uses pixel centres. Within an orthographic triangle all
  // attributes, including UV coordinates and depth, are affine in x and y.
  function triangle(a, b, c, palette, map, material) {
    const p = projected;
    let ax = p[a],
      ay = p[a + 1],
      bx = p[b],
      by = p[b + 1],
      cx = p[c],
      cy = p[c + 1];
    let det = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (
      Math.abs(det) < 0.00001 ||
      (material.side === T.FrontSide && det > 0) ||
      (material.side === T.BackSide && det < 0)
    )
      return;
    if (
      Math.max(ax, bx, cx) < 0.5 ||
      Math.min(ax, bx, cx) >= width ||
      Math.max(ay, by, cy) < 0.5 ||
      Math.min(ay, by, cy) >= height
    )
      return;
    if (ay > by) {
      let t = a;
      a = b;
      b = t;
      t = ay;
      ay = by;
      by = t;
      t = ax;
      ax = bx;
      bx = t;
      det = -det;
    }
    if (by > cy) {
      let t = b;
      b = c;
      c = t;
      t = by;
      by = cy;
      cy = t;
      t = bx;
      bx = cx;
      cx = t;
      det = -det;
    }
    if (ay > by) {
      let t = a;
      a = b;
      b = t;
      t = ay;
      ay = by;
      by = t;
      t = ax;
      ax = bx;
      bx = t;
      det = -det;
    }
    const top = Math.max(0, Math.ceil(ay - 0.5)),
      bottom = Math.min(height, Math.ceil(cy - 0.5));
    if (top >= bottom) return;
    const upper = by === ay ? 0 : (bx - ax) / (by - ay),
      lower = cy === by ? 0 : (cx - bx) / (cy - by),
      edge = (cx - ax) / (cy - ay);
    const dx1 = (cy - ay) / det,
      dx2 = (ay - by) / det,
      dy1 = (ax - cx) / det,
      dy2 = (bx - ax) / det;
    const az = p[a + 2],
      bz = p[b + 2] - az,
      cz = p[c + 2] - az,
      zx = dx1 * bz + dx2 * cz,
      zy = dy1 * bz + dy2 * cz;
    const au = p[a + 3],
      bu = p[b + 3] - au,
      cu = p[c + 3] - au,
      ux = dx1 * bu + dx2 * cu,
      uy = dy1 * bu + dy2 * cu;
    const av = p[a + 4],
      bv = p[b + 4] - av,
      cv = p[c + 4] - av,
      vx = dx1 * bv + dx2 * cv,
      vy = dy1 * bv + dy2 * cv;
    for (let y = top; y < bottom; y++) {
      const dy = y + 0.5 - ay;
      const longX = ax + dy * edge,
        shortX = y + 0.5 < by ? ax + dy * upper : bx + (y + 0.5 - by) * lower;
      const left = Math.max(0, Math.ceil(Math.min(longX, shortX) - 0.5));
      const right = Math.min(width, Math.ceil(Math.max(longX, shortX) - 0.5));
      if (right <= left) continue;
      const dx = left + 0.5 - ax;
      let z = az + zx * dx + zy * dy,
        u = au + ux * dx + uy * dy,
        v = av + vx * dx + vy * dy;
      let index = y * width + left;
      if (!map) {
        for (let x = left; x < right; x++, index++, z += zx, u += ux) {
          if (z >= depth[index] || z < -1 || z > 1) continue;
          depth[index] = z;
          pixels[index] = palette[u | 0];
        }
      } else {
        for (let x = left; x < right; x++, index++, z += zx, u += ux, v += vx) {
          if (z > depth[index] + 1e-7 || z < -1 || z > 1) continue;
          const ix = Math.max(0, Math.min(map.w - 1, u | 0)),
            iy = Math.max(0, Math.min(map.h - 1, v | 0));
          blend(index, map.data, (iy * map.w + ix) * 4, material.opacity);
        }
      }
    }
  }
  function raster(mesh) {
    const geo = mesh.geometry,
      mat = mesh.material;
    const { position, normal, uv } = geo.attributes;
    if (!position || !mat.visible || mat.opacity <= 0) return;
    const indices = geo.index?.array,
      start = geo.drawRange.start;
    const end = Math.min(indices ? indices.length : position.count, start + geo.drawRange.count);
    if (end <= start) return;
    const m = mvp.multiplyMatrices(vp, mesh.matrixWorld).elements;
    const n = normals.getNormalMatrix(mesh.matrixWorld).elements;
    const map = mat.map && uv ? sampleMap(mat.map, m, geo) : null,
      palette = map ? null : shades(mat);
    const metal = mat.metalness || 0;
    if (projected.length < position.count * 5) projected = new Float32Array(position.count * 5);
    const p = projected,
      pos = position.array,
      nor = normal?.array,
      tex = uv?.array;
    for (let i = 0, j = 0, k = 0; i < position.count; i++, j += 3, k += 5) {
      const x = pos[j],
        y = pos[j + 1],
        z = pos[j + 2];
      p[k] = (1 + m[0] * x + m[4] * y + m[8] * z + m[12]) * width * 0.5;
      p[k + 1] = (1 - m[1] * x - m[5] * y - m[9] * z - m[13]) * height * 0.5;
      p[k + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
      if (map) {
        p[k + 3] = tex[i * 2] * map.w;
        p[k + 4] = (mat.map.flipY ? 1 - tex[i * 2 + 1] : tex[i * 2 + 1]) * map.h;
      } else if (nor) {
        const nx = nor[j],
          ny = nor[j + 1],
          nz = nor[j + 2];
        const a = n[0] * nx + n[3] * ny + n[6] * nz,
          b = n[1] * nx + n[4] * ny + n[7] * nz,
          c = n[2] * nx + n[5] * ny + n[8] * nz;
        const len = 1 / Math.sqrt(a * a + b * b + c * c || 1);
        const main = Math.max(0, a * key.x + b * key.y + c * key.z) * len;
        const back = Math.max(0, a * fill.x + b * fill.y + c * fill.z) * len;
        const base = Math.max(0, a * rim.x + b * rim.y + c * rim.z) * len;
        let spec = Math.max(0, a * half.x + b * half.y + c * half.z) * len;
        spec *= spec;
        spec *= spec;
        spec *= spec;
        spec *= spec;
        p[k + 3] = Math.min(255, 79 + main * 79 + back * 52 + base * 37 + spec * (10 + metal * 102));
        p[k + 4] = 0;
      } else {
        p[k + 3] = 160;
        p[k + 4] = 0;
      }
    }
    if (indices) {
      for (let i = start; i + 2 < end; i += 3)
        triangle(indices[i] * 5, indices[i + 1] * 5, indices[i + 2] * 5, palette, map, mat);
    } else for (let i = start; i + 2 < end; i += 3) triangle(i * 5, i * 5 + 5, i * 5 + 10, palette, map, mat);
  }
  function render(scene, camera) {
    if (disposed) return;
    if (!frame) setSize(canvas.clientWidth || canvas.width, canvas.clientHeight || canvas.height, false);
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    camera.getWorldDirection(eye).negate();
    half.copy(key).add(eye).normalize();
    pixels.fill(0);
    depth.fill(Infinity);
    scene.traverseVisible((mesh) => {
      if (!mesh.isMesh) return;
      if (mesh.renderOrder < 0) shadows.push(mesh);
      else if (mesh.material.map) decals.push(mesh);
      else opaque.push(mesh);
    });
    // Transparent maps never write depth. Composite them far to near over the opaque pass.
    for (const mesh of shadows) raster(mesh);
    for (const mesh of opaque) raster(mesh);
    decals.sort(
      (a, b) =>
        centre.setFromMatrixPosition(a.matrixWorld).dot(eye) -
        centre.setFromMatrixPosition(b.matrixWorld).dot(eye),
    );
    for (const mesh of decals) raster(mesh);
    shadows.length = opaque.length = decals.length = 0;
    ctx.putImageData(frame, 0, 0);
  }
  function dispose() {
    disposed = true;
    frame = depth = pixels = projected = null;
    shadows.length = opaque.length = decals.length = 0;
    textures = palettes = null;
  }
  return {
    shadowMap: {},
    setPixelRatio(value) {
      ratio = value || 1;
    },
    setSize,
    render,
    dispose,
  };
};
