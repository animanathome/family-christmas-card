import * as BABYLON from '@babylonjs/core'

import { BaseBlock, type BlockMetadata } from '@/components/engine/blocks/base-block'
import {
  getContentAssetRef,
  type ContentAssetRef,
} from '@/lib/interactive-store/content-asset-refs'

import type { AgentObservation } from '@/lib/engine/blocks/agent-playbook'

import { buildAgentObservation } from './agent-observation'
import { BackdropExtension } from './backdrop-extension'
import { LocalBeatClock } from './beat-clock'
import { cardEvents, type OrnamentId, type SingerId } from './card-events'
import { applyCameraFraming } from './camera-framing'
import { CardLayout } from './card-layout'
import { clipUploadStats } from './clip-frame-upload'
import { EditMode, LAYOUT_SAVE_KEY } from './edit-mode'
import { CardFeedback } from './feedback'
import { createFrameImageLoader, frameOverlayPins } from './frame-image-loader'
import { GuideLinesOverlay } from './guide-lines'
import { FRAME_DEFAULT_VISIBLE, FRAME_STYLES, FrameOverlay, type FrameId } from './frame-overlay'
import { loadAlphaMask, type AlphaMask, type HitTarget } from './hit-test'
import { CardInput } from './input'
import { IntroOverlay } from './intro'
import { CardMusic } from './music-bridge'
import { MusicHud } from './music-hud'
import { ParallaxController } from './parallax'
import { pauseWhileHidden } from './pause-on-hidden'
import { Preloader } from './preloader'
import { SingerClips } from './singer-clips'
import { MokaClips } from './moka-clips'
import { GardenSnow } from './snow'
import { ContactShadows } from './contact-shadow'
import { OCCLUDER_LAYERS, tapPropById, withTapProps } from './tap-props'
import { TapSparkles } from './tap-sparkles'
import { TapHint } from './tap-hint'
import { TurnPhonePrompt } from './turn-phone-prompt'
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
  setLayerPlaneRect,
  type LayerDef,
  type LayerView,
  type SceneRect,
} from './scene-layout'

type CardConfig = {
  assetRefs?: ContentAssetRef[]
}

const DEFAULT_CONFIG: CardConfig = {
  assetRefs: [],
}

/** content.json `layout`: baked edit-mode layout { [element]: { x, y, scale } } (saved edits win). */
function contentLayout(raw: unknown): unknown {
  return raw && typeof raw === 'object' ? (raw as Record<string, unknown>).layout : undefined
}

function roundSongTime(t: number | null): number | null {
  return t === null ? null : Math.round(t * 1000) / 1000
}

/** Family Christmas Card: layered 2D scene, parallax, intro and tap feedback. Audio lives elsewhere. */
export class EmptyBlock extends BaseBlock<CardConfig> {
  private config: CardConfig = DEFAULT_CONFIG
  private camera: BABYLON.FreeCamera | null = null
  private root: BABYLON.TransformNode | null = null
  private layout: CardLayout | null = null
  private editMode: EditMode | null = null
  private layoutJson = '{}'
  /** A layout bake is waiting for the editor bridge (onContentChanged is wired after initialize). */
  private layoutPublishPending = false
  private views = new Map<string, LayerView>()
  private masks = new Map<string, AlphaMask>()
  private hitTargets: HitTarget[] = []
  private tapTargets: HitTarget[] = []
  private tapSparkles: TapSparkles | null = null
  private feedback: CardFeedback | null = null
  private contactShadows: ContactShadows | null = null
  private singerClips: SingerClips | null = null
  private mokaClips: MokaClips | null = null
  private snow: GardenSnow | null = null
  private backdropExt: BackdropExtension | null = null
  /** One overlay per frame style (holly, gold); each has its own visibility in the layout. */
  private frames = new Map<FrameId, FrameOverlay>()
  private guides: GuideLinesOverlay | null = null
  private frameLoader: ReturnType<typeof createFrameImageLoader> | null = null
  private parallax: ParallaxController | null = null
  private input: CardInput | null = null
  private intro: IntroOverlay | null = null
  private beatClock: LocalBeatClock | null = null
  private music: CardMusic | null = null
  private musicHud: MusicHud | null = null
  private tapHint: TapHint | null = null
  private turnPrompt: TurnPhonePrompt | null = null
  /** Black start screen that loads every file first (preloader.ts). */
  private preload: Preloader | null = null
  private unsubscribeBeat: (() => void) | null = null
  private stopVisibilityWatch: (() => void) | null = null
  private resizeObserver: BABYLON.Observer<BABYLON.AbstractEngine> | null = null
  private loadGeneration = 0
  private initialized = false
  private lightsOn = false
  private tapCount = 0
  private lastTap: string | null = null

