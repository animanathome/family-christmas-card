# Workspace block runtime recipe (owned **Workspace code**)

This recipe is the Babylon renderer (`BaseBlock` from `@/components/engine/blocks/base-block`, which is `BabylonBaseBlock`). A three.js Block uses `workspace-block-runtime-three` instead. Config files, Content Asset pins, gameplay parameters and module layout are in `workspace-block-config`; Levels, Jump points, level-play reporting and player save are in `workspace-block-levels`. Both apply to every renderer. Babylon-only: Texture Atlas regions and PNG/KTX2 textures are in `workspace-block-textures`; Action Sheet and rigged GLB characters are in `workspace-block-characters`.

Config JSON describes the scene; **Workspace code** executes it. Editing `content.json` / `gameplay.json` alone does **not** create meshes, motion, or UI unless the owned `BaseBlock` subclass loads and updates them. HUD and overlay UI belong in **Block code** via Babylon GUI (`AdvancedDynamicTexture`, `GUI.Image`) — not a Content-config collection. `content.cards` / `ui.cards` / `ui.popup` / `ui.modal` are retired and stripped on read; do not write them or call `mountCards`. **Content config is the used-Assets manifest:** version-pinned media roles live in `content.json.assetRefs[]` (`image` / `texture-atlas` / `action-texture-atlas` / `audio` / `video` / `model`). When adding an Asset, append a pin (see **Adding a Content Asset** in `workspace-block-config`), look it up with `getContentAssetRef`, and load it through the **assetRefs bridge** on `BaseBlock`: `loadAssetRefModel` / `loadAssetRefTexture`. Block code reads media **only** through these pins, by role id: never write an Asset id, Asset version id, storage key (`projects/…`) or storage URL into source. A write that adds one is refused. Camera, lighting, model placement, Sprite clip tables, and Animator graphs are **Block code** (TypeScript constants in owned modules).

**Deprecated Content keys:** `models`, `camera`, `lighting`, `sheetProfiles`, `rigProfiles`. The Runtime kit helpers that read them (`setupGameCamera`, `syncLighting`, `syncModels`, `loadAndPlaceModel`, `loadMeshForModel`, `mountGlbCharacter`, …) still work for existing Blocks but log `[Runtime kit] … is deprecated`. Do not add them to new code or new Blocks. Do not strip them from an existing Block unless the user asks to migrate it.

## BaseBlock patterns (**Runtime kit** via `@/`)

Import from `@/components/engine/blocks/base-block`. Use:

- Camera: build it from TypeScript constants, then `this.initSceneHelpers(camera, target)` and `this.scene.activeCamera = camera`. Lights: create them from constants and dispose them in `dispose()`.
- `await this.loadAssetRefModel(getContentAssetRef(this.config.assetRefs, 'ship'), 'ship')` → `{ root, meshes, animationGroups, skeletons }` (groups stopped, no transform; `null` when the pin is missing or the Block was disposed mid-load). Place `root` from constants. A GLB compressed with meshopt (`EXT_meshopt_compression`) loads the same way: the kit bundles the decoder, so never set `MeshoptCompression.Configuration` or fetch a decoder script.
- `await this.loadAssetRefTexture(pin, { sheetIndex, textureFormat })` → KTX2-aware texture for `image` / `texture-atlas` / `action-texture-atlas` pins (`sheetIndex` picks a packed sheet from `packSheets[]`).
- In `updateConfig`, reload a model or texture only when its pin changed.
- `pause()` / `resume()` / `start()` are **callbacks** the host runs through `this.setPaused(...)` — never call `this.setPaused()` inside them (it re-enters); call it only from your own paths such as a HUD pause button.
- `this.setLevelPlayActive(true | false)` — report entering and leaving active Level play (see **Level play active** in `workspace-block-levels`).- `this.getConfigProperty('paramKey')` or `this.getConfigProperty('group.field')` — read composed gameplay values **before** `normalizeConfig` drops keys missing from `getDefaultConfig()`. Host calls `noteRuntimeConfig` before `initialize`.
- Optional `this.getAgentPlaybook()` — how-to-play hints (`summary`, keys, named GUI) for `play_block`. Platform discovery of on-screen GUI / pickable meshes does not require it. Do not put playbook fields in `getBlockStateSnapshot()` (that snapshot is Engine **Block inspect** and the play idle-wait hash).
- Optional `this.getAgentObservation()` — decision-ready turn for text-only `playtest_block` / Jev. Follow the **Agent observation** recipe (skill `workspace-agent-observation`). Keep it out of `getBlockStateSnapshot()`.
- `loadPreferredTexture` from `@/lib/engine/babylon/load-preferred-texture` — ordinary Babylon textures (PNG + optional KTX2 sidecar). Not for HUD / `GUI.Image`.

## Seeded EmptyBlock (reference)

New engine **Workspaces** ship `EmptyBlock/empty-block.ts` from `lib/interactive-store/seed-empty-block-module.ts` — the same pattern as the sketch below. It extends `BaseBlock`, builds the camera and an ambient light from TypeScript constants, loads any `MODEL_PLACEMENTS` GLBs from `assetRefs` pins with `loadAssetRefModel`, and leaves gameplay movement/input for agents to add in `update()`. Agents rename or extend this module rather than writing JSON-only changes for new mechanics.

Root `content.json` seeds `{ "version": 1, "assetRefs": [] }` (`assetRefs` is an allow-list key so `normalizeConfig` keeps authored pins).

## Minimal block module sketch

Substitute `MyBlock` → `EmptyBlock` for the seeded module. Full source: `lib/interactive-store/seed-empty-block-module.ts`.

