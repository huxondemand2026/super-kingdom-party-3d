import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import {
  SANTA_SEASON, WORLDS, HEROES, POWERUPS, COSMETICS, NFT_CATALOG, BATTLE_PASS_TIERS, PARTY_MODES, UPGRADES
} from './worlds.js';
import { applyGraphicsQuality, clearGraphicsCache } from './graphics.js';
import { VfxSystem } from './vfx.js';
import { makeHeroModel, addNameplate, animateCharacter, showCharacterEmote } from './characters.js';
import { SoundEngine } from './audio.js';
import { buildMarioCourse } from './worldBuilder.js';
import {
  createTournamentField, getTournamentRound, getAIFinishTime,
  rankTournamentStage, simulateTournamentStage, formatTime,
  getStartingGridPosition, getHumanGridSlot, getCompetitorGridSlot,
  getMovementFacingYaw, getMovementVector
} from './tournament.js';
import {
  SolanaClient, SOLANA_CLUSTERS, detectWalletProviders, shortenAddress
} from './solana.js';

const $ = (id) => document.getElementById(id);
const DEFAULT_STORAGE_KEY = 'super-kingdom-party-3d-v3';
const DEFAULT_TREASURY = 'KP3Dy7W9xQv4M8N2rT6bH5pL3vA9sK2wX7mZ4qR8nP1';

function defaultProfileState() {
  return {
    username: '',
    coins: 250,
    crowns: 0,
    stars: 0,
    shards: 0,
    level: 1,
    unlockedHeroes: ['Plumber Ace', 'Pudgy Pengu'],
    selectedHero: 'Pudgy Pengu',
    completed: [],
    claimed: [],
    passXP: 0,
    premiumPass: false,
    passClaimed: [],
    passVipClaimed: [],
    ownedNfts: [],
    equippedNft: null,
    mintedNfts: {},
    eggs: 1,
    ownedCosmetics: ['Classic Kingdom'],
    selectedCosmetic: 'Classic Kingdom',
    upgrades: { speed: 0, jump: 0, magnet: 0, heart: 0, knockback: 0, luck: 0 },
    stats: { runs: 0, stomps: 0, kos: 0, coins: 0 },
    dailyClaimed: '',
    dailyStreak: 0,
    gfxQuality: 'high',
    solanaCluster: 'devnet'
  };
}

function loadState(walletPubkey = null) {
  const base = defaultProfileState();
  const key = walletPubkey ? `skp3d-profile-${walletPubkey}` : DEFAULT_STORAGE_KEY;
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '{}');
    return {
      ...base,
      ...saved,
      upgrades: { ...base.upgrades, ...(saved.upgrades || {}) },
      stats: { ...base.stats, ...(saved.stats || {}) }
    };
  } catch {
    return base;
  }
}

let state = loadState();
const sound = new SoundEngine();
const solana = new SolanaClient(state.solanaCluster || 'devnet');

function save() {
  const key = solana.publicKey ? `skp3d-profile-${solana.publicKey}` : DEFAULT_STORAGE_KEY;
  try {
    localStorage.setItem(key, JSON.stringify(state));
  } catch {}
  updateWalletHud();
}

function getEquippedNft() {
  return NFT_CATALOG.find((n) => n.slug === state.equippedNft) || null;
}

function getHeroMeta(name) {
  return HEROES.find((h) => h.name === name) || HEROES[0];
}

function upgradeLevel(id) {
  return state.upgrades?.[id] || 0;
}

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

// 3D Engine State
let scene, camera, renderer, composer, bloomPass, sunLight, clock, vfx;
let courseCtx = null;
let player = null;
let velY = 0, moveVX = 0, moveVZ = 0, grounded = false;
let jumpsLeft = 2, jumpBuffer = 0, coyoteTime = 0, jumpHeld = false;
let dashTimer = 0, dashCooldown = 0, groundPounding = false, groundPoundHang = 0, boostTimer = 0, spinTimer = 0, stompCombo = 0;
let activePowerup = null, powerCharges = 0, starTimer = 0, featherTimer = 0;
let activePipe = null, pipeProgress = 0;
let projectiles = [];
let screenShake = 0, camFovOffset = 0, camYawOffset = 0;

// Gameplay & Mode State
let keys = {};
let playing = false, paused = false, inGameScene = false;
let mode = 'Party Royale', level = 1, levelLength = 196;
let hearts = 3, shielded = false, hitCooldown = 0, respawnTimer = 0, playerEliminated = false;
let checkpointZ = 3, respawnPoint = { x: 0, y: 1, z: 2.5 };
let levelCoins = 0, runTime = 0, gameTime = 0, countdownRemaining = 0, countdownStep = 0;
let toastTimer = 0, bossHealth = 100, safeRadius = 20, lastZoneHit = 0, survivalWave = 0;
let eliminationPhase = 0, teamScores = { snow: 0, flame: 0 }, playerTeamFinished = false;
let tournament = null;

// Multiplayer State
let raceBots = [];
let remotePlayers = new Map();
let serverBots = new Map();
let multiplayerSocket = null;
let serverTreasury = DEFAULT_TREASURY;
let lastNetSend = 0;
let currentRoom = new URLSearchParams(location.search).get('room') || 'quickplay';
let crownHolderId = null;

function updateWalletHud() {
  if ($('coin-count')) $('coin-count').textContent = state.coins;
  if ($('crown-count')) $('crown-count').textContent = state.crowns;
  if ($('star-count')) $('star-count').textContent = state.stars;
  if ($('shard-count')) $('shard-count').textContent = state.shards || 0;

  const heroMeta = getHeroMeta(state.selectedHero);
  if ($('showcase-hero-emoji')) $('showcase-hero-emoji').textContent = heroMeta.emoji;
  if ($('showcase-hero-name')) $('showcase-hero-name').textContent = heroMeta.name;

  const tier = Math.min(40, Math.floor((state.passXP || 0) / 100));
  if ($('pass-tier-label')) $('pass-tier-label').innerHTML = `TIER ${String(tier).padStart(2, '0')} <i>/ 40</i>`;
  if ($('pass-bar-fill')) $('pass-bar-fill').style.width = `${(tier / 40) * 100}%`;

  const dot = $('sol-dot');
  const label = $('wallet-label');
  const bal = $('wallet-balance');
  if (solana.publicKey) {
    dot?.classList.add('connected');
    if (label) label.textContent = state.username ? `${state.username} (${shortenAddress(solana.publicKey)})` : shortenAddress(solana.publicKey);
    if (bal) bal.textContent = `${solana.balanceSol.toFixed(2)} SOL`;
    if ($('showcase-wallet-short')) $('showcase-wallet-short').textContent = state.username || shortenAddress(solana.publicKey);
    if ($('profile-tag')) $('profile-tag').textContent = shortenAddress(solana.publicKey);
  } else {
    dot?.classList.remove('connected');
    if (label) label.textContent = 'CONNECT WALLET';
    if (bal) bal.textContent = solana.cluster.id.toUpperCase();
  }
  if ($('showcase-cluster')) $('showcase-cluster').textContent = solana.cluster.id.toUpperCase();
}

function showToast(msg) {
  const t = $('toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.remove('hidden');
  toastTimer = 2.3;
}

function pushKillFeed(msg) {
  const kf = $('kill-feed');
  if (!kf) return;
  const item = document.createElement('div');
  item.className = 'kf-item';
  item.textContent = msg;
  kf.prepend(item);
  while (kf.children.length > 4) kf.lastChild.remove();
  setTimeout(() => item.remove(), 4800);
}

function updateHearts() {
  const hero = getHeroMeta(state.selectedHero);
  const max = 3 + upgradeLevel('heart') + (hero.name === 'Gold Kong' ? 1 : 0);
  if ($('hearts')) {
    $('hearts').textContent = '❤️'.repeat(Math.max(0, hearts)) + '🖤'.repeat(Math.max(0, max - Math.max(0, hearts)));
  }
}

function updatePowerupHud() {
  const badge = $('powerup-badge');
  if (!badge) return;
  if (starTimer > 0) {
    badge.textContent = `⭐ STAR ${starTimer.toFixed(1)}s`;
  } else if (featherTimer > 0) {
    badge.textContent = `🪶 FEATHER ${featherTimer.toFixed(1)}s`;
  } else if (activePowerup) {
    const p = POWERUPS[activePowerup];
    badge.textContent = `${p.icon} ${p.name.toUpperCase()} (${powerCharges})`;
  } else {
    badge.textContent = 'NO ITEM';
  }
}

function disposeObject(obj) {
  if (!obj) return;
  scene?.remove(obj);
  obj.traverse?.((node) => {
    node.geometry?.dispose?.();
    const mats = Array.isArray(node.material) ? node.material : [node.material];
    for (const m of mats) m?.dispose?.();
  });
}

function clearWorld() {
  if (player) {
    disposeObject(player);
    player = null;
  }
  if (courseCtx) {
    const lists = [
      courseCtx.platforms, courseCtx.scenery, courseCtx.coins,
      courseCtx.qBlocks, courseCtx.bricks, courseCtx.springs.map((s) => s.group),
      courseCtx.hazards.map((h) => h.group), courseCtx.foes.map((f) => f.group),
      courseCtx.checkpoints.map((c) => c.group),
      courseCtx.crownObj ? [courseCtx.crownObj] : [],
      courseCtx.safeZone ? [courseCtx.safeZone] : [],
      courseCtx.goal ? [courseCtx.goal] : []
    ];
    const seen = new Set();
    for (const list of lists) {
      for (const obj of list) {
        if (obj && !seen.has(obj)) {
          seen.add(obj);
          disposeObject(obj);
        }
      }
    }
  }
  for (const bot of raceBots) disposeObject(bot.group);
  for (const proj of projectiles) disposeObject(proj.mesh);
  raceBots = [];
  projectiles = [];
  courseCtx = null;
  vfx?.clear();
}

function init3D() {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.1, 680);

  renderer = new THREE.WebGLRenderer({
    canvas: $('world'),
    antialias: true,
    powerPreference: 'high-performance'
  });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.06, 0.25, 0.94);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  const hemi = new THREE.HemisphereLight(0xffffff, 0x1b3a6b, 1.15);
  scene.add(hemi);

  sunLight = new THREE.DirectionalLight(0xfff4d6, 3.1);
  sunLight.position.set(-22, 38, 22);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.left = -36;
  sunLight.shadow.camera.right = 36;
  sunLight.shadow.camera.top = 36;
  sunLight.shadow.camera.bottom = -36;
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 140;
  sunLight.shadow.bias = -0.00025;
  sunLight.shadow.normalBias = 0.03;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const rim = new THREE.DirectionalLight(0x7be8ff, 1.15);
  rim.position.set(28, 18, -32);
  scene.add(rim);

  vfx = new VfxSystem(scene);
  clock = new THREE.Clock();

  applyGraphicsQuality(state.gfxQuality || 'high', renderer, bloomPass, sunLight);
  buildHomeWorld();

  window.addEventListener('resize', () => {
    if (!camera || !renderer) return;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer?.setSize(window.innerWidth, window.innerHeight);
    bloomPass?.setSize(window.innerWidth, window.innerHeight);
  });

  animate();
}

function buildHomeWorld() {
  clearWorld();
  const world = WORLDS[0];
  courseCtx = buildMarioCourse({ scene, renderer, world, level: 1, mode: 'Home', length: 90, gridCount: 1 });
  const nft = getEquippedNft();
  const showcaseHero = makeHeroModel(state.selectedHero, state.selectedCosmetic, true, nft?.auraColor || null);
  showcaseHero.position.set(2.8, 0.1, -2.5);
  showcaseHero.scale.setScalar(1.35);
  showcaseHero.rotation.y = -0.38;
  scene.add(showcaseHero);
  player = showcaseHero;
  camera.position.set(-3.5, 6.4, 15.5);
  camera.lookAt(1.5, 2.2, -5.5);
}

function getFieldSize() {
  if (mode === 'Tournament') return tournament?.entrants?.length || 20;
  if (['Party Royale', 'Crown Brawl', 'Hex Drop Survival', 'Kingdom Race', 'Elimination Heat', 'Team Snow vs Flame'].includes(mode)) return 24;
  if (mode === 'Boss Citadel') return 6;
  return 4;
}

