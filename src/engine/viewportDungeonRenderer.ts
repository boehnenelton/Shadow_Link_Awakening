/**
 * Library:         viewportDungeonRenderer.ts
 * Module Purpose:  BEJSON 105a Dungeon Room, Mechanics & Minimap HUD Canvas Renderer (Tri-Color #000000/#FFFFFF/#DE2626)
 * Author:          Elton Boehnen · boehnenelton2024@gmail.com
 * Release_Version: 300
 * Date:            2026-12-23
 * RELATIONAL_ID:   e8a93f10-4b72-4d39-91ab-5f2081c4de30
 */

import { dungeonEngine, DungeonMechanicDef, DungeonRoomDef } from '../lib/lib_bejson_Gaming_dungeon_engine';

const TILE = 16;

function drawStoneWallTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  wallColor: string,
  trimColor: string
): void {
  ctx.fillStyle = wallColor;
  ctx.fillRect(x, y, TILE, TILE);
  // Subtle brick bevel
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(x, y, TILE, 2);
  ctx.fillRect(x, y, 2, TILE);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(x, y + TILE - 2, TILE, 2);
  ctx.fillRect(x + TILE - 2, y, 2, TILE);
  // Mortar seam
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(x, y + 7, TILE, 1);
  ctx.fillRect(x + 7, y, 1, 7);
  ctx.fillRect(x + 12, y + 8, 1, 7);
  // Corner trim dot
  ctx.fillStyle = trimColor;
  ctx.globalAlpha = 0.14;
  ctx.fillRect(x + 2, y + 2, 2, 2);
  ctx.globalAlpha = 1;
}

function drawRoomShell(ctx: CanvasRenderingContext2D, room: DungeonRoomDef): void {
  const ox = room.originTileX;
  const oy = room.originTileY;
  for (let ly = 0; ly < room.tileH; ly++) {
    for (let lx = 0; lx < room.tileW; lx++) {
      const gx = ox + lx;
      const gy = oy + ly;
      const px = gx * TILE;
      const py = gy * TILE;
      if (dungeonEngine.isWallTile(gx, gy)) {
        drawStoneWallTile(ctx, px, py, room.palette.wall, room.palette.trim);
      } else {
        const checker = (lx + ly) % 2 === 0;
        ctx.fillStyle = checker ? room.palette.floor_a : room.palette.floor_b;
        ctx.fillRect(px, py, TILE, TILE);
        // Subtle floor stone border
        ctx.fillStyle = 'rgba(255,255,255,0.03)';
        ctx.fillRect(px, py, TILE, 1);
        ctx.fillRect(px, py, 1, TILE);
      }
    }
  }

  // Interior perimeter accent border around playable floor
  const ix = (ox + 2) * TILE;
  const iy = (oy + 2) * TILE;
  const iw = (room.tileW - 4) * TILE;
  const ih = (room.tileH - 4) * TILE;
  ctx.strokeStyle = room.palette.trim;
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 1;
  ctx.strokeRect(ix + 0.5, iy + 0.5, iw - 1, ih - 1);
  ctx.globalAlpha = 1;
}

function drawPot(ctx: CanvasRenderingContext2D, x: number, y: number, broken: boolean): void {
  if (broken) {
    ctx.fillStyle = '#52525b';
    ctx.fillRect(x + 3, y + 10, 3, 2);
    ctx.fillRect(x + 10, y + 5, 3, 2);
    ctx.fillRect(x + 8, y + 11, 2, 2);
    return;
  }
  ctx.fillStyle = '#000000';
  ctx.fillRect(x + 2, y + 3, 12, 11);
  ctx.fillStyle = '#92400e';
  ctx.fillRect(x + 3, y + 4, 10, 9);
  ctx.fillStyle = '#b45309';
  ctx.fillRect(x + 4, y + 5, 4, 5);
  // Pot rim
  ctx.fillStyle = '#d97706';
  ctx.fillRect(x + 4, y + 2, 8, 2);
  ctx.fillStyle = '#000000';
  ctx.fillRect(x + 5, y + 3, 6, 1);
}