```typescript
import * as BABYLON from '@babylonjs/core'
import { BaseBlock, type BlockMetadata } from '@/components/engine/blocks/base-block'
import type { AssetRefModel } from '@/lib/engine/babylon/kit/babylon-base-block'
import { getContentAssetRef, type ContentAssetRef } from '@/lib/interactive-store/content-asset-refs'

type MyBlockConfig = {
  assetRefs?: ContentAssetRef[]
}

const CAMERA = { position: { x: 0, y: 5, z: -10 }, target: { x: 0, y: 0, z: 0 }, near: 0.01, far: 10000 }
const SHIP_POSITION = { x: 0, y: 0, z: 0 }

export class MyBlock extends BaseBlock<MyBlockConfig> {
  private config!: MyBlockConfig
  private light: BABYLON.HemisphericLight | null = null
  private ship: AssetRefModel | null = null
  private shipLoad = 0

  async initialize(config: unknown): Promise<void> {
    this.config = this.normalizeConfig(config) as MyBlockConfig
    this.light = new BABYLON.HemisphericLight('myLight', new BABYLON.Vector3(0, 1, 0), this.scene)
    const target = new BABYLON.Vector3(CAMERA.target.x, CAMERA.target.y, CAMERA.target.z)
    const camera = new BABYLON.ArcRotateCamera('myCamera', 0, 0, 1, target, this.scene)
    camera.setPosition(new BABYLON.Vector3(CAMERA.position.x, CAMERA.position.y, CAMERA.position.z))
    camera.minZ = CAMERA.near
    camera.maxZ = CAMERA.far
    this.initSceneHelpers(camera, target)
    this.scene.activeCamera = camera
    await this._loadShip()
  }

  updateConfig(config: unknown): void {
    const prevPin = JSON.stringify(getContentAssetRef(this.config.assetRefs, 'ship'))
    this.config = this.normalizeConfig(config) as MyBlockConfig
    if (JSON.stringify(getContentAssetRef(this.config.assetRefs, 'ship')) !== prevPin) {
      this._loadShip().catch((err) => console.warn('[MyBlock] ship reload failed', err))
    }
  }

  update(deltaTime: number): void {
    // motion, gameplay — read this.config and deltaTime
  }

  getDefaultConfig(): unknown {
    return { assetRefs: [] }
  }

  private async _loadShip(): Promise<void> {
    const load = ++this.shipLoad
    const ship = await this.loadAssetRefModel(getContentAssetRef(this.config.assetRefs, 'ship'), 'ship')
    if (load !== this.shipLoad) {
      ship?.root.dispose() // a newer reload or dispose() superseded this load
      return
    }
    this.ship?.root.dispose()
    this.ship = ship
    this.ship?.root.position.set(SHIP_POSITION.x, SHIP_POSITION.y, SHIP_POSITION.z)
  }

  dispose(): void {
    this._isDisposed = true
    this.shipLoad++
    this.ship?.root.dispose()
    this.ship = null
    this.light?.dispose()
    this.light = null
    this.disposeSceneHelpers()
  }

  // ... other BaseBlock abstract methods
}
```

## Completion checklist

1. Edited owned block `.ts`, not JSON only
2. Camera, lights, and placement are Block-code constants; no new `models` / `camera` / `lighting` / `sheetProfiles` / `rigProfiles` in `content.json`, and no new calls to deprecated kit helpers
3. `initialize` loads pinned media through `loadAssetRefModel` / `loadAssetRefTexture`; `update` implements motion/logic
4. Root JSON updated; unchanged empty Gameplay config left alone
5. `main.ts` still imports block + `startAuthoredBlockRuntime`
6. Preview rebundle succeeds
7. Kept the block class a thin orchestrator — new/nontrivial logic and fixed rule defaults live in their own feature module; Gameplay config changes are limited to explicitly requested human-tunable controls, and existing gameplay data remains intact
8. Blocks with Levels or wrapper screens list their **Jump point**s, and each one opens with `play_block` `jump`
9. Every library Asset the Block loads is an `assetRefs` pin read by role id; no Asset ids, storage keys or storage URLs in source

# Block config and Content Assets (Babylon.js and three.js)

These rules are the same for every renderer. How a Block loads pins and draws its HUD is in its runtime recipe (`workspace-block-runtime` or `workspace-block-runtime-three`).

## When to edit what

| Goal | Edit |
|---|---|
| Reskin (swap a pinned Asset) | `content.json` `assetRefs[]` pin (new Asset or Asset version, same role `id`) |
| Camera, lights, model placement | Owned block module — TypeScript constants (e.g. `./EmptyBlock/scene-setup.ts`) |
| Add a library Asset the Block loads | `content.json` `assetRefs[]` pin, then read it in Block code |
| User-requested tunable rule controls | `gameplay.json` |
| HUD / overlay UI | Owned block module — the renderer's HUD (Babylon GUI, or three.js `data-vc-control` HTML) in a `./EmptyBlock/hud.ts` feature module |
| New motion, input, win logic | Owned block module (`./YourBlock/your-block.ts`) — `initialize`, `update`, pointer handlers |
| Live tuning values (sliders) | `gameplay.json` / `content.json` `values` — same files as the Engine UI |

Gameplay config is optional for new mechanics. Put rule logic and fixed defaults in the owned block TypeScript, and leave an empty `gameplay.json` unchanged unless the user explicitly asks for human-tunable rule controls. Before changing an existing mechanic, inspect Gameplay config: preserve all existing `parameters` and legacy flat keys, keep consuming them through `this.getConfigProperty(...)`, and never delete, empty, or simplify existing gameplay data.

## `content.json` shape

```json
{
  "version": 1,
  "assetRefs": [
    {
      "id": "ship",
      "type": "model",
      "assetId": "…",
      "assetVersionId": "…",
      "versionNumber": 3,
      "name": "Ship",
      "url": "projects/<projectId>/ship.glb"
    }
  ]
}
```

Optional presentation `parameters` / `values` may sit beside `assetRefs`. See **Adding a Content Asset** for every pin field.

> **Merge contract** — `content.json` and `gameplay.json` merge the same way as TypeScript (`threeWayMergeText`, then line-based diff3). Write the complete document you intend:
> - **Delete by omission.** Leave an entry out of `assetRefs[]` (or omit the key). Persist stores what you wrote; Merge keeps that file when the other side did not change it.
> - Do **not** write `deletedModelIds`, `_deleted`, or `.system/deleted-ids.json`. Leftover keys are stripped and ignored.
> - Ids must be stable, unique, non-empty strings. Changing an id is equivalent to deleting the old entry and adding a new one.

Existing Blocks may still carry deprecated `models[]` entries (`{ "id", "model": { "type": "primitive" | "url" | "sprite" | "locator", … } }`). Keep that shape when editing one of those entries, but do not add `models[]` to a Block that does not have it. Primitives (ground, boxes) are Block code built from TypeScript constants.

## Root-only config

Edit `content.json` / `gameplay.json` at the workspace root. Do not create or populate Gameplay config merely to mirror an unchanged empty envelope.

## Gameplay `handlers` and `parameters`

HUD and overlay UI are owned Block code in the renderer's HUD (prefer a `./EmptyBlock/hud.ts` feature module). Do not write `content.cards`, `ui.cards`, `ui.popup`, or `ui.modal` — those keys are retired and stripped on read. `BaseBlock.mountCards()` is a compatibility stub that mounts nothing and fires `onDismiss` immediately; do not call it from new Block code.