function buildActiveLevel() {
  clearWorld();
  const worldIndex = mode === 'Tournament'
    ? ((tournament?.round || 1) - 1) * 3
    : (Math.floor((level - 1) / 20) % WORLDS.length);
  const world = WORLDS[worldIndex];

  levelLength = 186;
  if (mode === 'Tournament') levelLength = getTournamentRound(tournament?.round || 1).length;
  if (mode === 'Party Royale') levelLength = 196;
  if (mode === 'Crown Brawl' || mode === 'Hex Drop Survival') levelLength = 140;

  $('world-name').textContent = world.name.toUpperCase();
  $('level-number').textContent = mode === 'Tournament' ? `R${tournament?.round || 1}` : level;

  courseCtx = buildMarioCourse({ scene, renderer, world, level, mode, length: levelLength, gridCount: getFieldSize() });

  const field = mode === 'Tournament'
    ? (tournament?.entrants || createTournamentField(20)).filter((p) => !p.isHuman)
    : createTournamentField(getFieldSize()).slice(1);
  const totalEntrants = field.length + 1;
  const humanSlot = getHumanGridSlot(totalEntrants);
  const humanStart = getStartingGridPosition(humanSlot, totalEntrants);

  const nft = getEquippedNft();
  player = makeHeroModel(state.selectedHero, state.selectedCosmetic, true, nft?.auraColor || null);
  player.position.set(humanStart.startX, 0.25, humanStart.startZ);
  player.rotation.y = Math.PI;
  scene.add(player);
  addNameplate(player, 'YOU', { isPlayer: true, verifiedWallet: Boolean(solana.verifiedAuth) });

  const heroMeta = getHeroMeta(state.selectedHero);
  hearts = 3 + upgradeLevel('heart') + (['Gold Kong', 'Pudgy Santa'].includes(heroMeta.name) ? 1 : 0);
  shielded = Boolean(heroMeta.shield);
  velY = 0; moveVX = 0; moveVZ = 0; grounded = true; jumpsLeft = 2;
  jumpBuffer = 0; coyoteTime = 0; dashTimer = 0; dashCooldown = 0;
  groundPounding = false; boostTimer = 0; activePowerup = null; powerCharges = 0;
  starTimer = 0; featherTimer = 0; activePipe = null;
  levelCoins = 0; runTime = 0; respawnTimer = 0; hitCooldown = 0; playerEliminated = false;
  checkpointZ = 3; respawnPoint = { x: humanStart.startX, y: 0.4, z: humanStart.startZ };
  bossHealth = 100; safeRadius = 20; lastZoneHit = 0; survivalWave = 0; eliminationPhase = 0;
  teamScores = { snow: 0, flame: 0 }; playerTeamFinished = false; crownHolderId = null;

  updateHearts();
  updatePowerupHud();

  // Local AI Rivals (replaced live by serverBots/remotePlayers when connected!)
  for (let i = 0; i < field.length; i++) {
    const entrant = field[i];
    const botModel = makeHeroModel(entrant.hero, 'Classic Kingdom', false);
    const slot = getCompetitorGridSlot(i, totalEntrants);
    const pos = getStartingGridPosition(slot, totalEntrants);
    botModel.position.set(pos.startX, 0.25, pos.startZ);
    botModel.rotation.y = Math.PI;
    scene.add(botModel);
    addNameplate(botModel, entrant.name);
    const speed = mode === 'Tournament'
      ? levelLength / getAIFinishTime(entrant, tournament?.round || 1, levelLength)
      : 6.0 + entrant.skill * 2.2;
    const finishTime = mode === 'Tournament'
      ? getAIFinishTime(entrant, tournament?.round || 1, levelLength)
      : levelLength / speed + (((i * 7) % 9) - 4) * 0.35;
    raceBots.push({
      group: botModel,
      id: entrant.id,
      name: entrant.name,
      hero: entrant.hero,
      speed,
      finishTime,
      startX: pos.startX,
      startZ: pos.startZ,
      finishX: pos.finishX,
      phase: i * 1.9,
      vx: 0,
      vy: 0,
      vz: 0,
      stunUntil: 0,
      finished: false,
      eliminated: false,
      team: entrant.team || 'flame',
      skill: entrant.skill,
      entrant
    });
  }

  // Diagnostic hooks
  window.__KINGDOM_PARTY_FIELD__ = { totalEntrants, humanStart, world: world.name, mode };

  const obj = $('objective-text');
  if (obj) {
    if (mode === 'Crown Brawl') obj.textContent = 'Grab the Golden Crown & knock rivals out!';
    else if (mode === 'Hex Drop Survival') obj.textContent = 'Stay on collapsing hex tiles & bump rivals!';
    else if (mode === 'Boss Citadel') obj.textContent = 'Stomp the Bowser Boss 3× and grab the Flagpole!';
    else obj.textContent = 'Smash ? Blocks, ride Clear Pipes & reach the Flagpole!';
  }

  if (courseCtx.foes.some((f) => f.boss)) {
    $('boss-fill').style.width = '100%';
    $('boss-bar')?.classList.remove('hidden');
  } else {
    $('boss-bar')?.classList.add('hidden');
  }

  camera.position.set(humanStart.startX, 7.2, humanStart.startZ + 14.5);
  camera.lookAt(humanStart.startX, 1.8, humanStart.startZ - 6);
  updateLeaderboardHud();
}

// ---------- Authoritative Multiplayer WebSocket Client ----------

const LIVE_PVP_WSS = 'wss://super-kingdom-party-3d.onrender.com';

function connectMultiplayer() {
  if (multiplayerSocket && multiplayerSocket.readyState <= 1) return;
  const params = new URLSearchParams(location.search);
  const isLocalHost = ['localhost', '127.0.0.1', ''].includes(location.hostname);
  const defaultWs = isLocalHost
    ? `ws://${location.hostname || 'localhost'}:3001`
    : (location.hostname.endsWith('onrender.com') || location.hostname.endsWith('trycloudflare.com')
        ? `wss://${location.host}`
        : LIVE_PVP_WSS);
  const endpoint = params.get('server') || defaultWs;
  try {
    const ws = new WebSocket(endpoint);
    multiplayerSocket = ws;

    ws.addEventListener('open', () => {
      if ($('net-pill')) $('net-pill').textContent = '🟢 ONLINE PVP';
      if ($('menu-net-status')) $('menu-net-status').textContent = '🟢 Live Server Connected';
    });

    ws.addEventListener('message', async (ev) => {
      let msg;
      try { msg = JSON.parse(ev.data); } catch { return; }

      if (msg.type === 'auth-challenge') {
        ws.clientId = msg.id;
        if (msg.treasury) serverTreasury = msg.treasury;

        if (solana.publicKey && solana.wallet) {
          try {
            const auth = await solana.signAuthChallenge(msg.nonce, currentRoom);
            ws.send(JSON.stringify({ type: 'auth-verify', ...auth }));
          } catch {}
        }

        ws.send(JSON.stringify({
          type: 'join',
          name: solana.publicKey ? shortenAddress(solana.publicKey) : state.selectedHero,
          hero: state.selectedHero,
          level,
          mode,
          room: currentRoom,
          wallet: solana.publicKey || null
        }));
        return;
      }

      if (msg.type === 'auth-ok') {
        showToast(`◈ WALLET VERIFIED ON SERVER: ${shortenAddress(msg.publicKey)}`);
        return;
      }

      if (msg.type === 'welcome') {
        ws.clientId = msg.id;
        currentRoom = msg.room;
        if (msg.treasury) serverTreasury = msg.treasury;
        showToast(`🌐 ROOM ${msg.room.toUpperCase()} · ${1 + (msg.players?.length || 0)} HUMANS + BOTS`);
        if ($('menu-net-status')) $('menu-net-status').textContent = `🌐 Room: ${msg.room}`;
        // Switch from local bots to server-synchronized bots if server provides them
        if (Array.isArray(msg.bots) && msg.bots.length > 0 && inGameScene) {
          for (const lb of raceBots) lb.group.visible = false;
        }
        for (const p of msg.players || []) upsertRemoteEntity(remotePlayers, p, true);
        for (const b of msg.bots || []) upsertRemoteEntity(serverBots, b, false);
        return;
      }

      if (msg.type === 'player-joined' && msg.player) {
        upsertRemoteEntity(remotePlayers, msg.player, true);
        pushKillFeed(`🌐 ${msg.player.name} joined!`);
      }

      if (msg.type === 'player-left') {
        const old = remotePlayers.get(msg.id);
        if (old) {
          disposeObject(old.group);
          remotePlayers.delete(msg.id);
        }
      }

      if (msg.type === 'snapshot') {
        if (inGameScene && (msg.bots?.length || 0) > 0) {
          for (const lb of raceBots) lb.group.visible = false;
        }
        for (const p of msg.players || []) {
          if (p.id !== ws.clientId) upsertRemoteEntity(remotePlayers, p, true);
        }
        for (const b of msg.bots || []) upsertRemoteEntity(serverBots, b, false);
        if (msg.crown) {
          crownHolderId = msg.crown.holderId;
          if (courseCtx?.crownObj) {
            courseCtx.crownObj.visible = !crownHolderId;
          }
        }
      }

      if (msg.type === 'pvp-knockback') {
        if (starTimer <= 0 && !shielded) {
          moveVX += msg.kx || 0;
          velY = Math.max(velY, msg.ky || 7);
          moveVZ += msg.kz || 0;
          grounded = false;
          screenShake = 0.4;
          sound.bonk();
          vfx?.spawnBurst(player.position, 0xff477e, 14, 7, 1.1);
          showToast(`💥 BONKED BY ${String(msg.attackerName || 'RIVAL').toUpperCase()}!`);
        }
      }

      if (msg.type === 'pvp-event') {
        vfx?.spawnShockwave(new THREE.Vector3(msg.x, msg.y, msg.z), 0xffaa33, 5.2);
        if (msg.hits?.length) {
          for (const h of msg.hits) {
            pushKillFeed(`💥 ${msg.attackerName} bonked ${h.targetName}!`);
          }
        }
      }

      if (msg.type === 'hex-fall' && courseCtx) {
        const tile = courseCtx.hexTiles.find((t) => t.userData.tileId === msg.tileId);
        if (tile && !tile.userData.triggered) {
          tile.userData.triggered = true;
          tile.userData.fallTimer = 0.55;
        }
      }

      if (msg.type === 'crown-update') {
        crownHolderId = msg.holderId;
        if (msg.holderName) pushKillFeed(`👑 ${msg.holderName} grabbed the Crown!`);
      }

      if (msg.type === 'emote') {
        if (msg.id === ws.clientId && player) showCharacterEmote(player, msg.emote);
        else {
          const target = remotePlayers.get(msg.id);
          if (target) showCharacterEmote(target.group, msg.emote);
        }
      }

      if (msg.type === 'player-finished') {
        pushKillFeed(`🏁 ${msg.name} finished #${msg.place} (${msg.time}s)`);
      }
    });

    ws.addEventListener('close', () => {
      if ($('net-pill')) $('net-pill').textContent = '🤖 LOCAL AI';
      if ($('menu-net-status')) $('menu-net-status').textContent = '🤖 Offline AI Party Mode';
    });
    ws.addEventListener('error', () => {
      try { ws.close(); } catch {}
    });
  } catch {
    multiplayerSocket = null;
  }
}

function upsertRemoteEntity(map, data, isHuman) {
  if (!data || !scene) return;
  let ent = map.get(data.id);
  if (!ent) {
    const group = makeHeroModel(data.hero || 'Pudgy Pengu', 'Classic Kingdom', false);
    group.position.set(data.x || 0, data.y || 0.2, data.z || 0);
    group.rotation.y = data.rotation ?? Math.PI;
    scene.add(group);
    addNameplate(group, data.name || 'Player', { verifiedWallet: Boolean(data.verifiedWallet) });
    ent = {
      id: data.id,
      name: data.name || 'Player',
      group,
      targetX: data.x || 0,
      targetY: data.y || 0.2,
      targetZ: data.z || 0,
      targetRot: data.rotation ?? Math.PI,
      vx: 0,
      vy: 0,
      vz: 0,
      isHuman,
      finished: Boolean(data.finished),
      eliminated: Boolean(data.eliminated),
      score: data.score || 0
    };
    map.set(data.id, ent);
  }
  ent.targetX = data.x ?? ent.targetX;
  ent.targetY = data.y ?? ent.targetY;
  ent.targetZ = data.z ?? ent.targetZ;
  ent.targetRot = data.rotation ?? ent.targetRot;
  ent.vx = data.vx || 0;
  ent.vy = data.vy || 0;
  ent.vz = data.vz || 0;
  ent.finished = Boolean(data.finished);
  ent.eliminated = Boolean(data.eliminated);
  ent.score = data.score || 0;
  ent.group.visible = !ent.eliminated && inGameScene;
}

function stopMultiplayer() {
  if (multiplayerSocket) {
    try { multiplayerSocket.close(); } catch {}
    multiplayerSocket = null;
  }
  for (const r of remotePlayers.values()) disposeObject(r.group);
  for (const b of serverBots.values()) disposeObject(b.group);
  remotePlayers.clear();
  serverBots.clear();
}

