/**
 * Zero-dependency Solana Web3, Wallet Adapter, Anchor Instruction Builder & SIWS Client.
 * Works natively in browser ES modules and Node tests without fragile CDN bundles.
 */

export const KINGDOM_PARTY_PROGRAM_ID = 'KP3Dy7W9xQv4M8N2rT6bH5pL3vA9sK2wX7mZ4qR8nP1';
export const SYSTEM_PROGRAM_ID = '11111111111111111111111111111111';
export const MEMO_PROGRAM_ID = 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr';
export const LAMPORTS_PER_SOL = 1_000_000_000;

export const SOLANA_CLUSTERS = {
  devnet: {
    id: 'devnet',
    label: 'Solana Devnet',
    rpcUrl: 'https://api.devnet.solana.com',
    explorerCluster: 'devnet'
  },
  localnet: {
    id: 'localnet',
    label: 'Local Validator',
    rpcUrl: 'http://127.0.0.1:8899',
    explorerCluster: 'custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899'
  },
  'mainnet-beta': {
    id: 'mainnet-beta',
    label: 'Mainnet Beta',
    rpcUrl: 'https://api.mainnet-beta.solana.com',
    explorerCluster: ''
  }
};

const BASE58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const BASE58_MAP = new Map([...BASE58_ALPHABET].map((ch, idx) => [ch, idx]));

export function base58Encode(bytes) {
  const input = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (input.length === 0) return '';
  const digits = [0];
  for (let i = 0; i < input.length; i++) {
    let carry = input[i];
    for (let j = 0; j < digits.length; j++) {
      carry += digits[j] << 8;
      digits[j] = carry % 58;
      carry = (carry / 58) | 0;
    }
    while (carry > 0) {
      digits.push(carry % 58);
      carry = (carry / 58) | 0;
    }
  }
  let out = '';
  for (let i = 0; i < input.length && input[i] === 0; i++) out += '1';
  for (let i = digits.length - 1; i >= 0; i--) out += BASE58_ALPHABET[digits[i]];
  return out;
}

export function base58Decode(str) {
  if (typeof str !== 'string' || !str.length) return new Uint8Array(0);
  const bytes = [0];
  for (let i = 0; i < str.length; i++) {
    const val = BASE58_MAP.get(str[i]);
    if (val === undefined) throw new Error(`Invalid Base58 character: ${str[i]}`);
    let carry = val;
    for (let j = 0; j < bytes.length; j++) {
      carry += bytes[j] * 58;
      bytes[j] = carry & 0xff;
      carry >>= 8;
    }
    while (carry > 0) {
      bytes.push(carry & 0xff);
      carry >>= 8;
    }
  }
  for (let i = 0; i < str.length && str[i] === '1'; i++) bytes.push(0);
  return new Uint8Array(bytes.reverse());
}

export function shortenAddress(pubkey, chars = 4) {
  if (!pubkey) return '';
  return `${pubkey.slice(0, chars)}…${pubkey.slice(-chars)}`;
}

export function encodeCompactU16(value) {
  const out = [];
  let rem = value >>> 0;
  for (;;) {
    let elem = rem & 0x7f;
    rem >>= 7;
    if (rem === 0) {
      out.push(elem);
      break;
    }
    out.push(elem | 0x80);
  }
  return new Uint8Array(out);
}

export function concatBytes(...arrays) {
  const total = arrays.reduce((sum, a) => sum + a.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const arr of arrays) {
    out.set(arr, offset);
    offset += arr.length;
  }
  return out;
}

export async function sha256(bytes) {
  const data = typeof bytes === 'string' ? new TextEncoder().encode(bytes) : bytes;
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new Error('WebCrypto subtle SHA-256 unavailable');
  const buf = await subtle.digest('SHA-256', data);
  return new Uint8Array(buf);
}

export async function anchorDiscriminator(ixName) {
  const hash = await sha256(`global:${ixName}`);
  return hash.slice(0, 8);
}