Both **Content config** and **Gameplay config** may declare `parameters` (same def schema). Put presentation tunables (`skyColor`, bob, FX) under `content.json` `parameters` and their live values under `content.json` `values`. Gameplay config is optional for new mechanics: use its `parameters` only when the user explicitly requests human-tunable rule controls, and put those live values under `gameplay.json` `values`. Keep keys unique across both halves. Preserve existing gameplay definitions and legacy flat keys, and read their composed values with `this.getConfigProperty(...)` in **Workspace code**.

`gameplay.json` shape:

```json
{
  "version": 1,
  "handlers": [],
  "parameters": {}
}
```

- `parameters` — **definitions** (`type`, `default`, `minimum`, …). Runtime values live in the same file's `values` object.
  - Primitive types: `number`, `boolean`, `string`.
  - Grouped tunables: `type: "object"` with a `properties` map (nested primitives or nested objects). Shorthand `{ enabled: true, bounceHeight: 10 }` is coerced on sanitize.
  - Flat dot keys (`ballLeft.enabled`) still work; prefer `type: "object"` when a parameter has multiple fields.
- `values` — live tunables for this half's `parameters` keys. The Engine Gameplay UI and the agent both edit this object.
- `handlers` — metadata for Engine editor forms (id, handler, target, label). **There is no engine interpreter** for handler names like `"bounce"`. Implement behavior in the block class (`update()`, input handlers, etc.).
- Leave the empty envelope above unchanged for ordinary new mechanics. Never replace a non-empty Gameplay config with this empty example.

## Module layout (split code to avoid merge conflicts)

