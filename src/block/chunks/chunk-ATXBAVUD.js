// ../tmp/vc-bundle-structured-FdDpPB/EmptyBlock/pause-on-hidden.ts
function pauseWhileHidden(isPaused, setPaused) {
  if (typeof document === "undefined") return () => {
  };
  let pausedByHide = false;
  const onChange = () => {
    if (document.hidden) {
      if (!isPaused()) {
        pausedByHide = true;
        setPaused(true);
      }
    } else if (pausedByHide) {
      pausedByHide = false;
      if (isPaused()) setPaused(false);
    }
  };
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

export {
  pauseWhileHidden
};