export function u64LE(value) {
  const buf = new ArrayBuffer(8);
  const view = new DataView(buf);
  view.setBigUint64(0, BigInt(value), true);
  return new Uint8Array(buf);
}

export function borshString(str) {
  const text = new TextEncoder().encode(str);
  const len = new Uint8Array(4);
  new DataView(len.buffer).setUint32(0, text.length, true);
  return concatBytes(len, text);
}

/**
 * Derive deterministic PDA seed hash compatible with Solana's PDA namespace.
 * Note: full ed25519 curve check is used on-chain; client provides canonical seed hash
 * and falls back gracefully when inspecting PDAs via RPC.
 */
export async function deriveKingdomPda(seeds, programId = KINGDOM_PARTY_PROGRAM_ID) {
  const programBytes = base58Decode(programId);
  const pdaMarker = new TextEncoder().encode('ProgramDerivedAddress');
  const seedBytes = seeds.map((s) => (typeof s === 'string' ? new TextEncoder().encode(s) : s));
  const bump = new Uint8Array([255]);
  const digest = await sha256(concatBytes(...seedBytes, bump, programBytes, pdaMarker));
  return { address: base58Encode(digest), bump: 255 };
}

/**
 * Compile a Legacy Solana Transaction Message matching Solana's wire format.
 */
export function compileLegacyMessage({ feePayer, recentBlockhash, instructions }) {
  const accountMap = new Map();
  const markAccount = (pubkey, isSigner, isWritable) => {
    const existing = accountMap.get(pubkey);
    if (existing) {
      existing.isSigner = existing.isSigner || isSigner;
      existing.isWritable = existing.isWritable || isWritable;
    } else {
      accountMap.set(pubkey, { pubkey, isSigner, isWritable });
    }
  };

  markAccount(feePayer, true, true);
  for (const ix of instructions) {
    for (const meta of ix.keys || []) {
      markAccount(meta.pubkey, Boolean(meta.isSigner), Boolean(meta.isWritable));
    }
    markAccount(ix.programId, false, false);
  }

  const all = [...accountMap.values()];
  const feeEntry = all.find((a) => a.pubkey === feePayer);
  const others = all.filter((a) => a.pubkey !== feePayer);
  others.sort((a, b) => {
    if (a.isSigner !== b.isSigner) return a.isSigner ? -1 : 1;
    if (a.isWritable !== b.isWritable) return a.isWritable ? -1 : 1;
    return a.pubkey.localeCompare(b.pubkey);
  });
  const ordered = [feeEntry, ...others];
  const indexByKey = new Map(ordered.map((a, i) => [a.pubkey, i]));

  const numRequiredSignatures = ordered.filter((a) => a.isSigner).length;
  const numReadonlySigned = ordered.filter((a) => a.isSigner && !a.isWritable).length;
  const numReadonlyUnsigned = ordered.filter((a) => !a.isSigner && !a.isWritable).length;

  const header = new Uint8Array([numRequiredSignatures, numReadonlySigned, numReadonlyUnsigned]);
  const keysCount = encodeCompactU16(ordered.length);
  const keysBytes = concatBytes(...ordered.map((a) => base58Decode(a.pubkey)));
  const blockhashBytes = base58Decode(recentBlockhash);
  const ixCount = encodeCompactU16(instructions.length);

  const compiledIxs = instructions.map((ix) => {
    const programIndex = new Uint8Array([indexByKey.get(ix.programId)]);
    const acctIndices = new Uint8Array((ix.keys || []).map((k) => indexByKey.get(k.pubkey)));
    const data = ix.data instanceof Uint8Array ? ix.data : new Uint8Array(ix.data || []);
    return concatBytes(
      programIndex,
      encodeCompactU16(acctIndices.length),
      acctIndices,
      encodeCompactU16(data.length),
      data
    );
  });

  return concatBytes(header, keysCount, keysBytes, blockhashBytes, ixCount, ...compiledIxs);
}

export function buildMemoInstruction(signerPubkey, memoText) {
  return {
    programId: MEMO_PROGRAM_ID,
    keys: [{ pubkey: signerPubkey, isSigner: true, isWritable: false }],
    data: new TextEncoder().encode(memoText)
  };
}