function sendNetState() {
  if (!multiplayerSocket || multiplayerSocket.readyState !== WebSocket.OPEN || !player) return;
  const now = performance.now();
  if (now - lastNetSend < 50) return;
  lastNetSend = now;
  multiplayerSocket.send(JSON.stringify({
    type: 'state',
    x: player.position.x,
    y: player.position.y,
    z: player.position.z,
    vx: moveVX,
    vy: velY,
    vz: moveVZ,
    rotation: player.rotation.y,
    powerup: starTimer > 0 ? 'star' : activePowerup,
    anim: groundPounding ? 'pound' : !grounded ? 'jump' : Math.hypot(moveVX, moveVZ) > 1 ? 'run' : 'idle',
    hero: state.selectedHero,
    name: solana.publicKey ? shortenAddress(solana.publicKey) : state.selectedHero,
    score: levelCoins * 10,
    eliminated: playerEliminated
  }));
}

function triggerPvpAttack(kind) {
  if (!player || !playing) return;
  const hero = getHeroMeta(state.selectedHero);
  const nft = getEquippedNft();
  const knockMult = 1 + upgradeLevel('knockback') * 0.12 + (nft?.knockBonus || 0) + (hero.weight > 1.2 ? 0.15 : 0);
  const radius = kind === 'ground-pound' ? 5.2 : kind === 'shockwave' ? 6.5 : 3.2;
  const force = (kind === 'star-ram' ? 18 : kind === 'shockwave' ? 16 : 12.5) * knockMult;

  if (multiplayerSocket && multiplayerSocket.readyState === WebSocket.OPEN) {
    multiplayerSocket.send(JSON.stringify({
      type: 'pvp-attack',
      kind,
      x: player.position.x,
      y: player.position.y,
      z: player.position.z
    }));
  }

  // Also apply immediate local feedback against local bots
  const now = performance.now();
  for (const bot of raceBots) {
    if (bot.eliminated || !bot.group.visible) continue;
    const dx = bot.group.position.x - player.position.x;
    const dz = bot.group.position.z - player.position.z;
    const dist = Math.hypot(dx, bot.group.position.y - player.position.y, dz);
    if (dist <= radius) {
      const nx = dist > 0.01 ? dx / dist : 0;
      const nz = dist > 0.01 ? dz / dist : -1;
      bot.vx = nx * force;
      bot.vy = 6.5;
      bot.vz = nz * force;
      bot.stunUntil = now + 950;
      state.stats.kos = (state.stats.kos || 0) + 1;
      vfx?.spawnBurst(bot.group.position, 0xffd738, 10, 6, 1);
      pushKillFeed(`💥 YOU bonked ${bot.name}!`);
      sound.bonk();
    }
  }
}

function usePowerup() {
  if (!playing || !player) return;
  if (activePowerup === 'fire' && powerCharges > 0) {
    powerCharges--;
    const yaw = player.rotation.y;
    const dirX = Math.sin(yaw);
    const dirZ = Math.cos(yaw);
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xff5a2c })
    );
    orb.position.set(player.position.x + dirX * 1.1, player.position.y + 0.9, player.position.z + dirZ * 1.1);
    scene.add(orb);
    projectiles.push({ mesh: orb, vx: dirX * 22, vy: 2.5, vz: dirZ * 22, life: 2.4 });
    sound.dash();
    if (powerCharges <= 0) activePowerup = null;
    updatePowerupHud();
  } else if (activePowerup === 'bell' && powerCharges > 0) {
    powerCharges--;
    vfx?.spawnShockwave(player.position, 0xffd23f, 7.5);
    screenShake = 0.25;
    sound.powerup();
    triggerPvpAttack('shockwave');
    if (powerCharges <= 0) activePowerup = null;
    updatePowerupHud();
  }
}

function triggerGroundPound() {
  if (!playing || grounded || groundPounding || activePipe) return;
  groundPounding = true;
  groundPoundHang = 0.09;
  velY = 2.0;
  moveVX *= 0.2;
  moveVZ *= 0.2;
  sound.dash();
}

function doLongJump() {
  if (!playing || activePipe || !grounded) return;
  const hero = getHeroMeta(state.selectedHero);
  const speed = 9.5 * hero.speed * (1 + upgradeLevel('speed') * 0.075);
  const yaw = player.rotation.y;
  moveVX = Math.sin(yaw) * speed * 2.1;
  moveVZ = Math.cos(yaw) * speed * 2.1;
  velY = 8.4 * hero.jump;
  grounded = false;
  jumpsLeft = 1;
  spinTimer = 0.42;
  dashTimer = 0.35;
  sound.jump(true);
  vfx?.spawnBurst(player.position, 0xffe066, 10, 5, 0.9);
}

function doJump() {
  if (!playing || activePipe || jumpsLeft <= 0) return;
  const hero = getHeroMeta(state.selectedHero);
  const isDouble = !grounded && jumpsLeft === 1;
  const featherBoost = featherTimer > 0 ? 1.25 : 1.0;
  const baseJump = 10.9 * hero.jump * (1 + upgradeLevel('jump') * 0.08) * featherBoost;
  velY = isDouble ? baseJump * 0.96 : baseJump;
  if (isDouble) spinTimer = 0.45;
  grounded = false;
  jumpsLeft--;
  coyoteTime = 0;
  sound.jump(isDouble);
  vfx?.spawnBurst(player.position, isDouble ? 0x62f2ff : 0xffffff, 8, 3.8, 0.75);
}

// ---------- Core Game Loop ----------

function startGame(nextLevel = state.level) {
  inGameScene = true;
  $('game-root')?.classList.add('gameplay-active');
  level = nextLevel;
  state.stats.runs = (state.stats.runs || 0) + 1;
  save();
  playing = true;
  paused = false;
  countdownRemaining = 2.6;
  countdownStep = 3;

  $('menu')?.classList.add('hidden');
  $('hud')?.classList.remove('hidden');
  $('controls-hint')?.classList.remove('hidden');
  $('touch-controls')?.classList.remove('hidden');
  hidePanels();

  buildActiveLevel();
  connectMultiplayer();
  showToast('3');
  sound.tone(660, 0.12);
  sound.startMusic();
}

function hidePanels() {
  ['pause-panel', 'clear-panel', 'gameover-panel', 'worlds-panel', 'meta-panel', 'tournament-panel'].forEach((id) => {
    $(id)?.classList.add('hidden');
  });
}

function hurt(fall = false) {
  if (!playing || respawnTimer > 0 || hitCooldown > 0 || playerEliminated) return;
  if (starTimer > 0 && !fall) return;
  if (shielded && !fall) {
    shielded = false;
    hitCooldown = 0.85;
    vfx?.spawnShockwave(player.position, 0x62f2ff, 4.5);
    showToast('🛡️ STARLIGHT SHIELD ABSORBED HIT!');
    return;
  }
  hearts--;
  updateHearts();
  sound.bonk();
  screenShake = 0.35;

  if (hearts <= 0 && (mode === 'Hex Drop Survival' || mode === 'Crown Brawl')) {
    showEliminated('KNOCKED OUT!', 'You fell out of the party arena.');
    return;
  }
  if (hearts <= 0) {
    const hero = getHeroMeta(state.selectedHero);
    hearts = 3 + upgradeLevel('heart') + (hero.name === 'Gold Kong' ? 1 : 0);
  }
  respawnTimer = fall ? 0.85 : 0.55;
  player.visible = false;
  showToast(fall ? '💫 RESPAWNING AT CHECKPOINT…' : '💥 OUCH! RESPAWNING…');
}

function performRespawn() {
  if (!player || playerEliminated) return;
  player.position.set(respawnPoint.x, respawnPoint.y + 0.5, respawnPoint.z);
  player.visible = true;
  player.rotation.set(0, Math.PI, 0);
  velY = 0; moveVX = 0; moveVZ = 0;
  grounded = false; jumpsLeft = 2; groundPounding = false;
  hitCooldown = 1.4;
  updateHearts();
}

function showEliminated(title, detail) {
  playerEliminated = true;
  playing = false;
  sound.stopMusic();
  $('gameover-panel').querySelector('.modal-kicker').textContent = 'PARTY OVER';
  $('gameover-panel').querySelector('h2').textContent = title;
  $('gameover-panel').querySelector('p').textContent = detail;
  $('gameover-panel').classList.remove('hidden');
}

function completeStage() {
  if (!playing) return;
  if (mode === 'Tournament') {
    finishTournamentRound();
    return;
  }
  playing = false;
  sound.stopMusic();
  sound.victory();
  vfx?.spawnConfetti(player.position, 48);

  if (multiplayerSocket && multiplayerSocket.readyState === WebSocket.OPEN) {
    multiplayerSocket.send(JSON.stringify({ type: 'goal-reached' }));
  }

  const nft = getEquippedNft();
  const coinMult = 1 + upgradeLevel('luck') * 0.1 + (nft?.coinBonus || 0);
  const xpMult = 1 + upgradeLevel('luck') * 0.1 + (nft?.xpBonus || 0);
  const earned = Math.round((120 + levelCoins * 12) * coinMult);
  const gainedXP = Math.round(120 * xpMult);
  state.coins += earned;
  state.crowns += 1;
  state.stars += 3;
  state.passXP += gainedXP;
  state.shards = (state.shards || 0) + 1;
  if (mode === 'Adventure 300') {
    state.completed = [...new Set([...state.completed, level])];
    state.level = Math.max(state.level, Math.min(300, level + 1));
  }
  save();

  $('earned-text').textContent = `+${earned} coins · +1 👑 Crown · +${gainedXP} Battle XP`;
  $('clear-panel').querySelector('h2').textContent = mode === 'Party Royale' ? 'PARTY CHAMPION!' : 'STAGE CLEAR!';
  $('clear-panel').classList.remove('hidden');
}

function updateLeaderboardHud() {
  const el = $('race-status');
  if (!el || !courseCtx || !player) return;

  const isServerSynced = serverBots.size > 0;
  const rows = [
    {
      name: solana.publicKey ? `${shortenAddress(solana.publicKey)} (YOU)` : 'YOU',
      progress: courseProgress(player),
      you: true
    }
  ];

  if (isServerSynced) {
    for (const r of remotePlayers.values()) {
      rows.push({ name: r.name, progress: courseProgress(r.group), online: true });
    }
    for (const b of serverBots.values()) {
      rows.push({ name: b.name, progress: courseProgress(b.group), ai: true });
    }
  } else {
    for (const b of raceBots) {
      if (!b.eliminated) rows.push({ name: b.name, progress: courseProgress(b.group), ai: true });
    }
  }

  rows.sort((a, b) => b.progress - a.progress);
  const expanded = el.classList.contains('expanded');
  const top = rows.slice(0, expanded ? 24 : 5);
  if (!top.some((r) => r.you)) top.push(rows.find((r) => r.you));

  const humanCount = 1 + remotePlayers.size;
  el.innerHTML =
    `<b>👑 #${rows.findIndex((r) => r.you) + 1}/${rows.length} · ${humanCount} LIVE</b>` +
    top.map((r, idx) =>
      `<div class="race-row ${r.you ? 'you-row' : ''}"><span>#${idx + 1} ${r.you ? '⭐' : r.online ? '🌐' : '🤖'} ${r.name}</span><span>${Math.round(r.progress)}%</span></div>`
    ).join('') +
    `<div style="font-size:8px;opacity:.65;margin-top:4px;text-align:center">${expanded ? 'Click / TAB to collapse' : 'Click / TAB for full 24'}</div>`;
}

function courseProgress(entity) {
  if (!entity || !courseCtx?.goal) return 0;
  if (mode === 'Crown Brawl' || mode === 'Hex Drop Survival') {
    return entity.position.y > -3 ? Math.min(100, (runTime / 60) * 100) : 0;
  }
  return THREE.MathUtils.clamp((3 - entity.position.z) / (3 - courseCtx.goal.position.z) * 100, 0, 100);
}

