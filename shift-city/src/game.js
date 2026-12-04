import * as T from "../public/vendor/three.module.min.js";
import { buildCity } from "./city.js";
import { Pedestrians } from "./people.js";
import { makeRig } from "./rig.js";
import { gates, missions, spawn, canMove, projectMap } from "./map.js";
import { disposeModel, parseModel, storedModel } from "./imports.js";
const $ = (id) => document.getElementById(id);
const toward = (n, target, by) =>
  n < target ? Math.min(target, n + by) : Math.max(target, n - by);
export class Game {
  constructor(host, settings, events) {
    this.settings = settings;
    this.events = events;
    this.keys = new Set();
    this.active = false;
    this.paused = true;
    this.objects = {};
    this.modelVersion = { car: 0, mech: 0 };
    const renderer = new T.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
      alpha: false,
    });
    this.renderer = renderer;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    host.replaceChildren(renderer.domElement);
    this.host = host;
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(60, 1, 0.12, 650);
    this.city = buildCity(this.scene, renderer);
    this.pedestrians = new Pedestrians(this.scene);
    this.impact = 0;
    this.unit = new T.Group();
    this.scene.add(this.unit);
    this.rig = makeRig(settings.color);
    this.unit.add(this.rig.root);
    const shadow = new T.Mesh(
      new T.CircleGeometry(1, 32),
      new T.MeshBasicMaterial({
        color: 0x0b131c,
        opacity: 0.48,
        transparent: true,
        depthWrite: false,
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.scale.set(1.85, 2.65, 1);
    this.scene.add(shadow);
    this.shadow = shadow;
    this.beacon = new T.Group();
    this.scene.add(this.beacon);
    const glow = new T.MeshBasicMaterial({
      color: 0x58ffda,
      transparent: true,
      opacity: 0.75,
      side: T.DoubleSide,
      depthWrite: false,
    });
    const ring = new T.Mesh(new T.TorusGeometry(3.6, 0.13, 7, 40), glow);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.14;
    this.beacon.add(ring);
    const pillar = new T.Mesh(
      new T.CylinderGeometry(1.15, 3.6, 8.8, 16, 1, true),
      new T.MeshBasicMaterial({
        color: 0x62ffd9,
        transparent: true,
        opacity: 0.11,
        depthWrite: false,
        side: T.DoubleSide,
      }),
    );
    pillar.position.y = 4.4;
    this.beacon.add(pillar);
    this.diamond = new T.Mesh(
      new T.OctahedronGeometry(1.05),
      new T.MeshBasicMaterial({ color: 0xa1ffcf, wireframe: true }),
    );
    this.beacon.add(this.diamond);
    this.beacon.visible = false;
    this.state = {
      ...spawn,
      form: settings.form,
      speed: 0,
      energy: 100,
      target: null,
    };
    this.blend = settings.form === "mech" ? 1 : 0;
    this.angleView = 0;
    this.phase = 0;
    this.t = 0;
    this.jump = 0;
    this.up = 0;
    this.penalty = 0;
    this.zoom = 0;
    this.hudTime = 0;
    this.camPos = new T.Vector3();
    this.aim = new T.Vector3();
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(host);
    this.orbit = 0;
    this.drag = null;
    const view = renderer.domElement;
    view.addEventListener("pointerdown", (e) => {
      if (!this.active || this.paused) return;
      this.drag = e.clientX;
      view.setPointerCapture(e.pointerId);
    });
    view.addEventListener("pointermove", (e) => {
      if (this.drag !== null) {
        this.orbit -= (e.clientX - this.drag) * 0.009;
        this.drag = e.clientX;
      }
    });
    view.addEventListener("lostpointercapture", () => {
      this.drag = null;
    });
    this.resize();
    this.previous = 0;
    this.frame = this.frame.bind(this);
  }
  resize() {
    let w = this.host.clientWidth,
      h = this.host.clientHeight;
    if (w && h) {
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
  }
  async loadForm(form) {
    const revision = ++this.modelVersion[form];
    const data = await storedModel(form);
    const next = data ? await parseModel(data.bytes, form) : null;
    if (revision !== this.modelVersion[form]) {
      disposeModel(next);
      return;
    }
    this.replaceModel(form, next);
  }
  replaceModel(form, next) {
    disposeModel(this.objects[form]);
    this.objects[form] = next;
    if (next) {
      next.root.visible = false;
      this.unit.add(next.root);
    }
  }
  start(mission = null, waypoint = null) {
    Object.assign(this.state, spawn, {
      speed: 0,
      energy: 100,
      target: waypoint,
      form: this.settings.form,
    });
    this.blend = this.state.form === "mech" ? 1 : 0;
    this.mission = mission;
    this.pedestrians.reset();
    this.impact = 0;
    this.index = 0;
    this.elapsed = 0;
    this.jump = 0;
    this.up = 0;
    this.penalty = 0;
    this.phase = 0;
    if (mission) {
      this.state.target = gates[mission][0];
      this.state.form = mission === "courier" ? "car" : this.settings.form;
      this.blend = this.state.form === "mech" ? 1 : 0;
    }
    this.active = true;
    this.paused = false;
    this.keys.clear();
    this.resize();
    this.orbit = this.state.form === "mech" ? Math.PI * 0.72 : 0.2;
    this.angleView = this.state.angle + this.orbit;
    this.updateView(1, true);
    this.hud();
    this.previous = 0;
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(this.frame);
  }
  pause(on) {
    this.paused = on;
    this.keys.clear();
    this.previous = 0;
  }
  stop() {
    this.active = false;
    this.keys.clear();
    cancelAnimationFrame(this.raf);
  }
  transform() {
    if (!this.active || this.paused) return;
    this.state.form = this.state.form === "car" ? "mech" : "car";
    this.state.speed *= 0.65;
    this.events.tone("shift");
    this.hud();
  }
  key(code, down) {
    if (!this.active || this.paused) return;
    if (down) {
      if (code === "KeyF") {
        this.transform();
        return;
      }
      if (code === "Space" && this.state.form === "mech" && this.jump <= 0) {
        this.up = 10.4;
        this.jump = 0.01;
        this.events.tone("jump");
      }
      this.keys.add(code);
    } else this.keys.delete(code);
  }
  setWaypoint(pos) {
    if (this.mission) return false;
    this.state.target = pos;
    this.hud();
    return true;
  }
  frame(ms) {
    if (!this.active) return;
    this.raf = requestAnimationFrame(this.frame);
    const dt = this.previous ? Math.min((ms - this.previous) / 1000, 0.075) : 0;
    this.previous = ms;
    if (this.paused) return;
    this.step(dt);
    this.updateView(dt);
    this.renderer.render(this.scene, this.camera);
    this.hudTime += dt;
    if (this.hudTime > 0.09) {
      this.hud();
      this.hudTime = 0;
    }
  }
  step(dt) {
    const s = this.state,
      k = this.keys;
    this.t += dt;
    this.elapsed += dt;
    const mech = s.form === "mech",
      forward = k.has("KeyW") || k.has("ArrowUp"),
      back = k.has("KeyS") || k.has("ArrowDown"),
      left = k.has("KeyA") || k.has("ArrowLeft"),
      right = k.has("KeyD") || k.has("ArrowRight");
    const boost = !mech && forward && k.has("Space") && s.energy > 1;
    s.energy = Math.max(0, Math.min(100, s.energy + (boost ? -25 : 12) * dt));
    const cap = mech ? 10 : boost ? 43 : 26;
    let goal = forward ? cap : back ? -(mech ? 6 : 10) : 0;
    let accel = mech ? 28 : boost ? 30 : 15;
    if (!back && !forward) accel = mech ? 23 : 5.5;
    if (s.speed * goal < 0) accel = 34;
    s.speed = toward(s.speed, goal, accel * dt);
    const steer = Number(left) - Number(right);
    s.angle +=
      steer *
      (mech ? 2.65 : 2.2 * Math.min(1, Math.abs(s.speed) / 4)) *
      (s.speed < -0.2 ? -1 : 1) *
      dt;
    const previousX = s.x,
      previousZ = s.z,
      wasAirborne = this.jump > 0;
    const x = s.x - Math.sin(s.angle) * s.speed * dt,
      z = s.z - Math.cos(s.angle) * s.speed * dt;
    if (canMove(x, z)) {
      s.x = x;
      s.z = z;
    } else {
      if (canMove(x, s.z)) s.x = x;
      if (canMove(s.x, z)) s.z = z;
      s.speed *= 0.65;
    }
    this.jump = Math.max(0, this.jump + this.up * dt);
    this.up = this.jump > 0 ? this.up - 22 * dt : 0;
    this.blend = toward(this.blend, mech ? 1 : 0, dt * 1.5);
    this.phase += Math.abs(s.speed) * dt * 0.9;
    this.city.update(dt);
    this.pedestrians.update(dt);
    const landing = wasAirborne && this.jump === 0 && mech && this.blend > 0.8;
    const hits = this.pedestrians.contact(previousX, previousZ, s, {
      landing,
      mech,
      grounded:
        this.jump <= 0.04 && (mech ? this.blend > 0.8 : this.blend < 0.2),
    });
    this.impact = Math.max(0, this.impact - dt * 4);
    if (hits) {
      this.events.tone(mech ? "stomp" : "bump");
      this.impact = 1;
      this.events.toast(mech ? "踩踏命中 · 行人死亡" : "碰撞 · 行人死亡");
    }
    this.pedestrians.render();
    this.penalty = Math.max(0, this.penalty - dt);
    if (this.penalty === 0 && this.jump < 1 && Math.abs(s.speed) > 3) {
      for (const car of this.city.traffic) {
        if (Math.hypot(car.g.position.x - s.x, car.g.position.z - s.z) < 2.1) {
          s.speed = -s.speed * 0.32;
          this.penalty = 1.1;
          this.events.tone("bump");
          break;
        }
      }
    }
    if (s.target && Math.hypot(s.target[0] - s.x, s.target[1] - s.z) < 4.9) {
      if (!this.mission) {
        s.target = null;
        this.events.toast("已到達導航目的地");
        this.events.tone("gate");
      } else if (s.form === missions[this.mission].form) {
        this.index++;
        this.events.tone("gate");
        if (this.index === gates[this.mission].length) {
          const done = this.mission;
          this.mission = null;
          s.target = null;
          this.pause(true);
          this.events.complete(done, this.elapsed);
        } else s.target = gates[this.mission][this.index];
      }
    }
    this.zoom = toward(this.zoom, boost ? 1 : 0, dt * 3);
  }
  updateView(dt, snap = false) {
    const s = this.state,
      f = this.blend;
    this.unit.position.set(s.x, this.jump, s.z);
    this.unit.rotation.y = s.angle;
    this.shadow.position.set(s.x, 0.034, s.z);
    this.shadow.rotation.z = s.angle;
    this.rig.animate(f, Math.min(1, Math.abs(s.speed) / 6), this.phase);
    const current = f > 0.5 ? "mech" : "car",
      custom = this.objects[current];
    this.rig.root.visible = !custom;
    for (const form of ["mech", "car"]) {
      const item = this.objects[form];
      if (item) {
        item.root.visible = form === current;
        if (item.root.visible) {
          const size = form === "mech" ? 0.5 + 0.5 * f : 1 - 0.5 * f;
          item.root.scale.setScalar(size);
          if (Math.abs(s.speed) > 0.1) item.mixer?.update(dt);
        }
      }
    }
    if (this.drag === null && Math.abs(s.speed) > 1)
      this.orbit *= Math.exp(-dt * 2.2);
    const wanted = s.angle + this.orbit,
      diff = Math.atan2(
        Math.sin(wanted - this.angleView),
        Math.cos(wanted - this.angleView),
      );
    this.angleView += diff * (snap ? 1 : 1 - Math.exp(-dt * 7));
    const sn = Math.sin(this.angleView),
      cs = Math.cos(this.angleView),
      dist = 8.7 + f * 3.8 + this.zoom * 1.6;
    this.camPos.set(
      s.x + sn * dist,
      3.7 + f * 2.6 + this.jump * 0.8,
      s.z + cs * dist,
    );
    let cx = this.camPos.x,
      cz = this.camPos.z;
    for (let i = 1; i <= 10; i++) {
      let k = i * 0.1,
        tx = s.x + (cx - s.x) * k,
        tz = s.z + (cz - s.z) * k;
      if (!canMove(tx, tz)) {
        this.camPos.x = s.x + (cx - s.x) * Math.max(0.22, k - 0.13);
        this.camPos.z = s.z + (cz - s.z) * Math.max(0.22, k - 0.13);
        break;
      }
    }
    this.camera.position.lerp(this.camPos, snap ? 1 : 1 - Math.exp(-dt * 12));
    this.aim.set(
      s.x - sn * (2.9 - f),
      1.35 + f * 1.6 + this.jump * 0.75,
      s.z - cs * (2.9 - f),
    );
    if (this.impact > 0)
      this.camera.position.y += Math.sin(this.impact * 24) * this.impact * 0.1;
    this.camera.lookAt(this.aim);
    const fov = 61 + this.zoom * 6;
    if (Math.abs(this.camera.fov - fov) > 0.05) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
    this.beacon.visible = !!s.target;
    if (s.target) {
      this.beacon.position.set(s.target[0], 0, s.target[1]);
      this.diamond.position.y = 4.8 + Math.sin(this.t * 2) * 0.36;
      this.diamond.rotation.y = this.t;
    }
  }
  hud() {
    const s = this.state,
      mech = s.form === "mech";
    $("speed").textContent = Math.round(Math.abs(s.speed) * 3.6);
    $("form-name").textContent = mech ? "MECH / 機械人" : "DRIVE / 載具";
    $("incident").hidden = this.pedestrians.count === 0;
    $("incident-count").textContent = this.pedestrians.count;
    $("energy").style.width = s.energy + "%";
    $("ability").textContent = mech ? "跳躍" : "加速";
    $("district").textContent =
      s.z < -56
        ? "海港區"
        : s.x > 56
          ? "東城"
          : s.x < -55
            ? "西環夜市"
            : "霓虹大道";
    projectMap($("mini"), s, { mini: true });
    const m = this.mission,
      dist = s.target
        ? Math.round(Math.hypot(s.x - s.target[0], s.z - s.target[1]))
        : 0;
    $("mission-type").textContent = m
      ? missions[m].en
      : s.target
        ? "NAVIGATION"
        : "FREE ROAM";
    $("mission-text").textContent = m
      ? missions[m].name + "  " + (this.index + 1) + " / " + gates[m].length
      : s.target
        ? "前往標記位置"
        : "自由漫遊";
    $("mission-meta").textContent = m
      ? dist < 6 && s.form !== missions[m].form
        ? m === "signal"
          ? "按 F 變形成機械人"
          : "按 F 轉為載具"
        : dist + " m  ·  " + this.elapsed.toFixed(1) + " s"
      : s.target
        ? dist + " m"
        : "探索新九龍 · 隨時變形";
  }
}
