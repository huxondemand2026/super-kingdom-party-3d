import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.join(projectRoot, 'dist');
const localVendorThree = path.join(projectRoot, 'vendor', 'three');
const nmThree = path.join(projectRoot, 'node_modules', 'three');

// Stage local Three.js vendor tree so index.html works both in root dev and in dist/ offline
await rm(localVendorThree, { recursive: true, force: true });
await mkdir(path.join(localVendorThree, 'build'), { recursive: true });
await cp(path.join(nmThree, 'build', 'three.module.js'), path.join(localVendorThree, 'build', 'three.module.js'));
await cp(path.join(nmThree, 'build', 'three.core.js'), path.join(localVendorThree, 'build', 'three.core.js'));
await cp(path.join(nmThree, 'examples', 'jsm'), path.join(localVendorThree, 'examples', 'jsm'), { recursive: true });

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
await cp(path.join(projectRoot, 'src'), path.join(output, 'src'), { recursive: true });
await cp(path.join(projectRoot, 'assets'), path.join(output, 'assets'), { recursive: true }).catch(() => {});
await cp(localVendorThree, path.join(output, 'vendor', 'three'), { recursive: true });
await cp(path.join(projectRoot, 'solana', 'idl'), path.join(output, 'solana', 'idl'), { recursive: true }).catch(() => {});
await cp(path.join(projectRoot, 'index.html'), path.join(output, 'index.html'));
await cp(path.join(projectRoot, 'README.md'), path.join(output, 'README.md'));
await cp(path.join(projectRoot, 'LICENSE.txt'), path.join(output, 'LICENSE.txt')).catch(() => {});
await cp(path.join(projectRoot, 'HOSTING-QUICKSTART.txt'), path.join(output, 'HOSTING-QUICKSTART.txt')).catch(() => {});

const html = await readFile(path.join(output, 'index.html'), 'utf8');
for (const required of ['./src/style.css', './src/main.js', './src/fallback.js', './vendor/three/build/three.module.js']) {
  if (!html.includes(required)) throw new Error(`Build validation failed: missing ${required} in index.html`);
}
for (const file of ['main.js', 'worlds.js', 'graphics.js', 'vfx.js', 'characters.js', 'audio.js', 'worldBuilder.js', 'solana.js', 'tournament.js', 'fallback.js', 'style.css']) {
  await readFile(path.join(output, 'src', file));
}

await writeFile(path.join(output, '_headers'), [
  '/*',
  '  X-Content-Type-Options: nosniff',
  '  Referrer-Policy: strict-origin-when-cross-origin',
  '  Permissions-Policy: camera=(), microphone=(), geolocation=()',
  '/src/*',
  '  Cache-Control: public, max-age=3600',
  ''
].join('\n'));

console.log('SUPER KINGDOM PARTY 3D production site + vendored Three.js built to ./dist');
