import {
  TapHint
} from "./chunk-VYJY7Z6N.js";
import {
  TapSparkles
} from "./chunk-IG7DGY4M.js";
import {
  TurnPhonePrompt
} from "./chunk-CY7RIR3H.js";
import {
  Preloader
} from "./chunk-3LXXEY62.js";
import {
  GardenSnow
} from "./chunk-LFR3TOMG.js";
import {
  MokaClips
} from "./chunk-CNSGOYFS.js";
import {
  SingerClips
} from "./chunk-TFXRTQL2.js";
import {
  CardMusic
} from "./chunk-XXKXCKUS.js";
import {
  OCCLUDER_LAYERS,
  tapPropById,
  withTapProps
} from "./chunk-4LOMEUXI.js";
import {
  MusicHud
} from "./chunk-WSXUN2AQ.js";
import {
  pauseWhileHidden
} from "./chunk-ATXBAVUD.js";
import {
  createFrameImageLoader,
  frameOverlayPins
} from "./chunk-A3EKFVFK.js";
import {
  contentAssetRefPackSheetKtx2Url,
  contentAssetRefPackSheetUrl,
  extractStorageKeyFromUrl,
  getContentAssetRef,
  isOwnStorageUrl,
  require_zod,
  resolveStorageUrl
} from "./chunk-RUJEQURJ.js";
import {
  GuideLinesOverlay
} from "./chunk-GA4H5JZJ.js";
import {
  CardInput
} from "./chunk-WY2WW7VQ.js";
import {
  IntroOverlay
} from "./chunk-QSA2YEYO.js";
import {
  clipUploadStats
} from "./chunk-AIVPN55H.js";
import {
  ContactShadows
} from "./chunk-ZWN4NVS2.js";
import {
  EditMode,
  LAYOUT_SAVE_KEY
} from "./chunk-GYEOZLCB.js";
import {
  loadAlphaMask
} from "./chunk-NDENGN6H.js";
import {
  CardFeedback
} from "./chunk-QFPUYCOO.js";
import {
  buildAgentObservation
} from "./chunk-XDA4F7SI.js";
import {
  BackdropExtension
} from "./chunk-EZWV3BYD.js";
import {
  LocalBeatClock
} from "./chunk-K2ENIMZ6.js";
import {
  cardEvents
} from "./chunk-FRXIQ56O.js";
import {
  CardLayout
} from "./chunk-J3XKWDRP.js";
import {
  FRAME_DEFAULT_VISIBLE,
  FRAME_STYLES,
  FrameOverlay
} from "./chunk-IRYJY2VW.js";
import {
  ParallaxController
} from "./chunk-IEEDNM6X.js";
import {
  applyCameraFraming
} from "./chunk-CCTL5RDT.js";
import {
  LAYERS,
  LETTERBOX_COLOR,
  PAINTED_ROOM,
  SCENE_OVERSCALE,
  applyCameraFit,
  applyLayerTexture,
  createCardCamera,
  createLayerView,
  isOrnamentId,
  isSingerId,
  setLayerPlaneRect
} from "./chunk-ZOAACUYC.js";
import {
  __publicField,
  __toESM
} from "./chunk-DBLL2X5H.js";

// ../tmp/vc-bundle-structured-FdDpPB/EmptyBlock/empty-block.ts
import * as BABYLON9 from "@babylonjs/core";

// lib/engine/babylon/kit/babylon-base-block.ts
import * as BABYLON8 from "@babylonjs/core";
import "@babylonjs/loaders";

// components/engine/types/block-config.ts
var import_zod4 = __toESM(require_zod(), 1);

// lib/engine/core/block-configs/block-config-form-meta.ts
var import_zod2 = __toESM(require_zod(), 1);

// lib/engine/core/block-configs/zod-introspection.ts
var import_zod = __toESM(require_zod(), 1);

// lib/engine/core/block-configs/block-config-form-meta.ts
var objectRowFieldMeta = /* @__PURE__ */ new WeakMap();
function registerBlockConfigFormObjectRowMeta(objectSchema, meta) {
  objectRowFieldMeta.set(objectSchema, meta);
}

// lib/engine/babylon/skeleton-pose.ts
import * as BABYLON from "@babylonjs/core";

// lib/engine/core/skeleton-pose-format.ts
var import_zod3 = __toESM(require_zod(), 1);
var SKELETON_POSE_SCHEMA_VERSION = 1;
var QuaternionTupleSchema = import_zod3.z.tuple([import_zod3.z.number(), import_zod3.z.number(), import_zod3.z.number(), import_zod3.z.number()]);
var BonePoseEntrySchema = import_zod3.z.object({
  rotation: QuaternionTupleSchema.optional().describe("Local rotation quaternion x,y,z,w"),
  position: import_zod3.z.object({ x: import_zod3.z.number(), y: import_zod3.z.number(), z: import_zod3.z.number() }).strict().optional().describe("Local bone position when non-zero translation is authored")
}).strict();
var SkeletonPoseFileSchema = import_zod3.z.object({
  schemaVersion: import_zod3.z.literal(SKELETON_POSE_SCHEMA_VERSION),
  bones: import_zod3.z.record(import_zod3.z.string().min(1), BonePoseEntrySchema)
}).strict();

// lib/engine/babylon/skeleton-pose.ts
function findSkeletonUnderMeshRoot(root) {
  if (root.skeleton) return root.skeleton;
  for (const m of root.getChildMeshes(true)) {
    if (m.skeleton) return m.skeleton;
  }
  return null;
}
var SKELETON_POSE_ANIM_FPS = 60;
var VCS_SKELETON_POSE_ANIMATION_PREFIX = "__vcsSkeletonPose__";
function vcsSkeletonPoseAnimationGroupName(skeleton, clipName) {
  const safe = clipName.replace(/[^a-zA-Z0-9_-]/g, "_");
  return `${VCS_SKELETON_POSE_ANIMATION_PREFIX}${skeleton.uniqueId}_${safe}`;
}
function disposeVcsSkeletonPoseAnimationGroupsForSkeleton(scene, skeleton) {
  const prefix = `${VCS_SKELETON_POSE_ANIMATION_PREFIX}${skeleton.uniqueId}_`;
  const victims = scene.animationGroups.filter((g) => g.name.startsWith(prefix));
  for (const g of victims) {
    g.stop(true);
    g.dispose();
  }
}
function createSkeletonPoseAnimationGroup(scene, skeleton, data, clipName) {
  const group = new BABYLON.AnimationGroup(
    vcsSkeletonPoseAnimationGroupName(skeleton, clipName),
    scene
  );
  const fps = SKELETON_POSE_ANIM_FPS;
  for (const [boneName, entry] of Object.entries(data.bones)) {
    const bone = skeleton.bones.find((b) => b.name === boneName);
    if (!bone) continue;
    const target = bone.getTransformNode() ?? bone;
    if (entry.rotation) {
      const q = new BABYLON.Quaternion(
        entry.rotation[0],
        entry.rotation[1],
        entry.rotation[2],
        entry.rotation[3]
      );
      const anim = new BABYLON.Animation(
        `${boneName}_rq`,
        "rotationQuaternion",
        fps,
        BABYLON.Animation.ANIMATIONTYPE_QUATERNION,
        BABYLON.Animation.ANIMATIONLOOPMODE_CYCLE
      );
      anim.setKeys([{ frame: 0, value: q }]);
      group.addTargetedAnimation(anim, target);
    }
    if (entry.position) {
      const v = new BABYLON.Vector3(entry.position.x, entry.position.y, entry.position.z);
      const anim = new BABYLON.Animation(
        `${boneName}_pos`,
        "position",
        fps,
        BABYLON.Animation.ANIMATIONTYPE_VECTOR3,
        BABYLON.Animation.ANIMATIONLOOPMODE_CYCLE
      );
      anim.setKeys([{ frame: 0, value: v }]);
      group.addTargetedAnimation(anim, target);
    }
  }
  group.from = 0;
  group.to = 0;
  group.stop();
  group.goToFrame(0);
  return group;
}

// lib/engine/babylon/kit/texture-filter-inspector.ts
import * as BABYLON2 from "@babylonjs/core";
var SPRITE_TEXTURE_SAMPLING_TABLE = [
  { id: "nearest", label: "Nearest", mode: BABYLON2.Texture.NEAREST_NEAREST },
  { id: "bilinear", label: "Bilinear", mode: BABYLON2.Texture.BILINEAR_SAMPLINGMODE },
  { id: "trilinear", label: "Trilinear", mode: BABYLON2.Texture.TRILINEAR_SAMPLINGMODE },
  {
    id: "nearest_mip_linear",
    label: "Nearest \xB7 mip linear",
    mode: BABYLON2.Texture.NEAREST_NEAREST_MIPLINEAR
  },
  {
    id: "linear_mip_nearest",
    label: "Linear \xB7 mip nearest",
    mode: BABYLON2.Texture.LINEAR_LINEAR_MIPNEAREST
  },
  {
    id: "nearest_mip_nearest",
    label: "Nearest \xB7 mip nearest",
    mode: BABYLON2.Texture.NEAREST_NEAREST_MIPNEAREST
  },
  {
    id: "nearest_linear_mip_linear",
    label: "Nearest / linear \xB7 mip linear",
    mode: BABYLON2.Texture.NEAREST_LINEAR_MIPLINEAR
  },
  {
    id: "linear_nearest_mip_nearest",
    label: "Linear / nearest \xB7 mip nearest",
    mode: BABYLON2.Texture.LINEAR_NEAREST_MIPNEAREST
  }
];
var SPRITE_TEXTURE_SAMPLING_ZOD_ENUM = SPRITE_TEXTURE_SAMPLING_TABLE.map((r) => r.id);
var TEXTURE_SAMPLING_OPTIONS = SPRITE_TEXTURE_SAMPLING_TABLE.map(({ label, mode }) => ({ label, mode }));
function spriteTextureSamplingToBabylonMode(id) {
  const row = SPRITE_TEXTURE_SAMPLING_TABLE.find((r) => r.id === id);
  return row?.mode;
}
var SPRITE_BLEND_MODE_TABLE = [
  {
    id: "alpha-blend",
    label: "Alpha blend (soft edges)",
    transparencyMode: BABYLON2.Material.MATERIAL_ALPHABLEND,
    alphaMode: BABYLON2.Constants.ALPHA_COMBINE
  },
  {
    id: "alpha-test",
    label: "Alpha test (crisp edges)",
    transparencyMode: BABYLON2.Material.MATERIAL_ALPHATEST,
    alphaMode: BABYLON2.Constants.ALPHA_COMBINE
  },
  {
    id: "alpha-test-blend",
    label: "Alpha test + blend",
    transparencyMode: BABYLON2.Material.MATERIAL_ALPHATESTANDBLEND,
    alphaMode: BABYLON2.Constants.ALPHA_COMBINE
  },
  {
    id: "additive",
    label: "Additive (glow)",
    transparencyMode: BABYLON2.Material.MATERIAL_ALPHABLEND,
    alphaMode: BABYLON2.Constants.ALPHA_ADD
  },
  {
    id: "multiply",
    label: "Multiply (darken)",
    transparencyMode: BABYLON2.Material.MATERIAL_ALPHABLEND,
    alphaMode: BABYLON2.Constants.ALPHA_MULTIPLY
  },
  {
    id: "screen",
    label: "Screen (lighten)",
    transparencyMode: BABYLON2.Material.MATERIAL_ALPHABLEND,
    alphaMode: BABYLON2.Constants.ALPHA_SCREENMODE
  },
  {
    id: "premultiplied",
    label: "Premultiplied alpha",
    transparencyMode: BABYLON2.Material.MATERIAL_ALPHABLEND,
    alphaMode: BABYLON2.Constants.ALPHA_PREMULTIPLIED_PORTERDUFF
  }
];
var SPRITE_BLEND_MODE_ZOD_ENUM = SPRITE_BLEND_MODE_TABLE.map((r) => r.id);
function spriteBlendModeToBabylonSettings(id) {
  const row = SPRITE_BLEND_MODE_TABLE.find((r) => r.id === id);
  return row ? { transparencyMode: row.transparencyMode, alphaMode: row.alphaMode } : void 0;
}

