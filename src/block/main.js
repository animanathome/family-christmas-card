import {
  EmptyBlock
} from "./chunks/chunk-Z5QCPKYD.js";
import "./chunks/chunk-VYJY7Z6N.js";
import "./chunks/chunk-A7FEIUN4.js";
import "./chunks/chunk-IG7DGY4M.js";
import "./chunks/chunk-CY7RIR3H.js";
import "./chunks/chunk-3LXXEY62.js";
import "./chunks/chunk-WNKRFU73.js";
import "./chunks/chunk-WCX6GGQW.js";
import "./chunks/chunk-LFR3TOMG.js";
import "./chunks/chunk-CNSGOYFS.js";
import "./chunks/chunk-TFXRTQL2.js";
import "./chunks/chunk-FVJMYWS3.js";
import "./chunks/chunk-VJHZ3GAS.js";
import "./chunks/chunk-XXKXCKUS.js";
import "./chunks/chunk-YBKDFJ4Z.js";
import "./chunks/chunk-XUO7YSLC.js";
import "./chunks/chunk-XXSZPLQN.js";
import "./chunks/chunk-QVE4YHM6.js";
import "./chunks/chunk-UXBW4QKW.js";
import "./chunks/chunk-4LOMEUXI.js";
import "./chunks/chunk-ZAUO3TEB.js";
import "./chunks/chunk-HBRJA6RS.js";
import "./chunks/chunk-WSXUN2AQ.js";
import "./chunks/chunk-CAAK23KI.js";
import "./chunks/chunk-ATXBAVUD.js";
import "./chunks/chunk-UX4QGHN2.js";
import "./chunks/chunk-A3EKFVFK.js";
import {
  isOwnStorageUrl,
  isStoragePath,
  resolveStorageUrl
} from "./chunks/chunk-RUJEQURJ.js";
import "./chunks/chunk-GA4H5JZJ.js";
import "./chunks/chunk-WY2WW7VQ.js";
import "./chunks/chunk-QSA2YEYO.js";
import "./chunks/chunk-AIVPN55H.js";
import "./chunks/chunk-K76L6IR6.js";
import "./chunks/chunk-ZWN4NVS2.js";
import "./chunks/chunk-GYEOZLCB.js";
import "./chunks/chunk-NDENGN6H.js";
import "./chunks/chunk-6HGZV4TZ.js";
import "./chunks/chunk-QFPUYCOO.js";
import "./chunks/chunk-XDA4F7SI.js";
import "./chunks/chunk-DNQR7FLI.js";
import "./chunks/chunk-EZWV3BYD.js";
import "./chunks/chunk-K2ENIMZ6.js";
import "./chunks/chunk-RJTW5UZS.js";
import "./chunks/chunk-FRXIQ56O.js";
import "./chunks/chunk-J3XKWDRP.js";
import "./chunks/chunk-IRYJY2VW.js";
import "./chunks/chunk-IEEDNM6X.js";
import "./chunks/chunk-SRPLCVXH.js";
import "./chunks/chunk-65ZKYRCQ.js";
import "./chunks/chunk-M6SCGCMF.js";
import "./chunks/chunk-CCTL5RDT.js";
import "./chunks/chunk-SLAU4R4Y.js";
import "./chunks/chunk-ZOAACUYC.js";
import "./chunks/chunk-DBLL2X5H.js";

// lib/engine/babylon/runtime/bootstrap-playback.ts
import * as BABYLON from "@babylonjs/core";
import "@babylonjs/loaders";

// lib/engine/babylon/apply-gltf-scene-handedness.ts
var GAME_TYPES_USING_LEFT_HANDED_SCENE = /* @__PURE__ */ new Set([
  "adventure-control",
  "sticker-sheet",
  "sticker-scene",
  "tap-to-complete",
  /** DD-401 layout (farmer L, crates R, toolbar L) is tuned for Babylon LH + glTF loader Z flip. */
  "farmer-fizz",
  "video-player",
  "cookie-slide"
]);
function shouldUseRightHandedSceneForGameType(gameType) {
  return !GAME_TYPES_USING_LEFT_HANDED_SCENE.has(gameType);
}
function configureSceneHandednessForGameType(scene, gameType) {
  scene.useRightHandedSystem = shouldUseRightHandedSceneForGameType(gameType);
}

