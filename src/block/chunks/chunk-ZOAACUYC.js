// ../tmp/vc-bundle-structured-FdDpPB/EmptyBlock/scene-layout.ts
import * as BABYLON from "@babylonjs/core";
var SCENE_W = 1344;
var SCENE_H = 756;
var SCENE_OVERSCALE = 1.03;
var LETTERBOX_COLOR = { r: 0.07, g: 0.045, b: 0.035 };
var PAINTED_ROOM = { left: -328, top: -542, width: 2e3, height: 1840 };
var PAINT_FEATHER_PX = 28;
var LAYERS = [
  // Seen through the room's glass holes; same depth as the room so it never slides against the frames.
  // Shifted 50 px left: room v2's left door glass starts at x -32 (painting 296); its right
  // edge (1294) still clears the right window glass (1150).
  { id: "garden", left: -50, top: 0, width: 1344, height: 756, depth: 0, kind: "backdrop", opaque: true },
  {
    id: "room",
    left: 0,
    top: 0,
    width: 1344,
    height: 756,
    depth: 0,
    kind: "backdrop",
    painted: { pinId: "roomExtended", rect: PAINTED_ROOM }
  },
  { id: "treeLight", left: 255, top: 0, width: 941, height: 756, depth: 0.35, kind: "prop" },
  { id: "tree", left: 558, top: 0, width: 388, height: 718, depth: 0.35, kind: "prop" },
  { id: "ornTrumpet", left: 654, top: 210, width: 104, height: 71, depth: 0.35, kind: "ornament" },
  { id: "ornHorn", left: 640, top: 327, width: 102, height: 76, depth: 0.35, kind: "ornament" },
  { id: "ornViolin", left: 788, top: 172, width: 49, height: 111, depth: 0.35, kind: "ornament" },
  { id: "ornDrum", left: 761, top: 302, width: 72, height: 76, depth: 0.35, kind: "ornament" },
  { id: "ornXylophone", left: 694, top: 426, width: 92, height: 88, depth: 0.35, kind: "ornament" },
  { id: "gifts", left: 550, top: 622, width: 394, height: 108, depth: 0.35, kind: "prop" },
  { id: "lani", left: 299, top: 275, width: 168, height: 486, depth: 0.55, kind: "singer" },
  { id: "ambre", left: 111, top: 232, width: 227, height: 529, depth: 0.55, kind: "singer" },
  // Standing, facing-viewer still (static fallback; his clips replace it once loaded).
  { id: "marlo", left: 528, top: 403, width: 181, height: 340, depth: 0.7, kind: "singer" },
  { id: "moka", left: 1157, top: 622, width: 116, height: 141, depth: 0.8, kind: "dog" },
  { id: "manu", left: 930, top: 218, width: 234, height: 544, depth: 0.8, kind: "singer" }
];
var SINGER_NOTE_ANCHORS = {
  ambre: { x: 285, y: 250 },
  lani: { x: 410, y: 300 },
  marlo: { x: 665, y: 405 },
  manu: { x: 1095, y: 235 }
};
function isSingerId(id) {
  return id === "manu" || id === "ambre" || id === "lani" || id === "marlo";
}
function isOrnamentId(id) {
  return id.startsWith("orn");
}
function containRect(viewW, viewH) {
  const scale = Math.max(1e-6, Math.min(viewW / SCENE_W, viewH / SCENE_H));
  const width = SCENE_W * scale;
  const height = SCENE_H * scale;
  return { x: (viewW - width) / 2, y: (viewH - height) / 2, width, height, scale };
}
function viewToScene(px, py, viewW, viewH) {
  const r = containRect(viewW, viewH);
  if (px < r.x || py < r.y || px > r.x + r.width || py > r.y + r.height) return null;
  const sx = (px - r.x) / r.scale;
  const sy = (py - r.y) / r.scale;
  return {
    x: SCENE_W / 2 + (sx - SCENE_W / 2) / SCENE_OVERSCALE,
    y: SCENE_H / 2 + (sy - SCENE_H / 2) / SCENE_OVERSCALE
  };
}
function sceneToWorld(x, y) {
  return { x: x - SCENE_W / 2, y: SCENE_H / 2 - y };
}
function towardCameraZ(scene) {
  return scene.useRightHandedSystem ? 1 : -1;
}
function createCardCamera(scene) {
  const camZ = 1e3 * towardCameraZ(scene);
  const camera = new BABYLON.FreeCamera("cardCamera", new BABYLON.Vector3(0, 0, camZ), scene);
  camera.setTarget(new BABYLON.Vector3(0, 0, 0));
  camera.mode = BABYLON.Camera.ORTHOGRAPHIC_CAMERA;
  camera.minZ = 1;
  camera.maxZ = 2e3;
  applyCameraFit(camera);
  return camera;
}
function applyCameraFit(camera) {
  const engine = camera.getScene().getEngine();
  const w = engine.getRenderWidth();
  const h = engine.getRenderHeight();
  const r = containRect(w, h);
  camera.viewport = new BABYLON.Viewport(r.x / w, r.y / h, r.width / w, r.height / h);
  camera.orthoLeft = -SCENE_W / 2;
  camera.orthoRight = SCENE_W / 2;
  camera.orthoTop = SCENE_H / 2;
  camera.orthoBottom = -SCENE_H / 2;
}
function createLayerView(scene, def, order, root) {
  const mesh = BABYLON.MeshBuilder.CreatePlane(
    "layer-" + def.id,
    { width: def.width, height: def.height },
    scene
  );
  mesh.parent = root;
  const c = sceneToWorld(def.left + def.width / 2, def.top + def.height / 2);
  mesh.position.set(c.x, c.y, towardCameraZ(scene) * order * 0.5);
  mesh.isPickable = def.kind === "singer" || def.kind === "ornament" || def.kind === "dog";
  mesh.alphaIndex = order;
  if (def.kind === "ornament") mesh.setPivotPoint(new BABYLON.Vector3(0, def.height / 2, 0));
  else if (def.kind === "singer" || def.kind === "dog")
    mesh.setPivotPoint(new BABYLON.Vector3(0, -def.height / 2, 0));
  const material = new BABYLON.StandardMaterial("layerMat-" + def.id, scene);
  material.disableLighting = true;
  material.diffuseColor = new BABYLON.Color3(0, 0, 0);
  material.emissiveColor = new BABYLON.Color3(1, 1, 1);
  material.specularColor = new BABYLON.Color3(0, 0, 0);
  material.backFaceCulling = false;
  if (!def.opaque) {
    material.useAlphaFromDiffuseTexture = true;
    material.transparencyMode = BABYLON.Material.MATERIAL_ALPHABLEND;
  }
  mesh.material = material;
  mesh.visibility = 0;
  return { def, mesh, material, base: new BABYLON.Vector2(c.x, c.y) };
}
function setLayerPlaneRect(view, rect) {
  const d = view.def;
  const dx = rect.left + rect.width / 2 - (d.left + d.width / 2);
  const dy = -(rect.top + rect.height / 2 - (d.top + d.height / 2));
  const data = BABYLON.VertexData.CreatePlane({ width: rect.width, height: rect.height });
  const p = data.positions;
  for (let i = 0; i < p.length; i += 3) {
    p[i] += dx;
    p[i + 1] += dy;
  }
  data.applyToMesh(view.mesh, false);
}
function applyLayerTexture(view, texture) {
  texture.wrapU = BABYLON.Texture.CLAMP_ADDRESSMODE;
  texture.wrapV = BABYLON.Texture.CLAMP_ADDRESSMODE;
  if (!view.def.opaque) texture.hasAlpha = true;
  view.material.diffuseTexture = texture;
  view.material.emissiveTexture = texture;
  view.mesh.visibility = 1;
}

export {
  SCENE_W,
  SCENE_H,
  SCENE_OVERSCALE,
  LETTERBOX_COLOR,
  PAINTED_ROOM,
  PAINT_FEATHER_PX,
  LAYERS,
  SINGER_NOTE_ANCHORS,
  isSingerId,
  isOrnamentId,
  containRect,
  viewToScene,
  sceneToWorld,
  towardCameraZ,
  createCardCamera,
  applyCameraFit,
  createLayerView,
  setLayerPlaneRect,
  applyLayerTexture
};