// components/engine/types/block-config.ts
var Vector3Schema = import_zod4.z.object({ x: import_zod4.z.number(), y: import_zod4.z.number(), z: import_zod4.z.number() });
var TransformSchema = import_zod4.z.object({
  position: Vector3Schema.optional(),
  rotation: Vector3Schema.optional(),
  scale: import_zod4.z.union([import_zod4.z.number(), Vector3Schema]).optional()
});
registerBlockConfigFormObjectRowMeta(TransformSchema, {
  injectOptionalKeysForForm: ["position", "rotation", "scale"],
  placeSfxAndSpriteShadowWhenIdPrefixes: [],
  clipIdsFromParentField: "audio"
});
var DEFAULT_TRANSFORM = {
  position: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0 },
  scale: { x: 1, y: 1, z: 1 }
};
var DEFAULT_SPRITE_GROUND_SHADOW_OPACITY = 0.4;
var DEFAULT_SPRITE_GROUND_SHADOW_STRETCH_X = 1.75;
var SpriteGroundShadowInnerSchema = import_zod4.z.object({
  enabled: import_zod4.z.boolean().default(true).describe("When false, no ground shadow is drawn for this sticker on the playfield."),
  stretchX: import_zod4.z.number().min(0.25).max(4).default(DEFAULT_SPRITE_GROUND_SHADOW_STRETCH_X).describe(
    "StickerScene: horizontal stretch multiplier on the shadow quad (default 1.75; with `shadowModelId`, combine with `stretchY` and texture aspect for natural shape)."
  ),
  stretchY: import_zod4.z.number().min(0.25).max(4).default(1).describe(
    "StickerScene: vertical stretch multiplier on the shadow quad (1 = default; with `shadowModelId`, combined with `stretchX` and texture aspect for natural shape)."
  ),
  offsetX: import_zod4.z.number().default(0).describe("Horizontal offset in sticker local space (added after footprint placement)."),
  offsetY: import_zod4.z.number().default(0).describe("Vertical offset in sticker local space (added after footprint placement)."),
  opacity: import_zod4.z.number().min(0).max(1).default(DEFAULT_SPRITE_GROUND_SHADOW_OPACITY).describe(
    "StickerScene: scales playfield ground shadow material alpha (1 = 100% of baseline strength; 0 = fully transparent). Default 0.4 (40%)."
  ),
  shadowModelId: import_zod4.z.string().optional().describe(
    "StickerScene: `models[].id` of a `shadow-*` sprite row whose primary `imageUrls[0]` is the playfield ground shadow texture. When omitted, a procedural radial shadow is used."
  )
}).strict();
var SpriteGroundShadowSchema = import_zod4.z.preprocess((val) => {
  if (!val || typeof val !== "object" || Array.isArray(val)) return val;
  const o = { ...val };
  const hasStretchX = typeof o.stretchX === "number" && Number.isFinite(o.stretchX);
  const hasStretchY = typeof o.stretchY === "number" && Number.isFinite(o.stretchY);
  if (typeof o.intensity === "number" && Number.isFinite(o.intensity)) {
    if (!hasStretchX) o.stretchX = o.intensity;
    if (!hasStretchY) o.stretchY = o.intensity;
  }
  delete o.intensity;
  return o;
}, SpriteGroundShadowInnerSchema);
function resolveTransform(t) {
  if (!t) return { ...DEFAULT_TRANSFORM };
  let resolvedScale = DEFAULT_TRANSFORM.scale;
  if (t.scale !== void 0) {
    if (typeof t.scale === "number") {
      resolvedScale = { x: t.scale, y: t.scale, z: t.scale };
    } else {
      resolvedScale = t.scale;
    }
  }
  return {
    position: t.position ?? DEFAULT_TRANSFORM.position,
    rotation: t.rotation ?? DEFAULT_TRANSFORM.rotation,
    scale: resolvedScale
  };
}
var BaseModelSchema = import_zod4.z.object({
  transform: TransformSchema,
  visible: import_zod4.z.boolean().optional().describe("Whether the mesh hierarchy is visible. Defaults to true."),
  pickable: import_zod4.z.boolean().optional().describe("Whether the mesh can be picked/clicked. Defaults to true."),
  renderingGroupId: import_zod4.z.number().int().min(0).max(3).optional().describe("Babylon rendering group (0\u20133). Controls draw order layering."),
  hiddenMeshNames: import_zod4.z.array(import_zod4.z.string().min(1)).optional().describe(
    "Exact descendant node names to hide (setEnabled(false)) after load. Travels with the Model, so every consumer (bone attachments, spawn targets, environment) hides the same child parts. Case-sensitive; list the node name exactly as it appears in the scene graph."
  ),
  skeletonPoses: import_zod4.z.array(
    import_zod4.z.object({
      name: import_zod4.z.string().min(1).describe("Stable clip id for this pose (AnimationGroup label)."),
      url: import_zod4.z.string().min(1).describe("Pose JSON URL (same resolution rules as glTF url).")
    }).strict()
  ).min(1).optional().describe(
    "Named skeleton pose JSON files (schemaVersion + bones each). Mutually exclusive with skeletonPose."
  ),
  skeletonPose: SkeletonPoseFileSchema.optional().describe(
    "Inline skeleton pose (same shape as pose JSON file). Mutually exclusive with skeletonPoses."
  )
});
function spriteRecordToImageUrlsInput(val) {
  if (!val || typeof val !== "object" || Array.isArray(val)) return val;
  const o = val;
  if (o.type !== "sprite") return val;
  const urls = [];
  const push = (s) => {
    if (typeof s === "string" && s.trim()) urls.push(s.trim());
  };
  if (Array.isArray(o.imageUrls)) {
    for (const u of o.imageUrls) push(u);
  }
  if (urls.length === 0) {
    push(o.imageUrl);
    if (Array.isArray(o.variantImageUrls)) {
      for (const u of o.variantImageUrls) push(u);
    }
  }
  if (urls.length === 0) urls.push("");
  const next = { ...o };
  delete next.imageUrl;
  delete next.variantImageUrls;
  next.imageUrls = urls;
  return next;
}
var PRIMITIVE_SHAPE_ALIASES = {
  box: "cube",
  cuboid: "cube",
  ball: "sphere",
  quad: "plane",
  rect: "plane",
  rectangle: "plane",
  tube: "cylinder",
  pipe: "cylinder"
};
function canonicalPrimitiveShape(raw) {
  if (typeof raw !== "string") return raw;
  const normalized = raw.trim().toLowerCase();
  return PRIMITIVE_SHAPE_ALIASES[normalized] ?? normalized;
}
function coercePrimitiveShapeAliasInput(val) {
  if (!val || typeof val !== "object" || Array.isArray(val)) return val;
  const o = val;
  if (o.type !== "primitive" && o.type !== "locator") return val;
  if (typeof o.shape !== "string") return val;
  const canonical = canonicalPrimitiveShape(o.shape);
  if (canonical === o.shape) return val;
  return { ...o, shape: canonical };
}
var SpriteModelObjectSchema = BaseModelSchema.extend({
  type: import_zod4.z.literal("sprite"),
  imageUrls: import_zod4.z.array(import_zod4.z.string()).min(1).describe(
    "Sprite textures: ordered list. Which entry the engine loads for the plane is `imageUrlIndex` (default 0). StickerScene peel also uses the full list."
  ),
  ktx2Urls: import_zod4.z.array(import_zod4.z.string()).optional().describe(
    "Optional KTX2 sidecars parallel to `imageUrls` (same index). Prefer durable storage keys. Blank/missing entry = PNG-only for that slot."
  ),
  /**
   * Which encoding the mesh loader loads for the active diffuse.
   * - `auto` (default / omitted): prefer `ktx2Urls[i]` when present, else `imageUrls[i]`
   * - `png`: always `imageUrls[i]`
   * - `ktx2`: prefer `ktx2Urls[i]`, fall back to `imageUrls[i]` if missing/unloadable
   */
  textureFormat: import_zod4.z.enum(["auto", "png", "ktx2"]).optional(),
  imageUrlIndex: import_zod4.z.number().int().min(0).optional().describe(
    "Index into `imageUrls` for the diffuse the mesh loader and transforms apply (default 0)."
  ),
  fitImage: import_zod4.z.boolean().optional().describe("Scale the plane to match image pixel dimensions"),
  fitScale: import_zod4.z.number().min(0.01).max(10).optional().describe(
    "Multiplier for image pixel dimensions when fitImage is true (divided by 10 at runtime). When fitMode is sheetProfile, multiplies the linked sheet profile's frameWorldSize instead (default 1)."
  ),
  fitMode: import_zod4.z.enum(["image", "viewport", "sheetProfile"]).optional().describe(
    "Whether to fit to image pixel dimensions, the camera viewport, or defer entirely to a block-authored sheet profile (sheetProfile \u2014 requires `sheetProfileId`; the model carries no image/scale of its own, the block sets diffuse texture, UVs, and scale on this mesh every frame from that profile's data)."
  ),
  fitDimension: import_zod4.z.enum(["width", "height"]).optional().describe("Which viewport dimension to fill when fitMode is viewport"),
  sheetProfileId: import_zod4.z.string().optional().describe(
    "Id of a block-authored sheet profile (e.g. SpriteRunner `sheetProfiles[].id`) that owns this sprite's texture/UVs/scale at runtime. Required when fitMode is sheetProfile; the block resolves it, not the generic mesh loader."
  ),
  groundShadow: SpriteGroundShadowSchema.optional().describe(
    "Placed-sticker playfield ground shadow (StickerScene sticker-* models)"
  ),
  textureSampling: import_zod4.z.enum(SPRITE_TEXTURE_SAMPLING_ZOD_ENUM).optional().describe(
    "Babylon texture sampling preset (stable string id, e.g. trilinear \u2192 TRILINEAR_SAMPLINGMODE)"
  ),
  blendMode: import_zod4.z.enum(SPRITE_BLEND_MODE_ZOD_ENUM).optional().describe(
    "Babylon blend preset (stable string id \u2192 Material.transparencyMode + Engine.ALPHA_* pair, e.g. alpha-test discards fringe pixels from background-removed cutouts). Omitted = Babylon default straight-alpha blending."
  )
});
var ModelDiscriminatedSchema = import_zod4.z.discriminatedUnion("type", [
  BaseModelSchema.extend({
    type: import_zod4.z.literal("url"),
    url: import_zod4.z.string()
  }),
  BaseModelSchema.extend({
    type: import_zod4.z.literal("primitive"),
    shape: import_zod4.z.enum(["sphere", "cube", "plane", "cylinder"]),
    color: import_zod4.z.string()
  }),
  BaseModelSchema.extend({
    type: import_zod4.z.literal("locator"),
    shape: import_zod4.z.enum(["sphere", "cube", "plane", "cylinder", "point", "axis"]).optional(),
    color: import_zod4.z.string().optional()
  }),
  SpriteModelObjectSchema
]);
var ModelDiscriminatedWithPoseRefine = ModelDiscriminatedSchema.superRefine((data, ctx) => {
  const hasNamedPoses = (data.skeletonPoses?.length ?? 0) > 0;
  const hasInline = data.skeletonPose != null;
  if (hasNamedPoses && hasInline) {
    ctx.addIssue({
      code: import_zod4.z.ZodIssueCode.custom,
      message: "Cannot set both skeletonPoses and skeletonPose",
      path: ["skeletonPoses"]
    });
  }
  if (data.skeletonPoses?.length) {
    const seen = /* @__PURE__ */ new Set();
    for (let i = 0; i < data.skeletonPoses.length; i++) {
      const n = data.skeletonPoses[i].name.trim();
      if (seen.has(n)) {
        ctx.addIssue({
          code: import_zod4.z.ZodIssueCode.custom,
          message: `Duplicate skeleton pose name: ${n}`,
          path: ["skeletonPoses", i, "name"]
        });
      }
      seen.add(n);
    }
  }
});
var ModelDiscriminatedWithSpriteIndexRefine = ModelDiscriminatedWithPoseRefine.superRefine(
  (val, ctx) => {
    if (val && typeof val === "object" && val.type === "sprite") {
      const s = val;
      const n = s.imageUrls.length;
      if (n > 0 && s.imageUrlIndex != null && s.imageUrlIndex >= n) {
        ctx.addIssue({
          code: import_zod4.z.ZodIssueCode.custom,
          message: "imageUrlIndex must be less than imageUrls.length",
          path: ["imageUrlIndex"]
        });
      }
      if (s.fitMode === "sheetProfile" && !s.sheetProfileId?.trim()) {
        ctx.addIssue({
          code: import_zod4.z.ZodIssueCode.custom,
          message: "sheetProfileId is required when fitMode is sheetProfile",
          path: ["sheetProfileId"]
        });
      }
    }
  }
);
var ModelSchema = import_zod4.z.preprocess(
  (val) => spriteRecordToImageUrlsInput(coercePrimitiveShapeAliasInput(val)),
  ModelDiscriminatedWithSpriteIndexRefine
);
function spriteImageUrls(model) {
  return Array.isArray(model.imageUrls) ? model.imageUrls : [];
}
function spriteKtx2Urls(model) {
  return Array.isArray(model.ktx2Urls) ? model.ktx2Urls : [];
}
function getSpritePrimaryImageUrl(model) {
  if (model.type !== "sprite") return "";
  const u = spriteImageUrls(model);
  if (u.length > 0 && typeof u[0] === "string") return u[0].trim();
  return "";
}
function resolveSpriteImageUrlIndex(model) {
  if (model.type !== "sprite") return 0;
  const urls = spriteImageUrls(model);
  const n = urls.length;
  if (n === 0) return 0;
  const raw = model.imageUrlIndex;
  const i = raw == null || !Number.isFinite(raw) ? 0 : Math.trunc(raw);
  return Math.max(0, Math.min(i, n - 1));
}
function getActiveSpriteImageUrl(model) {
  if (model.type !== "sprite") return "";
  const urls = spriteImageUrls(model);
  if (urls.length === 0) return "";
  const i = resolveSpriteImageUrlIndex(model);
  const s = urls[i];
  return typeof s === "string" ? s.trim() : "";
}
function getActiveSpriteKtx2Url(model) {
  if (model.type !== "sprite") return "";
  const urls = spriteKtx2Urls(model);
  if (urls.length === 0) return "";
  const i = resolveSpriteImageUrlIndex(model);
  const s = urls[i];
  return typeof s === "string" ? s.trim() : "";
}
function normalizeSkeletonPoses(model) {
  const arr = model.skeletonPoses;
  if (!arr?.length) return [];
  return arr.map((e) => ({ name: e.name.trim(), url: e.url.trim() })).filter((e) => e.name.length > 0 && e.url.length > 0);
}
function normalizeUrlForIdentity(url) {
  if (isOwnStorageUrl(url)) {
    const key = extractStorageKeyFromUrl(url);
    if (key) return key;
  }
  return url;
}
function getModelId(model) {
  if (model.type === "url") return normalizeUrlForIdentity(model.url);
  if (model.type === "sprite") {
    const primary = normalizeUrlForIdentity(getSpritePrimaryImageUrl(model));
    const urls = spriteImageUrls(model);
    const rest = urls.length > 1 ? urls.slice(1).map((u) => normalizeUrlForIdentity(u)).join("|") : "";
    return rest ? `sprite-${primary}~${rest}` : `sprite-${primary}`;
  }
  if (model.type === "locator") return `locator-${model.shape || "cube"}`;
  return model.shape;
}
var AudioSchema = import_zod4.z.object({
  url: import_zod4.z.string().describe("URL or storage path of the audio file"),
  loop: import_zod4.z.boolean().optional().describe("Whether the audio should loop (default: false)"),
  volume: import_zod4.z.number().min(0).max(1).optional().describe("Playback volume 0-1 (default: 1)")
}).strict();
var AudioClipEntrySchema = import_zod4.z.object({
  id: import_zod4.z.string().describe("Unique identifier for this audio clip"),
  audio: AudioSchema
}).strict();
var AudioClipsSchema = import_zod4.z.array(AudioClipEntrySchema).describe("Id-keyed audio clips for this block content");
var CameraSchema = import_zod4.z.object({
  cameraType: import_zod4.z.enum(["arcRotate", "free", "orthographic", "follow"]).optional().describe("Type of camera (default arcRotate)"),
  orthoSize: import_zod4.z.number().min(0.1).max(1e3).optional().describe(
    "Half-height of the orthographic viewport (only used when cameraType is orthographic)"
  ),
  position: import_zod4.z.object({
    x: import_zod4.z.number().min(-1e3).max(1e3),
    y: import_zod4.z.number().min(-1e3).max(1e3),
    z: import_zod4.z.number().min(-1e3).max(1e3)
  }).strict(),
  target: import_zod4.z.object({
    x: import_zod4.z.number().min(-1e3).max(1e3),
    y: import_zod4.z.number().min(-1e3).max(1e3),
    z: import_zod4.z.number().min(-1e3).max(1e3)
  }).strict().optional(),
  fov: import_zod4.z.number().min(0.1).max(3.14).optional(),
  followTarget: import_zod4.z.string().trim().min(1).optional().describe("Object to Follow"),
  followDistance: import_zod4.z.number().min(0.1).max(1e3).optional().describe("Distance behind followed object"),
  followHeightOffset: import_zod4.z.number().min(-1e3).max(1e3).optional().describe("Height above followed object"),
  followRotationOffset: import_zod4.z.number().min(-360).max(360).optional().describe("Bearing around followed object"),
  followAcceleration: import_zod4.z.number().min(0).max(10).optional().describe("Follow smoothing"),
  followMaxSpeed: import_zod4.z.number().min(0).max(1e4).optional().describe("Maximum follow speed"),
  /** Near clipping plane (Babylon `Camera.minZ`). */
  near: import_zod4.z.number().min(1e-3).max(100),
  /** Far clipping plane (Babylon `Camera.maxZ`). */
  far: import_zod4.z.number().min(1).max(1e5),
  lowerRadiusLimit: import_zod4.z.number().min(0).max(1e3).optional().describe("Minimum zoom distance"),
  upperRadiusLimit: import_zod4.z.number().min(0).max(1e3).optional().describe("Maximum zoom distance"),
  wheelPrecision: import_zod4.z.number().min(1).max(1e3).optional().describe("Scroll wheel sensitivity")
}).strict();
var LightShadowCasterPolicySchema = import_zod4.z.enum(["sceneVisibleNonInternal"]);
var LightShadowSchema = import_zod4.z.object({
  mapSize: import_zod4.z.number().min(256).max(4096).optional().describe("Shadow map resolution (e.g. 1024)."),
  useBlurExponentialShadowMap: import_zod4.z.boolean().optional().describe("Use blur exponential shadow map on the ShadowGenerator."),
  autoCalcShadowZBounds: import_zod4.z.boolean().optional().describe("Set autoCalcShadowZBounds on the directional light used for shadows."),
  casterPolicy: LightShadowCasterPolicySchema.optional().describe(
    "Shadow caster registration policy for this light (defaults to sceneVisibleNonInternal)."
  )
}).strict();
function resolveLightShadowSettings(shadow) {
  return {
    mapSize: shadow.mapSize ?? 1024,
    useBlurExponentialShadowMap: shadow.useBlurExponentialShadowMap ?? true,
    autoCalcShadowZBounds: shadow.autoCalcShadowZBounds ?? true,
    casterPolicy: shadow.casterPolicy ?? "sceneVisibleNonInternal"
  };
}
function hasLightShadowSettings(shadow) {
  if (shadow == null) return false;
  return shadow.mapSize !== void 0 || shadow.useBlurExponentialShadowMap !== void 0 || shadow.autoCalcShadowZBounds !== void 0 || shadow.casterPolicy !== void 0;
}
var LightSchema = import_zod4.z.object({
  type: import_zod4.z.enum(["hemispheric", "directional", "point", "spot"]),
  direction: Vector3Schema.optional(),
  position: Vector3Schema.optional(),
  intensity: import_zod4.z.number().min(0).max(1e4).optional(),
  color: import_zod4.z.string().optional(),
  range: import_zod4.z.number().min(0).max(1e4).optional(),
  shadow: LightShadowSchema.optional().describe(
    "Shadow tuning; omit or {} for no shadows. Non-empty object enables shadows (per-field defaults in block code)."
  ),
  angle: import_zod4.z.number().min(0).max(360).optional(),
  exponent: import_zod4.z.number().min(0).max(10).optional()
}).strict();
var LightingSchema = import_zod4.z.array(
  import_zod4.z.object({
    id: import_zod4.z.string(),
    light: LightSchema
  }).strict()
);

// server-stub:@sentry/nextjs
var captureException = () => {
};
var captureMessage = () => {
};

// lib/engine/babylon/kit/mesh-loader.ts
import * as BABYLON4 from "@babylonjs/core";
import "@babylonjs/loaders";

// lib/engine/babylon/load-preferred-texture.ts
import * as BABYLON3 from "@babylonjs/core";

// lib/engine/core/image-format.ts
var IMAGE_FORMAT_META_KEY = "imageFormat";
function normalizeImageFormat(value) {
  return value === "webp" || value === "ktx2" ? value : "auto";
}
function readImageFormatFromMeta(meta) {
  if (!meta || typeof meta !== "object") return "auto";
  return normalizeImageFormat(meta[IMAGE_FORMAT_META_KEY]);
}
function imageFormatFromMetaContent(raw) {
  if (!raw) return "auto";
  try {
    return readImageFormatFromMeta(JSON.parse(raw));
  } catch {
    return "auto";
  }
}
function applyImageFormat(slotFormat, imageFormat) {
  if (imageFormat === "webp") return "png";
  if (imageFormat === "ktx2") return "ktx2";
  return slotFormat;
}
function readDocumentImageFormat() {
  if (typeof document === "undefined") return "auto";
  const raw = document.getElementById("workspace-meta")?.textContent;
  return imageFormatFromMetaContent(raw);
}

// lib/engine/core/texture-url.ts
function normalizeSheetTextureFormat(value) {
  if (value === "png" || value === "ktx2" || value === "auto") return value;
  return "auto";
}
function preferTextureUrl(pair, imageFormat = readDocumentImageFormat()) {
  const imageUrl = typeof pair.imageUrl === "string" ? pair.imageUrl.trim() : "";
  const ktx2 = typeof pair.ktx2Url === "string" ? pair.ktx2Url.trim() : "";
  const format = normalizeSheetTextureFormat(applyImageFormat(pair.textureFormat, imageFormat));
  if (format === "png") return imageUrl;
  if (format === "ktx2") return ktx2 || imageUrl;
  return ktx2 || imageUrl;
}
function isKtx2Url(url) {
  if (typeof url !== "string" || !url.trim()) return false;
  if (/^data:image\/ktx2[;,]/i.test(url)) return true;
  try {
    const path = new URL(url, "http://localhost").pathname;
    if (path.toLowerCase().endsWith(".ktx2")) return true;
  } catch {
    if (url.trim().toLowerCase().split("?")[0]?.endsWith(".ktx2")) return true;
  }
  if (typeof window !== "undefined" && url.startsWith("blob:")) {
    const assets = window.__vcPlaygroundAssets;
    if (assets?.isKtx2ResolvedUrl?.(url)) return true;
  }
  return false;
}

// lib/engine/babylon/load-preferred-texture.ts
function trimmed(value) {
  return typeof value === "string" ? value.trim() : "";
}
function shouldForceKtx2TextureLoader(url, pair, urlForLoaderHint) {
  const attempted = trimmed(url);
  const hint = trimmed(urlForLoaderHint);
  const ktx2 = trimmed(pair.ktx2Url);
  if (isKtx2Url(attempted) || isKtx2Url(hint)) return true;
  if (ktx2 && (attempted === ktx2 || hint === ktx2)) return true;
  return false;
}
function ktx2TextureLoaderHint(url, pair, urlForLoaderHint) {
  if (shouldForceKtx2TextureLoader(url, pair, urlForLoaderHint)) {
    return { forcedExtension: ".ktx2", mimeType: "image/ktx2" };
  }
  return {};
}
function createPreferredTexture(scene, url, pair, options) {
  const creation = {
    onError: options?.onError,
    ...ktx2TextureLoaderHint(url, pair, options?.urlForLoaderHint ?? url)
  };
  if (options?.samplingMode != null) creation.samplingMode = options.samplingMode;
  const tex = new BABYLON3.Texture(url, scene, creation);
  if (options?.hasAlpha != null) tex.hasAlpha = options.hasAlpha;
  if (options?.wrapU != null) tex.wrapU = options.wrapU;
  if (options?.wrapV != null) tex.wrapV = options.wrapV;
  return tex;
}
var failedUploads = /* @__PURE__ */ new WeakSet();
function findLiveUpload(scene, url) {
  for (const internal of scene.getEngine().getLoadedTexturesCache()) {
    if (internal.url !== url || internal.isCube || internal.invertY !== true) continue;
    if (failedUploads.has(internal) || internal._references <= 0) continue;
    return internal;
  }
  return null;
}
function textureOnUpload(scene, internal, options) {
  internal.incrementReferences();
  const tex = new BABYLON3.Texture(internal.url, scene, {
    internalTexture: internal,
    noMipmap: !internal.generateMipMaps,
    invertY: internal.invertY,
    samplingMode: internal.samplingMode
  });
  if (options?.hasAlpha != null) tex.hasAlpha = options.hasAlpha;
  if (options?.wrapU != null) tex.wrapU = options.wrapU;
  if (options?.wrapV != null) tex.wrapV = options.wrapV;
  return new Promise((resolve) => {
    tex.onLoadObservable.addOnce(() => resolve(tex));
    if (!internal.isReady) {
      internal.onErrorObservable.addOnce(() => {
        failedUploads.add(internal);
        tex.dispose();
        resolve(null);
      });
    }
  });
}
async function loadPreferredTexture(scene, pair, options) {
  const imageUrl = trimmed(pair.imageUrl);
  const ktx2Url = trimmed(pair.ktx2Url);
  if (!imageUrl && !ktx2Url) return null;
  const preferredAuthored = preferTextureUrl({
    imageUrl,
    ktx2Url: ktx2Url || null,
    textureFormat: pair.textureFormat
  });
  if (!preferredAuthored) return null;
  const resolveUrls = options?.resolveUrls !== false;
  const tryLoad = async (authored) => {
    const url = resolveUrls ? await resolveStorageUrl(authored) : authored;
    if (!url) return null;
    const live = findLiveUpload(scene, url);
    if (live) return textureOnUpload(scene, live, options);
    return new Promise((resolve) => {
      let settled = false;
      let tex2 = null;
      let failed = false;
      const finish = (value) => {
        if (settled) return;
        settled = true;
        resolve(value);
      };
      tex2 = createPreferredTexture(scene, url, pair, {
        samplingMode: options?.samplingMode,
        wrapU: options?.wrapU,
        wrapV: options?.wrapV,
        hasAlpha: options?.hasAlpha,
        urlForLoaderHint: authored,
        onError: (message, exception) => {
          if (settled) return;
          failed = true;
          const internal = tex2?.getInternalTexture();
          if (internal) failedUploads.add(internal);
          tex2?.dispose();
          options?.onError?.(message, exception, url);
          finish(null);
        }
      });
      if (failed) {
        const internal = tex2.getInternalTexture();
        if (internal) failedUploads.add(internal);
        tex2.dispose();
        return;
      }
      if (tex2.isReady()) finish(tex2);
      else tex2.onLoadObservable.addOnce(() => finish(tex2));
    });
  };
  let tex = await tryLoad(preferredAuthored);
  if (!tex && ktx2Url && preferredAuthored === ktx2Url && imageUrl) {
    tex = await tryLoad(imageUrl);
  }
  return tex;
}