// lib/engine/babylon/configure-ktx2-decoder.ts
import { KhronosTextureContainer2 } from "@babylonjs/core/Misc/khronosTextureContainer2.js";
var KTX2_PUBLIC_BASE = "/ktx2";
var KTX2_PLAYGROUND_BASE = "./Build/ktx2";
var configured = false;
function absolutizeAgainstDocument(basePath) {
  if (typeof location === "undefined" || !location.href) return basePath;
  try {
    return new URL(basePath, location.href).href;
  } catch {
    return basePath;
  }
}
function withHostQuery(url) {
  if (typeof location === "undefined") return url;
  const query = location.search;
  if (!query || url.includes("?") || !/^https?:/i.test(url)) return url;
  return `${url}${query}`;
}
function resolveKtx2DecoderBasePath() {
  if (typeof window !== "undefined" && window.__vcPlaygroundAssets != null) {
    return absolutizeAgainstDocument(KTX2_PLAYGROUND_BASE);
  }
  return KTX2_PUBLIC_BASE;
}
function configureKtx2Decoder(basePath = resolveKtx2DecoderBasePath()) {
  if (configured) return;
  const base = basePath.replace(/\/$/, "") || KTX2_PUBLIC_BASE;
  const decoderUrl = (file) => withHostQuery(`${base}/${file}`);
  KhronosTextureContainer2.URLConfig = {
    jsDecoderModule: decoderUrl("babylon.ktx2Decoder.js"),
    wasmUASTCToASTC: decoderUrl("uastc_astc.wasm"),
    wasmUASTCToBC7: decoderUrl("uastc_bc7.wasm"),
    wasmUASTCToRGBA_UNORM: decoderUrl("uastc_rgba8_unorm_v2.wasm"),
    wasmUASTCToRGBA_SRGB: decoderUrl("uastc_rgba8_srgb_v2.wasm"),
    wasmUASTCToR8_UNORM: decoderUrl("uastc_r8_unorm.wasm"),
    wasmUASTCToRG8_UNORM: decoderUrl("uastc_rg8_unorm.wasm"),
    jsMSCTranscoder: decoderUrl("msc_basis_transcoder.js"),
    wasmMSCTranscoder: decoderUrl("msc_basis_transcoder.wasm"),
    wasmZSTDDecoder: decoderUrl("zstddec.wasm")
  };
  configured = true;
}

// lib/engine/babylon/configure-meshopt-decoder.ts
import { MeshoptCompression } from "@babylonjs/core/Meshes/Compression/meshoptCompression.js";

// lib/engine/core/meshopt-decoder.ts
async function decodeMeshoptGltfBuffer(count, stride, source, mode, filter) {
  const { MeshoptDecoder } = await import("./chunks/meshopt_decoder-GNUXKL42.js");
  return MeshoptDecoder.decodeGltfBufferAsync(count, stride, source, mode, filter);
}

// lib/engine/babylon/configure-meshopt-decoder.ts
var kitMeshoptCodec = {
  decodeGltfBufferAsync: (source, count, stride, mode, filter) => decodeMeshoptGltfBuffer(count, stride, source, mode, filter),
  dispose: () => {
  }
};
function configureMeshoptDecoder() {
  Object.defineProperty(MeshoptCompression, "Default", {
    configurable: true,
    get: () => kitMeshoptCodec
  });
}

// lib/engine/runtime/resolve-config-urls.ts
async function resolveConfigUrls(cfg) {
  if (typeof cfg === "string") {
    if (isStoragePath(cfg) || isOwnStorageUrl(cfg)) {
      try {
        return await resolveStorageUrl(cfg);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.warn(
          `[resolveConfigUrls] Skipped inaccessible asset "${cfg}", keeping original value: ${message}`
        );
        return cfg;
      }
    }
    return cfg;
  }
  if (Array.isArray(cfg)) {
    return Promise.all(cfg.map(resolveConfigUrls));
  }
  if (cfg !== null && typeof cfg === "object") {
    const result = {};
    await Promise.all(
      Object.entries(cfg).map(async ([k, v]) => {
        result[k] = await resolveConfigUrls(v);
      })
    );
    return result;
  }
  return cfg;
}

// lib/engine/runtime/resize-engine-to-display-box.ts
function resizeEngineToDisplayBox(engine, layoutBox) {
  const rect = layoutBox.getBoundingClientRect();
  const cssW = Math.max(1, Math.round(rect.width));
  const cssH = Math.max(1, Math.round(rect.height));
  const hwsl = engine.getHardwareScalingLevel();
  engine.setSize(cssW / hwsl, cssH / hwsl, true);
}

