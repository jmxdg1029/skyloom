// One room of friends. It knows nothing about the game: it hands out places, passes messages on, and says which player runs the enemies in each area.
// The same code runs on Cloudflare (worker.js), in the tests and in the split-screen preview.
//
// From a player:
//   {t:'hi', v, name, key, make, world}   the first message. make: open a new room, with the layout of that player's world
//   {t:'at', area, up}                    where you are, and whether you are able to run the enemies there (not in a menu, not indoors)
//   's' + json                            your own state, passed to everyone
//   'f' + json                            the enemies you run, passed to everyone in your area
//   'e' + id + '|' + json                 a message for one player
// To a player: {t:'in' | 'no' | 'join' | 'bye' | 'own', ...} and s, f, e as 's' + sender id + '|' + json
import '../../dungeon.js';
export const MAX = 4, VERSION = 1, BIG = 16384, RATE = 60;
const clean = (s, n) => String(s || '').replace(/[^\p{L}\p{N} _.'-]/gu, '').trim().slice(0, n);
const num = v => Number.isFinite(v) ? v : 0;
// only the numbers the game needs, whatever a player sends
const plan = w => ({ seeds: Array.from(crypto.getRandomValues(new Uint32Array(4))), claims: [], den: [0, 1, 2, 3].map(i => num(w && w.den && w.den[i])), spots: [0, 1, 2, 3].map(i => { const q = w && w.spots && w.spots[i]; return Array.isArray(q) ? [num(q[0]), num(q[1])] : null; }) });

export class Room {
  // world: the layout from before, when the room wakes up again. keep: called with the layout when it has to be remembered
  constructor({ world = null, keep = () => {} } = {}) { this.world = world; this.keep = keep; this.all = new Map(); this.own = {}; }
  // conn: { send(text), close(), note(player) }. note keeps what is known about a player across a sleep of the server
  back(conn, p) { this.all.set(conn, Object.assign({ n: 0, at: 0 }, p)); if (p.runs) this.own[p.area] = p.id; }
  list() { return [...this.all.values()]; }
  tell(text, but, area) { for (const [c, p] of this.all) if (p !== but && (area === undefined || p.area === area)) c.send(text); }
  say(o, but) { this.tell(JSON.stringify(o), but); }
  hear(conn, text, now = Date.now()) {
    if (typeof text !== 'string' || text.length > BIG) return this.drop(conn);
    const p = this.all.get(conn), k = text[0];
    if (!p) { let m; try { m = JSON.parse(text); } catch (e) { return conn.close(); } return m && m.t === 'hi' ? this.join(conn, m) : conn.close(); }
    if (now - p.at > 1000) { p.at = now; p.n = 0; } if (++p.n > RATE) return p.n > RATE * 5 ? this.drop(conn) : undefined;
    if (k === 's') {
      try { const s=JSON.parse(text.slice(1)); if(s.c && p.area===s.i+':1' && s.h>0 && Number.isFinite(s.x)&&Number.isFinite(s.z)) p.pos=[s.x,s.z,now]; else p.pos=null; } catch {return}
      return this.tell(`s${p.id}|${text.slice(1)}`, p);
    }
    if (k === 'f') {
      if(this.own[p.area]!==p.id)return;
      if(p.area.endsWith(':1')){
        try{
          const report=JSON.parse(text.slice(1));
          if(report.p!==p.area||!Array.isArray(report.f))return;
          this.encounters ||= {};
          this.encounters[p.area]={owner:p.id,time:now,alive:new Set(report.f.map(row=>row[12]))};
        }catch{return}
      }
      this.tell(`f${p.id}|${text.slice(1)}`, p, p.area);return;
    }
    if (k === 'e') { const i = text.indexOf('|'), id = +text.slice(1, i); for (const [c, q] of this.all) if (q.id === id) c.send(`e${p.id}|${text.slice(i + 1)}`); return; }
    let m; try { m = JSON.parse(text); } catch (e) { return; }
    if (m?.t==='cache' && this.world?.seeds && p.pos && now-p.pos[2]<1600 && p.up) {
      const i=m.floor;
      if(!Number.isInteger(i)||i<0||i>3||p.area!==i+':1'||m.seed!==this.world.seeds[i]||!Number.isInteger(m.id))return;
      const run=globalThis.DUNGEON.generate(m.seed,i),q=run.loot[m.id];
      if(!q||Math.hypot(q.x-p.pos[0],1400+q.z-p.pos[1])>2.25)return;
      const snapshot=this.encounters?.[p.area];
      if(!snapshot||snapshot.owner!==this.own[p.area]||now-snapshot.time>2000||
         run.packs.some((enemy,id)=>enemy.roomId===q.roomId&&snapshot.alive.has(id)))return;
      const claim=[p.key||p.id,i,m.id].join('/');
      if(this.world.claims.includes(claim)||this.world.claims.length>=512)return;
      this.world.claims.push(claim);this.keep(this.world);
      conn.send(JSON.stringify({t:'cache',seed:m.seed,id:m.id}));
      return;
    }
    if (m && m.t === 'at') { p.area = clean(m.area, 1) + ':' + clean(String(m.area).slice(2), 1); p.up = m.up ? 1 : 0; this.sort(); this.note(); }
  }
  join(conn, m) {
    const no = why => { conn.send(JSON.stringify({ t: 'no', why })); conn.close(); };
    if (m.v !== VERSION) return no('old');
    const key = clean(m.key, 24); for (const [c, q] of this.all) if (key && q.key === key) { this.leave(c); c.close(); } // the same player again, after a lost connection
    if (m.make && !this.all.size) { this.world = plan(m.world); this.keep(this.world); } else if (m.make && !m.again) return no('taken');
    if (!this.world) return no('none'); if (this.all.size >= MAX) return no('full');
    const used = this.list().map(q => q.id); let id = 1; while (used.includes(id)) id++;
    const p = { id, key, name: clean(m.name, 14) || 'Player ' + id, area: '', up: 0, n: 0, at: 0 };
    conn.send(JSON.stringify({ t: 'in', id, name: p.name, world: {den:this.world.den,spots:this.world.spots,seeds:this.world.seeds}, own: this.own, mates: this.list().map(q => ({ id: q.id, name: q.name })) }));
    this.all.set(conn, p); this.say({ t: 'join', id, name: p.name }, p); this.note();
  }
  drop(conn) { this.leave(conn); conn.close(); }
  leave(conn) { const p = this.all.get(conn); if (!p) return; this.all.delete(conn); this.say({ t: 'bye', id: p.id }); this.sort(); this.note(); }
  sort() { // one player in every area runs its enemies. It stays the same one for as long as they are able to
    const was = JSON.stringify(this.own), l = this.list(), own = {};
    for (const p of l) if (p.area && !own[p.area]) { const here = l.filter(q => q.area === p.area), now = here.find(q => q.id === this.own[p.area]), able = here.find(q => q.up); own[p.area] = (now && (now.up || !able) ? now : able || here[0]).id; }
    this.own = own; if (JSON.stringify(own) !== was) this.say({ t: 'own', own });
  }
  note() { for (const [c, p] of this.all) c.note && c.note({ id: p.id, key: p.key, name: p.name, area: p.area, up: p.up, runs: this.own[p.area] === p.id ? 1 : 0 }); }
}
