import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createTournamentField,
  getTournamentRound,
  getAIFinishTime,
  rankTournamentStage,
  simulateTournamentStage,
  formatTime,
  getStartingGridPosition,
  getHumanGridSlot,
  getCompetitorGridSlot,
  getMovementFacingYaw,
  getMovementVector
} from '../src/tournament.js';

test('tournament field contains one human and 19 uniquely identified local AI rivals', () => {
  const field = createTournamentField();
  assert.equal(field.length, 20);
  assert.equal(field.filter(entry => entry.isHuman).length, 1);
  assert.equal(field.filter(entry => !entry.isHuman).length, 19);
  assert.equal(new Set(field.map(entry => entry.id)).size, 20);
  assert.equal(field[0].id, 'human');
});

test('round definitions implement 20 to 10 to 5 to 1', () => {
  const qualifier = getTournamentRound(1);
  const semi = getTournamentRound(2);
  const final = getTournamentRound(3);
  assert.deepEqual([qualifier.players, qualifier.qualify], [20, 10]);
  assert.deepEqual([semi.players, semi.qualify], [10, 5]);
  assert.deepEqual([final.players, final.qualify], [5, 1]);
  assert.ok(qualifier.length < semi.length && semi.length < final.length);
});

test('rankings keep the human time and order AI by deterministic finish times', () => {
  const field = createTournamentField();
  const results = rankTournamentStage(field, 12, 1, getTournamentRound(1).length);
  assert.equal(results.length, 20);
  assert.equal(results[0].id, 'human');
  assert.equal(results[0].time, 12);
  assert.ok(results.every((entry, index) => index === 0 || results[index - 1].time <= entry.time));
  assert.ok(field.slice(1).every(entry => getAIFinishTime(entry, 1, 156) > 0));
});

test('simulated AI stages preserve exact field sizes and placements', () => {
  let entrants = createTournamentField().filter(entry => !entry.isHuman);
  const qualifier = simulateTournamentStage(entrants, 1, getTournamentRound(1).length);
  assert.equal(qualifier.length, 19);
  entrants = qualifier.slice(0, 10);
  assert.equal(entrants.length, 10);
  const semi = simulateTournamentStage(entrants, 2, getTournamentRound(2).length);
  entrants = semi.slice(0, 5);
  assert.equal(entrants.length, 5);
  const final = simulateTournamentStage(entrants, 3, getTournamentRound(3).length);
  assert.equal(final.length, 5);
  assert.deepEqual(final.map(entry => entry.place), [1, 2, 3, 4, 5]);
  assert.equal(new Set(final.map(entry => entry.id)).size, 5);
});

test('time formatting handles valid and unfinished results', () => {
  assert.equal(formatTime(12.345), '12.35s');
  assert.equal(formatTime(Number.POSITIVE_INFINITY), '—');
});


test('20 entrant AI grid has unique positions and four visible rows', () => {
  const positions = Array.from({ length: 19 }, (_, i) => getStartingGridPosition(i, 19));
  assert.equal(new Set(positions.map(p => `${p.startX.toFixed(2)}:${p.startZ.toFixed(2)}`)).size, 19);
  assert.equal(Math.max(...positions.map(p => p.row)), 3);
  assert.equal(Math.min(...positions.map(p => p.startX)), -4.96);
  assert.equal(Math.max(...positions.map(p => p.startX)), 4.96);
});

test('smaller tournament fields use compact, non-overlapping layouts', () => {
  for (const count of [4, 9, 10]) {
    const positions = Array.from({ length: count }, (_, i) => getStartingGridPosition(i, count));
    assert.equal(new Set(positions.map(p => `${p.startX.toFixed(2)}:${p.startZ.toFixed(2)}`)).size, count);
  }
});

test('movement heading points in the direction of all four arrow keys', () => {
  assert.ok(Math.abs(getMovementFacingYaw(0, -1) - Math.PI) < 1e-9); // up / course forward
  assert.ok(Math.abs(getMovementFacingYaw(0, 1)) < 1e-9); // down
  assert.ok(Math.abs(getMovementFacingYaw(1, 0) - Math.PI / 2) < 1e-9); // right
  assert.ok(Math.abs(getMovementFacingYaw(-1, 0) + Math.PI / 2) < 1e-9); // left
  assert.equal(getMovementFacingYaw(0, 0), null);
});

test('20-player grid reserves a centre lane for the human and places all 19 AI distinctly in view', () => {
  const total = 20;
  const humanSlot = getHumanGridSlot(total);
  const player = getStartingGridPosition(humanSlot, total);
  const ai = Array.from({ length: 19 }, (_, i) => getStartingGridPosition(getCompetitorGridSlot(i, total), total));
  const all = [player, ...ai];
  assert.equal(humanSlot, 2);
  assert.equal(new Set(all.map(point => `${point.startX.toFixed(2)}:${point.startZ.toFixed(2)}`)).size, 20);
  assert.ok(all.every(point => Math.abs(point.startX) <= 4.96));
  assert.ok(all.every(point => point.startZ >= -4.4 && point.startZ <= 2.65));
  assert.ok(ai.every(point => Math.hypot(point.startX-player.startX, point.startZ-player.startZ) > 2.3));
  const rowStarts = Array.from({ length: 4 }, (_, row) => Number(getStartingGridPosition(row * 5, total).startZ.toFixed(2)));
  assert.deepEqual(rowStarts, [2.65, 0.3, -2.05, -4.4]);
});


test('10-player and five-player grids reserve a distinct central human slot', () => {
  for (const total of [10, 5]) {
    const humanSlot = getHumanGridSlot(total);
    const human = getStartingGridPosition(humanSlot, total);
    const rivals = Array.from({ length: total - 1 }, (_, i) => getStartingGridPosition(getCompetitorGridSlot(i, total), total));
    const all = [human, ...rivals];
    assert.equal(new Set(all.map(point => `${point.startX.toFixed(2)}:${point.startZ.toFixed(2)}`)).size, total);
    assert.ok(rivals.every(point => Math.hypot(point.startX-human.startX, point.startZ-human.startZ) > 2.0));
  }
});

test('keyboard input maps to forward, backward, left, right and normalised diagonals', () => {
  assert.deepEqual(getMovementVector({ ArrowUp: true }), { x: 0, z: -1 });
  assert.deepEqual(getMovementVector({ ArrowDown: true }), { x: 0, z: 1 });
  assert.deepEqual(getMovementVector({ ArrowLeft: true }), { x: -1, z: 0 });
  assert.deepEqual(getMovementVector({ ArrowRight: true }), { x: 1, z: 0 });
  const diagonal = getMovementVector({ ArrowUp: true, ArrowRight: true });
  assert.ok(Math.abs(Math.hypot(diagonal.x, diagonal.z) - 1) < 1e-9);
  assert.deepEqual(getMovementVector({}), { x: 0, z: 0 });
});

