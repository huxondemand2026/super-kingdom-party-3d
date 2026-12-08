---
title: Super Kingdom Party 3D — Mario 3D World + Pudgy Party + Solana PvP MMO Overhaul
status: draft
applies_to: src/**, server.js, solana/**, index.html, tests/**, scripts/**
---

# Super Kingdom Party 3D Overhaul Specification

## Goal
Transform the starter Santa Run 300 codebase into **Super Kingdom Party 3D**:
1. **Mario 3D World-inspired 3D Platformer Core**: multi-biome floating kingdoms, interactive `?` prize blocks, breakable brick blocks, transparent clear warp pipes, bounce springs, boost panels, checkpoint flags, goal flagpoles, double-jump/dive/ground-pound physics, squash-and-stretch animation, and projected ground shadow indicators.
2. **Maximum-Quality Three.js Graphics**: custom GLSL atmospheric sky shader, PMREM procedural IBL environment reflections, animated GLSL water/lava ocean shaders, normal/bump/roughness procedural PBR tile materials, player-tracking shadow camera, tuned ACES Filmic post-processing + selective bloom + dash speed-lines, pooled 3D VFX particle engine, and graphics quality presets (`Ultra` / `High` / `Medium`).
3. **Pudgy Party-style Massive Online PvP Multiplayer**: 20Hz authoritative WebSocket server (`server.js`) supporting up to 64 players per room, quick matchmaking & private room codes, server-side smart bot backfill, PvP dash-tackles/ground-pound shockwaves/power-up projectiles (Super Star, Fire/Ice Orb, Shockwave Bell, Rocket), Crown Brawl & Hex-Tile Drop survival rounds, 3-round Party Royale elimination (`32 → 16 → 8 → 1`), live kill/KO feed, and synced emotes.
4. **Solana Blockchain Integration**:
   - Anchor smart contract (`solana/programs/kingdom_party/src/lib.rs`) for `GlobalConfig`, `PlayerProfile` PDAs, and `MatchEscrow` wager pools + prize settlement.
   - Browser Solana Web3 module (`src/solana.js`) supporting Phantom/Solflare/Backpack + built-in WebCrypto Ed25519 Burner Devnet wallet, real JSON-RPC balance/airdrop/transaction sending, PDA derivation, Sign-In With Solana (SIWS) authentication, and on-chain profile/match/crown claims.
   - Server-side Ed25519 signature & RPC verification in `server.js`.