function updateGame(dt) {
  if (!courseCtx) return;

  // Always animate shaders & clouds even on home screen
  courseCtx.skyUniforms.uTime.value = gameTime;
  courseCtx.seaUniforms.uTime.value = gameTime;
  for (const c of courseCtx.clouds) {
    c.group.position.x = c.baseX + Math.sin(gameTime * 0.15 * c.speed) * 6;
  }
  vfx?.update(dt);

  if (toastTimer > 0) {
    toastTimer -= dt;
    if (toastTimer <= 0) $('toast')?.classList.add('hidden');
  }

  if (!playing || paused || !player) return;

  if (countdownRemaining > 0) {
    countdownRemaining = Math.max(0, countdownRemaining - dt);
    const step = Math.ceil(countdownRemaining);
    if (step !== countdownStep) {
      countdownStep = step;
      showToast(step > 0 ? String(step) : 'GO!! 👑');
      sound.tone(step > 0 ? 520 + step * 90 : 920, 0.12);
    }
    if (countdownRemaining > 0) return;
  }

  runTime += dt;
  hitCooldown = Math.max(0, hitCooldown - dt);
  starTimer = Math.max(0, starTimer - dt);
  featherTimer = Math.max(0, featherTimer - dt);
  boostTimer = Math.max(0, boostTimer - dt);
  screenShake = Math.max(0, screenShake - dt * 2.5);
  sendNetState();

  // Animate moving platforms, hazards, coins, ? blocks, clear pipe rings, star rings
  for (const p of courseCtx.platforms) {
    if (p.userData?.moving) {
      p.position.x = p.userData.baseX + Math.sin(gameTime * 1.4 + p.userData.phase) * p.userData.amp;
    }
  }
  for (const pr of courseCtx.pipeRings || []) {
    const t = (pr.offset + gameTime * 0.45) % 1;
    pr.mesh.position.copy(pr.curve.getPoint(t));
    const tangent = pr.curve.getTangent(t);
    pr.mesh.lookAt(pr.mesh.position.clone().add(tangent));
  }
  for (const sr of courseCtx.starRings || []) {
    if (!sr.collected) sr.group.rotation.y += dt * 2.5;
  }
  for (const h of courseCtx.hazards) {
    h.pivot.rotation.y += dt * h.speed;
  }
  for (const q of courseCtx.qBlocks) {
    if (q.userData.bumpAnim > 0) {
      q.userData.bumpAnim = Math.max(0, q.userData.bumpAnim - dt * 6);
      q.position.y = q.userData.baseY + Math.sin(q.userData.bumpAnim * Math.PI) * 0.45;
    }
  }
  for (const sp of courseCtx.springs) {
    if (sp.bounceAnim > 0) {
      sp.bounceAnim = Math.max(0, sp.bounceAnim - dt * 5);
      sp.cap.position.y = 0.52 + Math.sin(sp.bounceAnim * Math.PI) * 0.35;
    }
  }
  for (const tile of courseCtx.hexTiles) {
    if (tile.userData.triggered && !tile.userData.fallen) {
      tile.userData.fallTimer -= dt;
      tile.material.emissive.setHex(0xff3b5c);
      tile.material.emissiveIntensity = 0.65;
      if (tile.userData.fallTimer <= 0) {
        tile.userData.fallen = true;
      }
    } else if (tile.userData.fallen) {
      tile.position.y -= 14 * dt;
      if (tile.position.y < -25) tile.visible = false;
    }
  }

  // Smoothly interpolate server-synced humans & server bots
  for (const ent of [...remotePlayers.values(), ...serverBots.values()]) {
    ent.group.position.x = THREE.MathUtils.lerp(ent.group.position.x, ent.targetX, 1 - Math.exp(-14 * dt));
    ent.group.position.y = THREE.MathUtils.lerp(ent.group.position.y, ent.targetY, 1 - Math.exp(-14 * dt));
    ent.group.position.z = THREE.MathUtils.lerp(ent.group.position.z, ent.targetZ, 1 - Math.exp(-14 * dt));
    const dYaw = Math.atan2(Math.sin(ent.targetRot - ent.group.rotation.y), Math.cos(ent.targetRot - ent.group.rotation.y));
    ent.group.rotation.y += dYaw * (1 - Math.exp(-12 * dt));
    animateCharacter(ent.group, { vx: ent.vx, vy: ent.vy, vz: ent.vz, grounded: ent.targetY < 0.5, dt, gameTime });
  }

  // Update Local Offline AI Bots when server bots aren't active
  if (serverBots.size === 0) {
    const now = performance.now();
    for (const bot of raceBots) {
      if (bot.eliminated) continue;
      if (now < bot.stunUntil) {
        bot.group.position.x = THREE.MathUtils.clamp(bot.group.position.x + bot.vx * dt, -10, 10);
        bot.group.position.y = Math.max(0.2, bot.group.position.y + bot.vy * dt);
        bot.group.position.z += bot.vz * dt;
        bot.vy -= 22 * dt;
        bot.vx *= 0.9;
        bot.vz *= 0.9;
      } else {
        const progress = THREE.MathUtils.clamp(runTime / Math.max(1, bot.finishTime), 0, 1);
        bot.group.position.z = bot.startZ + (courseCtx.goal.position.z - bot.startZ) * progress;
        const merge = THREE.MathUtils.smoothstep(progress, 0, 0.16);
        bot.group.position.x = THREE.MathUtils.lerp(bot.startX, bot.finishX, merge) + Math.sin(gameTime * 1.5 + bot.phase) * 0.45;
        bot.group.position.y = 0.2 + Math.abs(Math.sin(gameTime * 5 + bot.phase)) * 0.25;
        bot.group.rotation.y = Math.PI + Math.sin(gameTime * 1.6 + bot.phase) * 0.08;
        if (progress >= 1 && !bot.finished) {
          bot.finished = true;
          if (mode === 'Team Snow vs Flame') teamScores[bot.team] = (teamScores[bot.team] || 0) + 1;
        }
      }
      animateCharacter(bot.group, { vx: 2, vz: -bot.speed, grounded: true, dt, gameTime });
    }
  }

  // Handle Respawn Pause
  if (respawnTimer > 0) {
    respawnTimer -= dt;
    player.visible = false;
    if (respawnTimer <= 0) performRespawn();
    updateLeaderboardHud();
    return;
  }

  // Clear Warp Pipe Flight!
  if (activePipe) {
    pipeProgress += dt * 0.95;
    vfx?.spawnTrail(player.position, 0x14f195, 0.9);
    if (pipeProgress >= 1) {
      player.position.copy(activePipe.exit);
      velY = 7.5;
      moveVZ = -10;
      activePipe = null;
      vfx?.spawnBurst(player.position, 0x14f195, 16, 6, 1.1);
      sound.pipe();
    } else {
      const pt = activePipe.curve.getPoint(pipeProgress);
      player.position.copy(pt);
    }
    updateCameraFollow(dt);
    return;
  }

  // Player Movement, Mario 3D World Physics & Ground Pound
  const hero = getHeroMeta(state.selectedHero);
  const speedBase = 9.2 * hero.speed * (1 + upgradeLevel('speed') * 0.075);
  const starMul = starTimer > 0 ? 1.42 : 1.0;
  const boostMul = boostTimer > 0 ? 1.65 : 1.0;
  const dashMul = dashTimer > 0 ? 1.95 : 1.0;
  const speed = speedBase * starMul * boostMul;

  const dir = getMovementVector(keys);
  const hasInput = Math.hypot(dir.x, dir.z) > 0.01;

  const jumpDown = Boolean(keys.Space || keys.KeyZ);
  if (jumpDown && !jumpHeld) jumpBuffer = 0.16;
  if (!jumpDown && jumpHeld && velY > 4.2 && !groundPounding) velY *= 0.52;
  jumpHeld = jumpDown;
  jumpBuffer = Math.max(0, jumpBuffer - dt);
  coyoteTime = grounded ? 0.18 : Math.max(0, coyoteTime - dt);
  dashCooldown = Math.max(0, dashCooldown - dt);
  dashTimer = Math.max(0, dashTimer - dt);

  if ((keys.ShiftLeft || keys.ShiftRight) && dashCooldown <= 0) {
    const dx = hasInput ? dir.x : Math.sin(player.rotation.y);
    const dz = hasInput ? dir.z : Math.cos(player.rotation.y);
    moveVX = dx * speed * 2.15;
    moveVZ = dz * speed * 2.15;
    if (!grounded && velY < 4) velY = 4.5; // Mario-style Air Dive!
    dashTimer = 0.26;
    dashCooldown = 0.72;
    sound.dash();
    vfx?.spawnBurst(player.position, 0x45f5d2, 9, 4.5, 0.8);
    triggerPvpAttack('tackle');
  }

  if (jumpBuffer > 0 && (coyoteTime > 0 || jumpsLeft > 0)) {
    doJump();
    jumpBuffer = 0;
  }

  if (groundPounding) {
    if (groundPoundHang > 0) {
      groundPoundHang -= dt;
      velY = 0;
    } else {
      velY = -30;
    }
  }
  if (!groundPounding) {
    const desiredVX = (hasInput ? dir.x : 0) * speed * dashMul;
    const desiredVZ = (hasInput ? dir.z : (dashTimer > 0 ? Math.cos(player.rotation.y) : 0)) * speed * dashMul;
    const steer = grounded ? (hasInput ? 26 : 16) : 17;
    moveVX = THREE.MathUtils.damp(moveVX, desiredVX, steer, dt);
    moveVZ = THREE.MathUtils.damp(moveVZ, desiredVZ, steer, dt);
  }
  spinTimer = Math.max(0, spinTimer - dt);

  const prevY = player.position.y;
  player.position.x = THREE.MathUtils.clamp(player.position.x + moveVX * dt, -24, 24);
  player.position.z += moveVZ * dt;

  const gravity = featherTimer > 0 && velY < 0 ? 11.5 : 24.5;
  if (!groundPounding || groundPoundHang <= 0) {
    velY -= gravity * dt;
    player.position.y += velY * dt;
  }

  // Platform Landing, Automatic Ledge Mantle & Drop Shadow Ray Height
  grounded = false;
  let shadowFloorY = -20;

  for (const p of courseCtx.platforms) {
    if (!p.visible) continue;
    const params = p.geometry.parameters;
    const halfH = (params.height || 1) / 2;
    const top = p.position.y + halfH;
    const bottom = p.position.y - halfH;
    const halfW = (params.width || (params.radiusTop ? params.radiusTop * 2 : 4)) / 2;
    const halfD = (params.depth || (params.radiusTop ? params.radiusTop * 2 : 4)) / 2;

    if (Math.abs(player.position.x - p.position.x) <= halfW + 0.34 && Math.abs(player.position.z - p.position.z) <= halfD + 0.34) {
      if (top <= player.position.y + 0.35 && top > shadowFloorY) shadowFloorY = top;

      // Automatic Mario-style Ledge Mantle if barely missing a platform top edge
      if (!groundPounding && velY < 3 && player.position.y < top - 0.05 && player.position.y >= top - 0.85 && Math.hypot(moveVX, moveVZ) > 2.5) {
        player.position.y = top;
        velY = 2.6;
        grounded = true;
        jumpsLeft = featherTimer > 0 ? 3 : 2;
        vfx?.spawnBurst(player.position, 0xffffff, 5, 3, 0.6);
      }

      // Landing on top
      if (prevY >= top - 0.35 && player.position.y <= top + 0.25 && velY <= 0) {
        player.position.y = top;
        velY = 0;
        grounded = true;
        stompCombo = 0;
        jumpsLeft = featherTimer > 0 ? 3 : 2;

        // Hex tile collapse trigger
        if (p.userData?.isHex && !p.userData.triggered) {
          p.userData.triggered = true;
          p.userData.fallTimer = 0.62;
          if (multiplayerSocket?.readyState === WebSocket.OPEN) {
            multiplayerSocket.send(JSON.stringify({ type: 'hex-step', tileId: p.userData.tileId }));
          }
        }

        // Ground-Pound Impact!
        if (groundPounding) {
          groundPounding = false;
          sound.groundPound();
          screenShake = 0.42;
          vfx?.spawnShockwave(player.position, 0xffe066, 7.0);
          vfx?.spawnBurst(player.position, 0xffaa33, 18, 7.5, 1.1);
          triggerPvpAttack('ground-pound');

          // Smash adjacent brick blocks
          for (const br of courseCtx.bricks) {
            if (!br.userData.broken && br.position.distanceTo(player.position) < 2.8) {
              br.userData.broken = true;
              br.visible = false;
              vfx?.spawnBurst(br.position, 0xd96a3f, 12, 7, 1.1, true);
              state.coins += 5;
              save();
            }
          }
        }
      }

      // Headbutt ? Block or Brick from underneath!
      if (velY > 0 && prevY + 1.85 <= bottom + 0.35 && player.position.y + 2.05 >= bottom) {
        velY = -2;
        if (p.userData && 'reward' in p.userData && !p.userData.hit) {
          p.userData.hit = true;
          p.userData.bumpAnim = 1;
          sound.blockBump();
          vfx?.spawnBurst(p.position, 0xffdf4d, 14, 6, 1.0);
          if (p.userData.reward === 'coin') {
            levelCoins += 10;
            state.coins += 10;
            showToast('🪙 ? BLOCK JACKPOT +10 COINS!');
            save();
          } else {
            const type = p.userData.reward;
            if (type === 'star') {
              starTimer = POWERUPS.star.duration;
              sound.powerup();
              showToast('⭐ SUPER STAR! INVINCIBLE & TURBO!');
            } else if (type === 'feather') {
              featherTimer = POWERUPS.feather.duration;
              jumpsLeft = 3;
              sound.powerup();
              showToast('🪶 SKY FEATHER! TRIPLE JUMP!');
            } else {
              activePowerup = type;
              powerCharges = type === 'fire' ? 3 : 2;
              sound.powerup();
              showToast(`${POWERUPS[type].icon} GOT ${POWERUPS[type].name.toUpperCase()}! PRESS F`);
            }
            updatePowerupHud();
          }
        } else if (p.userData?.isBrick && !p.userData.broken) {
          p.userData.broken = true;
          p.visible = false;
          sound.bonk();
          vfx?.spawnBurst(p.position, 0xd96a3f, 14, 7, 1.1, true);
          state.coins += 5;
          save();
        }
      }
    }
  }

  // Update Drop Shadow Disc right under player
  if (player.userData?.shadowDisc) {
    const disc = player.userData.shadowDisc;
    if (shadowFloorY > -15) {
      disc.visible = true;
      disc.position.y = (shadowFloorY - player.position.y) + 0.04;
      const dist = Math.max(0, player.position.y - shadowFloorY);
      const s = THREE.MathUtils.clamp(1 - dist * 0.08, 0.35, 1.05);
      disc.scale.setScalar(s);
    } else {
      disc.visible = false;
    }
  }

  // Facing Yaw + Character Animation + VFX Trails
  const yaw = getMovementFacingYaw(moveVX, moveVZ);
  if (yaw !== null) {
    const deltaYaw = Math.atan2(Math.sin(yaw - player.rotation.y), Math.cos(yaw - player.rotation.y));
    player.rotation.y += deltaYaw * (1 - Math.exp(-15 * dt));
  }
  animateCharacter(player, {
    vx: moveVX, vy: velY, vz: moveVZ,
    grounded, dashTimer, groundPound: groundPounding, spinTimer, starTimer, shielded, dt, gameTime
  });
  if (grounded && Math.hypot(moveVX, moveVZ) > 5.5 && Math.random() < dt * 14) {
    vfx?.spawnTrail(player.position, 0xffffff, 0.42);
  }
  if (dashTimer > 0 || boostTimer > 0) vfx?.spawnTrail(player.position, 0x45f5d2, 0.78);
  if (starTimer > 0) {
    vfx?.spawnTrail(player.position, Math.random() > 0.5 ? 0xffe44d : 0x14f195, 1.0);
    triggerPvpAttack('star-ram');
  }
  updatePowerupHud();

  // Star Rings (Aerial Bonus + Speed Surge!)
  for (const sr of courseCtx.starRings || []) {
    if (!sr.collected && Math.hypot(player.position.x - sr.x, player.position.y + 0.9 - sr.y, player.position.z - sr.z) < 2.2) {
      sr.collected = true;
      sr.group.visible = false;
      levelCoins += 25;
      state.coins += 25;
      boostTimer = 1.6;
      camFovOffset = 9;
      sound.powerup();
      vfx?.spawnBurst(sr.group.position, 0xffe066, 20, 7, 1.1);
      showToast('⭐ STAR RING! +25 COINS + BOOST!');
      save();
    }
  }

  // Bounce Springs
  for (const sp of courseCtx.springs) {
    if (Math.hypot(player.position.x - sp.x, player.position.z - sp.z) < 1.35 && Math.abs(player.position.y - sp.y) < 1.2) {
      velY = sp.power;
      grounded = false;
      jumpsLeft = 2;
      groundPounding = false;
      sp.bounceAnim = 1;
      sound.spring();
      vfx?.spawnShockwave(player.position, 0xff477e, 3.8);
    }
  }

  // Boost Pads
  for (const pad of courseCtx.boostPads) {
    if (Math.abs(player.position.x - pad.x) < pad.w && Math.abs(player.position.z - pad.z) < pad.d && Math.abs(player.position.y - pad.y) < 1.2) {
      if (boostTimer <= 0.1) sound.dash();
      boostTimer = 1.45;
      camFovOffset = 10;
    }
  }

  // Clear Warp Pipes
  for (const pipe of courseCtx.clearPipes) {
    if (player.position.distanceTo(pipe.entry) < 1.85) {
      activePipe = pipe;
      pipeProgress = 0;
      groundPounding = false;
      sound.pipe();
      showToast('🟢 CLEAR PIPE BOOST!');
      break;
    }
  }

  // Coins
  const magnetR = 1.35 + upgradeLevel('magnet') * 0.45 + hero.magnet;
  for (const c of courseCtx.coins) {
    if (!c.visible) continue;
    c.rotation.y += dt * 3.2;
    c.position.y = c.userData.baseY + Math.sin(gameTime * 3.5 + c.userData.phase) * 0.18;
    if (c.position.distanceTo(player.position) < magnetR) {
      c.visible = false;
      levelCoins++;
      state.coins++;
      state.stats.coins = (state.stats.coins || 0) + 1;
      sound.coin();
      vfx?.spawnBurst(c.position, 0xffd738, 7, 4.5, 0.7);
      save();
    }
  }

  // Checkpoints
  for (const cp of courseCtx.checkpoints) {
    if (!cp.activated && player.position.z < cp.z + 2) {
      cp.activated = true;
      cp.flag.material.color.setHex(0x14f195);
      cp.flag.position.y = 3.2;
      respawnPoint = { x: cp.x, y: cp.y, z: cp.z };
      sound.blockBump();
      vfx?.spawnBurst(cp.group.position, 0x14f195, 16, 6, 1.0);
      showToast(`🚩 CHECKPOINT ${cp.index}/2!`);
    }
  }

  // Projectiles (Fire Orbs)
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const pr = projectiles[i];
    pr.life -= dt;
    pr.vy -= 18 * dt;
    pr.mesh.position.x += pr.vx * dt;
    pr.mesh.position.y += pr.vy * dt;
    pr.mesh.position.z += pr.vz * dt;
    if (pr.mesh.position.y < 0.45) { pr.mesh.position.y = 0.45; pr.vy = 6.5; }
    vfx?.spawnTrail(pr.mesh.position, 0xff6b2c, 0.55);

    for (const f of courseCtx.foes) {
      if (f.alive && f.group.position.distanceTo(pr.mesh.position) < 1.6) {
        f.hp--;
        if (f.hp <= 0) { f.alive = false; f.group.visible = false; }
        vfx?.spawnBurst(f.group.position, 0xff6b2c, 12, 6, 1);
        pr.life = 0;
      }
    }
    for (const bot of raceBots) {
      if (!bot.eliminated && bot.group.position.distanceTo(pr.mesh.position) < 1.6) {
        bot.vx = pr.vx * 0.5; bot.vy = 7; bot.vz = pr.vz * 0.5;
        bot.stunUntil = performance.now() + 900;
        vfx?.spawnBurst(bot.group.position, 0xff6b2c, 12, 6, 1);
        pushKillFeed(`🔥 Fire Orb hit ${bot.name}!`);
        pr.life = 0;
      }
    }
    if (pr.life <= 0) {
      disposeObject(pr.mesh);
      projectiles.splice(i, 1);
    }
  }

  // Foes & Boss
  for (const f of courseCtx.foes) {
    if (!f.alive) continue;
    f.group.position.x = f.baseX + Math.sin(gameTime * 1.6 + f.phase) * 1.3;
    const dist = f.group.position.distanceTo(player.position);
    const hitR = f.boss ? 2.4 : 1.25;
    if (dist < hitR) {
      if (velY < -0.5 || groundPounding || starTimer > 0) {
        f.hp--;
        velY = 10.5;
        jumpsLeft = Math.max(jumpsLeft, 1);
        groundPounding = false;
        stompCombo++;
        sound.tone(320 + stompCombo * 110, 0.14, 'triangle', 0.1);
        vfx?.spawnBurst(f.group.position, 0xffd738, 16, 7, 1.1);
        if (stompCombo > 1) showToast(`💥 STOMP COMBO x${stompCombo}! +${stompCombo * 10} COINS!`);
        if (f.boss) {
          bossHealth = Math.max(0, Math.round((f.hp / 3) * 100));
          $('boss-fill').style.width = `${bossHealth}%`;
        }
        if (f.hp <= 0) {
          f.alive = false;
          f.group.visible = false;
          state.stats.stomps = (state.stats.stomps || 0) + 1;
          state.coins += (f.boss ? 100 : 15) + (stompCombo > 1 ? stompCombo * 10 : 0);
          save();
          if (f.boss) showToast('🐉 BOWSER BOSS DEFEATED! +100 COINS!');
        }
      } else {
        hurt(false);
      }
    }
  }

  // Hazards
  for (const h of courseCtx.hazards) {
    if (player.position.distanceTo(h.group.position) < 2.2 && Math.abs(player.position.y - h.y) < 1.8) {
      hurt(false);
    }
  }

  // Crown Brawl Objective
  if (mode === 'Crown Brawl') {
    if (courseCtx.crownObj && !crownHolderId && player.position.distanceTo(courseCtx.crownObj.position) < 2.2) {
      crownHolderId = 'YOU';
      courseCtx.crownObj.visible = false;
      sound.powerup();
      showToast('👑 YOU HAVE THE GOLDEN CROWN! HOLD FOR VICTORY!');
      if (multiplayerSocket?.readyState === WebSocket.OPEN) {
        multiplayerSocket.send(JSON.stringify({ type: 'crown-grab' }));
      }
    }
    if (runTime >= 50) {
      completeStage();
      return;
    }
  }

  if (mode === 'Hex Drop Survival') {
    safeRadius = Math.max(4, 20 - runTime * 0.28);
    if (courseCtx.safeZone) courseCtx.safeZone.scale.setScalar(safeRadius / 20);
    if (runTime >= 45) {
      completeStage();
      return;
    }
  }

  // Fall check
  if (player.position.y < -12) hurt(true);

  // Goal Flagpole Check!
  if (mode !== 'Crown Brawl' && mode !== 'Hex Drop Survival' && courseCtx.goal) {
    if (player.position.distanceTo(courseCtx.goal.position) < 3.0) {
      const bossAlive = courseCtx.foes.some((f) => f.boss && f.alive);
      if (bossAlive) showToast('🐉 DEFEAT THE BOSS FIRST!');
      else completeStage();
    }
  }

  // Progress bar
  if ($('progress-fill')) {
    $('progress-fill').style.width = `${courseProgress(player)}%`;
  }

  updateLeaderboardHud();
  updateCameraFollow(dt);
}