Keep the block class a **thin orchestrator** and put each concern in its own small module under the block folder. Two agent branches that each grow the same `empty-block.ts` collide on every **Merge**/**Update**; small single-purpose files touched by only one feature auto-merge cleanly.

- Give each concern its own module beside the block class — e.g. `./EmptyBlock/movement.ts`, `./EmptyBlock/scoring.ts`, `./EmptyBlock/hud.ts`, `./EmptyBlock/spawning.ts`, `./EmptyBlock/input.ts`. The block class imports and wires them in `initialize` / `update` / `updateConfig`.
- **Prefer adding a new module over growing the block class.** When a feature needs more than a few lines, extract it; the class should mostly wire concerns together, not implement them.
- Keep ordinary fixed rule defaults beside their feature logic. Use `gameplay.json` `parameters` only for user-requested human tuning, and preserve/consume any parameters already present with `this.getConfigProperty(...)`. Presentation tunables remain in `content.json` `parameters`.
- Only the wiring line for a new feature touches the block class, so concurrent branches produce small, non-overlapping diffs there (which the line-based `.ts` merge can auto-integrate) instead of whole-file rewrites (which cannot).
- **Progressive split on oversized files:** Build turns measure owned `.ts` / `.tsx` files against a merge-safe threshold (100 KiB or 1,500 lines). When the prompt lists oversized paths and the request adds or materially changes a concern inside one, extract *that* concern into an adjacent feature module; preserve imports/exports/lifecycle order and behavior. Tiny fixes may stay in place — do not perform an unsolicited full-file rewrite when the request does not touch an oversized file.

Reference: the `sticker-scene` fixture keeps its block class thin and factors concerns into a `helpers/` directory (`lib/interactive-store/eval/fixtures/sticker-scene/StickerScene/helpers/`).

## Adding a Content Asset

Which Library asset a breakdown row delivers is its `Deliverable` column (`asset:<id>`); prefer it over `Reference`, whose `artifact:<id>` is concept art and never a pin (an older row may keep its `asset:<id>` in `Reference`). A `code-built` Deliverable means build that geometry in Block code from the row's Description; the implementation plan's `## Production plan` section says which pipeline made each category.

When the Block will load a project Asset, append one row to `content.json` `assetRefs[]` (create the array if missing). Do not invent a custom asset map, and do not add the Asset as a bare storage key in config or in Block code: code reads the pin by its `id` (the slot role), and writes that add an Asset id, storage key or storage URL to source are refused. Level docs and Content `parameters` name the pin by role id too, never its `url`, `ktx2Url` or storage key; Level doc writes that add one are refused. Existing (deprecated) `models[]` / Sheet profile loaders may still carry that same key.

Required: `id` (stable Block role, unique), `type`, `assetId`, `assetVersionId`, `versionNumber`, `name`, `url` (the hit's `storageKey`, never the signed `url`). Optional: `size`, `width`, `height`. `ktx2Url` only on `image` / `texture-atlas` / `action-texture-atlas`. `texture-atlas` requires `atlas` (`imageAtlas: true`, `version: 1`, `width`, `height`, `padding`, at least two regions). Multi-sheet `action-texture-atlas` uses `packSheets` (length at least 2, index 0 included, durable keys). Trimmed pins carry `frames` (or `packSheets[i].frames`); saving re-syncs them from the pinned version. One pin per view-pack Primary — do not pin Member sheets as extra rows.

Map from the asset hit: `assetId` ← `id`, `assetVersionId` ← `currentVersionId`, `versionNumber` ← `currentVersionNumber`, `name` ← `libraryName` or `name`, `url` ← `storageKey`. `type` follows image `imageClass` (`still` → `image`, else the class) or asset `type` (`audio`, `video`, `model`). If `currentVersionId` or `currentVersionNumber` is missing, do not invent them — list the Asset's versions first and pin the returned version.

```ts
import { getContentAssetRef } from '@/lib/interactive-store/content-asset-refs'

const music = getContentAssetRef(this.config.assetRefs, 'bootMusic')
const ship = await this.loadAssetRefModel(getContentAssetRef(this.config.assetRefs, 'ship'), 'ship')
const sky = await this.loadAssetRefTexture(getContentAssetRef(this.config.assetRefs, 'skyPlate'))
// What these return differs by renderer; see the runtime recipe.
```

Keep `assetRefs: []` in `getDefaultConfig()` or `normalizeConfig` drops the rows. Omission from the array deletes that pin.

## Image types (`imageClass`) and modify tools

Trust `imageClass` on asset search/get hits. Never classify from the filename.

- `still` — ordinary image. Hits include current Asset version `width` / `height` (PNG pixels; `null` if unknown). Build: `downscale_image` using `max(width, height)` as the source long edge, or `compress_image` (same pixels, jpeg/webp/png; refused when the file is not strictly smaller) then `attach_ktx2_sidecar`. Never `repack_action_texture_atlas`.
- `texture-atlas` — generic **Texture Atlas** (`metadata.imageAtlas` named regions). Build: `downscale_image` (scales named-region pixels with the PNG), or `compress_image` (png/webp only — JPEG flattens alpha; named-region coords stay; refused when the file is not strictly smaller) then `attach_ktx2_sidecar`. Never `repack_action_texture_atlas`. Not a Sheet profile input. Incomplete atlases without parseable regions stay on Canvas rebuild.
- `action-texture-atlas` — **Action Texture Atlas**. Search with this filter returns Primaries. Build: `repack_action_texture_atlas` on the Primary (`kind` is `sprite-atlas` or omitted). Pass `cellScalePercent` (5–100) or `targetCellWidth` from `metadata.cellWidth` (not hit `width`/`height`) to shrink tiles/file size. `maxTextureSize` is the per-sheet budget — reducing it without a cell scale produces more sheets at the same tile size. Pass `versionNumber` or `assetVersionId` from `list_asset_versions` when the user names a version (v10); omit both to pack the library head. Then `attach_ktx2_sidecar`. Member sheets still classify as `action-texture-atlas` with `kind: sprite-atlas-member` — follow `metadata.primaryAssetId`. Never downscale or compress_image. Never hand-edit PNGs or invent `sheets[]`.

## Video assets

Video hits use asset `type: "video"`. Build: `compress_video` re-encodes to **MP4** (H.264 + AAC, default — Playground WebView) or **WebM** (VP9 + Opus). Quality is `very-high` … `very-low` (default `medium`). Pass `maxLongEdge` `1920` / `1280` / `720` / `480` only to shrink pixels; omit it to keep source dimensions. Full duration and the audio track (when present) are kept. A format change may be larger — there is no shrink guard. MP4 flattens alpha. Do not use it on images or audio, and do not treat it as trim.

# Levels, Jump points and player save (Babylon.js and three.js)

These `BaseBlock` hooks and the `@/lib/engine/level-kit` helpers are the same for every renderer.

## Level config

Multi-level Blocks store layouts as Workspace-global files — not in Content/Gameplay:

| Concern | Path / API |
|--------|------------|
| Level docs | `levels/{id}.json` (`id` = `[a-z0-9][a-z0-9-]*`) |
| Campaign / order meta | `levels/_campaign.json` (reserved `_` prefix — not a Level) |
| Runtime read | Composed `config.levels` + `config.levelCampaign` |
| Helpers | `@/lib/engine/level-kit` — `listLevels`, `getLevel`, `LevelPersistPort` |
| Persist (Engine iframe) | `createBridgeLevelPersistPort()` — Save/Delete via bridge; unavailable in Playground |

- Platform compose + Playground packaging fold all Level docs into `workspace-config.json` (media URL strings inside Level JSON are deep-walked).
- **Workspace code** owns the Level JSON schema and applying layouts in-scene.
- Level art names a `content.json` `assetRefs` pin by role id (`"mainboardArt": { "slot": "level2Mainboard", "widthScale": 1.3 }`); Block code resolves it with `getContentAssetRef(this.config.assetRefs, slot)`. Never write a `url`, `ktx2Url`, storage key or Asset id into a Level doc (writes that add one are refused), so a Reskin can swap the pin. A Level doc that still holds a key: pin it if needed and replace the key with the role id.
- Do not put Level packs in `content.json` / `gameplay.json` / `localStorage`.
- Keep Levels Block-store-global so a Reskin does not drop the campaign.
- Multi-level Blocks also list **Jump points** (see below).

## Jump points

A **Jump point** is a named place in the running Block that the Engine **Levels** and **Prefabs** panels (**Load** / **Load start** / **Load end**) and `play_block` (`{ "type": "jump", "id": "level/level-2/start" }`) can open directly. Override optional `getJumpPoints()` / `jumpTo(id)` on `BaseBlock`; the panel and `play_block` only offer what the Block lists. Helpers: `@/lib/engine/level-kit` — `levelJumpPointIds`, `screenJumpPointId`, `prefabJumpPointId`, `resolveLevelJumpPoint`, `orderedLevelIds`.

| Id | Meaning |
|----|---------|
| `screen/{name}` | A wrapper screen the Block really has (loading screen, level select, title). You name it. |
| `prefab/{id}` | One prefab on its own, on a neutral stage: anything placed in the game that is more than a bare mesh (a character, an enemy, gear, a tree that changes state). You name the id. Listed in the Engine **Prefabs** panel, the rail entry below Levels. |
| `level/{id}/start` | That Level as the player enters it — use the same path as the in-game way in (map node, Next). |
| `level/{id}/end` | That Level's real ending — whatever the Block does when it is won (cinematic, results, video, unlock). |

```typescript
import { levelJumpPointIds, resolveLevelJumpPoint, screenJumpPointId, type JumpPoint } from '@/lib/engine/level-kit'

const LEVEL_SELECT = screenJumpPointId('level-select')

getJumpPoints(): JumpPoint[] {
  if (this.buildMode) return []
  return [
    { id: LEVEL_SELECT, label: 'Level select' },
    ...levelJumpPointIds(this.config), // campaign order; never hand-build Level ids
  ]
}

jumpTo(id: string): boolean {
  if (id === LEVEL_SELECT) return this.showLevelSelect()
  const target = resolveLevelJumpPoint(this.config, id)
  if (!target) return false
  return target.phase === 'start'
    ? this.enterLevel(target.level.id)
    : this.playLevelEnding(target.level.id)
}
```

- The host always calls `restart()` first, then `start()`, then `jumpTo(id)` while the Block may still be paused, then resumes. Start from the state `initialize()` and `start()` left (for example Boot already showing); never assume a transition or cinematic is mid-flight, and do not call `setPaused` yourself.
- From the first `jumpTo`, keep player progress in memory. Every save (`writePlayerSave` progress, unlocks, settings such as sound) must skip writing until the Block is restarted without a jump — the Engine preview shares the author's browser storage.
- `end` runs the real ending against that in-memory progress, not a static screenshot of it: unlocks, results, and the way back to the map should all still work.
- A wrapper screen that normally leaves on a timer (loading screen) should hold until the player taps when opened as a jump point.
- Build / editor modes list no jump points and return `false`.

### Prefab points

A **prefab** here is one placed thing with its own setup beyond the GLB: linked models on attachment points, effects, glow, lights, shadows, clips, or states it changes between. A hero with sword and shield is one; so is a tree that goes from lush to wilted. List one `prefab/{id}` point per prefab whose look or wiring is worth checking alone. `{id}` is lowercase letters, digits and hyphens (`prefab/rotmire-shade`, `prefab/oak-tree`); use `parseJumpPointId(id)` in `jumpTo` and branch on `kind === 'prefab'`.

Where a prefab lives (one home for its numbers, so the game and the stage cannot drift):

- `prefabs/<id>.ts`: one file per prefab, a typed constant. Sections as needed: `body` (the `content.json` role id of its model, scale, yaw, clip roles), `sockets` (name → bone-name candidates in priority order plus a fallback position), `attachments` (slot → socket + the role id of each option), `look` (glow, emitters with a socket and a trigger such as `always` / `run` / `windup` / `hit`), `shadow`, `lights`, `states` (what the stage offers as buttons) and `behaviour` (hp, attacks and other numbers of that kind of thing). Name Content Assets by their `content.json` role id only, never a URL, storage key or Asset id.
- `prefabs/prefab-registry.ts`: the list of prefabs, and lookup by id. `getJumpPoints()` returns one `prefabJumpPointId(def.id)` point per entry, labelled `Prefab: <label>`.
- The game reads these files. When a number already lives in a tuning table, a manifest or a constant, **move** it into the prefab and have the old module read it from there; never keep two copies. Add a test that the old export still has the same value.
- A pure module (no renderer imports) holds what can be tested without a scene: which buttons a prefab offers, which prefab a Jump point id opens, and the wiring report.

On the stage:

- Build the prefab through the same code path the game uses (the same factory / mount), never a second preview build, so the stage shows what the game shows.
- Show only that prefab: plain backdrop, camera framed from its bounds at the game's own camera angle, nothing else from the game, no game HUD. Freeze and hide the game world while the stage is open, and write no save from it.
- Offer two cameras, **Game** (the default, the game's fixed angle) and **Free** (orbit, zoom, pan), with a **Reset view** in Free; going back to Game must restore the exact game view. Controls: `prefab-camera-game`, `prefab-camera-free`, `prefab-camera-reset`. A three.js Block gets this from the Runtime kit (see `workspace-block-runtime-three`, "Prefab stage").
- Give each state a HUD button with the control name `prefab-state-<name>` (a character: idle, walk, run, each attack, hit, each gear option; a tree: lush, wilted, the change between them) so `play_block` can click it by name and capture it.
- Report wiring in `getBlockStateSnapshot()` while the stage is open: the current state, which bone each attachment point resolved to, which clip fills each role, and anything missing. A missing bone or clip must show there, not only as a misplaced mesh.
- Keep `getJumpPoints()` out of `getBlockStateSnapshot()` (the play idle-wait hash). Put the id → action decision in a small pure module with tests.
- After adding them, verify with `mcp__workspace_vision__play_block`: `inspect` (the envelope lists `jumpPoints`), then `jump` + `capture` for each point and each state button. Check the Free camera with a `pointer` drag (down / move / up on the canvas, away from the HUD), a `pointer` drag with `"button": "right"` for the pan, and a `wheel` step for the zoom; capture, then click `prefab-camera-game` and capture again to confirm the game view is back.
- Jump points replace ad-hoc debug shortcuts and `?preview=` query flags; remove those when you add them.

## Level play active

Report when the player is in active Level play with `this.setLevelPlayActive(true)` on `BaseBlock`, and `this.setLevelPlayActive(false)` whenever play stops: the Level's real ending, results, map or level select, menus, the HUD pause screen, and fail/retry screens. It states game state only — the host decides what it means (Netflix Playground hides its Home button while play is active). It is safe in any delivery profile, so call it unconditionally; never branch on the profile or touch `window.Netflix`.

Call it on the Level entry and exit paths themselves so no path forgets to report the stop. Because `jumpTo` reuses the same `enterLevel` / `playLevelEnding` paths, `level/{id}/start` and `level/{id}/end` jumps stay correct too.

```typescript
// enterLevel(id): … this.setLevelPlayActive(true)
// playLevelEnding / showResults / showLevelSelect / onFail / openPauseMenu: … this.setLevelPlayActive(false)
// closePauseMenu (back into play): … this.setLevelPlayActive(true)
```

`completeBlock()` also ends active play for the host. Do not call it from `pause()` / `resume()` — those are host callbacks, and the host already knows it paused.

## Player save

Save player progress (unlocked Levels, best scores, settings such as sound) with `this.writePlayerSave(key, json)` on `BaseBlock`, and read it back with `this.readPlayerSave(key)`, not raw `localStorage`. The host decides where it lives (Netflix Playground stores it in the partner blob store so it survives a relaunch; other hosts use `localStorage`). It is safe in any delivery profile; never branch on the profile, import the Netflix SDK, or touch `window.Netflix`.

- Both are **async**. Read during boot (in `initialize()` before building the first screen that shows progress) and keep the result in memory; never block a frame on them.
- `readPlayerSave` resolves to the saved JSON string or `null` (nothing saved, storage unavailable); it never rejects. `JSON.parse` it inside `try/catch` and fall back to defaults.
- `writePlayerSave` rejects on storage failure (quota, host error) — catch it and keep the in-memory state. Use one key per kind of save, `[a-zA-Z0-9._-]` only, at most 255 characters (an invalid key rejects). Keep each save small (hard cap 3 MiB, at most 50 keys).
- Keep the **Jump point** write gate: skip `writePlayerSave` from the first `jumpTo` until a restart without a jump.

```typescript
// initialize(): const raw = await this.readPlayerSave('progress-v1'); this.progress = parseProgress(raw)
// onLevelCleared(): if (!this.jumped) void this.writePlayerSave('progress-v1', JSON.stringify(this.progress)).catch(() => {})
```

# Agent observation (`getAgentObservation()` for `playtest_block`)

`playtest_block` plays the Block with Jev, which reads text, not pixels. Jev only sees what `getAgentObservation()` returns: a goal, a phase, an optional ASCII board, free-form facts, and a short list of options, each with the exact play steps that perform it. Jev picks one option id per turn; it cannot invent a move you did not list. The method is on `BaseBlock` for both Babylon.js and three.js Blocks. The platform default is `null`, so you write the method for THIS Block.

```typescript
// <block>-agent-observation.ts — pure, no renderer imports, unit-testable
import type { AgentObservation, AgentObservationOption } from '@/lib/engine/blocks/agent-playbook'

export function buildAgentObservation(state: ObservationInput): AgentObservation {
  if (state.screen !== 'gameplay') {
    return { goal: GOAL, phase: state.screen, options: [startOption(state), WAIT] }
  }
  return {
    goal: GOAL,
    phase: 'gameplay',
    board: { legend: { '#': 'wall', P: 'player', G: 'guard', '*': 'guard can see' }, rows: drawBoard(state) },
    facts: { lives: state.lives, chasedBy: state.chasedBy },
    options: [...legalMoves(state), WAIT],
  }
}

const WAIT: AgentObservationOption = { id: 'wait', does: 'Wait and watch for 1 second.', act: [{ type: 'wait', ms: 1000 }] }

// Block class: gather this.* state, call the helper
getAgentObservation(): AgentObservation | null {
  if (this.buildMode || !this.level) return null
  return buildAgentObservation({ screen: this.screen, lives: this.lives, /* … */ })
}
```

## Options

- **Option ids** are stable within a turn (`move:hero:door-3`). `does` says the consequence in gameplay words, never mesh or asset names. `risk` is optional: `safe`, `crosses-cone` or `ends-in-cone`.
- **`act` steps** are limited to `{ type: 'key', key }`, `{ type: 'click', x, y }`, `{ type: 'click', mesh }`, `{ type: 'click', control }`, `{ type: 'click', button }` and `{ type: 'wait', ms }` (≤10s). Take mesh and control names from a `play_block` `inspect`, not from memory (three.js HUD controls are their `data-vc-control` names). `x`/`y` are canvas CSS pixels from the top-left: compute them every turn from the Block's camera (project the point, then scale render pixels to `canvas.clientWidth/Height`). Drags cannot be expressed.
- **Play the game the way players do.** If the game is click-and-select (tap a piece, tap where it goes), the options must tap: select by tapping the piece's own tile, move by tapping the destination tile. Do not substitute arrow keys or other debug inputs: they skip the real input path, and a key that acts on "the selected piece" moves the wrong piece whenever a select tap misses. Tap a tile's ground centre rather than a sprite's centre: tall sprites (bushes, characters) cover neighbouring tiles, and a tap on a hidden piece's sprite can land on the tile behind it.
- **Report the selection.** When moves depend on a selected piece, put it in `facts` (`selected: "Middle"`) so a run shows when a select tap did not take.
- **List only moves the game will accept**, computed with the Block's own rules (its pathfinding, occupancy, vision). Reuse those modules; never write a second copy of the rules for the observation.
- **Say what a move triggers.** If a route stops early (it crosses a pickup that starts aiming, a door that opens a dialog), the option's `does` must say so, or Jev keeps choosing it expecting to arrive.

## Pitfalls that stall a run

- **Every phase needs a way forward.** Boot, title, level select, results, fail and replay screens each get an option that leaves them. If a state can only end one way (aiming ends only with a throw), always offer that action, even when it has no tactical value. Always end the list with a `wait` option. A phase with only `wait` stalls the run until the turn cap.
- **Compute hazards from game state, never from what is drawn.** A game's "cells the guard sees" helper may feed a display layer and return nothing while that layer is hidden (a cone drawn as an arrow instead of tiles). Derive vision from each hazard's position, facing, range and line of sight, so the board's danger cells are right whatever the display settings. A board with a guard next to the route and no danger cells is a bug.
- **Label a tap by the route the game will take.** One tap usually routes the piece along the game's own shortest path, so a tap on the goal is only `safe` if that whole path stays clear at the beats the piece passes each cell. Run the game's pathfinder for the label; mark `crosses-cone` when any cell on it is watched in time.
- **Offer the detour, not just the goal.** When the shortest route is watched, a tap on the goal will always take it, so Jev needs waypoints. Search a safe path over the grid and the hazard forecast and offer its next leg as an option (`next safe leg: tap (0,0), around the rocks`), plus a few safe progress tiles (cover, corners), not only neighbours and the goal.
- **Risk labels must match how the game really detects.** The playtest pauses the game between turns, so a move starts out of phase with timed hazards, and a body between two tiles can be hit on either. Forecast hazards across the beats around each step, not only the current frame. When the direct route is unsafe, offer a timed one (hold, then go) and only this turn's leg; Jev replans next turn.
- **Put cause and effect in `facts`.** If a hit, sighting or catch lands a few beats after its cause (a guard sees, then chases, then grabs), list chases and recent events, or Jev blames the loss on its last move. Record each catch with where it happened and which hazard caused it.
- **Count catches in `facts.caughtCount`** (times a piece was caught or sent back this Level, cumulative). `playtest_block` reports catches from it; without it a run can lose every piece and still report `caught: 0`.
- **The playtest pauses the game between turns.** Do not gate options on "the game is unpaused" or a host-pause flag, or every turn offers only `wait`. Gate on the game's own input locks (intro, cinematic, a piece already moving).
- **Powers and cooldowns.** Offer a limited power (one roar, one bomb) on its own only as a rescue, and otherwise as "use it, then this route" when nothing else is safe. A bare power option gets picked as a vague good idea and wasted. While it recharges, offer one long wait for it, and drop moves that only shuffle a piece in and out of cover.
- **Keep blocked pieces orderable.** A piece whose route is paused behind another figure still needs options, plus a fact naming what blocks it, or the run can wait forever.

## Lifecycle and verification

- Return `null` in `buildMode` and before the level exists. The host drops the observation when the method throws or `options` is not an array, and `playtest_block` then refuses to run.
- Keep it out of `getBlockStateSnapshot()` (Engine **Block inspect** and the play idle-wait hash).
- When the Level is won, set `phase` to exactly `levelComplete`. That is how `playtest_block` counts a win; any other name runs on until the turn cap.
- `playtest_block` does not reset the Block: it plays from wherever the current `play_block` session is. To test one Level, call `play_block` with `jump` to its `level/{id}/start` **Jump point** earlier in the same turn, then `playtest_block`.
- The helper is pure game logic, so a small test next to it is worth adding (each phase has a way forward, a blocked route is labelled, the wait option is last). Run it with `mcp__workspace_tests__run_workspace_tests` before playtesting.
- Verify in this order: `mcp__workspace_vision__play_block` with `inspect` (the envelope's `observation` should be present and its `act` names should match `affordances`), then `mcp__workspace_vision__playtest_block`. You get one `playtest_block` per turn. A `risk-mismatch` result means moves labelled `safe` kept getting caught: check hazards and route risk before anything else. It returns a summary — result and why it stopped, turns, catches, the video and the final board and facts — and the final still. When a run stalls or hits the turn cap, compare the final board with what the moves should have done; a piece back at its start, or one that never moved, points at a move that is not doing what its `does` says. Check a doubtful move with a short `play_block` (perform its `act`, then `inspect`).

# Textures in a Babylon.js Block

Three.js Blocks use `workspace-block-runtime-three` instead. Content Asset pins and image types are in `workspace-block-config`.

## Texture Atlas (static named regions)

A generic **Texture Atlas** is a still-image Asset for static props, UI, particles, or environment
textures. Asset search/get results mark it \`imageClass: "texture-atlas"\` (never guess from the
filename) and expose its compact \`metadata.imageAtlas\` manifest:

```json
{
  "imageAtlas": true,
  "version": 1,
  "width": 2048,
  "height": 1024,
  "padding": 2,
  "regions": [
    { "name": "crate", "x": 2, "y": 2, "width": 256, "height": 256, "pivot": { "x": 0.5, "y": 0.9 } }
  ]
}
```

Use the exact named region instead of guessing a grid. Convert its top-left pixel rectangle to
Babylon UVs with the shared helper, preferably after the texture is ready so `getSize()` reports
the decoded PNG/KTX2 size. When swapping displayed tiles, apply the region's optional pivot so
the registered point stays on the gameplay origin (legacy regions without `pivot` keep cell-center):

```typescript
import { atlasRegionPivotOffset, atlasRegionToUv } from '@/lib/engine/babylon/sprite-sheet-uv'