  getMetadata(): BlockMetadata {
    return {
      id: 'family-christmas-card',
      name: 'Family Christmas Card',
      description:
        'Layered 2D Christmas card: tap the family to sing, ornaments to wobble, Moka to bark.',
    }
  }

  async initialize(config: unknown): Promise<void> {
    // A host restart (editor reset) re-runs initialize on the same instance without dispose():
    // tear the previous card down first so nothing is left twice in the scene.
    if (this.initialized) this.teardown()
    this.initialized = true
    this.config = this.normalizeConfig(config) as CardConfig
    const c = LETTERBOX_COLOR
    this.scene.clearColor = new BABYLON.Color4(c.r, c.g, c.b, 1)

    this.camera = createCardCamera(this.scene)
    this.initSceneHelpers(this.camera, BABYLON.Vector3.Zero())
    this.scene.activeCamera = this.camera
    applyCameraFit(this.camera)
    this.resizeObserver = this.getEngine().onResizeObservable.add(() => this.fitCamera()) as BABYLON.Observer<BABYLON.AbstractEngine>

    this.root = new BABYLON.TransformNode('cardRoot', this.scene)
    this.root.scaling.set(SCENE_OVERSCALE, SCENE_OVERSCALE, 1)
    const layout = new CardLayout(this.scene, this.root)
    this.layout = layout
    // The default framing fits a rect into this view's shape (camera-framing.ts defaultFraming).
    layout.viewSize = () => {
      const engine = this.getEngine()
      return {
        w: this.canvas.clientWidth || engine.getRenderWidth(),
        h: this.canvas.clientHeight || engine.getRenderHeight(),
      }
    }
    // Layout camera framing (edit mode / content.json / saved) drives the card camera.
    layout.onCameraChange = () => this.fitCamera()
    this.layoutJson = JSON.stringify(contentLayout(config) ?? this.getConfigProperty('layout') ?? {})
    layout.setContentOverrides(JSON.parse(this.layoutJson))
    LAYERS.forEach((def, i) =>
      this.views.set(def.id, createLayerView(this.scene, def, i, layout.parentFor(def.id) ?? this.root!))
    )
    this.hitTargets = [...LAYERS]
      .reverse()
      .filter((d) => d.kind === 'singer' || d.kind === 'ornament' || d.kind === 'dog')
      .map((def) => ({
        def,
        offsetX: 0,
        offsetY: 0,
        mask: null,
        generous: def.kind !== 'singer',
        frame: layout.frameForLayer(def.id),
      }))
    // Play taps also reach presents, baubles and window panes; edit mode keeps picking layers only.
    this.tapTargets = withTapProps(this.hitTargets, (id) => layout.frameForLayer(id))

    this.feedback = new CardFeedback(this.scene, this.root, this.views)
    this.tapSparkles = new TapSparkles(this.scene, this.views)
    this.contactShadows = new ContactShadows(this.scene, this.views)
    this.preload = new Preloader({
      scene: this.scene,
      camera: () => this.camera,
      assetRefs: this.config.assetRefs,
      imagePins: [
        ...LAYERS.map((d) => this.layerSource(d).pin),
        ...FRAME_STYLES.flatMap((s) => Object.values(frameOverlayPins(this.config.assetRefs, s))),
      ],
      song: () => this.music?.song ?? null,
    })
    this.singerClips = new SingerClips(this.scene, this.views)
    this.mokaClips = new MokaClips(this.scene, this.views.get('moka'))
    this.singerClips.load(this.config.assetRefs, this.preload.video)
    this.mokaClips.load(this.config.assetRefs, this.preload.video)
    const garden = this.views.get('garden')
    if (garden) this.snow = new GardenSnow(this.scene, garden)
    // Own loader so the room/garden reads don't show up in the frame overlay's load status.
    this.backdropExt = new BackdropExtension(
      this.scene,
      this.root,
      this.preload.wrapImageLoader(
        createFrameImageLoader((pin) => this.loadAssetRefTexture(pin, { textureFormat: 'png' })).load
      )
    )
    this.frameLoader = createFrameImageLoader((pin) => this.loadAssetRefTexture(pin, { textureFormat: 'png' }))
    for (const style of FRAME_STYLES) {
      const overlay = new FrameOverlay(
        this.scene,
        () => this.camera,
        () => this.layout?.frameVisible(style.id) ?? FRAME_DEFAULT_VISIBLE[style.id],
        this.preload.wrapImageLoader(this.frameLoader.load),
        { art: style.art, name: style.id, alphaIndex: style.alphaIndex }
      )
      this.frames.set(style.id, overlay)
      void overlay.setPins(frameOverlayPins(this.config.assetRefs, style))
    }
    // Edit-mode guide lines (Grid toggle / G): under the frames, never in play mode.
    this.guides = new GuideLinesOverlay(
      this.scene,
      () => this.camera,
      () => (this.editMode?.isActive() ?? false) && (this.layout?.guidesVisible() ?? true)
    )
    this.parallax = new ParallaxController(this.scene, this.canvas)
    this.beatClock = new LocalBeatClock(cardEvents)
    this.unsubscribeBeat = cardEvents.subscribeBeat((beat) => this.feedback?.onBeat(beat))
    this.music = new CardMusic(cardEvents, this.config.assetRefs, () => this.musicHud?.playFinale())
    this.intro = new IntroOverlay(
      this.scene,
      () => this.turnLightsOn(),
      () => this.isPaused || !(this.preload?.lightsAllowed() ?? true) || !!this.turnPrompt?.isShowing()
    )
    this.musicHud = new MusicHud(
      this.scene,
      () => (this.isPaused ? this.music?.song.isMuted() : this.music?.song.toggleMute()) ?? false,
      () => {
        if (!this.isPaused) this.music?.song.resetMeter()
      },
      layout.nodes.get('title') ?? null
    )
    this.input = new CardInput(
      this.scene,
      this.canvas,
      () => this.tapTargets,
      () => this.lightsOn && !this.isPaused && !this.editMode?.isActive() && !this.turnPrompt?.isShowing(),
      (def) => this.handleTap(def),
      (w, h) => layout.sceneFit(w, h)
    )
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
      onActiveChange: (active) => this.musicHud?.setTitleEditing(active),
    })
    this.tapHint = new TapHint({
      scene: this.scene,
      canvas: this.canvas,
      getTargets: () => this.hitTargets,
      getFit: (w, h) => layout.sceneFit(w, h),
      lightsOn: () => this.lightsOn,
      editing: () => this.editMode?.isActive() ?? false,
      paused: () => this.isPaused,
      singing: () => Object.entries(this.feedback?.singingSnapshot() ?? {}).filter(([, on]) => on).map(([id]) => id),
    })
    // Last GUI layer, so its veil draws over every other one (the frame and the black preload screen).
    this.turnPrompt = new TurnPhonePrompt(this.scene)
    // Saved edits (localStorage in preview, host save on Playground) win over content.json.
    void this.readPlayerSave(LAYOUT_SAVE_KEY).then((json) => {
      if (!json || this._isDisposed) return
      try {
        this.layout?.setSavedOverrides(JSON.parse(json))
        // Edits saved in this browser before they were baked into content.json: bake them now
        // (waits in update() until the editor bridge is attached, after initialize).
        this.publishLayout()
      } catch {
        console.warn('[ChristmasCard] Ignoring an unreadable saved layout.')
      }
    })
    this.stopVisibilityWatch?.()
    this.stopVisibilityWatch = pauseWhileHidden(
      () => this.isPaused,
      (paused) => this.setPaused(paused)
    )

    // Not awaited: the render loop starts now so the black preload screen shows its bar meanwhile.
    void this.loadLayerTextures(++this.loadGeneration)
  }

  start(): void {}

  /** Host pause (editor play/pause, Playground lifecycle) or tab hidden. update() also stops. */
  pause(): void {
    this.music?.pause()
    this.singerClips?.setPaused(true)
    this.mokaClips?.setPaused(true)
  }

  resume(): void {
    this.music?.resume()
    this.singerClips?.setPaused(false)
    this.mokaClips?.setPaused(false)
  }

  update(deltaTime: number): void {
    const dt = Math.min(0.1, Math.max(0, deltaTime))
    if (this.layoutPublishPending) this.publishLayout()
    this.intro?.update(dt)
    if (this.lightsOn) this.beatClock?.update(dt)
    // layout.parallax (edit-mode slider) scales every layer's shift through the controller.
    if (this.layout) this.parallax?.setStrength(this.layout.parallax())
    const vec = this.parallax?.update(dt) ?? { x: 0, y: 0 }
    this.feedback?.update(dt, vec)
    // Black preload screen: nothing is drawn, so snow stands still and ready clips stop decoding.
    const black = this.preload?.isBlack() ?? false
    if (!black) this.snow?.update(dt)
    this.singerClips?.setHeld(black)
    this.mokaClips?.setHeld(black)
    if (this.music) {
      const song = this.music.song
      const songTime = song.getAudibleSongTime()
      const isSinging = (id: SingerId): boolean => song.isSinging(id)
      this.singerClips?.update(dt, songTime, isSinging)
      this.mokaClips?.update(dt, songTime)
    }
    const clips = this.singerClips
    this.contactShadows?.sync((id) => clips?.isShowing(id) ?? false)
    if (this.music) {
      this.musicHud?.update(dt, {
        loading: this.music.loading,
        progress: this.music.progress,
        failed: this.music.failed,
      })
    }
    if (this.feedback) {
      this.tapSparkles?.update(dt, this.feedback.offsets)
      for (const t of this.tapTargets) {
        const off = this.feedback.offsets.get(t.layerId ?? t.def.id)
        t.offsetX = off?.x ?? 0
        t.offsetY = off?.y ?? 0
      }
    }
  }

  updateConfig(config: unknown): void {
    const prev = this.layerPinsSnapshot(this.config)
    const layoutJson = JSON.stringify(contentLayout(config) ?? {})
    if (layoutJson !== this.layoutJson) {
      this.layoutJson = layoutJson
      this.layout?.setContentOverrides(JSON.parse(layoutJson))
    }
    this.config = this.normalizeConfig(config) as CardConfig
    this.music?.setAssetRefs(this.config.assetRefs)
    for (const style of FRAME_STYLES) {
      void this.frames.get(style.id)?.setPins(frameOverlayPins(this.config.assetRefs, style))
    }
    if (this.layerPinsSnapshot(this.config) !== prev) {
      void this.loadLayerTextures(++this.loadGeneration)
    }
  }

  dispose(): void {
    this._isDisposed = true
    this.teardown()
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
  private publishLayout(): void {
    const layout = this.layout
    if (!layout || this._isDisposed) return
    if (!this.onContentChanged) {
      this.layoutPublishPending = true
      return
    }
    this.layoutPublishPending = false
    const baked = layout.effective()
    const json = JSON.stringify(baked)
    if (json === this.layoutJson) return
    this.layoutJson = json
    layout.setContentOverrides(baked)
    this.notifyContentChanged({ layout: baked } as unknown as Partial<CardConfig>)
  }

  private teardown(): void {
    this.layoutPublishPending = false
    this.loadGeneration++
    this.unsubscribeBeat?.()
    this.unsubscribeBeat = null
    this.stopVisibilityWatch?.()
    this.stopVisibilityWatch = null
    this.input?.dispose()
    this.input = null
    this.editMode?.dispose()
    this.editMode = null
    this.music?.dispose()
    this.music = null
    this.musicHud?.dispose()
    this.musicHud = null
    this.tapHint?.dispose()
    this.tapHint = null
    this.turnPrompt?.dispose()
    this.turnPrompt = null
    this.preload?.dispose()
    this.preload = null
    this.parallax?.dispose()
    this.parallax = null
    this.intro?.dispose()
    this.intro = null
    this.beatClock = null
    this.contactShadows?.dispose()
    this.contactShadows = null
    this.singerClips?.dispose()
    this.singerClips = null
    this.mokaClips?.dispose()
    this.mokaClips = null
    this.snow?.dispose()
    this.snow = null
    this.backdropExt?.dispose()
    this.backdropExt = null
    for (const f of this.frames.values()) f.dispose()
    this.frames.clear()
    this.guides?.dispose()
    this.guides = null
    this.feedback?.dispose()
    this.feedback = null
    this.tapSparkles?.dispose()
    this.tapSparkles = null
    if (this.resizeObserver) this.getEngine().onResizeObservable.remove(this.resizeObserver)
    this.resizeObserver = null
    for (const view of this.views.values()) {
      view.material.diffuseTexture?.dispose()
      view.material.dispose(false, true)
      view.mesh.dispose()
    }
    this.views.clear()
    this.masks.clear()
    this.hitTargets = []
    this.tapTargets = []
    this.frameLoader = null
    this.layout?.dispose()
    this.layout = null
    this.root?.dispose()
    this.root = null
    this.disposeSceneHelpers()
    this.camera = null
    this.lightsOn = false
    this.tapCount = 0
    this.lastTap = null
  }

  getBlockStateSnapshot(): Record<string, unknown> {
    return {
      lightsOn: this.lightsOn,
      singing: this.feedback?.singingSnapshot() ?? {},
      tapCount: this.tapCount,
      lastTap: this.lastTap,
      layersLoaded: [...this.views.values()].filter((v) => !!v.material.diffuseTexture).length,
      alphaMasks: this.masks.size,
      editMode: this.editMode?.snapshot() ?? null,
      titleEditing: this.musicHud?.isTitleEditing() ?? false,
      frameOverlay: this.frames.size
        ? {
            ...Object.fromEntries([...this.frames].map(([id, f]) => [id, f.snapshot()])),
            loads: this.frameLoader?.status() ?? null,
          }
        : null,
      guideLines: this.guides?.snapshot() ?? null,
      tapHint: this.tapHint?.snapshot() ?? null,
      turnPrompt: this.turnPrompt?.snapshot() ?? null,
      preload: this.preload?.snapshot() ?? null,
      backdropExt: this.backdropExt?.snapshot() ?? null,
      singerClips: this.singerClips
        ? {
            ready: this.singerClips.readyCount(),
            glContext: this.singerClips.contextEvents(),
            people: this.singerClips.snapshot(),
          }
        : null,
      mokaClips: this.mokaClips?.snapshot() ?? null,
      clipUploads: { count: clipUploadStats.uploads, mb: Math.round(clipUploadStats.bytes / 1e5) / 10 },
      marloEllipseShadow: this.contactShadows?.shadowVisible('marlo') ?? null,
      audio: this.music
        ? {
            running: this.music.song.isRunning(),
            paused: this.music.song.isPaused(),
            context: this.music.song.contextSnapshot(),
            songTime: roundSongTime(this.music.song.getAudibleSongTime()),
            loading: this.music.loading,
            failed: this.music.failed,
            soundsLoaded: this.music.song.loadedCount(),
            muted: this.music.song.isMuted(),
            beatSource: cardEvents.hasExternalClock() ? 'music' : 'local',
            lastDogSound: this.music.lastDogSound,
            lastTapSample: this.music.lastTapSample,
            finales: this.musicHud?.finaleCount ?? 0,
          }
        : null,
    }
  }

  getAgentObservation(): AgentObservation | null {
    if (!this.feedback) return null
    return buildAgentObservation({
      lightsOn: this.lightsOn,
      editing: this.editMode?.isActive() ?? false,
      singing: this.feedback.singingSnapshot(),
      canvasW: this.canvas.clientWidth,
      canvasH: this.canvas.clientHeight,
    })
  }

  getConfigSchema(): unknown {
    return {}
  }

  getGameplaySchema(): unknown {
    return {}
  }

  getContentSchema(): unknown {
    return {}
  }

  getDefaultConfig(): unknown {
    return DEFAULT_CONFIG
  }

  /** Every pin texture load counts toward the preload bar and is retried twice (preloader.ts). */
  protected override loadAssetRefTexture(
    ref: ContentAssetRef | undefined,
    options?: Record<string, unknown>
  ): Promise<BABYLON.Texture | null> {
    const load = (): Promise<BABYLON.Texture | null> => super.loadAssetRefTexture(ref, options as never)
    return this.preload ? this.preload.trackImage(ref?.id, load) : load()
  }

  private fitCamera(): void {
    if (!this.camera) return
    if (this.layout) applyCameraFraming(this.camera, this.layout.camera())
    else applyCameraFit(this.camera)
  }

  /** Gameplay parameter `editMode` (default off): on shows the edit options, off hides them. */
  private editModeParam(): boolean {
    const v = this.getConfigProperty('editMode', false)
    return v === true || v === 'true'
  }

  private turnLightsOn(): void {
    if (this.lightsOn) return
    this.lightsOn = true
    this.parallax?.requestTiltPermission()
    this.beatClock?.start()
    // Still inside the tap: bless the preloaded videos for iOS, then let the music use the
    // preloaded sounds. CardMusic unlocks the AudioContext synchronously in 'lightsOn'.
    this.preload?.onLightsOn()
    this.music?.usePreloadedAudio()
    cardEvents.emit('lightsOn')
    this.musicHud?.show()
    this.editMode?.setAvailable(true)
  }

  private handleTap(def: LayerDef): void {
    this.tapCount++
    this.lastTap = def.id
    if (isSingerId(def.id)) {
      const on = this.feedback?.toggleSinger(def.id as SingerId) ?? false
      cardEvents.emit('toggleSinger', def.id as SingerId, on)
      // The music engine's singing state is the truth.
      if (this.music) this.feedback?.setSinging(def.id as SingerId, this.music.isSinging(def.id as SingerId))
    } else if (isOrnamentId(def.id)) {
      this.feedback?.wobbleOrnament(def.id as OrnamentId)
      cardEvents.emit('tapOrnament', def.id as OrnamentId)
    } else if (def.kind === 'dog') {
      cardEvents.emit('tapDog')
      // CardMusic scheduled the sound synchronously; start the matching clip in sync with it.
      const m = this.music
      this.mokaClips?.play(
        m?.lastDogSound === 'howl' ? 'howl' : 'bark',
        m?.lastDogHit ?? null,
        m?.song.getAudibleSongTime() ?? null
      )
    } else {
      const prop = tapPropById(def.id)
      if (prop) {
        this.tapSparkles?.burst(prop)
        cardEvents.emit('tapProp', prop.kind, prop.index)
      }
    }
  }

  private layerPinsSnapshot(config: CardConfig): string {
    return JSON.stringify(
      LAYERS.map((d) => [
        getContentAssetRef(config.assetRefs, d.id),
        d.painted ? getContentAssetRef(config.assetRefs, d.painted.pinId) : null,
      ])
    )
  }

  /** The pin and plane rect a layer draws with: its bigger painting when that pin exists. */
  private layerSource(def: LayerDef): { pin: ContentAssetRef | undefined; rect: SceneRect } {
    const big = def.painted ? getContentAssetRef(this.config.assetRefs, def.painted.pinId) : undefined
    if (def.painted && big) return { pin: big, rect: def.painted.rect }
    return { pin: getContentAssetRef(this.config.assetRefs, def.id), rect: def }
  }

  /** `generation` drops loads a later reload or dispose() superseded. */
  private async loadLayerTextures(generation: number): Promise<void> {
    const roomDef = LAYERS.find((d) => d.id === 'room')
    const room = roomDef ? this.layerSource(roomDef) : { pin: undefined, rect: PAINTED_ROOM }
    void this.backdropExt?.load(room.pin, getContentAssetRef(this.config.assetRefs, 'garden'), room.rect)
    await Promise.all(
      LAYERS.map(async (def) => {
        const { pin, rect } = this.layerSource(def)
        if (!pin) {
          console.warn('[ChristmasCard] No assetRefs pin "' + def.id + '".')
          return
        }
        let texture: BABYLON.Texture | null = null
        try {
          texture = await this.loadAssetRefTexture(pin, { textureFormat: 'auto' })
        } catch (err) {
          console.warn('[ChristmasCard] Failed to load layer "' + def.id + '".', err)
          return
        }
        if (!texture) return
        const view = this.views.get(def.id)
        if (generation !== this.loadGeneration || !view) {
          texture.dispose()
          return
        }
        const old = view.material.diffuseTexture
        if (def.painted) setLayerPlaneRect(view, rect)
        applyLayerTexture(view, texture)
        if (old && old !== texture) old.dispose()
        if (view.mesh.isPickable || OCCLUDER_LAYERS.includes(def.id)) this.loadMask(def, texture, generation)
      })
    )
  }

  private loadMask(def: LayerDef, texture: BABYLON.Texture, generation: number): void {
    const url = texture.url
    if (!url) return
    loadAlphaMask(url, def.width, def.height)
      .then((mask) => {
        if (generation !== this.loadGeneration) return
        this.masks.set(def.id, mask)
        // tapTargets holds the same layer target objects as hitTargets, plus occluders (tree).
        for (const t of this.tapTargets) if (t.def.id === def.id) t.mask = mask
      })
      .catch((err) => {
        console.warn('[ChristmasCard] Alpha mask for "' + def.id + '" unavailable; using its box.', err)
      })
  }
}