// lib/engine/runtime/iframe-storage-image-src.ts
var INSTALLED_FLAG = "__vcStorageImageSrcHookInstalled";
function imageUrlNeedsCrossOrigin(url, baseHref = locationHref()) {
  if (!url || !baseHref) return false;
  try {
    return new URL(url, baseHref).origin !== new URL(baseHref).origin;
  } catch {
    return false;
  }
}
function applyCrossOriginForReadableCanvas(img, url, baseHref = locationHref()) {
  if (imageUrlNeedsCrossOrigin(url, baseHref)) {
    img.crossOrigin = "anonymous";
  }
}
function locationHref() {
  return typeof location !== "undefined" ? location.href : "";
}
async function assignImageSrc(img, url, apply) {
  let next = url;
  if (isStoragePath(url) || isOwnStorageUrl(url)) {
    try {
      next = await resolveStorageUrl(url);
    } catch {
      next = url;
    }
  }
  applyCrossOriginForReadableCanvas(img, next);
  apply(next);
}
function installIframeStorageImageSrcHook() {
  if (typeof window === "undefined" || typeof HTMLImageElement === "undefined") return;
  const hooked = window;
  if (hooked[INSTALLED_FLAG]) return;
  hooked[INSTALLED_FLAG] = true;
  const proto = HTMLImageElement.prototype;
  const srcDesc = Object.getOwnPropertyDescriptor(proto, "src");
  if (srcDesc?.get && srcDesc.set) {
    Object.defineProperty(proto, "src", {
      configurable: true,
      enumerable: srcDesc.enumerable ?? true,
      get() {
        return srcDesc.get.call(this);
      },
      set(value) {
        void assignImageSrc(this, String(value ?? ""), (resolved) => {
          srcDesc.set.call(this, resolved);
        });
      }
    });
  }
  const originalSetAttribute = proto.setAttribute;
  proto.setAttribute = function setAttributeHook(name, value) {
    if (String(name).toLowerCase() === "src") {
      void assignImageSrc(this, String(value ?? ""), (resolved) => {
        originalSetAttribute.call(this, name, resolved);
      });
      return;
    }
    originalSetAttribute.call(this, name, value);
  };
}

// lib/engine/runtime/playground-device-play.ts
var DEVICE_PLAY_FLAG = "__vcDevicePlay";
var DEVICE_PLAY_HANDLES = "__vcDevicePlayHandles";
function devicePlayRequested(win) {
  if (!win || typeof win !== "object") return false;
  try {
    return win[DEVICE_PLAY_FLAG] === true;
  } catch {
    return false;
  }
}