const region = atlasAsset.metadata.regions.find((item) => item.name === 'crate')
if (!region) throw new Error('Texture Atlas region "crate" is missing')
const size = texture.getSize()
const uv = atlasRegionToUv(region, size.width, size.height)
texture.uOffset = uv.uOffset
texture.vOffset = uv.vOffset
texture.uScale = uv.uScale
texture.vScale = uv.vScale
const offset = atlasRegionPivotOffset(region)
mesh.setPivotPoint(new BABYLON.Vector3(offset.x, offset.y, 0))
```

Create or clone a texture per independently selected region; Babylon texture offsets mutate that
texture instance. Use the Asset's returned `storageKey` (never the signed `url`, which expires) and
pair its optional `ktx2Url` as the compressed choice/fallback via `loadPreferredTexture` (see
**Plain image textures** below).

Generic Texture Atlases are **not** Action Texture Atlases: do not treat `metadata.imageAtlas`
regions as Sprite clips and do not invent clips or frame timing. Sprite clips only come from
Primary sheets with `imageClass: "action-texture-atlas"` (`metadata.spriteAtlas`). A `*-sprite-atlas.png` filename
without that `imageClass` is just a still. Member sheets share that `imageClass` but have
`kind: "sprite-atlas-member"` — link the Primary, not the member.

## Plain image textures (PNG + KTX2 sidecar)

A library texture is a Content Asset pin: append it to `content.json` `assetRefs[]` (with the
search/get `ktx2Url` on the pin) and call `this.loadAssetRefTexture(pin, { textureFormat })`. It
pairs the pin `url` with its `ktx2Url` and goes through `loadPreferredTexture`. Never put a
`projects/…` key in a custom Content field or in Block code for this.

```typescript
const grass = getContentAssetRef(this.config.assetRefs, 'wallGrass')
const texture = await this.loadAssetRefTexture(grass, { textureFormat: 'auto' }) // 'png' forces PNG
if (texture) {
  material.diffuseTexture = texture
}
```

Call `loadPreferredTexture` from `@/lib/engine/babylon/load-preferred-texture` directly only for
Level art keys. Never call `new BABYLON.Texture(pngUrl)`.

`loadPreferredTexture` prefers the sidecar (`auto` / `ktx2`), forces Babylon's KTX2 loader
(including Playground blob URLs that lost `.ktx2`), re-signs storage URLs, and falls back to PNG
if the sidecar fails. On a pin, the sidecar is the pin's `ktx2Url`, exactly as search/get
returned it.

Playground KTX2-only packaging still keys off sprite-model / Sheet-profile `textureFormat: "ktx2"`
plus sidecar — custom parameter pairs are loaded as KTX2 at runtime but are not PNG-stripped by
that rewrite. In Build mode, pin existing Sheet profile clips and sprite models with the
`set_texture_format` Workspace assets tool (`mcp__workspace_assets__set_texture_format`) — do not
invent or replace `sheets[]`, and do not pin HUD / `GUI.Image`. Sprite-model-only
`textureFormat` is not enough for atlas-linked Sheet profiles.

Do **not** use this helper for HUD or `GUI.Image` — those are HTML/`<img>` / Babylon GUI paths and
cannot decode KTX2. Leave HUD `imageUrl` as PNG.

## One upload per image, one sampling mode

`loadPreferredTexture` and `mountSpriteCharacter` share one GPU upload per image URL. Its
sampling mode is set by the first load and shared by every texture on it: `updateSamplingMode`
on one sprite changes it for all of them. Pick the mode when loading — pass `samplingMode` to
`mountSpriteCharacter` (for example `BABYLON.Texture.BILINEAR_SAMPLINGMODE` for smooth sprite
edges) and the same mode to any preload of that sheet — and do not switch it after mount or every
frame. A raw `new BABYLON.Texture(url)` bypasses the sharing and uploads the image again; on
phones those copies run Safari out of memory.

# Characters in a Babylon.js Block

Three.js Blocks use the Animator section of `workspace-block-runtime-three` instead. Texture loading and Texture Atlas regions are in `workspace-block-textures`.

## Characters

| Character type | Pin | Animator runtime | Per-frame tick |
|---|---|---|---|
| 2D sprite sheet | `action-texture-atlas` | `mountSpriteCharacter` (kit `SpriteAnimator` inside) + owned clip table | `handle.update(dtMs)` + `handle.applyCurrentFrame(facing)` |
| 3D skinned GLB | `model` | `BabylonAnimator` over `loadAssetRefModel` groups | none — `BabylonAnimator` self-ticks |

Both read the same `AnimatorController` JSON shape. `mountGlbCharacter` and `content.sheetProfiles` / `rigProfiles` are deprecated. `mountSpriteCharacter` is **not** deprecated: it is the kit's Action Sheet mount.

### Action Sheet characters (2D sprites)

Pin the Action Sheet view pack **Primary** as one `action-texture-atlas` row (with `packSheets[]` for a Multi-sheet pack); never pin Member sheets. The Animator graph is a TypeScript constant in an owned module (e.g. `./EmptyBlock/sprite-clips.ts`); its clip states use the Asset's action names. **Play it with the kit mount:** `spriteCharacterSheetsFromPin(pin)` builds a row for every clip range of the pinned Asset version (ranges, `frameMs`, textures and trimmed `frames` all come from the pin) and `mountSpriteCharacter` loads textures (KTX2-aware), runs the `SpriteAnimator`, and writes UVs and the trimmed-frame quad, for grid and trimmed sheets and clips split across textures.

```typescript
import type { AnimatorController } from '@/lib/engine/babylon/animator-controller'
import { mountSpriteCharacter, spriteCharacterSheetsFromPin } from '@/lib/engine/babylon/sprite-character'

