/**
 * World biomes, Santa Season 01 event, 12 mascot heroes, Pudgy-Party 40-tier Battle Pass,
 * Solana NFT Wardrobe Catalog, 6 Upgrades, Cosmetics, and Power-Up definitions.
 */

export const SANTA_SEASON = {
  id: 'santa-s01',
  name: 'SANTA SEASON 01 · HOLIDAY ROYALE',
  short: 'SANTA SEASON 01',
  emoji: '🎅',
  badge: 'LIVE HOLIDAY EVENT',
  desc: 'Mario-style 3D Kingdoms decked out for Santa Season! Unlock festive Pudgy & Kingdom NFTs, climb 40 Battle Pass tiers, and win Victory Crowns on Solana.'
};

export const WORLDS = [
  {
    name: 'Mushroom Meadow', icon: '🍄', skyTop: '#1678e8', skyMid: '#63bfff', skyHorizon: '#dff5ff',
    sunColor: 0xfff5d6, groundA: '#43be52', groundB: '#2f9e40', trim: 0xffd147,
    liquid: 'water', liquidA: '#1a8fe3', liquidB: '#70e2ff', fog: 0xb6e7ff
  },
  {
    name: 'Pudgy Glacier Bay', icon: '🐧', skyTop: '#1158b8', skyMid: '#56b4f5', skyHorizon: '#e2f7ff',
    sunColor: 0xfff8eb, groundA: '#9be2ff', groundB: '#6cc8f5', trim: 0xffffff,
    liquid: 'water', liquidA: '#0f6db8', liquidB: '#74e8ff', fog: 0xc4efff
  },
  {
    name: 'Candy Cloud Kingdom', icon: '🍭', skyTop: '#764be2', skyMid: '#d57eeb', skyHorizon: '#ffe4f4',
    sunColor: 0xffeef8, groundA: '#ff8fb8', groundB: '#f76ca1', trim: 0xfff1a8,
    liquid: 'cloud', liquidA: '#ffcae6', liquidB: '#ffffff', fog: 0xf7d8f5
  },
  {
    name: 'Koopa Magma Citadel', icon: '🌋', skyTop: '#240b18', skyMid: '#7d2028', skyHorizon: '#ff7d38',
    sunColor: 0xffaa52, groundA: '#4e4157', groundB: '#352b3d', trim: 0xff6b2b,
    liquid: 'lava', liquidA: '#cc2900', liquidB: '#ffcc33', fog: 0x7a2a24
  },
  {
    name: 'Starlight Rainbow Way', icon: '🌈', skyTop: '#0b0e36', skyMid: '#2c2578', skyHorizon: '#7850c9',
    sunColor: 0xffe69c, groundA: '#5f8cff', groundB: '#b967ff', trim: 0x6ef7ff,
    liquid: 'void', liquidA: '#19144f', liquidB: '#8c52ff', fog: 0x2d246e
  },
  {
    name: 'Acorn Treehouse Park', icon: '🌳', skyTop: '#1d82d8', skyMid: '#73cbff', skyHorizon: '#e9f7df',
    sunColor: 0xfff2c6, groundA: '#5fc44f', groundB: '#46a339', trim: 0xb86f3e,
    liquid: 'water', liquidA: '#2095d4', liquidB: '#89e8ff', fog: 0xcbeeff
  },
  {
    name: 'Toybox Block Land', icon: '🧱', skyTop: '#1968d8', skyMid: '#58b4ff', skyHorizon: '#fff2cf',
    sunColor: 0xffffff, groundA: '#ffbd38', groundB: '#ff922e', trim: 0xff465a,
    liquid: 'water', liquidA: '#1c84e0', liquidB: '#6be3ff', fog: 0xd4ecff
  },
  {
    name: 'Neon Arcade Plaza', icon: '🕹️', skyTop: '#08122e', skyMid: '#152d6e', skyHorizon: '#2ec6d6',
    sunColor: 0x99f3ff, groundA: '#23325c', groundB: '#182447', trim: 0x45f5d2,
    liquid: 'void', liquidA: '#0b183b', liquidB: '#32f2db', fog: 0x1a3869
  },
  {
    name: 'Crystal Cavern Falls', icon: '💎', skyTop: '#0f335c', skyMid: '#2472a6', skyHorizon: '#9be7ff',
    sunColor: 0xc9f4ff, groundA: '#4eb3de', groundB: '#348bb8', trim: 0xb287ff,
    liquid: 'water', liquidA: '#14629c', liquidB: '#73f0ff', fog: 0x62b4db
  },
  {
    name: 'Toadie Harbour Pier', icon: '⚓', skyTop: '#0e74d4', skyMid: '#5dc2ff', skyHorizon: '#fff5d9',
    sunColor: 0xfff0c2, groundA: '#d49a5c', groundB: '#b87d44', trim: 0x45c4ff,
    liquid: 'water', liquidA: '#0d73c9', liquidB: '#6be5ff', fog: 0xbde8ff
  },
  {
    name: 'Clockwork Sky Tower', icon: '⚙️', skyTop: '#24477d', skyMid: '#6a8fbf', skyHorizon: '#ffdcb3',
    sunColor: 0xffdf99, groundA: '#c9a66b', groundB: '#a68249', trim: 0xffe07d,
    liquid: 'cloud', liquidA: '#f2e4d5', liquidB: '#ffffff', fog: 0xd8c6b8
  },
  {
    name: 'Pudgy Penguin Resort', icon: '🏝️', skyTop: '#0082d9', skyMid: '#4fd5ff', skyHorizon: '#e8fbff',
    sunColor: 0xfff7cf, groundA: '#f5dc9c', groundB: '#e3c478', trim: 0x3ad6ff,
    liquid: 'water', liquidA: '#0096db', liquidB: '#73f7ff', fog: 0xc2f2ff
  },
  {
    name: 'Golden Sun Temple', icon: '🏛️', skyTop: '#b04819', skyMid: '#eb9038', skyHorizon: '#ffe49e',
    sunColor: 0xfff0ad, groundA: '#ebb857', groundB: '#cf9736', trim: 0xfff3b8,
    liquid: 'cloud', liquidA: '#ffd285', liquidB: '#fff6d9', fog: 0xf7cf8b
  },
  {
    name: 'Shadow Bowser Keep', icon: '🐉', skyTop: '#160926', skyMid: '#4c1669', skyHorizon: '#cf3463',
    sunColor: 0xff94b8, groundA: '#3b2b4a', groundB: '#281d33', trim: 0xff426e,
    liquid: 'lava', liquidA: '#991136', liquidB: '#ff6640', fog: 0x451a4a
  },
  {
    name: 'North Pole Crown Finale', icon: '🎅', skyTop: '#10286b', skyMid: '#2a5ec4', skyHorizon: '#ffd49c',
    sunColor: 0xffe799, groundA: '#ffe182', groundB: '#ebb844', trim: 0xff425c,
    liquid: 'water', liquidA: '#1259b8', liquidB: '#7ce8ff', fog: 0x89b7eb
  }
];

