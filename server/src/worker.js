// Skyloom's room server on Cloudflare. Every room code is its own Durable Object, which passes messages between up to four friends. Nothing about a player is stored.
import { DurableObject } from 'cloudflare:workers';
import { Room } from './room.js';

const CODE = /^[A-Z2-9]{5}$/, EMPTY = 24 * 3600 * 1000; // an empty room is forgotten after a day

export default {
  async fetch(req, env) {
    const u = new URL(req.url), code = u.pathname.slice(3), from = req.headers.get('Origin') || '';
    if (u.pathname === '/') return new Response('Skyloom rooms are open.');
    if (!u.pathname.startsWith('/r/') || !CODE.test(code)) return new Response('Not found', { status: 404 });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('This address is for the game.', { status: 426 });
    if (!env.SITES.split(',').includes(from) && !/^http:\/\/localhost(:\d+)?$/.test(from)) return new Response('Not allowed', { status: 403 });
    return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(req);
  }
};

export class SkyRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.links = new Map();
    ctx.blockConcurrencyWhile(async () => {
      this.room = new Room({ world: await ctx.storage.get('world') || null, keep: w => { ctx.storage.put('world', w); } });
      for (const ws of ctx.getWebSockets()) { const p = ws.deserializeAttachment(); if (p) this.room.back(this.link(ws), p); } // awake again: the same friends are still connected
    });
  }
  link(ws) {
    let c = this.links.get(ws); if (c) return c; let last = '';
    c = { send: t => { try { ws.send(t); } catch (e) {} }, close: () => { this.links.delete(ws); try { ws.close(1000, 'bye'); } catch (e) {} }, note: p => { const s = JSON.stringify(p); if (s !== last) { last = s; try { ws.serializeAttachment(p); } catch (e) {} } } };
    this.links.set(ws, c); return c;
  }
  async fetch() {
    if (this.ctx.getWebSockets().length > 8) return new Response('Full', { status: 429 });
    const pair = new WebSocketPair(); this.ctx.acceptWebSocket(pair[1]); await this.ctx.storage.deleteAlarm(); return new Response(null, { status: 101, webSocket: pair[0] });
  }
  webSocketMessage(ws, text) { this.room.hear(this.link(ws), text); }
  webSocketClose(ws) { this.gone(ws); }
  webSocketError(ws) { this.gone(ws); }
  gone(ws) { const c = this.links.get(ws); if (c) { this.room.leave(c); this.links.delete(ws); } if (!this.room.all.size) this.ctx.storage.setAlarm(Date.now() + EMPTY); }
  async alarm() { if (!this.ctx.getWebSockets().length) { await this.ctx.storage.deleteAll(); this.room.world = null; } }
}
