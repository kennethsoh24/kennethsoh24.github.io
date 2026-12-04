import { spawn, gates, missions, projectMap } from "./map.js";
const $ = (id) => document.getElementById(id),
  dialog = $("sheet"),
  body = $("modal-body");
const presets = [
  ["#ffc12b", "的士黃"],
  ["#d1dfeb", "月光銀"],
  ["#ee6f98", "霓虹粉"],
];
let saved = {};
try {
  saved = JSON.parse(localStorage.getItem("shift-city-v1") || "{}") || {};
} catch {}
const settings = {
  color: presets.some(([c]) => c === saved.color) ? saved.color : presets[0][0],
  form: saved.form === "mech" ? "mech" : "car",
  sound: saved.sound === true,
  best: { ...saved.best },
};
function persist() {
  try {
    localStorage.setItem("shift-city-v1", JSON.stringify(settings));
  } catch {
    $("save-status").textContent = "本次遊戲";
  }
}
let game,
  starting = false,
  page = "",
  waypoint = null,
  lastToast,
  audioCtx,
  engine,
  volume,
  menuVersion = 0;
const ico = (name) =>
  '<svg aria-hidden="true"><use href="#' + name + '"/></svg>';
function safe(t) {
  return String(t).replace(
    /[&<>"']/g,
    (s) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        s
      ],
  );
}
function toast(msg) {
  $("toast").textContent = msg;
  $("toast").classList.add("show");
  clearTimeout(lastToast);
  lastToast = setTimeout(() => $("toast").classList.remove("show"), 2300);
}
function soundSetup() {
  if (!settings.sound) return;
  try {
    if (!audioCtx) {
      audioCtx = new AudioContext();
      engine = audioCtx.createOscillator();
      volume = audioCtx.createGain();
      engine.type = "triangle";
      engine.frequency.value = 45;
      volume.gain.value = 0;
      engine.connect(volume).connect(audioCtx.destination);
      engine.start();
    }
    audioCtx.resume().catch(() => {});
  } catch {}
}
function tone(type) {
  if (!settings.sound || !audioCtx) return;
  let o = audioCtx.createOscillator(),
    g = audioCtx.createGain();
  const t = audioCtx.currentTime;
  const vals = {
    gate: [440, 880, 0.22],
    shift: [110, 470, 0.28],
    jump: [180, 520, 0.18],
    bump: [100, 34, 0.14],
    tap: [420, 610, 0.065],
  }[type] || [400, 600, 0.08];
  o.type = type === "shift" ? "sawtooth" : "sine";
  o.frequency.setValueAtTime(vals[0], t);
  o.frequency.exponentialRampToValueAtTime(vals[1], t + vals[2]);
  g.gain.setValueAtTime(type === "shift" ? 0.023 : 0.065, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + vals[2]);
  o.connect(g).connect(audioCtx.destination);
  o.start(t);
  o.stop(t + vals[2] + 0.02);
}
setInterval(() => {
  if (!audioCtx) return;
  let driving =
    settings.sound && game?.active && !game.paused && game.state.form === "car";
  engine.frequency.setTargetAtTime(
    driving ? 40 + Math.abs(game.state.speed) * 2 : 42,
    audioCtx.currentTime,
    0.13,
  );
  volume.gain.setTargetAtTime(driving ? 0.025 : 0, audioCtx.currentTime, 0.08);
}, 140);
function audioIcon() {
  const el = $("audio");
  el.innerHTML = ico(settings.sound ? "sound" : "mute");
  el.title = settings.sound ? "靜音" : "開啟聲音";
  el.setAttribute("aria-label", el.title);
  el.setAttribute("aria-pressed", settings.sound);
}
audioIcon();
$("audio").onclick = () => {
  settings.sound = !settings.sound;
  persist();
  soundSetup();
  tone("tap");
  audioIcon();
};
$("fullscreen").onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    toast("目前瀏覽器未能切換全螢幕");
  }
};
document.addEventListener("fullscreenchange", () => {
  $("fullscreen").setAttribute(
    "aria-label",
    document.fullscreenElement ? "離開全螢幕" : "全螢幕",
  );
});
function show(which, code, title, html) {
  page = which;
  menuVersion++;
  if (game?.active) game.pause(true);
  $("modal-code").textContent = code;
  $("modal-title").textContent = title;
  body.innerHTML = html;
  if (!dialog.open) dialog.showModal();
  updateNav();
}
function updateNav() {
  document
    .querySelectorAll(".nav-item")
    .forEach((n) =>
      n.classList.toggle(
        "selected",
        n.dataset.action ===
          (["missions", "garage"].includes(page) ? page : "lobby"),
      ),
    );
}
function close() {
  if (dialog.open) dialog.close();
  page = "";
  menuVersion++;
  updateNav();
  if (game?.active) game.pause(false);
}
$("dismiss").onclick = close;
dialog.addEventListener("cancel", (e) => {
  e.preventDefault();
  close();
});
dialog.addEventListener("click", (e) => {
  if (e.target === dialog) {
    const r = dialog.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      close();
  }
});
function controls() {
  show(
    "controls",
    "CONTROLS",
    "操作指南",
    "<p>電腦用鍵盤操作，觸控裝置用畫面下方按鈕。</p>" +
      [
        ["前進 / 後退", "W / S　或　↑ / ↓"],
        ["向左 / 向右轉", "A / D　或　← / →"],
        ["車輛 ↔ 機械人", "F"],
        ["載具加速（按住前進）／機械人跳躍", "SPACE"],
        ["環視車身 / 機體", "拖動畫面"],
        ["城市地圖", "M"],
        ["暫停 / 繼續", "ESC"],
      ]
        .map(
          ([l, k]) =>
            '<div class="control-row"><span>' +
            l +
            "</span><kbd>" +
            k +
            "</kbd></div>",
        )
        .join(""),
  );
}
function listMissions() {
  show(
    "missions",
    "OPERATIONS",
    "任務中心",
    Object.entries(missions)
      .map(
        ([id, m]) =>
          '<button class="mission-row" data-mission="' +
          id +
          '"><span><small>' +
          m.en +
          "</small><strong>" +
          m.name +
          "</strong><em>" +
          m.info +
          "</em>" +
          (settings.best[id]
            ? "<em>最佳 " + settings.best[id].toFixed(1) + " 秒</em>"
            : "") +
          "</span>" +
          ico("arrow") +
          "</button>",
      )
      .join(""),
  );
}
function map() {
  show(
    "map",
    "DISTRICT MAP",
    "城市地圖",
    '<canvas tabindex="0" aria-label="新九龍地圖，點選道路設定導航" class="map-large" width="640" height="474" id="large-map"></canvas><div class="map-key"><span><b>▲</b> 你嘅位置</span><span><i>◆</i> 導航目的地</span></div><p id="map-info"></p><div class="modal-actions"><button class="primary" data-action="map-go"></button><button class="muted-action" data-action="clear-waypoint">清除標記</button></div>',
  );
  const c = $("large-map"),
    s = game?.active ? game.state : { ...spawn, target: waypoint };
  const draw = () => projectMap(c, s);
  let pick = draw();
  const update = () => {
    const mission = game?.active && game.mission;
    $("map-info").textContent = mission
      ? "導航正追蹤任務檢查點。"
      : s.target
        ? "已標記目的地。點另一條街可以更改導航。"
        : "點選街道設定導航目的地。";
    body.querySelector("[data-action=map-go]").textContent = game?.active
      ? "返回城市"
      : "進入城市";
    body.querySelector("[data-action=clear-waypoint]").hidden =
      !!mission || !s.target;
  };
  update();
  c.onclick = (e) => {
    if (game?.active && game.mission) return;
    const r = c.getBoundingClientRect();
    waypoint = pick(
      ((e.clientX - r.left) * c.width) / r.width,
      ((e.clientY - r.top) * c.height) / r.height,
    );
    s.target = waypoint;
    game?.active && game.setWaypoint(waypoint);
    pick = draw();
    update();
    tone("tap");
  };
}
async function garage() {
  show(
    "garage",
    "UNIT HANGAR",
    "變形機庫",
    '<div class="garage-image"></div><small class="garage-tag">V-07 // VOLT</small><div class="paint-row"><strong>裝甲顏色</strong><div class="swatches">' +
      presets
        .map(
          ([c, l]) =>
            '<button class="swatch" style="--paint:' +
            c +
            '" data-color="' +
            c +
            '" title="' +
            l +
            '" aria-label="' +
            l +
            '" aria-pressed="' +
            (settings.color === c) +
            '"></button>',
        )
        .join("") +
      '</div></div><div class="paint-row"><strong>出動形態</strong><div class="forms">' +
      [
        ["car", "載具"],
        ["mech", "機械人"],
      ]
        .map(
          ([f, l]) =>
            '<button class="form-button" data-form="' +
            f +
            '" aria-pressed="' +
            (settings.form === f) +
            '">' +
            l +
            "</button>",
        )
        .join("") +
      '</div></div><div class="import-block"><h3>Tripo 模型</h3><p>匯入 Tripo 匯出嘅單一 GLB（內嵌貼圖），儲存喺呢個瀏覽器。</p>' +
      [
        ["mech", "人形"],
        ["car", "車形"],
      ]
        .map(
          ([f, l]) =>
            '<div class="import-line"><button data-import="' +
            f +
            '">匯入' +
            l +
            ' GLB</button><span id="model-' +
            f +
            '">內置模型</span><button hidden data-reset="' +
            f +
            '">還原</button></div>',
        )
        .join("") +
      '<input id="file" type="file" accept=".glb,model/gltf-binary" hidden><a class="ref-link" href="public/art/volt-reference.jpg" download>下載 Tripo 角色參考圖 ↧</a></div>',
  );
  const rev = menuVersion;
  const { storedModel } = await import("./imports.js");
  for (const form of ["mech", "car"]) {
    let item = await storedModel(form);
    if (rev !== menuVersion) return;
    if (item) {
      $("model-" + form).textContent = item.name;
      body.querySelector("[data-reset=" + form + "]").hidden = false;
    }
  }
}
async function importFile(form, file) {
  const label = $("model-" + form);
  if (!label) return;
  const rev = menuVersion;
  label.textContent = "載入中…";
  let parsed;
  try {
    if (!file.name.toLowerCase().endsWith(".glb"))
      throw Error("請揀 GLB 格式。");
    if (file.size > 80 * 1024 * 1024)
      throw Error("請先喺 Tripo 將模型壓縮至 80 MB 以下。");
    const mod = await import("./imports.js");
    const bytes = await file.arrayBuffer();
    parsed = await mod.parseModel(bytes, form);
    await mod.storeModel(form, { name: file.name, bytes });
    if (game) game.replaceModel(form, parsed);
    else mod.disposeModel(parsed);
    if (rev === menuVersion) await garage();
    toast("已裝上 " + file.name);
  } catch (e) {
    if (parsed) {
      const { disposeModel } = await import("./imports.js");
      disposeModel(parsed);
    }
    if (rev === menuVersion) {
      label.textContent = "匯入失敗，請試含內嵌貼圖嘅 GLB。";
    }
    toast(
      e.message?.includes("Draco") || e.message?.includes("DRACO")
        ? "請喺匯出時關閉 Draco 壓縮再試。"
        : e.message || "模型匯入失敗",
    );
  }
}
async function resetModel(form) {
  const { storeModel } = await import("./imports.js");
  try {
    await storeModel(form, null);
    game?.replaceModel(form, null);
    await garage();
    toast("已還原內置模型");
  } catch {
    toast("未能儲存模型設定");
  }
}
function pause() {
  if (game?.active)
    show(
      "pause",
      "SESSION PAUSED",
      "遊戲已暫停",
      '<div class="modal-actions"><button class="primary" data-action="resume">繼續遊戲 ' +
        ico("arrow") +
        '</button><button class="muted-action" data-action="controls">操作指南</button><button class="muted-action" data-action="exit">返回大廳</button></div>',
    );
}
function endGame() {
  game?.stop();
  close();
  $("play").hidden = true;
  $("lobby").hidden = false;
  document.body.classList.remove("playing");
  $("live-label").textContent = "系統就緒";
  waypoint = null;
  window.scrollTo(0, 0);
}
function complete(id, time) {
  let record = !settings.best[id] || time < settings.best[id];
  if (record) settings.best[id] = time;
  persist();
  tone("gate");
  show(
    "finished",
    "OPERATION COMPLETE",
    "任務完成",
    "<strong>" +
      missions[id].name +
      '</strong><div class="mission-time">' +
      time.toFixed(1) +
      " s</div><p>" +
      (record
        ? "新最佳時間"
        : "個人最佳 " + settings.best[id].toFixed(1) + " 秒") +
      '</p><div class="modal-actions"><button class="primary" data-action="resume">繼續探索</button><button class="muted-action" data-action="missions">選擇任務</button></div>',
  );
}
async function start(mission = null) {
  if (starting) return;
  starting = true;
  const launchButtons = document.querySelectorAll(
    "[data-action=start],[data-mission],[data-action=map-go]",
  );
  launchButtons.forEach((b) => (b.disabled = true));
  try {
    soundSetup();
    tone("tap");
    if (!game) {
      const { Game } = await import("./game.js");
      game = new Game($("world"), settings, { tone, toast, complete });
      await Promise.all(
        ["car", "mech"].map((f) =>
          game
            .loadForm(f)
            .catch(() => toast("本機模型未能載入，已選用內置模型")),
        ),
      );
    }
    close();
    $("lobby").hidden = true;
    $("play").hidden = false;
    document.body.classList.add("playing");
    $("live-label").textContent = "遊戲中";
    game.rig.setColor(settings.color);
    game.start(mission, waypoint);
    window.scrollTo(0, 0);
  } catch (e) {
    console.error(e);
    $("play").hidden = true;
    $("lobby").hidden = false;
    document.body.classList.remove("playing");
    show(
      "error",
      "RENDERER",
      "未能開啟 3D 畫面",
      '<p>呢個遊戲需要 WebGL。請開啟瀏覽器嘅硬件加速，或者用支援 WebGL 嘅 Chrome、Edge、Firefox 或 Safari 再試。</p><button class="primary" data-action="resume">返回</button>',
    );
  } finally {
    starting = false;
    launchButtons.forEach((b) => (b.disabled = false));
  }
}
const actions = {
  lobby: () => (game?.active ? pause() : close()),
  controls,
  missions: listMissions,
  garage,
  map,
  start: () => start(),
  pause,
  resume: close,
  exit: endGame,
  "map-go": () => (game?.active ? close() : start()),
  "clear-waypoint": () => {
    waypoint = null;
    if (game?.active) game.setWaypoint(null);
    map();
  },
};
document.addEventListener("click", (e) => {
  const b = e.target.closest("button,a.brand");
  if (!b) return;
  if (b.matches("a.brand")) {
    e.preventDefault();
    actions.lobby();
    return;
  }
  soundSetup();
  if (b.dataset.action) {
    tone("tap");
    actions[b.dataset.action]?.();
  }
  if (b.dataset.mission) start(b.dataset.mission);
  if (b.dataset.color) {
    settings.color = b.dataset.color;
    game?.rig.setColor(settings.color);
    persist();
    document
      .querySelectorAll("[data-color]")
      .forEach((el) => el.setAttribute("aria-pressed", el === b));
    tone("tap");
  }
  if (b.dataset.form) {
    settings.form = b.dataset.form;
    persist();
    document
      .querySelectorAll("[data-form]")
      .forEach((el) => el.setAttribute("aria-pressed", el === b));
    tone("tap");
  }
  if (b.dataset.import) {
    let file = $("file");
    const form = b.dataset.import;
    file.value = "";
    file.onchange = () => {
      if (file.files[0]) importFile(form, file.files[0]);
    };
    file.click();
  }
  if (b.dataset.reset) resetModel(b.dataset.reset);
});
const inputCodes = [
  "KeyW",
  "KeyS",
  "KeyA",
  "KeyD",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Space",
  "KeyF",
];
addEventListener("keydown", (e) => {
  if (!game?.active || dialog.open) return;
  if (e.code === "Escape") {
    e.preventDefault();
    pause();
  } else if (e.code === "KeyM" && !e.repeat) {
    e.preventDefault();
    map();
  } else if (inputCodes.includes(e.code)) {
    e.preventDefault();
    if (!e.repeat) game.key(e.code, true);
  }
});
addEventListener("keyup", (e) => {
  if (inputCodes.includes(e.code)) game?.key(e.code, false);
});
for (const b of document.querySelectorAll("[data-key]")) {
  b.onpointerdown = (e) => {
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    game?.key(b.dataset.key, true);
  };
  b.onlostpointercapture = () => game?.key(b.dataset.key, false);
}
window.addEventListener("blur", () => {
  if (game?.active && !game.paused) pause();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && game?.active && !game.paused) pause();
});
