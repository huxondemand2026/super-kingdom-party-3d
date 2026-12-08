/**
 * Server-side Ed25519 Sign-In-With-Solana (SIWS) & RPC Transaction Verification.
 * Uses Node.js built-in node:crypto Ed25519 verification with zero third-party deps.
 */
import { createPublicKey, verify } from 'node:crypto';
import { base58Decode } from '../src/solana.js';

// ASN.1 SPKI prefix for 32-byte raw Ed25519 public keys
const ED25519_SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex');

export function verifySolanaSignature(publicKeyBase58, message, signatureBase58) {
  try {
    const pubRaw = Buffer.from(base58Decode(publicKeyBase58));
    const sigRaw = Buffer.from(base58Decode(signatureBase58));
    if (pubRaw.length !== 32 || sigRaw.length !== 64) return false;
    const keyObject = createPublicKey({
      key: Buffer.concat([ED25519_SPKI_PREFIX, pubRaw]),
      format: 'der',
      type: 'spki'
    });
    return verify(null, Buffer.from(String(message), 'utf8'), keyObject, sigRaw);
  } catch {
    return false;
  }
}

export async function verifySolanaTransactionOnRpc(signature, rpcUrl = process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com') {
  if (!signature || typeof signature !== 'string') return { ok: false, reason: 'missing-signature' };
  try {
    const res = await fetch(rpcUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'getTransaction',
        params: [signature, { encoding: 'json', commitment: 'confirmed', maxSupportedTransactionVersion: 0 }]
      })
    });
    if (!res.ok) return { ok: false, reason: `rpc-http-${res.status}` };
    const json = await res.json();
    if (!json.result) return { ok: false, reason: 'tx-not-found' };
    if (json.result.meta?.err) return { ok: false, reason: 'tx-failed-on-chain' };
    return {
      ok: true,
      slot: json.result.slot,
      fee: json.result.meta?.fee || 0
    };
  } catch (error) {
    return { ok: false, reason: error.message };
  }
}
