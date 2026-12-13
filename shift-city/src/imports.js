import * as T from "../public/vendor/three.module.min.js";
import { GLTFLoader } from "../public/vendor/GLTFLoader.js";
import { DRACOLoader } from "../public/vendor/DRACOLoader.js";
import { MeshoptDecoder } from "../public/vendor/meshopt_decoder.module.js";
const cache = new Map();
const draco = new DRACOLoader().setDecoderPath(
  new URL("../public/vendor/draco/", import.meta.url).href,
);
function openStore() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("shift-city-models", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("forms");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
export async function storedModel(form) {
  if (cache.has(form)) return cache.get(form);
  try {
    const db = await openStore();
    return await new Promise((resolve, reject) => {
      const req = db.transaction("forms").objectStore("forms").get(form);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
      req.transaction.oncomplete = () => db.close();
    });
  } catch {
    return null;
  }
}
export async function storeModel(form, data) {
  const db = await openStore();
  await new Promise((resolve, reject) => {
    let tx = db.transaction("forms", "readwrite"),
      s = tx.objectStore("forms");
    if (data) s.put(data, form);
    else s.delete(form);
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error);
    tx.onerror = () => reject(tx.error);
  }).finally(() => db.close());
  cache.set(form, data);
}
export async function parseModel(buffer, form) {
  const manager = new T.LoadingManager();
  manager.setURLModifier((url) => {
    if (!url.startsWith("blob:") && !url.startsWith("data:"))
      throw Error("請用內嵌貼圖嘅單一 GLB 檔。");
    return url;
  });
  const gltf = await new GLTFLoader(manager)
    .setDRACOLoader(draco)
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(buffer, "");
  const model = gltf.scene,
    box = new T.Box3().setFromObject(model),
    size = box.getSize(new T.Vector3());
  if (box.isEmpty() || size.length() < 0.0001)
    throw Error("模型冇可顯示嘅網格。");
  const parent = new T.Group(),
    pivot = new T.Group();
  parent.add(pivot);
  pivot.add(model);
  model.position.sub(
    new T.Vector3(
      (box.min.x + box.max.x) / 2,
      box.min.y,
      (box.min.z + box.max.z) / 2,
    ),
  );
  const scale = form === "car" ? 4.8 / Math.max(size.x, size.z) : 5.05 / size.y;
  if (!Number.isFinite(scale)) throw Error("模型尺寸無效。");
  pivot.scale.setScalar(scale);
  pivot.rotation.y = form === "car" && size.x > size.z ? Math.PI / 2 : Math.PI;
  let mixer = null;
  if (gltf.animations.length) {
    mixer = new T.AnimationMixer(model);
    const clip =
      gltf.animations.find((a) => /walk|run|drive/i.test(a.name)) ||
      gltf.animations[0];
    mixer.clipAction(clip).play();
  }
  return { root: parent, mixer };
}
export function disposeModel(item) {
  if (!item) return;
  item.mixer?.stopAllAction();
  item.root.removeFromParent();
  item.root.traverse((n) => {
    n.geometry?.dispose();
    for (const m of [].concat(n.material || [])) {
      for (const v of Object.values(m)) if (v?.isTexture) v.dispose();
      m.dispose();
    }
  });
}