// lib/engine/babylon/runtime/bootstrap-playback.ts
function createDevicePlayHandles(game, scene) {
  return {
    game,
    scene,
    projectMeshToCanvas: (mesh) => {
      if (typeof mesh.getAbsolutePosition !== "function") return null;
      const camera = scene.activeCamera;
      if (!camera) return null;
      const engine = scene.getEngine();
      const projected = BABYLON.Vector3.Project(
        mesh.getAbsolutePosition(),
        BABYLON.Matrix.Identity(),
        scene.getTransformMatrix(),
        camera.viewport.toGlobal(engine.getRenderWidth(), engine.getRenderHeight())
      );
      if (!Number.isFinite(projected.x) || !Number.isFinite(projected.y) || projected.z < 0 || projected.z > 1) {
        return null;
      }
      return { x: projected.x, y: projected.y };
    }
  };
}
async function startAuthoredBlockRuntime(ctx) {
  let disposed = false;
  let resizeObserver = null;
  let onWindowResize = null;
  let engine = null;
  let scene = null;
  let game = null;
  const onPlaygroundHostLifecycle = (event) => {
    const type = event.detail?.type;
    const activeGame = game;
    if (!activeGame) return;
    try {
      if (type === "pause") {
        activeGame.setPaused(true);
      } else if (type === "resume") {
        const hostState = window.__vcPlaygroundHostState;
        if (!hostState?.dismissed) activeGame.setPaused(false);
      } else if (type === "dismiss") {
        activeGame.setPaused(true);
        activeGame.releaseMediaSources();
        cleanup();
      }
    } catch {
      if (type === "dismiss") cleanup();
    }
  };
  const publishBlockBootError = (error) => {
    const message = error instanceof Error ? error.message : String(error);
    window.__vcBlockError = message || "Block boot failed";
    window.dispatchEvent(new CustomEvent("vc:block-error", { detail: { message } }));
  };
  const cleanup = () => {
    if (disposed) return;
    disposed = true;
    resizeObserver?.disconnect();
    if (onWindowResize) {
      window.removeEventListener("resize", onWindowResize);
    }
    window.removeEventListener("vc:playground-host-lifecycle", onPlaygroundHostLifecycle);
    delete window[DEVICE_PLAY_HANDLES];
    try {
      game?.dispose();
    } catch {
    }
    if (scene && !scene.isDisposed) scene.dispose();
    engine?.dispose();
  };
  try {
    window.addEventListener("vc:playground-host-lifecycle", onPlaygroundHostLifecycle);
    const playgroundHostState = window.__vcPlaygroundHostState;
    if (playgroundHostState?.dismissed) {
      cleanup();
      return { dispose: cleanup };
    }
    installIframeStorageImageSrcHook();
    configureKtx2Decoder();
    configureMeshoptDecoder();
    engine = new BABYLON.Engine(ctx.canvas, true, {
      preserveDrawingBuffer: true,
      stencil: true
    });
    scene = new BABYLON.Scene(engine);
    configureSceneHandednessForGameType(scene, ctx.handednessGameType ?? "projectile-shooter");
    scene.clearColor = BABYLON.Color4.FromHexString("#1a1a2eFF");
    game = new ctx.BlockClass(scene, ctx.canvas);
    const activeEngine = engine;
    const activeScene = scene;
    const activeGame = game;
    activeGame.seedPausedState(Boolean(playgroundHostState?.paused));
    const runtimeConfig = await resolveConfigUrls(ctx.config ?? activeGame.getDefaultConfig());
    if (disposed) return { dispose: cleanup };
    activeGame.noteRuntimeConfig(runtimeConfig);
    let booted = false;
    const dispatchBlockReady = () => {
      if (!booted) return;
      window.__vcBlockReady = true;
      window.dispatchEvent(new CustomEvent("vc:block-ready", { detail: { at: performance.now() } }));
    };
    activeGame.onSceneAssetsLoadingChange = (loading) => {
      if (!loading) dispatchBlockReady();
    };
    const dispatchPlaygroundProgress = (detail) => {
      window.dispatchEvent(new CustomEvent("vc:playground-progress", { detail }));
    };
    activeGame.onProgressCheckpointComplete = (checkpoint) => {
      dispatchPlaygroundProgress({ type: "checkpoint", checkpoint });
    };
    activeGame.onBlockComplete = () => {
      dispatchPlaygroundProgress({ type: "complete" });
    };
    activeGame.onLevelPlayActiveChange = (active) => {
      window.dispatchEvent(new CustomEvent("vc:level-play-active", { detail: { active } }));
    };
    activeGame.playerSavePort = window.__vcPlayerSave ?? null;
    await activeGame.initialize(runtimeConfig);
    if (disposed) return { dispose: cleanup };
    if (!activeGame.getPaused()) {
      activeGame.startRuntime();
    }
    booted = true;
    if (devicePlayRequested(window)) {
      ;
      window[DEVICE_PLAY_HANDLES] = createDevicePlayHandles(
        activeGame,
        activeScene
      );
    }
    if (activeGame.getPendingSceneAssetLoadCount() === 0) {
      dispatchBlockReady();
    }
    activeEngine.runRenderLoop(() => {
      if (!activeScene.isDisposed) {
        activeScene.render();
        if (!activeGame.getPaused()) {
          activeGame.update(activeEngine.getDeltaTime() / 1e3);
        }
      }
    });
    const layoutBox = document.documentElement;
    const applyViewportResize = () => {
      activeEngine.resize();
      resizeEngineToDisplayBox(activeEngine, layoutBox);
    };
    onWindowResize = () => applyViewportResize();
    window.addEventListener("resize", onWindowResize);
    resizeObserver = new ResizeObserver(applyViewportResize);
    resizeObserver.observe(layoutBox);
    applyViewportResize();
    return {
      dispose: () => {
        cleanup();
      }
    };
  } catch (error) {
    publishBlockBootError(error);
    cleanup();
    throw error;
  }
}

// ../tmp/vc-bundle-structured-FdDpPB/main.ts
async function start(ctx) {
  const handle = await startAuthoredBlockRuntime({
    BlockClass: EmptyBlock,
    canvas: ctx.canvas,
    config: ctx.config
  });
  return () => handle.dispose();
}
async function bootBlockPreview() {
  const canvas = document.getElementById("c");
  const metaEl = document.getElementById("workspace-meta");
  const configEl = document.getElementById("workspace-config");
  if (!canvas || !configEl) {
    throw new Error("Workspace preview shell missing canvas or config elements");
  }
  const meta = JSON.parse(metaEl?.textContent ?? "{}");
  const config = JSON.parse(configEl.textContent ?? "null");
  return start({
    canvas,
    config,
    handednessGameType: meta.gameType
  });
}
if (typeof document !== "undefined") {
  void bootBlockPreview().catch((err) => {
    console.error("[workspace preview boot failed]", err instanceof Error ? err.message : err);
    if (window.parent !== window) {
      window.parent.postMessage(
        {
          channel: "vibecraftos-workspace-bridge",
          type: "runtime:boot-error",
          message: err instanceof Error ? err.message : String(err)
        },
        "*"
      );
    }
  });
}
export {
  bootBlockPreview,
  start
};