export const HEROES = [
  { id: 0, name: 'Pudgy Pengu', emoji: '🐧', desc: 'Festive Party Penguin! Blistering slide & turbo dash.', rarity: 'Starter', cost: 0, speed: 1.12, jump: 1.02, weight: 1.05, magnet: 0.2, shield: false },
  { id: 1, name: 'Plumber Ace', emoji: '🍄', desc: 'Mario-style 3D World jumper with crisp aerial control.', rarity: 'Starter', cost: 0, speed: 1.05, jump: 1.05, weight: 1.0, magnet: 0, shield: false },
  { id: 2, name: 'Pudgy Santa', emoji: '🎅', desc: 'Santa Season icon! +1 Heart & Holiday Gift Magnet.', rarity: 'Rare', cost: 250, speed: 1.07, jump: 1.04, weight: 1.12, magnet: 0.65, shield: false },
  { id: 3, name: 'Toadie Cap', emoji: '🍄', desc: 'Nimble mushroom sprinter with snappy double jumps.', rarity: 'Rare', cost: 400, speed: 1.11, jump: 1.07, weight: 0.92, magnet: 0.25, shield: false },
  { id: 4, name: 'Elf Sprinter', emoji: '🧝', desc: 'North Pole speedster! Fast acceleration & nimble hops.', rarity: 'Rare', cost: 600, speed: 1.15, jump: 1.08, weight: 0.9, magnet: 0.3, shield: false },
  { id: 5, name: 'Reindeer Dash', emoji: '🦌', desc: 'Glowing red nose, longest sprint leap & high dash speed.', rarity: 'Epic', cost: 950, speed: 1.16, jump: 1.12, weight: 1.0, magnet: 0.2, shield: false },
  { id: 6, name: 'Aurora Princess', emoji: '👸', desc: 'Starts every match with a Starlight Shield & floaty jump.', rarity: 'Epic', cost: 1300, speed: 1.04, jump: 1.11, weight: 0.9, magnet: 0.3, shield: true },
  { id: 7, name: 'Dino Buddy', emoji: '🦖', desc: 'High flutter leap & wide ground-pound shockwave.', rarity: 'Epic', cost: 1600, speed: 1.07, jump: 1.13, weight: 1.14, magnet: 0, shield: false },
  { id: 8, name: 'Nutcracker Bot', emoji: '🤖', desc: 'Solana-forged holiday toy! Huge coin & gift magnet.', rarity: 'Epic', cost: 2000, speed: 1.08, jump: 1.03, weight: 1.1, magnet: 1.45, shield: false },
  { id: 9, name: 'Blaze Tiger', emoji: '🐯', desc: 'Cat-bell dash speed & fierce aerial pounce.', rarity: 'Legendary', cost: 2600, speed: 1.18, jump: 1.1, weight: 1.02, magnet: 0.2, shield: false },
  { id: 10, name: 'Gold Kong', emoji: '🦍', desc: 'Heavyweight PvP brawler with +1 Heart & mega knockback.', rarity: 'Legendary', cost: 3400, speed: 1.04, jump: 1.02, weight: 1.38, magnet: 0, shield: false },
  { id: 11, name: 'Grinch Boss', emoji: '💚', desc: 'Santa Season Mythic Legend! Shield, speed & heavy tackle.', rarity: 'Mythic', cost: 4800, speed: 1.16, jump: 1.12, weight: 1.28, magnet: 0.65, shield: true }
];