export const HERO_ANIMATOR: AnimatorController = { parameters: [{ id: 'speed', type: 'float', default: 0 }], layers: [{
  id: 'body', stateMachine: { entry: 'idle', states: [
    { kind: 'clip', id: 'idle', clip: 'idle', loop: true, transitions: [{ to: 'walk', conditions: [{ param: 'speed', op: 'greater', value: 0 }] }] },
    { kind: 'clip', id: 'walk', clip: 'walk', loop: true, transitions: [{ to: 'idle', conditions: [{ param: 'speed', op: 'lessOrEqual', value: 0 }] }] },
  ] } }] }

// initialize(): heroPlane is a unit plane (CreatePlane(name, { size: 1 })) with a StandardMaterial
const pin = getContentAssetRef(this.config.assetRefs, 'heroSheet')
if (!pin) throw new Error('heroSheet pin missing')
this.hero = await mountSpriteCharacter({ scene: this.scene, mesh: this.heroPlane,
  profile: { sheets: spriteCharacterSheetsFromPin(pin, { clips: { walk: { facesPositiveX: false } } }), animator: HERO_ANIMATOR, frameWorldSize: 2 },
  trackAssetLoad: (p) => this.trackAssetLoad(p), isDisposed: () => this._isDisposed })
// update(): once per rendered frame
this.hero.animator.setFloat('speed', Math.abs(this.velocityX))
this.hero.update(deltaTime * 1000)
this.hero.applyCurrentFrame(this.velocityX < 0 ? -1 : 1)
// dispose(): this.hero.dispose() keeps the mesh
```

**Rules:**
- Never write frame ranges, grids or `frameMs` in code. The pin's `clips` are the pinned version's ranges, so re-pinning a version with new ranges needs no code change. The second argument only carries authoring: `facesPositiveX` and per-clip `{ facesPositiveX, moveSpeedScale, textureFormat, enabled }`. Read lengths with `clipFrameCount`, never hard-code them.
- Every Action Sheet operation goes through the handle. Never build a sprite mount or import `SpriteAnimator`, `frameToSpriteUv`, `sheetLayout`, `frameToSpriteQuad`, `atlasFrameLayout` or `resolveSheetSegmentForFrame` into Block code. If the handle lacks something, stop and say what. It covers:
  - **Animator playback:** `update(dtMs)` + `applyCurrentFrame(facing)`.
  - **Passes the Block times itself** (turn, scripted pose): `applyFrame(clip, frameIndex, facing)` draws any clip's frame (clip-relative, across its textures) without touching the Animator; `clipFrameCount(clip)` gives its length. Prefer an Animator clip state when the timing can live in the graph.
  - **Measuring** (silhouettes, foot lines, shadows, size match): `getFrameGeometry(clip, frameIndex, facing)` / `getCurrentFrameGeometry(facing)` give `cropRect` (pixels in the texture), `tileRect` (where they sit in the tile), `quad` (on the unit plane), `uv` and `texture`. Never compute grid cells or trimmed `x`/`y`/`ox`/`oy` yourself.
- Clips on several Action Sheets (a reaction on its own pin) join one profile: `sheets: [...spriteCharacterSheetsFromPin(runPin), ...spriteCharacterSheetsFromPin(surprisePin)]`. Every facing whose Animator can play a reaction needs its rows.
- Never write `clips` or `frames` (trimmed rects) on a pin. After you re-pin (`assetVersionId`, `versionNumber`, `url`, `ktx2Url`, `packSheets[].url`) the platform fills both from the version right after your Write or Edit; re-read the file.
- The mount's quad writer composes with Block code that crops or rewrites the plane (water/bush crops, subdivided planes). Never write trimmed-frame vertex code.
- Prefer one handle per mesh. When several must share one (a handle per facing, each on its own Action Sheet), create one `createSpriteFrameQuadWriter(mesh)` (`@/lib/engine/babylon/sprite-sheet-uv`), pass it as `quadWriter` to each mount, and `restore()` it on teardown. A second writer cuts the next frame down to where the two frames overlap.
- If a pin's texture size doesn't match its grid and the pin has no `frames`, the trimmed layout was lost. Tell the user to rebuild the atlas (Edit Texture Atlas → add to canvas → Save as new version); never guess a grid from the pixels.
- Call `update(deltaTime * 1000)` exactly **once per rendered frame** with its real delta, never from fixed-step sub-steps, a constant dt or your own timer: `SpriteAnimator` snaps clip time to whole display refreshes.
- `set_texture_format` (`mcp__workspace_assets__set_texture_format`) pins `textureFormat` on existing Sheet profile clips. Pins carry their sidecar on `ktx2Url` / `packSheets[].ktx2Url`.

### Rigged GLB characters (3D)

Pin the GLB as a `model` row, load it with `loadAssetRefModel`, and drive its stopped `animationGroups` with a `BabylonAnimator` built from an owned Animator graph constant (e.g. `./EmptyBlock/rig-character.ts`). `BabylonAnimator` self-ticks — no per-frame `update()` call.

```typescript
import { BabylonAnimator, type AnimatorController } from '@/lib/engine/babylon/animator-controller'

