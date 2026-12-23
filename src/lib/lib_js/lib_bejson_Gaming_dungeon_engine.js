/**
 * Library:         lib_bejson_Gaming_dungeon_engine.js
 * Family:          Gaming
 * Module Purpose:  JavaScript Mirror - BEJSON 105a Pure-Data Dungeon Mechanics Runtime (Rooms, Keys, Boss Keys, Doors, Switches, Push-Blocks, Crystal Pegs, Torches, Traps, Minimap)
 * Architecture:    100% Data-Driven BEJSON 105a Simulation Engine using O(1) Field Map Cache (Zero Node Dependencies, 1:1 TS Parity)
 * Version:         1.0.0
 * Release_Version: 300
 * Date:            2026-12-23
 * Author:          Elton Boehnen · boehnenelton2024@gmail.com · boehnenelton2024.pages.dev · github.com/boehnenelton
 * Format_Creator:  Elton Boehnen
 * RELATIONAL_ID:   c7e418a9-6b22-4f91-a308-9e1d2f6a4b89
 */

import { bejsonCore } from './lib_bejson_Gaming_core_adapter.js';
import {
  E_GAMING_DUNGEON_INVALID,
  E_GAMING_DUNGEON_ROOM_NOT_FOUND
} from './lib_bejson_Gaming_bejson_errors.js';

const TILE_PX = 16;
const STORAGE_PREFIX = 'ss2_bejson_dungeon_state_v1_';

function parseJsonSafe(raw, fallback) {
  if (raw === null || raw === undefined || raw === '') return fallback;
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(String(raw));
  } catch (_) {
    return fallback;
  }
}

function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

export class BejsonDungeonEngine {
  constructor() {
    this.rooms = [];
    this.roomsById = new Map();
    this.mechanics = [];
    this.mechanicsById = new Map();
    this.mechanicsByRoom = new Map();

    this.activeDungeonSlug = 'debug_dungeon';
    this.gridCols = 3;
    this.gridRows = 2;
    this.roomTileW = 24;
    this.roomTileH = 24;

    this.save = this.createDefaultSave('debug_dungeon');

    this.currentRoomId = '';
    this.pushBlocks = new Map();
    this.bladeTraps = new Map();
    this.brokenPots = new Set();
    this.timedTorchTimers = new Map();
    this.activeHoldSwitches = new Set();

    this.bannerText = '';
    this.bannerColor = '#FFFFFF';
    this.bannerTimer = 0;
    this.hintCooldown = 0;
    this.crystalCooldown = 0;
    this.hazardCooldown = 0;
    this.callbacks = {};
    this.loaded = false;
  }

  setCallbacks(cb) {
    this.callbacks = { ...this.callbacks, ...cb };
  }

  isLoaded() {
    return this.loaded && this.rooms.length > 0;
  }

  getRooms() {
    return this.rooms;
  }

  getMechanics() {
    return this.mechanics;
  }

  getMechanicsForRoom(roomId) {
    return this.mechanicsByRoom.get(roomId) || [];
  }

  getSaveState() {
    return this.save;
  }

  getPushBlockRuntime(mechId) {
    return this.pushBlocks.get(mechId);
  }

  getBladeTrapRuntime(mechId) {
    return this.bladeTraps.get(mechId);
  }

  getTorchRemainingSec(mechId) {
    return this.timedTorchTimers.get(mechId) || 0;
  }

  isPotBroken(mechId) {
    return this.brokenPots.has(mechId) || this.save.latchedSwitches.includes(mechId);
  }

  isHoldSwitchPressed(mechId) {
    return this.activeHoldSwitches.has(mechId);
  }

  isSwitchLatched(mechId) {
    return this.save.latchedSwitches.includes(mechId);
  }

  isChestRevealed(m) {
    if (m.kind === 'CHEST_STATIC' || m.kind === 'CHEST_BIG_BOSS') return true;
    return this.save.revealedChests.includes(m.mechId);
  }

  isChestOpened(mechId) {
    return this.save.openedChests.includes(mechId);
  }

  isReturnWarpActive(m) {
    if (m.config.requires_boss_defeat) return this.save.bossDefeated;
    return true;
  }

  isDoorOpen(doorId) {
    if (doorId === 'OPEN' || doorId === 'PORTAL_EXIT') return true;
    const mech = this.mechanicsById.get(doorId);
    if (!mech) return true;
    switch (mech.kind) {
      case 'DOOR_SMALL_KEY':
      case 'DOOR_BOSS_KEY':
      case 'DOOR_KILL_SHUTTER':
        return this.save.openedDoors.includes(doorId);
      case 'DOOR_CRACKED_WALL':
        return this.save.bombedWalls.includes(doorId);
      case 'DOOR_HOLD_SWITCH': {
        for (const swId of this.activeHoldSwitches) {
          const sw = this.mechanicsById.get(swId);
          if (sw && sw.targetId === doorId) return true;
        }
        return false;
      }
      default:
        return true;
    }
  }

  isPegRaised(m) {
    if (m.kind === 'CRYSTAL_PEG_RED') return this.save.crystalState === 'RED';
    if (m.kind === 'CRYSTAL_PEG_WHITE') return this.save.crystalState === 'WHITE';
    return false;
  }