export const POWERUPS = {
  star: { id: 'star', name: 'Super Star', icon: '⭐', color: 0xffe44d, duration: 8.5, desc: 'Invincible + Turbo Speed + Knock away rivals on contact!' },
  bell: { id: 'bell', name: 'Jingle Bell', icon: '🔔', color: 0xffb838, duration: 1, desc: 'Press F / Action to unleash a 360° golden knockback blast!' },
  fire: { id: 'fire', name: 'Fire Orb', icon: '🔥', color: 0xff5a2c, duration: 3, desc: 'Press F / Action to launch bouncing fireballs at rivals (3 charges)!' },
  feather: { id: 'feather', name: 'Sky Feather', icon: '🪶', color: 0x62f2ff, duration: 10, desc: 'Triple-height jump boost & feather fall glide!' }
};

export const COSMETICS = [
  { name: 'Classic Kingdom', emoji: '👑', cost: 0, color: null },
  { name: 'Santa Crimson', emoji: '🎅', cost: 300, color: 0xd92642 },
  { name: 'Pudgy Ice Blue', emoji: '🐧', cost: 450, color: 0x55c4ff },
  { name: 'Super Gold', emoji: '✨', cost: 750, color: 0xffc83b },
  { name: 'Cyber Solana', emoji: '🟣', cost: 1100, color: 0x9945ff },
  { name: 'Emerald Mint', emoji: '🟢', cost: 1400, color: 0x14f195 },
  { name: 'Cosmic Ruby', emoji: '🔥', cost: 1900, color: 0xff4066 }
];

