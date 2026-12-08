import test from 'node:test';
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
import { generateKeyPairSync, sign } from 'node:crypto';
import { createPartyServer } from '../server.js';
import { base58Encode } from '../src/solana.js';

function connectClient(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const queue = [];
    const waiters = [];
    ws.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (waiters.length) {
        const idx = waiters.findIndex((w) => w.pred(msg));
        if (idx !== -1) {
          const [waiter] = waiters.splice(idx, 1);
          waiter.resolve(msg);
          return;
        }
      }
      queue.push(msg);
    });
    ws.nextMsg = (pred = () => true, timeoutMs = 4000) => {
      const idx = queue.findIndex(pred);
      if (idx !== -1) return Promise.resolve(queue.splice(idx, 1)[0]);
      return new Promise((res, rej) => {
        const timer = setTimeout(() => rej(new Error('Timeout waiting for WS message')), timeoutMs);
        waiters.push({
          pred,
          resolve: (m) => { clearTimeout(timer); res(m); }
        });
      });
    };
    ws.once('open', () => resolve(ws));
    ws.once('error', reject);
  });
}

test('Authoritative PvP server handles SIWS auth, bot backfill, PvP knockback & Crown steal', async () => {
  const srv = createPartyServer({ port: 0, host: '127.0.0.1', tickMs: 40, enableBots: true });
  await srv.ready;
  const port = srv.wss.address().port;
  const url = `ws://127.0.0.1:${port}`;

  const c1 = await connectClient(url);
  const c2 = await connectClient(url);

  try {
    const ch1 = await c1.nextMsg((m) => m.type === 'auth-challenge');
    await c2.nextMsg((m) => m.type === 'auth-challenge');

    // Sign challenge with Ed25519 keypair for c1
    const { publicKey, privateKey } = generateKeyPairSync('ed25519');
    const rawPub = publicKey.export({ format: 'der', type: 'spki' }).subarray(12);
    const pubBase58 = base58Encode(rawPub);
    const message = `Sign in\nNonce: ${ch1.nonce}`;
    const signature = base58Encode(sign(null, Buffer.from(message, 'utf8'), privateKey));

    c1.send(JSON.stringify({ type: 'auth-verify', publicKey: pubBase58, message, signature }));
    const authOk = await c1.nextMsg((m) => m.type === 'auth-ok');
    assert.equal(authOk.publicKey, pubBase58);

    // Join same room
    c1.send(JSON.stringify({ type: 'join', name: 'PudgyKing', hero: 'Pudgy Pengu', room: 'arena-test', mode: 'Crown Brawl' }));
    const w1 = await c1.nextMsg((m) => m.type === 'welcome');
    assert.equal(w1.room, 'arena-test');
    assert.equal(w1.bots.length, 23);

    c2.send(JSON.stringify({ type: 'join', name: 'PlumberPro', hero: 'Plumber Ace', room: 'arena-test', mode: 'Crown Brawl' }));
    const w2 = await c2.nextMsg((m) => m.type === 'welcome');
    assert.equal(w2.players.length, 1);

    // Move c1 and c2 near each other and grab crown on c2, then tackle from c1
    c1.send(JSON.stringify({ type: 'state', x: 0, y: 0.2, z: -72, rotation: Math.PI }));
    c2.send(JSON.stringify({ type: 'state', x: 1.0, y: 0.2, z: -72, rotation: Math.PI }));
    c2.send(JSON.stringify({ type: 'crown-grab' }));
    const crownUpd = await c1.nextMsg((m) => m.type === 'crown-update');
    assert.equal(crownUpd.holderId, w2.id);

    await new Promise((r) => setTimeout(r, 60));

    c1.send(JSON.stringify({ type: 'pvp-attack', kind: 'tackle', x: 0, y: 0.2, z: -72 }));
    const knock = await c2.nextMsg((m) => m.type === 'pvp-knockback');
    assert.equal(knock.attackerName, 'PudgyKing');
    assert.ok(Math.hypot(knock.kx, knock.kz) > 5);

    const pvpEv = await c1.nextMsg((m) => m.type === 'pvp-event');
    assert.equal(pvpEv.crownHolderId, w1.id);
  } finally {
    c1.close();
    c2.close();
    await srv.close();
  }
});
