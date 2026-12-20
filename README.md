# Sword Slasher 2: Shadow Link's Awakening

> **BEJSON 105 Data-Driven Action RPG Engine & Multi-Runtime Simulation Platform**  
> **Release Version:** `300` · **BEJSON Format:** `105 / 105a (Schema v2.0.0-105)` · **App Version:** `1.0.68` · **Author:** Elton Boehnen

[![Runtime](https://img.shields.io/badge/React-19.0.1-DE2626?style=for-the-badge&logo=react&logoColor=white)](package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-Engine-000000?style=for-the-badge&logo=typescript&logoColor=white)](src/engine/bejsonEngine.ts)
[![BEJSON](https://img.shields.io/badge/BEJSON-105a%20Pure%20Data-DE2626?style=for-the-badge)](game_data/raw/manifest/105a.mfdb.bejson)
[![Parity](https://img.shields.io/badge/Engines-TS%20%7C%20Vanilla%20JS%20%7C%20Standalone-FFFFFF?style=for-the-badge&labelColor=000000)](Engines/)

**Sword Slasher 2: Shadow Link's Awakening** is a top-down, 2.5D action-RPG simulation platform architected around an ironclad separation between simulation engine code and game data. Every level chunk, sector tile matrix, combat weapon tier, tunic defense rating, shield absorption ratio, actor archetype, cooperative cutscene opcode, dialog tree, weather VFX preset, procedural audio synthesis spec, and quest milestone resides strictly inside decoupled **BEJSON 105 / 105a** tabular matrices under `game_data/raw/` (mirrored identically under `public/data/`).

Active parity runtimes compile and execute the exact same dataset across **React + TypeScript (`src/`)**, **Vanilla JavaScript (`Engines/JS/`)**, and a **Single-File Offline HTML Package (`Engines/Experimental/Compiled/standalone-game.html`)** built by `Engines/Experimental/Compiler/Compile.py`.

---

## Visual Tour (Live Playwright Captures)

| Title Screen & Launcher | Prologue Awakening Cutscene | Shadow Cave Home Base (`0x00`) |
| :---: | :---: | :---: |
| ![Intro Title Screen](Images/React_App/01_intro_title_screen.png) | ![Prologue Awakening Cutscene](Images/React_App/02_prologue_awakening_cutscene.png) | ![Shadow Cave Home Base](Images/React_App/03_shadow_cave_home_base.png) |

| Overworld Sector `0x1B` | Mode-7 Spatial Map (`8x8`) | `SELECT` System & Debug Modal |
| :---: | :---: | :---: |
| ![Overworld Sector 0x1B](Images/React_App/04_overworld_sector_0x1B.png) | ![Spatial World Map 8x8](Images/React_App/05_spatial_map_overworld_8x8.png) | ![SELECT Settings Debug Modal](Images/React_App/06_select_settings_debug_modal.png) |

---

## Table of Contents

1. [Core Design Philosophy & Architectural Mandates](#1-core-design-philosophy--architectural-mandates)
2. [Canonical Story & World Geography (*The Sacred Realm Nexus*)](#2-canonical-story--world-geography-the-sacred-realm-nexus)
3. [Detailed Main Features & Gameplay Subsystems](#3-detailed-main-features--gameplay-subsystems)
4. [Cutscenes, Quests, Triggers & Dialog Director Reference](#4-cutscenes-quests-triggers--dialog-director-reference)
5. [Game Engine Internals, Rendering Pipeline & Codebase Inventory](#5-game-engine-internals-rendering-pipeline--codebase-inventory)
6. [BEJSON 105 Dataset & Schema Catalog (`39` Tables)](#6-bejson-105-dataset--schema-catalog-39-tables)
7. [Multi-Engine Parity & Experimental Standalone Compiler](#7-multi-engine-parity--experimental-standalone-compiler)
8. [Controls, Keybindings & Gamepad Ergonomics](#8-controls-keybindings--gamepad-ergonomics)
9. [Local Development, Compilation & Playwright Verification](#9-local-development-compilation--playwright-verification)
10. [Attribution & License](#10-attribution--license)

---

## 1. Core Design Philosophy & Architectural Mandates

### 1.1 Pure Simulation Runtime vs. Pure Data Separation
The foundational mandate of **Sword Slasher 2** is absolute elimination of hardcoded game logic and content from engine source code:
- **Zero Hardcoded Balance or Maps in `.ts` / `.js`:** Vitality constants (`hp_per_heart = 4`, `default_max_hp = 120`), weapon reach (`22px`–`32px`), charge multipliers (`1.4x` / `1.8x`), shield absorption curves (`60%`–`90%`), tile collision flags, cutscene opcode timelines, weather VFX tint profiles, and synth frequency envelopes are hydrated dynamically at engine boot from `game_data/raw/` (`public/data/`).
- **Data-Agnostic Execution:** Rebalancing boss HP, expanding overworld maps, introducing new storm VFX presets, or scripting branching herald encounters requires editing BEJSON schemas rather than modifying physics or rendering modules.
- **UUID-Keyed Relational Integrity:** Tables cross-link through canonical UUIDv4 foreign keys (`port_source_lvl_uuid_fk`, `obj_lvl_uuid_fk`, `biome_base_tile_uuid_fk`) alongside human-readable slug codes (`lvl_slug_code`, `cs_slug_code`, `dlg_slug_code`).

### 1.2 $O(1)$ Field Map Cache & Boundary-Layer Sanitization
All BEJSON table ingestion across TypeScript and JavaScript enforces strict named-column caching:
- **No Positional Array Indexing:** Record cells are never read via fragile integer offsets such as `row[4]`. Every loaded document builds an $O(1)$ `fieldName -> columnIndex` dictionary via `bejsonCore.buildFieldMapCache()` and accesses values strictly through `bejsonCore.getFieldValue()`.
- **Boundary-Layer Trimming:** Whitespace on field descriptor names and string cell boundaries is sanitized prior to cache generation so malformed delimiters never break column resolution.

### 1.3 Immutable Core Libraries & Domain Adapter Boundary
- **Frozen Core Suites:** Official BEJSON Core libraries live untouched in `src/lib/Lib_TS/Core/`, `src/lib/lib_js/Core/` (`12` mirrored specs including `bejson_core`, `bejson_validator`, `bejson_chunking`, `bejson_schema`, `bejson_state`, `bejson_secure_zip`, `mfdb_core`, `mfdb_validator`), and `src/lib/Lib_PY/Core/`.
- **Non-Frozen Adapter Layer:** Engine-facing helpers (`BejsonCoreEngine` + shared `bejsonCore` singleton) live inside `src/lib/lib_bejson_Gaming_core_adapter.ts` and `src/lib/lib_js/lib_bejson_Gaming_core_adapter.js`. Both `Engines/JS/main.js` and `lib_bejson_Gaming_engine.js` resolve the exact same adapter module so cache state stays unified without mutating frozen Core files.

### 1.4 Strict Main World vs. Debug World Isolation
- **Main Game World Governance:** `shadow_cave`, `overworld_grid`, `ganons_tower`, and the sealed dimensional realms (`dim_*_overworld`) only execute canon-aligned story events, quests, triggers, and scripted beats.
- **Debug World Sandbox (`debug_chamber`):** An isolated `64x64`-tile (`1024x1024 px`) experimentation sandbox toggled via `SELECT -> DEBUG MODE SWITCH` or `[1]` in standalone runtimes. Inside `debug_chamber`, developers test 4-tier upgrade chests, multi-actor A* pathfinding choreography, SNES PPU FX reels, branching choice oracles, Storm VFX labs, and Dialog Cinematic presets. Turning Debug Mode off restores the exact saved Main World realm, player position, and filtered quest UI (`DEBUG_TRIAL` hides outside Debug Mode).

### 1.5 Neo-Gothic Tri-Color UI & Handheld Ergonomics
- **Palette:** Strict **Pure Black (`#000000`)**, **Pure White (`#FFFFFF`)**, and **Vivid Malice Red (`#DE2626`)** contrast tokens paired with dark zinc surfaces (`#09090b` / `#18181b`), optional CRT scanlines, and strict zero-black-text-on-red legibility rules.
- **Handheld Controller Layout (`GamepadDeck.tsx`):** Positions a circular 360° analog thumbstick (`6px` deadzone, `38px` clamping radius) on the left, compact vertically stacked pill `START` and `SELECT` buttons in the center column, and an enlarged touch-precision `X / Y / B / A` diamond on the right with zero extraneous caption labels.

### 1.6 Active Runtime Parity Policy
- **Active Parity Targets:** **React + TypeScript (`src/`)**, **Vanilla JavaScript (`Engines/JS/`)**, and **Experimental Standalone HTML (`Engines/Experimental/`)**.
- **On-Halt Target:** `Engines/PY/` (Python/Flask runtime mirror) is explicitly placed **on halt** per `AGENTS.md` and excluded from active parity remediation while `Engines/Experimental/Compiler/Compile.py` remains actively maintained for Python dataset bundling.

---

## 2. Canonical Story & World Geography (*The Sacred Realm Nexus*)

### 2.1 Lore Foundation: Temporal Scars of the Master Sword
Within *Sword Slasher 2*, the **Sacred Realm** sits outside linear time and mirrors the corrupted heart of **Ganon**, who rules the Dark World from **Ganon's Tower** while wielding the **Triforce of Power**. Whenever a Hero across any timeline pulls the **Master Sword** from its pedestal, the act tears a glowing **temporal scar** through the barrier between dimensions. Eliminating a single Hero accomplishes nothing because both the Spirit of the Hero and the Blood of the Goddess constantly reincarnate across eras. Forged from pure Dark World malice, **Shadow Link** serves as Ganon's surgical executioner—stepping through each unlocked rift to strike before a Hero's legend hardens, claim the blade, and break each timeline's seal permanently.

### 2.2 Playable Realms, Registered Worlds & Portals

#### Registered Levels (`levels.105.bejson` — `8` Worlds)
| Level Slug | Display Title | Dimensions | Role & Progression State |
| :--- | :--- | :---: | :--- |
| `shadow_cave` | `[GAME WORLD 1] Shadow Cave (Home Base)` | `32x32` (`512x512 px`) | Awakening sanctuary (`Supertile 0x00`), pentagram altar, skull braziers & exit arch |
| `overworld_grid` | `[HOME WORLD] Corrupted Hyrule (Dark World)` | `256x256` (`4096x4096 px`) | `8x8` (`64`-sector) corrupted Dark World anchoring campaign progression |
| `ganons_tower` | `[HOME WORLD] Ganon's Tower — Chamber of Rifts` | `32x32` (`512x512 px`) | Throne hub overlooking four dormant temporal rift pedestals (`Worlds 1–4`) |
| `debug_chamber` | `[DEBUG DOMAIN] Item & Feature Test Chamber` | `64x64` (`1024x1024 px`) | Sandbox test ground housing upgrade chests, Storm Lab, Dialog FX, PPU FX & A* Pad |
| `dim_oot_overworld` | `[WORLD 1] Era of the Hero of Time (Ocarina of Time)` | `256x256` (`4096x4096 px`) | Schema-registered (`enabled: false`) — Temple of Time / ruined Castle Town branch |
| `dim_ww_overworld` | `[WORLD 2] The Great Sea (The Wind Waker)` | `256x256` (`4096x4096 px`) | Schema-registered (`enabled: false`) — Sunken Hyrule & unprayed Master Sword |
| `dim_alttp_overworld` | `[WORLD 3] The Golden Land (A Link to the Past)` | `256x256` (`4096x4096 px`) | Schema-registered (`enabled: false`) — Light mirror Hyrule, Lost Woods & Sanctuary |
| `dim_tp_overworld` | `[WORLD 4] The Twilight Era (Twilight Princess)` | `256x256` (`4096x4096 px`) | Schema-registered (`enabled: false`) — Sacred Grove & Hero's Shade martial legacy |

#### Portal Network (`portals.105.bejson` — `4` Active Transitions)
| Portal Slug | Origin Level & Tile | Destination Level & Spawn Tile | Trigger Condition |
| :--- | :--- | :--- | :--- |
| `shadow_cave_exit_to_overworld` | `shadow_cave` `(16, 30)` | `overworld_grid` `(112, 114)` [Sector `0x1B`] | `STEP_ON_TILE` |
| `overworld_entry_to_shadow_cave` | `overworld_grid` `(112, 112)` [Sector `0x1B`] | `shadow_cave` `(16, 28)` | `STEP_ON_TILE` |
| `overworld_to_ganons_tower` | `overworld_grid` `(144, 112)` [Sector `0x1C`] | `ganons_tower` `(16, 28)` | `STEP_ON_TILE` |
| `ganons_tower_exit_to_overworld` | `ganons_tower` `(16, 30)` | `overworld_grid` `(144, 115)` [Sector `0x1C`] | `STEP_ON_TILE` |

### 2.3 Crafted Overworld Sectors (`overworld_sw_sectors.105a.bejson`) & Biomes
Each overworld sector spans `32x32` metatiles (`512x512 px`) encoded as `DENSE_MATRIX_32X32` terrain rows inside `overworld_sw_sectors.105a.bejson`, joined alongside quadrant matrices `overworld_grid_chunk_{0_2, 0_3, 1_2, 1_3}.105a.bejson`:

| Sector Hex | Grid `(X, Y)` | Display Title | Biome ID | Architectural Landmarks (`objects.105.bejson`) |
| :---: | :---: | :--- | :--- | :--- |
| **`0x1B`** | `(3, 3)` | Shadow Cave Highlands | `shadow_highlands` | Shadow Cave Exit Arch `(112, 112)`, Highland Waystones, Path Torch |
| **`0x1C`** | `(4, 3)` | Ganon's Tower — Dark Pinnacle | `ganons_tower_spire` | Crimson Waystone `trg_ow_tower_signpost`, Ganon's Tower Gatehouse Spire `(144, 111)` |
| **`0x23`** | `(3, 4)` | Obsidian Watchpath | `shadow_highlands` | Highland Watchtower Torch, Highland Ruin Pillar |
| **`0x28`** | `(0, 5)` | Gloomwood Highlands | `gloomwood_forest` | Gloomwood Obelisk `(13, 169)` |
| **`0x29`** | `(1, 5)` | Ruined Outpost & Crypt | `whispering_moor` | Ruined Outpost Arch `(48, 173)` |
| **`0x2A`** | `(2, 5)` | Weeping Marsh | `weeping_marsh` | Mire Ferry Dock Lantern, Bog Waystone |
| **`0x2B`** | `(3, 5)` | Cursed Crossroads | `dark_grass` | Crossroads Milepost (`109, 173`), South-West Gate Cairn |
| **`0x30`** | `(0, 6)` | Castle North Approach | `citadel_grounds` | Approach Arch & Torch Flanking |
| **`0x31`** | `(1, 6)` | Whispering Moorland | `whispering_moor` | Whispering Moor Monolith `(55, 199)` |
| **`0x32`** | `(2, 6)` | Crimson Fen & River Ford | `crimson_river_valley` | River Bridge Lantern & Reed Ford |
| **`0x33`** | `(3, 6)` | Sunless Orchard | `gloomwood_forest` | Sunless Grove Braziers |
| **`0x39`** | `(1, 7)` | Citadel East Bridge | `citadel_grounds` | Royal Bridge Banners (`45, 244` & `45, 250`) connecting East Bridge to Sector `0x38` |
| **`0x3A`** | `(2, 7)` | Sunken Harbor & Delta | `basalt_coast` | Sunken Harbor Wharf Beacon `(71, 250)` |
| **`0x3B`** | `(3, 7)` | Southern Basalt Coast | `basalt_coast` | Basalt Headland Lighthouse `(123, 239)` |

#### Registered Biomes & Procedural Audio Signatures (`biomes.105.bejson` — `12` Biomes)
| Biome Slug | Display Title | Climate | Drone Synth (`Hz` / Wave) | Footstep Pitch | Ambient Tint |
| :--- | :--- | :--- | :---: | :---: | :---: |
| `dark_grass` | Dark Hyrule Grassland | `OVERWORLD` | `65 Hz` `triangle` | `220 Hz` | `#0a1a0f` |
| `sanctuary_obsidian` | Ganon Obsidian Sanctuary | `DUNGEON` | `80 Hz` `sawtooth` | `350 Hz` | `#1b0505` |
| `subterranean_cave` | Deep Subterranean Cave | `SUBTERRANEAN` | `110 Hz` `sine` | `180 Hz` | `#0c0a09` |
| `desert_sand` | Gerudo Dark Sands | `FOREST` | `55 Hz` `sine` | `140 Hz` | `#1c1107` |
| `shadow_highlands` | Shadow Cave Highlands | `OVERWORLD` | `62 Hz` `sawtooth` | `260 Hz` | `#2b0808` |
| `gloomwood_forest` | Gloomwood Highlands | `FOREST` | `68 Hz` `triangle` | `195 Hz` | `#062418` |
| `weeping_marsh` | Weeping Marsh | `OVERWORLD` | `54 Hz` `sine` | `150 Hz` | `#0b2326` |
| `whispering_moor` | Whispering Moorland | `OVERWORLD` | `58 Hz` `triangle` | `210 Hz` | `#1b172a` |
| `crimson_river_valley` | Crimson River Valley | `OVERWORLD` | `64 Hz` `sine` | `225 Hz` | `#0d1f36` |
| `basalt_coast` | Southern Basalt Coast | `OVERWORLD` | `50 Hz` `sine` | `145 Hz` | `#0a1526` |
| `citadel_grounds` | Conquered Citadel Ruins | `OVERWORLD` | `72 Hz` `triangle` | `290 Hz` | `#1f0d12` |
| `ganons_tower_spire` | Ganon's Tower — Dark World Pinnacle | `DUNGEON` | `52 Hz` `sawtooth` | `310 Hz` | `#1c0408` |

### 2.4 Dual Narrative Climax Roadmap (*The Dark Convergence*)
- **The Loyalist Ending:** Surrender all four claimed Master Swords into the pedestals of Ganon's Tower (`ganons_tower`) so Ganon absorbs Wisdom and Courage and plunges all timelines into eternal Dark World night.
- **The Usurper Ending:** Absorbing Heroic resonance from four corrupted Master Swords reveals Shadow Link as the sole remaining threat capable of slaying Ganon—culminating in an optional final boss confrontation at Ganon's Throne using a corrupted Master Sword.

---

## 3. Detailed Main Features & Gameplay Subsystems

### 3.1 Intro Launcher & Animated BEJSON Matrix Canvas (`IntroStartScreen.tsx`)
Players launch onto a full-bleed `800x500` HTML5 animated canvas drawing drifting crimson perspective grids and floating isometric red cubes synchronized with a procedural sawtooth Ganon lead and sub-bass theme:
- **START GAME:** Loads `shadow_cave` and starts `cs_shadow_awakening` (`Prologue: The Breach`).
- **ABOUT / META-UI:** Opens the 3-tab author, release notes, and raw BEJSON asset inspector (`MetaUIModal.tsx`).
- **SYSTEM MENU SWITCH (`ON` / `OFF`):** LED toggle controlling whether the floating **SYSTEM MENU** button (`FlaskSystemModal.tsx`) appears on screen.
- **AUDIO (`ON` / `MUTED`):** Immediate mute toggle synchronized with `SoundEngine`.

### 3.2 Cooperative Cutscene Director VM & SNES PPU Renderer
Powered by `CutsceneDirectorVM` (`lib_bejson_Gaming_cutscene_vm.ts`) and `CutscenePpuRenderer` (`lib_bejson_Gaming_cutscene_renderer.ts`), cutscenes execute non-blocking frame-stepped opcode timelines read from `cutscenes.105a.bejson`:

| Opcode / Effect | Visual & Simulation Mechanics | Schema Parameters |
| :--- | :--- | :--- |
| `EYELID_WIPE` | Smooth top/bottom black sclera eyelids (`0..1`) with glowing crimson eyes | `target_open`, `frames`, `glow_eyes` |
| `AMBIENT_LIGHT` | Room darkness mask (`0..1`) perforated by flickering torch/pedestal point pools | `target_darkness`, `lit_lights`, `light_radius_scale` |
| `FLOOR_SIGIL` | World-space glowing pentagram circles & 5 individually lit ritual candles | `style`, `world_x`, `world_y`, `radius`, `lit_candles` |
| `SCENE_OVERLAY` | Full-canvas golden illusion scene (`BED_ILLUSION`) with progressive scan-glitch offset | `mode`, `target_alpha`, `glitch_intensity` |
| `MOSAIC_PULSE` | SNES PPU `$2106` 2x–16x block pixelation pulse via offscreen canvas downsampling | `max_block`, `frames` |
| `COLOR_MATH_TINT` | SNES PPU `$2131` CGADSUB color wash + multi-band horizontal subterranean fog | `color_hex`, `target_alpha`, `fog_bands` |
| `HDMA_WAVE` | Per-scanline horizontal sine wave distortion during awakening dream shatters | `amplitude_px`, `color_hex`, `frames` |
| `IRIS_WIPE` | Radial window wipe (`OPEN` / `CLOSE`) anchored to target world/player pixels | `mode`, `center_x`, `center_y`, `frames` |
| `PATHFIND_MOVE_ACTOR` | Non-blocking A* walk cycles driven by `GridPathfinder` walkability callbacks | `actor_id`, `target_tile_x`, `target_tile_y`, `speed_px` |
| `CAMERA_PAN_TO` / `RESET` | Interpolated camera pan independent of Shadow Link's world bounding box | `x`, `y`, `duration_frames` |
| `SHOW_BANNER` | Crimson-bordered cinematic title banner with timed fade out | `title`, `subtitle`, `frames` |
| `TRIGGER_VFX` / `CLEAR_VFX` | Activates or stops any preset inside `vfx_presets.105a.bejson` | `vfx_slug` |
| State Mutations | `SET_FLAG`, `CLEAR_FLAG`, `ADVANCE_STORYLINE`, `START_QUEST`, `COMPLETE_QUEST`, `GRANT_RUPEES`, `OPEN_DIALOG` | `flag`, `min_step`, `quest_slug`, `dialog_slug` |

- **Speed Toggle & Softlock Protection:** Cutscenes offer live `1x -> 2x -> 4x` playback acceleration (`cyclePlaybackSpeed()`) and safe skipping (`skipActiveCutscene()`), which atomically applies all pending state-mutation opcodes so flags and quest progressions never stall.

### 3.3 Context-Sensitive `[X]` Spatial World Map (`WorldMapOverlay.tsx`)
Pressed via `[X]` on the GamepadDeck (or `M` / `X` keys), `WorldMapOverlay` adapts dynamically between **Underworld** and **Overworld**:

| Underworld (`supertile_id` 4-Quadrant Inspector) | Overworld `8x8` Grid (`64` Sectors, Mode 7) |
| :--- | :--- |
| Inspects the single `512x512 px` (`32x32` metatile) interior divided into four `256x256 px` quadrants: **`NW (Q0)`**, **`NE (Q1)`**, **`SW (Q2)`**, and **`SE (Q3)`**. Marks Shadow Link's active quadrant and south portal coordinates. | Renders all `64` hex sectors (`0x00`–`0x3F`) across `4096x4096 px`, tinted by biome palette (`HIGHLANDS`, `GLOOMWOOD`, `MARSH`, `MOOR`, `COAST`, `CITADEL`), tracks visited sectors, computes live Mode-7 affine telemetry, toggles **`2D ORTHO`** vs **`MODE 7 TILT`** (`rotateX(22deg)`), and enables Debug-mode sector click travel. |

### 3.4 `[SELECT]` System & Debug Settings Overlay (`SettingsModal.tsx`)
Protected by button debounce to prevent open-and-close bounce, `[SELECT]` exposes three focused runtime tabs:
- **Tab 1 (`DEBUG`):** Master **DEBUG MODE SWITCH** (persists current Main World position and warps to `debug_chamber`), **Player Overrides** (`GOD: ON/OFF`, `FULL HEAL`, `REFILL AMMO`), **Quick Warp Locations** (`DEBUG AREA`, `SHADOW CAVE`, `OVERWORLD`, `CASTLE 0x38`, `GANON'S TOWER`), dormant Dimension realm buttons, live Storyline Counter / Flag counters, **REPLAY INTRO**, and **RESET STORY**.
- **Tab 2 (`DISPLAY`):** Toggles **CRT Scanlines Overlay** and global **Chiptune Soundscape Mute**.
- **Tab 3 (`API KEYS`):** Defaults to secure AI Studio server-side keys, paired with an explicit **`[ ] Enable External Custom Keys`** opt-in checkbox before accepting user-provided credentials.

### 3.5 `[START]` 2-Tab Equipment & Context Sub-Screen (`SubScreenOverlay.tsx`)

| Tab 1: `INVENTORY` (Tools Matrix, Gear Triad & Hearts) | Tab 2: `CONTEXT` (Context Arts, Rifts & Prophecy Log) |
| :---: | :---: |
| ![START Sub-Screen Inventory Tab](Images/React_App/07_start_subscreen_inventory.png) | ![START Sub-Screen Context Tab](Images/React_App/08_start_subscreen_context.png) |

Designed so every active slot, combat stat, heart container, rift seal, and quest objective fits cleanly within one viewport without verbose scrolling:
- **Header Switcher & Ammo Bar:** Switches cleanly between **`INVENTORY`** and **`CONTEXT`** (`Q` / `E` / `Tab`) next to live Rupees, Bombs, Arrows, and Small Keys.
- **Tab 1 (`INVENTORY`):**
  - **`4x3` `[Y]` Active Tools Matrix (`12` Slots):** Holds `Shadow Boomerang`, `Shadow Crossbow` (`30` bolts), and `Dark Bow & Arrows` (`30` arrows), plus `9` reserved expansion slots (including an added bottom 4-slot utility row) with crisp reticle brackets and an inline **Live Item Inspector**.
  - **Single-Row Combat Gear Triad:** Compact 3-column strip (**SWORD**, **ARMOR**, **SHIELD**) showcasing tier-authentic custom vector artwork (`EquipmentSpriteSvg.tsx`), corner **`LV.1`–`LV.4`** badges directly over each icon, and aggregate `ATK` / `DEF` / `BLK %` telemetry. Clicking any slot opens a clean inline selector strip allowing instant swapping between all unlocked tiers.
  - **Quartered Heart Piece Assembler:** Vector heart partitioned into four clockwise crimson segments (`TL -> TR -> BR -> BL`) paired with numeric quarter-heart readout (`hearts.exactHearts / totalHearts ♥`).
- **Tab 2 (`CONTEXT`):**
  - **`[A]` Contextual Action & Combat Arts:** Displays the live contextual `[A]` verb (`LIFT · TALK · PULL · DASH`), `[A/E] ACT`, `[B/J] SLASH` cadence/reach metrics, `[HOLD B] SPIN (1.8x)`, and `[SHIFT/L] GUARD`.
  - **Sacred Realm Rifts (`0/4 OPEN`):** Bespoke SVG medallions for all four future era portals (`OoT` Master Sword Pedestal, `WW` Great Sea Triforce & Wave, `ALttP` Sacred Triforce, `TP` Twilight Shard).
  - **Quests & Prophecy Log:** Real-time active/completed quest stages filtered automatically so `DEBUG_TRIAL` never appears inside Main World gameplay.

### 3.6 4-Tier Equipment, Quarter-Heart Combat & Perfect Parries
`BejsonCombatEngine` (`lib_bejson_Gaming_combat_engine.ts`) evaluates combat strictly from `weapons_combat_registry.105a.bejson`, `items.105.bejson`, and `actor_stats.105.bejson`:

#### Swords (`weapons_combat_registry.105a.bejson` — Base Player ATK: `20`)
| Tier | Slug | Display Name | Bonus ATK | Total ATK | Cadence | Reach | Visual Blade Motif |
| :---: | :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `LV.1` | `shadow_short_sword` | Shadow Short Sword | `+15` | `35` | `260 ms` | `22 px` | `#d4d4d8` Forged Steel |
| `LV.2` | `shadow_blade` | Shadow Knight's Blade | `+25` | `45` | `220 ms` | `25 px` | `#ef4444` Crimson Edge |
| `LV.3` | `obsidian_greatsword` | Obsidian Greatsword | `+40` | `60` | `190 ms` | `28 px` | `#7c3aed` Obsidian Violet |
| `LV.4` | `ganon_doom_blade` | Ganon's Malice Cleaver | `+65` | `85` | `160 ms` | `32 px` | `#DE2626` Dark World Malice |

#### Armors / Tunics (Base Player DEF: `8`)
| Tier | Slug | Display Name | Bonus DEF | Total DEF | Rarity |
| :---: | :--- | :--- | :---: | :---: | :--- |
| `LV.1` | `shadow_tunic` | Shadow Tunic | `+5` | `13` | `COMMON` |
| `LV.2` | `cobalt_mail_tunic` | Cobalt Chain Mail | `+12` | `20` | `UNCOMMON` |
| `LV.3` | `crimson_blood_mail` | Crimson Blood Mail | `+22` | `30` | `RARE` |
| `LV.4` | `void_sovereign_mail` | Void Sovereign Plate | `+35` | `43` | `LEGENDARY` |

#### Shields & Damage Formula (`ss2_combat_rules`)
| Tier | Slug | Display Name | Block Absorption | Knockback Resist | Rarity |
| :---: | :--- | :--- | :---: | :---: | :--- |
| `LV.1` | `shadow_shield` | Shadow Shield | `60%` | `40%` | `COMMON` |
| `LV.2` | `royal_kite_shield` | Royal Kite Shield | `72%` | `55%` | `UNCOMMON` |
| `LV.3` | `obsidian_shield` | Obsidian Ward Shield | `82%` | `72%` | `RARE` |
| `LV.4` | `malice_aegis_shield` | Malice Aegis Shield | `90%` | `88%` | `LEGENDARY` |

- **Quarter-Heart Resolution:** `hp_per_heart = 4` across `default_max_hp = 120` (`30` full hearts). Damage resolves as `max(1, round((attackerBase + weaponBonus) * affinityMult * chargeMult - (targetBase + tunicDefense)))`.
- **Affinity & Charge Multipliers:** `DARK -> HOLY` deals **`1.3x`** damage; holding `[B]`/`[J]` reaches **`1.4x`** (`HELD_2S`, `120` frames) and releases a full-radius **`1.8x`** **Whirlwind Spin (`SPIN`)**.
- **Directional Guard & Perfect Block:** Raising a shield (`Shift` / `L`) mitigates `60%`–`90%` incoming damage along facing vectors. Blocking within **`180 ms`** of impact scores a **Perfect Block (`100%` absorption)** with a **`30%`** chance to stagger attackers for `45` frames.

### 3.7 Reusable Weather, Lightning & Dialog Cinematic VFX Library (`BejsonVfxLibrary`)
Implemented identically in `lib_bejson_Gaming_vfx_library.ts` and `src/lib/lib_js/lib_bejson_Gaming_vfx_library.js`, `BejsonVfxLibrary` provides zero-allocation, reusable storm, lightning, and cinematic overlays triggerable from dialogs (`on_enter_vfx`), cutscenes (`TRIGGER_VFX`), world triggers, or Debug Chamber labs:
- **Pre-Allocated Particle & Geometry Pools:** `220` weather particles (`RAIN_LIGHT`, `RAIN_STORM`, `BLOOD_STORM`, `MIST_DRIFT`, `EMBER_ASH`), `56` ground splatter ellipses, `8` dual-ring shockwaves, and `4` procedural branching jagged lightning bolts with outer atmospheric glow.
- **Audio & Feedback Integration:** Automatically triggers `screenEffects` trauma shake/white flashes and `soundEngine.playThunderCrackSFX()` / `playShockwavePulseSFX()`.

#### Presets (`vfx_presets.105a.bejson`)
| Preset Slug | Display Title | Category | Weather Mode | Streaks | Lightning Interval | Shockwave Radius | Duration |
| :--- | :--- | :--- | :--- | :---: | :---: | :---: | :---: |
| `vfx_clear` | Clear Sky & Calm | `SYSTEM` | `NONE` | `0` | Off | `0 px` | Instant |
| `vfx_rain_light` | Shadow Drizzle | `WEATHER` | `RAIN_LIGHT` | `90` | Off | `0 px` | Looping (`-1`) |
| `vfx_rain_storm` | Obsidian Thunderstorm | `WEATHER` | `RAIN_STORM` | `180` | `2.1s – 4.6s` | `0 px` | Looping (`-1`) |
| `vfx_blood_storm` | Malice Blood Tempest | `WEATHER` | `BLOOD_STORM` | `165` | `2.5s – 5.2s` | `0 px` | Looping (`-1`) |
| `vfx_dialog_thunder_omen` | Thunder Omen Strike | `DIALOG_CINEMATIC` | `RAIN_STORM` | `145` | `2.8s – 5.5s` | `195 px` | `4.5s` |
| `vfx_dialog_shockwave` | Malice Shockwave Pulse | `DIALOG_CINEMATIC` | `EMBER_ASH` | `55` | Off | `220 px` | `3.5s` |
| `vfx_dialog_dream_mist` | Ethereal Awakening Mist | `DIALOG_CINEMATIC` | `MIST_DRIFT` | `48` | Off | `0 px` | `6.0s` |

#### VFX & Multi-Runtime Storm Parity (Live Playwright Captures)

| Debug Chamber Combat & VFX Pads (React) | Crimson Blood Storm & Enemy Alerts (Vanilla JS) | Blood Storm Parity (Experimental Standalone) |
| :---: | :---: | :---: |
| ![Debug Chamber Combat and VFX](Images/React_App/09_debug_chamber_combat_and_vfx.png) | ![Vanilla JS Blood Storm VFX](Images/JS_Engine/14_vfx_blood_storm.png) | ![Experimental Standalone Blood Storm](Images/Experimental_Engine/14_vfx_blood_storm.png) |

| Ganon's Tower — Chamber of Rifts (`ganons_tower`) |
| :---: |
| ![Ganon's Tower Nexus](Images/React_App/10_ganons_tower_nexus.png) |

### 3.8 Procedural Web Audio & Tier-Weighted Acoustics (`soundEngine.ts`)
Zero static `.mp3` / `.wav` files are bundled—`SoundEngine` (`1,143` lines) synthesizes every note, ambient drone, UI chime, and combat impact via Web Audio oscillators, noise buffers, and biquad filters hydrated from `audio_manifest.105a.bejson` and `biomes.105.bejson`:
- **Tier-Scaled Sword Sweeps (`playSlashSFX`):** `LV.1` cuts a nimble `2600Hz -> 880Hz` bandpass arc while `LV.4` cleaves a bass-heavy `680Hz -> 105Hz` sawtooth/lowpass roar.
- **Tier-Scaled Armor Impacts (`playArmorImpactSFX`):** Differentiates cloth/link deflects (`2150Hz`) on `LV.1` from dull sub-bass plate thuds (`130Hz -> 32Hz`) on `LV.3`/`LV.4`.
- **Cinematic & Weather SFX:** Synthesizes `playThunderCrackSFX()` (sharp whip-crack + 1.3s rolling sub rumble), `playShockwavePulseSFX()`, `playGanonCallSFX()`, `playHeartbeatSFX()`, `playTorchIgniteSFX()`, `playIllusionShatterSFX()`, per-biome ambient drones (`updateAmbientBiomeDrone`), and terrain footsteps (`playBiomeFootstep`).

### 3.9 Actors, 5-State Enemy AI & 10-Slot Ancilla Projectiles

#### Actor Archetypes (`actor_stats.105.bejson` — `6` Registered Classes)
| Slug | Role Title | Behavior Type | Alignment | HP | ATK | DEF | Speed | Hitbox | XP / Flags |
| :--- | :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| `player` | Shadow Link | `HERO_CONTROLLER` | `PLAYER` | `120` | `20` | `8` | `140 px/s` | `32x32` | Level-up `+10 HP / +5 ATK / +3 DEF` |
| `ganon` | Ganon (Dark Lord) | `BOSS_PHASED` | `FRIENDLY` | `999` | `50` | `20` | `0 px/s` | `48x48` | Static hub lord (`#DE2626`) |
| `zelda` | Princess Zelda | `STATIC_NPC` | `NEUTRAL` | `100` | `0` | `1` | `0 px/s` | `32x32` | Victory target (`500 XP`) |
| `villager` | Dark Hermit | `STATIC_NPC` | `FRIENDLY` | `50` | `0` | `2` | `40 px/s` | `32x32` | Hub & lore herald |
| `slime` | Cavern Slime | `MELEE_CHASER` | `HOSTILE` | `35` | `10` | `2` | `70 px/s` | `32x32` | `25 XP`, `knockbackForce: 1` |
| `guard` | Hyrule Royal Guard | `MELEE_CHASER` | `HOSTILE` | `60` | `15` | `5` | `90 px/s` | `32x32` | `50 XP`, `knockbackForce: 2` |

- **Deterministic Enemy State Machine:** Hostiles cycle through `IDLE`, `PATROL`, `AWARE` (exclaiming `!` above sprite upon spotting Shadow Link), `WINDUP` (expanding crimson attack telegraph ring), and `LUNGE`, with `invulnTimer` frames and impulse knockback decay.
- **10-Slot Ancilla Pool (`lib_bejson_Gaming_projectile_physics.ts`):** Handles `Shadow Boomerang` (`speed: 6.0`, `outwardTimer: 25`, `maxTimer: 100`, `boomerangCrushThrough` on breakables & pickup sweeping), `Shadow Crossbow` crimson bolts, and `Dark Bow` arrows with wall deflection and hitspark particles.

### 3.10 Meta-UI, System Compiler & Gemini AI Architect (`MetaUIModal` & `FlaskSystemModal`)
- **Mandatory 3-Tab Meta-UI (`MetaUIModal.tsx`):**
  1. **`About`:** Project attribution, semver (`1.0.68`), live dataset count (`39`), and System & Parity launch link.
  2. **`Change Log`:** Synchronized release and architecture changelog view.
  3. **`Assets`:** Live `.bejson` dataset selector with one-click **Copy**, **Save `.105.bejson`**, and **Save Schemas Bundle (`.json`)**.
- **5-Tab System Compiler Menu (`FlaskSystemModal.tsx`):**
  1. **`Builds`:** Compiles `compiled_game_bundle.105.bejson`, `Chunked_Engine_Data.104a.bejson.txt`, **`standalone-game.html`**, and **`Sword_Slasher_RPG_Engine_And_Data_Package.zip`** via `JSZip` and `/api/export/*`.
  2. **`Datasets`:** Searchable live record viewer and per-table download across all `39` datasets.
  3. **`Console`:** Streaming BEJSON validation and compilation telemetry.
  4. **`AI Architect`:** Interactive architectural advisor calling `POST /api/gemini/advisor` (`@google/genai`, supporting `gemini-4-hydrogen` default and `gemini-3.5-flash-lite`) injected with the live BEJSON manifest.
  5. **`Options`:** Persists engine runtime endpoints inside `localStorage` (`BEJSON_FLASK_CONFIG`).

---

## 4. Cutscenes, Quests, Triggers & Dialog Director Reference

### 4.1 Cutscene Inventory (`cutscenes.105a.bejson` — `8` Scripts)
| Cutscene Slug | Display Title | Level | Mode Type | Opcodes | Primary Purpose |
| :--- | :--- | :--- | :--- | :---: | :--- |
| `cs_shadow_awakening` | Prologue: The Breach | `shadow_cave` | `MAP_INTRO` | `55` | Eyelid glow, golden bedroom shatter (`MOSAIC` + `HDMA`), 5-candle pentagram ritual, cave herald dialog |
| `cs_castle_gate_cutscene` | Arrival at the South-West Citadel | `overworld_grid` | `LOCKING_CINEMATIC` | `13` | Royal Herald A* bridge patrol interception & Citadel challenge prompt |
| `cs_debug_intro` | Debug Engine Sandbox | `debug_chamber` | `MAP_INTRO` | `5` | Sets `dbg_intro_seen` & opens sandbox welcome banner |
| `cs_debug_pathfind_choreo` | A* Pathfinding Choreography | `debug_chamber` | `LOCKING_CINEMATIC` | `19` | Demonstrates `GridPathfinder` multi-tile movement & camera pan tracking |
| `cs_debug_ppu_showcase` | SNES PPU Special FX Reel | `debug_chamber` | `LOCKING_CINEMATIC` | `20` | Combined eyelid, mosaic, CGADSUB color math & fog verification reel |
| `cs_debug_mosaic_iris` | Mosaic + Iris Timing Cut | `debug_chamber` | `LOCKING_CINEMATIC` | `8` | Isolated `$2106` Mosaic pulse into circular Iris wipe transition |
| `cs_debug_color_math` | CGADSUB Storm & Wave | `debug_chamber` | `LOCKING_CINEMATIC` | `10` | Crimson CGADSUB storm flash + horizontal `HDMA_WAVE` distortion |
| `cs_ganons_tower_debrief` | Ganon's Tower — The Mandate | `ganons_tower` | `MAP_INTRO` | `15` | Throne approach pathfinding, Ganon camera pan & Sacred Realm mission briefing |

### 4.2 Trigger Matrix (`triggers.105a.bejson` — `17` Bound Hooks)
| Trigger Slug | Level | Hook Type | Action -> Target | Enabled | Bounds `(x, y, w, h)` |
| :--- | :--- | :--- | :--- | :---: | :--- |
| `trg_shadow_cave_awakening` | `shadow_cave` | `ON_MAP_LOAD` | `RUN_CUTSCENE -> cs_shadow_awakening` | Yes | Map Load (`!intro_cave_awakening_done`) |
| `trg_shadow_cave_altar` | `shadow_cave` | `ON_INTERACT` | `OPEN_DIALOG -> dlg_cave_altar` | No* | `(216, 112, 80, 56)` |
| `trg_castle_bridge_arrival` | `overworld_grid` | `ON_TOUCH` | `RUN_CUTSCENE -> cs_castle_gate_cutscene` | No* | `(224, 3870, 64, 34)` |
| `trg_castle_door_inspect` | `overworld_grid` | `ON_INTERACT` | `OPEN_DIALOG -> dlg_castle_door` | No* | `(236, 3804, 40, 44)` |
| `trg_ow_tower_signpost` | `overworld_grid` | `ON_INTERACT` | `OPEN_DIALOG -> dlg_ow_tower_signpost` | Yes | `(1872, 1792, 48, 48)` |
| `trg_ganons_tower_debrief` | `ganons_tower` | `ON_MAP_LOAD` | `RUN_CUTSCENE -> cs_ganons_tower_debrief` | Yes | Map Load (`!ganon_debrief_done`) |
| `trg_ganon_throne_talk` | `ganons_tower` | `ON_INTERACT` | `OPEN_DIALOG -> dlg_ganon_throne_hub` | Yes | `(208, 108, 96, 68)` |
| `trg_rift_pedestal_1` | `ganons_tower` | `ON_INTERACT` | `OPEN_DIALOG -> dlg_rift_pedestal_1` | Yes | `(160, 208, 48, 48)` |
| `trg_rift_pedestal_2` | `ganons_tower` | `ON_INTERACT` | `OPEN_DIALOG -> dlg_rift_pedestal_2` | Yes | `(304, 208, 48, 48)` |
| `trg_rift_pedestal_3` | `ganons_tower` | `ON_INTERACT` | `OPEN_DIALOG -> dlg_rift_pedestal_3` | Yes | `(160, 304, 48, 48)` |
| `trg_rift_pedestal_4` | `ganons_tower` | `ON_INTERACT` | `OPEN_DIALOG -> dlg_rift_pedestal_4` | Yes | `(304, 304, 48, 48)` |
| `trg_debug_chamber_intro` | `debug_chamber` | `ON_MAP_LOAD` | `RUN_CUTSCENE -> cs_debug_intro` | Yes | Map Load |
| `trg_debug_pathfind_pad` | `debug_chamber` | `ON_INTERACT` | `RUN_CUTSCENE -> cs_debug_pathfind_choreo` | Yes | `(560, 384, 64, 64)` |
| `trg_debug_ppu_console` | `debug_chamber` | `ON_INTERACT` | `RUN_CUTSCENE -> cs_debug_ppu_showcase` | Yes | `(384, 576, 64, 64)` |
| `trg_debug_quest_oracle` | `debug_chamber` | `ON_INTERACT` | `OPEN_DIALOG -> dlg_debug_quest_oracle` | Yes | `(576, 576, 64, 64)` |
| `trg_debug_storm_lab` | `debug_chamber` | `ON_INTERACT` | `OPEN_DIALOG -> dlg_debug_storm_lab` | Yes | `(240, 576, 64, 64)` |
| `trg_debug_dialog_vfx` | `debug_chamber` | `ON_INTERACT` | `OPEN_DIALOG -> dlg_debug_dialog_vfx` | Yes | `(240, 464, 64, 64)` |

*\*Story governance preserves sealed campaign beats (`enabled: false`) until explicitly unlocked per Main World confirmation rules.*

### 4.3 Quest Tracker & Condition/Effect Opcodes (`world_state.105a.bejson`, `quests.105a.bejson`, `dialogs.105a.bejson`)
- **Registered Quests (`3`):**
  1. `dark_prophecy_castle` (*The Sealed Citadel* · `MAIN_PROPHECY`) — Stages: `reach_castle_bridge` -> `inspect_castle_gate` -> `awaken_blood_crest`.
  2. `shadow_cave_lore` (*Echoes of the Home Base* · `DISCOVERY`) — Stage: `read_altar`.
  3. `dbg_sandbox_trials` (*Debug Engine Trials* · `DEBUG_TRIAL`, visible only in Debug Mode) — Stages: `loot_arsenal_chest` -> `run_astar_choreo` -> `run_ppu_fx_lab` -> `complete_se_oracle`.
- **17 World State Keys (`world_state.105a.bejson`):** Monotonic `storyline_step` (`0..40`), `12` persistent global boolean flags (`bit_index 0..11`, including `intro_cave_awakening_done`, `ganon_debrief_done`, `dbg_ppu_fx_tested`), `3` 16-bit room/sector bitmasks (`sector_0x38`, `supertile_0x00`, `debug_chamber`), and runtime `player_name` interpolation (`{player_name}`).
- **Condition AST (`ConditionEvaluator`):** Evaluates composable JSON boolean logic (`all`, `any`, `not`, `flag`, `eq`, `storyline`, `room_bit`, `quest`, `status`, `stage_eq`, `has_item`, `rupees`, `level`, `player_facing`).
- **State Effect Opcodes (`StateEffectOp` — `15` Mutations):** `SET_FLAG`, `CLEAR_FLAG`, `SET_STORYLINE`, `ADVANCE_STORYLINE`, `SET_ROOM_BIT`, `CLEAR_ROOM_BIT`, `SET_VAR`, `GRANT_RUPEES`, `START_QUEST`, `COMPLETE_QUEST`, `RUN_CUTSCENE`, `UNLOCK_ITEM`, `RESET_DEBUG_TRIALS`, `TRIGGER_VFX`, and `CLEAR_VFX`.
- **Dialog Styles (`19` Registered Dialog Graphs in `dialogs.105a.bejson`):** Supports `STANDARD_BOX`, `CINEMATIC_BANNER`, `INSCRIPTION_TABLET`, and `CHOICE_PROMPT` with node-level `on_enter_vfx` triggers and `{player_name}` interpolation:

| Dialog Slug | Presentation Type | Nodes | Initial Speaker | Role / Integration |
| :--- | :--- | :---: | :--- | :--- |
| `dlg_awakening_01_dark` | `CINEMATIC_BANNER` | `2` | Ganon's Voice | Opening dark-void monologue inside `cs_shadow_awakening` |
| `dlg_awakening_02_bed` | `STANDARD_BOX` | `2` | Ganon's Voice | Shatters the golden bedroom illusion (`BED_ILLUSION`) |
| `dlg_awakening_03_pentagram` | `STANDARD_BOX` | `2` | Ganon's Echo | Ignites five pentagram candles around Shadow Link |
| `dlg_cave_awakening` | `STANDARD_BOX` | `4` | Ganon's Echo | Introduces controls, sword prophecy & exit north/south briefing |
| `dlg_cave_altar` | `INSCRIPTION_TABLET` | `2` | Shadow Cave Altar | Lore inscription tablet on Shadow Cave obsidian shrine |
| `dlg_ow_tower_signpost` | `INSCRIPTION_TABLET` | `1` | Crimson Waystone | Sector `0x1C` direction marker leading toward Ganon's Tower |
| `dlg_ganon_tower_debrief` | `STANDARD_BOX` | `6` | Ganon · King of Evil | Sacred Realm Nexus campaign briefing inside Chamber of Rifts |
| `dlg_ganon_throne_hub` | `CHOICE_PROMPT` | `4` | Ganon · King of Evil | Interactive throne hub menu querying harvested blades & lore |
| `dlg_rift_pedestal_1` | `INSCRIPTION_TABLET` | `1` | Rift Pedestal I | Inspects sealed World 1 (`dim_oot_overworld` · Hero of Time) |
| `dlg_rift_pedestal_2` | `INSCRIPTION_TABLET` | `1` | Rift Pedestal II | Inspects sealed World 2 (`dim_ww_overworld` · Great Sea) |
| `dlg_rift_pedestal_3` | `INSCRIPTION_TABLET` | `1` | Rift Pedestal III | Inspects sealed World 3 (`dim_alttp_overworld` · Golden Land) |
| `dlg_rift_pedestal_4` | `INSCRIPTION_TABLET` | `1` | Rift Pedestal IV | Inspects sealed World 4 (`dim_tp_overworld` · Twilight Era) |
| `dlg_castle_herald` | `CHOICE_PROMPT` | `4` | Citadel Herald | Royal Herald confrontation at Citadel bridge (`Sector 0x38`) |
| `dlg_castle_door` | `CHOICE_PROMPT` | `3` | Grand Castle Door | Sealed gatehouse examination & Blood Crest resonance |
| `dlg_debug_ppu_menu` | `CHOICE_PROMPT` | `1` | SNES PPU Lab | Launches `cs_debug_ppu_showcase`, `cs_debug_mosaic_iris`, or `cs_debug_color_math` |
| `dlg_debug_quest_oracle` | `CHOICE_PROMPT` | `4` | Quest Oracle | Advances/resets `dbg_sandbox_trials` & grants test Rupees |
| `dlg_debug_choreo_report` | `STANDARD_BOX` | `2` | A* Director | Post-choreography pathfinding verification report |
| `dlg_debug_storm_lab` | `CHOICE_PROMPT` | `1` | Weather & Storm Lab | Cycles `vfx_rain_storm`, `vfx_rain_light`, `vfx_blood_storm`, or `CLEAR_VFX` |
| `dlg_debug_dialog_vfx` | `STANDARD_BOX` | `3` | Cinematic FX Demo | Fires `vfx_dialog_thunder_omen` -> `vfx_dialog_shockwave` -> `vfx_dialog_dream_mist` |

### 4.4 Debug Chamber & World Object Allocation (`objects.105.bejson` — `78` Props)
All static props, ritual braziers, chests, waystones, and sandbox testing stations live cleanly inside `objects.105.bejson` across all four active worlds:
- **`shadow_cave` (`22` objects):** Central summoning ritual altar, flickering candelabras, 4 skull braziers flanking the sanctuary, alcove pentagram sigils, 4 shadow pillars, and south exit arch `(16, 30)`.
- **`overworld_grid` (`24` objects):** Shadow Cave exterior arch `(112, 112)`, Highland Waystones, Crossroads Milepost `(109, 173)`, Gloomwood Obelisk `(13, 169)`, Ruined Outpost Arch `(48, 173)`, Whispering Moor Monolith `(55, 199)`, Royal Bridge Banners `(45, 244)`/`(45, 250)`, Sunken Harbor Wharf Beacon `(71, 250)`, Basalt Headland Lighthouse `(123, 239)`, and Ganon's Tower Gatehouse Spire `(144, 111)`.
- **`ganons_tower` (`18` objects):** Ganon's Throne `(15, 6)`, **four Rift Pedestals** (`(11, 14)`, `(20, 14)`, `(11, 20)`, `(20, 20)`), sanctuary candelabras, skull braziers, and exit doorway `(16, 30)`.
- **`debug_chamber` (`14` objects):**
  - **4-Tier Upgrade & Gear Chests:** `chest_upgrade_sword` `(17, 17)`, `chest_upgrade_armor` `(20, 17)`, `chest_upgrade_shield` `(23, 17)` (iteratively cycling `LV.1` -> `LV.4`), four Tunic chests (`chest_tunic_t1..t4`), plus `[Y]` weapon chests (`chest_boomerang`, `chest_crossbow`, `chest_debug_weapons`, `chest_debug_tools`, `chest_debug_bombs`, `chest_debug_elixirs`).
  - **Interactive Lab Triggers:** NE `A* Choreography Pad` `(560, 384)`, SW `Weather & Storm Lab` `(240, 576)`, Mid-West `Dialog VFX Lab` `(240, 464)`, South `SNES PPU FX Console` `(384, 576)`, and SE `Quest Choice Oracle` `(576, 576)`.

---

## 5. Game Engine Internals, Rendering Pipeline & Codebase Inventory

### 5.1 System Data Flow Architecture

```mermaid
flowchart TD
    RAW["game_data/raw/*.bejson (39 Tables)"] -->|Mirrored| PUB["public/data/*.bejson"]
    RAW -->|Compile.py --compile| COMP["Engines/Experimental/Compiled/standalone-game.html"]
    RAW -->|Relative JSON Fetch| JSE["Engines/JS/main.js"]
    PUB -->|bejsonEngine.bootEngine| CORE["bejsonCore (O(1) Field Map Cache)"]

    CORE --> WS["WorldStateManager & Quests"]
    CORE --> CE["BejsonCombatEngine"]
    CORE --> CVM["CutsceneDirectorVM + Triggers"]
    CORE --> VFX["BejsonVfxLibrary (Storm/Shockwaves)"]
    CORE --> SE["SoundEngine (Web Audio Synth)"]
    CORE --> SW["SpatialWorldEngine (64 Sectors / Mode 7)"]

    WS & CE & CVM & VFX & SW --> VP["GameViewport (2.5D Canvas Loop)"]
    VP --> TR["viewportTerrainRenderer"]
    VP --> ER["viewportEntityRenderer + viewportGearSprites"]
    VP --> HR["viewportHudRenderer"]
    VP --> PPU["CutscenePpuRenderer"]
    VP --> DECK["GamepadDeck + Overlays (START / SELECT / X)"]
```

### 5.2 Spatial Coordinate Bit-Shift Hierarchy
Implemented identically across `src/lib/lib_bejson_Gaming_spatial_world_engine.ts` and `src/lib/lib_js/lib_bejson_Gaming_spatial_world_engine.js`:
- **Metatile & Sector Scale:** `16x16 px` metatiles (`px >> 4`), grouped into `32x32`-metatile (`512x512 px`) Overworld Sectors and Underworld Supertiles.
- **Overworld `8x8` Mapping:** `sectorId = ((y >> 9) << 3) | (x >> 9)` spans `0x00`..`0x3F`. Shadow Cave threshold emerges onto **Sector `0x1B`** (`tile 112, 114` = `1792, 1824 px`); Ganon's Tower exterior arch lies east in **Sector `0x1C`** (`144, 112`); Citadel grounds lie southwest in **Sector `0x38`**.
- **Underworld 4-Quadrant Division:** `512x512 px` rooms split into `256x256 px` (`16x16` tile) quadrants (`Q0 NW`, `Q1 NE`, `Q2 SW`, `Q3 SE`) via `((y & 0x100) >> 7) | ((x & 0x100) >> 8)`.
- **Mode 7 Telemetry Projection:** Scales world coordinates linearly `(px * 1024) / 4096` into `[0..1023]` map telemetry space inside `[X] WorldMapOverlay`.

### 5.3 TypeScript React Client & Renderers (`src/engine/` & `src/components/`)
| File | Functional Responsibility |
| :--- | :--- |
| `src/App.tsx` | Root coordinator, Main World vs. Debug Chamber realm persistence, VFX callbacks & modal state |
| `src/engine/bejsonEngine.ts` | Loads all `39` BEJSON files, owns player position/vitals/inventory, portals & sector chunks |
| `src/engine/physicsEngine.ts` | 2D AABB solid tile collision sliding (`20x20 px` hero box) & knockback decay |
| `src/engine/soundEngine.ts` | Procedural Web Audio synth (`1,143` lines): tier-weighted weapon/armor SFX, thunder, drones & footsteps |
| `src/engine/viewportTerrainRenderer.ts` | Ground terrain caching, biome textures, obsidian floors, pentagram/portal graphics & torches |
| `src/engine/viewportEntityRenderer.ts` | Y-sorted 2.5D Shadow Link, Slime/Guard/NPCs, chests, pots, bushes, arrows, boomerangs & telegraphs |
| `src/engine/viewportGearSprites.ts` | Tier-distinct procedural Sword, Tunic & Shield canvas overlays attached to Shadow Link |
| `src/engine/viewportHudRenderer.ts` | Top canvas HUD strip: `[Y]` active tool slot, MP bar, Rupees/Bombs/Arrows/Keys, 3-slot gear triad, `-LIFE-` 30-heart grid |
| `src/engine/viewportTypes.ts` | Shared interfaces for viewport camera, enemy AI state packets, chests, breakables & pickups |
| `src/components/GameViewport.tsx` | 60fps `requestAnimationFrame` simulation loop, combat & enemy AI loop, VFX/Cutscene/PPU compositing |
| `src/components/IntroStartScreen.tsx` | Animated `800x500` cube/grid launcher & system menu toggle |
| `src/components/GamepadDeck.tsx` | 360° analog thumbstick (`6px` deadzone), vertically stacked `START`/`SELECT` pills & `X/Y/B/A` action diamond |
| `src/components/SubScreenOverlay.tsx` | `[START]` 2-tab `INVENTORY`/`CONTEXT` screen, quartered Heart Assembler & compact 1-row gear triad |
| `src/components/WorldMapOverlay.tsx` | `[X]` spatial map (`8x8` Overworld & `4Q` Supertile) with Mode-7 tilt & Debug sector warp |
| `src/components/SettingsModal.tsx` | `[SELECT]` 3-tab overlay (`DEBUG`, `DISPLAY`, `API KEYS`) |
| `src/components/DialogueOverlay.tsx` | Typewriter dialog player (`18 ms/char`), linear advance & conditional branching choice UI |
| `src/components/EquipmentSpriteSvg.tsx` | Crisp custom SVG sprites for all `12` Sword, Tunic & Shield equipment tiers |
| `src/components/MetaUIModal.tsx` | Mandatory 3-tab Meta-UI (`About`, `Change Log`, `Assets`) |
| `src/components/FlaskSystemModal.tsx` | 5-tab Build Compiler, Dataset Inspector, Console Log, AI Architect & Options modal |
| `src/components/BejsonDatabaseView.tsx` | Schema/record inspector table view |
| `src/components/FileHubView.tsx` | Exported artifact bundle browser |
| `src/components/TelemetryView.tsx` | Frame timing, FPS & sector coordinate readout widget |

### 5.4 Modular Gaming Libraries (`src/lib/` & 1:1 JS Mirrors in `src/lib/lib_js/`)
| Module Family Pair (`.ts` & `lib_js/*.js`) | Functional Role & Scope |
| :--- | :--- |
| `lib_bejson_Gaming_core_adapter` | Non-frozen `BejsonCoreEngine` + shared `bejsonCore` singleton (`buildFieldMapCache`, `getFieldValue`) |
| `lib_bejson_Gaming_engine` | Gaming-domain BEJSON registry & typed table query wrappers |
| `lib_bejson_Gaming_bejson_errors` | Domain error registry (`E_GAMING_400`–`E_GAMING_415`, including `E_GAMING_CUTSCENE_NOT_FOUND` `E_GAMING_411`, `E_GAMING_COMBAT_REGISTRY_MISSING` `E_GAMING_414`, `E_GAMING_VFX_PRESET_MISSING` `E_GAMING_415`) |
| `lib_bejson_Gaming_combat_engine` | 4-tier Sword/Armor/Shield resolution, affinity/charge/perfect-block math & quarter-heart slicing |
| `lib_bejson_Gaming_shadow_engine` | `[Y]` active slot selection, consumables, heart pieces, gear tier unlocks & reactive store listeners |
| `lib_bejson_Gaming_vfx_library` | Pooled weather streaks, ground splashes, dual shockwaves, branching lightning bolts & atmospheric wash |
| `lib_bejson_Gaming_cutscene_vm` | Frame-stepped opcode bytecode VM & 3-phase world trigger evaluator (`ON_MAP_LOAD`, `ON_TOUCH`, `ON_INTERACT`) |
| `lib_bejson_Gaming_cutscene_renderer` | SNES PPU hardware emulation layer (Eyelid wipe, Ambient lights, Pentagram sigil, Mosaic, HDMA, Iris) |
| `lib_bejson_Gaming_dialog_engine` | Linear & branching dialog state machine with `{player_name}` interpolation & `on_enter_vfx` dispatch |
| `lib_bejson_Gaming_world_state` | Persistent boolean flags, `storyline_step`, room bitmasks, AST conditions & quest progression |
| `lib_bejson_Gaming_spatial_world_engine` | Overworld `8x8` sector tracker, Underworld `4Q` tracker & Mode-7 affine conversion |
| `lib_bejson_Gaming_pathfinding` | Tile-grid A* solver (`GridPathfinder`) with collinear path compression |
| `lib_bejson_Gaming_projectile_physics` | `10`-slot pre-allocated ancilla projectile & boomerang arc physics |
| `lib_bejson_Gaming_screen_effects` | Decaying trauma shake & directional screen flash overlays |
| `lib_bejson_Gaming_gamepad_controller` | Vector stick normalization, deadzone filtering & debounced input actions |
| `lib_bejson_Gaming_data_chunker` | MFDB 104a multi-file text chunk assembler |
| `lib_bejson_Viewport_sprites` | Viewport sprite frame & palette lookup helpers |
| `lib_bejson_gamingss2_engine_*` | Modular SS2 runtime suite (`core`, `errors`, `physics`, `map`, `input`, `state`, `hud`, `menu`, `settings`, `intro`, `items`, `inventory`, `dialog`, `events`, `effects`, `quests`, `player`, `animations`) |

### 5.5 Express Backend & Export Endpoints (`server.ts`)
Runs on `127.0.0.1:3000` with Vite middleware in development (`dist/` static serving in production):
- **`POST /api/gemini/advisor`:** Proxies user prompt, model selection (`gemini-4-hydrogen` default or `gemini-3.5-flash-lite`), and optional external API key override to `@google/genai`, seeding the active BEJSON 105 manifest schema into system instructions.
- **`GET /api/export/:artifact`:** Allowlisted file download handler serving `compile-py` (`Compile.py`), `flask-app` (`Engines/PY/app.py`), `data-chunker` (`lib_bejson_Gaming_data_chunker.py`), and `standalone-template` (`standalone_template.html`).

### 5.6 Gaming Family Error Code Registry (`400–429`)
Defined in `src/lib/lib_bejson_Gaming_bejson_errors.ts` (and mirrored identically in `src/lib/lib_js/lib_bejson_Gaming_bejson_errors.js`) so runtime exceptions never emit bare raw integers:
- `E_GAMING_INVALID_ARCHETYPE` (`E_GAMING_400`) · `E_GAMING_LEVEL_NOT_FOUND` (`E_GAMING_401`) · `E_GAMING_PORTAL_TARGET_INVALID` (`E_GAMING_402`)
- `E_GAMING_PHYSICS_COLLISION_BOUNDS` (`E_GAMING_403`) · `E_GAMING_ITEM_DEFINITION_MISSING` (`E_GAMING_404`) · `E_GAMING_AUDIO_SPEC_UNRESOLVED` (`E_GAMING_405`)
- `E_GAMING_EVENT_TRIGGER_FAILED` (`E_GAMING_406`) · `E_GAMING_WORLD_STATE_INVALID` (`E_GAMING_407`) · `E_GAMING_CONDITION_EVAL_ERROR` (`E_GAMING_408`)
- `E_GAMING_QUEST_NOT_FOUND` (`E_GAMING_409`) · `E_GAMING_DIALOG_NOT_FOUND` (`E_GAMING_410`) · `E_GAMING_CUTSCENE_NOT_FOUND` (`E_GAMING_411`)
- `E_GAMING_PATHFIND_UNREACHABLE` (`E_GAMING_412`) · `E_GAMING_TRIGGER_INVALID` (`E_GAMING_413`) · `E_GAMING_COMBAT_REGISTRY_MISSING` (`E_GAMING_414`)
- `E_GAMING_VFX_PRESET_MISSING` (`E_GAMING_415`)

---

## 6. BEJSON 105 Dataset & Schema Catalog (`39` Tables)

All primary game tables reside in `game_data/raw/` (served from `public/data/` + `public/config/`) and are governed by **`manifest/105a.mfdb.bejson`** (`29` schema-registered manifest rows plus configuration & multi-chunk tables totaling `39` datasets loaded at boot):

| # | Category | Dataset Path (`game_data/raw/...` or `public/...`) | Purpose & Contents |
| :---: | :--- | :--- | :--- |
| `1` | Manifest | `manifest/105a.mfdb.bejson` | Master File Database (`Format: MFDB`, `105a`, `29` ordered boot entries) |
| `2` | Contracts | `schemas/schema_registry.105a.bejson` | Formal schema contracts for runtime validation |
| `3` | World | `levels/levels.105.bejson` | `8` registered realms (`shadow_cave`, `overworld_grid`, `ganons_tower`, 4 dims, `debug_chamber`) |
| `4` | World | `biomes/biomes.105.bejson` | `12` biomes with cluster rules, tint hexes & ambient audio drone definitions |
| `5` | Chunks | `chunks/cave_chunk_0_0.105.bejson` | `32x32` Shadow Cave terrain & obsidian sanctuary matrix |
| `6` | Chunks | `chunks/ganons_tower_chunk_0_0.105.bejson` | `32x32` Ganon's Tower Chamber of Rifts tile layout |
| `7` | Chunks | `chunks/debug_chunk_0_0.105.bejson` | `64x64` Debug Chamber biome/test-zone matrix |
| `8` | Chunks | `chunks/overworld_chunk_0_0.105.bejson` | Legacy/anchor overworld quadrant baseline |
| `9–12` | Chunks | `chunks/overworld_grid_chunk_{0_2,0_3,1_2,1_3}.105a.bejson` | Four `32x32` South-West Citadel quadrant sectors (including Citadel Sector `0x38`) |
| `13` | Chunks | `chunks/overworld_sw_sectors.105a.bejson` | `14` handcrafted `DENSE_MATRIX_32X32` overworld sectors (`0x1B`–`0x3B`) |
| `14–17` | Chunks | `chunks/dim_{oot,ww,alttp,tp}_sectors.105a.bejson` | Multi-era `256x256` world starter sector scaffolds for Worlds 1–4 |
| `18` | Combat | `items/items.105.bejson` | Active `[Y]` tools (`Shadow Boomerang`, `Shadow Crossbow`, `Dark Bow & Arrows`), consumables & keys |
| `19` | Combat | `items/weapons_combat_registry.105a.bejson` | 4-tier Swords, 4-tier Tunics, 4-tier Shields & `ss2_combat_rules` multipliers |
| `20` | Actors | `actors/actors.105.bejson` | Initial NPC, Herald, Ganon & Enemy spawn coordinates per level |
| `21` | Actors | `actor_stats/actor_stats.105.bejson` | `6` archetypes (`player`, `ganon`, `zelda`, `villager`, `slime`, `guard`) |
| `22` | Props | `objects/objects.105.bejson` | `78` interactables: chests, altars, braziers, upgrade stations, milestones & torches |
| `23` | Props | `object_rules/object_rules.105.bejson` | Destructible drop tables & object interaction behaviors |
| `24` | Portals | `portals/portals.105.bejson` | `4` active warp transitions connecting Cave, Overworld & Ganon's Tower |
| `25` | Narrative | `world_state/world_state.105a.bejson` | `17` persistent story counters, global bit flags & 16-bit sector/room bitmasks |
| `26` | Narrative | `quests/quests.105a.bejson` | `3` multi-stage quests (`dark_prophecy_castle`, `shadow_cave_lore`, `dbg_sandbox_trials`) |
| `27` | Narrative | `dialogs/dialogs.105a.bejson` | `19` dialog trees covering linear boxes, stone tablets, heralds & debug labs |
| `28` | Narrative | `cutscenes/cutscenes.105a.bejson` | `8` opcode-driven cutscene timelines (`55`-step Prologue, Ganon Debrief, Debug reels) |
| `29` | Narrative | `triggers/triggers.105a.bejson` | `17` `ON_MAP_LOAD`, `ON_TOUCH`, and `ON_INTERACT` condition triggers |
| `30` | Narrative | `events/events.105.bejson` | Legacy/companion gameplay event definitions |
| `31` | Audio | `audio/audio_manifest.105a.bejson` | Oscillator waveforms, frequency sweeps & chiptune arpeggios |
| `32` | Visuals | `sprites/sprites_manifest.105a.bejson` | Entity sprite geometry & color keys |
| `33` | Visuals | `tiles/tiles_manifest.105a.bejson` | Metatile walkability, water, tree, wall & portal visual rules |
| `34` | Visuals | `vfx/vfx_presets.105a.bejson` | `7` reusable Storm, Rain, Mist, Shockwave & Lightning VFX presets |
| `35–37` | Runtime | `runtime_{assets,events,grid}/...105a.bejson` | Asset cache, event bus log & spatial partition registries |
| `38–39` | Config | `public/config/engine_config/engine_config.105a.bejson` & `public/config/project_meta/bejson_project.105a.bejson` | Runtime boot switches & Meta-UI project version metadata (`appVersion: 1.0.68`) |

### 6.1 BEJSON 105 / 105a Table Anatomy
Every table adheres strictly to BEJSON Schema `v2.0.0-105` with columnar typing so any language runtime (`TS`, `JS`, or `Python`) validates records uniformly:
- **Header Keys:** `Format` (`"BEJSON"` or `"MFDB"`), `Format_Version` (`"105"` / `"105a"`), `Format_Creator` (`"Elton Boehnen"`), `Records_Type[]`, `Fields[]` (`{ "name": "<col>", "type": "<type>" }`), and row matrix `Values[][]`.
- **Single-Table Ingestion:** At runtime load, `bejsonCore.buildFieldMapCache()` hashes trimmed column names from `Fields[]` to column indices once (`O(1)` read), guaranteeing schema column reordering never corrupts deserialization.

---

## 7. Multi-Engine Parity & Experimental Standalone Compiler

| Runtime Target | Entry & Driver Files | Data Loading Strategy | Status |
| :--- | :--- | :--- | :--- |
| **React / TypeScript Engine** | `src/App.tsx`, `GameViewport.tsx`, `server.ts` | Fetches `39` BEJSON datasets from `/data/*` & `/config/*` via Express + Vite | **Primary Active** |
| **Vanilla JavaScript Parity** | `Engines/JS/index.html`, `main.js` (`3,755` lines), `config.json`, `launch_js_engine.py` | Resolves `../../game_data/raw/` directly and shares `src/lib/lib_js/` (`cutscene_vm`, `cutscene_renderer`, `vfx_library`, `gamingss2_engine_map`) | **Active Parity** |
| **Experimental Standalone HTML** | `Engines/Experimental/Compiler/Compile.py` (`209` lines), `standalone_template.html` (`1,797` lines) | Uses `src/lib/Lib_PY/Core/` to validate, sort & bundle raw tables into `compiled_game_bundle.105.bejson`, injecting JSON into `Compiled/standalone-game.html` (`100%` offline zero-server runtime) | **Active Standalone** |
| **Python / Flask Parity** | `Engines/PY/app.py`, `config.json`, `run.sh` | Configured to read `game_data/raw/` independently | **On Halt** |

### 7.1 Experimental Compiler Pipeline (`Compile.py` & Portable Export)
1. **MFDB Ordering & Validation:** `Compile.py` loads `game_data/raw/manifest/105a.mfdb.bejson`, resolves all ordered tables via `mfdb_execution_load_order_count`, merges standalone sector chunks (`overworld_sw_sectors`, `dim_*_sectors`, `overworld_grid_chunk_*`), and validates fields against `src/lib/Lib_PY/Core/`.
2. **Bundle Generation & HTML Injection:** Writes `Engines/Experimental/Compiled/compiled_game_bundle.105.bejson` and injects the serialized dataset payload directly into `Engines/Experimental/Compiled/standalone-game.html` at the `/*__BEJSON_BUNDLE_PAYLOAD__*/` sentinel marker for offline double-click execution with zero HTTP requests.
3. **In-App ZIP Distribution:** Both `MetaUIModal` and `FlaskSystemModal` package `Sword_Slasher_RPG_Engine_And_Data_Package.zip` client-side using `JSZip`, pairing the Vanilla JS parity engine alongside raw BEJSON tables and Python offline compiler scripts.

### Cross-Engine Parity Visual Comparison

| Vanilla JS Engine (`Engines/JS/` Camera & HUD) | Experimental Standalone (`DEBUG_CHAMBER [1]`) | Experimental Standalone (`[START]` Inventory) |
| :---: | :---: | :---: |
| ![Vanilla JS Camera & HUD](Images/JS_Engine/05_player_movement_camera.png) | ![Experimental Standalone Debug Chamber](Images/Experimental_Engine/05_debug_chamber_map.png) | ![Experimental Standalone START Inventory](Images/Experimental_Engine/02d_inventory_subscreen.png) |

---

## 8. Controls, Keybindings & Gamepad Ergonomics

| Action | Keyboard Binding | `GamepadDeck` Control | Behavioral Details |
| :--- | :--- | :--- | :--- |
| **Move Hero** | `W A S D` or `Arrow Keys` | 360° Analog Thumbstick | 4-directional walk + axis-separated solid collision sliding (`6px` stick deadzone) |
| **Primary Action (`A`)** | `E` / `Enter` | Right `A` Button | Open chests, talk to NPCs/pedestals, inspect Debug Lab pads, advance/confirm dialog |
| **Sword / Whirlwind (`B`)** | `J` / `Space` (hold) | Bottom `B` Button | Tap for rapid slash; hold `2.0s+` (`120` frames) and release for `1.8x` Whirlwind Spin |
| **Active `[Y]` Tool** | `K` / `U` | Left `Y` Button | Fires selected `[Y]` tool (Shadow Boomerang, Shadow Crossbow, or Dark Bow) |
| **Shield Guard** | `Shift` / `L` | — | Raises active Shield (`180ms` Perfect Block parry window absorbs `100%` damage) |
| **World Map (`X`)** | `M` / `X` | Top `X` Button | Opens `[X]` Context-Sensitive Map (`8x8` Overworld / `4Q` Supertile + Mode-7 toggle) |
| **Sub-Screen (`START`)** | `Enter` / `Escape` (Menu) | Stacked `START` Pill | Opens `[START]` 2-tab `INVENTORY` / `CONTEXT` Sub-Screen (`Q` / `E` / `Tab` switch tabs) |
| **System / Debug (`SELECT`)** | `P` / Click `SELECT` | Stacked `SELECT` Pill | Opens `[SELECT]` System & Debug Modal (Debug Mode, Warps, God Mode, CRT, API Keys) |
| **Standalone Domain Keys** | `1` `2` `3` `4` | Domain Switch Bar (JS / Standalone) | Instant realm switch across `debug_chamber`, `shadow_cave`, `overworld_grid`, and `ganons_tower` |

---

## 9. Local Development, Compilation & Playwright Verification

### Prerequisites & React/Express Runtime (`Port 3000`)
```bash
# Install Node dependencies
npm install

# Start the Express + Vite development server (http://127.0.0.1:3000)
npm run dev

# Type-check TypeScript and build Vite production bundle
npx tsc --noEmit && npm run build

# Run ESLint across the React/TypeScript workspace
npm run lint
```

### Offline HTML Compilation & Vanilla JS Parity Server
```bash
# Compile raw BEJSON 105 tables into Compiled/compiled_game_bundle.105.bejson
# and inject the payload into Engines/Experimental/Compiled/standalone-game.html
python3 Engines/Experimental/Compiler/Compile.py --compile

# Launch the Vanilla JS Parity Engine via its portable local launcher
python3 Engines/JS/launch_js_engine.py
```

### Environment Variables
Copy `.env.example` to `.env` (never commit `.env` or secrets):
- `GEMINI_API_KEY` — Server-side Google Gemini API key consumed exclusively by `POST /api/gemini/advisor`.
- `PORT` — HTTP server port (defaults to `3000`).

### Automated Playwright Visual Regression Galleries
All captured end-to-end visual checks live under `Images/`:
- **React / TypeScript Engine:** `Images/React_App/01_intro_title_screen.png` – `10_ganons_tower_nexus.png`
- **Vanilla JavaScript Engine:** `Images/JS_Engine/01*` – `14_vfx_blood_storm.png`
- **Experimental Standalone HTML:** `Images/Experimental_Engine/01*` – `14_vfx_blood_storm.png`

---

## 10. Attribution & License

- **Author & Principal Architect:** **Elton Boehnen**
- **Contact:** [boehnenelton2024@gmail.com](mailto:boehnenelton2024@gmail.com)
- **Web:** [boehnenelton2024.pages.dev](https://boehnenelton2024.pages.dev)
- **GitHub:** [github.com/boehnenelton](https://github.com/boehnenelton)
- **Data Architecture:** `BEJSON 105 / 105a` (`Schema v2.0.0-105`, `Release_Version 300`)
- **License:** `PolyForm-Noncommercial-1.0.0`