/**
 * Pudgy-Party-style NFT Wardrobe & On-Chain Collectible System.
 * Equipping an owned NFT grants active gameplay perks + 3D aura cosmetics + on-chain Solana mint proof.
 */
export const NFT_CATALOG = [
  {
    id: 1,
    slug: 'pudgy-santa-genesis',
    name: 'Pudgy Santa Genesis',
    emoji: '🎅',
    rarity: 'Mythic',
    edition: 'S01 #001',
    trait: 'Aura: Holiday Snowfall Halo',
    perk: '+20% Coins & Gold Halo',
    coinBonus: 0.20,
    xpBonus: 0.1,
    knockBonus: 0.05,
    auraColor: 0xff3b5c,
    mintPriceSol: 0.02,
    coinCost: 2200
  },
  {
    id: 2,
    slug: 'north-pole-pipe-pass',
    name: 'North Pole Pipe Pass',
    emoji: '🟢',
    rarity: 'Legendary',
    edition: 'S01 #042',
    trait: 'Badge: Clear Warp Master',
    perk: '+25% Battle Pass XP',
    coinBonus: 0.05,
    xpBonus: 0.25,
    knockBonus: 0.05,
    auraColor: 0x14f195,
    mintPriceSol: 0.015,
    coinCost: 1600
  },
  {
    id: 3,
    slug: 'pudgy-frost-plush',
    name: 'Pudgy Frost Plush',
    emoji: '🐧',
    rarity: 'Epic',
    edition: 'S01 #128',
    trait: 'Headwear: Winter Beanie',
    perk: '+12% Dash Speed & Ice Aura',
    coinBonus: 0.08,
    xpBonus: 0.08,
    knockBonus: 0.05,
    auraColor: 0x62f2ff,
    mintPriceSol: 0.01,
    coinCost: 950
  },
  {
    id: 4,
    slug: 'golden-crown-relic',
    name: 'Golden Crown Relic',
    emoji: '👑',
    rarity: 'Mythic',
    edition: 'S01 #007',
    trait: 'Crown: Solana Sovereign',
    perk: '+15% Knockback & Royal Halo',
    coinBonus: 0.12,
    xpBonus: 0.15,
    knockBonus: 0.15,
    auraColor: 0xffd738,
    mintPriceSol: 0.025,
    coinCost: 2600
  },
  {
    id: 5,
    slug: 'star-toadie-trophy',
    name: 'Star Toadie Trophy',
    emoji: '⭐',
    rarity: 'Rare',
    edition: 'S01 #305',
    trait: 'Charm: Super Star Spark',
    perk: '+10% Coin & XP Gain',
    coinBonus: 0.10,
    xpBonus: 0.10,
    knockBonus: 0,
    auraColor: 0xffe44d,
    mintPriceSol: 0.008,
    coinCost: 650
  },
  {
    id: 6,
    slug: 'grinch-mischief-crest',
    name: 'Grinch Mischief Crest',
    emoji: '💚',
    rarity: 'Legendary',
    edition: 'S01 #088',
    trait: 'Crest: Holiday Brawler',
    perk: '+20% PvP Tackle Knockback',
    coinBonus: 0.05,
    xpBonus: 0.1,
    knockBonus: 0.20,
    auraColor: 0x45ff6b,
    mintPriceSol: 0.015,
    coinCost: 1750
  }
];

/**
 * 40-Tier Pudgy-Party-Style Santa Season 01 Battle Pass (Free + VIP Premium tracks).
 */