  loadFromDocuments(roomsDoc, mechanicsDoc, dungeonSlug = 'debug_dungeon') {
    this.activeDungeonSlug = dungeonSlug;
    this.rooms = [];
    this.roomsById.clear();
    this.mechanics = [];
    this.mechanicsById.clear();
    this.mechanicsByRoom.clear();
    this.pushBlocks.clear();
    this.bladeTraps.clear();
    this.brokenPots.clear();
    this.timedTorchTimers.clear();
    this.activeHoldSwitches.clear();
    this.currentRoomId = '';

    if (!roomsDoc || !Array.isArray(roomsDoc.Values)) {
      console.warn(`[${E_GAMING_DUNGEON_INVALID}] Missing dungeon rooms BEJSON document.`);
      this.loaded = false;
      return;
    }

    bejsonCore.buildFieldMapCache('dungeon_rooms', roomsDoc.Fields || []);
    let maxCol = 0;
    let maxRow = 0;

    for (const row of roomsDoc.Values) {
      const slug = String(bejsonCore.getFieldValue('dungeon_rooms', row, 'drm_dungeon_slug') || '').trim();
      if (slug !== dungeonSlug) continue;
      const roomId = String(bejsonCore.getFieldValue('dungeon_rooms', row, 'drm_room_id') || '').trim();
      if (!roomId) continue;
      const gridCol = Number(bejsonCore.getFieldValue('dungeon_rooms', row, 'drm_grid_col') || 0);
      const gridRow = Number(bejsonCore.getFieldValue('dungeon_rooms', row, 'drm_grid_row') || 0);
      const tileW = Number(bejsonCore.getFieldValue('dungeon_rooms', row, 'drm_tile_size_w') || 24);
      const tileH = Number(bejsonCore.getFieldValue('dungeon_rooms', row, 'drm_tile_size_h') || 24);
      if (gridCol > maxCol) maxCol = gridCol;
      if (gridRow > maxRow) maxRow = gridRow;
      this.roomTileW = tileW;
      this.roomTileH = tileH;

      const room = {
        uuid: String(bejsonCore.getFieldValue('dungeon_rooms', row, 'drm_uuid') || '').trim(),
        dungeonSlug: slug,
        roomId,
        roleType: String(bejsonCore.getFieldValue('dungeon_rooms', row, 'drm_role_type') || 'KEY_PUZZLE').trim(),
        displayName: String(bejsonCore.getFieldValue('dungeon_rooms', row, 'drm_display_name') || roomId).trim(),
        gridCol,
        gridRow,
        tileW,
        tileH,
        originTileX: gridCol * tileW,
        originTileY: gridRow * tileH,
        exits: parseJsonSafe(bejsonCore.getFieldValue('dungeon_rooms', row, 'drm_exits_json'), {}),
        enemies: parseJsonSafe(bejsonCore.getFieldValue('dungeon_rooms', row, 'drm_enemies_json'), []),
        palette: parseJsonSafe(bejsonCore.getFieldValue('dungeon_rooms', row, 'drm_palette_json'), {
          floor_a: '#141218',
          floor_b: '#1a1720',
          wall: '#26212e',
          trim: '#DE2626'
        }),
        hintText: String(bejsonCore.getFieldValue('dungeon_rooms', row, 'drm_hint_text') || '').trim()
      };
      this.rooms.push(room);
      this.roomsById.set(roomId, room);
      this.mechanicsByRoom.set(roomId, []);
    }

    this.gridCols = maxCol + 1;
    this.gridRows = maxRow + 1;

    if (mechanicsDoc && Array.isArray(mechanicsDoc.Values)) {
      bejsonCore.buildFieldMapCache('dungeon_mechanics', mechanicsDoc.Fields || []);
      for (const row of mechanicsDoc.Values) {
        const slug = String(bejsonCore.getFieldValue('dungeon_mechanics', row, 'dmx_dungeon_slug') || '').trim();
        if (slug !== dungeonSlug) continue;
        const mechId = String(bejsonCore.getFieldValue('dungeon_mechanics', row, 'dmx_mech_id') || '').trim();
        const roomId = String(bejsonCore.getFieldValue('dungeon_mechanics', row, 'dmx_room_id') || '').trim();
        if (!mechId || !roomId) continue;

        const mech = {
          uuid: String(bejsonCore.getFieldValue('dungeon_mechanics', row, 'dmx_uuid') || '').trim(),
          dungeonSlug: slug,
          roomId,
          mechId,
          kind: String(bejsonCore.getFieldValue('dungeon_mechanics', row, 'dmx_kind_type') || '').trim(),
          tileX: Number(bejsonCore.getFieldValue('dungeon_mechanics', row, 'dmx_tile_x') || 0),
          tileY: Number(bejsonCore.getFieldValue('dungeon_mechanics', row, 'dmx_tile_y') || 0),
          widthTiles: Number(bejsonCore.getFieldValue('dungeon_mechanics', row, 'dmx_width_tiles') || 1),
          heightTiles: Number(bejsonCore.getFieldValue('dungeon_mechanics', row, 'dmx_height_tiles') || 1),
          targetId: String(bejsonCore.getFieldValue('dungeon_mechanics', row, 'dmx_target_id') || '').trim(),
          config: parseJsonSafe(bejsonCore.getFieldValue('dungeon_mechanics', row, 'dmx_config_json'), {})
        };
        this.mechanics.push(mech);
        this.mechanicsById.set(mechId, mech);
        const list = this.mechanicsByRoom.get(roomId);
        if (list) list.push(mech);
      }
    }

    this.save = this.createDefaultSave(dungeonSlug);
    this.restoreSaveState();
    this.initVolatileRuntime();
    this.loaded = true;
  }

  createDefaultSave(dungeonSlug) {
    return {
      dungeonSlug,
      smallKeys: 0,
      hasBossKey: false,
      hasMap: false,
      hasCompass: false,
      crystalState: 'RED',
      openedDoors: [],
      bombedWalls: [],
      openedChests: [],
      revealedChests: [],
      latchedSwitches: [],
      visitedRooms: ['rm_atrium'],
      clearedEnemyRooms: [],
      bossDefeated: false,
      bigChestClaimed: false
    };
  }

  initVolatileRuntime() {
    this.pushBlocks.clear();
    this.bladeTraps.clear();
    this.brokenPots.clear();
    this.timedTorchTimers.clear();
    this.activeHoldSwitches.clear();

    for (const m of this.mechanics) {
      if (m.kind === 'PUSH_BLOCK') {
        const px = m.tileX * TILE_PX;
        const py = m.tileY * TILE_PX;
        this.pushBlocks.set(m.mechId, {
          mechId: m.mechId,
          roomId: m.roomId,
          x: px,
          y: py,
          startX: px,
          startY: py,
          sliding: false,
          targetX: px,
          targetY: py,
          pushTimer: 0,
          pushDirX: 0,
          pushDirY: 0
        });
      } else if (m.kind === 'BLADE_TRAP') {
        const px = m.tileX * TILE_PX;
        const py = m.tileY * TILE_PX;
        this.bladeTraps.set(m.mechId, {
          mechId: m.mechId,
          roomId: m.roomId,
          x: px,
          y: py,
          homeX: px,
          homeY: py,
          w: m.widthTiles * TILE_PX,
          h: m.heightTiles * TILE_PX,
          state: 'IDLE',
          dirX: 0,
          dirY: 0,
          cooldown: 0
        });
      }
    }
  }

