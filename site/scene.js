/* StudyCam. Dimensioned in approximate millimetres. Z is the board normal. */
window.mountViewer = function (view, id) {
  const T = THREE,
    V = T.Vector3,
    pi = Math.PI,
    B = id === 'B',
    C = id === 'C',
    D = id === 'D',
    stacked = C || D;
  const canvas = view.querySelector('canvas'),
    labelLayer = view.querySelector('.leaders');
  const q = (sel) => view.querySelector(sel);
  const clean = new AbortController();
  const on = (el, ev, fn, opts = {}) => el.addEventListener(ev, fn, { ...opts, signal: clean.signal });
  const context =
    canvas.getContext('webgl2', { alpha: true, antialias: true }) ||
    canvas.getContext('webgl', { alpha: true, antialias: true });
  const gl = context
    ? new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true })
    : window.studySoftwareRenderer(canvas);
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-45, 45, 30, -30, 0.1, 600);
  cam.up.set(0, stacked ? 1 : 0, stacked ? 0 : 1);
  const world = new T.Group();
  scene.add(world);
  const hemi = new T.HemisphereLight(0xffffff, 0xb9c8ef, 1.8);
  hemi.position.set(0, -15, 70);
  scene.add(hemi);
  function lamp(x, y, z, color, intensity, shadow = false) {
    const l = new T.DirectionalLight(color, intensity);
    l.position.set(x, y, z);
    scene.add(l);
    if (shadow) {
      l.castShadow = true;
      l.shadow.mapSize.set(2048, 2048);
      Object.assign(l.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 0.1, far: 250 });
      l.shadow.bias = -0.0002;
      l.shadow.normalBias = 0.035;
    }
  }
  lamp(-40, -42, 85, 0xfff7e7, 2.5, true);
  lamp(30, 60, 24, 0xddeaff, 2.7);
  lamp(12, -25, -32, 0xe2ebff, 1.2);
  const pcb = 0x123732,
    black = 0x131a21,
    gold = 0xe7aa3b,
    silver = 0xadb7c1,
    blue = 0x1644a7,
    dark = 0x1b252e;
  const mats = new Map(),
    geometries = new Map();
  function mat(color) {
    if (color?.isMaterial) return color;
    if (!mats.has(color)) {
      const metal = [gold, silver].includes(color);
      mats.set(
        color,
        new T.MeshStandardMaterial({ color, metalness: metal ? 0.42 : 0.12, roughness: metal ? 0.33 : 0.5 }),
      );
    }
    return mats.get(color);
  }
  function group(p = world, x = 0, y = 0, z = 0) {
    const g = new T.Group();
    p.add(g);
    g.position.set(x, y, z);
    return g;
  }
  function add(p, geo, m, x, y, z) {
    const mesh = new T.Mesh(geo, mat(m));
    p.add(mesh);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
  function geom(key, create) {
    if (!geometries.has(key)) geometries.set(key, create());
    return geometries.get(key);
  }
  function box(p, w, h, d, c, x = 0, y = 0, z = 0, r = 0) {
    if (!r) {
      const obj = add(
        p,
        geom('cube', () => new T.BoxGeometry()),
        c,
        x,
        y,
        z,
      );
      obj.scale.set(w, h, d);
      return obj;
    }
    const shape = geom('b' + [w, h, d, r], () => {
      const a = w / 2,
        b = h / 2,
        s = new T.Shape(),
        bevel = Math.min(0.08, r * 0.4, d * 0.2);
      s.moveTo(-a + r, -b);
      s.lineTo(a - r, -b);
      s.quadraticCurveTo(a, -b, a, -b + r);
      s.lineTo(a, b - r);
      s.quadraticCurveTo(a, b, a - r, b);
      s.lineTo(-a + r, b);
      s.quadraticCurveTo(-a, b, -a, b - r);
      s.lineTo(-a, -b + r);
      s.quadraticCurveTo(-a, -b, -a + r, -b);
      return new T.ExtrudeGeometry(s, {
        depth: d - bevel * 2,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: 2,
        curveSegments: 5,
      }).translate(0, 0, -d / 2 + bevel);
    });
    return add(p, shape, c, x, y, z);
  }
  function disc(p, r, h, c, x, y, z, n = 48) {
    const o = add(
      p,
      geom('c' + n, () => new T.CylinderGeometry(1, 1, 1, n).rotateX(pi / 2)),
      c,
      x,
      y,
      z,
    );
    o.scale.set(r, r, h);
    return o;
  }
  function ring(p, r, width, c, x, y, z) {
    return add(
      p,
      geom('r' + [r, width], () => new T.TorusGeometry(r, width, 8, 64)),
      c,
      x,
      y,
      z,
    );
  }
  function cable(p, points, c, width = 0.31) {
    return add(
      p,
      new T.TubeGeometry(new T.CatmullRomCurve3(points.map((v) => new V(...v))), 40, width, 9, false),
      c,
      0,
      0,
      0,
    );
  }
  function print(p, w, h, x, y, z, draw, lit = false, round = false) {
    const sheet = document.createElement('canvas');
    sheet.width = 768;
    sheet.height = Math.round((768 * h) / w);
    const ctx = sheet.getContext('2d');
    ctx.scale(sheet.width / w, sheet.height / h);
    draw(ctx, w, h);
    const tex = new T.CanvasTexture(sheet);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    const opts = { map: tex, transparent: true, alphaTest: 0.001, depthWrite: false };
    const mesh = add(
      p,
      round ? new T.CircleGeometry(w / 2, 96) : new T.PlaneGeometry(w, h),
      lit ? new T.MeshBasicMaterial(opts) : new T.MeshStandardMaterial(opts),
      x,
      y,
      z,
    );
    mesh.castShadow = false;
    mesh.renderOrder = 3;
    return mesh;
  }
  function txt(ctx, s, x, y, size, col = '#e8ebed', align = 'center') {
    ctx.fillStyle = col;
    ctx.font = 'bold ' + size * 10 + 'px Consolas, monospace';
    ctx.textBaseline = 'middle';
    ctx.textAlign = align;
    ctx.save();
    ctx.scale(0.1, 0.1);
    ctx.fillText(s, 10 * x, 10 * y);
    ctx.restore();
  }
  function silk(p, s, x, y, z, w, h, color) {
    return print(p, w, h, x, y, z, (ctx, w, h) =>
      txt(ctx, s, w / 2, h / 2, Math.min(h, w / (s.length * 0.59)), color),
    );
  }
  function traces(p, w, h, z) {
    print(p, w - 1, h - 1, 0, 0, z, (ctx, w, h) => {
      ctx.lineWidth = 0.075;
      ctx.strokeStyle = '#548478';
      for (let i = 0; i < 34; i++) {
        const u = (i % 17) * 0.46,
          v = i > 16 ? 1 : -1;
        ctx.beginPath();
        ctx.moveTo(w / 2 + v * (u + 0.4), 0.8);
        ctx.lineTo(w / 2 + v * (u + 0.4), 2 + u * 0.45);
        ctx.lineTo(w / 2 + v * (u + 2), 3.6 + u * 0.45);
        ctx.lineTo(w / 2 + v * (u + 2), h - 4 - u * 0.45);
        ctx.stroke();
      }
    });
  }
  function smd(p, x, y, z, type = 0, angle = 0) {
    const g = group(p, x, y, z);
    g.rotation.z = angle;
    box(g, 1.13, 0.52, 0.35, silver, 0, 0, 0.175);
    box(g, 0.72, 0.535, 0.37, type ? 0xbd9566 : 0x24282b, 0, 0, 0.185);
  }
  function chip(p, x, y, z, n = 6, size = 4.6) {
    box(p, size, size, 0.78, black, x, y, z + 0.42, 0.15);
    disc(p, 0.15, 0.03, 0x77808a, x - size * 0.36, y + size * 0.36, z + 0.83);
    for (let i = 0; i < n; i++)
      for (const side of [-1, 1]) {
        const a = ((i - (n - 1) / 2) * size) / (n + 1);
        box(p, 0.19, 0.54, 0.21, silver, x + a, y + (side * size) / 2, z + 0.13);
        box(p, 0.54, 0.19, 0.21, silver, x + (side * size) / 2, y + a, z + 0.13);
      }
  }
  function hole(p, x, y, z, r = 0.55) {
    disc(p, r + 0.24, 0.085, gold, x, y, z, 22);
    disc(p, r, 0.1, black, x, y, z + 0.008, 22);
    ring(p, r + 0.08, 0.05, 0xf9d367, x, y, z + 0.05);
  }
  function socket(p, x, y, z, micro = false) {
    const g = group(p, x, y, z),
      w = micro ? 7.5 : 8.8;
    box(g, w, 6, 3, silver, 0, 0, 1.5, 0.65);
    box(g, w - 0.75, 0.33, 2.45, black, 0, -2.99, 1.54, 0.14);
    box(g, w - 2.7, 0.44, 0.58, 0x575567, 0, -3, 1.45);
    for (let i = -3; i <= 3; i++) box(g, 0.22, 0.15, 0.12, gold, i * 0.61, -3.17, 1.78);
    for (const side of [-1, 1]) box(g, 1.4, 1.14, 0.04, 0x57626a, side * 2, 1, 3.03, 0.12);
    return g;
  }
  function tactile(p, x, y, z, k = 1) {
    const g = group(p, x, y, z);
    g.scale.setScalar(k);
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        box(g, 1.9, 0.55, 0.32, silver, 3 * a, 2 * b, 0);
        if (!C || p !== keypad) box(g, 0.35, 0.54, 2, silver, 3.78 * a, b * 2, -0.88);
      }
    box(g, 6, 6, 2.65, black, 0, 0, 1.33, 0.48);
    box(g, 5.82, 5.82, 0.26, silver, 0, 0, 2.75, 0.51);
    disc(g, 1.83, 1.56, black, 0, 0, 3.48);
    disc(g, 1.6, 0.11, 0x30363a, 0, 0, 4.27);
    for (const a of [-1, 1]) for (const b of [-1, 1]) disc(g, 0.37, 0.2, black, a * 2.1, b * 2.1, 2.95, 12);
    return g;
  }
  function lens(p) {
    box(p, 8.35, 8.35, 2.55, black, 0, 0, 1.38, 0.48);
    for (const [r, h, z, col] of [
      [4, 1.65, 3.14, 0x191f24],
      [3.82, 0.4, 4.1, 0x30343a],
      [3.67, 1.02, 4.76, 0x101217],
      [3.75, 0.31, 5.39, 0x242733],
      [3.48, 0.21, 5.62, 0x0b1018],
      [2.82, 0.14, 5.74, 0x262929],
    ])
      disc(p, r, h, col, 0, 0, z);
    for (let i = 0; i < 32; i++) {
      const a = (i * pi) / 16;
      box(p, 0.39, 0.19, 1.47, 0x282c34, Math.cos(a) * 3.96, Math.sin(a) * 3.96, 3.15).rotation.z = a + pi / 2;
    }
    ring(p, 3.36, 0.06, 0x646769, 0, 0, 5.74);
    ring(p, 2.57, 0.1, 0x0c0e14, 0, 0, 5.83);
    print(
      p,
      5.06,
      5.06,
      0,
      0,
      5.92,
      (c) => {
        const gradient = c.createRadialGradient(2.35, 2.32, 0.1, 2.45, 2.56, 2.56);
        ['#030818', '#171438', '#111a38', '#303c6a', '#0b2c56', '#02040f'].forEach((col, i) =>
          gradient.addColorStop(i / 5, col),
        );
        c.fillStyle = gradient;
        c.fillRect(0, 0, 5.06, 5.06);
        c.fillStyle = '#83d8ff';
        c.beginPath();
        c.ellipse(1.66, 1.28, 0.57, 0.23, -0.52, 0, pi * 2);
        c.fill();
        c.fillStyle = '#fff';
        c.fillRect(1.92, 1.84, 0.22, 0.19);
        c.strokeStyle = '#756ce7';
        c.lineWidth = 0.16;
        c.beginPath();
        c.arc(2.34, 2.35, 1.92, 0.42, 1.45);
        c.stroke();
      },
      true,
      true,
    );
  }
  function glass(p, round) {
    const aqua = round ? '#53fbcd' : '#5adaff';
    return print(
      p,
      round ? 32 : 22,
      round ? 32 : 11,
      0,
      round ? 0 : -1,
      round ? 3.16 : 1.97,
      (ctx, w, h) => {
        const gradient = ctx.createLinearGradient(0, 0, w, h);
        gradient.addColorStop(0, '#233348');
        gradient.addColorStop(0.52, '#070e1a');
        gradient.addColorStop(1, '#0b1721');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, w, h);
        if (round) {
          ctx.strokeStyle = aqua;
          ctx.lineWidth = 0.12;
          ctx.beginPath();
          ctx.arc(16, 16, 15.45, 0, pi * 2);
          ctx.stroke();
        }
        ctx.shadowColor = aqua;
        ctx.shadowBlur = 5;
        txt(ctx, 'StudyCam', w / 2, round ? 12 : 4.45, round ? 4.32 : 3.62, aqua);
        ctx.shadowBlur = 0;
        ctx.fillStyle = aqua;
        ctx.fillRect(w * 0.16, round ? 16 : 6.56, w * 0.68, 0.12);
        txt(ctx, 'ESP32   •   ' + id, w / 2, round ? 19.7 : 8.43, round ? 1.8 : 1.31, aqua);
        ctx.fillStyle = '#ffffff08';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(w * 0.84, 0);
        ctx.lineTo(w * 0.35, h);
        ctx.lineTo(0, h);
        ctx.fill();
      },
      true,
      round,
    );
  }
  const board = group(),
    sensor = group(),
    display = group(),
    keypad = group(),
    support = group(),
    pins = group(),
    plug = group(),
    connections = [];
  const bW = C ? 27 : 18,
    bH = C ? 40.5 : 21,
    pitch = C ? 8 : 7,
    rail = C ? 11.43 : 7.62;
  const boardPin = (side, i) => [side * rail, (i - (pitch - 1) / 2) * 2.54 + (C ? -6.53 : 0), C ? 0.84 : 0.69];
  box(board, bW, bH, C ? 1.6 : 1.12, C ? 0x16202d : pcb, 0, 0, 0, 1.05);
  traces(board, bW, bH, C ? 0.81 : 0.58);
  for (const s of [-1, 1])
    for (let i = 0; i < pitch; i++) {
      const [x, y, z] = boardPin(s, i);
      hole(board, x, y, z, 0.51);
      if (!C) {
        box(board, 1.35, 1.42, 0.06, gold, s * 8.31, y, 0.61);
        disc(board, 0.48, 0.09, black, x, y, 0.74, 18);
        box(board, 0.11, 1.25, 1.02, gold, s * 9.08, y, 0);
      }
      if (B || C) {
        box(pins, 0.62, 0.62, C ? 10.5 : 9.2, gold, x, y, C ? -4.05 : -3.6);
        box(pins, 2.44, 2.48, 2.5, black, x, y, -1.84, 0.12);
      }
      if (C || B) box(support, 2.85, 2.5, C ? 8.2 : 6.6, dark, x, y, C ? 4.9 : 3.88, 0.14);
      if (C) {
        disc(support, 0.71, 0.32, silver, x, y, -0.94, 16);
        box(support, 0.56, 0.56, 2.25, gold, x, y, -1.89);
      }
    }
  chip(board, 0, 1, 0.6, 7, 5.1);
  box(board, 11.5, 12.4, 1.4, silver, 0, C ? -0.3 : 1.8, -1.28, 0.5);
  silk(board, 'ESP32' + (C ? '-S' : '-S3'), 0, 1.5, -2.02, 9, 1.6, '#3a4651').rotation.x = pi;
  if (!C) {
    socket(board, 0, -8, 0.64);
    tactile(board, 5.62, -7.8, 0.62, 0.4);
    tactile(board, -5.62, -7.8, 0.62, 0.4);
    for (let i = 0; i < 8; i++) {
      smd(board, -5 + (i % 4) * 1.4, -3.1 + Math.floor(i / 4) * 1.05, 0.62, i % 3);
      smd(board, 4.3, i * 1.14 - 3.26, 0.65, i % 2);
    }
    box(board, 8, 1.56, 1.53, black, 0, 7.5, 1.31);
    disc(board, 1.14, 0.82, gold, -5.54, 7.81, 1.02);
    disc(board, 0.6, 0.94, black, -5.54, 7.81, 1.02);
    box(sensor, 13.8, 15.95, 1, 0x15362e, 0, 0, 0, 0.52);
    traces(sensor, 13.8, 15.95, 0.53);
    box(sensor, 11.65, 11.6, 1.66, silver, 0, 0.8, -1.42, 0.32);
    box(sensor, 10.7, 1.95, 0.85, 0x242521, 0, 6.6, 0.97);
    for (let i = 0; i < 21; i++) box(sensor, 0.21, 1.15, 0.13, gold, (i - 10) * 0.47, 6.95, 1.39);
    for (let i = 0; i < 5; i++) {
      smd(sensor, -5.61, -4.45 + 1.36 * i, 0.55, i % 3);
      smd(sensor, 5.55, -2.8 + 1.25 * i, 0.58, i % 2);
    }
    silk(sensor, 'XIAO   SENSE', -0.26, -6.52, 0.57, 9.6, 1.22);
    if (D) {
      const ant = group(board, -5.54, 7.81, 1.43);
      cable(
        ant,
        [
          [0, 0, 0],
          [-7, 0, 0.9],
          [-15, -4, 1],
          [-20, -9, 0.5],
          [-21, -14, 1],
        ],
        black,
        0.31,
      );
      box(ant, 5, 18, 0.65, 0x1c2431, -21, -13, 1, 0.68);
      silk(ant, '2.4 GHz', -21, -13, 1.35, 11, 1.5, '#c0c9ca').rotation.z = pi / 2;
    } else {
      const ant = group(sensor, -6.06, 6.86, -2.05);
      cable(
        ant,
        [
          [0, 0, 0],
          [-3, 1, 0.8],
          [-6, 5, 1.2],
          [-2, 10.7, 0.2],
          [6, 11, 0.45],
        ],
        black,
        0.29,
      );
      box(ant, 17, 4.35, 0.53, 0x252d30, 12.35, 11, 0.6, 0.43);
      silk(ant, '2.4 GHz', 12.3, 11, 0.89, 7, 1, '#a7b3ad');
    }
  } else {
    /* ESP32-CAM with on-board Wi-Fi trace antenna and camera socket. */
    box(board, 19, 6.1, 0.72, 0x203041, 0, 16.4, 0.91, 0.28);
    for (let i = 0; i < 7; i++) {
      box(board, 0.65, 4, 0.08, gold, -8 + i * 2.5, 16.2, 1.34);
      if (i < 6) box(board, 2.5, 0.62, 0.085, gold, -6.75 + i * 2.5, i % 2 ? 14.45 : 17.93, 1.34);
    }
    box(board, 17.5, 2.7, 1.23, 0xe8e2d4, 0, 8.9, 1.24);
    box(board, 16, 1.5, 1.24, black, 0, 9.5, 1.52);
    for (let i = 0; i < 24; i++) box(board, 0.29, 0.88, 0.23, gold, (i - 11.5) * 0.57, 7.42, 1.05);
    box(board, 12.95, 10, 1.33, silver, 0.44, -14, 1.35, 0.4);
    box(board, 11.7, 0.25, 0.7, black, 0.44, -19, 1.27);
    for (const k of [-1, 1]) box(board, 1.1, 3, 0.08, dark, k * 3.85, -13.4, 2.08);
    box(board, 4.7, 4.7, 0.84, 0xeae6d6, -9.4, 9.5, 1.14, 0.28);
    disc(board, 1.66, 0.37, 0xffcf47, -9.4, 9.5, 1.63);
    for (let i = 0; i < 8; i++) {
      smd(board, -8.3, -5 + 0.99 * i, 0.66, i % 2);
      smd(board, 8.4, -7 + 0.86 * i, 0.6, i % 3);
    }
    silk(board, 'ESP32-CAM', 0, -7.5, 0.86, 12.5, 1.53);
    silk(board, 'OV2640', 7.9, 11.9, 0.86, 6, 1);
    box(support, 27, 40, 1.6, 0x101d29, 0, 0, 0, 0.72);
    chip(support, -1, 0, 0.62, 8, 6.1);
    socket(support, 0, -18.4, 0.8, true);
    tactile(support, -8.2, -17, 0.63, 0.58);
    tactile(support, 8.2, -17, 0.63, 0.58);
  }
  box(sensor, C ? 11 : 8.6, C ? 9.5 : 7, 0.22, 0xe17d0b, 0, 4, C ? 0.18 : 1.56, 0.18);
  for (let i = -6; i <= 6; i++) box(sensor, 0.095, 4, 0.04, 0xffb536, i * 0.58, 6, C ? 0.32 : 1.7);
  const camZ = C ? 0.33 : 1.77;
  lens(group(sensor, 0, C ? 0.3 : -0.65, camZ));
  if (B) {
    disc(support, 19.5, 1.36, 0x124638, 0, 0, 0, 96);
    for (const k of [-1, 1]) {
      chip(support, k * 12.6, 0, 0.74, 5, 4.1);
      for (let i = 0; i < 5; i++) smd(support, k * 11, 4 + i * 1.15, 0.75, i % 2);
    }
    box(support, 7, 4.3, 3.58, 0xeeeae1, -0.6, 14, 2.41, 0.3);
    box(support, 4.7, 2.74, 2.4, black, -0.6, 15, 2.75);
    box(support, 5.25, 3.1, 1.7, silver, 10, -12.25, 1.56);
    box(support, 1.9, 1.95, 1, black, 10, -13.56, 2.4);
    silk(support, 'ROUND DISPLAY', 1, -12.9, 0.76, 13, 1.28);
    disc(display, 18.62, 2.3, black, 0, 0, 1.4, 96);
    disc(display, 18.5, 0.48, 0x24303e, 0, 0, 2.61, 96);
    disc(display, 18.36, 0.32, 0x070c14, 0, 0, 2.98, 96);
    ring(display, 18.15, 0.12, 0x616f84, 0, 0, 3.12);
    glass(display, true);
  } else {
    box(display, C ? 27.3 : 27.2, C ? 26.8 : 26.7, 1.1, blue, 0, 0, 0, 0.76);
    for (const a of [-1, 1]) for (const b of [-1, 1]) hole(display, a * 11.62, b * 11.3, 0.58, 1.12);
    const screen = C ? group(display, 0, 0, 2.48) : display;
    box(screen, 25.7, 16.94, 1.25, 0x151b28, 0, -0.65, 1.21, 0.51);
    box(screen, 24.8, 15.96, 0.09, 0x070c15, 0, -0.65, 1.87, 0.4);
    glass(screen, false);
    box(display, 12, 2.86, 0.22, 0xc26e20, 0, -9.83, 0.87);
    for (let i = 0; i < 20; i++) box(display, 0.14, 2.42, 0.045, gold, (i - 9.5) * 0.53, -9.71, 1.03);
    box(display, 11.6, 1, 0.45, black, 0, -11.28, 1.06);
    silk(display, '0.96    OLED', 0, -12.48, 0.59, 8.2, 0.85);
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 2.54;
      hole(display, x, 11.98, 0.58, 0.55);
      if (!stacked) box(display, 0.59, 0.59, 3.2, gold, x, 11.98, 0.26);
      silk(display, ['GND', 'VCC', 'SCL', 'SDA'][i], x, 9.63, 0.6, 2.18, 1.01);
    }
    for (let i = 0; i < 6; i++) smd(display, (i - 2.5) * 2.8, 4, -0.99, i % 2);
    tactile(keypad, 0, 0, C ? 0 : 0.28);
    if (C) {
      // The display envelope includes its rear components and the glass.
      box(display, 25.7, 16.94, 2.54, 0x232c3d, 0, -0.65, 1.8, 0.5);
      for (let i = 0; i < 4; i++) disc(display, 0.53, 0.46, silver, (i - 1.5) * 2.54, 11.98, 0.69, 20);
    }
  }
  /* Cabling follows the moving connectors. The diagrams define pin identity. */
  const usbCenter = C ? -21.6 : -11.16;
  box(plug, 9.75, 9, 4.95, 0xe1e6e9, 0, -4.57, 0, 0.85);
  box(plug, 6.7, 2.6, 2.08, silver, 0, 0.83, 0, 0.38);
  box(plug, 5.45, 3, 3.6, 0xc8cfd8, 0, -9.56, 0, 0.57);
  cable(
    plug,
    [
      [0, -10, 0],
      [0, -13, 0],
      [1, -16, 0],
      [9, -24, -1],
      [23, -32, -4],
    ],
    0xd3dae0,
    1.47,
  );
  const root = B ? [0, 0, 3] : [-15, -4, 0],
    dsp = [14, 8, 0],
    pad = [13, -13, -0.6];
  if (!B && !stacked) {
    const source = [boardPin(-1, 1), boardPin(-1, 2), boardPin(1, 5), boardPin(1, 4), boardPin(1, 1)];
    for (let i = 0; i < 6; i++) {
      const o = cable(
        world,
        [
          [0, 0, 0],
          [0, 1, 0],
          [0, 2, 0],
        ],
        [0x222633, 0xe23532, 0xf6b909, 0x119d76, 0x3765df, 0x283345][i],
        0.37,
      );
      connections.push({
        mesh: o,
        from: new V(...source[i === 5 ? 0 : i]),
        to: new V(...(i < 4 ? [(i - 1.5) * 2.54, 11.98, 1.79] : [-3.74, i === 4 ? 2 : -2, 0.38])),
      });
    }
  }
  /* Assemble a few hundred static parts into meshes by material to keep orbit smooth. */
  function batch(parent) {
    parent.updateWorldMatrix(true, true);
    const inv = parent.matrixWorld.clone().invert(),
      sets = new Map();
    parent.traverse((o) => {
      if (o.isMesh && !o.material.map) {
        if (!sets.has(o.material)) sets.set(o.material, []);
        sets.get(o.material).push(o);
      }
    });
    sets.forEach((meshes, m) => {
      if (meshes.length < 2) return;
      const position = [],
        normal = [],
        index = [];
      for (const mesh of meshes) {
        const source = mesh.geometry,
          attr = source.attributes,
          offset = position.length / 3;
        const matrix = inv.clone().multiply(mesh.matrixWorld),
          nm = new T.Matrix3().getNormalMatrix(matrix),
          v = new V();
        for (let i = 0; i < attr.position.count; i++) {
          v.fromBufferAttribute(attr.position, i).applyMatrix4(matrix);
          position.push(v.x, v.y, v.z);
          v.fromBufferAttribute(attr.normal, i).applyNormalMatrix(nm);
          normal.push(v.x, v.y, v.z);
        }
        for (let i = 0; i < (source.index?.count || attr.position.count); i++)
          index.push(offset + (source.index ? source.index.getX(i) : i));
        mesh.removeFromParent();
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(position, 3));
      geo.setAttribute('normal', new T.Float32BufferAttribute(normal, 3));
      geo.setIndex(index);
      add(parent, geo, m, 0, 0, 0);
    });
  }
  // Compact C. Same origin as hardware/compact/carrier.py. The OLED faces +Z, USB exits at -Y.
  function compactAssembly() {
    const carrier = group(),
      white = 0xb1c4dc,
      padColor = 0x758ba2;
    const outline = new T.Shape();
    outline.moveTo(-13.5, 22);
    outline.lineTo(13.5, 22);
    outline.quadraticCurveTo(16, 22, 16, 19.5);
    outline.lineTo(16, -10.9);
    outline.quadraticCurveTo(16, -11.7, 15.2, -11.7);
    outline.lineTo(12.8, -11.7);
    outline.quadraticCurveTo(12, -11.7, 12, -12.5);
    outline.lineTo(12, -15.9);
    outline.quadraticCurveTo(12, -16.7, 12.8, -16.7);
    outline.lineTo(15.2, -16.7);
    outline.quadraticCurveTo(16, -16.7, 16, -17.5);
    outline.lineTo(16, -19.5);
    outline.quadraticCurveTo(16, -22, 13.5, -22);
    outline.lineTo(8.3, -22);
    outline.quadraticCurveTo(7.5, -22, 7.5, -21.2);
    outline.lineTo(7.5, -20.2);
    outline.quadraticCurveTo(7.5, -19.4, 6.7, -19.4);
    outline.lineTo(-6.7, -19.4);
    outline.quadraticCurveTo(-7.5, -19.4, -7.5, -20.2);
    outline.lineTo(-7.5, -21.2);
    outline.quadraticCurveTo(-7.5, -22, -8.3, -22);
    outline.lineTo(-13.5, -22);
    outline.quadraticCurveTo(-16, -22, -16, -19.5);
    outline.lineTo(-16, -17.5);
    outline.quadraticCurveTo(-16, -16.7, -15.2, -16.7);
    outline.lineTo(-12.8, -16.7);
    outline.quadraticCurveTo(-12, -16.7, -12, -15.9);
    outline.lineTo(-12, -12.5);
    outline.quadraticCurveTo(-12, -11.7, -12.8, -11.7);
    outline.lineTo(-15.2, -11.7);
    outline.quadraticCurveTo(-16, -11.7, -16, -10.9);
    outline.lineTo(-16, 19.5);
    outline.quadraticCurveTo(-16, 22, -13.5, 22);
    const slot = new T.Path();
    slot.moveTo(-6, 16.2);
    slot.lineTo(6, 16.2);
    slot.quadraticCurveTo(7, 16.2, 7, 17.2);
    slot.lineTo(7, 18.8);
    slot.quadraticCurveTo(7, 19.8, 6, 19.8);
    slot.lineTo(-6, 19.8);
    slot.quadraticCurveTo(-7, 19.8, -7, 18.8);
    slot.lineTo(-7, 17.2);
    slot.quadraticCurveTo(-7, 16.2, -6, 16.2);
    outline.holes.push(slot);
    add(
      carrier,
      new T.ExtrudeGeometry(outline, {
        depth: 1.84,
        bevelSize: 0.08,
        bevelThickness: 0.08,
        bevelSegments: 2,
        curveSegments: 5,
      }),
      white,
      0,
      0,
      0.08,
    );
    for (const sign of [-1, 1]) {
      for (const row of [-1, 1]) {
        box(carrier, 5, 5, 4, padColor, sign * 6, row * 10, -2, 0.26);
        box(carrier, 1.5, 6, 2.4, white, sign * 14.9, 6 + row * 7, 3.2, 0.4);
        box(carrier, 5, 1.5, 2.4, white, sign * 10, 6 + row * 14.65, 3.2, 0.4);
      }
      box(carrier, 4, 12, 1.5, padColor, sign * 9, 5, 2.75, 0.26);
      box(carrier, 7, 1.2, 2.4, white, 0, -14.2 + sign * 4.1, 3.2, 0.4);
    }
    box(carrier, 5, 5, 1.5, padColor, 0, -14.2, 2.75, 0.2);
    batch(carrier);
    // Pin numbering starts at the microSD end, seen from the lens. Mirror X on the display side.
    const taps = [
      [1, 1],
      [-1, 0],
      [1, 5],
      [1, 3],
      [1, 2],
      [1, 1],
    ];
    const wireColors = [0x222633, 0xe23532, 0xf6b909, 0x119d76, 0x3765df, 0x283345];
    const leads = taps.map(([side, pin], i) => {
      const [x, y] = boardPin(side, pin);
      const wire = cable(
        world,
        [
          [0, 0, 0],
          [0, 0, 1],
          [0, 0, 2],
        ],
        wireColors[i],
        0.32,
      );
      disc(board, 0.59, 0.56, silver, x, y, 1.15, 16);
      return wire;
    });
    // With the original board and support rotated around Y, the lens stays exposed on the rear.
    const labels = [
      [sensor, [0, 0, 6.25], 'OV2640', 0.18, 0.23],
      [board, [11, -8, 0.9], 'ESP32-CAM', 0.82, 0.71],
      [support, [-11, -16, 0.85], 'База MB', 0.17, 0.73],
      [carrier, [10, 20.65, 4.4], 'Накладка', 0.83, 0.27],
      [display, [-8, 6, 4.45], 'OLED 0,96″', 0.18, 0.24],
      [keypad, [0, 0, 4.3], 'Кнопка', 0.86, 0.79],
      [support, [0, -21.45, 2.25], 'Micro-USB', 0.18, 0.76],
      [display, [8, 6, 4.45], 'OLED 0,96″', 0.84, 0.22],
      [carrier, [9, 20.65, 4.4], 'Накладка', 0.58, 0.18],
    ];
    function showLabel(i, mode, step, orbit) {
      if (mode === 'split') return [0, 2, 5, 7, 8].includes(i);
      if (Math.cos(orbit) < 0) return i === 0 || i === 1 || i === 2;
      return i === 3 || i === 4 || i === 5 || i === 6;
    }
    function pose(index, how) {
      const s = how === 'split' ? 0 : how === 'step' ? index : 6,
        split = s === 0,
        rear = how === 'back' || s === 1 || s === 2,
        usb = s === 5;
      const x = split ? -43 : s === 1 ? -19 : s === 2 ? -16 : 0,
        z = split ? -19 : s === 1 ? -24 : s === 2 ? -16.9 : s === 3 || s === 4 ? -25 : -16.9;
      const mbX = split ? -13 : s === 1 ? 16 : s === 2 ? -16 : 0,
        mbZ = split ? -7 : s === 1 ? -14 : -4.8;
      const lift = split ? 6 : s === 1 || s === 2 ? 14 : s === 3 ? 10 : 0,
        faceX = split ? 13 : s === 1 ? 30 : s === 2 ? 23 : 0;
      const displayX = split ? 42 : s === 1 ? 45 : s === 2 ? 36 : 0,
        displayZ = lift + 4.05 + (s <= 2 ? 10 : 0);
      return [
        [x, 0, z, 0],
        [x, -0.6, z + (split ? 5.3 : -2.55), 0],
        [displayX, 6, displayZ, 0],
        [displayX, -14.2, lift + 3.5 + (s <= 2 ? 10 : s === 3 ? 16 : 0), 0],
        [mbX, 0, mbZ, 0],
        [x, 0, z, 0],
        [0, usbCenter - (usb ? 0 : 11), -7.1, 0],
        [+(s >= 3), +(s >= 4), +usb, rear ? pi : split ? 0.19 : s === 3 ? -0.26 : s === 4 ? 0.3 : 0],
        [faceX, 0, lift, +split],
        [0],
        split
          ? [0, 0, 0, 97, 148]
          : s === 1 || s === 2
            ? s === 1
              ? [13, 0, 0, 111, 142]
              : [6, 0, -4, 99, 124]
            : s === 3 || s === 4
              ? [0, 0, -4, 87, 90]
              : usb
                ? [0, -12, -7, 109, 88]
                : [0, 0, -8, 77, 78],
      ];
    }
    function apply(s) {
      carrier.position.fromArray(s[8]);
      board.rotation.y = sensor.rotation.y = pins.rotation.y = support.rotation.y = pi * (1 - s[8][3]);
      // Keep the leads attached while lifting the carrier or separating CAM from MB.
      leads.forEach((wire, i) => {
        const key = i >= 4,
          progress = s[7][+key];
        wire.visible = progress > 0.02;
        if (!wire.visible) return;
        const [side, pin] = taps[i],
          [x, y] = boardPin(side, pin);
        const a = new V(x, y, 1.4).applyQuaternion(board.quaternion).add(board.position);
        const edge = -side * (14.15 + [0.17, 0, 0.12, 0.91, 1.28, 0.96][i]);
        const points = [a, new V(edge, y, a.z - 0.38), new V(edge, y, a.z + 2), new V(edge, y, -12)];
        if (!key) {
          const b = new V((i - 1.5) * 2.54, 11.98, -0.55).add(display.position);
          const row = 16.9 + [0.25, 0.55, 1.55, 1.05][i];
          points.push(
            new V(edge, row - 3, -3.3),
            new V(edge * 0.87, row, -1.6),
            new V(b.x, row, -1.2),
            new V(b.x, b.y, carrier.position.z + 0.7),
            b,
          );
        } else {
          const b = new V(-3.66, i === 4 ? 2 : -2, 0).add(keypad.position);
          const row = -14.2 + (i === 4 ? 1.25 : -1.25);
          points.push(
            new V(edge, row, -3),
            new V(-13.5, row, carrier.position.z + 2.3),
            new V(-10, row, carrier.position.z + 3.2),
            b,
          );
        }
        wire.geometry.dispose();
        wire.geometry = new T.TubeGeometry(new T.CatmullRomCurve3(points), 64, 0.32, 9, false);
        wire.geometry.setDrawRange(0, Math.round(progress * 64) * 54);
      });
    }
    return { pose, apply, labels, showLabel };
  }
  // Mini uses the coordinate system of case.py, centred halfway through the closed frame.
  function miniAssembly() {
    const tray = support,
      lid = pins,
      cell = group(),
      adapter = group(),
      rear = group(),
      front = group(),
      supply = group();
    const resin = 0x355587,
      shell = 0xdbe4f2,
      pad = 0x9caec5,
      red = 0xdd352c,
      yellow = 0xf5b219,
      green = 0x119974;
    box(tray, 42, 48, 2, resin, 0, 0, -6.5, 3);
    // Open, U-shaped rim with a 16 mm lead exit at the lower edge.
    const rim = new T.Shape();
    rim.moveTo(-8, -24);
    rim.lineTo(-18, -24);
    rim.quadraticCurveTo(-21, -24, -21, -21);
    rim.lineTo(-21, 21);
    rim.quadraticCurveTo(-21, 24, -18, 24);
    rim.lineTo(18, 24);
    rim.quadraticCurveTo(21, 24, 21, 21);
    rim.lineTo(21, -21);
    rim.quadraticCurveTo(21, -24, 18, -24);
    rim.lineTo(8, -24);
    rim.lineTo(8, -22);
    rim.lineTo(18, -22);
    rim.quadraticCurveTo(19, -22, 19, -21);
    rim.lineTo(19, 21);
    rim.quadraticCurveTo(19, 22, 18, 22);
    rim.lineTo(-18, 22);
    rim.quadraticCurveTo(-19, 22, -19, 21);
    rim.lineTo(-19, -21);
    rim.quadraticCurveTo(-19, -22, -18, -22);
    rim.lineTo(-8, -22);
    rim.closePath();
    add(
      tray,
      new T.ExtrudeGeometry(rim, {
        depth: 10.82,
        bevelThickness: 0.09,
        bevelSize: 0.07,
        bevelSegments: 2,
        curveSegments: 6,
      }),
      resin,
      0,
      0,
      -5.41,
    );
    box(lid, 42, 48, 2, shell, 0, 0, 0, 3);
    for (const side of [-1, 1]) {
      for (const y of [-0.5, 13.5]) box(lid, 1.8, 6, 2.3, shell, side * 15.05, y, 2.15, 0.6);
      box(lid, 6, 1.8, 2.3, shell, side * 8, -8.3, 2.15, 0.55);
      box(lid, 7, 1.8, 2.3, shell, 0, -15 + side * 4.4, 2.15, 0.55);
      box(lid, 3, 20, 1.5, pad, side * 8, 6.5, 1.75, 0.6);
      box(tray, 2.4, 18, 1.5, pad, side * 6.8, 13.5, -8.25, 0.4);
      box(tray, 2.5, 18, 1.5, pad, side * 4.5, -11, -8.25, 0.4);
    }
    box(lid, 5.8, 5.8, 1.5, pad, 0, -15, 1.75, 0.5);
    silk(lid, 'MINI', 11.7, -15, 1.04, 9, 2.9, '#2855c7');
    silk(lid, 'D / 01', -11.6, -15, 1.04, 8.3, 1.8, '#476389');
    box(cell, 34, 40, 6.8, 0xc8cdd6, 0, 0, 0, 1.6);
    box(cell, 33, 38, 0.4, 0xe2e6ed, 0, 0, 3.31, 1.6);
    for (const side of [-1, 1]) box(cell, 33.8, 3.2, 6.94, 0xe8a229, 0, side * 18.5, 0, 1.1);
    print(cell, 30, 28, 0, 0, 3.57, (ctx, w) => {
      for (const [name, y, size] of [
        ['LiPo', 5, 4.8],
        ['3.7 V   900 mAh', 10, 2.5],
        ['LP683440', 15.5, 2],
        ['+        −', 25, 2.4],
      ])
        txt(ctx, name, w / 2, y, size, '#354153');
      ctx.fillStyle = '#354153';
      for (let i = 0; i < 42; i++) ctx.fillRect(4 + i * 0.52, 18, ((i % 3) + 1) * 0.135, 3);
    });
    for (const s of [-1, 1])
      cable(
        cell,
        [
          [2 * s, -19.9, 0],
          [2 * s, -23, 0],
          [3 * s, -26, -1],
          [s, -29, -2],
        ],
        s < 0 ? red : black,
        0.49,
      );
    box(cell, 5, 3.7, 3.4, 0xe8e6dc, 0, -30, -2, 0.45);
    // The front of the optional breakout faces away from the display. Pad rows are read from the top.
    box(adapter, 22, 22, 0.8, 0x0c6453, 0, 0, 0, 0.4);
    const left = -8.5,
      right = 8.5,
      rows = [7.62, 5.08, 2.54, 0, -5.08];
    for (let i = 0; i < 5; i++) {
      const y = rows[i];
      hole(adapter, left, y, 0.44, 0.48);
      silk(adapter, ['3V3', 'D4', 'D5', 'GND', 'D1'][i], left + 2.55, y, 0.48, 2.43, 1.09);
      if (i < 4) {
        hole(adapter, right, y, 0.44, 0.48);
        silk(adapter, ['3V3', 'SDA', 'SCL', 'GND'][i], right - 2.55, y, 0.48, 2.43, 1.09);
        box(adapter, 9, 0.34, 0.025, 0x2a8970, 0, y, 0.42);
      }
    }
    for (const [i, txt] of ['GND', 'BTN'].entries()) {
      hole(adapter, right, rows[3] - 2.54 * (i + 1), 0.44, 0.48);
      silk(adapter, txt, right - 2.55, rows[3] - 2.54 * (i + 1), 0.48, 2.43, 1.09);
    }
    silk(adapter, 'J1 XIAO', -6.55, 9.65, 0.49, 6, 0.9);
    silk(adapter, 'J2 OLED', 6.55, 9.65, 0.49, 6, 0.9);
    silk(adapter, 'J3 KEY', 0, -2.54, 0.49, 5, 0.9);
    silk(adapter, 'StudyCam D', 0, -8.3, 0.49, 12.5, 1.8);
    // Wires appear after both of their endpoints are seated. No battery current flows through the adapter.
    const start = [
      [-7.62, 16.04],
      [7.62, 10.96],
      [7.62, 8.42],
      [-7.62, 18.58],
      [7.62, 18.58],
    ];
    for (let i = 0; i < 5; i++) {
      const [x, y] = start[i],
        z = -11.5 - i * 0.36,
        side = Math.sign(x);
      cable(
        rear,
        [
          [x, y, -10.26],
          [side * (10 + i * 0.65), y - 2, z],
          [side * (11 + i * 0.65), 3, z],
          [3 + i * 2, 1 - i, z],
          [-left, -11 + rows[i], -9.96],
        ],
        [red, green, yellow, black, blue][i],
        0.36,
      );
    }
    for (let i = 0; i < 4; i++) {
      const x = ([1, 3, 2, 0][i] - 1.5) * 2.54,
        sideX = -23 - i * 1.12;
      cable(
        front,
        [
          [-right, -11 + rows[i], -9.94],
          [sideX, -6 - i * 1.5, -12],
          [sideX, 13, -12],
          [sideX, 25 + i, -5],
          [sideX + 1, 25 + i, 9],
          [x - 2, 24 + i, 12],
          [x, 18.48, 10.24],
        ],
        [red, green, yellow, black][i],
        0.36,
      );
    }
    for (let i = 0; i < 2; i++)
      cable(
        front,
        [
          [-right, -11 + rows[3] - 2.54 * (i + 1), -10],
          [-17, -22 - i, -11],
          [-21 - i, -24, -7],
          [-22 - i, -21, 7],
          [-14, -17 + 4 * i, 10],
          [i ? 3.72 : -3.72, -17 + 4 * i, 9.4],
        ],
        i ? blue : black,
        0.38,
      );
    // External, inline power switch and keyed connector, shown schematically.
    box(supply, 8, 11, 7, 0x21334b, 15, -32, -4, 1);
    box(supply, 8.2, 11.2, 1, silver, 15, -32, 0, 0.7);
    disc(supply, 3.2, 2.6, silver, 15, -32, 1.2, 6);
    disc(supply, 2.3, 1, black, 15, -32, 2.74);
    disc(supply, 1.15, 7.4, silver, 15, -33.4, 6.25).rotation.x = 0.43;
    disc(supply, 1.4, 3.7, black, 15, -34.8, 9.45).rotation.x = 0.43;
    box(supply, 5.1, 3, 3.55, 0xe8e6dc, 0, -33.3, -3.6, 0.4);
    cable(
      supply,
      [
        [-1, -34.6, -3.6],
        [-0.6, -38, -4],
        [6, -39, -4],
        [11, -35, -4],
      ],
      red,
      0.51,
    );
    cable(
      supply,
      [
        [11, -29, -4],
        [7, -27, -5],
        [13, -20, -10],
        [14, 2, -10],
        [3, 8, -8.6],
      ],
      red,
      0.51,
    );
    cable(
      supply,
      [
        [1, -34.6, -3.6],
        [5, -31, -5],
        [13, -24, -11],
        [16, -10, -12],
        [16, 10, -11],
        [3, 12, -8.6],
      ],
      black,
      0.51,
    );
    for (const p of [cell, adapter, rear, front, supply]) batch(p);
    board.rotation.x = sensor.rotation.x = plug.rotation.x = pi;
    const labels = [
      [sensor, [0, 0, 7.4], 'Камера Sense', 0.15, 0.23],
      [adapter, [1, 0, 0.5], 'Переходник', 0.15, 0.72],
      [display, [10, 6, 1.6], 'OLED 0,96″', 0.85, 0.24],
      [keypad, [0, 0, 4.4], 'Кнопка', 0.85, 0.72],
      [cell, [3, 12, 3.5], 'LiPo 1S', 0.53, 0.2],
      [supply, [15, -33, 3], 'Тумблер', 0.2, 0.76],
      [board, [-26.5, -5.2, 2.5], 'Антенна', 0.88, 0.18],
    ];
    function showLabel(i, mode, step, orbit) {
      if (mode === 'split') return i <= 4;
      const back = Math.cos(orbit) < 0;
      if (back) return i === 0 || i === 1 || i === 6;
      return i === 2 || i === 3 || (i === 5 && (mode === 'full' || step === 5));
    }
    function pose(index, how) {
      const s = how === 'split' ? 0 : how === 'step' ? index : 5,
        split = s === 0;
      const back = how === 'back' || s === 1 || s === 2,
        usb = s === 4,
        ready = s === 5;
      const tx = split ? -14 : 0,
        x = split ? -44 : 0,
        lift = split ? 16 : 0;
      // Rows 0–6 are shared with A. Row 7 drives wire reveal, USB and orbit.
      return [
        [x, 13.5, -9.56 - lift, 0],
        [x, 11.85, -13.31 - lift + (split ? 8 : 0), 0],
        [split ? 39 : 0, 6.5, 9.55 + (split ? 33 : s < 3 ? 15 : 0), 0],
        [split ? 39 : 0, -15, 9 + (split ? 33 : s < 3 ? 15 : 0), 0],
        [tx, 0, split ? -12 : 0, 0],
        [split ? 30 : 0, 0, 6.5 + (split ? 25 : s < 3 ? 9 : 0), 0],
        [0, 24.66 + (usb ? 0 : 10), -11.69, 0],
        [+(s >= 2), +(s >= 3), +usb, back ? pi : split ? -0.17 : 0],
        [split ? 3 : ready ? 0 : 49, 0, split ? 9 : -1.6, +split],
        [split ? -44 : s === 1 ? 8 : 0, -11, -9.4 - (split ? 16 : s === 1 ? 10 : 0), +split],
        split ? [0, -2, 4, 110, 155] : ready ? [0, -6, 0, 96, 92] : [11, usb ? 8 : 0, 0, usb ? 114 : 97, 130],
        [+ready],
      ];
    }
    function apply(s) {
      cell.position.fromArray(s[8]);
      adapter.position.fromArray(s[9]);
      board.rotation.y = sensor.rotation.y = s[8][3] * pi;
      adapter.rotation.y = (1 - s[9][3]) * pi;
      for (const [g, p] of [
        [rear, s[7][0]],
        [front, s[7][1]],
        [supply, s[11][0]],
      ]) {
        g.visible = p > 0.02;
        for (const child of g.children)
          if (child.geometry) {
            const geo = child.geometry;
            geo.setDrawRange(0, Math.floor(((geo.index?.count ?? geo.attributes.position.count) * p) / 3) * 3);
          }
      }
    }
    return { pose, apply, labels, showLabel };
  }
  const assembly = C ? compactAssembly() : D ? miniAssembly() : null;
  [board, sensor, display, keypad, support, pins, plug].forEach(batch);
  function shadow(parent, size, opacity = 0.32) {
    const face = print(
      world,
      size,
      size,
      0,
      0,
      0,
      (ctx, w, h) => {
        const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
        g.addColorStop(0, '#19304c');
        g.addColorStop(0.55, '#293c5965');
        g.addColorStop(1, '#293c5900');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      },
      true,
    );
    face.renderOrder = -1;
    face.material.opacity = opacity;
    face.material.depthWrite = false;
    return [face, parent];
  }
  const shadows = stacked
    ? []
    : [shadow(board, B ? 54 : 38), ...(!B ? [shadow(display, 44, 0.27), shadow(keypad, 16, 0.35)] : [])];
  const leaders = stacked
    ? assembly.labels
    : B
      ? [
          [sensor, [0, 0, 7.4], 'Камера', 0.22, 0.23],
          [board, [6, -6, 0], 'ESP32-S3', 0.82, 0.4],
          [display, [-13, -6, 0], 'Round 1,28″', 0.18, 0.73],
        ]
      : [
          [sensor, [0, 0, camZ + 6], 'Камера Sense', 0.18, 0.22],
          [board, [-rail, -6, 0.82], 'ESP32-S3', 0.14, 0.73],
          [display, [11, 5, 1.89], 'OLED 0,96″', 0.84, 0.23],
          [keypad, [0, 0, 4.4], 'Кнопка', 0.82, 0.72],
        ];
  labelLayer.innerHTML = leaders.map(() => '<path/><circle r="4.5"/>').join('');
  leaders.forEach((r) => {
    const el = document.createElement('span');
    el.className = 'part-name';
    el.textContent = r[2];
    view.append(el);
    r.push(el);
  });
  let angle = C ? -0.575 : D ? -0.53 : B ? 0.62 : 0.48,
    elev = C ? 0.255 : D ? 0.29 : B ? 0.63 : 0.99,
    zoom = 1,
    spinning = false,
    hasLabels = true,
    step = 0,
    mode = B || D ? 'split' : 'full',
    W,
    H,
    tick = 0,
    last = 0,
    frames = 0;
  let state = null,
    from = null,
    to = null,
    started = 0;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
  function pose(index, how) {
    if (stacked) return assembly.pose(index, how);
    const split = how === 'split',
      guided = how === 'step',
      all = how === 'full';
    const base = B ? [0, 0, split ? 5 : 4] : root;
    const gap = split ? 1 : 0;
    const connected = all || (index >= (B ? 2 : 1) && guided);
    const lift = connected ? 0 : B ? 11 : 9;
    const padLift = guided && index < 3 ? 6 : gap * 6;
    const plugIn = guided && index >= 4;
    return [
      [...base, 0],
      [base[0] - (connected ? 0 : B ? 0 : 2), base[1] + 1.65, base[2] + 3.75 + lift, 0],
      B
        ? [0, 0, base[2] - 9.4 - ((guided && index < 3) || split ? 10 : 0), 0]
        : [dsp[0] + gap * 3, dsp[1] + gap * 2, dsp[2] + ((guided && index < 2) || split ? 4 : 0), 0.045],
      [pad[0] + gap * 3, pad[1] - gap * 2, pad[2] + padLift, -0.13],
      [base[0], base[1], base[2] - 8.5 - (split || (guided && index < (B ? 3 : 4)) ? (B ? 10 : 12) : 0), 0],
      [base[0], base[1], base[2] - (B && (split || (guided && index < 1)) ? 4 : 0), 0],
      [base[0], base[1] + usbCenter - (plugIn ? 0 : 9), base[2] + 2.13, 0],
      [
        all || (guided && index >= 2) ? 1 : 0,
        all || (guided && index >= 3) ? 1 : 0,
        plugIn ? 1 : 0,
        guided && index === 5 ? 1 : 0,
      ],
    ];
  }
  function apply(s) {
    state = s;
    [board, sensor, display, keypad, support, pins, plug].forEach((g, i) => {
      g.position.fromArray(s[i]);
      g.rotation.z = s[i][3];
    });
    if (stacked) assembly.apply(s);
    if (B) display.rotation.x = pi;
    plug.visible = s[7][2] > 0.02;
    plug.scale.setScalar(Math.max(0.01, s[7][2]));
    world.updateMatrixWorld(true);
    shadows.forEach(([obj, parent]) => {
      obj.position.copy(parent.position);
      obj.position.x += 1;
      obj.position.y += 1;
      obj.position.z = B ? s[4][2] - 4 : -3;
    });
    connections.forEach(({ mesh, from, to }, i) => {
      const progress = s[7][+(i >= 4)];
      mesh.visible = progress > 0.02;
      if (!mesh.visible) return;
      const a = from.clone().applyMatrix4(board.matrixWorld),
        b = to.clone().applyMatrix4((i < 4 ? display : keypad).matrixWorld);
      const points =
        i < 4
          ? [
              a,
              a.clone().add(new V(a.x < root[0] ? -3.1 + i * 0.56 : 1.9, 2.35, 2.5)),
              new V(a.x < root[0] ? a.x - 3.5 + i * 0.95 : root[0] + bW * 0.61, 13 + i * 1.42, 6 + i * 0.36),
              new V(-2, 21.2 + i * 1.28, 6),
              b.clone().add(new V(-1.2, 3 + i * 1.55, 4)),
              b,
            ]
          : [
              a,
              a.clone().add(new V(-1, -3, 3)),
              new V(a.x < root[0] ? a.x - 2 : root[0] + bW * 0.51, -16 - (i - 4) * 2, 5),
              new V(0, -18 - (i - 4) * 2.3, 3),
              b,
            ];
      const curve = new T.CatmullRomCurve3(points);
      mesh.geometry.dispose();
      mesh.geometry = new T.TubeGeometry(curve, 64, 0.37, 10, false);
      mesh.geometry.setDrawRange(0, Math.round(progress * 64) * 60);
    });
  }
  function redraw() {
    if (!tick) tick = requestAnimationFrame(draw);
  }
  function draw(now) {
    tick = 0;
    const delta = last ? Math.min(now - last, 64) : 0;
    last = now;
    if (spinning) {
      angle += delta * 0.00047;
      redraw();
    }
    if (from) {
      let f = reduce ? 1 : clamp((now - started) / 850, 0, 1);
      f = f * f * (3 - 2 * f);
      apply(to.map((row, i) => row.map((v, k) => from[i][k] * (1 - f) + v * f)));
      if (f >= 1) from = null;
      else redraw();
    }
    const target = stacked ? new V(...state[10]) : new V(0, B ? 0 : 2, B ? -2 : 2);
    const complete = stacked ? 0 : state[7][3];
    const pitch = clamp(elev + (B ? -1.68 : 0.36) * complete, -1.55, 1.55);
    const orbit = stacked ? angle + state[7][3] : angle - (B ? 0.51 : 0.43) * complete;
    cam.position
      .set(
        Math.sin(orbit) * Math.cos(pitch),
        stacked ? Math.sin(pitch) : -Math.cos(orbit) * Math.cos(pitch),
        stacked ? Math.cos(orbit) * Math.cos(pitch) : Math.sin(pitch),
      )
      .multiplyScalar(145)
      .add(target);
    cam.lookAt(target);
    const span = stacked
      ? Math.max(state[10][3], (state[10][4] * H) / W)
      : Math.max((((B ? 60 : 67) * H) / W) * 1.2, B ? 66 : 64);
    const size = span / (zoom * 2);
    cam.left = (-size * W) / H;
    cam.right = (size * W) / H;
    cam.top = size;
    cam.bottom = -size;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    shadows.forEach(([mesh]) => (mesh.visible = pitch > 0.15));
    gl.render(scene, cam);
    frames++;
    const visible = hasLabels && !spinning && zoom <= 1.19 && W > 515 && complete < 0.5;
    labelLayer.style.display = visible ? '' : 'none';
    leaders.forEach(([g, point, name, x, y, el], i) => {
      const show = visible && (!stacked || assembly.showLabel(i, mode, step, orbit));
      el.hidden = !show;
      if (stacked)
        for (const item of [2 * i, 2 * i + 1]) labelLayer.children[item].style.display = show ? '' : 'none';
      if (!show) return;
      const vec = new V(...point).applyMatrix4(g.matrixWorld).project(cam),
        ax = ((vec.x + 1) * W) / 2,
        ay = ((1 - vec.y) * H) / 2;
      const tx = W * x,
        ty = H * y;
      el.style.left = tx + 'px';
      el.style.top = ty + 'px';
      const p = labelLayer.children[2 * i],
        dot = labelLayer.children[2 * i + 1];
      p.setAttribute('d', `M${tx} ${ty} H${tx + (ax - tx) * 0.55} L${ax} ${ay}`);
      dot.setAttribute('cx', ax);
      dot.setAttribute('cy', ay);
    });
  }
  function sync() {
    view.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === mode));
    q('[data-view="spin"]').setAttribute('aria-pressed', spinning);
    q('[data-view="labels"]').setAttribute('aria-pressed', hasLabels);
  }
  function change(index, how, replay = false) {
    const prev = mode;
    if (stacked && how === 'step' && !replay) reset();
    step = index;
    mode = how;
    spinning = false;
    to = pose(step, mode);
    from =
      replay || (index === 1 && prev === 'full' && how === 'step')
        ? pose(Math.max(0, index - 1), index ? 'step' : mode === 'full' ? 'split' : 'full')
        : state;
    if (!from) {
      apply(to);
      from = pose(0, B || D ? 'full' : 'split');
    }
    started = performance.now();
    sync();
    redraw();
  }
  function magnify(r) {
    zoom = clamp(zoom * r, 0.56, 3.4);
    redraw();
  }
  function reset() {
    zoom = 1;
    angle = C ? -0.575 : D ? -0.53 : B ? 0.62 : 0.48;
    elev = C ? 0.255 : D ? 0.29 : B ? 0.63 : 0.99;
    spinning = false;
    sync();
    redraw();
  }
  on(view, 'click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    if (b.dataset.mode) {
      if (stacked) reset();
      change(step, b.dataset.mode, b.dataset.mode === mode);
      return;
    }
    switch (b.dataset.view) {
      case 'in':
        magnify(1.2);
        break;
      case 'out':
        magnify(1 / 1.2);
        break;
      case 'reset':
        reset();
        break;
      case 'spin':
        spinning = !spinning;
        break;
      case 'labels':
        hasLabels = !hasLabels;
        break;
    }
    sync();
    redraw();
  });
  const fingers = new Map();
  const separation = () => {
    const [a, b] = [...fingers.values()];
    return Math.hypot(a[0] - b[0], a[1] - b[1]);
  };
  on(canvas, 'pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    spinning = false;
    sync();
  });
  on(canvas, 'pointermove', (e) => {
    if (!fingers.has(e.pointerId)) return;
    const [x, y] = fingers.get(e.pointerId),
      old = fingers.size === 2 ? separation() : 0;
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (old) magnify(separation() / old);
    else {
      angle -= (e.clientX - x) * 0.009;
      elev = clamp(elev + (e.clientY - y) * 0.009, -1.55, 1.55);
      redraw();
    }
  });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'])
    on(canvas, ev, (e) => fingers.delete(e.pointerId));
  on(
    canvas,
    'wheel',
    (e) => {
      e.preventDefault();
      magnify(Math.exp(-e.deltaY * 0.001));
    },
    { passive: false },
  );
  on(canvas, 'keydown', (e) => {
    switch (e.key) {
      case 'ArrowUp':
        elev += 0.13;
        break;
      case 'ArrowDown':
        elev -= 0.13;
        break;
      case 'ArrowLeft':
        angle += 0.15;
        break;
      case 'ArrowRight':
        angle -= 0.15;
        break;
      case '+':
      case '=':
        magnify(1.2);
        break;
      case '-':
        magnify(1 / 1.2);
        break;
      case 'Home':
        reset();
        break;
      default:
        return;
    }
    e.preventDefault();
    elev = clamp(elev, -1.55, 1.55);
    redraw();
  });
  function resize() {
    W = Math.max(1, view.clientWidth);
    H = Math.max(1, view.clientHeight);
    gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    gl.setSize(W, H, false);
    redraw();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(view);
  resize();
  change(0, mode);
  return {
    step(index, replay = false) {
      change(index, index ? 'step' : B || stacked ? 'split' : 'full', replay);
    },
    dispose() {
      clean.abort();
      ro.disconnect();
      cancelAnimationFrame(tick);
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.map?.dispose();
        o.material?.dispose();
        o.shadow?.dispose();
      });
      geometries.forEach((geo) => geo.dispose());
      gl.dispose();
      gl.forceContextLoss?.();
    },
  };
};
