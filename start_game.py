#!/usr/bin/env python3
"""Run the local SANTA RUN 300 website using only Python's standard library."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import os
import threading
import webbrowser

ROOT = Path(__file__).resolve().parent
os.chdir(ROOT)

class ReusableHTTPServer(ThreadingHTTPServer):
    allow_reuse_address = True

class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, fmt, *args):
        print('[website]', fmt % args)

requested_port = int(os.environ.get('GAME_PORT', '8000'))
try:
    server = ReusableHTTPServer(('0.0.0.0', requested_port), QuietHandler)
except OSError:
    server = ReusableHTTPServer(('0.0.0.0', 0), QuietHandler)
port = server.server_address[1]
url = f'http://127.0.0.1:{port}/'
print('\nSANTA RUN 300 is starting...')
print(f'Game URL: {url}')
print(f'LAN access: http://<THIS-COMPUTER-LAN-IP>:{port}/')
print('The full 3D renderer and web fonts load from public CDNs; the alpine environment image is bundled locally. If the browser cannot load Three.js or start WebGL, it switches to the labelled 2D compatibility runner.')
print('Keep this terminal open while playing. Press Ctrl+C to stop the game server.\n')
threading.Timer(1.0, lambda: webbrowser.open(url)).start()
try:
    server.serve_forever()
except KeyboardInterrupt:
    print('\nStopping SANTA RUN 300...')
finally:
    server.server_close()