function drawDoor(ctx: CanvasRenderingContext2D, m: DungeonMechanicDef, tick: number): void {
  const x = m.tileX * TILE;
  const y = m.tileY * TILE;
  const w = m.widthTiles * TILE;
  const h = m.heightTiles * TILE;
  const open = dungeonEngine.isDoorOpen(m.mechId);

  if (open) {
    // Open archway threshold markers
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(x, y, w, h);
    if (m.kind === 'DOOR_CRACKED_WALL') {
      // Rubble chunks at doorway edges
      ctx.fillStyle = '#52525b';
      ctx.fillRect(x + 2, y + 1, 4, 3);
      ctx.fillRect(x + w - 7, y + h - 4, 5, 3);
    }
    return;
  }

  if (m.kind === 'DOOR_CRACKED_WALL') {
    // Cracked stone wall with crimson fissure hint
    ctx.fillStyle = '#2d2429';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.25, y + 2);
    ctx.lineTo(x + w * 0.48, y + h * 0.45);
    ctx.lineTo(x + w * 0.35, y + h * 0.72);
    ctx.lineTo(x + w * 0.65, y + h - 2);
    ctx.moveTo(x + w * 0.48, y + h * 0.45);
    ctx.lineTo(x + w * 0.78, y + h * 0.32);
    ctx.stroke();

    const pulse = 0.45 + 0.35 * Math.sin(tick * 0.08);
    ctx.strokeStyle = `rgba(222, 38, 38, ${pulse.toFixed(2)})`;
    ctx.lineWidth = 1;
    ctx.stroke();
    return;
  }

  if (m.kind === 'DOOR_BOSS_KEY') {
    ctx.fillStyle = '#18090c';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#DE2626';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    // Ornate skull emblem at center
    const cx = x + w * 0.5;
    const cy = y + h * 0.5;
    ctx.fillStyle = '#DE2626';
    ctx.fillRect(cx - 7, cy - 6, 14, 11);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(cx - 5, cy - 4, 10, 7);
    ctx.fillStyle = '#000000';
    ctx.fillRect(cx - 3, cy - 2, 2, 2);
    ctx.fillRect(cx + 1, cy - 2, 2, 2);
    ctx.fillRect(cx - 1, cy + 1, 2, 2);
    return;
  }

  if (m.kind === 'DOOR_HOLD_SWITCH' || m.kind === 'DOOR_KILL_SHUTTER') {
    ctx.fillStyle = '#141418';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    // Iron shutter bars
    ctx.fillStyle = '#71717a';
    if (w >= h) {
      for (let bx = x + 6; bx < x + w - 4; bx += 8) ctx.fillRect(bx, y + 2, 3, h - 4);
    } else {
      for (let by = y + 6; by < y + h - 4; by += 8) ctx.fillRect(x + 2, by, w - 4, 3);
    }
    ctx.fillStyle = '#DE2626';
    ctx.fillRect(x + w * 0.5 - 3, y + h * 0.5 - 3, 6, 6);
    return;
  }

  // DOOR_SMALL_KEY
  ctx.fillStyle = '#1c1917';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
  const cx = x + w * 0.5;
  const cy = y + h * 0.5;
  // Keyhole plate
  ctx.fillStyle = '#DE2626';
  ctx.fillRect(cx - 6, cy - 6, 12, 12);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(cx - 2, cy - 3, 4, 4);
  ctx.fillRect(cx - 1, cy + 1, 2, 3);
}

function drawChest(ctx: CanvasRenderingContext2D, m: DungeonMechanicDef, tick: number): void {
  if (!dungeonEngine.isChestRevealed(m)) return;
  const x = m.tileX * TILE;
  const y = m.tileY * TILE;
  const w = m.widthTiles * TILE;
  const h = m.heightTiles * TILE;
  const opened = dungeonEngine.isChestOpened(m.mechId);
  const isBig = m.kind === 'CHEST_BIG_BOSS';

  // Subtle arrival shimmer for unopened chests
  if (!opened) {
    const glow = 0.25 + 0.2 * Math.sin(tick * 0.1);
    ctx.fillStyle = isBig ? `rgba(222,38,38,${glow.toFixed(2)})` : `rgba(255,255,255,${glow.toFixed(2)})`;
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  }

  ctx.fillStyle = '#000000';
  ctx.fillRect(x + 1, y + 2, w - 2, h - 3);
  ctx.fillStyle = isBig ? (opened ? '#3f1515' : '#991b1b') : (opened ? '#27272a' : '#52525b');
  ctx.fillRect(x + 2, y + 3, w - 4, h - 5);

  // Lid trim
  ctx.strokeStyle = isBig ? '#DE2626' : '#FFFFFF';
  ctx.lineWidth = isBig ? 2 : 1;
  ctx.strokeRect(x + 2, y + 3, w - 4, h - 5);

  if (opened) {
    ctx.fillStyle = '#09090b';
    ctx.fillRect(x + 3, y + 4, w - 6, Math.max(4, h * 0.4));
  } else {
    // Clasp / Lock
    ctx.fillStyle = isBig ? '#FFFFFF' : '#DE2626';
    const cw = isBig ? 8 : 4;
    const ch = isBig ? 7 : 4;
    ctx.fillRect(x + w * 0.5 - cw * 0.5, y + h * 0.5 - ch * 0.5, cw, ch);
  }
}