function updateCameraFollow(dt) {
  if (!camera || !player) return;
  if (keys.KeyJ) camYawOffset += dt * 1.8;
  if (keys.KeyL) camYawOffset -= dt * 1.8;
  camFovOffset = THREE.MathUtils.damp(camFovOffset, boostTimer > 0 || dashTimer > 0 ? 7.5 : 0, 7, dt);
  const baseFov = window.innerWidth / window.innerHeight < 0.82 ? 64 : 55;
  if (Math.abs(camera.fov - (baseFov + camFovOffset)) > 0.05) {
    camera.fov = baseFov + camFovOffset;
    camera.updateProjectionMatrix();
  }

  const offset = new THREE.Vector3(0, 8.6, 13.4).applyAxisAngle(new THREE.Vector3(0, 1, 0), camYawOffset);
  const targetPos = player.position.clone().add(offset);
  if (screenShake > 0) {
    targetPos.x += (Math.random() - 0.5) * screenShake;
    targetPos.y += (Math.random() - 0.5) * screenShake;
  }
  camera.position.lerp(targetPos, 1 - Math.exp(-10 * dt));
  const lookOffset = new THREE.Vector3(0, 1.1, -9.0).applyAxisAngle(new THREE.Vector3(0, 1, 0), camYawOffset);
  camera.lookAt(player.position.x * 0.72 + lookOffset.x, player.position.y + lookOffset.y, player.position.z + lookOffset.z);

  // Keep directional sun shadow camera centered around the player!
  if (sunLight) {
    sunLight.position.set(player.position.x - 22, player.position.y + 38, player.position.z + 22);
    sunLight.target.position.copy(player.position);
    sunLight.target.updateMatrixWorld();
  }
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock?.getDelta() || 0.016, 0.045);
  gameTime += dt;
  updateGame(dt);
  if (!inGameScene && camera) {
    camera.position.x = Math.sin(gameTime * 0.25) * 2.2 - 2.0;
    camera.position.y = 6.2 + Math.sin(gameTime * 0.4) * 0.25;
    camera.lookAt(1.5, 2.0, -5.5);
  }
  if (scene && renderer) {
    if (composer) composer.render();
    else renderer.render(scene, camera);
  }
}

// ---------- Tournament Flow ----------

