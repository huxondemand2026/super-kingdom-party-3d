import http from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { WebSocketServer } from 'ws';
import { randomBytes, randomUUID } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { verifySolanaSignature, verifySolanaTransactionOnRpc } from './server/solana-verifier.js';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml'
};
const DIST_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'dist');

export const DEFAULT_PORT = Number(process.env.PORT || 3001);
export const MAX_PLAYERS_PER_ROOM = 64;
export const TARGET_PARTY_FIELD = 24;
export const SERVER_TREASURY_PUBKEY =
  process.env.TREASURY_PUBKEY || 'KP3Dy7W9xQv4M8N2rT6bH5pL3vA9sK2wX7mZ4qR8nP1';

const BOT_NAMES = [
  'PudgyAce', 'ToadiePop', 'CrownFox', 'StarPlush', 'MarioDash',
  'PenguKing', 'KoopaZap', 'TurboBean', 'CloudHop', 'GlacierKid',
  'PipeZoom', 'CoinBaron', 'LumaSpark', 'FrostyPudgy', 'MagmaRex',
  'SunnyShroom', 'VelvetPuff', 'NovaKnight', 'BumperBot', 'PixelDuke',
  'ChillyWaddle', 'MintyDash', 'GigaStar', 'CrownHunter', 'SkyJumper',
  'WaddlePro', 'HyperBell', 'NeonYoshi', 'BlazeTiger', 'GoldKong',
  'RoyalBlob'
];
const BOT_HEROES = [
  'Pudgy Pengu', 'Plumber Ace', 'Pudgy Santa', 'Toadie Cap', 'Elf Sprinter',
  'Reindeer Dash', 'Aurora Princess', 'Dino Buddy', 'Nutcracker Bot',
  'Blaze Tiger', 'Gold Kong', 'Grinch Boss'
];

function safeText(value, fallback, max = 24) {
  return String(value ?? fallback).replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, max) || fallback;
}

function clampNum(value, min, max, fallback = 0) {
  return Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
}

function send(socket, payload) {
  if (socket.readyState === socket.OPEN) {
    socket.send(JSON.stringify(payload));
  }
}

function createRoomBots(count = TARGET_PARTY_FIELD - 1) {
  const bots = [];
  for (let i = 0; i < count; i++) {
    const col = i % 6;
    const row = Math.floor(i / 6);
    const startX = (col - 2.5) * 2.55;
    const startZ = 3.0 - row * 2.45;
    bots.push({
      id: `srv-bot-${i + 1}`,
      name: BOT_NAMES[i % BOT_NAMES.length],
      hero: BOT_HEROES[i % BOT_HEROES.length],
      isBot: true,
      x: startX,
      y: 0.1,
      z: startZ,
      vx: 0,
      vy: 0,
      vz: 0,
      rotation: Math.PI,
      skill: 0.84 + ((i * 29) % 23) / 100,
      phase: i * 1.37,
      score: 0,
      knockbacks: 0,
      stunUntil: 0,
      finished: false,
      finishTime: null,
      eliminated: false
    });
  }
  return bots;
}

