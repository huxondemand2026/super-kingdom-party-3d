import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { SANTA_SEASON, HEROES, NFT_CATALOG, BATTLE_PASS_TIERS, UPGRADES } from '../src/worlds.js';

const mainJs = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
const graphicsJs = await readFile(new URL('../src/graphics.js', import.meta.url), 'utf8');
const worldBuilderJs = await readFile(new URL('../src/worldBuilder.js', import.meta.url), 'utf8');
const charactersJs = await readFile(new URL('../src/characters.js', import.meta.url), 'utf8');
const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');

test('Mario 3D World & Pudgy Party core features are present', () => {
  assert.match(worldBuilderJs, /spawnQBlock/);
  assert.match(worldBuilderJs, /spawnBrick/);
  assert.match(worldBuilderJs, /spawnClearPipe/);
  assert.match(worldBuilderJs, /spawnSpring/);
  assert.match(worldBuilderJs, /spawnBoostPad/);
  assert.match(worldBuilderJs, /hexTiles/);
  assert.match(worldBuilderJs, /goalFlag/);
});

test('Advanced graphics shaders, PMREM IBL, VFX and quality presets exist', () => {
  assert.match(graphicsJs, /makeAtmosphericSkyDome/);
  assert.match(graphicsJs, /makeAnimatedSea/);
  assert.match(graphicsJs, /buildEnvironmentMap/);
  assert.match(graphicsJs, /makeMarioTileMaterial/);
  assert.match(graphicsJs, /makeQuestionBlockMaterial/);
  assert.match(graphicsJs, /makeClearPipeMaterial/);
  assert.match(graphicsJs, /applyGraphicsQuality/);
  assert.match(mainJs, /OutputPass/);
  assert.match(mainJs, /triggerGroundPound/);
});

test('Santa Season 01, 40-tier Pudgy Battle Pass, 6 NFTs, 12 Heroes & 6 Upgrades are configured', () => {
  assert.match(SANTA_SEASON.name, /SANTA SEASON 01/i);
  assert.match(html, /SANTA SEASON 01/i);
  assert.equal(HEROES.length, 12);
  assert.equal(NFT_CATALOG.length, 6);
  assert.equal(BATTLE_PASS_TIERS.length, 40);
  assert.equal(UPGRADES.length, 6);
  assert.match(charactersJs, /shadowDisc/);
  assert.match(charactersJs, /animateCharacter/);
  assert.match(charactersJs, /Pudgy Santa/);
});
