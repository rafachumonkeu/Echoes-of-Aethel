#!/usr/bin/env node
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const PORT = parseInt(process.env.PORT || '3000', 10);
const ROOT = process.cwd();

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.md': 'text/markdown; charset=utf-8'
};

// In-memory LAN room state for players on the same server
const rooms = new Map(); // roomId -> { roomId, hostId, hostName, cfg, started, players: Map(peerId -> { id, name, color, state, lastSeen, inbox: [] }) }

function getOrCreateDefaultRoom() {
  if (rooms.size === 0) {
    rooms.set('LAN-MAIN', {
      roomId: 'LAN-MAIN',
      hostId: null,
      hostName: 'LAN Server',
      cfg: { mode: 'pvp', pvpMap: 'colosseum', pvpCover: 'medium', pvpKillsToWin: 5, arena: 'overworld', boss: 'boss' },
      started: false,
      players: new Map()
    });
  }
  return rooms.values().next().value;
}

function pruneStalePlayers(room) {
  const now = Date.now();
  for (const [pid, p] of room.players.entries()) {
    if (now - p.lastSeen > 8000) {
      room.players.delete(pid);
      for (const [, other] of room.players.entries()) {
        other.inbox.push({ type: 'peer_left', id: pid, name: p.name });
      }
    }
  }
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', chunk => {
      raw += chunk;
      if (raw.length > 1e6) reject(new Error('Body too large'));
    });
    req.on('end', () => {
      try { resolve(raw ? JSON.parse(raw) : {}); } catch (e) { resolve({}); }
    });
    req.on('error', reject);
  });
}

function getLanIps() {
  const ips = [];
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) ips.push(net.address);
    }
  }
  return ips;
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = urlObj.pathname;

  // CORS / LAN headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // LAN multiplayer relay endpoints
  if (pathname.startsWith('/lan/')) {
    const body = req.method === 'POST' ? await readBody(req) : {};
    const room = getOrCreateDefaultRoom();
    pruneStalePlayers(room);

    if (pathname === '/lan/join') {
      const pid = body.id;
      if (pid) {
        const existed = room.players.has(pid);
        const existing = room.players.get(pid) || { inbox: [] };
        room.players.set(pid, {
          id: pid,
          name: body.name || existing.name || 'Player',
          color: body.color || existing.color || '#42a5f5',
          state: body.state || existing.state || null,
          lastSeen: Date.now(),
          inbox: existing.inbox
        });
        if (!room.hostId) {
          room.hostId = pid;
          room.hostName = body.name || 'Host';
        }
        if (!existed) {
          for (const [oid, other] of room.players.entries()) {
            if (oid !== pid) {
              other.inbox.push({ type: 'hello', id: pid, name: body.name, color: body.color, cfg: room.cfg });
            }
          }
        }
      }
      const roster = [];
      for (const [oid, p] of room.players.entries()) {
        if (oid !== pid) {
          roster.push({ id: p.id, name: p.name, color: p.color, state: p.state });
        }
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        ok: true,
        roomId: room.roomId,
        hostId: room.hostId,
        hostName: room.hostName,
        started: room.started,
        cfg: room.cfg,
        peers: roster
      }));
      return;
    }

    if (pathname === '/lan/config') {
      if (body.cfg) {
        room.cfg = Object.assign({}, room.cfg, body.cfg);
      }
      if (body.started !== undefined) {
        room.started = !!body.started;
      }
      if (body.hostId) room.hostId = body.hostId;
      if (body.hostName) room.hostName = body.hostName;
      for (const [oid, other] of room.players.entries()) {
        if (oid !== body.from) {
          other.inbox.push({
            type: body.started ? 'start_match' : 'hello',
            id: body.from,
            name: body.hostName || room.hostName,
            cfg: room.cfg,
            spawnIndex: 1
          });
        }
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, cfg: room.cfg, started: room.started }));
      return;
    }

    if (pathname === '/lan/sync') {
      const pid = body.from;
      const messages = [];
      if (pid) {
        const me = room.players.get(pid) || { inbox: [] };
        me.lastSeen = Date.now();
        if (body.name) me.name = body.name;
        if (body.color) me.color = body.color;
        if (body.state) me.state = body.state;
        room.players.set(pid, me);

        while (me.inbox.length > 0) {
          messages.push(me.inbox.shift());
        }

        const outPackets = Array.isArray(body.packets) ? body.packets : [];
        for (const pkt of outPackets) {
          if (!pkt || !pkt.type) continue;
          if (pkt.type === 'state' && pkt.id) {
            me.state = pkt;
          }
          if (pkt.to) {
            const target = room.players.get(pkt.to);
            if (target) target.inbox.push(pkt);
          } else {
            for (const [oid, other] of room.players.entries()) {
              if (oid !== pid) other.inbox.push(pkt);
            }
          }
        }
      }

      const peersState = [];
      for (const [oid, p] of room.players.entries()) {
        if (oid !== pid) {
          peersState.push({
            id: p.id,
            name: p.name,
            color: p.color,
            state: p.state
          });
        }
      }

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        ok: true,
        started: room.started,
        cfg: room.cfg,
        messages,
        peers: peersState
      }));
      return;
    }

    if (pathname === '/lan/leave') {
      const pid = body.id;
      if (pid && room.players.has(pid)) {
        const p = room.players.get(pid);
        room.players.delete(pid);
        for (const [, other] of room.players.entries()) {
          other.inbox.push({ type: 'peer_left', id: pid, name: p.name });
        }
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
      return;
    }
  }

  // Static file serving
  let relPath = decodeURIComponent(pathname);
  if (relPath === '/') relPath = '/index.html';
  const safePath = path.normalize(relPath).replace(/^(\.\.(\/|\\|$))+/, '');
  const fullPath = path.join(ROOT, safePath);

  if (!fullPath.startsWith(ROOT) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
    return;
  }

  const ext = path.extname(fullPath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(fullPath).pipe(res);
});

server.listen(PORT, '0.0.0.0', () => {
  const ips = getLanIps();
  console.log(`Echoes of Aethel LAN Server running on:`);
  console.log(`  Local:   http://localhost:${PORT}`);
  ips.forEach(ip => console.log(`  Network: http://${ip}:${PORT}`));
});
