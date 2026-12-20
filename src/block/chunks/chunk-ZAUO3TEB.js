// ../tmp/vc-bundle-structured-FdDpPB/src/audio/audio-unlock.ts
var UNLOCK_GESTURE_EVENTS = ["touchend", "pointerup", "mouseup", "click", "keydown"];
function installGestureUnlock(target, host = defaultWindow()) {
  if (!host) return () => {
  };
  const handler = (ev) => {
    target.resumeOnGesture(ev.isTrusted);
    playSilentMediaElement(host);
  };
  for (const type of UNLOCK_GESTURE_EVENTS) host.addEventListener(type, handler, { capture: true, passive: true });
  return () => {
    for (const type of UNLOCK_GESTURE_EVENTS) host.removeEventListener(type, handler, { capture: true });
  };
}
var playedHosts = /* @__PURE__ */ new WeakSet();
function silentWavUri() {
  const samples = 80;
  const bytes = new Uint8Array(44 + samples * 2);
  const view = new DataView(bytes.buffer);
  const tag = (offset, text) => {
    for (let i = 0; i < text.length; i++) bytes[offset + i] = text.charCodeAt(i);
  };
  tag(0, "RIFF");
  view.setUint32(4, 36 + samples * 2, true);
  tag(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 8e3, true);
  view.setUint32(28, 16e3, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  tag(36, "data");
  view.setUint32(40, samples * 2, true);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return "data:audio/wav;base64," + btoa(bin);
}
function playSilentMediaElement(host = defaultWindow()) {
  if (!host || playedHosts.has(host) || typeof host.Audio !== "function") return;
  try {
    const el = new host.Audio(silentWavUri());
    el.volume = 0.01;
    const p = el.play();
    if (p && typeof p.then === "function") {
      p.then(() => playedHosts.add(host), () => void 0);
    } else {
      playedHosts.add(host);
    }
  } catch {
  }
}
function useAudioSessionPlayback(nav = defaultNavigator()) {
  const session = nav?.audioSession;
  if (!session) return null;
  try {
    session.type = "playback";
    return session.type;
  } catch {
    return null;
  }
}
function defaultWindow() {
  return typeof window === "undefined" ? void 0 : window;
}
function defaultNavigator() {
  return typeof navigator === "undefined" ? void 0 : navigator;
}

export {
  UNLOCK_GESTURE_EVENTS,
  installGestureUnlock,
  playSilentMediaElement,
  useAudioSessionPlayback
};
