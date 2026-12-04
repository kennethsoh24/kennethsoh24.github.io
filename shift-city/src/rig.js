import * as T from "../public/vendor/three.module.min.js";
const rubber = new T.MeshLambertMaterial({ color: 0x131c23 }),
  steel = new T.MeshLambertMaterial({ color: 0x617881, flatShading: true }),
  glass = new T.MeshPhongMaterial({
    color: 0x214554,
    emissive: 0x082632,
    shininess: 90,
  }),
  light = new T.MeshBasicMaterial({ color: 0x9fffff }),
  rear = new T.MeshBasicMaterial({ color: 0xff3e48 });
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
  const paint = new T.MeshPhongMaterial({
    color,
    flatShading: true,
    shininess: 50,
  });
  const black = new T.MeshLambertMaterial({
    color: 0x29333c,
    flatShading: true,
  });
  plate(car, black, 0, 0.48, 0, 2.42, 0.52, 4.72);
  plate(car, paint, 0, 0.83, 0, 2.47, 0.63, 4.85);
  const cockpit = part(
    car,
    cutBox(2.07, 0.77, 2.3, 0.22, 0.7),
    glass,
    0,
    1.35,
    0.28,
  );
  plate(car, paint, 0, 1.75, 0.32, 1.59, 0.12, 1.23);
  for (const s of [-1, 1]) {
    cube(car, black, s * 0.3, 1.819, 0.3, 0.19, 0.025, 1.06);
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
  const chest = assembly(mech, 0, 3.47, 0);
  plate(chest, black, 0, 0, 0, 1.83, 1.4, 0.92);
  for (let i = 0; i < 3; i++)
    plate(
      mech,
      i === 0 ? paint : steel,
      0,
      2.44 + i * 0.2,
      -0.02,
      1.12 + i * 0.1,
      0.18,
      0.74,
    );
  plate(mech, black, 0, 2.05, 0, 1.5, 0.53, 0.83);
  plate(mech, paint, 0, 2.12, -0.36, 0.86, 0.45, 0.35);
  const head = assembly(mech, 0, 4.5, -0.02);
  plate(head, black, 0, 0, 0, 0.74, 0.66, 0.66);
  plate(head, paint, 0, 0.21, -0.01, 0.88, 0.48, 0.71);
  plate(head, black, 0, 0.04, -0.34, 0.73, 0.28, 0.16);
  plate(head, light, 0, 0.07, -0.438, 0.59, 0.105, 0.04);
  plate(head, steel, 0, -0.17, -0.32, 0.48, 0.26, 0.22);
  for (const s of [-1, 1]) {
    plate(head, paint, s * 0.36, 0.05, 0, 0.24, 0.54, 0.48);
    plate(head, paint, s * 0.39, 0.44, 0.1, 0.1, 0.45, 0.14, -s * 0.1);
  }
  const legs = [],
    arms = [];
  for (const s of [-1, 1]) {
    const leg = assembly(mech, s * 0.45, 2.02, 0);
    legs.push(leg);
    plate(leg, black, 0, -0.42, 0.01, 0.58, 0.83, 0.6);
    plate(leg, paint, s * 0.06, -0.35, -0.22, 0.56, 0.59, 0.28, -s * 0.08);
    part(leg, joint, steel, 0, -0.85, -0.03);
    plate(leg, black, 0, -1.26, 0.04, 0.61, 0.88, 0.7);
    plate(leg, paint, s * 0.06, -1.27, -0.17, 0.68, 0.8, 0.59, -s * 0.07);
    cube(leg, steel, 0, -1.28, 0.399, 0.15, 0.62, 0.11);
    plate(leg, paint, 0, -1.8, -0.22, 0.84, 0.44, 1.2);
    plate(leg, black, 0, -1.96, -0.2, 0.86, 0.12, 1.24);
    const arm = assembly(mech, s * 1.11, 3.93, 0);
    arms.push(arm);
    plate(arm, paint, s * 0.05, -0.02, 0.02, 0.95, 0.6, 1.08, -s * 0.12);
    cube(arm, black, s * 0.07, 0.22, 0.03, 0.28, 0.12, 0.84);
    plate(arm, black, s * 0.12, -0.56, 0, 0.5, 0.6, 0.57);
    part(arm, joint, steel, s * 0.15, -0.87, 0);
    plate(arm, paint, s * 0.18, -1.14, -0.04, 0.62, 0.72, 0.75, s * 0.1);
    plate(arm, black, s * 0.18, -1.66, -0.09, 0.51, 0.39, 0.59);
    for (let j = 0; j < 3; j++)
      cube(
        arm,
        steel,
        s * 0.18 + (j - 1) * 0.14,
        -1.82,
        -0.23,
        0.1,
        0.18,
        0.19,
      );
    plate(chest, paint, s * 0.55, 0.34, 0.51, 0.57, 0.71, 0.27, -s * 0.16);
    cube(chest, rear, s * 0.57, 0.38, 0.67, 0.38, 0.09, 0.045);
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
    const hood = assembly(root, 0, 0, 0);
    plate(hood, paint, 0, 0, 0, 0.98, 0.23, 1.61);
    cube(hood, black, -s * 0.14, 0.123, 0, 0.16, 0.025, 1.43);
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
    cockpit.rotation.x = -0.035;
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