  resetVolatileForRoom(roomId) {
    for (const pb of this.pushBlocks.values()) {
      if (pb.roomId === roomId) {
        pb.x = pb.startX;
        pb.y = pb.startY;
        pb.sliding = false;
        pb.targetX = pb.startX;
        pb.targetY = pb.startY;
        pb.pushTimer = 0;
        pb.pushDirX = 0;
        pb.pushDirY = 0;
      }
    }
    for (const bt of this.bladeTraps.values()) {
      if (bt.roomId === roomId) {
        bt.x = bt.homeX;
        bt.y = bt.homeY;
        bt.state = 'IDLE';
        bt.dirX = 0;
        bt.dirY = 0;
        bt.cooldown = 0;
      }
    }
    for (const m of this.getMechanicsForRoom(roomId)) {
      if (m.kind === 'POT_DECOY') {
        this.brokenPots.delete(m.mechId);
      } else if (m.kind === 'SWITCH_HIDDEN_POT' && !this.save.latchedSwitches.includes(m.mechId)) {
        this.brokenPots.delete(m.mechId);
      } else if (m.kind === 'TIMED_TORCH') {
        const grp = String(m.config.group || m.mechId);
        if (!this.save.latchedSwitches.includes(grp)) {
          this.timedTorchTimers.delete(m.mechId);
        }
      }
    }
  }

  resetDungeon() {
    this.save = this.createDefaultSave(this.activeDungeonSlug);
    this.persistSaveState();
    this.initVolatileRuntime();
    this.pushBanner('TEST DUNGEON RESET! ALL KEYS & PUZZLES RESTORED', '#DE2626');
    if (this.callbacks.onSfx) this.callbacks.onSfx('CHIME');
    if (this.callbacks.onDungeonReset) this.callbacks.onDungeonReset();
  }

  getRoomAtPixel(px, py) {
    const col = Math.floor(px / (this.roomTileW * TILE_PX));
    const row = Math.floor(py / (this.roomTileH * TILE_PX));
    for (const r of this.rooms) {
      if (r.gridCol === col && r.gridRow === row) return r;
    }
    return null;
  }

  getRoomById(roomId) {
    const r = this.roomsById.get(roomId);
    if (!r) {
      console.warn(`[${E_GAMING_DUNGEON_ROOM_NOT_FOUND}] Dungeon room '${roomId}' not found.`);
      return null;
    }
    return r;
  }

  getRoomCameraBounds(room) {
    const minX = room.originTileX * TILE_PX;
    const minY = room.originTileY * TILE_PX;
    return {
      minX,
      minY,
      maxX: minX + room.tileW * TILE_PX,
      maxY: minY + room.tileH * TILE_PX
    };
  }

  pushBanner(text, color = '#FFFFFF', durationSec = 3.2) {
    this.bannerText = text;
    this.bannerColor = color;
    this.bannerTimer = durationSec;
    if (this.callbacks.onBanner) this.callbacks.onBanner(text, color);
  }

  isDoorwayCarvedOut(room, lx, ly) {
    const midA = Math.floor(room.tileW / 2) - 1;
    const midB = midA + 1;
    const midYA = Math.floor(room.tileH / 2) - 1;
    const midYB = midYA + 1;

    if (ly < 2 && (lx === midA || lx === midB) && room.exits.N) return true;
    if (ly >= room.tileH - 2 && (lx === midA || lx === midB) && room.exits.S) return true;
    if (lx < 2 && (ly === midYA || ly === midYB) && room.exits.W) return true;
    if (lx >= room.tileW - 2 && (ly === midYA || ly === midYB) && room.exits.E) return true;
    return false;
  }

  isWallTile(tileX, tileY) {
    if (!this.loaded) return false;
    const col = Math.floor(tileX / this.roomTileW);
    const row = Math.floor(tileY / this.roomTileH);
    const room = this.rooms.find(r => r.gridCol === col && r.gridRow === row);
    if (!room) return true;
    const lx = tileX - room.originTileX;
    const ly = tileY - room.originTileY;
    const isPerimeter = lx < 2 || lx >= room.tileW - 2 || ly < 2 || ly >= room.tileH - 2;
    if (!isPerimeter) return false;
    return !this.isDoorwayCarvedOut(room, lx, ly);
  }

  isSolidAtPixel(px, py, ignorePushBlockId) {
    if (!this.loaded) return false;
    const tx = Math.floor(px / TILE_PX);
    const ty = Math.floor(py / TILE_PX);
    if (this.isWallTile(tx, ty)) return true;

    for (const m of this.mechanics) {
      if (m.kind === 'PUSH_BLOCK') {
        if (m.mechId === ignorePushBlockId) continue;
        const pb = this.pushBlocks.get(m.mechId);
        if (pb && px >= pb.x && px < pb.x + TILE_PX && py >= pb.y && py < pb.y + TILE_PX) {
          return true;
        }
        continue;
      }

      const mx = m.tileX * TILE_PX;
      const my = m.tileY * TILE_PX;
      const mw = m.widthTiles * TILE_PX;
      const mh = m.heightTiles * TILE_PX;
      if (px < mx || px >= mx + mw || py < my || py >= my + mh) continue;

      switch (m.kind) {
        case 'DOOR_SMALL_KEY':
        case 'DOOR_BOSS_KEY':
        case 'DOOR_HOLD_SWITCH':
        case 'DOOR_CRACKED_WALL':
        case 'DOOR_KILL_SHUTTER':
          if (!this.isDoorOpen(m.mechId)) return true;
          break;
        case 'CRYSTAL_PEG_RED':
        case 'CRYSTAL_PEG_WHITE':
          if (this.isPegRaised(m)) return true;
          break;
        case 'POT_DECOY':
        case 'SWITCH_HIDDEN_POT':
          if (!this.isPotBroken(m.mechId)) return true;
          break;
        case 'CHEST_STATIC':
        case 'CHEST_BIG_BOSS':
        case 'CHEST_SWITCH_SPAWN':
        case 'CHEST_KILL_SPAWN':
          if (this.isChestRevealed(m)) return true;
          break;
        case 'CRYSTAL_ORB':
        case 'TIMED_TORCH':
        case 'BOMB_PEDESTAL':
          return true;
        default:
          break;
      }
    }
    return false;
  }

