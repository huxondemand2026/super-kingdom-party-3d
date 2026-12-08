/*
 * Offline 2D compatibility runner for Super Kingdom Party 3D.
 * Activates only if WebGL / Three.js modules fail to initialize.
 */
(() => {
  'use strict';
  let started = false;

  function startKingdomFallback(reason = '3D WebGL unavailable') {
    if (started || window.__KINGDOM_PARTY_READY__) return;
    started = true;
    const root = document.getElementById('game-root');
    if (!root) return;
    document.getElementById('loading-screen')?.classList.add('hidden');

    const layer = document.createElement('section');
    layer.id = 'fallback-layer';
    layer.style.cssText = 'position:absolute;inset:0;z-index:90;background:linear-gradient(180deg,#1678e8,#63bfff 65%,#2f9e40);display:grid;place-items:center;color:#fff;font-family:Outfit,sans-serif;text-align:center;padding:24px;';
    layer.innerHTML = `
      <div style="max-width:520px;background:rgba(8,21,52,.88);padding:32px;border-radius:22px;border:1px solid rgba(255,255,255,.22)">
        <div style="font-size:52px">👑</div>
        <h2 style="margin:10px 0">SUPER KINGDOM PARTY 3D</h2>
        <p style="color:#b8d7f5;font-size:14px;line-height:1.6">${reason}. Use a modern browser with WebGL2 enabled for the full 3D Mario-style PvP experience and Solana Arena.</p>
        <button onclick="location.reload()" style="margin-top:16px;padding:12px 24px;border-radius:12px;background:#ff477e;color:#fff;font-weight:900;border:0;cursor:pointer">RETRY 3D LAUNCH</button>
      </div>
    `;
    root.append(layer);
  }

  window.startKingdomFallback = startKingdomFallback;
})();
