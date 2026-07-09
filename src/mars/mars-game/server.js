/**
 * server.js
 * Minimal static file server for Mars Robotics Trials.
 * Uses Node.js built-in 'http' and 'fs' modules — no npm packages required.
 */

const http = require('http');
const fs   = require('fs');
const path = require('path');

const PORT     = process.env.PORT || 3000;
const GAME_DIR = __dirname;

/** Map file extensions to MIME types */
const MIME_TYPES = {
  '.html' : 'text/html; charset=utf-8',
  '.css'  : 'text/css; charset=utf-8',
  '.js'   : 'application/javascript; charset=utf-8',
  '.png'  : 'image/png',
  '.jpg'  : 'image/jpeg',
  '.jpeg' : 'image/jpeg',
  '.gif'  : 'image/gif',
  '.svg'  : 'image/svg+xml',
  '.ico'  : 'image/x-icon',
  '.wav'  : 'audio/wav',
  '.mp3'  : 'audio/mpeg',
  '.ogg'  : 'audio/ogg',
  '.json' : 'application/json',
};

/**
 * Sanitise the URL path to prevent directory traversal attacks.
 * Maps "/" to "index.html" and strips query strings.
 */
function resolvePath(reqUrl) {
  const urlPath  = reqUrl.split('?')[0]; // strip query string
  const filename = urlPath === '/' ? 'index.html' : urlPath;
  // path.join handles leading slashes and normalises the path
  const resolved = path.join(GAME_DIR, filename);
  // Security: reject anything that escapes the game directory
  if (!resolved.startsWith(GAME_DIR)) {
    return null;
  }
  return resolved;
}

/** Create and start the HTTP server */
const server = http.createServer((req, res) => {
  const filePath = resolvePath(req.url);

  if (!filePath) {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    res.end('403 — Forbidden');
    return;
  }

  const ext         = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  fs.readFile(filePath, (err, data) => {
    if (err) {
      if (err.code === 'ENOENT') {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('404 — File not found');
      } else {
        res.writeHead(500, { 'Content-Type': 'text/plain' });
        res.end('500 — Server error');
      }
      return;
    }

    res.writeHead(200, {
      'Content-Type'  : contentType,
      'Cache-Control' : 'no-cache',
    });
    res.end(data);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Mars Robotics Trials — running on port ${PORT}`);
});