  isSolidRect(x, y, w, h, ignorePushBlockId) {
    const pad = 1;
    const pts = [
      [x + pad, y + pad],
      [x + w - pad, y + pad],
      [x + pad, y + h - pad],
      [x + w - pad, y + h - pad],
      [x + w * 0.5, y + h * 0.5]
    ];
    for (const [px, py] of pts) {
      if (this.isSolidAtPixel(px, py, ignorePushBlockId)) return true;
    }
    return false;
  }

  tickFrame(dt, playerRect, inputDir, enemiesAliveInRoom) {
    if (!this.loaded) {
      return { currentRoom: null, conveyorVx: 0, conveyorVy: 0, roomChanged: false };
    }

    if (this.bannerTimer > 0) this.bannerTimer = Math.max(0, this.bannerTimer - dt);
    if (this.hintCooldown > 0) this.hintCooldown = Math.max(0, this.hintCooldown - dt);
    if (this.crystalCooldown > 0) this.crystalCooldown = Math.max(0, this.crystalCooldown - dt);
    if (this.hazardCooldown > 0) this.hazardCooldown = Math.max(0, this.hazardCooldown - dt);

    const pcx = playerRect.x + playerRect.w * 0.5;
    const pcy = playerRect.y + playerRect.h * 0.5;
    const room = this.getRoomAtPixel(pcx, pcy);
    let roomChanged = false;

    if (room && room.roomId !== this.currentRoomId) {
      const prevRoom = this.currentRoomId ? this.roomsById.get(this.currentRoomId) || null : null;
      if (prevRoom) {
        this.resetVolatileForRoom(prevRoom.roomId);
      }
      this.currentRoomId = room.roomId;
      roomChanged = true;
      if (!this.save.visitedRooms.includes(room.roomId)) {
        this.save.visitedRooms.push(room.roomId);
        this.persistSaveState();
      }
      if (this.callbacks.onRoomEntered) this.callbacks.onRoomEntered(room, prevRoom);
    }

    for (const [torchId, rem] of Array.from(this.timedTorchTimers.entries())) {
      const m = this.mechanicsById.get(torchId);
      const grp = m ? String(m.config.group || torchId) : torchId;
      if (this.save.latchedSwitches.includes(grp)) continue;
      const next = rem - dt;
      if (next <= 0) this.timedTorchTimers.delete(torchId);
      else this.timedTorchTimers.set(torchId, next);
    }

    for (const pb of this.pushBlocks.values()) {
      if (room && pb.roomId !== room.roomId) continue;
      const mech = this.mechanicsById.get(pb.mechId);
      const pushDelay = Number(mech?.config.push_delay_sec ?? 0.25);
      const slideSpeed = Number(mech?.config.slide_speed ?? 64);

      if (pb.sliding) {
        const dx = pb.targetX - pb.x;
        const dy = pb.targetY - pb.y;
        const dist = Math.hypot(dx, dy);
        const step = slideSpeed * dt;
        if (dist <= step) {
          pb.x = pb.targetX;
          pb.y = pb.targetY;
          pb.sliding = false;
          if (this.callbacks.onSfx) this.callbacks.onSfx('SWITCH');
        } else {
          pb.x += (dx / dist) * step;
          pb.y += (dy / dist) * step;
        }
        continue;
      }

      const moving = Math.abs(inputDir.dx) > 0.2 || Math.abs(inputDir.dy) > 0.2;
      if (moving) {
        const pDirX = Math.abs(inputDir.dx) >= Math.abs(inputDir.dy) ? Math.sign(inputDir.dx) : 0;
        const pDirY = pDirX === 0 ? Math.sign(inputDir.dy) : 0;
        const probeX = playerRect.x + pDirX * 3;
        const probeY = playerRect.y + pDirY * 3;
        const touching = rectsOverlap(probeX, probeY, playerRect.w, playerRect.h, pb.x, pb.y, TILE_PX, TILE_PX);
        if (touching) {
          if (pb.pushDirX === pDirX && pb.pushDirY === pDirY) {
            pb.pushTimer += dt;
          } else {
            pb.pushDirX = pDirX;
            pb.pushDirY = pDirY;
            pb.pushTimer = dt;
          }
          if (pb.pushTimer >= pushDelay) {
            const destX = Math.round(pb.x / TILE_PX + pDirX) * TILE_PX;
            const destY = Math.round(pb.y / TILE_PX + pDirY) * TILE_PX;
            if (!this.isSolidRect(destX + 1, destY + 1, TILE_PX - 2, TILE_PX - 2, pb.mechId)) {
              pb.sliding = true;
              pb.targetX = destX;
              pb.targetY = destY;
              pb.pushTimer = 0;
            }
          }
        } else {
          pb.pushTimer = 0;
        }
      } else {
        pb.pushTimer = 0;
      }
    }

    const prevHoldCount = this.activeHoldSwitches.size;
    this.activeHoldSwitches.clear();
    for (const m of this.mechanics) {
      if (m.kind !== 'SWITCH_HOLD_WEIGHT') continue;
      const sx = m.tileX * TILE_PX;
      const sy = m.tileY * TILE_PX;
      const sw = m.widthTiles * TILE_PX;
      const sh = m.heightTiles * TILE_PX;
      let pressed = rectsOverlap(playerRect.x, playerRect.y, playerRect.w, playerRect.h, sx + 2, sy + 2, sw - 4, sh - 4);
      if (!pressed) {
        for (const pb of this.pushBlocks.values()) {
          if (rectsOverlap(pb.x + 2, pb.y + 2, TILE_PX - 4, TILE_PX - 4, sx + 2, sy + 2, sw - 4, sh - 4)) {
            pressed = true;
            break;
          }
        }
      }
      if (pressed) this.activeHoldSwitches.add(m.mechId);
    }
    if (this.activeHoldSwitches.size > prevHoldCount) {
      if (this.callbacks.onSfx) this.callbacks.onSfx('SWITCH');
      this.pushBanner('WEIGHT PLATE HELD — SHUTTER OPENED!', '#FFFFFF', 2.4);
    }

    for (const m of this.mechanics) {
      if (m.kind !== 'SWITCH_STEP_LATCH' && m.kind !== 'SWITCH_HIDDEN_POT') continue;
      if (this.save.latchedSwitches.includes(m.mechId)) continue;
      if (m.kind === 'SWITCH_HIDDEN_POT' && !this.brokenPots.has(m.mechId)) continue;

      const sx = m.tileX * TILE_PX;
      const sy = m.tileY * TILE_PX;
      const sw = m.widthTiles * TILE_PX;
      const sh = m.heightTiles * TILE_PX;
      if (rectsOverlap(playerRect.x, playerRect.y, playerRect.w, playerRect.h, sx + 2, sy + 2, sw - 4, sh - 4)) {
        this.save.latchedSwitches.push(m.mechId);
        if (m.targetId && !this.save.revealedChests.includes(m.targetId)) {
          this.save.revealedChests.push(m.targetId);
        }
        this.persistSaveState();
        if (this.callbacks.onSfx) this.callbacks.onSfx('CHIME');
        this.pushBanner('SWITCH ACTIVATED — HIDDEN CHEST APPEARED!', '#DE2626', 3.4);
      }
    }

    if (Math.abs(inputDir.dx) > 0.1 || Math.abs(inputDir.dy) > 0.1) {
      const bx = playerRect.x + inputDir.dx * 4;
      const by = playerRect.y + inputDir.dy * 4;
      for (const m of this.mechanics) {
        if (
          m.kind !== 'DOOR_SMALL_KEY' &&
          m.kind !== 'DOOR_BOSS_KEY' &&
          m.kind !== 'DOOR_CRACKED_WALL' &&
          m.kind !== 'DOOR_HOLD_SWITCH'
        ) continue;
        if (this.isDoorOpen(m.mechId)) continue;
        const dx = m.tileX * TILE_PX;
        const dy = m.tileY * TILE_PX;
        const dw = m.widthTiles * TILE_PX;
        const dh = m.heightTiles * TILE_PX;
        if (!rectsOverlap(bx, by, playerRect.w, playerRect.h, dx, dy, dw, dh)) continue;
        this.tryUnlockDoor(m);
        break;
      }
    }

    let conveyorVx = 0;
    let conveyorVy = 0;
    for (const m of this.mechanics) {
      if (room && m.roomId !== room.roomId) continue;
      const mx = m.tileX * TILE_PX;
      const my = m.tileY * TILE_PX;
      const mw = m.widthTiles * TILE_PX;
      const mh = m.heightTiles * TILE_PX;
      if (!rectsOverlap(playerRect.x, playerRect.y, playerRect.w, playerRect.h, mx, my, mw, mh)) continue;

      if (m.kind === 'CONVEYOR_BELT') {
        const speed = Number(m.config.speed ?? 42);
        conveyorVx += Number(m.config.dir_x ?? 0) * speed;
        conveyorVy += Number(m.config.dir_y ?? 0) * speed;
      } else if (m.kind === 'SPIKE_FLOOR' && this.hazardCooldown <= 0) {
        const dmg = Number(m.config.damage ?? 1);
        const kx = pcx < mx + mw * 0.5 ? -80 : 80;
        const ky = pcy < my + mh * 0.5 ? -80 : 80;
        this.hazardCooldown = 0.85;
        if (this.callbacks.onSfx) this.callbacks.onSfx('DAMAGE');
        if (this.callbacks.onDamagePlayer) this.callbacks.onDamagePlayer(dmg, kx, ky);
      }
    }

    for (const bt of this.bladeTraps.values()) {
      if (room && bt.roomId !== room.roomId) continue;
      const mech = this.mechanicsById.get(bt.mechId);
      const lungeSpeed = Number(mech?.config.lunge_speed ?? 175);
      const retractSpeed = Number(mech?.config.retract_speed ?? 56);
      const maxRangePx = Number(mech?.config.max_range_tiles ?? 6) * TILE_PX;
      const dmg = Number(mech?.config.damage ?? 1);

      if (bt.cooldown > 0) bt.cooldown = Math.max(0, bt.cooldown - dt);

      if (bt.state === 'IDLE' && bt.cooldown <= 0) {
        const bcx = bt.x + bt.w * 0.5;
        const bcy = bt.y + bt.h * 0.5;
        const dx = pcx - bcx;
        const dy = pcy - bcy;
        if (Math.abs(dy) < bt.h * 0.65 && Math.abs(dx) <= maxRangePx + 32) {
          bt.state = 'LUNGING';
          bt.dirX = Math.sign(dx);
          bt.dirY = 0;
        } else if (Math.abs(dx) < bt.w * 0.65 && Math.abs(dy) <= maxRangePx + 32) {
          bt.state = 'LUNGING';
          bt.dirX = 0;
          bt.dirY = Math.sign(dy);
        }
      } else if (bt.state === 'LUNGING') {
        const nextX = bt.x + bt.dirX * lungeSpeed * dt;
        const nextY = bt.y + bt.dirY * lungeSpeed * dt;
        const distFromHome = Math.hypot(nextX - bt.homeX, nextY - bt.homeY);
        const hitWall = this.isWallTile(
          Math.floor((nextX + bt.w * 0.5 + bt.dirX * (bt.w * 0.5)) / TILE_PX),
          Math.floor((nextY + bt.h * 0.5 + bt.dirY * (bt.h * 0.5)) / TILE_PX)
        );
        if (distFromHome >= maxRangePx || hitWall) {
          bt.state = 'RETRACTING';
          bt.cooldown = 0.2;
        } else {
          bt.x = nextX;
          bt.y = nextY;
        }
      } else if (bt.state === 'RETRACTING') {
        const dx = bt.homeX - bt.x;
        const dy = bt.homeY - bt.y;
        const dist = Math.hypot(dx, dy);
        const step = retractSpeed * dt;
        if (dist <= step) {
          bt.x = bt.homeX;
          bt.y = bt.homeY;
          bt.state = 'IDLE';
          bt.cooldown = 0.45;
        } else {
          bt.x += (dx / dist) * step;
          bt.y += (dy / dist) * step;
        }
      }

      if (this.hazardCooldown <= 0 && rectsOverlap(playerRect.x, playerRect.y, playerRect.w, playerRect.h, bt.x + 2, bt.y + 2, bt.w - 4, bt.h - 4)) {
        this.hazardCooldown = 0.9;
        if (this.callbacks.onSfx) this.callbacks.onSfx('DAMAGE');
        if (this.callbacks.onDamagePlayer) this.callbacks.onDamagePlayer(dmg, bt.dirX * 110 || 75, bt.dirY * 110 || -75);
      }
    }

    if (room && room.enemies.length > 0 && enemiesAliveInRoom === 0 && !this.save.clearedEnemyRooms.includes(room.roomId)) {
      this.save.clearedEnemyRooms.push(room.roomId);
      const hasBoss = room.enemies.some(e => e.is_boss);
      for (const m of this.mechanics) {
        if (m.kind === 'CHEST_KILL_SPAWN' && m.targetId === room.roomId) {
          if (!this.save.revealedChests.includes(m.mechId)) {
            this.save.revealedChests.push(m.mechId);
          }
        }
        if (m.kind === 'DOOR_KILL_SHUTTER' && m.roomId === room.roomId) {
          if (!this.save.openedDoors.includes(m.mechId)) {
            this.save.openedDoors.push(m.mechId);
          }
        }
      }
      if (hasBoss && !this.save.bossDefeated) {
        this.save.bossDefeated = true;
        if (this.callbacks.onHealPlayer) this.callbacks.onHealPlayer(0, true, 2);
        if (this.callbacks.onSfx) this.callbacks.onSfx('CHIME');
        this.pushBanner('VAULT WARDEN VANQUISHED! +HEART CONTAINER & RETURN WARP ACTIVE!', '#DE2626', 4.5);
      } else {
        if (this.callbacks.onSfx) this.callbacks.onSfx('CHIME');
        this.pushBanner('ROOM CLEARED! REWARD CHEST MATERIALIZED!', '#FFFFFF', 3.4);
      }
      this.persistSaveState();
    }

    return { currentRoom: room, conveyorVx, conveyorVy, roomChanged };
  }