function startTournament() {
  stopMultiplayer();
  mode = 'Tournament';
  tournament = { entrants: createTournamentField(20), round: 1, history: [], eliminated: [], finalStandings: [] };
  showTournamentDialog(
    'THE 20-PLAYER CUP',
    `<p class="tourney-callout">Three Mario-3D-World stages. One Crown Champion.</p>
     <div class="tourney-steps">
       <div><b>ROUND 1</b><strong>20 → 10</strong><small>Mushroom Meadow</small></div>
       <div><b>ROUND 2</b><strong>10 → 5</strong><small>Magma Citadel</small></div>
       <div><b>FINAL</b><strong>5 → 1</strong><small>Rainbow Way</small></div>
     </div>`,
    'START ROUND 1',
    beginTournamentRound
  );
}

function beginTournamentRound() {
  if (!tournament) return;
  mode = 'Tournament';
  startGame(1);
}

function finishTournamentRound() {
  if (!tournament || !playing) return;
  const round = tournament.round;
  const settings = getTournamentRound(round);
  const results = rankTournamentStage(tournament.entrants, runTime, round, levelLength).map((e, i) => ({ ...e, place: i + 1 }));
  playing = false;
  sound.stopMusic();

  if (round === 3) {
    const standings = [...results, ...(tournament.eliminated || [])].sort((a, b) => a.place - b.place);
    const champ = standings[0];
    if (champ?.isHuman) { state.crowns++; save(); }
    const rows = standings.slice(0, 10).map((e, i) => `<div class="tournament-row ${e.isHuman ? 'you' : ''}"><b>${i + 1}. ${e.name}</b><span>${formatTime(e.time)}</span></div>`).join('');
    showTournamentDialog(champ?.isHuman ? '👑 YOU WON THE CUP!' : `🏆 ${champ?.name} WINS`, `<div class="tournament-list">${rows}</div>`, 'MAIN MENU', goMenu);
    return;
  }

  const advancing = results.slice(0, settings.qualify);
  if (!advancing.some((e) => e.isHuman)) {
    showTournamentDialog('ELIMINATED', `<p>You placed #${results.find((r) => r.isHuman)?.place} in ${settings.title}.</p>`, 'MAIN MENU', goMenu);
    return;
  }

  tournament.entrants = advancing.map(({ time, place, ...rest }) => rest);
  tournament.round = round + 1;
  const next = getTournamentRound(tournament.round);
  const rows = results.slice(0, 10).map((e) => `<div class="tournament-row ${e.isHuman ? 'you' : ''}"><b>${e.place}. ${e.name}</b><span>${formatTime(e.time)} ✓</span></div>`).join('');
  showTournamentDialog(`${settings.title} QUALIFIED!`, `<div class="tournament-list">${rows}</div>`, `START ${next.title}`, beginTournamentRound);
}

function showTournamentDialog(title, body, actionLabel, onAction) {
  const panel = $('tournament-panel');
  if (!panel) return;
  panel.querySelector('h2').textContent = title;
  panel.querySelector('#tournament-summary').innerHTML = body;
  const btn = panel.querySelector('#tournament-action');
  btn.textContent = actionLabel;
  btn.onclick = () => { panel.classList.add('hidden'); onAction?.(); };
  panel.classList.remove('hidden');
}

// ---------- UI Drawers & Solana Integration ----------

function showWorlds() {
  hidePanels();
  const grid = $('world-grid');
  grid.innerHTML = '';
  WORLDS.forEach((w, i) => {
    const unlocked = i === 0 || state.completed.length >= i * 5;
    const card = document.createElement('button');
    card.className = `world-card ${unlocked ? '' : 'locked'}`;
    card.disabled = !unlocked;
    card.innerHTML = `<span class="emoji">${w.icon}</span><strong>WORLD ${String(i + 1).padStart(2, '0')} · ${w.name}</strong><small>${unlocked ? `Stages ${i * 20 + 1}–${(i + 1) * 20}` : `🔒 Clear ${i * 5} stages`}</small>`;
    card.onclick = () => {
      mode = 'Adventure 300';
      hidePanels();
      startGame(i * 20 + 1);
    };
    grid.append(card);
  });
  $('worlds-panel').classList.remove('hidden');
}

function unlockLobbyForWallet() {
  $('wallet-gate')?.classList.add('hidden');
  $('menu')?.classList.remove('hidden');
  $('bottom-nav')?.classList.remove('hidden');
  $('currency-bar')?.classList.remove('hidden');
  $('daily-btn')?.classList.remove('hidden');
  if (!inGameScene) buildHomeWorld();
  updateWalletHud();
}

function lockToWalletGate() {
  inGameScene = false;
  playing = false;
  paused = false;
  sound.stopMusic();
  stopMultiplayer();
  hidePanels();
  $('hud')?.classList.add('hidden');
  $('controls-hint')?.classList.add('hidden');
  $('touch-controls')?.classList.add('hidden');
  $('menu')?.classList.add('hidden');
  $('bottom-nav')?.classList.add('hidden');
  $('currency-bar')?.classList.add('hidden');
  $('daily-btn')?.classList.add('hidden');
  $('wallet-gate')?.classList.remove('hidden');
  renderWalletGateButtons();
  updateWalletHud();
}

function renderWalletGateButtons() {
  const wrap = $('gate-wallet-buttons');
  if (!wrap) return;
  const providers = detectWalletProviders();
  wrap.innerHTML = providers.length
    ? providers.map((p) => `<button class="primary gate-prov-btn" data-pid="${p.id}">${p.icon} CONNECT ${p.name.toUpperCase()}</button>`).join('')
    : '<span style="font-size:12px;color:#b8d7f5">No browser wallet extension detected — use Instant Solana Profile Wallet below or install Phantom/Solflare.</span>';
  wrap.querySelectorAll('.gate-prov-btn').forEach((btn) => {
    btn.onclick = () => handleWalletConnect(btn.dataset.pid);
  });
}

async function handleWalletConnect(preferredId = null) {
  try {
    const info = await solana.connect(preferredId);
    const customName = $('profile-name-input')?.value?.trim();
    state = loadState(info.publicKey);
    if (customName) state.username = customName.slice(0, 16);
    save();
    unlockLobbyForWallet();
    showToast(`◈ PROFILE CONNECTED: ${state.username || shortenAddress(info.publicKey)}`);
    if (multiplayerSocket?.readyState === WebSocket.OPEN) {
      multiplayerSocket.close();
      connectMultiplayer();
    }
    if (!$('meta-panel').classList.contains('hidden')) showMeta('vault');
  } catch (err) {
    showToast(`⚠️ Wallet error: ${err.message}`);
  }
}

function grantPassReward(reward) {
  if (!reward) return;
  if (reward.type === 'coins') {
    state.coins += reward.amount;
  } else if (reward.type === 'shards') {
    state.shards = (state.shards || 0) + reward.amount;
  } else if (reward.type === 'egg') {
    state.eggs = (state.eggs || 0) + reward.amount;
  } else if (reward.type === 'cosmetic') {
    if (!state.ownedCosmetics.includes(reward.value)) state.ownedCosmetics.push(reward.value);
    state.selectedCosmetic = reward.value;
  } else if (reward.type === 'hero') {
    if (!state.unlockedHeroes.includes(reward.value)) state.unlockedHeroes.push(reward.value);
  } else if (reward.type === 'nft') {
    if (!state.ownedNfts.includes(reward.value)) state.ownedNfts.push(reward.value);
    state.equippedNft = reward.value;
  }
}

function hatchMysteryEgg() {
  const lockedHeroes = HEROES.filter((h) => !state.unlockedHeroes.includes(h.name));
  const unownedNfts = NFT_CATALOG.filter((n) => !state.ownedNfts.includes(n.slug));
  const roll = Math.random();
  if (roll < 0.45 && lockedHeroes.length) {
    const pick = lockedHeroes[Math.floor(Math.random() * lockedHeroes.length)];
    state.unlockedHeroes.push(pick.name);
    state.selectedHero = pick.name;
    showToast(`🥚 HATCHED HERO: ${pick.emoji} ${pick.name.toUpperCase()}!`);
  } else if (roll < 0.78 && unownedNfts.length) {
    const nft = unownedNfts[Math.floor(Math.random() * unownedNfts.length)];
    state.ownedNfts.push(nft.slug);
    state.equippedNft = nft.slug;
    showToast(`🥚 HATCHED ${nft.rarity.toUpperCase()} NFT: ${nft.emoji} ${nft.name}!`);
  } else {
    state.shards = (state.shards || 0) + 5;
    state.coins += 350;
    showToast('🥚 HOLIDAY PIÑATA: +350 COINS & +5 FROST GEMS!');
  }
  if (!inGameScene) buildHomeWorld();
  save();
}

