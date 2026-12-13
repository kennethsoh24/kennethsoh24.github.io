import * as T from "../public/vendor/three.module.min.js";
import { GRID } from "./map.js";
function randomSeed(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
function surface(w, h, paint) {
  let canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext("2d"));
  let texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}
const rng = randomSeed(279);
const choice = (arr) => arr[Math.floor(rng() * arr.length)];
function facade(variant) {
  return surface(256, 512, (c) => {
    c.fillStyle = ["#22333f", "#323044", "#253a43", "#263445"][variant];
    c.fillRect(0, 0, 256, 512);
    const lit = [
      "#47a2ae",
      "#9de1da",
      "#408399",
      "#b1bdb3",
      "#dbba89",
      "#3798a1",
    ];
    for (let y = 0; y < 512; y += 16) {
      c.fillStyle = "#101f2b";
      c.fillRect(0, y + 12, 256, 2);
      for (let x = 0; x < 256; x += 16) {
        const col =
          rng() < 0.5 ? choice(lit) : choice(["#173443", "#224553", "#284c59"]);
        c.fillStyle = col;
        c.fillRect(x + 2, y + 2, 11, 9);
        c.fillStyle = "#182f3d";
        c.fillRect(x + 7, y + 2, 1, 9);
        if (rng() < 0.13) {
          c.fillStyle = "#35505a";
          c.fillRect(x + 1, y + 8, 12, 4);
        }
      }
    }
    for (let i = 0; i < 4; i++) {
      c.fillStyle = "#17252d";
      c.fillRect(i * 64, 0, 4, 512);
      c.fillStyle = "#43515b";
      c.fillRect(i * 64 + 4, 0, 1, 512);
    }
  });
}
// High dynamic range skyline lighting for the interceptor's polished metal surfaces.
function cityReflections(renderer) {
  const w = 128,
    h = 64,
    data = new Float32Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const u = x / w,
        v = y / h;
      const strip = (center, width) =>
        Math.max(0, 1 - Math.abs(u - center) / width);
      const band = (center, width) =>
        Math.max(0, 1 - Math.abs(v - center) / width);
      const key = strip(0.22, 0.13) * band(0.62, 0.24) * 5.5;
      const rim = strip(0.71, 0.16) * band(0.57, 0.21) * 4.8;
      const roof = band(0.865, 0.09) * 1.8;
      const horizon = band(0.48, 0.1) * (0.5 + 0.5 * Math.sin(x * 0.62)) ** 7;
      const k = (x + y * w) * 4;
      data[k] = 0.065 + key * 0.9 + rim * 0.91 + roof * 0.7 + horizon * 0.95;
      data[k + 1] =
        0.078 + key * 0.96 + rim * 0.41 + roof * 0.77 + horizon * 0.66;
      data[k + 2] = 0.13 + key + rim * 1.3 + roof * 1.18 + horizon * 1.43;
      data[k + 3] = 1;
    }
  const source = new T.DataTexture(data, w, h, T.RGBAFormat, T.FloatType);
  source.mapping = T.EquirectangularReflectionMapping;
  source.needsUpdate = true;
  const pmrem = new T.PMREMGenerator(renderer),
    env = pmrem.fromEquirectangular(source);
  source.dispose();
  pmrem.dispose();
  return env.texture;
}
export function buildCity(scene, renderer) {
  scene.environment = cityReflections(renderer);
  scene.background = new T.Color(0x15394b);
  scene.fog = new T.FogExp2(0x315c70, 0.0054);
  scene.add(new T.HemisphereLight(0xc5faff, 0x928fa8, 1.48));
  const sun = new T.DirectionalLight(0xffe0ad, 2.1);
  sun.position.set(-70, 100, 60);
  scene.add(sun);
  const rim = new T.DirectionalLight(0x49b8fc, 1.05);
  rim.position.set(45, 35, -60);
  scene.add(rim);
  const common = new T.BoxGeometry(),
    batches = new Map(),
    matrix = new T.Object3D();
  const mat = (color) => new T.MeshLambertMaterial({ color });
  const raw = (color) => new T.MeshBasicMaterial({ color });
  const trim = mat(0x273d49),
    pave = mat(0x485a60),
    dark = mat(0x1c2c38),
    pole = mat(0x506778),
    light = raw(0x97ebe7),
    warm = raw(0xffc36b),
    line = raw(0xa1a599),
    yellow = raw(0xcaa450),
    pink = raw(0xfa86ae);
  function add(material, x, y, z, w, h, d) {
    if (!batches.has(material)) batches.set(material, []);
    matrix.position.set(x, y, z);
    matrix.scale.set(w, h, d);
    matrix.updateMatrix();
    batches.get(material).push(matrix.matrix.clone());
  }
  const roadTex = surface(256, 256, (c) => {
    c.fillStyle = "#263a45";
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 6200; i++) {
      c.fillStyle = choice(["#293b46", "#31434c", "#273742", "#213540"]);
      c.fillRect(rng() * 256, rng() * 256, 1 + rng() * 5, 1);
    }
  });
  roadTex.wrapS = roadTex.wrapT = T.RepeatWrapping;
  roadTex.repeat.set(28, 28);
  add(
    new T.MeshLambertMaterial({ map: roadTex }),
    0,
    -0.18,
    0,
    1000,
    0.3,
    1000,
  );
  const wall = Array.from(
    { length: 4 },
    (_, i) => new T.MeshBasicMaterial({ map: facade(i), color: 0xcadce0 }),
  );
  const faceMats = wall.map((m) => [m, m, trim, trim, m, m]);
  const wetTexture = surface(96, 256, (c) => {
    for (let y = 0; y < 256; y++) {
      const fade = Math.sin((Math.PI * y) / 256);
      for (let k = 0; k < 4; k++) {
        c.fillStyle = "rgba(255,255,255," + rng() * 0.3 * fade + ")";
        let w = 3 + rng() * 44 * fade;
        c.fillRect(48 - w / 2 + (rng() - 0.5) * 24, y, w, 1);
      }
    }
  });
  const glints = [0x61e9dc, 0xf57faf, 0xffbf53].map(
    (color) =>
      new T.MeshBasicMaterial({
        color,
        map: wetTexture,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
  );
  const shutters = surface(128, 96, (c) => {
    c.fillStyle = "#263a42";
    c.fillRect(0, 0, 128, 96);
    for (let n = 0; n < 96; n += 5) {
      c.fillStyle = "#46525a";
      c.fillRect(0, n, 128, 1);
    }
    c.fillStyle = "#172c35";
    c.fillRect(55, 0, 4, 96);
  });
  const shutterMat = new T.MeshBasicMaterial({
    map: shutters,
    color: 0xb9cac8,
  });
  const signs = [
    "新九龍",
    "電 玩",
    "冰 室",
    "月 光",
    "旅 社",
    "夜 市",
    "機 庫",
    "電 子",
    "星 河",
    "維 修",
    "海 港",
    "唱 片",
  ];
  const signsMat = signs.map((str, i) => {
    const tex = surface(96, 256, (c) => {
      let bg = ["#06454e", "#552542", "#493a1a", "#182d55"][i % 4],
        fg = ["#75fff0", "#ff8ada", "#ffdb7a", "#a9d8ff"][i % 4];
      c.fillStyle = bg;
      c.fillRect(0, 0, 96, 256);
      c.strokeStyle = fg;
      c.lineWidth = 3;
      c.strokeRect(4, 4, 88, 248);
      c.fillStyle = fg;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.font = "900 59px sans-serif";
      let a = Array.from(str.replaceAll(" ", ""));
      a.forEach((l, j) =>
        c.fillText(l, 48, 124 + (j - (a.length - 1) / 2) * 70),
      );
    });
    return new T.MeshBasicMaterial({ map: tex });
  });
  for (let i = -3; i < 3; i++)
    for (let j = -3; j < 3; j++) {
      const cx = (i + 0.5) * GRID,
        cz = (j + 0.5) * GRID;
      add(pave, cx, 0.05, cz, 40, 0.24, 40);
      for (const dx of [-9.5, 9.5])
        for (const dz of [-9.5, 9.5]) {
          const x = cx + dx,
            z = cz + dz,
            w = 16 + rng() * 2,
            d = 16 + rng() * 2,
            h = 13 + rng() * 40;
          add(choice(faceMats), x, h / 2 + 3, z, w, h, d);
          add(trim, x, 3.5, z, w + 0.6, 0.6, d + 0.6);
          add(dark, x, 1.65, z, w, 3.3, d);
          add(trim, x, h + 3.16, z, w + 0.45, 0.36, d + 0.45);
          add(dark, x, h + 4, z, w * 0.48, 1.9, d * 0.38);
          add(pole, x + 3, h + 5.2, z + 2, 0.12, 4, 0.12);
          const sign = choice(signsMat),
            glow = choice([light, warm, pink]);
          const side = Math.sign(dx),
            end = Math.sign(dz);
          add(
            sign,
            x + side * (w / 2 + 0.55),
            6.3,
            z + end * 3,
            1.22,
            6.8,
            0.7,
          );
          add(glow, x, 3.05, z + end * (d / 2 + 0.08), w * 0.8, 0.17, 0.14);
          add(glow, x + side * (w / 2 + 0.08), 2.6, z, 0.14, 0.18, d * 0.73);
          for (let q = -1; q <= 1; q++) {
            add(
              q === 0 ? shutterMat : glassMat,
              x + q * 4.1,
              1.5,
              z + end * (d / 2 + 0.05),
              3.5,
              2.3,
              0.15,
            );
            add(
              q === 0 ? shutterMat : glassMat,
              x + side * (w / 2 + 0.05),
              1.5,
              z + q * 4.1,
              0.15,
              2.3,
              3.5,
            );
            add(
              trim,
              x + side * (w / 2 + 0.18),
              1.2,
              z + q * 4.1,
              0.13,
              0.09,
              3.5,
            );
          }
          add(trim, x + side * (w / 2 + 0.32), 2.9, z, 0.8, 0.19, d * 0.78);
          add(
            choice(glints),
            x + side * (w / 2 + 2.3),
            0.046,
            z,
            3.3,
            0.01,
            d * 0.92,
          );
          add(
            choice(glints),
            x,
            0.046,
            z + end * (d / 2 + 2.2),
            w * 0.74,
            0.01,
            3.8,
          );
          if (rng() < 0.56) {
            add(
              glow,
              x + side * (w / 2 + 0.1),
              h * 0.6,
              z + end * (d / 2 - 0.12),
              0.13,
              h * 0.64,
              0.2,
            );
          }
        }
      for (let q = -1; q <= 1; q++) {
        add(line, cx + q * 10, 0.003, j * GRID + 4.6, 3.4, 0.036, 0.11);
        add(line, i * GRID - 4.6, 0.003, cz + q * 10, 0.11, 0.036, 3.4);
      }
      for (const off of [-0.14, 0.14]) {
        add(yellow, cx, 0.003, j * GRID + off, 36, 0.04, 0.09);
        add(yellow, i * GRID + off, 0.003, cz, 0.09, 0.04, 36);
      }
      for (let n = -3; n <= 3; n++) {
        add(line, i * GRID + 10.0, 0.012, j * GRID + n * 1.4, 2, 0.04, 0.6);
        add(line, i * GRID + n * 1.4, 0.012, j * GRID + 10, 0.6, 0.04, 2);
      }
      add(pole, i * GRID + 8.5, 3.1, cz, 0.16, 6.2, 0.16);
      add(pole, i * GRID + 7.3, 6.2, cz, 2.6, 0.16, 0.16);
      add(light, i * GRID + 6.2, 6.08, cz, 0.94, 0.16, 0.36);
      add(pole, cx, 3.1, j * GRID - 8.5, 0.16, 6.2, 0.16);
      add(light, cx, 6.12, j * GRID - 7.2, 0.4, 0.19, 2.6);
      if ((i + j) % 3 === 0) {
        add(dark, cx, 9.7, j * GRID, 3.25, 0.55, 22);
        add(pole, cx - 1.6, 11, j * GRID, 0.14, 2.4, 22);
        add(light, cx - 1.63, 11.9, j * GRID, 0.16, 0.1, 22);
        add(pole, cx + 1.6, 11, j * GRID, 0.14, 2.4, 22);
      }
    }
  for (let i = 0; i < 94; i++) {
    let a = rng() * Math.PI * 2,
      r = 240 + rng() * 160,
      h = 20 + rng() * 111,
      x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    add(choice(faceMats), x, h / 2, z, 10 + rng() * 18, h, 13 + rng() * 21);
    if (i % 4 === 0) add(light, x, h + 1, z, 0.6, 2, 0.6);
  }
  for (const [material, matrices] of batches) {
    const mesh = new T.InstancedMesh(common, material, matrices.length);
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.computeBoundingSphere();
    scene.add(mesh);
  }
  const moon = new T.Mesh(
    new T.SphereGeometry(15, 24, 16),
    new T.MeshBasicMaterial({ color: 0xbff9ed, fog: false }),
  );
  moon.position.set(-86, 117, -290);
  scene.add(moon);
  const skyPoints = [];
  for (let i = 0; i < 430; i++) {
    let a = rng() * Math.PI * 2,
      d = 320;
    skyPoints.push(Math.cos(a) * d, 40 + rng() * 170, Math.sin(a) * d);
  }
  let skyGeo = new T.BufferGeometry();
  skyGeo.setAttribute("position", new T.Float32BufferAttribute(skyPoints, 3));
  scene.add(
    new T.Points(
      skyGeo,
      new T.PointsMaterial({ color: 0xa5dbe4, size: 0.28, fog: false }),
    ),
  );
  // Traffic shares geometry and materials so the city remains inexpensive on mobile.
  const traffic = [],
    trafficParts = new Map();
  const paints = [0x949498, 0xc88e35, 0x9c4457, 0x4f7d87, 0xaeb6a2].map(mat);
  for (let n = 0; n < 18; n++) {
    let g = new T.Group();
    let paint = choice(paints);
    function component(m, x, y, z, w, h, d) {
      const local = new T.Matrix4().makeScale(w, h, d).setPosition(x, y, z);
      if (!trafficParts.has(m)) trafficParts.set(m, []);
      trafficParts.get(m).push({ g, local });
    }
    component(paint, 0, 0.66, 0, 1.76, 0.63, 3.82);
    component(glassMat, 0, 1.16, 0.11, 1.43, 0.46, 1.85);
    component(paint, 0, 1.42, 0.11, 1.45, 0.09, 1.62);
    for (const s of [-1, 1]) {
      component(warm, s * 0.56, 0.71, -1.928, 0.42, 0.17, 0.05);
      component(pink, s * 0.6, 0.7, 1.93, 0.35, 0.12, 0.05);
      for (const end of [-1, 1])
        component(dark, s * 0.84, 0.36, end * 1.17, 0.18, 0.57, 0.64);
    }
    const horizontal = n % 2 === 0,
      dir = n % 4 < 2 ? 1 : -1,
      lane = ((n % 7) - 3) * GRID + dir * 3.0,
      pos = -166 + ((n * 29) % 330);
    traffic.push({ g, horizontal, dir, lane, pos, speed: 4 + (n % 5) });
    scene.add(g);
  }
  const movingMeshes = [];
  for (const [material, parts] of trafficParts) {
    const mesh = new T.InstancedMesh(common, material, parts.length);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled = false;
    scene.add(mesh);
    movingMeshes.push({ mesh, parts });
  }
  const tempMatrix = new T.Matrix4();
  return {
    traffic,
    update(dt) {
      for (const car of traffic) {
        car.pos += car.dir * car.speed * dt;
        if (car.pos > 174) car.pos = -174;
        if (car.pos < -174) car.pos = 174;
        car.g.position.set(
          car.horizontal ? car.pos : car.lane,
          0,
          car.horizontal ? car.lane : car.pos,
        );
        car.g.rotation.y =
          (car.horizontal ? Math.PI / 2 : 0) + (car.dir === 1 ? Math.PI : 0);
        car.g.updateMatrix();
      }
      for (const { mesh, parts } of movingMeshes) {
        parts.forEach(({ g, local }, i) =>
          mesh.setMatrixAt(i, tempMatrix.multiplyMatrices(g.matrix, local)),
        );
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
const glassMat = new T.MeshLambertMaterial({
  color: 0x397481,
  emissive: 0x112f38,
});