// lib/engine/core/deprecated-content-helpers.ts
var DEPRECATED_CONTENT_HELPER_PREFIX = "[Runtime kit]";
function deprecatedContentHelperMessage(helper, key, replacement) {
  return `${DEPRECATED_CONTENT_HELPER_PREFIX} ${helper} is deprecated: content.${key} is retired. ${replacement} Load media from content.assetRefs (getContentAssetRef + loadAssetRefModel / loadAssetRefTexture).`;
}

// lib/engine/babylon/kit/mesh-loader.ts
function importUrlModelGlbViewerStyle(scene, resolvedUrl, onProgress, pluginExtension) {
  return new Promise((resolve, reject) => {
    try {
      BABYLON4.SceneLoader.ImportMesh(
        "",
        "",
        resolvedUrl,
        scene,
        (meshes, particleSystems, skeletons, animationGroups, transformNodes, geometries, lights, spriteManagers) => {
          resolve({
            meshes,
            particleSystems,
            skeletons,
            animationGroups,
            transformNodes,
            geometries,
            lights,
            spriteManagers
          });
        },
        onProgress ?? void 0,
        (_scene, message, exception) => {
          reject(
            exception ?? new Error(typeof message === "string" ? message : "Model load failed")
          );
        },
        pluginExtension ?? null
      );
    } catch (e) {
      reject(e instanceof Error ? e : new Error(String(e)));
    }
  });
}
var IMPORTED_ANIMATION_GROUPS_METADATA_KEY = "vcsImportedAnimationGroups";
var SCENE_LOADER_IMPORT_METADATA_KEY = "vcsSceneLoaderImport";
function readSceneLoaderImportFromMesh(mesh) {
  const meta = mesh.metadata;
  if (meta == null || typeof meta !== "object" || Array.isArray(meta)) return void 0;
  const raw = meta[SCENE_LOADER_IMPORT_METADATA_KEY];
  if (raw == null || typeof raw !== "object" || Array.isArray(raw)) return void 0;
  const o = raw;
  if (!Array.isArray(o.meshes) || !Array.isArray(o.skeletons)) return void 0;
  return {
    meshes: o.meshes,
    skeletons: o.skeletons
  };
}
var urlLoadedModelAnimationGroupsByRoot = /* @__PURE__ */ new WeakMap();
function findSkeletonForSceneLoaderResult(primaryRoot, result) {
  const fromPrimary = findSkeletonUnderMeshRoot(primaryRoot);
  if (fromPrimary) return fromPrimary;
  for (const m of result.meshes) {
    if (m === primaryRoot) continue;
    const s = findSkeletonUnderMeshRoot(m);
    if (s) return s;
  }
  for (const m of result.meshes) {
    if (m.skeleton) return m.skeleton;
    for (const c of m.getChildMeshes(true)) {
      if (c.skeleton) return c.skeleton;
    }
  }
  if (result.skeletons.length === 1) return result.skeletons[0];
  return result.skeletons.length > 0 ? result.skeletons[0] : null;
}
function pickSkinningSkeletonFromImportedMeshes(meshes) {
  for (const m of meshes) {
    if (m.skeleton) {
      return m.skeleton;
    }
    for (const c of m.getChildMeshes(true)) {
      if (c.skeleton) {
        return c.skeleton;
      }
    }
  }
  return null;
}
function resolveSkeletonForModelPose(rootMesh, importCtx) {
  if (importCtx?.meshes?.length) {
    const fromMesh = pickSkinningSkeletonFromImportedMeshes(importCtx.meshes);
    if (fromMesh) return fromMesh;
    return findSkeletonForSceneLoaderResult(rootMesh, importCtx);
  }
  return findSkeletonUnderMeshRoot(rootMesh);
}
function applySpriteConfigTextureSampling(tex, model) {
  if (model.textureSampling == null) return;
  const mode = spriteTextureSamplingToBabylonMode(model.textureSampling);
  if (mode == null) return;
  try {
    tex.updateSamplingMode(mode);
  } catch {
  }
}
function scheduleSpriteTextureSampling(tex, model) {
  if (model.textureSampling == null) return;
  const run = () => applySpriteConfigTextureSampling(tex, model);
  if (tex.isReady()) run();
  else tex.onLoadObservable.addOnce(run);
}
function spriteTextureUrlPair(model) {
  return {
    imageUrl: getActiveSpriteImageUrl(model),
    ktx2Url: getActiveSpriteKtx2Url(model) || null,
    textureFormat: model.textureFormat
  };
}
function spriteTextureSamplingMode(model) {
  if (model.textureSampling == null) return void 0;
  const mode = spriteTextureSamplingToBabylonMode(model.textureSampling);
  return mode ?? void 0;
}
async function loadSpriteDiffuseTexture(scene, model, options) {
  const pair = spriteTextureUrlPair(model);
  const authoredPng = typeof pair.imageUrl === "string" ? pair.imageUrl : "";
  const authoredKtx2 = typeof pair.ktx2Url === "string" ? pair.ktx2Url.trim() : "";
  if (!authoredPng && !authoredKtx2) return null;
  const tex = await loadPreferredTexture(scene, pair, {
    samplingMode: spriteTextureSamplingMode(model),
    onError: (msg, ex, attemptedUrl) => {
      captureException(ex ?? new Error(msg ?? "Sprite texture load failed"), {
        extra: {
          context: options?.onErrorContext ?? "[SPRITE] Failed to load texture",
          imageUrl: authoredPng,
          attemptedUrl
        }
      });
    }
  });
  if (!tex) return null;
  return { tex, authoredPng };
}
function applyUnlitDiffuseSpriteMaterial(mat) {
  mat.emissiveColor = BABYLON4.Color3.White();
  mat.disableLighting = true;
}
function applySpriteBlendMode(mat, model) {
  const settings = model.blendMode != null ? spriteBlendModeToBabylonSettings(model.blendMode) : void 0;
  if (settings) {
    mat.transparencyMode = settings.transparencyMode;
    mat.alphaMode = settings.alphaMode;
  } else {
    mat.transparencyMode = null;
    mat.alphaMode = BABYLON4.Constants.ALPHA_COMBINE;
  }
}
function computeViewportFitScaling(scene, fitScale, fitDimension, texSize, meshPosition) {
  const camera = scene.cameras.find((c) => c.name !== "sceneCamera") ?? scene.activeCamera;
  if (!camera) return null;
  let frustumW;
  let frustumH;
  if (camera.mode === BABYLON4.Camera.ORTHOGRAPHIC_CAMERA) {
    frustumH = (camera.orthoTop ?? 5) - (camera.orthoBottom ?? -5);
    frustumW = (camera.orthoRight ?? 5) - (camera.orthoLeft ?? -5);
  } else {
    const engine = scene.getEngine();
    const viewportAspect = engine.getRenderWidth() / engine.getRenderHeight();
    const fov = camera.fov ?? 0.8;
    const dist = BABYLON4.Vector3.Distance(camera.position, meshPosition);
    if (dist <= 0) return null;
    frustumH = 2 * dist * Math.tan(fov / 2);
    frustumW = frustumH * viewportAspect;
  }
  const imgAspect = texSize.width / texSize.height;
  let scaleX;
  let scaleY;
  if (fitDimension === "width") {
    scaleX = frustumW * fitScale;
    scaleY = scaleX / imgAspect;
  } else {
    scaleY = frustumH * fitScale;
    scaleX = scaleY * imgAspect;
  }
  return new BABYLON4.Vector3(scaleX, scaleY, 1);
}
async function importModelFromStorageUrl(scene, authoredUrl, name) {
  const resolvedUrl = await resolveStorageUrl(authoredUrl);
  const pluginExtension = resolvedUrl.startsWith("blob:") ? /\.[a-z0-9]+$/i.exec(authoredUrl.split(/[?#]/)[0] ?? "")?.[0] ?? ".glb" : void 0;
  const result = await importUrlModelGlbViewerStyle(scene, resolvedUrl, void 0, pluginExtension);
  const root = result.meshes[0] ?? null;
  if (!root) return { result, root: null };
  root.name = name;
  urlLoadedModelAnimationGroupsByRoot.set(root, [...result.animationGroups]);
  const prevMeta = root.metadata != null && typeof root.metadata === "object" && !Array.isArray(root.metadata) ? { ...root.metadata } : {};
  root.metadata = {
    ...prevMeta,
    [IMPORTED_ANIMATION_GROUPS_METADATA_KEY]: [...result.animationGroups],
    [SCENE_LOADER_IMPORT_METADATA_KEY]: {
      meshes: result.meshes,
      skeletons: result.skeletons
    }
  };
  return { result, root };
}
async function loadMeshForModelInternal(scene, modelInput, name) {
  const model = ModelSchema.parse(modelInput);
  const t = resolveTransform(model.transform);
  const scale = t.scale;
  if (model.type === "sprite") {
    const mesh2 = BABYLON4.MeshBuilder.CreatePlane(
      name,
      { width: 1, height: 1, sideOrientation: BABYLON4.Mesh.DOUBLESIDE },
      scene
    );
    const mat2 = new BABYLON4.StandardMaterial(`${name}-mat`, scene);
    const loaded = await loadSpriteDiffuseTexture(scene, model);
    if (loaded) {
      const { tex } = loaded;
      tex.hasAlpha = true;
      mat2.diffuseTexture = tex;
      mat2.useAlphaFromDiffuseTexture = true;
      scheduleSpriteTextureSampling(tex, model);
      if (!tex.isReady()) {
        await new Promise((resolve) => {
          tex.onLoadObservable.addOnce(() => resolve());
        });
      }
      if (model.fitScale != null) {
        const fitMode = model.fitMode ?? "image";
        const fitDimension = model.fitDimension ?? "width";
        const size = tex.getSize();
        if (fitMode === "viewport") {
          const pos = resolveTransform(model.transform).position;
          const meshPos = new BABYLON4.Vector3(pos.x, pos.y, pos.z);
          const result = computeViewportFitScaling(
            scene,
            model.fitScale,
            fitDimension,
            size,
            meshPos
          );
          if (result) {
            mesh2.scaling = result;
          } else {
            const s = model.fitScale / 10;
            mesh2.scaling = new BABYLON4.Vector3(s * size.width, s * size.height, s);
          }
        } else {
          const s = model.fitScale / 10;
          mesh2.scaling = new BABYLON4.Vector3(s * size.width, s * size.height, s);
        }
      }
    }
    mat2.backFaceCulling = false;
    applyUnlitDiffuseSpriteMaterial(mat2);
    applySpriteBlendMode(mat2, model);
    mesh2.material = mat2;
    mesh2.metadata = { ...mesh2.metadata, isSprite: true };
    return mesh2;
  }
  if (model.type === "url") {
    try {
      const { result, root } = await importModelFromStorageUrl(scene, model.url, name);
      if (root) {
        result.meshes.forEach((m) => {
          m.isPickable = true;
          m.checkCollisions = true;
          m.computeWorldMatrix(true);
          if (m.name.includes("LOD1") || m.name.includes("LOD2") || m.name.includes("LOD3")) {
            m.setEnabled(false);
          }
        });
        const bounds = root.getHierarchyBoundingVectors(true);
        root.setBoundingInfo(new BABYLON4.BoundingInfo(bounds.min, bounds.max));
        root.scaling = new BABYLON4.Vector3(scale.x, scale.y, scale.z);
        return root;
      }
      captureMessage("[MODEL] No meshes found in file", {
        level: "error",
        extra: { url: model.url }
      });
    } catch (error) {
      captureException(error, {
        extra: { context: "[MODEL] Failed to load", url: model.url }
      });
    }
    const fallback = BABYLON4.MeshBuilder.CreateBox(name, { width: 1, height: 1, depth: 1 }, scene);
    return fallback;
  }
  let mesh;
  const shape = model.type === "locator" ? model.shape || "cube" : model.type === "primitive" ? model.shape : "cube";
  switch (shape) {
    case "sphere":
      mesh = BABYLON4.MeshBuilder.CreateSphere(
        name,
        { diameterX: 1, diameterY: 1, diameterZ: 1 },
        scene
      );
      break;
    case "plane":
      mesh = BABYLON4.MeshBuilder.CreatePlane(
        name,
        { width: 1, height: 1, sideOrientation: BABYLON4.Mesh.DOUBLESIDE },
        scene
      );
      mesh.rotation.x = Math.PI / 2;
      mesh.bakeCurrentTransformIntoVertices();
      break;
    case "cylinder":
      mesh = BABYLON4.MeshBuilder.CreateCylinder(
        name,
        { height: 1, diameterTop: 1, diameterBottom: 1, tessellation: 24 },
        scene
      );
      mesh.rotation.x = Math.PI / 2;
      mesh.bakeCurrentTransformIntoVertices();
      break;
    case "point":
      mesh = BABYLON4.MeshBuilder.CreateSphere(
        name,
        { diameterX: 0.2, diameterY: 0.2, diameterZ: 0.2 },
        scene
      );
      break;
    case "axis": {
      mesh = new BABYLON4.Mesh(name, scene);
      const size = 0.75;
      const xAxis = BABYLON4.MeshBuilder.CreateLines(
        name + "-xAxis",
        {
          points: [BABYLON4.Vector3.Zero(), new BABYLON4.Vector3(size, 0, 0)],
          colors: [new BABYLON4.Color4(1, 0, 0, 1), new BABYLON4.Color4(1, 0, 0, 1)]
        },
        scene
      );
      const yAxis = BABYLON4.MeshBuilder.CreateLines(
        name + "-yAxis",
        {
          points: [BABYLON4.Vector3.Zero(), new BABYLON4.Vector3(0, size, 0)],
          colors: [new BABYLON4.Color4(0, 1, 0, 1), new BABYLON4.Color4(0, 1, 0, 1)]
        },
        scene
      );
      const zAxis = BABYLON4.MeshBuilder.CreateLines(
        name + "-zAxis",
        {
          points: [BABYLON4.Vector3.Zero(), new BABYLON4.Vector3(0, 0, size)],
          colors: [new BABYLON4.Color4(0, 0, 1, 1), new BABYLON4.Color4(0, 0, 1, 1)]
        },
        scene
      );
      xAxis.setParent(mesh);
      yAxis.setParent(mesh);
      zAxis.setParent(mesh);
      const center = BABYLON4.MeshBuilder.CreateSphere(name + "-center", { diameter: 0.1 }, scene);
      center.setParent(mesh);
      break;
    }
    // Fallback
    case "cube":
    default:
      mesh = BABYLON4.MeshBuilder.CreateBox(name, { width: 1, height: 1, depth: 1 }, scene);
      break;
  }
  const mat = new BABYLON4.StandardMaterial(`${name}-mat`, scene);
  if (model.type === "locator") {
    mat.diffuseColor = BABYLON4.Color3.FromHexString(model.color || "#00ffff");
    mat.emissiveColor = mat.diffuseColor.scale(0.8);
    mat.alpha = 0.8;
    mat.backFaceCulling = false;
    mesh.material = mat;
    mesh.metadata = { ...mesh.metadata, isLocator: true };
    if (mesh.getTotalVertices() > 0) {
      mesh.enableEdgesRendering();
      mesh.edgesWidth = 4;
      mesh.edgesColor = new BABYLON4.Color4(
        mat.diffuseColor.r,
        mat.diffuseColor.g,
        mat.diffuseColor.b,
        1
      );
    }
    mesh.getChildMeshes().forEach((child) => {
      child.metadata = { ...child.metadata, isLocator: true };
      if (!(child instanceof BABYLON4.LinesMesh)) {
        child.material = mat;
      }
    });
  } else if (model.type === "primitive") {
    mat.diffuseColor = BABYLON4.Color3.FromHexString(model.color);
    mesh.material = mat;
  }
  return mesh;
}
function applyTransformToMeshInternal(mesh, modelInput) {
  const model = ModelSchema.parse(modelInput);
  const t = resolveTransform(model.transform);
  const degToRad = (deg) => deg * Math.PI / 180;
  mesh.position = new BABYLON4.Vector3(t.position.x, t.position.y, t.position.z);
  const skipGenericScale = model.type === "sprite" && (model.fitScale != null || model.fitMode === "sheetProfile");
  if (!skipGenericScale) {
    mesh.scaling = new BABYLON4.Vector3(t.scale.x, t.scale.y, t.scale.z);
  }
  mesh.rotationQuaternion = null;
  mesh.rotation = new BABYLON4.Vector3(
    degToRad(t.rotation.x),
    degToRad(t.rotation.y),
    degToRad(t.rotation.z)
  );
  if (model.type === "sprite") {
    const pair = spriteTextureUrlPair(model);
    const authoredPng = typeof pair.imageUrl === "string" ? pair.imageUrl : "";
    const authoredKtx2 = typeof pair.ktx2Url === "string" ? pair.ktx2Url.trim() : "";
    const preferredAuthored = preferTextureUrl(pair);
    if (mesh.material instanceof BABYLON4.StandardMaterial && preferredAuthored) {
      const currentTex = mesh.material.diffuseTexture;
      const currentUrl = currentTex instanceof BABYLON4.Texture ? currentTex.url : null;
      const normalizeUrl = (url) => {
        if (!url) return null;
        if (isOwnStorageUrl(url)) return extractStorageKeyFromUrl(url) ?? url;
        return url;
      };
      const textureChanged = normalizeUrl(currentUrl) !== normalizeUrl(preferredAuthored);
      if (textureChanged) {
        if (currentTex) currentTex.dispose();
        const scene = mesh.getScene();
        const mat = mesh.material;
        const samplingMode = spriteTextureSamplingMode(model);
        const assignTex = (url) => {
          const newTex = createPreferredTexture(scene, url, pair, {
            samplingMode,
            hasAlpha: true,
            urlForLoaderHint: url,
            onError: (msg, ex) => {
              captureException(ex ?? new Error(msg ?? "Sprite texture swap failed"), {
                extra: { context: "[SPRITE] Failed to swap texture", imageUrl: url }
              });
              if (authoredKtx2 && normalizeUrl(url) === normalizeUrl(authoredKtx2) && authoredPng && normalizeUrl(url) !== normalizeUrl(authoredPng)) {
                const pngTex = createPreferredTexture(scene, authoredPng, pair, {
                  samplingMode,
                  hasAlpha: true,
                  urlForLoaderHint: authoredPng,
                  onError: (pngMsg, pngEx) => {
                    captureException(
                      pngEx ?? new Error(pngMsg ?? "Sprite PNG fallback failed"),
                      {
                        extra: {
                          context: "[SPRITE] Failed to swap texture (PNG fallback)",
                          imageUrl: authoredPng
                        }
                      }
                    );
                  }
                });
                mat.diffuseTexture = pngTex;
                mat.useAlphaFromDiffuseTexture = true;
                scheduleSpriteTextureSampling(pngTex, model);
              }
            }
          });
          mat.diffuseTexture = newTex;
          mat.useAlphaFromDiffuseTexture = true;
        };
        assignTex(preferredAuthored);
      }
      if (mesh.material.diffuseTexture instanceof BABYLON4.Texture) {
        scheduleSpriteTextureSampling(mesh.material.diffuseTexture, model);
      }
      if (model.fitScale != null) {
        const fitMode = model.fitMode ?? "image";
        const fitDimension = model.fitDimension ?? "width";
        const tex = mesh.material.diffuseTexture;
        if (tex instanceof BABYLON4.Texture) {
          const applyFit = (size) => {
            if (fitMode === "viewport") {
              const result = computeViewportFitScaling(
                mesh.getScene(),
                model.fitScale,
                fitDimension,
                size,
                mesh.position
              );
              if (result) {
                mesh.scaling = result;
                return;
              }
            }
            const s = model.fitScale / 10;
            mesh.scaling = new BABYLON4.Vector3(s * size.width, s * size.height, s);
          };
          if (tex.isReady()) {
            applyFit(tex.getSize());
          } else {
            tex.onLoadObservable.addOnce(() => applyFit(tex.getSize()));
          }
        }
      }
    }
    if (mesh.material instanceof BABYLON4.StandardMaterial) {
      applyUnlitDiffuseSpriteMaterial(mesh.material);
      applySpriteBlendMode(mesh.material, model);
    }
  }
  if (model.type === "primitive" || model.type === "locator") {
    if (mesh.material instanceof BABYLON4.StandardMaterial && model.color) {
      const newColor = BABYLON4.Color3.FromHexString(model.color);
      mesh.material.diffuseColor = newColor;
      if (model.type === "locator") {
        mesh.material.emissiveColor = newColor.scale(0.8);
        mesh.material.alpha = 0.8;
        mesh.material.backFaceCulling = false;
        if (mesh.getTotalVertices() > 0) {
          mesh.edgesWidth = 4;
          mesh.edgesColor = new BABYLON4.Color4(newColor.r, newColor.g, newColor.b, 1);
        }
      }
    }
  }
  const visible = model.visible ?? true;
  const applyVisible = (node) => {
    if (node instanceof BABYLON4.AbstractMesh) {
      if (node.metadata?.isLocator) {
        const isSceneMode = node.getScene().activeCamera?.name === "sceneCamera";
        node.visibility = isSceneMode ? 1 : 0;
      } else {
        node.isVisible = visible;
      }
    }
    node.getChildren().forEach(applyVisible);
  };
  applyVisible(mesh);
  if (model.renderingGroupId != null) {
    const rgId = model.renderingGroupId;
    const applyRg = (node) => {
      if (node instanceof BABYLON4.AbstractMesh) node.renderingGroupId = rgId;
      node.getChildren().forEach(applyRg);
    };
    applyRg(mesh);
  }
  const hiddenNames = new Set(model.hiddenMeshNames ?? []);
  if (hiddenNames.size > 0) {
    for (const descendant of mesh.getDescendants(false)) {
      if (!hiddenNames.has(descendant.name)) continue;
      descendant.setEnabled(false);
      if (descendant instanceof BABYLON4.AbstractMesh) {
        descendant.isVisible = false;
      }
    }
  }
}
async function fetchSkeletonPoseFileFromUrl(url) {
  try {
    const resolved = await resolveStorageUrl(url);
    const res = await fetch(resolved, { cache: "no-store" });
    if (!res.ok) {
      captureMessage("[skeleton-pose] Failed to fetch pose JSON", {
        level: "warning",
        extra: { url, status: res.status }
      });
      return null;
    }
    const json = await res.json();
    const parsed = SkeletonPoseFileSchema.safeParse(json);
    if (!parsed.success) {
      captureMessage("[skeleton-pose] Invalid pose JSON", {
        level: "warning",
        extra: { issues: parsed.error.flatten(), url }
      });
      return null;
    }
    return parsed.data;
  } catch (error) {
    captureException(error, {
      extra: { context: "[skeleton-pose] fetch/parse", url }
    });
    return null;
  }
}
async function applySkeletonPoseFromModelInternal(mesh, modelInput, options) {
  const model = ModelSchema.parse(modelInput);
  const importCtx = options?.sceneLoaderResult ?? readSceneLoaderImportFromMesh(mesh);
  const sk = resolveSkeletonForModelPose(mesh, importCtx);
  if (!sk) return { applied: false };
  const scene = sk.getScene();
  disposeVcsSkeletonPoseAnimationGroupsForSkeleton(scene, sk);
  const entries = normalizeSkeletonPoses(model);
  const poseClipNames = [];
  const poseAnimationGroupNames = [];
  let firstPoseData;
  for (const { name, url } of entries) {
    const data = await fetchSkeletonPoseFileFromUrl(url);
    if (!data) continue;
    if (!firstPoseData) firstPoseData = data;
    const group = createSkeletonPoseAnimationGroup(scene, sk, data, name);
    poseClipNames.push(name);
    poseAnimationGroupNames.push(group.name);
  }
  if (poseAnimationGroupNames.length > 0) {
    const primary = scene.animationGroups.find((g) => g.name === poseAnimationGroupNames[0]);
    primary?.stop();
    primary?.goToFrame(0);
    return {
      applied: true,
      poseData: firstPoseData,
      poseClipNames,
      poseAnimationGroupNames
    };
  }
  if (model.skeletonPose) {
    const parsed = SkeletonPoseFileSchema.safeParse(model.skeletonPose);
    if (!parsed.success) {
      captureMessage("[skeleton-pose] Invalid inline skeletonPose", {
        level: "warning",
        extra: { issues: parsed.error.flatten() }
      });
      return { applied: false };
    }
    const group = createSkeletonPoseAnimationGroup(scene, sk, parsed.data, "inline");
    group.stop();
    group.goToFrame(0);
    return {
      applied: true,
      poseData: parsed.data,
      poseClipNames: ["inline"],
      poseAnimationGroupNames: [group.name]
    };
  }
  return { applied: false };
}

// lib/engine/core/asset-ref-bridge.ts
var ASSET_REF_MODEL_TYPES = /* @__PURE__ */ new Set(["model"]);
var ASSET_REF_TEXTURE_TYPES = /* @__PURE__ */ new Set([
  "image",
  "texture-atlas",
  "action-texture-atlas"
]);
function assetRefModelUrls(ref) {
  const compressed = typeof ref.compressedUrl === "string" ? ref.compressedUrl.trim() : "";
  return compressed && compressed !== ref.url ? [compressed, ref.url] : [ref.url];
}
async function loadFirstAssetRefModelUrl(urls, load) {
  for (const url of urls.slice(0, -1)) {
    try {
      return await load(url);
    } catch (error) {
      console.warn(
        `[loadAssetRefModel] Compressed model failed to load; using the GLB (${url})`,
        error
      );
    }
  }
  return load(urls[urls.length - 1]);
}
function assertAssetRefType(ref, allowed, helper) {
  if (allowed.has(ref.type)) return;
  throw new Error(
    `[${helper}] assetRefs pin "${ref.id}" is type "${ref.type}"; expected ${[...allowed].join(" | ")}`
  );
}
function assetRefTexturePair(ref, options) {
  const sheetIndex = options?.sheetIndex ?? 0;
  const imageUrl = contentAssetRefPackSheetUrl(ref, sheetIndex);
  const ktx2Url = contentAssetRefPackSheetKtx2Url(ref, sheetIndex);
  if (!imageUrl && !ktx2Url) return null;
  return { imageUrl, ktx2Url: ktx2Url ?? null, textureFormat: options?.textureFormat ?? null };
}

// components/engine/types/shader-bindings.ts
var import_zod5 = __toESM(require_zod(), 1);

// lib/engine/babylon/kit/apply-shader-bindings.ts
import * as BABYLON7 from "@babylonjs/core";

// lib/engine/babylon/kit/shaders/energy-liquid.ts
import * as BABYLON5 from "@babylonjs/core";
var VERTEX_SHADER = `
  precision highp float;
  attribute vec3 position;
  attribute vec3 normal;
  attribute vec2 uv;
  uniform mat4 worldViewProjection;
  uniform mat4 world;
  varying vec2 vUV;
  varying vec3 vPositionW;
  varying vec3 vNormalW;
  void main() {
    gl_Position = worldViewProjection * vec4(position, 1.0);
    vUV = uv;
    vPositionW = (world * vec4(position, 1.0)).xyz;
    vNormalW = normalize((world * vec4(normal, 0.0)).xyz);
  }
`;
var FRAGMENT_SHADER = `
  precision highp float;
  varying vec2 vUV;
  varying vec3 vPositionW;
  varying vec3 vNormalW;
  uniform vec3 color;
  uniform float glow;
  uniform float riseSpeed;
  uniform float wobbleAmount;
  uniform float sizeAmount;
  uniform float scale1;
  uniform float scale2;
  uniform float stepEdge;
  uniform float cellDensity;
  uniform float time;
  uniform vec3 cameraPosition;

  // Hash for Voronoi (WebGL 1 safe: sin(float) not sin(vec2))
  vec2 hash2(vec2 p) {
    float h1 = dot(p, vec2(127.1, 311.7));
    float h2 = dot(p, vec2(269.5, 183.3));
    return -1.0 + 2.0 * vec2(fract(sin(h1) * 43758.5453), fract(sin(h2) * 43758.5453));
  }

  // Voronoi / Worley: returns min distance to cell center (0..1 range). Unrolled for WebGL 1.
  float voronoi(vec2 uv, float angleOffset) {
    vec2 n = floor(uv);
    vec2 f = fract(uv);
    float md = 8.0;
    vec2 g, o, r;
    float d;
    g = vec2(-1.0, -1.0); o = hash2(n + g); o = vec2(o.x * cos(angleOffset) - o.y * sin(angleOffset), o.x * sin(angleOffset) + o.y * cos(angleOffset)); r = g + o - f; d = length(r); md = min(md, d);
    g = vec2(0.0, -1.0);  o = hash2(n + g); o = vec2(o.x * cos(angleOffset) - o.y * sin(angleOffset), o.x * sin(angleOffset) + o.y * cos(angleOffset)); r = g + o - f; d = length(r); md = min(md, d);
    g = vec2(1.0, -1.0);  o = hash2(n + g); o = vec2(o.x * cos(angleOffset) - o.y * sin(angleOffset), o.x * sin(angleOffset) + o.y * cos(angleOffset)); r = g + o - f; d = length(r); md = min(md, d);
    g = vec2(-1.0, 0.0);  o = hash2(n + g); o = vec2(o.x * cos(angleOffset) - o.y * sin(angleOffset), o.x * sin(angleOffset) + o.y * cos(angleOffset)); r = g + o - f; d = length(r); md = min(md, d);
    g = vec2(0.0, 0.0);   o = hash2(n + g); o = vec2(o.x * cos(angleOffset) - o.y * sin(angleOffset), o.x * sin(angleOffset) + o.y * cos(angleOffset)); r = g + o - f; d = length(r); md = min(md, d);
    g = vec2(1.0, 0.0);   o = hash2(n + g); o = vec2(o.x * cos(angleOffset) - o.y * sin(angleOffset), o.x * sin(angleOffset) + o.y * cos(angleOffset)); r = g + o - f; d = length(r); md = min(md, d);
    g = vec2(-1.0, 1.0);  o = hash2(n + g); o = vec2(o.x * cos(angleOffset) - o.y * sin(angleOffset), o.x * sin(angleOffset) + o.y * cos(angleOffset)); r = g + o - f; d = length(r); md = min(md, d);
    g = vec2(0.0, 1.0);   o = hash2(n + g); o = vec2(o.x * cos(angleOffset) - o.y * sin(angleOffset), o.x * sin(angleOffset) + o.y * cos(angleOffset)); r = g + o - f; d = length(r); md = min(md, d);
    g = vec2(1.0, 1.0);   o = hash2(n + g); o = vec2(o.x * cos(angleOffset) - o.y * sin(angleOffset), o.x * sin(angleOffset) + o.y * cos(angleOffset)); r = g + o - f; d = length(r); md = min(md, d);
    return md;
  }

  void main() {
    // Tiling: UV * (Scale1, Scale2)
    vec2 uv = vUV * vec2(scale1, scale2);
    // Offset: (sin(time)*wobble, time*riseSpeed) \u2013 from Unity Time + RiseSpeed + Wobble
    uv.x += sin(time) * wobbleAmount * 0.1;
    uv.y += time * riseSpeed;
    // Scale by sizeAmount (0\u20131) and cell density for Voronoi
    vec2 voronoiUV = uv * sizeAmount * cellDensity;

    float angleOffset = wobbleAmount * 0.01;
    float v = voronoi(voronoiUV, angleOffset);
    // Step(edge, 1.0 - v) to get sharp cells (Unity Step node)
    float p = step(stepEdge, 1.0 - v);
    float g = p * glow;

    // Optional soft Fresnel rim
    vec3 viewDir = normalize(cameraPosition - vPositionW);
    float fresnel = pow(1.0 - max(dot(viewDir, vNormalW), 0.0), 2.0);
    float final = g * (0.85 + 0.15 * fresnel);

    gl_FragColor = vec4(color * final, 1.0);
  }
`;
function safeColorFromHex(hex, fallback) {
  const c = BABYLON5.Color3.FromHexString(hex ?? fallback);
  if (Number.isNaN(c.r) || Number.isNaN(c.g) || Number.isNaN(c.b)) {
    return BABYLON5.Color3.FromHexString(fallback);
  }
  return c;
}
function createEnergyLiquidMaterial(name, scene, options = {}) {
  const riseSpeed = options.riseSpeed ?? 0.25;
  const wobbleAmount = options.wobbleAmount ?? 5;
  const sizeAmount = options.sizeAmount ?? 0.78;
  const color = safeColorFromHex(options.color, "#d47200");
  const glow = options.glow ?? 3;
  const scale1 = options.scale1 ?? 8;
  const scale2 = options.scale2 ?? 1;
  const stepEdge = options.stepEdge ?? 0.29;
  const cellDensity = options.cellDensity ?? 4;
  const shader = new BABYLON5.ShaderMaterial(
    name,
    scene,
    {
      vertexSource: VERTEX_SHADER,
      fragmentSource: FRAGMENT_SHADER
    },
    {
      attributes: ["position", "normal", "uv"],
      uniforms: [
        "world",
        "worldView",
        "worldViewProjection",
        "view",
        "projection",
        "cameraPosition",
        "time",
        "color",
        "glow",
        "riseSpeed",
        "wobbleAmount",
        "sizeAmount",
        "scale1",
        "scale2",
        "stepEdge",
        "cellDensity"
      ]
    }
  );
  shader.setColor3("color", color);
  shader.setFloat("glow", glow);
  shader.setFloat("riseSpeed", riseSpeed);
  shader.setFloat("wobbleAmount", wobbleAmount);
  shader.setFloat("sizeAmount", sizeAmount);
  shader.setFloat("scale1", scale1);
  shader.setFloat("scale2", scale2);
  shader.setFloat("stepEdge", stepEdge);
  shader.setFloat("cellDensity", cellDensity);
  const startTime = Date.now() / 1e3;
  const observer = scene.onBeforeRenderObservable.add(() => {
    shader.setFloat("time", Date.now() / 1e3 - startTime);
    const cam = scene.activeCamera;
    if (cam) {
      shader.setVector3("cameraPosition", cam.position);
    }
  });
  shader.onDisposeObservable.addOnce(() => {
    scene.onBeforeRenderObservable.remove(observer);
  });
  shader.backFaceCulling = false;
  return shader;
}

// lib/engine/babylon/kit/shaders/screen-vfx.ts
import * as BABYLON6 from "@babylonjs/core";
var VERTEX_SHADER2 = `
  precision highp float;
  attribute vec3 position;
  attribute vec2 uv;
  uniform mat4 worldViewProjection;
  varying vec2 vUV;
  void main() {
    gl_Position = worldViewProjection * vec4(position, 1.0);
    vUV = uv;
  }
`;
var FRAGMENT_SHADER2 = `
  precision highp float;
  varying vec2 vUV;
  uniform vec3 color;
  uniform float brightness;
  uniform float scale;
  uniform float distortion;
  uniform float time;
  uniform sampler2D textureSampler;

  void main() {
    vec2 uv = vUV * scale;
    uv.x += sin(time) * distortion;
    uv.y += cos(time * 0.7) * distortion;
    vec4 tex = texture2D(textureSampler, uv);
    vec3 albedo = tex.rgb * color;
    float a = tex.a;
    vec3 final = albedo * brightness;
    gl_FragColor = vec4(final, a);
  }
`;
var FRAGMENT_SHADER_NO_TEXTURE = `
  precision highp float;
  varying vec2 vUV;
  uniform vec3 color;
  uniform float brightness;

  void main() {
    gl_FragColor = vec4(color * brightness, 1.0);
  }
`;
function safeColorFromHex2(hex, fallback) {
  const c = BABYLON6.Color3.FromHexString(hex ?? fallback);
  if (Number.isNaN(c.r) || Number.isNaN(c.g) || Number.isNaN(c.b)) {
    return BABYLON6.Color3.FromHexString(fallback);
  }
  return c;
}
function createScreenVFXMaterial(name, scene, options = {}) {
  const color = safeColorFromHex2(options.color, "#ffffff");
  const brightness = options.brightness ?? 3;
  const scale = options.scale ?? 15;
  const distortion = options.distortion ?? 0.01;
  const useTexture = Boolean(options.textureUrl);
  const fragmentSource = useTexture ? FRAGMENT_SHADER2 : FRAGMENT_SHADER_NO_TEXTURE;
  const shader = new BABYLON6.ShaderMaterial(
    name,
    scene,
    {
      vertexSource: VERTEX_SHADER2,
      fragmentSource
    },
    {
      attributes: ["position", "uv"],
      uniforms: useTexture ? ["worldViewProjection", "color", "brightness", "scale", "distortion", "time"] : ["worldViewProjection", "color", "brightness"],
      samplers: useTexture ? ["textureSampler"] : []
    }
  );
  shader.setColor3("color", color);
  shader.setFloat("brightness", brightness);
  if (useTexture) {
    shader.setFloat("scale", scale);
    shader.setFloat("distortion", distortion);
    const texture = new BABYLON6.Texture(options.textureUrl, scene);
    shader.setTexture("textureSampler", texture);
    shader.onDisposeObservable.addOnce(() => {
      texture.dispose();
    });
  }
  if (useTexture) {
    const startTime = Date.now() / 1e3;
    const observer = scene.onBeforeRenderObservable.add(() => {
      shader.setFloat("time", Date.now() / 1e3 - startTime);
    });
    shader.onDisposeObservable.addOnce(() => {
      scene.onBeforeRenderObservable.remove(observer);
    });
  }
  shader.backFaceCulling = false;
  return shader;
}

// lib/engine/babylon/kit/apply-shader-bindings.ts
function collectMeshesUnderRoot(root) {
  const out = [];
  const walk = (node) => {
    if (node instanceof BABYLON7.AbstractMesh) out.push(node);
    node.getChildren().forEach((c) => walk(c));
  };
  walk(root);
  return out;
}
function applyShaderBindingsToRoot(scene, rootMesh, bindings, materialNamePrefix) {
  const created = [];
  const allMeshes = collectMeshesUnderRoot(rootMesh);
  for (const shader of bindings) {
    if (!shader.meshNames?.length) continue;
    const nameSet = new Set(shader.meshNames.map((n) => n.trim().toLowerCase()));
    switch (shader.type) {
      case "energyLiquid": {
        const opts = shader.options ?? {};
        for (const mesh of allMeshes) {
          if (!nameSet.has(mesh.name.trim().toLowerCase()) || !(mesh instanceof BABYLON7.Mesh))
            continue;
          const mat = createEnergyLiquidMaterial(
            `${materialNamePrefix}-energyLiquid-${mesh.name}`,
            scene,
            opts
          );
          mesh.material = mat;
          created.push(mat);
        }
        break;
      }
      case "screenVfx": {
        const opts = shader.options ?? {};
        for (const mesh of allMeshes) {
          if (!nameSet.has(mesh.name.trim().toLowerCase()) || !(mesh instanceof BABYLON7.Mesh))
            continue;
          const mat = createScreenVFXMaterial(
            `${materialNamePrefix}-screenVfx-${mesh.name}`,
            scene,
            opts
          );
          mesh.material = mat;
          created.push(mat);
        }
        break;
      }
    }
  }
  return created;
}

// components/engine/types/shader-bindings.ts
var HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;
var ShaderColorOptionsSchema = import_zod5.z.object({ color: import_zod5.z.string().regex(HEX_COLOR_REGEX).optional() }).passthrough().optional();
var ShaderBindingSchema = import_zod5.z.discriminatedUnion("type", [
  import_zod5.z.object({
    type: import_zod5.z.literal("energyLiquid"),
    meshNames: import_zod5.z.array(import_zod5.z.string()),
    options: ShaderColorOptionsSchema
  }).strict(),
  import_zod5.z.object({
    type: import_zod5.z.literal("screenVfx"),
    meshNames: import_zod5.z.array(import_zod5.z.string()),
    options: ShaderColorOptionsSchema
  }).strict()
]);
var ShaderBindingRowSchema = import_zod5.z.discriminatedUnion("type", [
  import_zod5.z.object({
    contentModelId: import_zod5.z.string(),
    type: import_zod5.z.literal("energyLiquid"),
    meshNames: import_zod5.z.array(import_zod5.z.string()),
    options: ShaderColorOptionsSchema
  }).strict(),
  import_zod5.z.object({
    contentModelId: import_zod5.z.string(),
    type: import_zod5.z.literal("screenVfx"),
    meshNames: import_zod5.z.array(import_zod5.z.string()),
    options: ShaderColorOptionsSchema
  }).strict()
]);
var ShaderBindingsContentFieldSchema = import_zod5.z.object({
  shaderBindings: import_zod5.z.array(ShaderBindingRowSchema).optional()
});
function shaderBindingRowToBinding(row) {
  const { contentModelId: _id, ...rest } = row;
  return rest;
}
function filterShaderBindingsForModelId(rows, contentModelId) {
  if (!rows?.length) return [];
  return rows.filter((r) => r.contentModelId === contentModelId).map(shaderBindingRowToBinding);
}

// lib/engine/core/block-configs/merge.ts
function isPlainObject(val) {
  return typeof val === "object" && val !== null && !Array.isArray(val);
}
function deepMerge(dbValue, defaultValue, path, addedKeys, removedKeys) {
  if (isPlainObject(defaultValue) && isPlainObject(dbValue)) {
    if ("type" in defaultValue && "type" in dbValue && defaultValue.type !== dbValue.type) {
      return dbValue;
    }
    const result = {};
    for (const key of Object.keys(defaultValue)) {
      if (key in dbValue) {
        result[key] = deepMerge(
          dbValue[key],
          defaultValue[key],
          path ? `${path}.${key}` : key,
          addedKeys,
          removedKeys
        );
      } else {
        addedKeys.push(path ? `${path}.${key}` : key);
        result[key] = defaultValue[key];
      }
    }
    for (const key of Object.keys(dbValue)) {
      if (!(key in defaultValue)) {
        removedKeys.push(path ? `${path}.${key}` : key);
      }
    }
    return result;
  }
  if (isPlainObject(defaultValue) && !isPlainObject(dbValue)) {
    for (const key of Object.keys(defaultValue)) {
      addedKeys.push(path ? `${path}.${key}` : key);
    }
    return defaultValue;
  }
  return dbValue;
}
function mergeWithDefault(storedConfig, defaultConfig) {
  const addedKeys = [];
  const removedKeys = [];
  const config = deepMerge(storedConfig, defaultConfig, "", addedKeys, removedKeys);
  return { config, addedKeys, removedKeys };
}

// lib/engine/blocks/base-block.ts
var PLAYER_SAVE_KEY_PATTERN = /^[a-zA-Z0-9._-]{1,255}$/;
var PLAYER_SAVE_LOCAL_STORAGE_PREFIX = "vc:player-save:";
function isValidPlayerSaveKey(key) {
  return typeof key === "string" && PLAYER_SAVE_KEY_PATTERN.test(key);
}
function getPlayerSaveLocalStorage() {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}
var WORKSPACE_GAMEPLAY_ENVELOPE_KEYS = /* @__PURE__ */ new Set(["version", "handlers", "parameters", "values"]);
var OPTIONAL_PRESENTATION_KEYS = /* @__PURE__ */ new Set(["cards", "ui", "levels", "levelCampaign"]);
function readConfigPropertyPath(source, path) {
  if (!source || typeof source !== "object" || Array.isArray(source)) return void 0;
  const parts = path.split(".").filter(Boolean);
  if (parts.length === 0) return void 0;
  let current = source;
  for (const part of parts) {
    if (!current || typeof current !== "object" || Array.isArray(current)) return void 0;
    current = current[part];
  }
  return current;
}
var BaseBlock = class {
  constructor(canvas) {
    __publicField(this, "canvas");
    __publicField(this, "isPaused", false);
    /** True while {@link setPaused} is inside `pause()` / `resume()` (re-entrancy guard). */
    __publicField(this, "_dispatchingPauseState", false);
    __publicField(this, "_isDisposed", false);
    __publicField(this, "_hasStarted", false);
    __publicField(this, "_lastInitializedConfig", null);
    __publicField(this, "_warnedDeprecatedContentHelpers", /* @__PURE__ */ new Set());
    // ── Editor callbacks ──────────────────────────────────────────────────────
    /**
     * Called when a block writes back a content change.
     * The argument is always a **partial content slice** — only the keys
     * that changed. EngineEditor merges it into `contentConfig` and recomposes.
     * Wire this from the editor; call `notifyContentChanged` from inside blocks.
     */
    __publicField(this, "onContentChanged", null);
    /**
     * Called when snapshot state for the block state panel changes (scores, timers, etc.).
     * The editor increments a tick counter in response, which triggers a React re-render
     * so `getCanvasOverlayElements()` returns fresh content when applicable.
     * Wire this from the editor; call `notifyBlockStateChanged` from inside blocks.
     */
    __publicField(this, "onBlockStateChange", null);
    /**
     * Called when the game's win condition is met and the block is considered
     * complete. The Adventure Editor subscribes to this to auto-advance blocks.
     */
    __publicField(this, "onBlockComplete", null);
    /**
     * Fired when tracked asset loads ({@link trackAssetLoad}, renderer model loaders) start or finish.
     * Wired by the workspace iframe bridge host for Engine editor scene-assets overlay.
     */
    __publicField(this, "onSceneAssetsLoadingChange", null);
    __publicField(this, "_pendingSceneAssetLoads", 0);
    /**
     * Called when the Block reports reaching a progression milestone. Wired by
     * the playback host; the Netflix Playground shell forwards it to partner
     * telemetry, and Standard playback leaves it unwired.
     */
    __publicField(this, "onProgressCheckpointComplete", null);
    /**
     * Called when the Block enters or leaves active Level play. Wired by the
     * playback host; the Netflix Playground shell hides the partner Home button
     * while play is active, and Standard playback leaves it unwired.
     */
    __publicField(this, "onLevelPlayActiveChange", null);
    /**
     * Host storage for player progress. Assigned by the playback host before
     * `initialize()`; the Netflix Playground shell backs it with the partner blob
     * store. Engine preview, `/block` and Compose leave it unset, so
     * {@link readPlayerSave} / {@link writePlayerSave} fall back to `localStorage`.
     */
    __publicField(this, "playerSavePort", null);
    /**
     * Called when the block requests the current adventure block be restarted.
     * The Adventure Player reloads the current block index in response.
     */
    __publicField(this, "onRestartBlock", null);
    /**
     * Called when the block requests the adventure to exit entirely.
     * The Adventure Player stops playback and navigates away.
     */
    __publicField(this, "onExitAdventure", null);
    /** Tracked loads started / settled since boot (for real open-loader progress). */
    __publicField(this, "_sceneAssetLoadsStarted", 0);
    __publicField(this, "_sceneAssetLoadsSettled", 0);
    /** Fired on every tracked load start and settle with the running counts. */
    __publicField(this, "onSceneAssetsProgress");
    this.canvas = canvas;
  }
  /**
   * Emit a content change to the editor.  Blocks must only pass
   * keys that belong to their content config — never gameplay fields.
   * TypeScript enforces this via the `TContent` generic.
   */
  notifyContentChanged(slice) {
    this.onContentChanged?.(slice);
  }
  /**
   * Blocks call this whenever internal state changes and the state panel should refresh.
   * Never pass React setters directly into the block.
   */
  notifyBlockStateChanged() {
    this.onBlockStateChange?.();
  }
  /** Games can call this to signal that the current block is complete. */
  completeBlock() {
    this.onBlockComplete?.();
  }
  /**
   * Blocks call this when the player clears a milestone worth reporting to the
   * host (level cleared, chapter finished). Safe to call in any delivery
   * profile: unwired hosts simply ignore it.
   */
  reportProgressCheckpoint(checkpoint) {
    this.onProgressCheckpointComplete?.(checkpoint);
  }
  /**
   * Blocks call this with `true` when the player enters active Level play and
   * `false` whenever play stops (Level ending, results, map, menus, pause
   * screen, fail/retry). It states game state only; the host decides what it
   * means. Safe to call in any delivery profile: unwired hosts ignore it.
   */
  setLevelPlayActive(active) {
    this.onLevelPlayActiveChange?.(active);
  }
  /**
   * Read player progress saved under `key` (letters, digits, `.`, `_`, `-`; at most
   * 255 characters). Resolves to the saved JSON string, or `null` when nothing is
   * saved, the key is invalid, or storage is unavailable. Never rejects, so it is
   * safe to await during boot in any delivery profile.
   */
  async readPlayerSave(key) {
    if (!isValidPlayerSaveKey(key)) return null;
    try {
      const value = this.playerSavePort ? await this.playerSavePort.read(key) : getPlayerSaveLocalStorage()?.getItem(PLAYER_SAVE_LOCAL_STORAGE_PREFIX + key);
      return typeof value === "string" && value.length > 0 ? value : null;
    } catch (error) {
      console.warn("[BaseBlock] readPlayerSave failed", key, error);
      return null;
    }
  }
  /**
   * Save player progress (a JSON string) under `key`. Rejects on an invalid key and
   * when the host could not store it (for example a storage quota error), so the
   * Block can catch and keep its in-memory state. Resolves without writing when
   * no storage exists at all.
   */
  async writePlayerSave(key, json) {
    if (!isValidPlayerSaveKey(key)) {
      throw new Error(`Invalid player save key "${String(key)}": use 1-255 of [a-zA-Z0-9._-]`);
    }
    if (this.playerSavePort) {
      await this.playerSavePort.write(key, json);
      return;
    }
    getPlayerSaveLocalStorage()?.setItem(PLAYER_SAVE_LOCAL_STORAGE_PREFIX + key, json);
  }
  restartBlock() {
    this.onRestartBlock?.();
  }
  exitAdventure() {
    this.onExitAdventure?.();
  }
  /**
   * Optional how-to-play hints for `play_block` (keys, named GUI, when to use them).
   * Platform discovery of on-screen GUI / Cards / pickable meshes does not require this.
   * Keep it out of {@link getBlockStateSnapshot} — that snapshot feeds Engine **Block inspect**
   * and the play idle-wait hash.
   */
  getAgentPlaybook() {
    return null;
  }
  /**
   * Optional decision-ready state for text-only play agents: goal, readable board and
   * candidate moves with the play steps that perform them. Keep it out of
   * {@link getBlockStateSnapshot} (the play idle-wait hash).
   */
  getAgentObservation() {
    return null;
  }
  /**
   * Jump points this Block can open directly (`screen/{name}`, `prefab/{id}`, `level/{id}/start|end` — see
   * `@/lib/engine/level-kit`). The Engine Levels panel and `play_block` only offer what is listed.
   * Keep it out of {@link getBlockStateSnapshot} (the play idle-wait hash).
   */
  getJumpPoints() {
    return [];
  }
  /**
   * Open a listed jump point. Hosts call it right after {@link restart}, before resuming, so the
   * Block starts from a clean state. Return false for ids the Block did not list.
   */
  jumpTo(_id) {
    return false;
  }
  /**
   * @deprecated The Engine editor no longer sends an animator mute (its Animator panel was
   * removed), so this is never called. Kept so existing Block code that overrides it still builds.
   */
  applyAnimatorRuntimeMutePolicy(_policy) {
  }
  /**
   * Deep-merge raw config onto getDefaultConfig(), filling any missing keys
   * from the default and dropping stale keys not in the default.
   * Subclasses can override to add block-specific repairs (e.g. patching
   * missing fields inside array elements) — call super first.
   */
  normalizeConfig(raw) {
    const { config, addedKeys } = mergeWithDefault(raw, this.getDefaultConfig());
    const unexpectedAddedKeys = addedKeys.filter(
      (key) => !key.includes(".") && !WORKSPACE_GAMEPLAY_ENVELOPE_KEYS.has(key) && !OPTIONAL_PRESENTATION_KEYS.has(key)
    );
    if (unexpectedAddedKeys.length > 0) {
      const meta = this.getMetadata();
      console.warn(`[${meta.id}] Config normalization filled missing keys:`, unexpectedAddedKeys);
    }
    if (config && typeof config === "object" && !Array.isArray(config)) {
      const target = config;
      delete target.cards;
      const ui = readConfigPropertyPath(raw, "ui");
      if (ui !== void 0) target.ui = ui;
      const levels = readConfigPropertyPath(raw, "levels");
      if (levels !== void 0) target.levels = levels;
      const levelCampaign = readConfigPropertyPath(raw, "levelCampaign");
      if (levelCampaign !== void 0) target.levelCampaign = levelCampaign;
    }
    return config;
  }
  /**
   * Read a composed runtime value before {@link normalizeConfig} drops keys absent from
   * {@link getDefaultConfig}. Supports dot paths (`ballLeft.bounceHeight`). Checks the
   * last composed config (set via {@link noteRuntimeConfig}) and falls back to `values.*`.
   */
  getConfigProperty(path, fallback) {
    const source = this._lastInitializedConfig ?? this.getDefaultConfig();
    const direct = readConfigPropertyPath(source, path);
    if (direct !== void 0) return direct;
    const values = readConfigPropertyPath(source, "values");
    if (values !== void 0) {
      const fromValues = readConfigPropertyPath(values, path);
      if (fromValues !== void 0) return fromValues;
    }
    return fallback;
  }
  getCanvasOverlayElements() {
    return null;
  }
  /**
   * Compatibility stub. Authored UI Cards were removed from Content config and Runtime kit.
   * Existing Block stores that still call this are ignored; `onDismiss` fires immediately
   * because nothing is mounted (a caller that paused before mount would otherwise stay paused).
   * @deprecated Do not call from new Block code.
   */
  mountCards(_cards, onDismiss) {
    onDismiss?.();
  }
  /**
   * Warn once per Block instance that a Runtime kit helper reading a retired Content key
   * (`models`, `camera`, `lighting`, `sheetProfiles`, `rigProfiles`) was called.
   */
  warnDeprecatedContentHelper(helper, key, replacement) {
    if (this._warnedDeprecatedContentHelpers.has(helper)) return;
    this._warnedDeprecatedContentHelpers.add(helper);
    console.warn(deprecatedContentHelperMessage(helper, key, replacement));
  }
  // ── Tracked asset loads ───────────────────────────────────────────────────
  /** Pending tracked asset loads (for iframe scene-assets bridge messages). */
  getPendingSceneAssetLoadCount() {
    return this._pendingSceneAssetLoads;
  }
  reportSceneAssetProgress() {
    if (this._isDisposed) return;
    this.onSceneAssetsProgress?.({
      started: this._sceneAssetLoadsStarted,
      settled: this._sceneAssetLoadsSettled
    });
  }
  incrementPendingSceneAssetLoad() {
    this._pendingSceneAssetLoads++;
    this._sceneAssetLoadsStarted++;
    if (this._pendingSceneAssetLoads === 1 && !this._isDisposed) {
      this.onSceneAssetsLoadingChange?.(true);
    }
    this.reportSceneAssetProgress();
  }
  decrementPendingSceneAssetLoad() {
    this._pendingSceneAssetLoads = Math.max(0, this._pendingSceneAssetLoads - 1);
    this._sceneAssetLoadsSettled = Math.min(
      this._sceneAssetLoadsStarted,
      this._sceneAssetLoadsSettled + 1
    );
    if (this._isDisposed) return;
    this.reportSceneAssetProgress();
    if (this._pendingSceneAssetLoads === 0) {
      this.onSceneAssetsLoadingChange?.(false);
    }
  }
  /**
   * Wraps any async asset load so the scene-loading overlay stays visible
   * until the promise settles. Use for audio, raw fetches, GUI images, or any
   * load that does not go through a renderer model loader.
   */
  trackAssetLoad(promise) {
    this.incrementPendingSceneAssetLoad();
    return promise.finally(() => this.decrementPendingSceneAssetLoad());
  }
  /**
   * Workspace iframe host records the composed config after `initialize()` and live updates.
   * Used by default {@link restart} without rebundle.
   */
  noteRuntimeConfig(config) {
    this._lastInitializedConfig = config;
  }
  /**
   * Override to clear spawn pools, timers, or DOM media before default re-`initialize()`.
   */
  resetGameplayState() {
  }
  /**
   * Soft **Block reset**: replay from last composed config without iframe remount.
   * Blocks with expensive init may override; default re-runs `initialize()`.
   */
  async restart() {
    if (this._isDisposed) return;
    this.releaseMediaSources();
    this.resetGameplayState();
    const config = this._lastInitializedConfig ?? this.getDefaultConfig();
    await this.initialize(config);
    this._hasStarted = false;
    if (!this.isPaused) {
      this._hasStarted = true;
      this.start();
      this.resume();
    }
  }
  // ── Pause helpers ─────────────────────────────────────────────────────────
  /**
   * Renderer hook called whenever the paused state is recorded, before `pause()` / `resume()`
   * dispatch. Babylon uses it to toggle scene physics.
   */
  onPausedStateChanged(_paused) {
  }
  /**
   * Sets `isPaused` only — does not call `pause()` / `resume()`.
   * Hosts should call this before `initialize()` when the UI already knows the
   * desired playback state, so blocks that create media during init (e.g. VideoTexture)
   * can align autoplay and avoid a play-then-immediate-pause DOM warning.
   */
  seedPausedState(paused) {
    this.isPaused = paused;
    this.onPausedStateChanged(paused);
  }
  setPaused(paused) {
    this.isPaused = paused;
    this.onPausedStateChanged(paused);
    if (this._dispatchingPauseState) return;
    this._dispatchingPauseState = true;
    try {
      if (paused) {
        this.pause();
      } else {
        this.startRuntime();
        this.resume();
      }
    } finally {
      this._dispatchingPauseState = false;
    }
  }
  /** Host-only idempotent start gate used by playback and pause/resume adapters. */
  startRuntime() {
    if (this._isDisposed || this._hasStarted) return;
    this._hasStarted = true;
    this.start();
  }
  getPaused() {
    return this.isPaused;
  }
  /**
   * Release browser media resources before the renderer scene is disposed.
   * No-op by default; override in games that hold live media elements.
   */
  releaseMediaSources() {
  }
};

// lib/engine/babylon/kit/babylon-base-block.ts
var BabylonBaseBlock = class extends BaseBlock {
  constructor(scene, canvas) {
    super(canvas);
    __publicField(this, "scene");
    /** Once-per-instance flag for retired Scene-view API warnings (not per frame). */
    __publicField(this, "_sceneViewCompatWarned", false);
    __publicField(this, "_gameCamera", null);
    __publicField(this, "_followTargets", /* @__PURE__ */ new Map());
    __publicField(this, "_followTargetId");
    __publicField(this, "_gameCameraSelectable", true);
    __publicField(this, "_fallbackLight", null);
    /** Shadow generators keyed by lighting entry id (when {@link syncLighting} uses `syncDirectionalShadows`). */
    __publicField(this, "_lightShadowGenerators", {});
    /**
     * Shader materials created by {@link applyShaderBindingsForContentModel}, keyed by
     * caller-chosen slot key (e.g. `'player'`, `'env:<id>'`, `'attach:<id>:<i>'`).
     * Tracked so they can be disposed when a slot is re-applied or the block tears down.
     */
    __publicField(this, "shaderMaterialsBySlot", {});
    // ── Resize-aware model tracking ────────────────────────────────────────────
    __publicField(this, "_resizeModelRegistrations", []);
    __publicField(this, "_resizeObserver", null);
    /** Keeps orthographic game frustum width in sync when the canvas aspect changes. */
    __publicField(this, "_orthoAspectResizeObserver", null);
    this.scene = scene;
  }
  onPausedStateChanged(paused) {
    this.scene.physicsEnabled = !paused;
  }
  getEngine() {
    return this.scene.getEngine();
  }
  getGameCamera() {
    return this._gameCamera;
  }
  /**
   * Store and prepare the gameplay camera after it is created.
   *
   * @param gameCamera  The game's primary camera (any type)
   */
  initSceneHelpers(gameCamera, _target) {
    const savedClearColor = this.scene.clearColor.clone();
    this.disposeSceneHelpers();
    this.scene.clearColor = savedClearColor;
    this._gameCamera = gameCamera;
    gameCamera.inputs.clear();
    const userLights = this.scene.lights.filter((l) => !l.metadata?._internal);
    if (userLights.length === 0) {
      this._fallbackLight = new BABYLON8.HemisphericLight(
        "gameLight",
        new BABYLON8.Vector3(0, 1, 0),
        this.scene
      );
      this._fallbackLight.intensity = 0.7;
    } else {
      userLights.forEach((l) => l.setEnabled(true));
    }
    if (this._orthoAspectResizeObserver) {
      this.scene.getEngine().onResizeObservable.remove(this._orthoAspectResizeObserver);
      this._orthoAspectResizeObserver = null;
    }
    if (gameCamera.mode === BABYLON8.Camera.ORTHOGRAPHIC_CAMERA) {
      const engine = this.scene.getEngine();
      this._orthoAspectResizeObserver = engine.onResizeObservable.add(() => {
        this.updateGameCameraOrthoAspectToViewport();
      });
      this.updateGameCameraOrthoAspectToViewport();
    }
  }
  /**
   * Recompute orthoLeft / orthoRight from the current engine aspect ratio while keeping
   * orthoTop, orthoBottom, and the horizontal center of the frustum unchanged.
   */
  updateGameCameraOrthoAspectToViewport() {
    const cam = this._gameCamera;
    if (!cam || cam.isDisposed()) return;
    if (cam.mode !== BABYLON8.Camera.ORTHOGRAPHIC_CAMERA) return;
    const engine = this.scene.getEngine();
    const aspect = engine.getAspectRatio(cam);
    const top = cam.orthoTop ?? 5;
    const bottom = cam.orthoBottom ?? -5;
    const vSpan = Math.max(Number.EPSILON, top - bottom);
    const left = cam.orthoLeft ?? -5;
    const right = cam.orthoRight ?? 5;
    const midX = (left + right) / 2;
    const hSpan = vSpan * aspect;
    cam.orthoLeft = midX - hSpan / 2;
    cam.orthoRight = midX + hSpan / 2;
  }
  /** Controls whether layout snapshots include the gameplay camera. */
  setGameCameraSelectable(selectable) {
    this._gameCameraSelectable = selectable;
  }
  isGameCameraSelectable() {
    return this._gameCameraSelectable;
  }
  /** Dispose gameplay camera helpers. Call at the end of your dispose() implementation. */
  disposeSceneHelpers() {
    this._gameCamera?.dispose();
    this._gameCamera = null;
    if (this._fallbackLight) {
      this._fallbackLight.dispose();
      this._fallbackLight = null;
    }
    if (this._resizeObserver) {
      this.scene.getEngine().onResizeObservable.remove(this._resizeObserver);
      this._resizeObserver = null;
    }
    if (this._orthoAspectResizeObserver) {
      this.scene.getEngine().onResizeObservable.remove(this._orthoAspectResizeObserver);
      this._orthoAspectResizeObserver = null;
    }
    this._resizeModelRegistrations = [];
    this.scene.clearColor = BABYLON8.Color4.FromHexString("#1a1a2eFF");
  }
  /** Update the stored game camera reference (e.g. after updateConfig re-creates the camera). */
  updateGameCamera(gameCamera) {
    this._gameCamera = gameCamera;
  }
  // ── assetRefs bridge ──────────────────────────────────────────────────────
  /**
   * Import the GLB behind a `model` pin from `content.assetRefs` (look it up with
   * `getContentAssetRef`). Returns the named root with no transform applied and every imported
   * animation group stopped, so Block code places it and drives its own `BabylonAnimator`.
   * Returns null when `ref` is missing, the file has no meshes, or the Block was disposed mid-load.
   */
  async loadAssetRefModel(ref, name) {
    if (!ref) return null;
    assertAssetRefType(ref, ASSET_REF_MODEL_TYPES, "loadAssetRefModel");
    const { result, root } = await this.trackAssetLoad(
      loadFirstAssetRefModelUrl(
        assetRefModelUrls(ref),
        (url) => importModelFromStorageUrl(this.scene, url, name)
      )
    );
    if (this._isDisposed || !root) {
      result.meshes.forEach((m) => m.dispose());
      result.animationGroups.forEach((g) => g.dispose());
      return null;
    }
    result.animationGroups.forEach((g) => g.stop());
    return {
      root,
      meshes: result.meshes,
      animationGroups: result.animationGroups,
      skeletons: result.skeletons
    };
  }
  /**
   * Load the texture behind an `image` / `texture-atlas` / `action-texture-atlas` pin, preferring
   * its KTX2 sidecar per `textureFormat`. `sheetIndex` selects a packed Member texture from an
   * Action Sheet pin's `packSheets[]`. Returns null when there is no texture at that index or it
   * failed to load.
   */
  async loadAssetRefTexture(ref, options) {
    if (!ref) return null;
    assertAssetRefType(ref, ASSET_REF_TEXTURE_TYPES, "loadAssetRefTexture");
    const pair = assetRefTexturePair(ref, options);
    if (!pair) return null;
    const texture = await this.trackAssetLoad(loadPreferredTexture(this.scene, pair, options));
    if (this._isDisposed) {
      texture?.dispose();
      return null;
    }
    return texture;
  }
  // ── Shared model loading ──────────────────────────────────────────────────
  /**
   * Build a Babylon mesh from a `Model` config.
   * Delegates to the standalone mesh-loader module.
   * @deprecated `content.models` is retired. Load a `model` pin with {@link loadAssetRefModel}
   * and own the transform in Block code.
   */
  loadMeshForModel(model, name) {
    this.warnDeprecatedContentHelper(
      "loadMeshForModel",
      "models",
      "Load a model pin with loadAssetRefModel and own the transform in Block code."
    );
    return this.loadMeshForModelUnwarned(model, name);
  }
  loadMeshForModelUnwarned(model, name) {
    return this.trackAssetLoad(loadMeshForModelInternal(this.scene, model, name));
  }
  /**
   * Apply position, scale, rotation, and visibility from a Model's config to a mesh.
   * Delegates to the standalone mesh-loader module.
   * @deprecated `content.models` is retired. Set transforms from Block code constants.
   */
  applyTransformToMesh(mesh, model) {
    this.warnDeprecatedContentHelper(
      "applyTransformToMesh",
      "models",
      "Set position / rotation / scaling from Block code constants."
    );
    applyTransformToMeshInternal(mesh, model);
  }
  /**
   * Attach `configWriter` and `visibilityWriter` metadata to a mesh so the
   * block code can persist visual changes back into the block's content config.
   *
   * @param mesh        The Babylon mesh to tag
   * @param modelId     The id used to look up the entry inside the models array
   * @param getModels   Getter returning the live models array (must close over
   *                    the current config so it survives updateConfig swaps)
   * @param contentKey  The content-config key passed to notifyContentChanged
   * @deprecated `content.models` is retired; transforms live in Block code, not Content write-back.
   */
  setupModelMeshMetadata(mesh, modelId, getModels, contentKey) {
    this.warnDeprecatedContentHelper(
      "setupModelMeshMetadata",
      "models",
      "Keep transforms in Block code; do not write them back into Content."
    );
    this.setupModelMeshMetadataUnwarned(mesh, modelId, getModels, contentKey);
  }
  setupModelMeshMetadataUnwarned(mesh, modelId, getModels, contentKey) {
    mesh.metadata = {
      ...mesh.metadata,
      configWriter: (pos, rot, scale) => {
        const target = getModels().find((e) => e.id === modelId);
        if (target) {
          target.model.transform = { position: pos, rotation: rot, scale };
          this.notifyContentChanged({ [contentKey]: getModels() });
        }
      },
      visibilityWriter: (visible) => {
        const target = getModels().find((e) => e.id === modelId);
        if (target) {
          target.model.visible = visible;
          this.notifyContentChanged({ [contentKey]: getModels() });
        }
      }
    };
  }
  /**
   * Load a mesh from a Model config, apply its transform, wire up
   * content write-back metadata, and optionally store it in a mesh dictionary.
   * Disposes the mesh early if the block was torn down during the async load.
   *
   * @param entry       The model entry to load ({ id, model })
   * @param namePrefix  Prefix for the Babylon mesh name (e.g. 'ho-env-')
   * @param getModels   Getter returning the live models array
   * @param contentKey  The content-config key passed to notifyContentChanged
   * @param opts        Optional: meshDict to store into, isPickable flag
   * @deprecated `content.models` is retired. Load a `model` pin with {@link loadAssetRefModel}.
   */
  loadAndPlaceModel(entry, namePrefix, getModels, contentKey, opts) {
    this.warnDeprecatedContentHelper(
      "loadAndPlaceModel",
      "models",
      "Load a model pin with loadAssetRefModel and place it from Block code constants."
    );
    return this.loadAndPlaceModelUnwarned(entry, namePrefix, getModels, contentKey, opts);
  }
  async loadAndPlaceModelUnwarned(entry, namePrefix, getModels, contentKey, opts) {
    const meshName = `${namePrefix}${entry.id}`;
    const mesh = await this.loadMeshForModelUnwarned(entry.model, meshName);
    if (this._isDisposed) {
      mesh.dispose();
      return mesh;
    }
    applyTransformToMeshInternal(mesh, entry.model);
    await applySkeletonPoseFromModelInternal(mesh, entry.model);
    mesh.isPickable = entry.model.pickable ?? opts?.isPickable ?? true;
    this.setupModelMeshMetadataUnwarned(mesh, entry.id, getModels, contentKey);
    const dict = opts?.meshDict;
    if (dict) {
      if (dict[entry.id] && dict[entry.id] !== mesh) {
        this.unregisterFollowTarget(entry.id, dict[entry.id]);
        dict[entry.id].dispose();
      }
      dict[entry.id] = mesh;
    }
    this.registerFollowTarget(entry.id, mesh);
    return mesh;
  }
  /**
   * Register a set of models to have their transforms re-applied on window
   * resize. Required for viewport-fit sprites whose scaling depends on the
   * camera frustum dimensions.
   *
   * Call once during initialize(). The base block manages the engine resize
   * observable and cleans it up in disposeSceneHelpers().
   *
   * @param getModels   Getter returning the live models array
   * @param meshDict    Dictionary of loaded meshes keyed by model id
   * @param onOverride  Optional per-model callback for block-specific tweaks
   *                    (e.g. emissive materials) applied after the transform
   * @deprecated `content.models` is retired. Subscribe to `getEngine().onResizeObservable`
   * from Block code and refit there.
   */
  registerModelsForResize(getModels, meshDict, onOverride) {
    this.warnDeprecatedContentHelper(
      "registerModelsForResize",
      "models",
      "Subscribe to getEngine().onResizeObservable from Block code and refit there."
    );
    this._resizeModelRegistrations.push({ getModels, meshDict, onOverride });
    if (!this._resizeObserver) {
      this._resizeObserver = this.scene.getEngine().onResizeObservable.add(() => {
        for (const reg of this._resizeModelRegistrations) {
          for (const entry of reg.getModels()) {
            const mesh = reg.meshDict[entry.id];
            if (!mesh) continue;
            applyTransformToMeshInternal(mesh, entry.model);
            reg.onOverride?.(entry.id, mesh);
          }
        }
      });
    }
  }
  // ── Shared Scene Config Helpers ───────────────────────────────────────────
  /**
   * Synchronize an array of light configurations with a dictionary of active scene lights.
   * Creates, updates, or disposes lights dynamically to eliminate teardown/rebuild flicker.
   * @deprecated `content.lighting` is retired. Create lights from Block code constants.
   */
  syncLighting(config, currentLights, prefix = "scene", options) {
    this.warnDeprecatedContentHelper(
      "syncLighting",
      "lighting",
      "Create lights (and any ShadowGenerator) from Block code constants."
    );
    const nextIds = new Set(config?.map((c) => c.id) ?? []);
    for (const [id, light] of Object.entries(currentLights)) {
      if (!nextIds.has(id)) {
        this.disposeLightShadowGenerator(id);
        light.dispose();
        delete currentLights[id];
      }
    }
    if (!config) {
      if (options?.syncDirectionalShadows) {
        this.disposeAllLightShadowGenerators();
      }
      return;
    }
    for (const { id, light: cfg } of config) {
      if (!cfg) continue;
      let light = currentLights[id];
      const name = `${prefix}Light-${id}`;
      let rebuild = !light;
      if (light) {
        if (cfg.type === "hemispheric" && !(light instanceof BABYLON8.HemisphericLight))
          rebuild = true;
        if (cfg.type === "directional" && !(light instanceof BABYLON8.DirectionalLight))
          rebuild = true;
        if (cfg.type === "point" && !(light instanceof BABYLON8.PointLight)) rebuild = true;
        if (cfg.type === "spot" && !(light instanceof BABYLON8.SpotLight)) rebuild = true;
      }
      if (rebuild) {
        if (light) {
          this.disposeLightShadowGenerator(id);
          light.dispose();
        }
        switch (cfg.type) {
          case "hemispheric":
            light = new BABYLON8.HemisphericLight(name, new BABYLON8.Vector3(0, 1, 0), this.scene);
            break;
          case "directional":
            light = new BABYLON8.DirectionalLight(name, new BABYLON8.Vector3(0, -1, 0), this.scene);
            break;
          case "point":
            light = new BABYLON8.PointLight(name, new BABYLON8.Vector3(0, 0, 0), this.scene);
            break;
          case "spot":
            light = new BABYLON8.SpotLight(
              name,
              new BABYLON8.Vector3(0, 5, 0),
              new BABYLON8.Vector3(0, -1, 0),
              Math.PI / 3,
              2,
              this.scene
            );
            break;
        }
        currentLights[id] = light;
      }
      light.intensity = cfg.intensity ?? 1;
      if (cfg.color) {
        light.diffuse = BABYLON8.Color3.FromHexString(cfg.color);
      }
      const p = cfg.position;
      if (p && (light instanceof BABYLON8.PointLight || light instanceof BABYLON8.SpotLight)) {
        light.position.set(p.x, p.y, p.z);
      }
      if (p && light instanceof BABYLON8.DirectionalLight) {
        light.position.set(p.x, p.y, p.z);
      }
      const d = cfg.direction;
      if (d && (light instanceof BABYLON8.DirectionalLight || light instanceof BABYLON8.SpotLight || light instanceof BABYLON8.HemisphericLight)) {
        light.direction.set(d.x, d.y, d.z);
      }
      if (light instanceof BABYLON8.PointLight && cfg.range != null) {
        light.range = cfg.range;
      }
      if (light instanceof BABYLON8.SpotLight && cfg.range != null) {
        light.range = cfg.range;
      }
    }
    if (options?.syncDirectionalShadows) {
      this.syncLightingDirectionalShadows(config, currentLights);
    }
  }
  /**
   * Disposes ShadowGenerators created by {@link syncLighting} with `syncDirectionalShadows`. Call before disposing scene lights.
   * @deprecated Paired with {@link syncLighting}; Block code disposes the shadow generators it creates.
   */
  disposeDirectionalLightShadowGenerators() {
    this.warnDeprecatedContentHelper(
      "disposeDirectionalLightShadowGenerators",
      "lighting",
      "Dispose the ShadowGenerators Block code created."
    );
    this.disposeAllLightShadowGenerators();
  }
  disposeAllLightShadowGenerators() {
    for (const id of Object.keys(this._lightShadowGenerators)) {
      this.disposeLightShadowGenerator(id);
    }
  }
  disposeLightShadowGenerator(lightId) {
    const gen = this._lightShadowGenerators[lightId];
    if (gen) {
      gen.dispose();
      delete this._lightShadowGenerators[lightId];
    }
  }
  syncLightingDirectionalShadows(config, currentLights) {
    const desired = config.filter(
      (e) => e.light.type === "directional" && hasLightShadowSettings(e.light.shadow)
    );
    const desiredIds = new Set(desired.map((d) => d.id));
    for (const id of Object.keys(this._lightShadowGenerators)) {
      if (!desiredIds.has(id)) {
        this.disposeLightShadowGenerator(id);
      }
    }
    for (const entry of desired) {
      const light = currentLights[entry.id];
      const shadow = entry.light.shadow;
      if (!(light instanceof BABYLON8.DirectionalLight) || !shadow) continue;
      const resolved = resolveLightShadowSettings(shadow);
      light.autoCalcShadowZBounds = resolved.autoCalcShadowZBounds;
      this.disposeLightShadowGenerator(entry.id);
      const shadowGen = new BABYLON8.ShadowGenerator(resolved.mapSize, light);
      shadowGen.useBlurExponentialShadowMap = resolved.useBlurExponentialShadowMap;
      this._lightShadowGenerators[entry.id] = shadowGen;
      if (resolved.casterPolicy === "sceneVisibleNonInternal") {
        this.scene.meshes.filter((m) => !m.metadata?._internal && m.isVisible).forEach((m) => shadowGen.addShadowCaster(m));
      }
    }
  }
  /**
   * Synchronize an array of model configurations with a dictionary of active meshes.
   * Mirrors the syncLighting pattern: dispose removed, reload changed, re-apply
   * transforms on unchanged. Uses `getModelId` for identity comparison and
   * `loadAndPlaceModel` for mesh creation.
   *
   * When `opts.filter` is provided, only models matching the predicate are synced.
   * The full `getModels` getter is still forwarded to `loadAndPlaceModel` so that
   * content write-back (`notifyContentChanged`) always sends the complete array.
   *
   * @param prevModels   The previous config's model array (before updateConfig overwrote it)
   * @param getModels    Getter returning the current/live models array
   * @param meshDict     Mutable record of meshes the block owns — mutated in place
   * @param contentKey   Forwarded to loadAndPlaceModel for content write-back
   * @param namePrefix   Prefix for Babylon mesh names (e.g. 'vc-', 'ss-')
   * @param opts         Optional filter, pickability, and per-model override callback
   * @deprecated `content.models` is retired. Block code owns its mesh list and loads pins with
   * {@link loadAssetRefModel}.
   */
  syncModels(prevModels, getModels, meshDict, contentKey, namePrefix, opts) {
    this.warnDeprecatedContentHelper(
      "syncModels",
      "models",
      "Own the mesh list in Block code and load model pins with loadAssetRefModel."
    );
    const allNextModels = getModels();
    const nextModels = opts?.filter ? allNextModels.filter(opts.filter) : allNextModels;
    const prevFiltered = opts?.filter ? prevModels.filter(opts.filter) : prevModels;
    const nextIds = new Set(nextModels.map((e) => e.id));
    for (const [id, mesh] of Object.entries(meshDict)) {
      if (!nextIds.has(id)) {
        this.unregisterFollowTarget(id, mesh);
        mesh.dispose();
        delete meshDict[id];
      }
    }
    for (const entry of nextModels) {
      const prevEntry = prevFiltered.find((m) => m.id === entry.id);
      if (!prevEntry || getModelId(prevEntry.model) !== getModelId(entry.model)) {
        const pickable = typeof opts?.isPickable === "function" ? opts.isPickable(entry.id) : opts?.isPickable ?? false;
        this.loadAndPlaceModelUnwarned(entry, namePrefix, getModels, contentKey, {
          meshDict,
          isPickable: pickable
        }).then((mesh) => opts?.onOverride?.(entry.id, mesh)).catch((err) => {
          console.error(`[syncModels] Failed to load model ${entry.id}`, err);
        });
      } else if (meshDict[entry.id]) {
        applyTransformToMeshInternal(meshDict[entry.id], entry.model);
        opts?.onOverride?.(entry.id, meshDict[entry.id]);
      }
    }
  }
  // ── Shader bindings lifecycle ─────────────────────────────────────────────
  /** Dispose all shader materials registered under `slotKey` and drop the slot. */
  disposeShaderSlot(slotKey) {
    this.shaderMaterialsBySlot[slotKey]?.forEach((m) => m.dispose());
    delete this.shaderMaterialsBySlot[slotKey];
  }
  /**
   * Apply `config.shaderBindings` rows matching `contentModelId` to `rootMesh`.
   * The caller supplies the bindings array so BaseBlock stays decoupled from any
   * specific block config shape (same pattern as {@link syncModels}).
   *
   * Existing materials in `slotKey` are disposed before new ones are created.
   * @deprecated Keyed by a retired `content.models` id. Build materials in Block code.
   */
  applyShaderBindingsForContentModel(slotKey, contentModelId, rootMesh, bindings) {
    this.warnDeprecatedContentHelper(
      "applyShaderBindingsForContentModel",
      "models",
      "Build shader materials for meshes Block code loaded."
    );
    const filtered = filterShaderBindingsForModelId(bindings, contentModelId);
    this.disposeShaderSlot(slotKey);
    if (filtered.length === 0) return;
    const mats = applyShaderBindingsToRoot(this.scene, rootMesh, filtered, slotKey);
    this.shaderMaterialsBySlot[slotKey] = mats;
  }
  /**
   * Dispose every tracked shader slot. Subclasses call this from their own
   * `dispose()` (since BaseBlock's `dispose()` is abstract, there's no super
   * implementation to rely on).
   */
  disposeAllShaderSlots() {
    Object.keys(this.shaderMaterialsBySlot).forEach((k) => this.disposeShaderSlot(k));
  }
  registerFollowTarget(id, node) {
    this._followTargets.set(id, node);
    this.syncFollowTarget();
  }
  unregisterFollowTarget(id, node) {
    if (node && this._followTargets.get(id) !== node) return;
    this._followTargets.delete(id);
    this.syncFollowTarget();
  }
  syncFollowTarget() {
    if (!(this._gameCamera instanceof BABYLON8.FollowCamera)) return;
    const target = this._followTargetId ? this._followTargets.get(this._followTargetId) : null;
    this._gameCamera.lockedTarget = target ?? null;
  }
  applyFollowCameraConfig(followCamera, config) {
    followCamera.radius = config.followDistance ?? 10;
    followCamera.heightOffset = config.followHeightOffset ?? 3.5;
    followCamera.rotationOffset = config.followRotationOffset ?? 180;
    followCamera.cameraAcceleration = config.followAcceleration ?? 0.2;
    followCamera.maxCameraSpeed = config.followMaxSpeed ?? 60;
    this._followTargetId = config.followTarget;
    const target = this._followTargetId ? this._followTargets.get(this._followTargetId) : null;
    followCamera.lockedTarget = target ?? null;
  }
  /**
   * Helper to set up the primary game camera from a Camera config.
   * Calls initSceneHelpers automatically.
   * @deprecated `content.camera` is retired. Construct the camera in Block code and call
   * {@link initSceneHelpers} with it.
   */
  setupGameCamera(config, name = "gameCamera", options) {
    this.warnDeprecatedContentHelper(
      "setupGameCamera",
      "camera",
      "Construct the camera in Block code, then call initSceneHelpers(camera, target)."
    );
    const attach = options?.attachControl !== false;
    const {
      position: p,
      target: t,
      fov,
      cameraType,
      lowerRadiusLimit,
      upperRadiusLimit,
      wheelPrecision
    } = config;
    const target = t ? new BABYLON8.Vector3(t.x, t.y, t.z) : new BABYLON8.Vector3(0, 0, 0);
    const pos = new BABYLON8.Vector3(p.x, p.y, p.z);
    const applyClipPlanes = (cam2) => {
      cam2.minZ = config.near;
      cam2.maxZ = config.far;
    };
    if (this._gameCamera && !this._gameCamera.isDisposed()) {
      if (this._gameCamera instanceof BABYLON8.UniversalCamera && cameraType === "orthographic" && this._gameCamera.mode === BABYLON8.Camera.ORTHOGRAPHIC_CAMERA) {
        this._gameCamera.position = pos;
        this._gameCamera.setTarget(target);
        const orthoHalf = config.orthoSize ?? 5;
        const aspect = this.scene.getEngine().getAspectRatio(this._gameCamera);
        this._gameCamera.orthoTop = orthoHalf;
        this._gameCamera.orthoBottom = -orthoHalf;
        this._gameCamera.orthoLeft = -orthoHalf * aspect;
        this._gameCamera.orthoRight = orthoHalf * aspect;
        applyClipPlanes(this._gameCamera);
        return this._gameCamera;
      } else if (this._gameCamera instanceof BABYLON8.UniversalCamera && cameraType === "free") {
        this._gameCamera.position = pos;
        this._gameCamera.setTarget(target);
        if (fov) this._gameCamera.fov = fov;
        applyClipPlanes(this._gameCamera);
        return this._gameCamera;
      } else if (this._gameCamera instanceof BABYLON8.FollowCamera && cameraType === "follow") {
        this._gameCamera.position = pos;
        if (fov) this._gameCamera.fov = fov;
        this.applyFollowCameraConfig(this._gameCamera, config);
        applyClipPlanes(this._gameCamera);
        return this._gameCamera;
      } else if (this._gameCamera instanceof BABYLON8.ArcRotateCamera && cameraType !== "free" && cameraType !== "orthographic" && cameraType !== "follow") {
        this._gameCamera.setPosition(pos);
        this._gameCamera.setTarget(target);
        if (fov) this._gameCamera.fov = fov;
        this._gameCamera.lowerRadiusLimit = lowerRadiusLimit ?? 5;
        this._gameCamera.upperRadiusLimit = upperRadiusLimit ?? 80;
        this._gameCamera.wheelPrecision = wheelPrecision ?? 50;
        applyClipPlanes(this._gameCamera);
        return this._gameCamera;
      }
      this._gameCamera.dispose();
    }
    let cam;
    if (cameraType === "orthographic") {
      const orthoCam = new BABYLON8.UniversalCamera(name, pos, this.scene);
      orthoCam.setTarget(target);
      orthoCam.mode = BABYLON8.Camera.ORTHOGRAPHIC_CAMERA;
      const orthoHalf = config.orthoSize ?? 5;
      const aspect = this.scene.getEngine().getAspectRatio(orthoCam);
      orthoCam.orthoTop = orthoHalf;
      orthoCam.orthoBottom = -orthoHalf;
      orthoCam.orthoLeft = -orthoHalf * aspect;
      orthoCam.orthoRight = orthoHalf * aspect;
      cam = orthoCam;
    } else if (cameraType === "free") {
      const freeCam = new BABYLON8.UniversalCamera(name, pos, this.scene);
      freeCam.setTarget(target);
      if (fov) freeCam.fov = fov;
      if (attach) freeCam.attachControl(this.canvas, true);
      cam = freeCam;
    } else if (cameraType === "follow") {
      const followCam = new BABYLON8.FollowCamera(name, pos, this.scene);
      if (fov) followCam.fov = fov;
      this.applyFollowCameraConfig(followCam, config);
      cam = followCam;
    } else {
      const arcCam = new BABYLON8.ArcRotateCamera(name, 0, 0, 1, target, this.scene);
      arcCam.setPosition(pos);
      if (fov) arcCam.fov = fov;
      if (attach) arcCam.attachControl(this.canvas, true);
      arcCam.lowerRadiusLimit = lowerRadiusLimit ?? 5;
      arcCam.upperRadiusLimit = upperRadiusLimit ?? 80;
      arcCam.wheelPrecision = wheelPrecision ?? 50;
      cam = arcCam;
    }
    applyClipPlanes(cam);
    this.initSceneHelpers(cam, target);
    this.scene.activeCamera = cam;
    return cam;
  }
  // ── Retired Scene-view compatibility (owned Block stores still call these) ─
  warnRetiredSceneViewApi() {
    if (this._sceneViewCompatWarned) return;
    this._sceneViewCompatWarned = true;
    console.warn(
      'Scene view was removed. BaseBlock.getViewMode() always returns "block"; other Scene-view methods are no-ops. Update this Block store to drop Scene-view APIs.'
    );
  }
  /**
   * Compatibility stub. Scene view is retired; always returns `'block'`.
   * @deprecated Do not call from new Block code.
   */
  getViewMode() {
    this.warnRetiredSceneViewApi();
    return "block";
  }
  /**
   * Compatibility stub. Does not switch cameras or restore Scene view.
   * @deprecated Do not call from new Block code.
   */
  setViewMode(_mode) {
    this.warnRetiredSceneViewApi();
  }
  /**
   * Compatibility stub. Returns the retired default id; does not activate a Scene camera.
   * @deprecated Do not call from new Block code.
   */
  getActiveSceneViewId() {
    this.warnRetiredSceneViewApi();
    return "perspective";
  }
  /**
   * Compatibility stub. Does not switch cameras.
   * @deprecated Do not call from new Block code.
   */
  setActiveSceneViewId(_id) {
    this.warnRetiredSceneViewApi();
  }
  /**
   * Compatibility stub. Scene-view presets are gone.
   * @deprecated Do not call from new Block code.
   */
  getSceneViewOptions() {
    this.warnRetiredSceneViewApi();
    return [];
  }
  /**
   * Compatibility stub. Returns `null` — not the gameplay camera.
   * @deprecated Do not call from new Block code.
   */
  getActiveSceneViewCamera() {
    this.warnRetiredSceneViewApi();
    return null;
  }
  /**
   * Compatibility stub. Returns `null` — Scene-view perspective camera is gone.
   * @deprecated Do not call from new Block code.
   */
  getPerspectiveSceneCamera() {
    this.warnRetiredSceneViewApi();
    return null;
  }
};

// ../tmp/vc-bundle-structured-FdDpPB/EmptyBlock/empty-block.ts
var DEFAULT_CONFIG = {
  assetRefs: []
};
function contentLayout(raw) {
  return raw && typeof raw === "object" ? raw.layout : void 0;
}
function roundSongTime(t) {
  return t === null ? null : Math.round(t * 1e3) / 1e3;
}
var EmptyBlock = class extends BabylonBaseBlock {
  constructor() {
    super(...arguments);
    __publicField(this, "config", DEFAULT_CONFIG);
    __publicField(this, "camera", null);
    __publicField(this, "root", null);
    __publicField(this, "layout", null);
    __publicField(this, "editMode", null);
    __publicField(this, "layoutJson", "{}");
    /** A layout bake is waiting for the editor bridge (onContentChanged is wired after initialize). */
    __publicField(this, "layoutPublishPending", false);
    __publicField(this, "views", /* @__PURE__ */ new Map());
    __publicField(this, "masks", /* @__PURE__ */ new Map());
    __publicField(this, "hitTargets", []);
    __publicField(this, "tapTargets", []);
    __publicField(this, "tapSparkles", null);
    __publicField(this, "feedback", null);
    __publicField(this, "contactShadows", null);
    __publicField(this, "singerClips", null);
    __publicField(this, "mokaClips", null);
    __publicField(this, "snow", null);
    __publicField(this, "backdropExt", null);
    /** One overlay per frame style (holly, gold); each has its own visibility in the layout. */
    __publicField(this, "frames", /* @__PURE__ */ new Map());
    __publicField(this, "guides", null);
    __publicField(this, "frameLoader", null);
    __publicField(this, "parallax", null);
    __publicField(this, "input", null);
    __publicField(this, "intro", null);
    __publicField(this, "beatClock", null);
    __publicField(this, "music", null);
    __publicField(this, "musicHud", null);
    __publicField(this, "tapHint", null);
    __publicField(this, "turnPrompt", null);
    /** Black start screen that loads every file first (preloader.ts). */
    __publicField(this, "preload", null);
    __publicField(this, "unsubscribeBeat", null);
    __publicField(this, "stopVisibilityWatch", null);
    __publicField(this, "resizeObserver", null);
    __publicField(this, "loadGeneration", 0);
    __publicField(this, "initialized", false);
    __publicField(this, "lightsOn", false);
    __publicField(this, "tapCount", 0);
    __publicField(this, "lastTap", null);
  }
  getMetadata() {
    return {
      id: "family-christmas-card",
      name: "Family Christmas Card",
      description: "Layered 2D Christmas card: tap the family to sing, ornaments to wobble, Moka to bark."
    };
  }
  async initialize(config) {
    if (this.initialized) this.teardown();
    this.initialized = true;
    this.config = this.normalizeConfig(config);
    const c = LETTERBOX_COLOR;
    this.scene.clearColor = new BABYLON9.Color4(c.r, c.g, c.b, 1);
    this.camera = createCardCamera(this.scene);
    this.initSceneHelpers(this.camera, BABYLON9.Vector3.Zero());
    this.scene.activeCamera = this.camera;
    applyCameraFit(this.camera);
    this.resizeObserver = this.getEngine().onResizeObservable.add(() => this.fitCamera());
    this.root = new BABYLON9.TransformNode("cardRoot", this.scene);
    this.root.scaling.set(SCENE_OVERSCALE, SCENE_OVERSCALE, 1);
    const layout = new CardLayout(this.scene, this.root);
    this.layout = layout;
    layout.viewSize = () => {
      const engine = this.getEngine();
      return {
        w: this.canvas.clientWidth || engine.getRenderWidth(),
        h: this.canvas.clientHeight || engine.getRenderHeight()
      };
    };
    layout.onCameraChange = () => this.fitCamera();
    this.layoutJson = JSON.stringify(contentLayout(config) ?? this.getConfigProperty("layout") ?? {});
    layout.setContentOverrides(JSON.parse(this.layoutJson));
    LAYERS.forEach(
      (def, i) => this.views.set(def.id, createLayerView(this.scene, def, i, layout.parentFor(def.id) ?? this.root))
    );
    this.hitTargets = [...LAYERS].reverse().filter((d) => d.kind === "singer" || d.kind === "ornament" || d.kind === "dog").map((def) => ({
      def,
      offsetX: 0,
      offsetY: 0,
      mask: null,
      generous: def.kind !== "singer",
      frame: layout.frameForLayer(def.id)
    }));
    this.tapTargets = withTapProps(this.hitTargets, (id) => layout.frameForLayer(id));
    this.feedback = new CardFeedback(this.scene, this.root, this.views);
    this.tapSparkles = new TapSparkles(this.scene, this.views);
    this.contactShadows = new ContactShadows(this.scene, this.views);
    this.preload = new Preloader({
      scene: this.scene,
      camera: () => this.camera,
      assetRefs: this.config.assetRefs,
      imagePins: [
        ...LAYERS.map((d) => this.layerSource(d).pin),
        ...FRAME_STYLES.flatMap((s) => Object.values(frameOverlayPins(this.config.assetRefs, s)))
      ],
      song: () => this.music?.song ?? null
    });
    this.singerClips = new SingerClips(this.scene, this.views);
    this.mokaClips = new MokaClips(this.scene, this.views.get("moka"));
    this.singerClips.load(this.config.assetRefs, this.preload.video);
    this.mokaClips.load(this.config.assetRefs, this.preload.video);
    const garden = this.views.get("garden");
    if (garden) this.snow = new GardenSnow(this.scene, garden);
    this.backdropExt = new BackdropExtension(
      this.scene,
      this.root,
      this.preload.wrapImageLoader(
        createFrameImageLoader((pin) => this.loadAssetRefTexture(pin, { textureFormat: "png" })).load
      )
    );
    this.frameLoader = createFrameImageLoader((pin) => this.loadAssetRefTexture(pin, { textureFormat: "png" }));
    for (const style of FRAME_STYLES) {
      const overlay = new FrameOverlay(
        this.scene,
        () => this.camera,
        () => this.layout?.frameVisible(style.id) ?? FRAME_DEFAULT_VISIBLE[style.id],
        this.preload.wrapImageLoader(this.frameLoader.load),
        { art: style.art, name: style.id, alphaIndex: style.alphaIndex }
      );
      this.frames.set(style.id, overlay);
      void overlay.setPins(frameOverlayPins(this.config.assetRefs, style));
    }
    this.guides = new GuideLinesOverlay(
      this.scene,
      () => this.camera,
      () => (this.editMode?.isActive() ?? false) && (this.layout?.guidesVisible() ?? true)
    );
    this.parallax = new ParallaxController(this.scene, this.canvas);
    this.beatClock = new LocalBeatClock(cardEvents);
    this.unsubscribeBeat = cardEvents.subscribeBeat((beat) => this.feedback?.onBeat(beat));
    this.music = new CardMusic(cardEvents, this.config.assetRefs, () => this.musicHud?.playFinale());
    this.intro = new IntroOverlay(
      this.scene,
      () => this.turnLightsOn(),
      () => this.isPaused || !(this.preload?.lightsAllowed() ?? true) || !!this.turnPrompt?.isShowing()
    );
    this.musicHud = new MusicHud(
      this.scene,
      () => (this.isPaused ? this.music?.song.isMuted() : this.music?.song.toggleMute()) ?? false,
      () => {
        if (!this.isPaused) this.music?.song.resetMeter();
      },
      layout.nodes.get("title") ?? null
    );
    this.input = new CardInput(
      this.scene,
      this.canvas,
      () => this.tapTargets,
      () => this.lightsOn && !this.isPaused && !this.editMode?.isActive() && !this.turnPrompt?.isShowing(),
      (def) => this.handleTap(def),
      (w, h) => layout.sceneFit(w, h)
    );
    this.editMode = new EditMode({
      scene: this.scene,
      canvas: this.canvas,
      layout,
      getTargets: () => this.hitTargets,
      isPaused: () => this.isPaused,
      setPaused: (paused) => this.setPaused(paused),
      save: (json) => this.writePlayerSave(LAYOUT_SAVE_KEY, json),
      publish: () => this.publishLayout(),
      isEnabled: () => this.editModeParam(),
      onActiveChange: (active) => this.musicHud?.setTitleEditing(active)
    });
    this.tapHint = new TapHint({
      scene: this.scene,
      canvas: this.canvas,
      getTargets: () => this.hitTargets,
      getFit: (w, h) => layout.sceneFit(w, h),
      lightsOn: () => this.lightsOn,
      editing: () => this.editMode?.isActive() ?? false,
      paused: () => this.isPaused,
      singing: () => Object.entries(this.feedback?.singingSnapshot() ?? {}).filter(([, on]) => on).map(([id]) => id)
    });
    this.turnPrompt = new TurnPhonePrompt(this.scene);
    void this.readPlayerSave(LAYOUT_SAVE_KEY).then((json) => {
      if (!json || this._isDisposed) return;
      try {
        this.layout?.setSavedOverrides(JSON.parse(json));
        this.publishLayout();
      } catch {
        console.warn("[ChristmasCard] Ignoring an unreadable saved layout.");
      }
    });
    this.stopVisibilityWatch?.();
    this.stopVisibilityWatch = pauseWhileHidden(
      () => this.isPaused,
      (paused) => this.setPaused(paused)
    );
    void this.loadLayerTextures(++this.loadGeneration);
  }
  start() {
  }
  /** Host pause (editor play/pause, Playground lifecycle) or tab hidden. update() also stops. */
  pause() {
    this.music?.pause();
    this.singerClips?.setPaused(true);
    this.mokaClips?.setPaused(true);
  }
  resume() {
    this.music?.resume();
    this.singerClips?.setPaused(false);
    this.mokaClips?.setPaused(false);
  }
  update(deltaTime) {
    const dt = Math.min(0.1, Math.max(0, deltaTime));
    if (this.layoutPublishPending) this.publishLayout();
    this.intro?.update(dt);
    if (this.lightsOn) this.beatClock?.update(dt);
    if (this.layout) this.parallax?.setStrength(this.layout.parallax());
    const vec = this.parallax?.update(dt) ?? { x: 0, y: 0 };
    this.feedback?.update(dt, vec);
    const black = this.preload?.isBlack() ?? false;
    if (!black) this.snow?.update(dt);
    this.singerClips?.setHeld(black);
    this.mokaClips?.setHeld(black);
    if (this.music) {
      const song = this.music.song;
      const songTime = song.getAudibleSongTime();
      const isSinging = (id) => song.isSinging(id);
      this.singerClips?.update(dt, songTime, isSinging);
      this.mokaClips?.update(dt, songTime);
    }
    const clips = this.singerClips;
    this.contactShadows?.sync((id) => clips?.isShowing(id) ?? false);
    if (this.music) {
      this.musicHud?.update(dt, {
        loading: this.music.loading,
        progress: this.music.progress,
        failed: this.music.failed
      });
    }
    if (this.feedback) {
      this.tapSparkles?.update(dt, this.feedback.offsets);
      for (const t of this.tapTargets) {
        const off = this.feedback.offsets.get(t.layerId ?? t.def.id);
        t.offsetX = off?.x ?? 0;
        t.offsetY = off?.y ?? 0;
      }
    }
  }
  updateConfig(config) {
    const prev = this.layerPinsSnapshot(this.config);
    const layoutJson = JSON.stringify(contentLayout(config) ?? {});
    if (layoutJson !== this.layoutJson) {
      this.layoutJson = layoutJson;
      this.layout?.setContentOverrides(JSON.parse(layoutJson));
    }
    this.config = this.normalizeConfig(config);
    this.music?.setAssetRefs(this.config.assetRefs);
    for (const style of FRAME_STYLES) {
      void this.frames.get(style.id)?.setPins(frameOverlayPins(this.config.assetRefs, style));
    }
    if (this.layerPinsSnapshot(this.config) !== prev) {
      void this.loadLayerTextures(++this.loadGeneration);
    }
  }
  dispose() {
    this._isDisposed = true;
    this.teardown();
  }
  /**
   * Remove everything initialize() created (meshes, materials, textures, videos, sounds, GUI,
   * observers, listeners) and reset per-run state. dispose() and a re-run of initialize() use it.
   */
  /**
   * Bake the on-screen layout (content.json layout + edits saved in this browser) into
   * content.json `layout` through the Engine editor, so Save / publish keep it. Outside the
   * editor (published build, renders) there is no content bridge and this does nothing.
   */
  publishLayout() {
    const layout = this.layout;
    if (!layout || this._isDisposed) return;
    if (!this.onContentChanged) {
      this.layoutPublishPending = true;
      return;
    }
    this.layoutPublishPending = false;
    const baked = layout.effective();
    const json = JSON.stringify(baked);
    if (json === this.layoutJson) return;
    this.layoutJson = json;
    layout.setContentOverrides(baked);
    this.notifyContentChanged({ layout: baked });
  }
  teardown() {
    this.layoutPublishPending = false;
    this.loadGeneration++;
    this.unsubscribeBeat?.();
    this.unsubscribeBeat = null;
    this.stopVisibilityWatch?.();
    this.stopVisibilityWatch = null;
    this.input?.dispose();
    this.input = null;
    this.editMode?.dispose();
    this.editMode = null;
    this.music?.dispose();
    this.music = null;
    this.musicHud?.dispose();
    this.musicHud = null;
    this.tapHint?.dispose();
    this.tapHint = null;
    this.turnPrompt?.dispose();
    this.turnPrompt = null;
    this.preload?.dispose();
    this.preload = null;
    this.parallax?.dispose();
    this.parallax = null;
    this.intro?.dispose();
    this.intro = null;
    this.beatClock = null;
    this.contactShadows?.dispose();
    this.contactShadows = null;
    this.singerClips?.dispose();
    this.singerClips = null;
    this.mokaClips?.dispose();
    this.mokaClips = null;
    this.snow?.dispose();
    this.snow = null;
    this.backdropExt?.dispose();
    this.backdropExt = null;
    for (const f of this.frames.values()) f.dispose();
    this.frames.clear();
    this.guides?.dispose();
    this.guides = null;
    this.feedback?.dispose();
    this.feedback = null;
    this.tapSparkles?.dispose();
    this.tapSparkles = null;
    if (this.resizeObserver) this.getEngine().onResizeObservable.remove(this.resizeObserver);
    this.resizeObserver = null;
    for (const view of this.views.values()) {
      view.material.diffuseTexture?.dispose();
      view.material.dispose(false, true);
      view.mesh.dispose();
    }
    this.views.clear();
    this.masks.clear();
    this.hitTargets = [];
    this.tapTargets = [];
    this.frameLoader = null;
    this.layout?.dispose();
    this.layout = null;
    this.root?.dispose();
    this.root = null;
    this.disposeSceneHelpers();
    this.camera = null;
    this.lightsOn = false;
    this.tapCount = 0;
    this.lastTap = null;
  }
  getBlockStateSnapshot() {
    return {
      lightsOn: this.lightsOn,
      singing: this.feedback?.singingSnapshot() ?? {},
      tapCount: this.tapCount,
      lastTap: this.lastTap,
      layersLoaded: [...this.views.values()].filter((v) => !!v.material.diffuseTexture).length,
      alphaMasks: this.masks.size,
      editMode: this.editMode?.snapshot() ?? null,
      titleEditing: this.musicHud?.isTitleEditing() ?? false,
      frameOverlay: this.frames.size ? {
        ...Object.fromEntries([...this.frames].map(([id, f]) => [id, f.snapshot()])),
        loads: this.frameLoader?.status() ?? null
      } : null,
      guideLines: this.guides?.snapshot() ?? null,
      tapHint: this.tapHint?.snapshot() ?? null,
      turnPrompt: this.turnPrompt?.snapshot() ?? null,
      preload: this.preload?.snapshot() ?? null,
      backdropExt: this.backdropExt?.snapshot() ?? null,
      singerClips: this.singerClips ? {
        ready: this.singerClips.readyCount(),
        glContext: this.singerClips.contextEvents(),
        people: this.singerClips.snapshot()
      } : null,
      mokaClips: this.mokaClips?.snapshot() ?? null,
      clipUploads: { count: clipUploadStats.uploads, mb: Math.round(clipUploadStats.bytes / 1e5) / 10 },
      marloEllipseShadow: this.contactShadows?.shadowVisible("marlo") ?? null,
      audio: this.music ? {
        running: this.music.song.isRunning(),
        paused: this.music.song.isPaused(),
        context: this.music.song.contextSnapshot(),
        songTime: roundSongTime(this.music.song.getAudibleSongTime()),
        loading: this.music.loading,
        failed: this.music.failed,
        soundsLoaded: this.music.song.loadedCount(),
        muted: this.music.song.isMuted(),
        beatSource: cardEvents.hasExternalClock() ? "music" : "local",
        lastDogSound: this.music.lastDogSound,
        lastTapSample: this.music.lastTapSample,
        finales: this.musicHud?.finaleCount ?? 0
      } : null
    };
  }
  getAgentObservation() {
    if (!this.feedback) return null;
    return buildAgentObservation({
      lightsOn: this.lightsOn,
      editing: this.editMode?.isActive() ?? false,
      singing: this.feedback.singingSnapshot(),
      canvasW: this.canvas.clientWidth,
      canvasH: this.canvas.clientHeight
    });
  }
  getConfigSchema() {
    return {};
  }
  getGameplaySchema() {
    return {};
  }
  getContentSchema() {
    return {};
  }
  getDefaultConfig() {
    return DEFAULT_CONFIG;
  }
  /** Every pin texture load counts toward the preload bar and is retried twice (preloader.ts). */
  loadAssetRefTexture(ref, options) {
    const load = () => super.loadAssetRefTexture(ref, options);
    return this.preload ? this.preload.trackImage(ref?.id, load) : load();
  }
  fitCamera() {
    if (!this.camera) return;
    if (this.layout) applyCameraFraming(this.camera, this.layout.camera());
    else applyCameraFit(this.camera);
  }
  /** Gameplay parameter `editMode` (default off): on shows the edit options, off hides them. */
  editModeParam() {
    const v = this.getConfigProperty("editMode", false);
    return v === true || v === "true";
  }
  turnLightsOn() {
    if (this.lightsOn) return;
    this.lightsOn = true;
    this.parallax?.requestTiltPermission();
    this.beatClock?.start();
    this.preload?.onLightsOn();
    this.music?.usePreloadedAudio();
    cardEvents.emit("lightsOn");
    this.musicHud?.show();
    this.editMode?.setAvailable(true);
  }
  handleTap(def) {
    this.tapCount++;
    this.lastTap = def.id;
    if (isSingerId(def.id)) {
      const on = this.feedback?.toggleSinger(def.id) ?? false;
      cardEvents.emit("toggleSinger", def.id, on);
      if (this.music) this.feedback?.setSinging(def.id, this.music.isSinging(def.id));
    } else if (isOrnamentId(def.id)) {
      this.feedback?.wobbleOrnament(def.id);
      cardEvents.emit("tapOrnament", def.id);
    } else if (def.kind === "dog") {
      cardEvents.emit("tapDog");
      const m = this.music;
      this.mokaClips?.play(
        m?.lastDogSound === "howl" ? "howl" : "bark",
        m?.lastDogHit ?? null,
        m?.song.getAudibleSongTime() ?? null
      );
    } else {
      const prop = tapPropById(def.id);
      if (prop) {
        this.tapSparkles?.burst(prop);
        cardEvents.emit("tapProp", prop.kind, prop.index);
      }
    }
  }
  layerPinsSnapshot(config) {
    return JSON.stringify(
      LAYERS.map((d) => [
        getContentAssetRef(config.assetRefs, d.id),
        d.painted ? getContentAssetRef(config.assetRefs, d.painted.pinId) : null
      ])
    );
  }
  /** The pin and plane rect a layer draws with: its bigger painting when that pin exists. */
  layerSource(def) {
    const big = def.painted ? getContentAssetRef(this.config.assetRefs, def.painted.pinId) : void 0;
    if (def.painted && big) return { pin: big, rect: def.painted.rect };
    return { pin: getContentAssetRef(this.config.assetRefs, def.id), rect: def };
  }
  /** `generation` drops loads a later reload or dispose() superseded. */
  async loadLayerTextures(generation) {
    const roomDef = LAYERS.find((d) => d.id === "room");
    const room = roomDef ? this.layerSource(roomDef) : { pin: void 0, rect: PAINTED_ROOM };
    void this.backdropExt?.load(room.pin, getContentAssetRef(this.config.assetRefs, "garden"), room.rect);
    await Promise.all(
      LAYERS.map(async (def) => {
        const { pin, rect } = this.layerSource(def);
        if (!pin) {
          console.warn('[ChristmasCard] No assetRefs pin "' + def.id + '".');
          return;
        }
        let texture = null;
        try {
          texture = await this.loadAssetRefTexture(pin, { textureFormat: "auto" });
        } catch (err) {
          console.warn('[ChristmasCard] Failed to load layer "' + def.id + '".', err);
          return;
        }
        if (!texture) return;
        const view = this.views.get(def.id);
        if (generation !== this.loadGeneration || !view) {
          texture.dispose();
          return;
        }
        const old = view.material.diffuseTexture;
        if (def.painted) setLayerPlaneRect(view, rect);
        applyLayerTexture(view, texture);
        if (old && old !== texture) old.dispose();
        if (view.mesh.isPickable || OCCLUDER_LAYERS.includes(def.id)) this.loadMask(def, texture, generation);
      })
    );
  }
  loadMask(def, texture, generation) {
    const url = texture.url;
    if (!url) return;
    loadAlphaMask(url, def.width, def.height).then((mask) => {
      if (generation !== this.loadGeneration) return;
      this.masks.set(def.id, mask);
      for (const t of this.tapTargets) if (t.def.id === def.id) t.mask = mask;
    }).catch((err) => {
      console.warn('[ChristmasCard] Alpha mask for "' + def.id + '" unavailable; using its box.', err);
    });
  }
};

export {
  EmptyBlock
};
