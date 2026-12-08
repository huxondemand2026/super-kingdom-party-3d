# SUPER KINGDOM PARTY 3D — Santa Season 01 (Solana PvP Platformer Royale)

A Mario-3D-World-inspired 3D platformer and Pudgy-Party-style massive online PvP multiplayer game built on Three.js WebGL2, an authoritative 20Hz Node.js WebSocket server, and Solana Web3 + Anchor smart contracts — currently celebrating **Santa Season 01 · Holiday Royale**.

## Core Features

1. **Mario 3D World Platforming & Course Mechanics**
   - 15 vibrant 3D kingdoms across 300 stages (`Mushroom Meadow`, `Pudgy Glacier Bay`, `Candy Cloud Kingdom`, `Koopa Magma Citadel`, `Starlight Rainbow Way`, `North Pole Crown Finale`, etc.).
   - Interactive `?` Prize Blocks (headbutt from underneath for Coins or Power-Ups), breakable Brick Blocks, Transparent **Clear Warp Pipes**, Bounce Springs, Turbo Boost Pads, Fire-Bar Hazards, Checkpoint Flags, and Goal Flagpoles.
   - Full 3D movement: Double/Triple Jump (`Space`), Dash Tackle (`Shift`), Mid-air Ground Pound (`C` / `Ctrl`), Power-Up Action (`F`), and projected drop-shadow ground rings.
2. **Maximum-Quality Three.js Graphics**
   - Custom GLSL atmospheric sky dome shader + animated ocean/lava/cloud sea shader + PMREM HDR-like environment reflections.
   - Procedural PBR checkered tile materials with bump & clearcoat maps, player-tracking shadow camera, ACES Filmic tone mapping + `UnrealBloomPass` + `OutputPass`, pooled 3D VFX system, and `Ultra / High / Medium` graphics quality presets.
3. **Massive Online PvP Multiplayer (`server.js`)**
   - Authoritative 20Hz WebSocket server supporting up to **64 players per room**, quickplay matchmaking, private room codes, and seamless 24-player smart AI backfill.
   - Real PvP Dash Tackles, Ground-Pound shockwaves, Fire Orbs, Jingle Bell 360° blasts, Super Star invincibility rams, Golden Crown steals, Collapsing Hex-Tile Survival, live Kill/KO feed, and synced 3D Emotes (`1–4`).
4. **Santa Season 01, 40-Tier Battle Pass, Pudgy NFT Wardrobe & 12 Heroes**
   - 12 articulated 3D mascot heroes (`Pudgy Pengu`, `Plumber Ace`, `Pudgy Santa`, `Toadie Cap`, `Elf Sprinter`, `Reindeer Dash`, `Aurora Princess`, `Dino Buddy`, `Nutcracker Bot`, `Blaze Tiger`, `Gold Kong`, `Grinch Boss`).
   - 40-Tier Free + VIP Battle Pass, 6 collectible Santa Season NFTs with 3D aura halos & Coin/XP/Knockback perks, Mystery Holiday Egg / Piñata crates, and 6 workshop stat upgrades (Lv 0–5).
5. **Solana Blockchain Integration**
   - Anchor program in `solana/programs/kingdom_party/src/lib.rs` (`GlobalConfig`, `PlayerProfile`, `MatchEscrow` wager pools & settlement).
   - Zero-CDN-failure `src/solana.js` supporting Phantom / Solflare / Backpack + built-in WebCrypto Ed25519 Browser Devnet Wallet, Sign-In With Solana (SIWS) server auth, Devnet Airdrop, PvP Wager Entry, NFT Minting, and Victory Crown on-chain proofs.

## Quick Start

```bash
npm install
npm run build
npm test
```

Start the authoritative PvP multiplayer server (port `3001`) and the web server (port `4173`):

```bash
npm run multiplayer &
npm run preview
```

Open `http://127.0.0.1:4173/` in Chrome/Firefox/Edge with WebGL2 enabled.