export function createPartyServer({ port = DEFAULT_PORT, host = '0.0.0.0', tickMs = 50, enableBots = true } = {}) {
  const rooms = new Map();
  const httpServer = http.createServer((req, res) => {
    let pathname = '/';
    try { pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); }
    catch { res.writeHead(400).end('Bad request'); return; }
    if (pathname === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ ok: true, rooms: rooms.size }));
      return;
    }
    const target = path.resolve(DIST_ROOT, `.${pathname}`);
    if (target !== DIST_ROOT && !target.startsWith(DIST_ROOT + path.sep)) {
      res.writeHead(403).end('Forbidden'); return;
    }
    let file = target;
    if (existsSync(file) && statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!existsSync(file) || !statSync(file).isFile()) { res.writeHead(404).end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': MIME_TYPES[path.extname(file)] || 'application/octet-stream', 'X-Content-Type-Options': 'nosniff' });
    createReadStream(file).pipe(res);
  });
  const wss = new WebSocketServer({ server: httpServer, maxPayload: 32 * 1024 });
  const ready = new Promise((resolve, reject) => {
    httpServer.once('listening', resolve);
    httpServer.once('error', reject);
  });
  httpServer.listen(port, host);

  function getOrCreateRoom(requestedName, mode = 'Party Royale', wagerSol = 0) {
    let roomId = safeText(requestedName, 'kingdom-plaza', 32)
      .replace(/[^a-z0-9_-]/gi, '')
      .toLowerCase() || 'kingdom-plaza';

    if (roomId === 'quickplay') {
      // Find first open room below capacity, else create party-N
      let best = null;
      for (const [id, r] of rooms.entries()) {
        if (id.startsWith('party-') && r.members.size < MAX_PLAYERS_PER_ROOM) {
          if (!best || r.members.size > best.members.size) best = r;
        }
      }
      if (best) roomId = best.id;
      else roomId = `party-${rooms.size + 1}`;
    }

    let room = rooms.get(roomId);
    if (!room) {
      room = {
        id: roomId,
        mode: safeText(mode, 'Party Royale', 32),
        wagerSol: clampNum(Number(wagerSol), 0, 100, 0),
        members: new Map(),
        bots: enableBots ? createRoomBots(TARGET_PARTY_FIELD - 1) : [],
        phase: 'active',
        round: 1,
        roundStartAt: Date.now(),
        courseLength: 190,
        crown: { holderId: null, x: 0, y: 1.5, z: -72 },
        hexFallen: new Set(),
        finishOrder: [],
        lastBotTick: Date.now()
      };
      rooms.set(roomId, room);
    }
    return room;
  }

  function serializePlayer(p) {
    return {
      id: p.id,
      name: p.name,
      hero: p.hero,
      wallet: p.wallet || null,
      verifiedWallet: Boolean(p.verifiedWallet),
      x: Number(p.x.toFixed(3)),
      y: Number(p.y.toFixed(3)),
      z: Number(p.z.toFixed(3)),
      vx: Number(p.vx.toFixed(2)),
      vy: Number(p.vy.toFixed(2)),
      vz: Number(p.vz.toFixed(2)),
      rotation: Number(p.rotation.toFixed(3)),
      powerup: p.powerup || null,
      anim: p.anim || 'idle',
      score: p.score || 0,
      kos: p.kos || 0,
      crowns: p.crowns || 0,
      eliminated: Boolean(p.eliminated),
      finished: Boolean(p.finished),
      finishTime: p.finishTime
    };
  }

  function broadcast(room, payload, exceptSocket = null) {
    const raw = JSON.stringify(payload);
    for (const entry of room.members.values()) {
      if (entry.socket !== exceptSocket && entry.socket.readyState === entry.socket.OPEN) {
        entry.socket.send(raw);
      }
    }
  }

  function activeBotSlice(room) {
    if (!enableBots) return [];
    const needed = Math.max(0, TARGET_PARTY_FIELD - room.members.size);
    return room.bots.slice(0, needed);
  }

  function resetRoomRound(room, nextRound = 1) {
    room.round = nextRound;
    room.roundStartAt = Date.now();
    room.finishOrder = [];
    room.hexFallen.clear();
    room.crown = { holderId: null, x: 0, y: 1.5, z: -72 };
    let idx = 0;
    for (const entry of room.members.values()) {
      const col = idx % 6;
      const row = Math.floor(idx / 6);
      entry.player.x = (col - 2.5) * 2.55;
      entry.player.y = 0.2;
      entry.player.z = 3.0 - row * 2.45;
      entry.player.finished = false;
      entry.player.finishTime = null;
      entry.player.eliminated = false;
      idx++;
    }
    room.bots = enableBots ? createRoomBots(TARGET_PARTY_FIELD - 1) : [];
    broadcast(room, {
      type: 'round-reset',
      round: room.round,
      mode: room.mode,
      crown: room.crown
    });
  }

  wss.on('connection', (socket) => {
    const id = randomUUID();
    const authNonce = randomBytes(16).toString('hex');
    const player = {
      id,
      name: 'Challenger',
      hero: 'Plumber Ace',
      wallet: null,
      verifiedWallet: false,
      wagerSig: null,
      x: 0,
      y: 0.2,
      z: 3,
      vx: 0,
      vy: 0,
      vz: 0,
      rotation: Math.PI,
      powerup: null,
      anim: 'idle',
      level: 1,
      mode: 'Party Royale',
      room: null,
      score: 0,
      kos: 0,
      crowns: 0,
      eliminated: false,
      finished: false,
      finishTime: null,
      lastAttackAt: 0
    };
    const entry = { socket, player, alive: true, authNonce };

    send(socket, {
      type: 'auth-challenge',
      id,
      nonce: authNonce,
      treasury: SERVER_TREASURY_PUBKEY
    });

    socket.on('message', async (raw) => {
      let message;
      try {
        message = JSON.parse(raw.toString());
      } catch {
        return;
      }
      if (!message || typeof message !== 'object') return;

      if (message.type === 'auth-verify') {
        const pub = safeText(message.publicKey, '', 64);
        const sig = safeText(message.signature, '', 128);
        const msg = String(message.message || '');
        const hasNonce = msg.includes(authNonce);
        const valid = hasNonce && verifySolanaSignature(pub, msg, sig);
        if (valid) {
          player.wallet = pub;
          player.verifiedWallet = true;
          send(socket, { type: 'auth-ok', publicKey: pub });
        } else {
          send(socket, { type: 'auth-error', reason: 'Invalid Ed25519 signature or nonce' });
        }
        return;
      }

      if (message.type === 'verify-wager') {
        const txSig = safeText(message.txSignature, '', 128);
        const check = await verifySolanaTransactionOnRpc(txSig, message.rpcUrl);
        if (check.ok) player.wagerSig = txSig;
        send(socket, { type: 'wager-verified', ...check, txSignature: txSig });
        return;
      }

      if (message.type === 'join') {
        if (player.room) return;
        player.name = safeText(message.name, 'Challenger', 18);
        player.hero = safeText(message.hero, 'Plumber Ace', 24);
        player.level = clampNum(Number(message.level), 1, 300, 1);
        player.mode = safeText(message.mode, 'Party Royale', 32);
        if (message.wallet && !player.wallet) {
          player.wallet = safeText(message.wallet, '', 64);
        }

        const room = getOrCreateRoom(message.room, player.mode, message.wagerSol);
        if (room.members.size >= MAX_PLAYERS_PER_ROOM) {
          send(socket, { type: 'room-full', room: room.id, capacity: MAX_PLAYERS_PER_ROOM });
          socket.close(1013, 'Room full');
          return;
        }

        const slotIndex = room.members.size;
        const col = slotIndex % 6;
        const row = Math.floor(slotIndex / 6);
        player.x = (col - 2.5) * 2.55;
        player.y = 0.2;
        player.z = 3.0 - row * 2.45;
        player.room = room.id;
        room.members.set(player.id, entry);

        const peers = [...room.members.values()]
          .filter((m) => m.player.id !== player.id)
          .map((m) => serializePlayer(m.player));

        send(socket, {
          type: 'welcome',
          id: player.id,
          room: room.id,
          mode: room.mode,
          round: room.round,
          capacity: MAX_PLAYERS_PER_ROOM,
          treasury: SERVER_TREASURY_PUBKEY,
          spawn: { x: player.x, y: player.y, z: player.z },
          players: peers,
          bots: activeBotSlice(room),
          crown: room.crown,
          hexFallen: [...room.hexFallen]
        });

        broadcast(room, { type: 'player-joined', player: serializePlayer(player) }, socket);
        return;
      }

      if (!player.room) return;
      const room = rooms.get(player.room);
      if (!room) return;

      if (message.type === 'state') {
        player.x = clampNum(message.x, -80, 80, player.x);
        player.y = clampNum(message.y, -40, 120, player.y);
        player.z = clampNum(message.z, -420, 60, player.z);
        player.vx = clampNum(message.vx, -60, 60, 0);
        player.vy = clampNum(message.vy, -60, 60, 0);
        player.vz = clampNum(message.vz, -60, 60, 0);
        player.rotation = clampNum(message.rotation, -Math.PI * 4, Math.PI * 4, player.rotation);
        player.powerup = message.powerup ? safeText(message.powerup, '', 20) : null;
        player.anim = safeText(message.anim, 'run', 16);
        player.hero = safeText(message.hero, player.hero, 24);
        player.name = safeText(message.name, player.name, 18);
        player.score = clampNum(message.score, 0, 1_000_000, player.score);
        player.eliminated = Boolean(message.eliminated);
        return;
      }

      if (message.type === 'pvp-attack') {
        const now = Date.now();
        if (now - player.lastAttackAt < 250) return;
        player.lastAttackAt = now;

        const kind = safeText(message.kind, 'tackle', 20);
        const originX = clampNum(message.x, -80, 80, player.x);
        const originY = clampNum(message.y, -40, 120, player.y);
        const originZ = clampNum(message.z, -420, 60, player.z);
        const radius = kind === 'ground-pound' ? 5.2 : kind === 'shockwave' ? 6.5 : 3.2;
        const force = kind === 'star-ram' ? 18 : kind === 'shockwave' ? 16 : 12.5;

        const hits = [];
        for (const targetEntry of room.members.values()) {
          if (targetEntry.player.id === player.id || targetEntry.player.eliminated) continue;
          const tp = targetEntry.player;
          const dx = tp.x - originX;
          const dy = tp.y - originY;
          const dz = tp.z - originZ;
          const dist = Math.hypot(dx, dy, dz);
          if (dist <= radius) {
            const nx = dist > 0.01 ? dx / dist : Math.sin(player.rotation);
            const nz = dist > 0.01 ? dz / dist : Math.cos(player.rotation);
            const impulse = { kx: nx * force, ky: 7.2, kz: nz * force };
            player.kos++;
            player.score += 50;
            if (room.crown.holderId === tp.id) {
              room.crown.holderId = player.id;
            }
            send(targetEntry.socket, {
              type: 'pvp-knockback',
              attackerId: player.id,
              attackerName: player.name,
              kind,
              ...impulse
            });
            hits.push({ targetId: tp.id, targetName: tp.name, ...impulse });
          }
        }

        for (const bot of activeBotSlice(room)) {
          if (bot.eliminated) continue;
          const dx = bot.x - originX;
          const dz = bot.z - originZ;
          const dist = Math.hypot(dx, bot.y - originY, dz);
          if (dist <= radius) {
            const nx = dist > 0.01 ? dx / dist : 0;
            const nz = dist > 0.01 ? dz / dist : -1;
            bot.vx += nx * force;
            bot.vy = 6.5;
            bot.vz += nz * force;
            bot.stunUntil = now + 900;
            player.kos++;
            player.score += 35;
            if (room.crown.holderId === bot.id) {
              room.crown.holderId = player.id;
            }
            hits.push({ targetId: bot.id, targetName: bot.name, kx: nx * force, ky: 6.5, kz: nz * force });
          }
        }

        if (hits.length > 0 || ['shockwave', 'ground-pound', 'fireball'].includes(kind)) {
          broadcast(room, {
            type: 'pvp-event',
            attackerId: player.id,
            attackerName: player.name,
            kind,
            x: originX,
            y: originY,
            z: originZ,
            hits,
            crownHolderId: room.crown.holderId
          });
        }
        return;
      }

      if (message.type === 'crown-grab') {
        if (!room.crown.holderId || room.crown.holderId === player.id) {
          room.crown.holderId = player.id;
          player.crowns++;
          broadcast(room, { type: 'crown-update', holderId: player.id, holderName: player.name });
        }
        return;
      }

      if (message.type === 'hex-step') {
        const tileId = safeText(message.tileId, '', 32);
        if (tileId && !room.hexFallen.has(tileId)) {
          room.hexFallen.add(tileId);
          broadcast(room, { type: 'hex-fall', tileId });
        }
        return;
      }

      if (message.type === 'emote') {
        const emote = safeText(message.emote, 'gg', 16);
        broadcast(room, { type: 'emote', id: player.id, name: player.name, emote });
        return;
      }

      if (message.type === 'goal-reached') {
        if (!player.finished) {
          player.finished = true;
          player.finishTime = Number(((Date.now() - room.roundStartAt) / 1000).toFixed(2));
          room.finishOrder.push({ id: player.id, name: player.name, time: player.finishTime, isHuman: true, wallet: player.wallet });
          player.score += Math.max(100, 600 - room.finishOrder.length * 25);
          broadcast(room, {
            type: 'player-finished',
            id: player.id,
            name: player.name,
            place: room.finishOrder.length,
            time: player.finishTime
          });
        }
        return;
      }

      if (message.type === 'request-next-round') {
        resetRoomRound(room, (room.round % 3) + 1);
      }
    });

    socket.on('close', () => {
      if (!player.room) return;
      const room = rooms.get(player.room);
      if (!room) return;
      room.members.delete(id);
      if (room.crown.holderId === id) {
        room.crown.holderId = null;
        broadcast(room, { type: 'crown-update', holderId: null, holderName: null });
      }
      broadcast(room, { type: 'player-left', id });
      if (room.members.size === 0) rooms.delete(room.id);
    });

    socket.on('error', (err) => {
      console.warn('[party-server] socket error:', err.message);
    });
    socket.on('pong', () => {
      entry.alive = true;
    });
  });

  // 20Hz Authoritative Room Simulation & State Snapshot Broadcast
  const simInterval = setInterval(() => {
    const now = Date.now();
    for (const room of rooms.values()) {
      if (room.members.size === 0) continue;
      const dt = Math.min(0.1, (now - room.lastBotTick) / 1000);
      room.lastBotTick = now;

      const bots = activeBotSlice(room);
      for (let i = 0; i < bots.length; i++) {
        const b = bots[i];
        if (b.eliminated || b.finished) continue;

        if (now < b.stunUntil) {
          b.x = clampNum(b.x + b.vx * dt, -10, 10, b.x);
          b.y = Math.max(0.1, b.y + b.vy * dt);
          b.z += b.vz * dt;
          b.vy -= 22 * dt;
          b.vx *= 0.9;
          b.vz *= 0.9;
          continue;
        }

        const speed = 6.2 + b.skill * 2.5;
        b.z -= speed * dt;
        const targetX = Math.sin(now * 0.0011 + b.phase) * 5.2;
        b.vx = (targetX - b.x) * 2.2;
        b.x = clampNum(b.x + b.vx * dt, -8.5, 8.5, b.x);
        b.y = 0.1 + Math.abs(Math.sin(now * 0.006 + b.phase)) * (i % 4 === 0 ? 1.4 : 0.15);
        b.rotation = Math.PI + Math.atan2(b.vx, -speed) * 0.35;

        if (b.z <= -room.courseLength + 2) {
          b.finished = true;
          b.finishTime = Number(((now - room.roundStartAt) / 1000).toFixed(2));
          room.finishOrder.push({ id: b.id, name: b.name, time: b.finishTime, isHuman: false });
        }
      }

      if (room.crown.holderId) {
        const holder = room.members.get(room.crown.holderId)?.player || bots.find((b) => b.id === room.crown.holderId);
        if (holder) {
          room.crown.x = holder.x;
          room.crown.y = holder.y + 2.4;
          room.crown.z = holder.z;
          holder.score = (holder.score || 0) + 1;
        }
      }

      const playersSnap = [...room.members.values()].map((m) => serializePlayer(m.player));
      const botsSnap = bots.map((b) => ({
        id: b.id,
        name: b.name,
        hero: b.hero,
        x: Number(b.x.toFixed(2)),
        y: Number(b.y.toFixed(2)),
        z: Number(b.z.toFixed(2)),
        rotation: Number(b.rotation.toFixed(2)),
        finished: b.finished,
        eliminated: b.eliminated,
        stunned: now < b.stunUntil
      }));

      broadcast(room, {
        type: 'snapshot',
        t: now,
        round: room.round,
        players: playersSnap,
        bots: botsSnap,
        crown: room.crown
      });
    }
  }, tickMs);

  const heartbeat = setInterval(() => {
    for (const room of rooms.values()) {
      for (const entry of room.members.values()) {
        if (!entry.alive) {
          entry.socket.terminate();
          continue;
        }
        entry.alive = false;
        entry.socket.ping();
      }
    }
  }, 30000);

  simInterval.unref?.();
  heartbeat.unref?.();

  function close() {
    clearInterval(simInterval);
    clearInterval(heartbeat);
    for (const client of wss.clients) {
      try { client.terminate(); } catch {}
    }
    return new Promise((resolve) => wss.close(() => httpServer.close(resolve)));
  }

  return { wss, httpServer, rooms, ready, close };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const srv = createPartyServer({ port: DEFAULT_PORT });
  const shutdown = () => srv.close().then(() => process.exit(0));
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  console.log(`SUPER KINGDOM PARTY 3D authoritative PvP server listening on ws://0.0.0.0:${DEFAULT_PORT} (max ${MAX_PLAYERS_PER_ROOM} players/room)`);
  console.log(`Solana Treasury Pubkey: ${SERVER_TREASURY_PUBKEY}`);
}