  tryUnlockDoor(m) {
    if (this.isDoorOpen(m.mechId)) return true;
    if (m.kind === 'DOOR_SMALL_KEY') {
      if (this.save.smallKeys > 0) {
        this.save.smallKeys -= 1;
        this.save.openedDoors.push(m.mechId);
        this.persistSaveState();
        if (this.callbacks.onSfx) this.callbacks.onSfx('UNLOCK');
        this.pushBanner(`DOOR UNLOCKED! (${this.save.smallKeys} Small Key${this.save.smallKeys === 1 ? '' : 's'} left)`, '#FFFFFF');
        return true;
      } else if (this.hintCooldown <= 0) {
        this.hintCooldown = 1.6;
        this.pushBanner('LOCKED DOOR — REQUIRES A SMALL KEY', '#DE2626', 2.4);
      }
      return false;
    }

    if (m.kind === 'DOOR_BOSS_KEY') {
      if (this.save.hasBossKey) {
        this.save.openedDoors.push(m.mechId);
        this.persistSaveState();
        if (this.callbacks.onSfx) this.callbacks.onSfx('UNLOCK');
        this.pushBanner('BOSS DOOR UNLOCKED WITH BOSS KEY!', '#DE2626', 3.5);
        return true;
      } else if (this.hintCooldown <= 0) {
        this.hintCooldown = 1.6;
        this.pushBanner('ORNATE BOSS DOOR — REQUIRES THE BOSS KEY (SW VAULT)', '#DE2626', 2.8);
      }
      return false;
    }

    if (m.kind === 'DOOR_CRACKED_WALL' && this.hintCooldown <= 0) {
      this.hintCooldown = 1.6;
      this.pushBanner('CRACKED WALL — USE BOMB [Y] OR GRAB BOMBS AT PEDESTAL!', '#DE2626', 2.8);
      return false;
    }

    if (m.kind === 'DOOR_HOLD_SWITCH' && this.hintCooldown <= 0) {
      this.hintCooldown = 1.6;
      this.pushBanner('WEIGHT-PLATE SHUTTER — PUSH STONE BLOCK ONTO PLATE!', '#FFFFFF', 2.6);
      return false;
    }

    return false;
  }