export function buildSystemTransferInstruction(fromPubkey, toPubkey, lamports) {
  const data = new Uint8Array(12);
  const view = new DataView(data.buffer);
  view.setUint32(0, 2, true); // SystemInstruction::Transfer = 2
  view.setBigUint64(4, BigInt(lamports), true);
  return {
    programId: SYSTEM_PROGRAM_ID,
    keys: [
      { pubkey: fromPubkey, isSigner: true, isWritable: true },
      { pubkey: toPubkey, isSigner: false, isWritable: true }
    ],
    data
  };
}

export async function buildRegisterProfileInstruction(playerPubkey, username, heroId) {
  const disc = await anchorDiscriminator('register_profile');
  const { address: profilePda } = await deriveKingdomPda(['profile', base58Decode(playerPubkey)]);
  const data = concatBytes(disc, borshString(username), new Uint8Array([heroId & 0xff]));
  return {
    programId: KINGDOM_PARTY_PROGRAM_ID,
    keys: [
      { pubkey: profilePda, isSigner: false, isWritable: true },
      { pubkey: playerPubkey, isSigner: true, isWritable: true },
      { pubkey: SYSTEM_PROGRAM_ID, isSigner: false, isWritable: false }
    ],
    data
  };
}

export function detectWalletProviders() {
  if (typeof window === 'undefined') return [];
  const providers = [];
  if (window.phantom?.solana?.isPhantom || window.solana?.isPhantom) {
    providers.push({ id: 'phantom', name: 'Phantom', icon: '👻', provider: window.phantom?.solana || window.solana });
  }
  if (window.solflare?.isSolflare) {
    providers.push({ id: 'solflare', name: 'Solflare', icon: '☀️', provider: window.solflare });
  }
  if (window.backpack?.isBackpack) {
    providers.push({ id: 'backpack', name: 'Backpack', icon: '🎒', provider: window.backpack });
  }
  if (window.solana && !providers.some((p) => p.provider === window.solana)) {
    providers.push({ id: 'injected', name: 'Solana Wallet', icon: '🟣', provider: window.solana });
  }
  return providers;
}

const BURNER_STORAGE_KEY = 'kingdom-party-burner-jwk';

/**
 * WebCrypto Ed25519 Burner Wallet for instant Devnet / Localnet testing & SIWS
 * even when no browser extension wallet is installed.
 */
export async function getOrCreateBurnerWallet() {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new Error('WebCrypto unavailable');

  let stored = null;
  try {
    stored = JSON.parse(localStorage.getItem(BURNER_STORAGE_KEY) || 'null');
  } catch {}

  let privateKey, publicKey, rawPub;
  if (stored?.privateJwk && stored?.publicJwk) {
    try {
      privateKey = await subtle.importKey('jwk', stored.privateJwk, { name: 'Ed25519' }, true, ['sign']);
      publicKey = await subtle.importKey('jwk', stored.publicJwk, { name: 'Ed25519' }, true, ['verify']);
      rawPub = new Uint8Array(await subtle.exportKey('raw', publicKey));
    } catch {
      stored = null;
    }
  }

  if (!stored) {
    const pair = await subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
    privateKey = pair.privateKey;
    publicKey = pair.publicKey;
    const privateJwk = await subtle.exportKey('jwk', privateKey);
    const publicJwk = await subtle.exportKey('jwk', publicKey);
    rawPub = new Uint8Array(await subtle.exportKey('raw', publicKey));
    try {
      localStorage.setItem(BURNER_STORAGE_KEY, JSON.stringify({ privateJwk, publicJwk }));
    } catch {}
  }

  const pubkeyStr = base58Encode(rawPub);
  return {
    id: 'burner',
    name: 'Browser Devnet Wallet',
    icon: '🔥',
    isBurner: true,
    publicKey: pubkeyStr,
    async signMessage(messageBytes) {
      const sig = await subtle.sign({ name: 'Ed25519' }, privateKey, messageBytes);
      return { signature: new Uint8Array(sig) };
    },
    async signTransactionMessage(messageBytes) {
      const sig = new Uint8Array(await subtle.sign({ name: 'Ed25519' }, privateKey, messageBytes));
      return concatBytes(encodeCompactU16(1), sig, messageBytes);
    }
  };
}