function showMeta(tab) {
  hidePanels();
  const content = $('meta-content');
  $('meta-title').textContent = ({
    heroes: 'SANTA SEASON MASCOTS (12 HEROES)',
    modes: 'PVP & PARTY MODES',
    vault: 'PUDGY NFT WARDROBE & SOLANA ARENA',
    pass: 'SANTA SEASON 01 · 40-TIER BATTLE PASS',
    quests: 'SANTA SEASON QUESTS',
    upgrades: 'WORKSHOP UPGRADES (6 STATS)',
    shop: 'KINGDOM SKINS & PIÑATAS',
    settings: 'GRAPHICS & SOLANA NETWORK'
  })[tab] || 'KINGDOM HQ';
  content.innerHTML = '';

  if (tab === 'heroes') {
    const grid = document.createElement('div');
    grid.className = 'hero-grid';
    HEROES.forEach((h) => {
      const unlocked = state.unlockedHeroes.includes(h.name);
      const card = document.createElement('div');
      card.className = 'hero-card';
      card.innerHTML = `
        <span class="rarity-pill ${h.rarity}">${h.rarity.toUpperCase()}</span>
        <span class="hero-art">${h.emoji}</span>
        <strong>${h.name}</strong>
        <small>${h.desc}</small>
        <small style="display:block;margin-top:5px;color:#8ef5d4">SPD ${Math.round(h.speed * 100)}% · JMP ${Math.round(h.jump * 100)}%${h.shield ? ' · 🛡️ SHIELD' : ''}</small>
        <button ${!unlocked && state.coins < h.cost ? 'disabled' : ''}>${unlocked ? (state.selectedHero === h.name ? '✓ SELECTED' : 'SELECT') : `${h.cost} 🪙 UNLOCK`}</button>
      `;
      card.querySelector('button').onclick = () => {
        if (unlocked) {
          state.selectedHero = h.name;
          save();
          if (!inGameScene) buildHomeWorld();
          showMeta('heroes');
        } else if (state.coins >= h.cost) {
          state.coins -= h.cost;
          state.unlockedHeroes.push(h.name);
          state.selectedHero = h.name;
          save();
          if (!inGameScene) buildHomeWorld();
          showMeta('heroes');
          showToast(`${h.emoji} ${h.name.toUpperCase()} UNLOCKED!`);
        }
      };
      grid.append(card);
    });
    content.append(grid);
  }

  if (tab === 'modes') {
    const topBar = document.createElement('div');
    topBar.className = 'pass-card';
    topBar.style.marginBottom = '14px';
    topBar.innerHTML = `
      <div class="pass-header-card">
        <div>
          <div class="modal-kicker">ADVENTURE &amp; TOURNAMENT</div>
          <h3>300 KINGDOM STAGES &amp; 20-PLAYER CUP</h3>
        </div>
        <div class="menu-actions">
          <button class="primary" id="modes-worlds-btn">🗺️ WORLD MAP (15 REALMS)</button>
          <button class="secondary tournament-menu-btn" id="modes-cup-btn">🏆 20-PLAYER CUP</button>
        </div>
      </div>
    `;
    content.append(topBar);
    topBar.querySelector('#modes-worlds-btn').onclick = showWorlds;
    topBar.querySelector('#modes-cup-btn').onclick = () => { hidePanels(); startTournament(); };

    const grid = document.createElement('div');
    grid.className = 'mode-grid';
    PARTY_MODES.forEach((m) => {
      const card = document.createElement('button');
      card.className = 'mode-card';
      card.innerHTML = `<span class="emoji">${m.emoji}</span><strong>${m.name}</strong><p>${m.desc}</p>`;
      card.onclick = () => {
        mode = m.name;
        tournament = null;
        hidePanels();
        startGame(1);
      };
      grid.append(card);
    });
    content.append(grid);
  }

  if (tab === 'vault') {
    const providers = detectWalletProviders();
    const equipped = getEquippedNft();
    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <div class="pass-card">
        <div class="modal-kicker">SOLANA WEB3 · PROGRAM ID: KP3Dy7…R8nP1 · ${SANTA_SEASON.short}</div>
        <h3>${solana.publicKey ? `CONNECTED: ${shortenAddress(solana.publicKey, 6)}` : 'CONNECT YOUR SOLANA WALLET'}</h3>
        <p>Cluster: <b>${solana.cluster.label}</b> · Balance: <b>${solana.balanceSol.toFixed(4)} SOL</b> · Equipped NFT Perk: <b>${equipped ? `${equipped.emoji} ${equipped.name} (${equipped.perk})` : 'None'}</b></p>
        <div class="menu-actions" style="margin-top:12px">
          ${providers.map((p) => `<button class="primary sol-connect-btn" data-pid="${p.id}">${p.icon} ${p.name.toUpperCase()}</button>`).join('')}
          <button class="secondary sol-connect-btn" data-pid="burner">🔥 BROWSER DEVNET WALLET</button>
          ${solana.publicKey ? '<button class="secondary" id="sol-airdrop-btn">💧 AIRDROP 1 SOL</button><button class="secondary" id="sol-disconnect-btn">DISCONNECT</button>' : ''}
        </div>
      </div>

      <div class="pass-card" style="margin-top:14px">
        <div class="pass-header-card">
          <div>
            <div class="modal-kicker">PUDGY-STYLE COLLECTIBLE NFT WARDROBE</div>
            <h3>SANTA SEASON 01 NFT COLLECTION</h3>
            <small>Equip owned NFTs for 3D character aura halos + Coin/XP/PvP bonuses, or Mint directly on Solana!</small>
          </div>
          <button class="primary" id="egg-hatch-btn">🥚 HATCH HOLIDAY EGG (${state.eggs || 0} FREE / 500 🪙)</button>
        </div>
        <div class="hero-grid" id="nft-grid"></div>
      </div>

      <div class="solana-grid">
        <div class="pass-card">
          <h4>⚔️ RANKED PVP WAGER ENTRY</h4>
          <p>Stake 0.01 SOL into the match treasury (${shortenAddress(serverTreasury)}) to verify your on-chain PvP entry.</p>
          <button class="primary full" id="sol-wager-btn" ${!solana.publicKey ? 'disabled' : ''}>STAKE 0.01 SOL &amp; ENTER PARTY</button>
        </div>
        <div class="pass-card">
          <h4>👑 ON-CHAIN CROWN PROOF</h4>
          <p>Write your Victory Crowns (${state.crowns}) and Stars (${state.stars}) permanently onto Solana via Memo + Program TX.</p>
          <button class="primary full" id="sol-claim-btn" ${!solana.publicKey ? 'disabled' : ''}>RECORD CROWN ON SOLANA</button>
        </div>
      </div>
      <div class="pass-card" style="margin-top:14px">
        <h4>📜 ON-CHAIN TRANSACTION RECEIPTS</h4>
        <div class="tx-list">
          ${solana.txHistory.length ? solana.txHistory.map((tx) => `<div class="tx-item"><span>${tx.label} (${tx.time})</span><a href="${tx.url}" target="_blank" rel="noopener">${shortenAddress(tx.signature, 6)} ↗</a></div>`).join('') : '<small>No transactions sent this session yet. Connect wallet & request Devnet airdrop, mint an NFT, or record a Crown!</small>'}
        </div>
      </div>
    `;
    content.append(wrap);

    const nftGrid = wrap.querySelector('#nft-grid');
    NFT_CATALOG.forEach((nft) => {
      const owned = state.ownedNfts.includes(nft.slug);
      const isEquipped = state.equippedNft === nft.slug;
      const mintedSig = state.mintedNfts?.[nft.slug];
      const card = document.createElement('div');
      card.className = `nft-card ${isEquipped ? 'equipped' : ''}`;
      card.innerHTML = `
        <span class="rarity-pill ${nft.rarity}">${nft.rarity.toUpperCase()} · ${nft.edition}</span>
        <span class="hero-art">${nft.emoji}</span>
        <strong>${nft.name}</strong>
        <small>${nft.trait}</small>
        <small style="color:#14f195;font-weight:800">${nft.perk}</small>
        <div class="nft-actions">
          <button class="nft-buy-btn" ${!owned && state.coins < nft.coinCost ? 'disabled' : ''}>${owned ? (isEquipped ? '✓ EQUIPPED' : 'EQUIP') : `${nft.coinCost} 🪙`}</button>
          <button class="primary-mini nft-mint-btn">${mintedSig ? '◈ MINTED' : `MINT ${nft.mintPriceSol} SOL`}</button>
        </div>
      `;
      card.querySelector('.nft-buy-btn').onclick = () => {
        if (owned) {
          state.equippedNft = isEquipped ? null : nft.slug;
          save();
          if (!inGameScene) buildHomeWorld();
          showMeta('vault');
        } else if (state.coins >= nft.coinCost) {
          state.coins -= nft.coinCost;
          state.ownedNfts.push(nft.slug);
          state.equippedNft = nft.slug;
          save();
          if (!inGameScene) buildHomeWorld();
          showMeta('vault');
          showToast(`${nft.emoji} ${nft.name} UNLOCKED & EQUIPPED!`);
        }
      };
      card.querySelector('.nft-mint-btn').onclick = async () => {
        try {
          if (!solana.publicKey) await solana.connect();
          showToast(`◈ Minting ${nft.name} on Solana…`);
          const sig = await solana.mintSeasonalNftOnChain(nft);
          if (!state.ownedNfts.includes(nft.slug)) state.ownedNfts.push(nft.slug);
          state.equippedNft = nft.slug;
          state.mintedNfts = { ...(state.mintedNfts || {}), [nft.slug]: sig };
          save();
          if (!inGameScene) buildHomeWorld();
          showMeta('vault');
          showToast(`✅ Minted ${nft.name} on Solana!`);
        } catch (e) {
          showToast(`⚠️ Mint error: ${e.message}`);
        }
      };
      nftGrid.append(card);
    });

    wrap.querySelector('#egg-hatch-btn').onclick = () => {
      if ((state.eggs || 0) > 0) {
        state.eggs--;
        hatchMysteryEgg();
        showMeta('vault');
      } else if (state.coins >= 500) {
        state.coins -= 500;
        hatchMysteryEgg();
        showMeta('vault');
      } else {
        showToast('Need 500 🪙 or a free Egg from the Battle Pass!');
      }
    };

    wrap.querySelectorAll('.sol-connect-btn').forEach((btn) => {
      btn.onclick = () => handleWalletConnect(btn.dataset.pid);
    });
    wrap.querySelector('#sol-disconnect-btn')?.addEventListener('click', async () => {
      await solana.disconnect();
      state = loadState(null);
      lockToWalletGate();
    });
    wrap.querySelector('#sol-airdrop-btn')?.addEventListener('click', async () => {
      try {
        showToast('💧 Requesting Devnet SOL Airdrop…');
        await solana.requestAirdrop(1);
        await solana.refreshBalance().catch(() => {});
        updateWalletHud();
        showMeta('vault');
        showToast('✅ Devnet Airdrop Requested!');
      } catch (e) {
        showToast(`⚠️ Airdrop failed: ${e.message}`);
      }
    });
    wrap.querySelector('#sol-wager-btn')?.addEventListener('click', async () => {
      try {
        showToast('◈ Signing 0.01 SOL PvP Entry…');
        const sig = await solana.sendMatchWagerEntry(serverTreasury, 0.01, currentRoom);
        if (multiplayerSocket?.readyState === WebSocket.OPEN) {
          multiplayerSocket.send(JSON.stringify({ type: 'verify-wager', txSignature: sig, rpcUrl: solana.cluster.rpcUrl }));
        }
        updateWalletHud();
        showMeta('vault');
        showToast('✅ Wager Verified! Entering Party Royale!');
      } catch (e) {
        showToast(`⚠️ TX failed: ${e.message}`);
      }
    });
    wrap.querySelector('#sol-claim-btn')?.addEventListener('click', async () => {
      try {
        showToast('👑 Recording Crown on Solana…');
        await solana.recordVictoryCrownOnChain(currentRoom, 1, state.crowns);
        updateWalletHud();
        showMeta('vault');
        showToast('✅ Victory Crown Recorded On-Chain!');
      } catch (e) {
        showToast(`⚠️ TX failed: ${e.message}`);
      }
    });
  }

  if (tab === 'pass') {
    const currentTier = Math.min(40, Math.floor((state.passXP || 0) / 100));
    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <div class="pass-card">
        <div class="pass-header-card">
          <div>
            <div class="modal-kicker">${SANTA_SEASON.emoji} ${SANTA_SEASON.name}</div>
            <h3>TIER ${currentTier} / 40 · ⭐ ${state.passXP} BATTLE XP</h3>
            <p>${state.premiumPass ? '✨ VIP CROWN PASS ACTIVE — Free + VIP Tracks Unlocked!' : 'Unlock VIP Crown Pass to claim Santa Skins, Nutcracker Bot & Mythic Pudgy NFTs!'}</p>
          </div>
          <div class="menu-actions">
            <button class="primary" id="pass-claim-all">CLAIM ALL UNLOCKED</button>
            ${!state.premiumPass ? `<button class="secondary" id="pass-buy-coins" ${state.coins < 1500 ? 'disabled' : ''}>UNLOCK VIP · 1,500 🪙</button><button class="secondary" id="pass-buy-sol">◈ VIP · 0.05 SOL</button>` : ''}
          </div>
        </div>
        <div class="pass-track"><i style="width:${(currentTier / 40) * 100}%"></i></div>
      </div>
      <div class="pass-tier-grid" id="pass-tier-grid"></div>
    `;
    content.append(wrap);

    const grid = wrap.querySelector('#pass-tier-grid');
    BATTLE_PASS_TIERS.forEach((t) => {
      const unlocked = currentTier >= t.tier;
      const freeClaimed = state.passClaimed.includes(t.tier);
      const vipClaimed = (state.passVipClaimed || []).includes(t.tier);
      const canClaimFree = unlocked && !freeClaimed;
      const canClaimVip = unlocked && state.premiumPass && !vipClaimed;

      const card = document.createElement('div');
      card.className = `tier-card ${unlocked ? 'unlocked' : ''}`;
      card.innerHTML = `
        <div class="tier-head"><span>TIER ${String(t.tier).padStart(2, '0')}</span><span>${unlocked ? '🔓 READY' : `🔒 ${t.xpRequired} XP`}</span></div>
        <div class="tier-slot"><small>FREE TRACK ${freeClaimed ? '✅' : ''}</small><b>${t.free.label}</b></div>
        <div class="tier-slot vip"><small>VIP PASS ${vipClaimed ? '✅' : ''}</small><b>${t.vip.label}</b></div>
        <button ${(canClaimFree || canClaimVip) ? '' : 'disabled'}>${(canClaimFree || canClaimVip) ? 'CLAIM REWARD' : (freeClaimed && (!state.premiumPass || vipClaimed) ? 'CLAIMED' : 'LOCKED')}</button>
      `;
      card.querySelector('button').onclick = () => {
        if (canClaimFree) {
          state.passClaimed.push(t.tier);
          grantPassReward(t.free);
        }
        if (canClaimVip) {
          state.passVipClaimed = [...(state.passVipClaimed || []), t.tier];
          grantPassReward(t.vip);
        }
        save();
        showMeta('pass');
        showToast(`🎟️ Tier ${t.tier} Reward Claimed!`);
      };
      grid.append(card);
    });

    wrap.querySelector('#pass-claim-all').onclick = () => {
      let count = 0;
      BATTLE_PASS_TIERS.forEach((t) => {
        if (currentTier >= t.tier) {
          if (!state.passClaimed.includes(t.tier)) {
            state.passClaimed.push(t.tier);
            grantPassReward(t.free);
            count++;
          }
          if (state.premiumPass && !(state.passVipClaimed || []).includes(t.tier)) {
            state.passVipClaimed = [...(state.passVipClaimed || []), t.tier];
            grantPassReward(t.vip);
            count++;
          }
        }
      });
      save();
      showMeta('pass');
      showToast(count ? `🎉 Claimed ${count} Battle Pass Rewards!` : 'No unclaimed unlocked rewards yet!');
    };

    wrap.querySelector('#pass-buy-coins')?.addEventListener('click', () => {
      if (state.coins >= 1500 && !state.premiumPass) {
        state.coins -= 1500;
        state.premiumPass = true;
        save();
        showMeta('pass');
        showToast('👑 VIP CROWN PASS UNLOCKED!');
      }
    });

    wrap.querySelector('#pass-buy-sol')?.addEventListener('click', async () => {
      try {
        if (!solana.publicKey) await solana.connect();
        showToast('◈ Signing 0.05 SOL VIP Battle Pass…');
        await solana.sendMatchWagerEntry(serverTreasury, 0.05, 'vip-battle-pass');
        state.premiumPass = true;
        save();
        showMeta('pass');
        showToast('👑 VIP CROWN PASS UNLOCKED ON SOLANA!');
      } catch (e) {
        showToast(`⚠️ ${e.message}`);
      }
    });
  }

  if (tab === 'quests') {
    const quests = [
      ['Santa Season Debut', 'Complete 1 stage or party match', () => state.completed.length >= 1 || state.crowns >= 1, 150, 100],
      ['Pudgy PvP Brawler', 'Bonk 5 rivals in PvP', () => (state.stats.kos || 0) >= 5, 250, 150],
      ['North Pole Gold Rush', 'Collect 100 coins', () => (state.stats.coins || 0) >= 100, 200, 120],
      ['Goomba & Beast Stomper', 'Stomp 5 enemies', () => (state.stats.stomps || 0) >= 5, 180, 120]
    ];
    quests.forEach(([name, desc, ready, reward, xp]) => {
      const done = state.claimed.includes(name);
      const ok = ready();
      const card = document.createElement('div');
      card.className = 'quest-card';
      card.innerHTML = `<div><b>${name}</b><small>${desc} · +${reward} 🪙 · +${xp} Battle XP</small></div><button ${done || !ok ? 'disabled' : ''}>${done ? 'CLAIMED' : ok ? 'CLAIM' : 'IN PROGRESS'}</button>`;
      card.querySelector('button').onclick = () => {
        if (!done && ok) {
          state.claimed.push(name);
          state.coins += reward;
          state.passXP += xp;
          save();
          showMeta('quests');
          showToast(`📜 Quest Complete! +${reward} 🪙 +${xp} XP`);
        }
      };
      content.append(card);
    });
  }

  if (tab === 'upgrades') {
    UPGRADES.forEach((u) => {
      const max = u.max || 5;
      const lvl = upgradeLevel(u.id);
      const cost = u.costs[lvl];
      const card = document.createElement('div');
      card.className = 'quest-card';
      card.innerHTML = `<div><b>${u.emoji} ${u.name} · Lv ${lvl}/${max}</b><small>${u.desc}</small><div class="upgrade-track"><i style="width:${(lvl / max) * 100}%"></i></div></div><button ${lvl >= max || state.coins < cost ? 'disabled' : ''}>${lvl >= max ? 'MAXED' : `UPGRADE · ${cost} 🪙`}</button>`;
      card.querySelector('button').onclick = () => {
        if (lvl < max && state.coins >= cost) {
          state.coins -= cost;
          state.upgrades[u.id] = lvl + 1;
          save();
          showMeta('upgrades');
          showToast(`${u.emoji} ${u.name} Lv ${lvl + 1}!`);
        }
      };
      content.append(card);
    });
  }

  if (tab === 'shop') {
    const grid = document.createElement('div');
    grid.className = 'hero-grid';
    COSMETICS.forEach((item) => {
      const owned = state.ownedCosmetics.includes(item.name);
      const card = document.createElement('div');
      card.className = 'hero-card';
      card.innerHTML = `<span class="hero-art">${item.emoji}</span><strong>${item.name}</strong><small>3D Shader Skin</small><button ${!owned && state.coins < item.cost ? 'disabled' : ''}>${owned ? (state.selectedCosmetic === item.name ? '✓ EQUIPPED' : 'EQUIP') : `${item.cost} 🪙 BUY`}</button>`;
      card.querySelector('button').onclick = () => {
        if (owned) {
          state.selectedCosmetic = item.name;
          save();
          if (!inGameScene) buildHomeWorld();
          showMeta('shop');
        } else if (state.coins >= item.cost) {
          state.coins -= item.cost;
          state.ownedCosmetics.push(item.name);
          state.selectedCosmetic = item.name;
          save();
          if (!inGameScene) buildHomeWorld();
          showMeta('shop');
        }
      };
      grid.append(card);
    });
    content.append(grid);

    const crate = document.createElement('div');
    crate.className = 'pass-card';
    crate.style.marginTop = '14px';
    crate.innerHTML = `
      <h3>🥚 SANTA SEASON MYSTERY PIÑATA CRATE</h3>
      <p>Roll for rare Heroes (Pudgy Santa, Nutcracker Bot, Grinch Boss), Pudgy NFTs, or Frost Gems!</p>
      <button class="primary full" id="shop-hatch-btn">OPEN PIÑATA · 500 🪙</button>
    `;
    crate.querySelector('#shop-hatch-btn').onclick = () => {
      if (state.coins >= 500) {
        state.coins -= 500;
        hatchMysteryEgg();
        showMeta('shop');
      } else {
        showToast('Need 500 🪙 to open a Piñata Crate!');
      }
    };
    content.append(crate);
  }

  if (tab === 'settings') {
    const card = document.createElement('div');
    card.className = 'pass-card';
    card.innerHTML = `
      <h3>GRAPHICS, AUDIO &amp; SOLANA CLUSTER</h3>
      <p>Graphics Quality: <b>${(state.gfxQuality || 'high').toUpperCase()}</b></p>
      <div class="menu-actions" style="margin:10px 0">
        <button class="secondary gfx-btn" data-q="ultra">ULTRA (2× DPR + BLOOM)</button>
        <button class="secondary gfx-btn" data-q="high">HIGH (STANDARD)</button>
        <button class="secondary gfx-btn" data-q="medium">MEDIUM (FAST)</button>
      </div>
      <p style="margin-top:14px">Solana Network Cluster: <b>${solana.cluster.label}</b></p>
      <div class="menu-actions" style="margin:10px 0">
        ${Object.values(SOLANA_CLUSTERS).map((c) => `<button class="secondary cluster-btn" data-c="${c.id}">${c.label.toUpperCase()}</button>`).join('')}
      </div>
    `;
    card.querySelectorAll('.gfx-btn').forEach((b) => {
      b.onclick = () => {
        state.gfxQuality = b.dataset.q;
        applyGraphicsQuality(state.gfxQuality, renderer, bloomPass, sunLight);
        save();
        showMeta('settings');
      };
    });
    card.querySelectorAll('.cluster-btn').forEach((b) => {
      b.onclick = () => {
        state.solanaCluster = b.dataset.c;
        solana.setCluster(b.dataset.c);
        save();
        showMeta('settings');
      };
    });
    content.append(card);
  }

  $('meta-panel').classList.remove('hidden');
}