  onAttackHitbox(attackRect, attackKind, playerRect) {
    if (!this.loaded) return false;
    let hitSomething = false;

    for (const m of this.mechanics) {
      const mx = m.tileX * TILE_PX;
      const my = m.tileY * TILE_PX;
      const mw = m.widthTiles * TILE_PX;
      const mh = m.heightTiles * TILE_PX;
      if (!rectsOverlap(attackRect.x, attackRect.y, attackRect.w, attackRect.h, mx - 2, my - 2, mw + 4, mh + 4)) {
        continue;
      }

      if (m.kind === 'POT_DECOY' && !this.brokenPots.has(m.mechId)) {
        this.brokenPots.add(m.mechId);
        hitSomething = true;
        if (this.callbacks.onSfx) this.callbacks.onSfx('POT');
        if (m.config.drop === 'RUPEE') {
          const amt = Number(m.config.amount ?? 5);
          if (this.callbacks.onGrantRupees) this.callbacks.onGrantRupees(amt);
          this.pushBanner(`POT SMASHED! +${amt} RUPEES`, '#FFFFFF', 1.8);
        } else if (m.config.drop === 'HEART') {
          if (this.callbacks.onHealPlayer) this.callbacks.onHealPlayer(Number(m.config.amount ?? 2));
          this.pushBanner('POT SMASHED! +HEART RESTORED', '#DE2626', 1.8);
        }
      } else if (m.kind === 'SWITCH_HIDDEN_POT' && !this.brokenPots.has(m.mechId)) {
        this.brokenPots.add(m.mechId);
        hitSomething = true;
        if (this.callbacks.onSfx) {
          this.callbacks.onSfx('POT');
          this.callbacks.onSfx('CHIME');
        }
        this.pushBanner('HIDDEN FLOOR BUTTON UNCOVERED! STEP ON IT!', '#DE2626', 3.2);
      } else if (m.kind === 'CRYSTAL_ORB' && this.crystalCooldown <= 0) {
        this.crystalCooldown = 0.35;
        this.save.crystalState = this.save.crystalState === 'RED' ? 'WHITE' : 'RED';
        this.persistSaveState();
        hitSomething = true;
        if (this.callbacks.onSfx) this.callbacks.onSfx('TOGGLE');
        this.pushBanner(
          `CRYSTAL SWITCH → ${this.save.crystalState} PEGS RAISED!`,
          this.save.crystalState === 'RED' ? '#DE2626' : '#FFFFFF',
          2.4
        );
        if (playerRect) {
          for (const peg of this.mechanics) {
            if ((peg.kind === 'CRYSTAL_PEG_RED' || peg.kind === 'CRYSTAL_PEG_WHITE') && this.isPegRaised(peg)) {
              const px = peg.tileX * TILE_PX;
              const py = peg.tileY * TILE_PX;
              const pw = peg.widthTiles * TILE_PX;
              const ph = peg.heightTiles * TILE_PX;
              if (rectsOverlap(playerRect.x, playerRect.y, playerRect.w, playerRect.h, px, py, pw, ph)) {
                if (this.callbacks.onDamagePlayer) this.callbacks.onDamagePlayer(1, playerRect.x < px ? -90 : 90, 0);
              }
            }
          }
        }
      } else if (m.kind === 'TIMED_TORCH') {
        hitSomething = true;
        this.igniteTorch(m);
      } else if (m.kind === 'DOOR_CRACKED_WALL' && !this.isDoorOpen(m.mechId)) {
        if (attackKind === 'BOMB') {
          this.save.bombedWalls.push(m.mechId);
          this.persistSaveState();
          hitSomething = true;
          if (this.callbacks.onSfx) this.callbacks.onSfx('EXPLODE');
          this.pushBanner('CRACKED WALL BLASTED OPEN! PASSAGE TO TRAP VAULT REVEALED!', '#DE2626', 3.6);
        } else if (attackKind === 'SWORD' && this.hintCooldown <= 0) {
          this.hintCooldown = 1.5;
          if (this.callbacks.onSfx) this.callbacks.onSfx('SWITCH');
          this.pushBanner('HOLLOW CLINK! USE A BOMB [Y] TO BLAST THIS WALL!', '#DE2626', 2.8);
          hitSomething = true;
        }
      }
    }

    return hitSomething;
  }

