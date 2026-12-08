import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import {
  base58Encode,
  base58Decode,
  anchorDiscriminator,
  compileLegacyMessage,
  buildMemoInstruction,
  buildSystemTransferInstruction,
  deriveKingdomPda,
  KINGDOM_PARTY_PROGRAM_ID,
  LAMPORTS_PER_SOL
} from '../src/solana.js';
import { verifySolanaSignature } from '../server/solana-verifier.js';

test('Base58 encode/decode roundtrips arbitrary 32-byte Solana public keys', () => {
  const bytes = new Uint8Array(32).map((_, i) => (i * 17 + 3) & 0xff);
  const encoded = base58Encode(bytes);
  const decoded = base58Decode(encoded);
  assert.deepEqual(decoded, bytes);
});

test('Anchor instruction discriminator produces 8 deterministic bytes', async () => {
  const disc1 = await anchorDiscriminator('register_profile');
  const disc2 = await anchorDiscriminator('register_profile');
  assert.equal(disc1.length, 8);
  assert.deepEqual(disc1, disc2);
});

test('Legacy Solana transaction message compiles with SystemProgram and Memo instructions', () => {
  const payer = base58Encode(new Uint8Array(32).fill(7));
  const treasury = KINGDOM_PARTY_PROGRAM_ID;
  const recentBlockhash = base58Encode(new Uint8Array(32).fill(9));
  const msg = compileLegacyMessage({
    feePayer: payer,
    recentBlockhash,
    instructions: [
      buildSystemTransferInstruction(payer, treasury, 0.01 * LAMPORTS_PER_SOL),
      buildMemoInstruction(payer, 'SKP3D:TEST')
    ]
  });
  assert.ok(msg instanceof Uint8Array);
  assert.ok(msg.length > 80);
  assert.equal(msg[0], 1); // 1 required signer
});

test('PDA derivation produces valid 32-byte Base58 address', async () => {
  const player = base58Encode(new Uint8Array(32).fill(5));
  const { address } = await deriveKingdomPda(['profile', base58Decode(player)]);
  assert.equal(base58Decode(address).length, 32);
});

test('Server-side Ed25519 Sign-In-With-Solana signature verification accepts valid sigs and rejects tampered ones', () => {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const spki = publicKey.export({ format: 'der', type: 'spki' });
  const rawPub = spki.subarray(spki.length - 32);
  const pubBase58 = base58Encode(rawPub);

  const challenge = 'Sign in to Super Kingdom Party 3D\nNonce: deadbeef1234';
  const sig = sign(null, Buffer.from(challenge, 'utf8'), privateKey);
  const sigBase58 = base58Encode(sig);

  assert.equal(verifySolanaSignature(pubBase58, challenge, sigBase58), true);
  assert.equal(verifySolanaSignature(pubBase58, `${challenge}-tampered`, sigBase58), false);
});
