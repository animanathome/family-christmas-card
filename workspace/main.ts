import { EmptyBlock } from './EmptyBlock/empty-block'
import { startAuthoredBlockRuntime } from '@/lib/interactive-store/iframe-runtime-bootstrap'

export async function start(ctx: {
  canvas: HTMLCanvasElement
  config: unknown
  handednessGameType?: string
}): Promise<() => void> {
  const handle = await startAuthoredBlockRuntime({
    BlockClass: EmptyBlock,
    canvas: ctx.canvas,
    config: ctx.config,
  })
  return () => handle.dispose()
}

export async function bootBlockPreview(): Promise<() => void> {
  const canvas = document.getElementById('c') as HTMLCanvasElement | null
  const metaEl = document.getElementById('workspace-meta')
  const configEl = document.getElementById('workspace-config')
  if (!canvas || !configEl) {
    throw new Error('Workspace preview shell missing canvas or config elements')
  }
  const meta = JSON.parse(metaEl?.textContent ?? '{}') as { gameType?: string }
  const config = JSON.parse(configEl.textContent ?? 'null')
  return start({
    canvas,
    config,
    handednessGameType: meta.gameType,
  })
}

if (typeof document !== 'undefined') {
  void bootBlockPreview().catch((err) => {
    console.error('[workspace preview boot failed]', err instanceof Error ? err.message : err)
    if (window.parent !== window) {
      window.parent.postMessage(
        {
          channel: 'vibecraftos-workspace-bridge',
          type: 'runtime:boot-error',
          message: err instanceof Error ? err.message : String(err),
        },
        '*'
      )
    }
  })
}