  igniteTorch(m) {
    const grp = String(m.config.group || m.mechId);
    if (this.save.latchedSwitches.includes(grp)) return;
    const duration = Number(m.config.duration_sec ?? 12.0);
    this.timedTorchTimers.set(m.mechId, duration);
    if (this.callbacks.onSfx) this.callbacks.onSfx('TOGGLE');

    const groupTorches = this.mechanics.filter(
      t => t.kind === 'TIMED_TORCH' && String(t.config.group || t.mechId) === grp
    );
    const litCount = groupTorches.filter(t => (this.timedTorchTimers.get(t.mechId) || 0) > 0).length;
    if (litCount >= groupTorches.length && groupTorches.length > 0) {
      this.save.latchedSwitches.push(grp);
      if (m.targetId && !this.save.revealedChests.includes(m.targetId)) {
        this.save.revealedChests.push(m.targetId);
      }
      this.persistSaveState();
      if (this.callbacks.onSfx) this.callbacks.onSfx('CHIME');
      this.pushBanner('ALL 4 TORCHES LIT! BONUS SMALL KEY CHEST APPEARED!', '#DE2626', 3.6);
    } else {
      this.pushBanner(`TORCH LIT (${litCount}/${groupTorches.length}) — HURRY BEFORE IT FADES!`, '#FFFFFF', 2.2);
    }
  }

  tryInteract(px, py, hasBombs = false) {
    if (!this.loaded) return false;
    const interactRadius = 26;

    for (const m of this.mechanics) {
      const cx = (m.tileX + m.widthTiles * 0.5) * TILE_PX;
      const cy = (m.tileY + m.heightTiles * 0.5) * TILE_PX;
      const reachX = m.widthTiles * TILE_PX * 0.5 + interactRadius;
      const reachY = m.heightTiles * TILE_PX * 0.5 + interactRadius;
      if (Math.abs(px - cx) > reachX || Math.abs(py - cy) > reachY) continue;

      if (
        m.kind === 'CHEST_STATIC' ||
        m.kind === 'CHEST_SWITCH_SPAWN' ||
        m.kind === 'CHEST_KILL_SPAWN' ||
        m.kind === 'CHEST_BIG_BOSS'
      ) {
        if (!this.isChestRevealed(m)) continue;
        if (this.isChestOpened(m.mechId)) {
          this.pushBanner('CHEST IS ALREADY EMPTY.', '#FFFFFF', 1.6);
          return true;
        }
        if (m.kind === 'CHEST_BIG_BOSS' && !this.save.hasBossKey) {
          this.pushBanner('BIG CHEST LOCKED — FIND THE BOSS KEY IN THE SW TRAP VAULT!', '#DE2626', 3.2);
          return true;
        }
        this.openChest(m);
        return true;
      }

      if (m.kind === 'BOMB_PEDESTAL') {
        if (this.callbacks.onUnlockItem) this.callbacks.onUnlockItem(String(m.config.item_slug || 'bomb'));
        if (this.callbacks.onSfx) this.callbacks.onSfx('CHEST');
        this.pushBanner('BOMBS EQUIPPED! PRESS [Y] NEAR THE WEST CRACKED WALL!', '#DE2626', 3.6);
        return true;
      }

      if (m.kind === 'RESET_PAD') {
        this.resetDungeon();
        return true;
      }

      if (m.kind === 'RETURN_WARP') {
        if (!this.isReturnWarpActive(m)) {
          this.pushBanner('DEFEAT THE VAULT WARDEN TO ACTIVATE THIS WARP!', '#DE2626', 2.6);
          return true;
        }
        const destX = Number(m.config.dest_tile_x ?? 36) * TILE_PX + 8;
        const destY = Number(m.config.dest_tile_y ?? 35) * TILE_PX + 8;
        if (this.callbacks.onSfx) this.callbacks.onSfx('WARP');
        if (this.callbacks.onWarpPlayer) this.callbacks.onWarpPlayer(destX, destY);
        this.pushBanner('WARPED BACK TO ENTRY ATRIUM!', '#FFFFFF', 2.6);
        return true;
      }

      if (m.kind === 'DOOR_SMALL_KEY' || m.kind === 'DOOR_BOSS_KEY') {
        if (!this.isDoorOpen(m.mechId)) {
          this.tryUnlockDoor(m);
          return true;
        }
      }

      if (m.kind === 'DOOR_CRACKED_WALL' && !this.isDoorOpen(m.mechId)) {
        if (hasBombs) {
          this.save.bombedWalls.push(m.mechId);
          this.persistSaveState();
          if (this.callbacks.onSfx) this.callbacks.onSfx('EXPLODE');
          this.pushBanner('BOMB DETONATED! CRACKED WALL BLASTED OPEN!', '#DE2626', 3.4);
        } else {
          this.pushBanner('CRACKED WALL — GRAB BOMBS AT THE PEDESTAL JUST EAST OF HERE!', '#DE2626', 3.0);
        }
        return true;
      }

      if (m.kind === 'TIMED_TORCH') {
        this.igniteTorch(m);
        return true;
      }

      if (m.kind === 'CRYSTAL_ORB' && this.crystalCooldown <= 0) {
        this.onAttackHitbox({ x: cx - 8, y: cy - 8, w: 16, h: 16 }, 'SWORD');
        return true;
      }
    }

    return false;
  }

