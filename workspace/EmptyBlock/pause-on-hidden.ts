/**
 * Pause the Block while the tab is hidden; resume on return only if it was playing when hidden.
 * Returns a dispose function.
 */
export function pauseWhileHidden(isPaused: () => boolean, setPaused: (paused: boolean) => void): () => void {
  if (typeof document === 'undefined') return () => {}
  let pausedByHide = false
  const onChange = (): void => {
    if (document.hidden) {
      if (!isPaused()) {
        pausedByHide = true
        setPaused(true)
      }
    } else if (pausedByHide) {
      pausedByHide = false
      if (isPaused()) setPaused(false)
    }
  }
  document.addEventListener('visibilitychange', onChange)
  return () => document.removeEventListener('visibilitychange', onChange)
}
