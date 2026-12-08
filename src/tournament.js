/** 24-competitor Party Royale & Tournament helpers + movement/grid math. */
const BOT_NAMES = [
  'PudgyAce', 'ToadiePop', 'CrownFox', 'StarPlush', 'MarioDash',
  'PenguKing', 'KoopaZap', 'TurboBean', 'CloudHop', 'GlacierKid',
  'PipeZoom', 'CoinBaron', 'LumaSpark', 'FrostyPudgy', 'MagmaRex',
  'SunnyShroom', 'VelvetPuff', 'NovaKnight', 'BumperBot', 'PixelDuke',
  'ChillyWaddle', 'MintyDash', 'GigaStar'
];
const BOT_HEROES = [
  'Pudgy Pengu', 'Plumber Ace', 'Pudgy Santa', 'Toadie Cap', 'Elf Sprinter',
  'Reindeer Dash', 'Aurora Princess', 'Dino Buddy', 'Nutcracker Bot',
  'Blaze Tiger', 'Gold Kong', 'Grinch Boss'
];

export function createTournamentField(totalCount = 20) {
  const count = Math.max(2, totalCount);
  const entrants = [{
    id: 'human', name: 'YOU', hero: 'Plumber Ace', isHuman: true,
    skill: 1, tieBreak: 0, team: 'snow'
  }];
  for (let i = 0; i < count - 1; i++) {
    const skill = 0.88 + (((i * 37) % 19) / 19) * 0.25;
    const tieBreak = (((i * 13) % 11) - 5) * 0.12;
    entrants.push({
      id: `bot-${i + 1}`,
      name: BOT_NAMES[i % BOT_NAMES.length],
      hero: BOT_HEROES[i % BOT_HEROES.length],
      isHuman: false,
      skill,
      tieBreak,
      team: i < Math.floor((count - 1) / 2) ? 'snow' : 'flame'
    });
  }
  return entrants;
}

export function getTournamentRound(round) {
  if (round === 1) {
    return {
      round, title: 'QUALIFIER', players: 20, qualify: 10,
      length: 168, course: 'Mushroom Meadow', target: 'Top 10 advance'
    };
  }
  if (round === 2) {
    return {
      round, title: 'SEMI-FINAL', players: 10, qualify: 5,
      length: 192, course: 'Koopa Magma Citadel', target: 'Top 5 advance'
    };
  }
  return {
    round: 3, title: 'CROWN FINAL', players: 5, qualify: 1,
    length: 216, course: 'Starlight Rainbow Way', target: 'Race for the Crown'
  };
}

export function getAIFinishTime(entrant, round, length) {
  const roundBoost = round === 3 ? 0.34 : round === 2 ? 0.16 : 0;
  const pace = 5.65 + entrant.skill * 1.65 + roundBoost;
  return Math.max(10, length / pace + entrant.tieBreak + (round === 3 ? 0.4 : 0));
}

export function rankTournamentStage(entrants, playerTime, round, length) {
  return entrants.map((entrant) => ({
    ...entrant,
    time: entrant.isHuman ? playerTime : getAIFinishTime(entrant, round, length)
  })).sort((a, b) => a.time - b.time || a.id.localeCompare(b.id));
}

export function simulateTournamentStage(entrants, round, length) {
  return rankTournamentStage(entrants, Number.POSITIVE_INFINITY, round, length)
    .map((entry, index) => ({ ...entry, place: index + 1 }));
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '—';
  return `${seconds.toFixed(2)}s`;
}

export function getStartingGridPosition(index, count) {
  const total = Math.max(0, Math.floor(Number(count) || 0));
  const columns = total >= 16 ? 5 : total >= 9 ? 4 : Math.max(2, Math.min(3, total));
  const column = Math.max(0, Math.floor(Number(index) || 0)) % columns;
  const row = Math.floor(Math.max(0, Number(index) || 0) / columns);
  const centre = (columns - 1) / 2;
  return {
    column,
    row,
    columns,
    startX: (column - centre) * 2.48,
    startZ: 2.65 - row * 2.35,
    finishX: (column - centre) * Math.min(1.48, 3.2 / Math.max(0.5, centre))
  };
}

export function getHumanGridSlot(count) {
  const columns = getStartingGridPosition(0, count).columns;
  return Math.floor((columns - 1) / 2);
}

export function getCompetitorGridSlot(aiIndex, count) {
  const humanSlot = getHumanGridSlot(count);
  const index = Math.max(0, Math.floor(Number(aiIndex) || 0));
  return index >= humanSlot ? index + 1 : index;
}

export function getMovementFacingYaw(vx, vz) {
  if (!Number.isFinite(vx) || !Number.isFinite(vz) || Math.hypot(vx, vz) < 0.28) return null;
  return Math.atan2(vx, vz);
}

export function getMovementVector(keys = {}) {
  let x = Number(Boolean(keys.ArrowRight || keys.KeyD)) - Number(Boolean(keys.ArrowLeft || keys.KeyA));
  let z = Number(Boolean(keys.ArrowDown || keys.KeyS)) - Number(Boolean(keys.ArrowUp || keys.KeyW));
  const magnitude = Math.hypot(x, z);
  if (magnitude > 0) {
    x /= magnitude;
    z /= magnitude;
  }
  return { x, z };
}