  openChest(m) {
    this.save.openedChests.push(m.mechId);
    const reward = String(m.config.reward || 'RUPEES');
    if (this.callbacks.onSfx) this.callbacks.onSfx('CHEST');

    switch (reward) {
      case 'SMALL_KEY':
        this.save.smallKeys += 1;
        this.pushBanner(`OBTAINED SMALL KEY! (Total Keys: ${this.save.smallKeys})`, '#FFFFFF', 3.4);
        break;
      case 'BOSS_KEY':
        this.save.hasBossKey = true;
        this.pushBanner('OBTAINED THE BOSS KEY! UNLOCKS BOSS DOOR & BIG CHEST!', '#DE2626', 4.2);
        break;
      case 'DUNGEON_MAP':
        this.save.hasMap = true;
        this.pushBanner('OBTAINED DUNGEON MAP! ALL 6 ROOMS REVEALED!', '#FFFFFF', 3.4);
        break;
      case 'DUNGEON_COMPASS':
        this.save.hasCompass = true;
        this.pushBanner('OBTAINED COMPASS! BOSS LAIR & CHESTS MARKED ON MINIMAP!', '#DE2626', 3.6);
        break;
      case 'MASTER_RELIC': {
        this.save.bigChestClaimed = true;
        const rup = Number(m.config.rupees ?? 100);
        if (this.callbacks.onGrantRupees) this.callbacks.onGrantRupees(rup);
        if (this.callbacks.onHealPlayer) this.callbacks.onHealPlayer(0, true);
        this.pushBanner(`BIG CHEST CLAIMED! DARK RELIC + ${rup} RUPEES + FULL HEAL!`, '#DE2626', 4.5);
        break;
      }
      default: {
        const amt = Number(m.config.rupees ?? 20);
        if (this.callbacks.onGrantRupees) this.callbacks.onGrantRupees(amt);
        this.pushBanner(`CHEST OPENED! +${amt} RUPEES`, '#FFFFFF', 2.8);
        break;
      }
    }
    this.persistSaveState();
  }

  getHudSnapshot() {
    const curRoom = this.currentRoomId ? this.roomsById.get(this.currentRoomId) || null : this.rooms[0] || null;
    return {
      dungeonSlug: this.activeDungeonSlug,
      currentRoomId: curRoom?.roomId || '',
      currentRoomName: curRoom?.displayName || 'Test Dungeon',
      currentRoomHint: curRoom?.hintText || '',
      gridCols: this.gridCols,
      gridRows: this.gridRows,
      smallKeys: this.save.smallKeys,
      hasBossKey: this.save.hasBossKey,
      hasMap: this.save.hasMap,
      hasCompass: this.save.hasCompass,
      crystalState: this.save.crystalState,
      bossDefeated: this.save.bossDefeated,
      bigChestClaimed: this.save.bigChestClaimed,
      bannerText: this.bannerTimer > 0 ? this.bannerText : '',
      bannerColor: this.bannerColor,
      bannerTimer: this.bannerTimer,
      rooms: this.rooms.map(r => {
        const roomMechs = this.getMechanicsForRoom(r.roomId);
        const hasUnopenedChest = roomMechs.some(
          m =>
            (m.kind === 'CHEST_STATIC' ||
              m.kind === 'CHEST_SWITCH_SPAWN' ||
              m.kind === 'CHEST_KILL_SPAWN' ||
              m.kind === 'CHEST_BIG_BOSS') &&
            !this.isChestOpened(m.mechId)
        );
        return {
          roomId: r.roomId,
          gridCol: r.gridCol,
          gridRow: r.gridRow,
          roleType: r.roleType,
          visited: this.save.visitedRooms.includes(r.roomId),
          isCurrent: r.roomId === curRoom?.roomId,
          hasUnopenedChest,
          isBossRoom: r.roleType === 'BOSS_SANCTUM',
          cleared: this.save.clearedEnemyRooms.includes(r.roomId)
        };
      })
    };
  }

  persistSaveState() {
    try {
      localStorage.setItem(STORAGE_PREFIX + this.activeDungeonSlug, JSON.stringify(this.save));
    } catch (_) {}
  }

  restoreSaveState() {
    try {
      const raw = localStorage.getItem(STORAGE_PREFIX + this.activeDungeonSlug);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.dungeonSlug === this.activeDungeonSlug) {
        this.save = {
          ...this.createDefaultSave(this.activeDungeonSlug),
          ...parsed
        };
      }
    } catch (_) {}
  }
}

export const dungeonEngine = new BejsonDungeonEngine();
