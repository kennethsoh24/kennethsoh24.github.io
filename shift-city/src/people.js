import * as T from "../public/vendor/three.module.min.js";
import { GRID } from "./map.js";

// Sidewalk routes follow the street grid. Short routes cross at the junctions.
function cityRoutes() {
  const paths = [];
  for (let i = -3; i < 3; i++) {
    for (let j = -3; j < 3; j++) {
      const x = i * GRID,
        z = j * GRID;
      paths.push([x + 8.8, z + 6, x + 8.8, z + GRID - 4]);
      paths.push([x + 7, z + 8.9, x + GRID - 5, z + 8.9]);
      paths.push([x - 8.6, z + 10, x + 8.6, z + 10]);
    }
  }
  paths.push([-8.5, 34, 8.5, 34], [8.8, 24, 8.8, 50], [-8.7, 18, -8.7, 51]);
  return paths;
}
const coats = [0xc46a60, 0xede8d6, 0xf4ac3f, 0x599cab, 0xb884c6, 0x619f8c];
const skin = [0xdeac81, 0xc88d65, 0xe6c7a1, 0x93694e];
const hair = [0x272a32, 0x493a37, 0x8b6251];
const trousers = [0x32495a, 0x363b4a, 0x525453];
const shoes = 0x212933;
const pieces = [
  ["coat", 0, 1.06, 0, 0.42, 0.58, 0.27],
  ["coat", 0, 0.83, 0, 0.39, 0.15, 0.26],
  ["skin", 0, 1.52, 0, 0.28, 0.31, 0.27],
  ["hair", 0, 1.68, 0.02, 0.31, 0.12, 0.29],
  ["hair", 0, 1.55, 0.117, 0.3, 0.19, 0.08],
  ["skin", 0, 1.35, 0, 0.16, 0.13, 0.15],
];
const uniforms = new T.MeshLambertMaterial({
  color: 0xffffff,
  flatShading: true,
});
export class Pedestrians {
  constructor(scene) {
    this.people = cityRoutes().map(([x, z, endX, endZ], i) => {
      const dx = endX - x,
        dz = endZ - z,
        length = Math.hypot(dx, dz);
      return {
        startX: x,
        startZ: z,
        dx: dx / length,
        dz: dz / length,
        length,
        offset: (i * 0.61803398875 + 0.21) % 1,
        speed: 0.7 + (i % 7) * 0.13,
        height: 0.94 + (i % 6) * 0.025,
        colors: {
          coat: coats[i % coats.length],
          skin: skin[i % skin.length],
          hair: hair[i % hair.length],
          pants: trousers[i % trousers.length],
          shoe: shoes,
        },
      };
    });
    this.mesh = new T.InstancedMesh(
      new T.BoxGeometry(),
      uniforms,
      this.people.length * (pieces.length + 10),
    );
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    this.actor = new T.Object3D();
    this.part = new T.Object3D();
    this.matrix = new T.Matrix4();
    this.color = new T.Color();
    this.reset();
  }
  reset() {
    this.count = 0;
    for (const p of this.people) {
      p.distance = p.offset * p.length;
      p.direction = p.offset > 0.5 ? 1 : -1;
      p.dead = false;
      p.fall = 0;
      p.time = p.offset * 8;
      this.place(p);
    }
    this.render(true);
  }
  place(p) {
    p.x = p.startX + p.dx * p.distance;
    p.z = p.startZ + p.dz * p.distance;
    p.heading = Math.atan2(-p.dx * p.direction, -p.dz * p.direction);
  }
  update(dt) {
    for (const p of this.people) {
      if (p.dead) {
        p.fall = Math.min(1, p.fall + dt * 2.8);
        continue;
      }
      p.distance += p.direction * p.speed * dt;
      p.time += dt * p.speed * 6;
      if (p.distance <= 0 || p.distance >= p.length) {
        p.distance = T.MathUtils.clamp(p.distance, 0, p.length);
        p.direction *= -1;
      }
      this.place(p);
    }
  }
  contact(previousX, previousZ, player, { landing, mech, grounded }) {
    if (!grounded || (!landing && Math.abs(player.speed) < (mech ? 0.65 : 4)))
      return 0;
    const dx = player.x - previousX,
      dz = player.z - previousZ,
      length2 = dx * dx + dz * dz;
    let hits = 0;
    for (const p of this.people) {
      if (p.dead) continue;
      // Sweep the player's footprint so a fast car cannot skip an NPC between frames.
      const u = length2
        ? T.MathUtils.clamp(
            ((p.x - previousX) * dx + (p.z - previousZ) * dz) / length2,
            0,
            1,
          )
        : 1;
      const ox = p.x - previousX - u * dx,
        oz = p.z - previousZ - u * dz;
      const sin = Math.sin(player.angle),
        cos = Math.cos(player.angle);
      const across = ox * cos - oz * sin,
        along = ox * sin + oz * cos;
      const overlaps = landing
        ? Math.hypot(p.x - player.x, p.z - player.z) < 2.6
        : Math.abs(across) < (mech ? 1.03 : 1.34) &&
          Math.abs(along) < (mech ? 0.97 : 2.31);
      if (overlaps) {
        p.dead = true;
        p.fall = 0;
        p.heading = player.angle + (player.speed < 0 ? Math.PI : 0);
        hits++;
      }
    }
    this.count += hits;
    return hits;
  }
  render(setColors = false) {
    let index = 0;
    const part = this.part,
      actor = this.actor;
    const piece = (p, color, x, y, z, w, h, d, tilt = 0) => {
      part.position.set(x, y, z);
      part.rotation.set(tilt, 0, 0);
      part.scale.set(w, h, d);
      part.updateMatrix();
      this.mesh.setMatrixAt(
        index,
        this.matrix.multiplyMatrices(actor.matrix, part.matrix),
      );
      if (setColors)
        this.mesh.setColorAt(index, this.color.setHex(p.colors[color]));
      index++;
    };
    for (const p of this.people) {
      const fall = p.dead ? Math.min(1, p.fall * p.fall * 1.5) : 0,
        angle = fall * Math.PI * 0.5;
      const sway = p.dead ? 0 : Math.sin(p.time),
        ground =
          Math.abs(p.x / GRID - Math.round(p.x / GRID)) * GRID > 8 &&
          Math.abs(p.z / GRID - Math.round(p.z / GRID)) * GRID > 8
            ? 0.18
            : 0.04;
      actor.position.set(
        p.x,
        ground + (p.dead ? 0.14 * Math.sin(angle) : Math.abs(sway) * 0.035),
        p.z,
      );
      actor.rotation.order = "YXZ";
      actor.rotation.set(-angle, p.heading, 0, "YXZ");
      actor.scale.setScalar(p.height);
      actor.updateMatrix();
      for (const data of pieces) piece(p, ...data);
      for (const side of [-1, 1]) {
        const kick = sway * side * 0.34;
        piece(
          p,
          "pants",
          side * 0.12,
          0.56,
          -Math.sin(kick) * 0.15,
          0.17,
          0.42,
          0.2,
          kick,
        );
        piece(
          p,
          "pants",
          side * 0.12,
          0.245,
          -Math.sin(kick) * 0.45,
          0.15,
          0.32,
          0.17,
          kick,
        );
        piece(
          p,
          "shoe",
          side * 0.12,
          0.075,
          -0.055 - Math.sin(kick) * 0.58,
          0.18,
          0.13,
          0.28,
        );
        piece(
          p,
          "coat",
          side * 0.27,
          1.12,
          Math.sin(kick) * 0.12,
          0.13,
          0.32,
          0.16,
          -kick,
        );
        piece(
          p,
          "skin",
          side * 0.27,
          0.89,
          Math.sin(kick) * 0.3,
          0.11,
          0.23,
          0.13,
          -kick,
        );
      }
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (setColors) this.mesh.instanceColor.needsUpdate = true;
  }
}