export function renderDungeonTerrainAndMechanics(
  ctx: CanvasRenderingContext2D,
  camX: number,
  camY: number,
  viewportW: number,
  viewportH: number,
  tick: number
): void {
  if (!dungeonEngine.isLoaded()) return;

  // 1. Render visible room floors & walls
  for (const room of dungeonEngine.getRooms()) {
    const rx = room.originTileX * TILE;
    const ry = room.originTileY * TILE;
    const rw = room.tileW * TILE;
    const rh = room.tileH * TILE;
    if (rx + rw < camX - 32 || rx > camX + viewportW + 32 || ry + rh < camY - 32 || ry > camY + viewportH + 32) {
      continue;
    }
    drawRoomShell(ctx, room);
  }

  // 2. Floor-layer mechanics (conveyors, spikes, switches, pads, warps, lowered crystal pegs)
  for (const m of dungeonEngine.getMechanics()) {
    const x = m.tileX * TILE;
    const y = m.tileY * TILE;
    const w = m.widthTiles * TILE;
    const h = m.heightTiles * TILE;
    if (x + w < camX - 32 || x > camX + viewportW + 32 || y + h < camY - 32 || y > camY + viewportH + 32) {
      continue;
    }

    if (m.kind === 'CONVEYOR_BELT') {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#52525b';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      const offset = (tick * 0.7) % 16;
      ctx.strokeStyle = '#DE2626';
      ctx.lineWidth = 1.5;
      for (let gx = x + offset; gx < x + w - 4; gx += 16) {
        for (let gy = y + 8; gy < y + h; gy += 16) {
          ctx.beginPath();
          ctx.moveTo(gx - 3, gy - 4);
          ctx.lineTo(gx + 3, gy);
          ctx.lineTo(gx - 3, gy + 4);
          ctx.stroke();
        }
      }
    } else if (m.kind === 'SPIKE_FLOOR') {
      ctx.fillStyle = '#18181b';
      ctx.fillRect(x, y, w, h);
      for (let sy = 0; sy < m.heightTiles; sy++) {
        for (let sx = 0; sx < m.widthTiles; sx++) {
          const tx = x + sx * TILE;
          const ty = y + sy * TILE;
          // 4 metallic spikes per tile
          for (const [ox, oy] of [[4, 4], [12, 4], [4, 12], [12, 12]]) {
            ctx.fillStyle = '#a1a1aa';
            ctx.beginPath();
            ctx.moveTo(tx + ox, ty + oy - 3);
            ctx.lineTo(tx + ox + 3, ty + oy + 2);
            ctx.lineTo(tx + ox - 3, ty + oy + 2);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#DE2626';
            ctx.fillRect(tx + ox - 0.5, ty + oy - 3, 1, 2);
          }
        }
      }
    } else if (m.kind === 'SWITCH_STEP_LATCH') {
      const latched = dungeonEngine.isSwitchLatched(m.mechId);
      ctx.fillStyle = '#000000';
      ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
      ctx.fillStyle = latched ? '#DE2626' : '#52525b';
      ctx.fillRect(x + 3, y + 3, w - 6, h - 6);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 2.5, y + 2.5, w - 5, h - 5);
    } else if (m.kind === 'SWITCH_HOLD_WEIGHT') {
      const held = dungeonEngine.isHoldSwitchPressed(m.mechId);
      ctx.fillStyle = '#000000';
      ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
      ctx.fillStyle = held ? '#DE2626' : '#27272a';
      ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
      ctx.strokeStyle = held ? '#FFFFFF' : '#DE2626';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
      // Weight cross mark
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(x + w * 0.5 - 3, y + h * 0.5 - 1, 6, 2);
      ctx.fillRect(x + w * 0.5 - 1, y + h * 0.5 - 3, 2, 6);
    } else if (m.kind === 'SWITCH_HIDDEN_POT') {
      const broken = dungeonEngine.isPotBroken(m.mechId);
      if (broken) {
        const latched = dungeonEngine.isSwitchLatched(m.mechId);
        ctx.fillStyle = '#000000';
        ctx.fillRect(x + 2, y + 2, 12, 12);
        ctx.fillStyle = latched ? '#FFFFFF' : '#DE2626';
        ctx.fillRect(x + 4, y + 4, 8, 8);
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 2.5, y + 2.5, 11, 11);
      } else {
        drawPot(ctx, x, y, false);
      }
    } else if (m.kind === 'POT_DECOY') {
      drawPot(ctx, x, y, dungeonEngine.isPotBroken(m.mechId));
    } else if (m.kind === 'RESET_PAD') {
      ctx.fillStyle = '#09090b';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#DE2626';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 6px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('RESET', x + w * 0.5, y + h * 0.5 + 2);
      ctx.textAlign = 'left';
    } else if (m.kind === 'RETURN_WARP') {
      const active = dungeonEngine.isReturnWarpActive(m);
      const cx = x + w * 0.5;
      const cy = y + h * 0.5;
      ctx.fillStyle = '#000000';
      ctx.beginPath();
      ctx.arc(cx, cy, w * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = active ? '#DE2626' : '#3f3f46';
      ctx.lineWidth = 2;
      ctx.stroke();
      if (active) {
        const rPulse = (w * 0.2) + Math.abs(Math.sin(tick * 0.1)) * (w * 0.2);
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, cy, rPulse, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (m.kind === 'CRYSTAL_PEG_RED' || m.kind === 'CRYSTAL_PEG_WHITE') {
      const raised = dungeonEngine.isPegRaised(m);
      const isRed = m.kind === 'CRYSTAL_PEG_RED';
      const col = isRed ? '#DE2626' : '#FFFFFF';
      for (let py = 0; py < m.heightTiles; py++) {
        for (let px = 0; px < m.widthTiles; px++) {
          const tx = x + px * TILE;
          const ty = y + py * TILE;
          if (raised) {
            ctx.fillStyle = '#000000';
            ctx.fillRect(tx + 2, ty + 1, 12, 14);
            ctx.fillStyle = col;
            ctx.fillRect(tx + 3, ty + 2, 10, 11);
            ctx.fillStyle = isRed ? '#fca5a5' : '#d4d4d8';
            ctx.fillRect(tx + 4, ty + 3, 4, 4);
          } else {
            ctx.fillStyle = 'rgba(0,0,0,0.5)';
            ctx.fillRect(tx + 3, ty + 3, 10, 10);
            ctx.strokeStyle = col;
            ctx.globalAlpha = 0.4;
            ctx.strokeRect(tx + 3.5, ty + 3.5, 9, 9);
            ctx.globalAlpha = 1;
          }
        }
      }
    }
  }

  // 3. Elevated / interactive mechanics (doors, crystal orbs, torches, bomb pedestal, chests)
  for (const m of dungeonEngine.getMechanics()) {
    const x = m.tileX * TILE;
    const y = m.tileY * TILE;
    const w = m.widthTiles * TILE;
    const h = m.heightTiles * TILE;
    if (x + w < camX - 32 || x > camX + viewportW + 32 || y + h < camY - 32 || y > camY + viewportH + 32) {
      continue;
    }

    if (
      m.kind === 'DOOR_SMALL_KEY' ||
      m.kind === 'DOOR_BOSS_KEY' ||
      m.kind === 'DOOR_HOLD_SWITCH' ||
      m.kind === 'DOOR_CRACKED_WALL' ||
      m.kind === 'DOOR_KILL_SHUTTER'
    ) {
      drawDoor(ctx, m, tick);
    } else if (
      m.kind === 'CHEST_STATIC' ||
      m.kind === 'CHEST_SWITCH_SPAWN' ||
      m.kind === 'CHEST_KILL_SPAWN' ||
      m.kind === 'CHEST_BIG_BOSS'
    ) {
      drawChest(ctx, m, tick);
    } else if (m.kind === 'CRYSTAL_ORB') {
      const state = dungeonEngine.getSaveState().crystalState;
      const cx = x + 8;
      const cy = y + 8;
      ctx.fillStyle = '#000000';
      ctx.fillRect(x + 2, y + 2, 12, 12);
      ctx.fillStyle = state === 'RED' ? '#DE2626' : '#FFFFFF';
      ctx.beginPath();
      ctx.arc(cx, cy, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = state === 'RED' ? '#FFFFFF' : '#DE2626';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else if (m.kind === 'TIMED_TORCH') {
      const grp = String(m.config.group || m.mechId);
      const permLit = dungeonEngine.isSwitchLatched(grp);
      const rem = dungeonEngine.getTorchRemainingSec(m.mechId);
      const maxDur = Number(m.config.duration_sec ?? 12.0);
      const isLit = permLit || rem > 0;
      const cx = x + 8;
      const cy = y + 8;
      ctx.fillStyle = '#000000';
      ctx.fillRect(x + 3, y + 4, 10, 10);
      ctx.fillStyle = '#52525b';
      ctx.fillRect(x + 4, y + 5, 8, 8);
      if (isLit) {
        const flick = Math.sin(tick * 0.35) * 1.2;
        ctx.fillStyle = '#DE2626';
        ctx.beginPath();
        ctx.arc(cx, cy - 1 + flick * 0.3, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(cx, cy - 1, 2.3, 0, Math.PI * 2);
        ctx.fill();
        if (!permLit && rem > 0) {
          const frac = Math.max(0, Math.min(1, rem / maxDur));
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(cx, cy, 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
          ctx.stroke();
        }
      }
    } else if (m.kind === 'BOMB_PEDESTAL') {
      ctx.fillStyle = '#18181b';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#DE2626';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      // Bomb icon
      ctx.fillStyle = '#000000';
      ctx.beginPath();
      ctx.arc(x + 8, y + 9, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1;
      ctx.stroke();
      // Lit spark fuse
      ctx.fillStyle = tick % 12 < 6 ? '#DE2626' : '#FFFFFF';
      ctx.fillRect(x + 9, y + 2, 3, 3);
    }
  }

  // 4. Dynamic moving entities: Push-Blocks & Blade Traps
  for (const m of dungeonEngine.getMechanics()) {
    if (m.kind === 'PUSH_BLOCK') {
      const pb = dungeonEngine.getPushBlockRuntime(m.mechId);
      if (!pb) continue;
      ctx.fillStyle = '#000000';
      ctx.fillRect(pb.x, pb.y, TILE, TILE);
      ctx.fillStyle = '#3f3f46';
      ctx.fillRect(pb.x + 1, pb.y + 1, TILE - 2, TILE - 2);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1;
      ctx.strokeRect(pb.x + 2.5, pb.y + 2.5, TILE - 5, TILE - 5);
      ctx.fillStyle = '#DE2626';
      ctx.fillRect(pb.x + 6, pb.y + 6, 4, 4);
    } else if (m.kind === 'BLADE_TRAP') {
      const bt = dungeonEngine.getBladeTrapRuntime(m.mechId);
      if (!bt) continue;
      ctx.fillStyle = '#000000';
      ctx.fillRect(bt.x, bt.y, bt.w, bt.h);
      ctx.fillStyle = '#52525b';
      ctx.fillRect(bt.x + 2, bt.y + 2, bt.w - 4, bt.h - 4);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bt.x + 2, bt.y + 2, bt.w - 4, bt.h - 4);
      // Corner blades
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(bt.x, bt.y, 4, 4);
      ctx.fillRect(bt.x + bt.w - 4, bt.y, 4, 4);
      ctx.fillRect(bt.x, bt.y + bt.h - 4, 4, 4);
      ctx.fillRect(bt.x + bt.w - 4, bt.y + bt.h - 4, 4, 4);
      // Crimson sensor core
      ctx.fillStyle = '#DE2626';
      ctx.fillRect(bt.x + bt.w * 0.5 - 4, bt.y + bt.h * 0.5 - 4, 8, 8);
    }
  }
}

export function renderDungeonHudOverlay(
  ctx: CanvasRenderingContext2D,
  canvasW: number,
  canvasH: number,
  tick: number
): void {
  if (!dungeonEngine.isLoaded()) return;
  const snap = dungeonEngine.getHudSnapshot();

  ctx.save();

  // Top-right 3x2 Dungeon Minimap & Key/Crystal Panel
  const cellW = 24;
  const cellH = 16;
  const gap = 3;
  const mapW = snap.gridCols * cellW + (snap.gridCols - 1) * gap;
  const mapH = snap.gridRows * cellH + (snap.gridRows - 1) * gap;
  const panelW = Math.max(mapW + 14, 118);
  const panelH = mapH + 46;
  const panelX = canvasW - panelW - 8;
  const panelY = 44;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.88)';
  ctx.fillRect(panelX, panelY, panelW, panelH);
  ctx.strokeStyle = '#DE2626';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(panelX + 0.5, panelY + 0.5, panelW - 1, panelH - 1);

  const gridStartX = panelX + Math.floor((panelW - mapW) / 2);
  const gridStartY = panelY + 6;

  for (const r of snap.rooms) {
    const visible = r.visited || snap.hasMap;
    if (!visible) continue;
    const rx = gridStartX + r.gridCol * (cellW + gap);
    const ry = gridStartY + r.gridRow * (cellH + gap);

    ctx.fillStyle = r.isCurrent ? '#FFFFFF' : r.visited ? '#27272a' : '#09090b';
    ctx.fillRect(rx, ry, cellW, cellH);
    ctx.strokeStyle = r.isCurrent ? '#DE2626' : r.visited ? '#71717a' : '#3f3f46';
    ctx.lineWidth = 1;
    ctx.strokeRect(rx + 0.5, ry + 0.5, cellW - 1, cellH - 1);

    if (snap.hasCompass && r.isBossRoom) {
      ctx.fillStyle = '#DE2626';
      ctx.fillRect(rx + cellW - 7, ry + 3, 4, 4);
    }
    if (snap.hasCompass && r.hasUnopenedChest && !r.isCurrent) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(rx + 3, ry + cellH - 6, 3, 3);
    }
    if (r.isCurrent && tick % 30 < 20) {
      ctx.fillStyle = '#DE2626';
      ctx.fillRect(rx + Math.floor(cellW / 2) - 2, ry + Math.floor(cellH / 2) - 2, 4, 4);
    }
  }

  // Dungeon Inventory Counters (Keys, Boss Key, Map, Compass, Crystal)
  const infoY = gridStartY + mapH + 13;
  ctx.font = 'bold 8.5px monospace';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(`KEYS:${snap.smallKeys}`, panelX + 7, infoY);
  ctx.fillStyle = snap.hasBossKey ? '#DE2626' : '#52525b';
  ctx.fillText(snap.hasBossKey ? 'BOSS:YES' : 'BOSS:NO', panelX + 58, infoY);

  const infoY2 = infoY + 12;
  ctx.fillStyle = snap.hasMap ? '#FFFFFF' : '#52525b';
  ctx.fillText('MAP', panelX + 7, infoY2);
  ctx.fillStyle = snap.hasCompass ? '#FFFFFF' : '#52525b';
  ctx.fillText('CMP', panelX + 31, infoY2);
  ctx.fillStyle = snap.crystalState === 'RED' ? '#DE2626' : '#FFFFFF';
  ctx.fillText(`CRY:${snap.crystalState === 'RED' ? 'RED' : 'WHT'}`, panelX + 58, infoY2);

  // Room Title & Hint bar (above bottom telemetry bar)
  const roomBarW = Math.min(canvasW - 16, 340);
  const roomBarY = canvasH - 52;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
  ctx.fillRect(8, roomBarY, roomBarW, 22);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1;
  ctx.strokeRect(8.5, roomBarY + 0.5, roomBarW - 1, 21);
  ctx.fillStyle = '#DE2626';
  ctx.font = 'bold 8.5px monospace';
  ctx.fillText(snap.currentRoomName.toUpperCase(), 14, roomBarY + 9);
  ctx.fillStyle = '#d4d4d8';
  ctx.font = '7.5px monospace';
  const maxChars = Math.floor((roomBarW - 14) / 4.7);
  const hint = snap.currentRoomHint.length > maxChars
    ? snap.currentRoomHint.slice(0, maxChars - 1) + '…'
    : snap.currentRoomHint;
  ctx.fillText(hint, 14, roomBarY + 18);

  // Center-Top Event Banner
  if (snap.bannerText) {
    const bw = Math.min(canvasW - 24, 340);
    const bx = Math.round((canvasW - bw) / 2);
    const by = 44;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.92)';
    ctx.fillRect(bx, by, bw, 24);
    ctx.strokeStyle = snap.bannerColor === '#DE2626' ? '#DE2626' : '#FFFFFF';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, 23);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 8.5px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(snap.bannerText, canvasW / 2, by + 15);
    ctx.textAlign = 'left';
  }

  ctx.restore();
}
