export const GRID = 56;
export const LIMIT = GRID * 3 + 7;
export const gates = {
  courier: [
    [0, 0],
    [56, 0],
    [56, -56],
    [0, -56],
  ],
  signal: [
    [-56, 56],
    [-56, 0],
    [0, -56],
  ],
};
export const missions = {
  courier: {
    name: "午夜速遞",
    en: "MIDNIGHT EXPRESS",
    info: "駕車穿過四個檢查點，挑戰最快送達時間。",
    form: "car",
  },
  signal: {
    name: "訊號回收",
    en: "SIGNAL RECOVERY",
    info: "尋找三個訊號塔，以機械人形態靠近回收。",
    form: "mech",
  },
};
export const spawn = { x: 2.9, z: 44, angle: 0 };
export function nearestRoad(x, z) {
  const snap = (n) =>
    Math.max(-168, Math.min(168, Math.round(n / GRID) * GRID));
  const sx = snap(x),
    sz = snap(z);
  const clamp = (n) => Math.max(-168, Math.min(168, n));
  return Math.abs(x - sx) < Math.abs(z - sz) ? [sx, clamp(z)] : [clamp(x), sz];
}
export function canMove(x, z) {
  const [rx, rz] = nearestRoad(x, z);
  return (
    Math.abs(x) <= LIMIT &&
    Math.abs(z) <= LIMIT &&
    Math.hypot(x - rx, z - rz) < 9.7
  );
}
export function projectMap(canvas, state, { mini = false } = {}) {
  const ctx = canvas.getContext("2d"),
    w = canvas.width,
    h = canvas.height;
  const span = mini ? 142 : 385,
    scale = Math.min(w, h) / span;
  const cx = mini ? state.x : 0,
    cz = mini ? state.z : 0;
  const X = (x) => w / 2 + (x - cx) * scale,
    Y = (z) => h / 2 + (z - cz) * scale;
  ctx.fillStyle = "#0d1d23";
  ctx.fillRect(0, 0, w, h);
  for (let i = -3; i < 3; i++)
    for (let j = -3; j < 3; j++) {
      ctx.fillStyle = (i + j) % 2 ? "#254041" : "#203637";
      ctx.fillRect(X(i * GRID + 10), Y(j * GRID + 10), 36 * scale, 36 * scale);
      ctx.strokeStyle = "#365253";
      ctx.lineWidth = 1;
      ctx.strokeRect(
        X(i * GRID + 10),
        Y(j * GRID + 10),
        36 * scale,
        36 * scale,
      );
    }
  ctx.lineCap = "square";
  for (let i = -3; i <= 3; i++) {
    ctx.strokeStyle = i === 0 ? "#5a7774" : "#3d5a5b";
    ctx.lineWidth = mini ? 2 : 3;
    ctx.beginPath();
    ctx.moveTo(X(i * GRID), Y(-172));
    ctx.lineTo(X(i * GRID), Y(172));
    ctx.moveTo(X(-172), Y(i * GRID));
    ctx.lineTo(X(172), Y(i * GRID));
    ctx.stroke();
  }
  if (!mini) {
    ctx.font = "bold 12px sans-serif";
    ctx.fillStyle = "#8ea6a3";
    for (const [n, x, z] of [
      ["霓虹大道", -27, 92],
      ["海港區", 60, -90],
      ["東城", 91, 55],
    ])
      ctx.fillText(n, X(x), Y(z));
  }
  if (state.target) {
    let [tx, tz] = state.target;
    ctx.strokeStyle = "#69e9d2";
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(X(state.x), Y(state.z));
    ctx.lineTo(X(tx), Y(tz));
    ctx.stroke();
    ctx.setLineDash([]);
    let px = Math.max(8, Math.min(w - 8, X(tx))),
      py = Math.max(8, Math.min(h - 8, Y(tz)));
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = "#78f5dc";
    ctx.fillRect(-4, -4, 8, 8);
    ctx.restore();
  }
  ctx.save();
  ctx.translate(X(state.x), Y(state.z));
  ctx.rotate(-state.angle);
  ctx.fillStyle = "#ffd332";
  ctx.strokeStyle = "#141916";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(6, 7);
  ctx.lineTo(0, 4);
  ctx.lineTo(-6, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.font = "bold 11px monospace";
  ctx.fillStyle = "#a0c4ba";
  ctx.fillText("N ↑", 9, 16);
  return (px, py) =>
    nearestRoad((px - w / 2) / scale + cx, (py - h / 2) / scale + cz);
}