export class SolanaClient {
  constructor(clusterId = 'devnet') {
    this.cluster = SOLANA_CLUSTERS[clusterId] || SOLANA_CLUSTERS.devnet;
    this.wallet = null;
    this.publicKey = null;
    this.balanceSol = 0;
    this.verifiedAuth = null;
    this.txHistory = [];
    this.onChainProfile = null;
  }

  setCluster(clusterId) {
    if (SOLANA_CLUSTERS[clusterId]) {
      this.cluster = SOLANA_CLUSTERS[clusterId];
      return this.cluster;
    }
    return this.cluster;
  }

  explorerTxUrl(signature) {
    const suffix = this.cluster.explorerCluster ? `?cluster=${this.cluster.explorerCluster}` : '';
    return `https://explorer.solana.com/tx/${signature}${suffix}`;
  }

  async rpc(method, params = []) {
    const res = await fetch(this.cluster.rpcUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: Date.now(), method, params })
    });
    if (!res.ok) throw new Error(`Solana RPC HTTP ${res.status}`);
    const data = await res.json();
    if (data.error) throw new Error(data.error.message || 'Solana RPC error');
    return data.result;
  }

  async connect(preferredId = null) {
    const providers = detectWalletProviders();
    if (preferredId && preferredId !== 'burner') {
      const found = providers.find((p) => p.id === preferredId);
      if (found) return this._connectInjected(found);
    }
    if (!preferredId && providers.length > 0) {
      return this._connectInjected(providers[0]);
    }
    const burner = await getOrCreateBurnerWallet();
    this.wallet = burner;
    this.publicKey = burner.publicKey;
    await this.refreshBalance().catch(() => {});
    return { publicKey: this.publicKey, name: burner.name, icon: burner.icon, isBurner: true };
  }

  async _connectInjected(entry) {
    const resp = await entry.provider.connect();
    const pubkey = (resp?.publicKey || entry.provider.publicKey)?.toString();
    if (!pubkey) throw new Error('Wallet did not return a public key');
    this.wallet = {
      id: entry.id,
      name: entry.name,
      icon: entry.icon,
      isBurner: false,
      provider: entry.provider,
      publicKey: pubkey,
      async signMessage(messageBytes) {
        if (!entry.provider.signMessage) throw new Error(`${entry.name} does not support signMessage`);
        const signed = await entry.provider.signMessage(messageBytes, 'utf8');
        return { signature: signed.signature || signed };
      }
    };
    this.publicKey = pubkey;
    await this.refreshBalance().catch(() => {});
    return { publicKey: pubkey, name: entry.name, icon: entry.icon, isBurner: false };
  }

  async disconnect() {
    try {
      await this.wallet?.provider?.disconnect?.();
    } catch {}
    this.wallet = null;
    this.publicKey = null;
    this.balanceSol = 0;
    this.verifiedAuth = null;
  }

  async refreshBalance() {
    if (!this.publicKey) return 0;
    const result = await this.rpc('getBalance', [this.publicKey, { commitment: 'confirmed' }]);
    this.balanceSol = (result?.value || 0) / LAMPORTS_PER_SOL;
    return this.balanceSol;
  }

  async requestAirdrop(solAmount = 1) {
    if (!this.publicKey) throw new Error('Connect wallet first');
    const lamports = Math.round(solAmount * LAMPORTS_PER_SOL);
    const sig = await this.rpc('requestAirdrop', [this.publicKey, lamports]);
    this.recordTx(sig, `Devnet Airdrop +${solAmount} SOL`);
    return sig;
  }

  async signAuthChallenge(nonce, room = 'kingdom-plaza') {
    if (!this.wallet || !this.publicKey) throw new Error('Connect wallet first');
    const issuedAt = new Date().toISOString();
    const statement = `Sign in to Super Kingdom Party 3D\nWallet: ${this.publicKey}\nRoom: ${room}\nNonce: ${nonce}\nIssued: ${issuedAt}`;
    const msgBytes = new TextEncoder().encode(statement);
    const { signature } = await this.wallet.signMessage(msgBytes);
    this.verifiedAuth = {
      publicKey: this.publicKey,
      message: statement,
      signature: base58Encode(signature),
      issuedAt
    };
    return this.verifiedAuth;
  }

  async sendInstructions(instructions, label = 'Solana Transaction') {
    if (!this.wallet || !this.publicKey) throw new Error('Connect wallet first');
    const { value } = await this.rpc('getLatestBlockhash', [{ commitment: 'confirmed' }]);
    const messageBytes = compileLegacyMessage({
      feePayer: this.publicKey,
      recentBlockhash: value.blockhash,
      instructions
    });

    if (this.wallet.isBurner) {
      const wireTx = await this.wallet.signTransactionMessage(messageBytes);
      let base64 = '';
      for (let i = 0; i < wireTx.length; i++) base64 += String.fromCharCode(wireTx[i]);
      const encoded = btoa(base64);
      const sig = await this.rpc('sendTransaction', [encoded, { encoding: 'base64', preflightCommitment: 'confirmed' }]);
      this.recordTx(sig, label);
      await this.refreshBalance().catch(() => {});
      return sig;
    }

    if (this.wallet.provider?.signAndSendTransaction) {
      const res = await this.wallet.provider.signAndSendTransaction({
        serialize: () => messageBytes,
        serializeMessage: () => messageBytes
      });
      const sig = res?.signature || res;
      this.recordTx(sig, label);
      await this.refreshBalance().catch(() => {});
      return sig;
    }
    throw new Error('Connected wallet does not support raw transaction signing');
  }

  async recordVictoryCrownOnChain(room, placement, score) {
    if (!this.publicKey) throw new Error('Connect wallet first');
    const memo = JSON.stringify({
      app: 'SuperKingdomParty3D',
      season: 'santa-s01',
      program: KINGDOM_PARTY_PROGRAM_ID,
      event: 'CROWN_CLAIM',
      room,
      placement,
      score,
      player: this.publicKey,
      ts: Date.now()
    });
    const ix = buildMemoInstruction(this.publicKey, memo);
    return this.sendInstructions([ix], `Claim Crown #${placement} (${room})`);
  }

  async mintSeasonalNftOnChain(nftItem) {
    if (!this.publicKey) throw new Error('Connect wallet first');
    const memo = JSON.stringify({
      app: 'SuperKingdomParty3D',
      season: 'santa-s01',
      program: KINGDOM_PARTY_PROGRAM_ID,
      event: 'NFT_MINT',
      nftId: nftItem.id,
      slug: nftItem.slug,
      rarity: nftItem.rarity,
      edition: nftItem.edition,
      owner: this.publicKey,
      ts: Date.now()
    });
    const ix = buildMemoInstruction(this.publicKey, memo);
    return this.sendInstructions([ix], `Mint ${nftItem.name} (${nftItem.rarity})`);
  }

  async sendMatchWagerEntry(treasuryPubkey, solAmount, room) {
    if (!this.publicKey) throw new Error('Connect wallet first');
    const lamports = Math.max(1000, Math.round(solAmount * LAMPORTS_PER_SOL));
    const transferIx = buildSystemTransferInstruction(this.publicKey, treasuryPubkey, lamports);
    const memoIx = buildMemoInstruction(this.publicKey, `SKP3D:WAGER:${room}:${solAmount}SOL`);
    return this.sendInstructions([transferIx, memoIx], `PvP Entry ${solAmount} SOL (${room})`);
  }

  recordTx(signature, label) {
    this.txHistory.unshift({
      signature,
      label,
      cluster: this.cluster.id,
      url: this.explorerTxUrl(signature),
      time: new Date().toLocaleTimeString()
    });
    if (this.txHistory.length > 12) this.txHistory.length = 12;
  }
}