const PLAYER_ANIMATOR: AnimatorController = {
  parameters: [{ id: 'isDragging', type: 'bool', default: false }],
  layers: [{ id: 'body', stateMachine: { entry: 'idle', states: [{ kind: 'clip', id: 'idle', clip: 'IdleRight', loop: true }] } }],
}

private async buildPlayer(): Promise<void> {
  const player = await this.loadAssetRefModel(getContentAssetRef(this.config.assetRefs, 'player'), 'player')
  if (!player) return
  player.root.position.set(PLAYER_START.x, PLAYER_START.y, PLAYER_START.z)
  this.playerAnimator = new BabylonAnimator(this.scene, PLAYER_ANIMATOR, (_layerId, clip) =>
    player.animationGroups.filter((group) => group.name === clip)
  )
  this.playerAnimator.setBool('isDragging', false)
}

dispose(): void {
  this.playerAnimator?.dispose()
  this.playerAnimator = null
}
```

**Rules:**
- Clip names in Animator states must match GLB `AnimationGroup.name` values.
- Per-layer bone masks: split groups by target bones in your own module. Read `splitAnimationGroupsForRigProfile` in `@/lib/engine/babylon/rig-animation-pipeline` for the approach.
- Bone attachments: pin each accessory GLB as its own `model` row, load it with `loadAssetRefModel`, and parent it with `root.attachToBone(bone, skinnedMesh)`.