import * as T from "../public/vendor/three.module.min.js";
const rubber = new T.MeshLambertMaterial({ color: 0x131c23 }),
  steel = new T.MeshLambertMaterial({ color: 0x617881, flatShading: true }),
  glass = new T.MeshPhongMaterial({
    color: 0x28273c,
    emissive: 0x0b0a1c,
    shininess: 90,
  }),
  light = new T.MeshBasicMaterial({ color: 0xe1b6ff }),
  rear = new T.MeshBasicMaterial({ color: 0xf84d96 });
const Y = new T.Vector3(0, 1, 0);
const gem = new T.OctahedronGeometry(1, 0);
function makeBlade() {
  const pos = [],
    idx = [];
  for (const [y, w, d] of [
    [0, 0.37, 0.42],
    [0.23, 0.53, 0.57],
    [0.58, 0.39, 0.41],
    [1, 0.018, 0.028],
  ]) {
    for (const [x, z] of [
      [-w, 0],
      [-w * 0.64, -d * 0.68],
      [w * 0.08, -d],
      [w, -d * 0.1],
      [w * 0.79, d * 0.54],
      [-w * 0.44, d * 0.61],
    ])
      pos.push(x, y, z);
  }
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 6; i++) {
      let a = j * 6 + i,
        b = j * 6 + ((i + 1) % 6);
      idx.push(a, a + 6, b, b, a + 6, b + 6);
    }
  for (let i = 1; i < 5; i++) idx.push(0, i, i + 1, 18, 19 + i, 18 + i);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const result = g.toNonIndexed();
  g.dispose();
  result.computeVertexNormals();
  return result;
}
const bladeGeo = makeBlade();
const box = new T.BoxGeometry(),
  joint = new T.IcosahedronGeometry(0.5, 1),
  wheelGeo = new T.CylinderGeometry(0.51, 0.51, 0.34, 14);
