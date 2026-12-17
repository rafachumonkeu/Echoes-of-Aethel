#!/usr/bin/env node
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const PORT = parseInt(process.env.PORT || '3000', 10);
const ROOT = process.cwd();
const PLAYER_TIMEOUT_MS = 12000;
const MAX_PACKETS_PER_SYNC = 40;
const MIN_SYNC_INTERVAL_MS = 35;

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

const room = {
  roomId: 'QUEST-MAIN',
  hostId: null,
  hostName: 'Quest Host',
  cfg: { mode: 'quest' },
  started: false,
  players: new Map()
};

function sanitizeString(val, maxLen, fallback) {
  if (typeof val !== 'string') return fallback;
  const cleaned = val.replace(/[\x00-\x1f]/g, '').trim();
  return cleaned ? cleaned.slice(0, maxLen) : fallback;
}

function sanitizeColor(val) {
  if (typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val)) return val;
  return '#42a5f5';
}

function sanitizeState(st) {
  if (!st || typeof st !== 'object') return null;
  const x = Number(st.x);
  const y = Number(st.y);
  const z = Number(st.z);
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return null;
  if (Math.abs(x) > 12000 || Math.abs(z) > 12000 || y < -500 || y > 2000) return null;
  const yaw = Number.isFinite(Number(st.yaw)) ? Number(st.yaw) : 0;
  const hp = Math.max(0, Math.min(999999, Number.isFinite(Number(st.hp)) ? Number(st.hp) : 100));
  const maxHp = Math.max(1, Math.min(999999, Number.isFinite(Number(st.maxHp)) ? Number(st.maxHp) : 100));
  const questIndex = Math.max(0, Math.min(1000, parseInt(st.questIndex, 10) || 0));
  return {
    type: 'state',
    id: sanitizeString(st.id, 24, ''),
    name: sanitizeString(st.name, 20, 'Resonator'),
    color: sanitizeColor(st.color),
    x: Number(x.toFixed(2)),
    y: Number(y.toFixed(2)),
    z: Number(z.toFixed(2)),
    yaw: Number(yaw.toFixed(3)),
    hp,
    maxHp,
    swinging: !!st.swinging,
    questIndex
  };
}

function pruneStalePlayers() {
  const now = Date.now();
  for (const [pid, p] of room.players.entries()) {
    if (now - p.lastSeen > PLAYER_TIMEOUT_MS) {
      room.players.delete(pid);
      if (room.hostId === pid) {
        const next = room.players.values().next().value || null;
        room.hostId = next ? next.id : null;
        room.hostName = next ? next.name : 'Quest Host';
      }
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
      if (raw.length > 262144) {
        reject(new Error('Payload too large'));
        req.destroy();
      }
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

  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  if (pathname.startsWith('/lan/')) {
    if (req.method !== 'POST') {
      res.writeHead(405, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
      return;
    }

    let body = {};
    try {
      body = await readBody(req);
    } catch (err) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: err.message }));
      return;
    }

    pruneStalePlayers();
    const pid = sanitizeString(body.from || body.id, 24, '');
    if (!pid) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: 'Missing player id' }));
      return;
    }

    const name = sanitizeString(body.name, 20, 'Resonator');
    const color = sanitizeColor(body.color);
    const now = Date.now();

    if (pathname === '/lan/join') {
      const existing = room.players.get(pid);
      const reconnected = !!existing;
      room.players.set(pid, {
        id: pid,
        name,
        color,
        state: sanitizeState(body.state) || existing?.state || null,
        lastSeen: now,
        lastSyncAt: existing?.lastSyncAt || 0,
        inbox: existing?.inbox || []
      });
      if (!room.hostId || !room.players.has(room.hostId)) {
        room.hostId = pid;
        room.hostName = name;
      }
      for (const [oid, other] of room.players.entries()) {
        if (oid !== pid) {
          other.inbox.push({
            type: reconnected ? 'peer_reconnected' : 'hello',
            id: pid,
            name,
            color
          });
        }
      }
      const peers = [];
      for (const [, p] of room.players.entries()) {
        if (p.id !== pid) peers.push({ id: p.id, name: p.name, color: p.color, state: p.state });
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        ok: true,
        roomId: room.roomId,
        hostId: room.hostId,
        hostName: room.hostName,
        started: room.started,
        peers
      }));
      return;
    }

    if (pathname === '/lan/config') {
      if (room.hostId && room.hostId !== pid && room.players.has(room.hostId)) {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'Only host can change session state' }));
        return;
      }
      room.hostId = pid;
      room.hostName = name;
      if (typeof body.started === 'boolean') room.started = body.started;
      for (const [, other] of room.players.entries()) {
        if (other.id !== pid && room.started) {
          other.inbox.push({ type: 'start_match', id: pid, name });
        }
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, started: room.started }));
      return;
    }

    if (pathname === '/lan/sync') {
      const me = room.players.get(pid) || {
        id: pid,
        name,
        color,
        state: null,
        lastSeen: now,
        lastSyncAt: 0,
        inbox: []
      };
      if (now - me.lastSyncAt < MIN_SYNC_INTERVAL_MS && !Array.isArray(body.packets)) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, started: room.started, messages: [], peers: [] }));
        return;
      }
      me.lastSyncAt = now;
      me.lastSeen = now;
      me.name = name;
      me.color = color;
      const validState = sanitizeState(body.state);
      if (validState) {
        validState.id = pid;
        validState.name = name;
        validState.color = color;
        me.state = validState;
      }
      room.players.set(pid, me);

      const messages = [];
      while (me.inbox.length > 0) messages.push(me.inbox.shift());

      const rawPackets = Array.isArray(body.packets) ? body.packets.slice(0, MAX_PACKETS_PER_SYNC) : [];
      for (const pkt of rawPackets) {
        if (!pkt || typeof pkt !== 'object') continue;
        if (pkt.type === 'chat') {
          const text = sanitizeString(pkt.text, 120, '');
          if (!text) continue;
          const cleanChat = { type: 'chat', from: pid, id: pid, name, color, text };
          for (const [, other] of room.players.entries()) {
            if (other.id !== pid) other.inbox.push(cleanChat);
          }
        }
      }

      const peers = [];
      for (const [, p] of room.players.entries()) {
        if (p.id !== pid) peers.push({ id: p.id, name: p.name, color: p.color, state: p.state });
      }

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, started: room.started, messages, peers }));
      return;
    }

    if (pathname === '/lan/leave') {
      const existing = room.players.get(pid);
      if (existing) {
        room.players.delete(pid);
        if (room.hostId === pid) {
          const next = room.players.values().next().value || null;
          room.hostId = next ? next.id : null;
          room.hostName = next ? next.name : 'Quest Host';
        }
        for (const [, other] of room.players.entries()) {
          other.inbox.push({ type: 'peer_left', id: pid, name: existing.name });
        }
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
      return;
    }
  }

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
  console.log(`Echoes of Aethel LAN Quest Server running on:`);
  console.log(`  Local:   http://localhost:${PORT}`);
  ips.forEach(ip => console.log(`  Network: http://${ip}:${PORT}`));
});