function goMenu() {
  inGameScene = false;
  $('game-root')?.classList.remove('gameplay-active');
  playing = false;
  paused = false;
  sound.stopMusic();
  stopMultiplayer();
  buildHomeWorld();
  tournament = null;
  hidePanels();
  $('menu')?.classList.remove('hidden');
  $('hud')?.classList.add('hidden');
  $('controls-hint')?.classList.add('hidden');
  $('touch-controls')?.classList.add('hidden');
  if ($('progress-fill')) $('progress-fill').style.width = '0%';
}

// ---------- Event Wiring ----------

$('gate-instant-btn')?.addEventListener('click', () => handleWalletConnect('burner'));
$('race-status')?.addEventListener('click', () => $('race-status')?.classList.toggle('expanded'));

$('play-party-btn')?.addEventListener('click', () => {
  mode = 'Party Royale';
  tournament = null;
  startGame(1);
});
$('play-btn')?.addEventListener('click', () => {
  mode = 'Adventure 300';
  tournament = null;
  startGame(state.level);
});
$('join-room-btn')?.addEventListener('click', () => {
  const val = $('room-input')?.value?.trim();
  currentRoom = val ? val.replace(/[^a-z0-9_-]/gi, '').toLowerCase() : 'quickplay';
  mode = 'Party Royale';
  startGame(1);
});
$('wallet-btn')?.addEventListener('click', () => {
  if (solana.publicKey) showMeta('vault');
  else handleWalletConnect();
});
$('tournament-btn')?.addEventListener('click', startTournament);
$('pause-btn')?.addEventListener('click', () => { paused = true; sound.stopMusic(); $('pause-panel')?.classList.remove('hidden'); });
$('resume-btn')?.addEventListener('click', () => { paused = false; $('pause-panel')?.classList.add('hidden'); sound.startMusic(); });
$('quit-btn')?.addEventListener('click', goMenu);
$('tournament-menu')?.addEventListener('click', goMenu);
$('retry-btn')?.addEventListener('click', () => { if (mode === 'Tournament' && tournament) beginTournamentRound(); else startGame(level); });
$('gameover-menu-btn')?.addEventListener('click', goMenu);
$('next-btn')?.addEventListener('click', () => startGame(mode === 'Adventure 300' ? Math.min(300, level + 1) : level));
$('map-btn')?.addEventListener('click', showWorlds);
$('claim-crown-sol-btn')?.addEventListener('click', async () => {
  try {
    if (!solana.publicKey) await solana.connect();
    await solana.recordVictoryCrownOnChain(currentRoom, 1, state.crowns);
    updateWalletHud();
    showToast('👑 VICTORY CROWN RECORDED ON SOLANA!');
  } catch (e) {
    showToast(`⚠️ ${e.message}`);
  }
});
$('nav-home')?.addEventListener('click', goMenu);
document.querySelectorAll('[data-panel="worlds"]').forEach((b) => (b.onclick = showWorlds));
document.querySelectorAll('[data-meta]').forEach((b) => (b.onclick = () => showMeta(b.dataset.meta)));
document.querySelectorAll('[data-close]').forEach((b) => (b.onclick = hidePanels));
$('sound-btn')?.addEventListener('click', () => {
  sound.enabled = !sound.enabled;
  $('sound-btn').textContent = sound.enabled ? '♫' : '♪';
  if (sound.enabled && playing) sound.startMusic();
  else sound.stopMusic();
});
$('daily-btn')?.addEventListener('click', () => {
  if (state.dailyClaimed === todayKey()) {
    showToast('🎁 DAILY REWARD ALREADY CLAIMED TODAY');
    return;
  }
  state.dailyClaimed = todayKey();
  state.coins += 200;
  state.shards += 1;
  save();
  showToast('🎁 DAILY GIFT CLAIMED! +200 COINS +1 GEM');
});

document.querySelectorAll('[data-emote]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const em = btn.dataset.emote;
    if (player) showCharacterEmote(player, em);
    if (multiplayerSocket?.readyState === WebSocket.OPEN) {
      multiplayerSocket.send(JSON.stringify({ type: 'emote', emote: em }));
    }
  });
});

window.addEventListener('keydown', (e) => {
  if (document.activeElement?.tagName === 'INPUT') return;
  keys[e.code] = true;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) e.preventDefault();
  if (e.code === 'Tab' && playing) $('race-status')?.classList.toggle('expanded');
  if (e.code === 'KeyQ') doLongJump();
  if (e.code === 'KeyC' || e.code === 'ControlLeft') triggerGroundPound();
  if (e.code === 'KeyF') usePowerup();
  if (e.code === 'Digit1') document.querySelectorAll('[data-emote]')[0]?.click();
  if (e.code === 'Digit2') document.querySelectorAll('[data-emote]')[1]?.click();
  if (e.code === 'Digit3') document.querySelectorAll('[data-emote]')[2]?.click();
  if (e.code === 'Digit4') document.querySelectorAll('[data-emote]')[3]?.click();
  if (e.code === 'KeyP' && playing) {
    paused = !paused;
    $('pause-panel')?.classList.toggle('hidden', !paused);
    if (paused) sound.stopMusic(); else sound.startMusic();
  }
  if (e.code === 'Escape') hidePanels();
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
window.addEventListener('blur', () => { keys = {}; jumpHeld = false; });

document.querySelectorAll('[data-key]').forEach((b) => {
  const code = b.dataset.key;
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); keys[code] = true; });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => b.addEventListener(ev, () => { keys[code] = false; }));
});
$('touch-jump')?.addEventListener('pointerdown', (e) => { e.preventDefault(); doJump(); });
$('touch-dash')?.addEventListener('pointerdown', (e) => { e.preventDefault(); keys.ShiftLeft = true; });
['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => $('touch-dash')?.addEventListener(ev, () => { keys.ShiftLeft = false; }));
$('touch-pound')?.addEventListener('pointerdown', (e) => { e.preventDefault(); triggerGroundPound(); });
$('touch-power')?.addEventListener('pointerdown', (e) => { e.preventDefault(); usePowerup(); });

try {
  init3D();
  window.__KINGDOM_PARTY_READY__ = true;
  document.getElementById('fallback-layer')?.remove();
  $('loading-screen')?.classList.add('hidden');
  renderWalletGateButtons();
  updateWalletHud();
} catch (err) {
  console.error('[SUPER KINGDOM PARTY 3D] Startup failed:', err);
  window.startKingdomFallback?.('The 3D WebGL renderer could not start.');
}