export function cutBox(w, h, d, bevel = 0.15, top = 0.88) {
  const pos = [],
    idx = [];
  for (const [y, f] of [
    [-h / 2, 0.91],
    [-h * 0.27, 1],
    [h * 0.28, 1],
    [h / 2, top],
  ]) {
    let x = (w * f) / 2,
      z = (d * f) / 2,
      k = Math.min(x, z) * bevel * 2;
    for (const [a, b] of [
      [-x + k, -z],
      [x - k, -z],
      [x, -z + k],
      [x, z - k],
      [x - k, z],
      [-x + k, z],
      [-x, z - k],
      [-x, -z + k],
    ])
      pos.push(a, y, b);
  }
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 8; i++) {
      let a = j * 8 + i,
        b = j * 8 + ((i + 1) % 8);
      idx.push(a, a + 8, b, b, a + 8, b + 8);
    }
  for (let i = 1; i < 7; i++) idx.push(0, i, i + 1, 24, 25 + i, 24 + i);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const out = g.toNonIndexed();
  out.computeVertexNormals();
  g.dispose();
  return out;
}
function part(parent, geo, mat, x, y, z) {
  const m = new T.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
function cube(parent, mat, x, y, z, w, h, d) {
  const m = part(parent, box, mat, x, y, z);
  m.scale.set(w, h, d);
  return m;
}
function plate(group, mat, x, y, z, w, h, d, rot = 0) {
  const m = part(group, cutBox(w, h, d), mat, x, y, z);
  m.rotation.z = rot;
  return m;
}
// Cross sections give the interceptor a low pointed nose, broad haunches and a sloping roof.
function coachwork(parent, material, sections) {
  const pos = [],
    idx = [];
  for (const [z, w, bottom, top] of sections) {
    const bevel = Math.min(0.13, (top - bottom) * 0.32);
    for (const [x, y] of [
      [-w * 0.83, bottom],
      [-w, bottom + bevel],
      [-w, top - bevel],
      [-w * 0.82, top],
      [w * 0.82, top],
      [w, top - bevel],
      [w, bottom + bevel],
      [w * 0.83, bottom],
    ])
      pos.push(x, y, z);
  }
  for (let j = 0; j < sections.length - 1; j++)
    for (let i = 0; i < 8; i++) {
      const a = j * 8 + i,
        b = j * 8 + ((i + 1) % 8);
      idx.push(a, a + 8, b, b, a + 8, b + 8);
    }
  const last = (sections.length - 1) * 8;
  for (let i = 1; i < 7; i++)
    idx.push(0, i, i + 1, last, last + i + 1, last + i);
  const geom = new T.BufferGeometry();
  geom.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geom.setIndex(idx);
  const flat = geom.toNonIndexed();
  flat.computeVertexNormals();
  geom.dispose();
  return part(parent, flat, material, 0, 0, 0);
}
function assembly(parent, x, y, z) {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
function tire(parent) {
  const g = new T.Group();
  parent.add(g);
  const tire = part(g, wheelGeo, rubber, 0, 0, 0);
  tire.rotation.z = Math.PI / 2;
  const rim = part(
    g,
    new T.CylinderGeometry(0.32, 0.32, 0.355, 10),
    steel,
    0,
    0,
    0,
  );
  rim.rotation.z = Math.PI / 2;
  const hub = part(
    g,
    new T.CylinderGeometry(0.17, 0.17, 0.37, 6),
    rubber,
    0,
    0,
    0,
  );
  hub.rotation.z = Math.PI / 2;
  return g;
}
export function makeRig(color) {
  const root = new T.Group(),
    mech = assembly(root, 0, 0, 0),
    car = assembly(root, 0, 0, 0);
  const paint = new T.MeshStandardMaterial({
    color,
    flatShading: true,
    metalness: 0.86,
    roughness: 0.25,
  });
  const black = new T.MeshLambertMaterial({
    color: 0x29333c,
    flatShading: true,
  });
  plate(car, black, 0, 0.48, 0, 2.42, 0.52, 4.72);
  coachwork(car, paint, [
    [-2.64, 0.52, 0.46, 0.64],
    [-2.36, 1.04, 0.43, 0.85],
    [-1.47, 1.28, 0.42, 1.1],
    [-0.63, 1.13, 0.44, 1.15],
    [0.47, 1.15, 0.44, 1.13],
    [1.42, 1.3, 0.46, 1.19],
    [2.34, 1.17, 0.49, 1.01],
  ]);
  coachwork(car, glass, [
    [-0.98, 0.9, 1.05, 1.07],
    [-0.31, 0.77, 1.07, 1.62],
    [0.51, 0.78, 1.08, 1.7],
    [1.43, 0.95, 1.06, 1.13],
  ]);
  plate(car, paint, 0, 1.68, 0.32, 1.34, 0.09, 0.77);
  for (let j = 0; j < 5; j++) {
    const vent = cube(
      car,
      black,
      0,
      1.52 - j * 0.073,
      0.72 + j * 0.128,
      1.45 + j * 0.045,
      0.055,
      0.14,
    );
    vent.rotation.x = 0.35;
  }
  for (const s of [-1, 1]) {
    cube(car, black, s * 0.3, 1.728, 0.32, 0.09, 0.018, 0.64);
    plate(car, paint, s * 1.13, 0.96, -1.37, 0.43, 0.42, 1.76);
    plate(car, paint, s * 1.13, 0.94, 1.4, 0.43, 0.43, 1.62);
    cube(car, black, s * 1.238, 0.68, 0, 0.075, 0.16, 1.88);
    cube(car, light, s * 0.83, 0.92, -2.33, 0.52, 0.13, 0.09);
    cube(car, rear, s * 0.8, 0.91, 2.33, 0.66, 0.14, 0.08);
    cube(car, steel, s * 0.69, 1.15, 1.95, 0.12, 0.3, 0.13);
    cube(car, black, s * 1.12, 1.28, -0.38, 0.34, 0.13, 0.22);
  }
  plate(car, black, 0, 1.33, 2.02, 2.52, 0.13, 0.4);
  cube(car, black, 0, 0.65, 2.44, 1.18, 0.23, 0.06);
  cube(car, light, 0, 0.73, 2.481, 0.5, 0.15, 0.02);
  cube(car, black, 0, 0.66, -2.43, 1.27, 0.17, 0.05);
  for (let k = 0; k < 5; k++)
    cube(car, steel, (k - 2) * 0.24, 0.66, -2.465, 0.046, 0.13, 0.05);
  const paints = {
    steel: new T.MeshStandardMaterial({
      color: 0x78879b,
      metalness: 0.84,
      roughness: 0.28,
      flatShading: true,
    }),
    chrome: new T.MeshStandardMaterial({
      color: 0xd0dae5,
      metalness: 0.88,
      roughness: 0.2,
      flatShading: true,
    }),
    dark: new T.MeshStandardMaterial({
      color: 0x20232f,
      metalness: 0.76,
      roughness: 0.31,
      flatShading: true,
    }),
    core: new T.MeshBasicMaterial({ color: 0xd568ff }),
    hot: new T.MeshBasicMaterial({ color: 0xf1d1ff }),
  };
  const { steel: alloy, chrome, dark, core, hot } = paints;
  const chest = assembly(mech, 0, 3.49, 0);
  function rod(parent, material, a, b, r0, r1 = r0, sides = 8) {
    const start = new T.Vector3(...a),
      end = new T.Vector3(...b),
      dir = end.clone().sub(start);
    const mesh = part(
      parent,
      new T.CylinderGeometry(r1, r0, dir.length(), sides),
      material,
      0,
      0,
      0,
    );
    mesh.position.copy(start).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(Y, dir.normalize());
    return mesh;
  }
  function blade(parent, material, a, b, w, d, side = 1) {
    const m = part(parent, bladeGeo, material, 0, 0, 0);
    const start = new T.Vector3(...a),
      dir = new T.Vector3(...b).sub(start);
    m.position.copy(start);
    m.scale.set(w * side, dir.length(), d);
    m.quaternion.setFromUnitVectors(Y, dir.normalize());
    return m;
  }
  function diamond(parent, material, pos, w, h, d) {
    const m = part(parent, gem, material, ...pos);
    m.scale.set(w, h, d);
    return m;
  }
  // A layered spine and a suspended reactor are visible between the automotive shell pieces.
  diamond(chest, dark, [0, 0, 0.02], 1.05, 0.88, 0.55);
  rod(mech, dark, [0, 1.95, 0.02], [0, 3.88, 0.05], 0.28, 0.47);
  for (let i = 0; i < 4; i++) {
    const y = 2.27 + i * 0.2;
    for (const s of [-1, 1]) {
      blade(
        mech,
        i % 2 ? alloy : chrome,
        [s * (0.5 + i * 0.047), y + 0.17, -0.1],
        [s * 0.09, y - 0.09, -0.39],
        0.22,
        0.18,
        s,
      );
      blade(
        mech,
        dark,
        [s * 0.48, y + 0.19, 0.12],
        [s * 0.14, y - 0.03, 0.43],
        0.23,
        0.16,
        s,
      );
      rod(
        mech,
        chrome,
        [s * 0.31, y, 0.16],
        [s * 0.35, y + 0.23, 0.18],
        0.044,
        0.037,
      );
    }
    plate(mech, alloy, 0, y, 0.44, 0.23, 0.14, 0.16);
  }
  diamond(mech, dark, [0, 2.06, 0], 0.82, 0.46, 0.48);
  blade(mech, paint, [0, 2.35, -0.27], [0, 1.73, -0.4], 0.57, 0.29);
  const reactor = assembly(chest, 0, 0.1, -0.53);
  const rim = part(
    reactor,
    new T.TorusGeometry(0.255, 0.057, 6, 10),
    chrome,
    0,
    0,
    0,
  );
  rim.rotation.z = 0.3;
  diamond(reactor, core, [0, 0, -0.01], 0.216, 0.226, 0.16);
  diamond(reactor, hot, [0, 0, -0.12], 0.084, 0.105, 0.08);
  const head = assembly(mech, 0, 4.52, -0.015);
  diamond(head, dark, [0, 0.02, 0], 0.46, 0.53, 0.36);
  blade(head, alloy, [0, 0.41, -0.04], [0, -0.29, -0.36], 0.46, 0.28);
  blade(head, chrome, [0, 0.21, -0.32], [0, -0.14, -0.46], 0.14, 0.15);
  blade(head, paint, [0, 0.25, 0.06], [0, 0.77, 0.23], 0.29, 0.27);
  for (const s of [-1, 1]) {
    blade(
      head,
      paint,
      [s * 0.25, -0.02, 0.02],
      [s * 0.48, 0.63, 0.27],
      0.26,
      0.26,
      s,
    );
    blade(
      head,
      chrome,
      [s * 0.26, 0.18, -0.2],
      [s * 0.48, 0.44, 0.1],
      0.15,
      0.15,
      s,
    );
    blade(
      head,
      alloy,
      [s * 0.35, 0.01, -0.14],
      [s * 0.14, -0.34, -0.36],
      0.2,
      0.19,
      s,
    );
    blade(
      head,
      dark,
      [s * 0.34, 0.13, -0.28],
      [s * 0.047, 0.015, -0.388],
      0.12,
      0.1,
      s,
    );
    rod(
      head,
      core,
      [s * 0.31, 0.1, -0.355],
      [s * 0.065, 0.025, -0.422],
      0.038,
      0.023,
      4,
    );
    for (let j = 0; j < 3; j++)
      rod(
        head,
        chrome,
        [s * (0.1 + j * 0.049), -0.11, -0.36],
        [s * (0.07 + j * 0.035), -0.24, -0.39],
        0.02,
        0.012,
        5,
      );
    blade(
      chest,
      paint,
      [s * 0.92, 0.55, 0.02],
      [s * 0.34, -0.15, -0.51],
      0.58,
      0.31,
      s,
    );
    blade(
      chest,
      chrome,
      [s * 0.83, 0.52, -0.11],
      [s * 0.36, 0.02, -0.6],
      0.18,
      0.14,
      s,
    );
    rod(chest, alloy, [s * 0.21, 0.64, 0.07], [s * 1.13, 0.51, 0], 0.11, 0.16);
    for (let i = 0; i < 3; i++)
      blade(
        chest,
        i === 1 ? chrome : alloy,
        [s * (0.36 + i * 0.22), 0.1, 0.37],
        [s * (0.19 + i * 0.19), -0.53, 0.43],
        0.19,
        0.2,
        s,
      );
  }
  const legs = [],
    arms = [];
  for (const s of [-1, 1]) {
    const leg = assembly(mech, s * 0.49, 2.04, 0);
    legs.push(leg);
    diamond(leg, dark, [0, -0.06, 0], 0.38, 0.27, 0.32);
    rod(leg, dark, [0, -0.13, 0], [s * 0.08, -0.91, -0.035], 0.25, 0.19);
    rod(
      leg,
      chrome,
      [s * 0.2, -0.12, 0.13],
      [s * 0.26, -0.73, 0.2],
      0.065,
      0.055,
    );
    blade(
      leg,
      paint,
      [s * 0.1, -0.05, -0.09],
      [s * 0.1, -0.79, -0.27],
      0.54,
      0.32,
      s,
    );
    blade(
      leg,
      alloy,
      [s * 0.3, -0.07, 0.07],
      [s * 0.33, -0.73, -0.11],
      0.28,
      0.21,
      s,
    );
    blade(
      leg,
      chrome,
      [-s * 0.13, -0.11, -0.08],
      [-s * 0.1, -0.73, -0.24],
      0.18,
      0.17,
      s,
    );
    diamond(leg, dark, [s * 0.08, -0.9, -0.04], 0.27, 0.23, 0.26);
    blade(
      leg,
      chrome,
      [s * 0.06, -0.78, -0.22],
      [s * 0.08, -1.11, -0.36],
      0.42,
      0.2,
      s,
    );
    rod(leg, dark, [s * 0.07, -1.03, 0.07], [s * 0.1, -1.79, 0.02], 0.22, 0.15);
    blade(
      leg,
      paint,
      [s * 0.13, -0.97, 0.01],
      [s * 0.09, -1.83, -0.2],
      0.66,
      0.48,
      s,
    );
    blade(
      leg,
      alloy,
      [s * 0.23, -1.1, 0.14],
      [s * 0.45, -0.92, 0.3],
      0.32,
      0.21,
      s,
    );
    for (const t of [-1, 1]) {
      rod(
        leg,
        chrome,
        [s * 0.12 + t * 0.15, -1.04, 0.24],
        [s * 0.11 + t * 0.12, -1.7, 0.19],
        0.055,
        0.045,
      );
      blade(
        leg,
        chrome,
        [s * 0.1 + t * 0.26, -1.03, -0.02],
        [s * 0.1 + t * 0.17, -1.73, -0.2],
        0.16,
        0.15,
        s,
      );
    }
    const foot = assembly(leg, s * 0.09, -1.83, -0.06);
    plate(foot, dark, 0, -0.06, -0.07, 0.66, 0.28, 0.93);
    for (const t of [-1, 1])
      blade(
        foot,
        t === s ? chrome : alloy,
        [t * 0.13, 0.06, 0.05],
        [t * 0.24, -0.12, -0.74],
        0.26,
        0.21,
        t,
      );
    const arm = assembly(mech, s * 1.07, 3.98, 0.02);
    arms.push(arm);
    diamond(arm, dark, [s * 0.09, -0.11, 0], 0.48, 0.43, 0.45);
    for (let j = 0; j < 3; j++)
      blade(
        arm,
        j === 1 ? alloy : paint,
        [s * (0.02 + j * 0.06), 0.18 - j * 0.105, 0.04],
        [s * (0.75 - j * 0.035), 0.4 - j * 0.19, 0.27 - j * 0.11],
        0.46 - j * 0.04,
        0.34,
        s,
      );
    rod(arm, dark, [s * 0.1, -0.21, 0], [s * 0.29, -0.78, 0], 0.2, 0.14);
    for (const t of [-1, 1])
      rod(
        arm,
        chrome,
        [s * 0.21 + t * 0.09, -0.26, -0.11],
        [s * 0.32 + t * 0.08, -0.73, -0.1],
        0.065,
        0.044,
      );
    diamond(arm, alloy, [s * 0.31, -0.83, 0], 0.25, 0.24, 0.25);
    rod(arm, dark, [s * 0.31, -0.95, 0], [s * 0.4, -1.51, -0.1], 0.2, 0.14);
    blade(
      arm,
      paint,
      [s * 0.34, -0.89, -0.02],
      [s * 0.41, -1.52, -0.25],
      0.54,
      0.39,
      s,
    );
    blade(
      arm,
      chrome,
      [s * 0.47, -0.92, 0.06],
      [s * 0.68, -0.62, 0.22],
      0.25,
      0.21,
      s,
    );
    blade(
      arm,
      alloy,
      [s * 0.5, -0.96, 0.13],
      [s * 0.69, -1.58, 0.0],
      0.24,
      0.18,
      s,
    );
    plate(arm, dark, s * 0.4, -1.58, -0.07, 0.39, 0.33, 0.43);
    for (let n = 0; n < 4; n++) {
      const x = s * 0.4 + (n - 1.5) * 0.093;
      rod(arm, chrome, [x, -1.69, -0.14], [x, -1.87, -0.2], 0.049, 0.035, 6);
      rod(arm, alloy, [x, -1.87, -0.2], [x, -1.95, -0.3], 0.036, 0.009, 5);
    }
    blade(
      chest,
      alloy,
      [s * 0.29, 0.19, 0.32],
      [s * 1.06, 0.73, 0.55],
      0.4,
      0.31,
      s,
    );
    blade(
      chest,
      chrome,
      [s * 0.41, 0.16, 0.55],
      [s * 0.94, 0.48, 0.66],
      0.15,
      0.13,
      s,
    );
  }
  const shifts = [];
  function moving(node, a, b, ra = [0, 0, 0], rb = [0, 0, 0]) {
    shifts.push({
      node,
      a: new T.Vector3(...a),
      b: new T.Vector3(...b),
      ra,
      rb,
    });
  }
  for (const s of [-1, 1]) {
    const wing = assembly(root, 0, 0, 0);
    blade(wing, paint, [0, 0, 0], [s * 0.06, 0.32, 1.79], 0.73, 0.29, s);
    blade(
      wing,
      chrome,
      [s * 0.085, 0.11, 0.12],
      [s * 0.1, 0.37, 1.71],
      0.19,
      0.12,
      s,
    );
    blade(
      wing,
      glass,
      [-s * 0.06, 0.06, 0.36],
      [-s * 0.25, 0.24, 1.43],
      0.38,
      0.11,
      s,
    );
    rod(
      wing,
      core,
      [s * 0.1, 0.14, 0.32],
      [s * 0.11, 0.29, 1.22],
      0.027,
      0.013,
      5,
    );
    moving(
      wing,
      [s * 1.1, 0.83, -0.74],
      [s * 0.79, 3.65, 0.39],
      [0, 0, 0],
      [-1.02, s * 0.94, -s * 0.35],
    );
    const secondary = assembly(mech, s * 0.79, 3.65, 0.36);
    blade(secondary, dark, [0, 0, 0], [s * 0.84, 0.71, 0.72], 0.34, 0.22, s);
    blade(
      secondary,
      alloy,
      [s * 0.12, 0.13, 0.1],
      [s * 1.12, 0.63, 0.88],
      0.23,
      0.17,
      s,
    );
    const hood = assembly(root, 0, 0, 0);
    plate(hood, paint, 0, 0, 0, 0.98, 0.23, 1.61);
    blade(
      hood,
      alloy,
      [s * 0.24, 0.1, -0.67],
      [-s * 0.16, 0.15, 0.62],
      0.31,
      0.1,
      s,
    );
    rod(
      hood,
      core,
      [-s * 0.25, 0.13, -0.55],
      [-s * 0.33, 0.15, 0.41],
      0.019,
      0.012,
      5,
    );
    cube(hood, light, s * 0.22, 0.08, -0.72, 0.4, 0.1, 0.07);
    moving(
      hood,
      [s * 0.49, 1.135, -1.28],
      [s * 0.48, 3.72, -0.49],
      [0.035, 0, 0],
      [1.1, s * 0.09, -s * 0.17],
    );
    for (const front of [true, false]) {
      const w = tire(root);
      moving(
        w,
        [s * 1.13, 0.51, front ? -1.45 : 1.47],
        front ? [s * 1.47, 3.71, 0.09] : [s * 0.69, 0.77, 0.26],
      );
    }
  }
  function animate(t, walk, phase) {
    const f = t * t * (3 - 2 * t);
    mech.visible = f > 0.001;
    car.visible = f < 0.999;
    mech.scale.setScalar(Math.max(0.001, f));
    mech.position.y = (1 - f) * 0.72;
    car.scale.set(1 - f * 0.65, Math.max(0.001, 1 - f), 1 - f * 0.72);
    car.position.y = f * 2.85;
    for (const { node, a, b, ra, rb } of shifts) {
      node.position.lerpVectors(a, b, f);
      node.rotation.set(...ra.map((v, i) => T.MathUtils.lerp(v, rb[i], f)));
    }
    legs.forEach((leg, i) => {
      leg.rotation.x = Math.sin(phase + i * Math.PI) * 0.49 * walk * f;
      arms[i].rotation.x = -leg.rotation.x * 0.68;
    });
  }
  animate(0, 0, 0);
  return {
    root,
    animate,
    setColor(c) {
      paint.color.set(c);
    },
  };
}
