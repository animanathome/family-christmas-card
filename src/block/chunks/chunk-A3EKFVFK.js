import {
  getContentAssetRef,
  resolveStorageUrl
} from "./chunk-RUJEQURJ.js";
import {
  FRAME_CORNER_PIN_ID,
  FRAME_EDGE_PIN_ID
} from "./chunk-IRYJY2VW.js";

// ../tmp/vc-bundle-structured-FdDpPB/EmptyBlock/frame-image-loader.ts
function frameOverlayPins(refs, ids = { cornerPin: FRAME_CORNER_PIN_ID, edgePin: FRAME_EDGE_PIN_ID }) {
  return {
    corner: getContentAssetRef(refs, ids.cornerPin),
    edge: getContentAssetRef(refs, ids.edgePin)
  };
}
var IMG_TIMEOUT_MS = 15e3;
function createFrameImageLoader(loadTexture) {
  const statuses = {};
  const load = async (pin) => {
    const st = { state: "loading", errors: [] };
    statuses[pin.id] = st;
    let url = pin.url;
    try {
      url = await resolveStorageUrl(pin.url) || pin.url;
    } catch (err) {
      st.errors.push("resolve: " + describe(err));
    }
    st.url = url.split("?")[0];
    try {
      const img = await loadImageElement(url);
      assertReadable(img);
      return done(st, "img", img, img.naturalWidth, img.naturalHeight);
    } catch (err) {
      st.errors.push("img: " + describe(err));
    }
    if (loadTexture) {
      try {
        const canvas = await textureToCanvas(await loadTexture(pin));
        return done(st, "texture", canvas, canvas.width, canvas.height);
      } catch (err) {
        st.errors.push("texture: " + describe(err));
      }
    }
    st.state = "failed";
    console.warn('[FrameOverlay] could not load "' + pin.id + '".', st.errors);
    return null;
  };
  return { load, status: () => statuses };
}
function done(st, source, image, width, height) {
  st.state = "ok";
  st.source = source;
  st.width = width;
  st.height = height;
  return image;
}
function loadImageElement(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const timer = setTimeout(() => reject(new Error("timeout")), IMG_TIMEOUT_MS);
    img.onload = () => {
      clearTimeout(timer);
      if (img.naturalWidth > 0 && img.naturalHeight > 0) resolve(img);
      else reject(new Error("empty image"));
    };
    img.onerror = () => {
      clearTimeout(timer);
      reject(new Error("load error (CORS or HTTP)"));
    };
    img.src = url;
  });
}
function assertReadable(img) {
  const c = document.createElement("canvas");
  c.width = 1;
  c.height = 1;
  const ctx = c.getContext("2d");
  if (!ctx) return;
  ctx.drawImage(img, 0, 0, 1, 1);
  ctx.getImageData(0, 0, 1, 1);
}
async function textureToCanvas(tex) {
  if (!tex) throw new Error("no texture");
  try {
    const { width, height } = tex.getSize();
    if (!(width > 0 && height > 0)) throw new Error("texture has no size");
    const data = await tex.readPixels();
    if (!data) throw new Error("readPixels returned nothing");
    const src = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    if (src.length < width * height * 4) throw new Error("unexpected pixel format");
    const flip = tex.getInternalTexture()?.invertY ?? true;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no 2d context");
    const out = ctx.createImageData(width, height);
    const row = width * 4;
    for (let y = 0; y < height; y++) {
      const from = (flip ? height - 1 - y : y) * row;
      out.data.set(src.subarray(from, from + row), y * row);
    }
    ctx.putImageData(out, 0, 0);
    return canvas;
  } finally {
    tex.dispose();
  }
}
function describe(err) {
  return err instanceof Error ? err.message : String(err);
}

export {
  frameOverlayPins,
  createFrameImageLoader
};