export const BATTLE_PASS_TIERS = Array.from({ length: 40 }, (_, idx) => {
  const tier = idx + 1;
  const free = tier % 5 === 0
    ? { type: 'shards', amount: 2, label: '+2 Frost Gems 💎' }
    : tier % 3 === 0
      ? { type: 'egg', amount: 1, label: 'Mystery Egg 🥚' }
      : { type: 'coins', amount: 100 + tier * 15, label: `+${100 + tier * 15} 🪙` };

  let vip;
  if (tier === 10) vip = { type: 'cosmetic', value: 'Santa Crimson', label: '🎅 Santa Crimson Skin' };
  else if (tier === 20) vip = { type: 'hero', value: 'Nutcracker Bot', label: '🤖 Nutcracker Bot Hero' };
  else if (tier === 30) vip = { type: 'nft', value: 'pudgy-frost-plush', label: '🐧 Pudgy Frost NFT' };
  else if (tier === 40) vip = { type: 'nft', value: 'pudgy-santa-genesis', label: '🎅 Mythic Santa Genesis NFT' };
  else if (tier % 4 === 0) vip = { type: 'shards', amount: 4, label: '+4 Frost Gems 💎' };
  else if (tier % 2 === 0) vip = { type: 'egg', amount: 1, label: 'VIP Holiday Piñata 🎁' };
  else vip = { type: 'coins', amount: 220 + tier * 20, label: `+${220 + tier * 20} 🪙` };

  return { tier, xpRequired: tier * 100, free, vip };
});

export const PARTY_MODES = [
  { name: 'Party Royale', emoji: '👑', desc: 'Massive 24+ player Pudgy-style 3-round PvP knockout: Race → Crown Brawl → Rainbow Final!' },
  { name: 'Crown Brawl', emoji: '⚔️', desc: 'Open PvP arena! Grab the Golden Crown, smash rivals with tackles & ? block power-ups.' },
  { name: 'Hex Drop Survival', emoji: '⬡', desc: 'Collapsing hex tiles above the sea! Bump rivals into the abyss and stay alive.' },
  { name: 'Kingdom Race', emoji: '🏁', desc: 'High-speed Mario-3D-World sprint with clear pipes, boost pads, and PvP bumping.' },
  { name: 'Elimination Heat', emoji: '⚡', desc: 'Beat every timed cutoff: 24 → 12 → 6 → 1 Champion.' },
  { name: 'Team Snow vs Flame', emoji: '🤝', desc: '12 vs 12 massive team relay across multi-tiered sky islands.' },
  { name: 'Boss Citadel', emoji: '🐉', desc: 'Storm Koopa Magma Citadel, stomp the Giant Boss & grab the Star Flagpole!' },
  { name: 'Adventure 300', emoji: '🗺️', desc: 'Explore all 300 Mario-3D-World stages across 15 vibrant kingdoms.' }
];

export const UPGRADES = [
  { id: 'speed', name: 'Turbo Sneakers', desc: 'Increase base sprint & dash speed (+7.5%/lv)', emoji: '👟', max: 5, costs: [200, 450, 800, 1300, 2000] },
  { id: 'jump', name: 'Spring Boots', desc: 'Jump higher to reach sky ? blocks (+8%/lv)', emoji: '☁️', max: 5, costs: [200, 450, 800, 1300, 2000] },
  { id: 'magnet', name: 'Crown Magnet', desc: 'Pull coins & presents from farther away', emoji: '🧲', max: 5, costs: [250, 500, 900, 1450, 2200] },
  { id: 'heart', name: 'Extra Heart', desc: 'Start every match with +1 Heart', emoji: '❤️', max: 5, costs: [350, 700, 1200, 1850, 2600] },
  { id: 'knockback', name: 'PvP Power Glove', desc: 'Boost Dash Tackle & Ground-Pound knockback (+12%/lv)', emoji: '🥊', max: 5, costs: [300, 600, 1050, 1650, 2400] },
  { id: 'luck', name: 'Santa Star Charm', desc: 'Boost Coin & Battle Pass XP payouts (+10%/lv)', emoji: '🎄', max: 5, costs: [300, 650, 1100, 1750, 2500] }
];
